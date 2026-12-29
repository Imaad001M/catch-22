// Asks the organisations one at a time and works out the trap and the way out.
// Code does all the logic: the assistant and the page only show what snapshot() returns.
// The snapshot is described in docs/integration.md.
import { findRoute } from "../engine/deadlock.js";
import { findFixes } from "../engine/fixes.js";
import { checkRequirements } from "../engine/requirements.js";

/**
 * The longest reply to accept, in characters. The demo sites send about 300. A longer one
 * could make the engine slow, or the result too long for the assistant to read.
 */
const MAX_REPLY = 2000;

/**
 * Keeps the visitor's situation, what each organisation answered, and the result so far.
 */
export class Investigation {
  /**
   * Start with nothing asked.
   *
   * :param organisations: The directory from organisations.js.
   * :param read: Reads one organisation's rules, such as readRules.
   * :param situation: The visitor's goal and the documents they have, as ids.
   */
  constructor(organisations, read, { goal, have }) {
    this.organisations = organisations;
    this.read = read;
    this.goal = goal;
    this.have = [...have];
    this.listeners = new Set();
    this.round = 0;
    this.clear();
  }

  /**
   * Forget every answer, without telling anyone yet.
   */
  clear() {
    this.round += 1; // An answer still on its way belongs to the old round.
    this.replies = new Map();
    this.progress = new Map(this.organisations.map((org) => [org.id, { status: "not_asked", reason: "" }]));
  }

  /**
   * Forget every answer and start again.
   */
  reset() {
    this.clear();
    this.publish();
  }

  /**
   * Change the goal or the documents. Answers are kept, because an organisation's rules
   * do not depend on who asks.
   *
   * :param situation: The new goal and documents, as ids.
   */
  setSituation({ goal, have }) {
    this.goal = goal;
    this.have = [...new Set(have)];
    this.publish();
  }

  /**
   * Call a function with the snapshot now and after every change.
   *
   * :param listener: The function.
   * :return: A function that stops the calls.
   */
  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  /**
   * Give every listener the current snapshot.
   */
  publish() {
    for (const listener of this.listeners) {
      try {
        listener(this.snapshot());
      } catch (error) {
        // A drawing mistake must not stop the investigation.
        console.error("Could not show the investigation", error);
      }
    }
  }

  /**
   * Record where one organisation is, and tell the listeners.
   *
   * :param id: The organisation's id.
   * :param status: not_asked, asking, answered, declined or failed.
   * :param reason: Why it failed, or "".
   */
  mark(id, status, reason = "") {
    this.progress.set(id, { status: status, reason: reason });
    this.publish();
  }

  /**
   * Record that the visitor did not want this organisation asked.
   *
   * :param id: The organisation's id.
   */
  decline(id) {
    this.mark(id, "declined");
  }

  /**
   * Say why an organisation can't be asked now.
   *
   * :param id: The organisation's id.
   * :return: The reason, or "" when it can be asked.
   */
  refusal(id) {
    const progress = this.progress.get(id);
    if (!progress) {
      return "Catch-22 does not know that organisation.";
    }
    if (progress.status === "asking") {
      return "Catch-22 is already asking that organisation.";
    }
    return progress.status === "answered" ? "That organisation has already answered. Use its answer." : "";
  }

  /**
   * Ask one organisation. The visitor must have agreed first.
   *
   * :param id: The organisation's id.
   * :return: {ok: true}, or {ok: false, reason}.
   */
  async ask(id) {
    const refusal = this.refusal(id);
    if (refusal) {
      return { ok: false, reason: refusal };
    }
    const org = this.organisations.find((item) => item.id === id);
    const round = this.round;
    this.mark(id, "asking");
    let reply = null;
    let reason = "";
    try {
      reply = await this.read(org);
    } catch (error) {
      // The error can hold the site's own text, so it goes to the console, not the page.
      console.warn(`Could not read ${org.name}'s rules:`, error);
      reason = `${org.name}'s site did not give its rules. It may be down or slow.`;
    }
    if (!reason) {
      try {
        if (JSON.stringify(reply)?.length > MAX_REPLY) {
          throw new Error("reply is too long.");
        }
        checkRequirements(reply);
        if (reply.organisation !== id) {
          throw new Error("reply is about another organisation.");
        }
      } catch (error) {
        console.warn(`Could not use ${org.name}'s answer:`, error);
        reason = `${org.name}'s answer was not in the expected format, so it was not used.`;
      }
    }
    if (round !== this.round) {
      return { ok: false, reason: "The investigation was started again before this answer came." };
    }
    if (reason) {
      this.mark(id, "failed", reason);
      return { ok: false, reason: reason };
    }
    this.replies.set(id, structuredClone(reply));
    this.mark(id, "answered");
    return { ok: true };
  }

  /**
   * List the organisations with no answer that could still change the result. With no way
   * out, that is all of them, because a second giver can still open a route. With only an
   * exception, it is those that offer a document the normal rules are stuck on.
   *
   * :param result: The result from findRoute.
   * :return: The organisations.
   */
  unheard(result) {
    const silent = this.organisations.filter((org) => !this.replies.has(org.id));
    if (result.status === "no_way_out") {
      return silent;
    }
    if (result.status !== "way_out") {
      return [];
    }
    const stuck = [...result.missing, ...result.loops.flat().map((step) => step.needs)];
    return silent.filter((org) => org.gives.some((document) => stuck.includes(document)));
  }

  /**
   * Give the missing document that makes an organisation worth asking.
   *
   * :param id: The organisation's id.
   * :return: The document's id, or null when it gives nothing that is still looked for.
   */
  wantedFrom(id) {
    const { gives } = this.organisations.find((org) => org.id === id);
    return this.snapshot().result.lookFor.find((document) => gives.includes(document)) ?? null;
  }

  /**
   * Choose who to ask next: whoever offers the first document still being looked for,
   * then anyone else who could change the result.
   *
   * :param result: The result from findRoute.
   * :return: The organisation's id, or null when nobody is left to ask.
   */
  next(result) {
    const left = this.unheard(result).filter((org) => this.progress.get(org.id).status === "not_asked");
    for (const document of result.lookFor) {
      const giver = left.find((org) => org.gives.includes(document));
      if (giver) {
        return giver.id;
      }
    }
    return left[0]?.id ?? null;
  }

  /**
   * Work out what would happen if some sites had answered differently. A copy asks again,
   * with the same checks. This investigation, and so the assistant, keeps the real answers.
   *
   * :param answers: The different answers by organisation id.
   * :return: The snapshot of the copy.
   */
  async pretend(answers) {
    const read = async (org) => answers.get(org.id) ?? this.replies.get(org.id);
    const copy = new Investigation(this.organisations, read, this);
    copy.progress = new Map(this.progress);
    for (const id of this.replies.keys()) {
      copy.progress.set(id, { status: "not_asked", reason: "" });
      await copy.ask(id);
    }
    return copy.snapshot();
  }

  /**
   * Return everything the page and the assistant need, as plain data.
   *
   * :return: The snapshot.
   */
  snapshot() {
    const replies = [...this.replies.values()];
    const result = findRoute(replies, this.have, this.goal);
    const organisations = this.organisations.map((org) => ({ ...org, ...this.progress.get(org.id) }));
    const unheard = this.unheard(result).map((org) => org.id);
    return structuredClone({
      goal: this.goal,
      have: this.have,
      organisations: organisations,
      replies: replies,
      result: result,
      fixes: findFixes(replies, this.have, this.goal),
      askNext: this.next(result),
      unheard: unheard,
      final: unheard.length === 0,
    });
  }
}
