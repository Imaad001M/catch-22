// The Catch-22 page object: the visitor's situation, the investigation and the routes they saved.
// The page's own markup and the assistant both go through App.page, so they share rules.
import { describe } from "./describe.js";
import { DOCUMENTS } from "./documents.js";
import { Investigation } from "./investigation.js";
import { ORGANISATIONS } from "./organisations.js";
import { readRules } from "./read-rules.js";

/**
 * The demo story: a new arrival with a passport and an offer letter who wants a phone plan.
 */
const EXAMPLE = Object.freeze({ goal: "phone_plan", have: Object.freeze(["passport", "offer_letter"]) });

/**
 * Why the assistant must wait while the visitor runs the example.
 */
export const EXAMPLE_RUNNING = "The visitor is running the example. Try again when it has finished.";

/**
 * The most steps a saved route may have.
 */
const MAX_STEPS = 8;

/**
 * Keeps the investigation and the saved routes, and shows the routes on the page.
 */
class Planner {
  /**
   * Start with the demo story.
   *
   * :param read: Reads one organisation's rules. Tests pass their own.
   */
  constructor(read = readRules) {
    this.investigation = new Investigation(ORGANISATIONS, read, EXAMPLE);
    this.routes = [];
    this.exampleRunning = false;
  }

  /**
   * Return the situation, the organisations Catch-22 can ask, what is known so far, and
   * the saved routes.
   *
   * :return: Plain JSON data.
   */
  getSituation() {
    const { goal, have, organisations } = this.investigation.snapshot();
    return {
      goal: { id: goal, label: DOCUMENTS[goal] },
      have: have.map((id) => ({ id: id, label: DOCUMENTS[id] })),
      organisations: organisations.map(({ name, kind, service, page, status }) => ({ name, kind, service, page, status })),
      finding: this.getFinding(),
      saved_routes: structuredClone(this.routes),
    };
  }

  /**
   * Return what the answers so far show, worked out by code, for the assistant to pass on.
   *
   * :return: The sentences from describe(), and who to ask next, or null.
   */
  getFinding() {
    const snapshot = this.investigation.snapshot();
    const next = snapshot.organisations.find((org) => org.id === snapshot.askNext);
    return { ...describe(snapshot), ask_next: next ? next.name : null };
  }

  /**
   * Change the visitor's goal and documents.
   *
   * :param args: The goal and the documents they have, as ids.
   * :return: {ok: true, finding}, or {ok: false, reason} while the example runs.
   */
  setSituation({ goal, have }) {
    if (this.exampleRunning) {
      return { ok: false, reason: EXAMPLE_RUNNING };
    }
    this.investigation.setSituation({ goal, have });
    return { ok: true, finding: this.getFinding() };
  }

  /**
   * Find an organisation and check it can be asked now.
   *
   * :param name: The organisation's name.
   * :return: {ok: true, org}, or {ok: false, reason}.
   */
  checkAsk(name) {
    const org = ORGANISATIONS.find((item) => item.name === name);
    const reason = this.investigation.refusal(org?.id);
    return reason ? { ok: false, reason: reason } : { ok: true, org: org };
  }

  /**
   * Ask one organisation for its rules. The visitor must have agreed first.
   *
   * :param name: The organisation's name.
   * :return: {ok: true, rules, finding}, or {ok: false, reason, finding}.
   */
  async askOrganisation(name) {
    const check = this.checkAsk(name);
    const answer = check.ok ? await this.investigation.ask(check.org.id) : check;
    if (!answer.ok) {
      return { ok: false, reason: answer.reason, finding: this.getFinding() };
    }
    const { replies } = this.investigation.snapshot();
    const rules = replies.find((reply) => reply.organisation === check.org.id).services;
    return { ok: true, rules: rules, finding: this.getFinding() };
  }

  /**
   * Record that the visitor chose not to ask an organisation.
   *
   * :param name: The organisation's name.
   */
  declineOrganisation(name) {
    const check = this.checkAsk(name);
    if (check.ok) {
      this.investigation.decline(check.org.id);
    }
  }

  /**
   * Run the demo story with no AI and no key: the same steps, checks and approvals as
   * the assistant, with code choosing who to ask next.
   *
   * :param approve: Asks the visitor about one organisation by name, and gives true or false.
   * :return: {ok: true}, or {ok: false, reason} when something else is being asked.
   */
  async runExample(approve) {
    const asking = this.investigation.snapshot().organisations.some((org) => org.status === "asking");
    if (this.exampleRunning || asking) {
      return { ok: false, reason: "Catch-22 is asking an organisation. Try again when it has answered." };
    }
    this.exampleRunning = true;
    try {
      this.investigation.setSituation(EXAMPLE);
      this.investigation.reset();
      let next = this.getFinding().ask_next;
      while (next) {
        if (await approve(next)) {
          await this.askOrganisation(next);
        } else {
          this.declineOrganisation(next);
        }
        next = this.getFinding().ask_next;
      }
      return { ok: true };
    } finally {
      this.exampleRunning = false;
    }
  }

  /**
   * Check a route without saving it.
   *
   * :param args: The route, with steps of organisation and document.
   * :return: {ok: true, steps} with readable steps, or {ok: false, reason}.
   */
  checkRoute(args) {
    const steps = (args && args.steps) || [];
    if (!Array.isArray(steps) || steps.length === 0) {
      return { ok: false, reason: "The route has no steps." };
    }
    if (steps.length > MAX_STEPS) {
      return { ok: false, reason: `A route can have at most ${MAX_STEPS} steps.` };
    }
    const readable = [];
    const seen = new Set();
    for (const step of steps) {
      const org = ORGANISATIONS.find((item) => item.name === step.organisation);
      if (!org) {
        return { ok: false, reason: `Catch-22 does not know an organisation called "${step.organisation}".` };
      }
      if (!Object.hasOwn(DOCUMENTS, step.document)) {
        return { ok: false, reason: `"${step.document}" is not a document Catch-22 knows.` };
      }
      if (!org.gives.includes(step.document)) {
        return { ok: false, reason: `${org.name} does not give this document: ${DOCUMENTS[step.document]}.` };
      }
      if (seen.has(step.document)) {
        return { ok: false, reason: `The route gets ${DOCUMENTS[step.document]} twice. Each document needs one step.` };
      }
      seen.add(step.document);
      readable.push({ organisation: step.organisation, document: step.document, label: DOCUMENTS[step.document] });
    }
    return { ok: true, steps: readable };
  }

  /**
   * Save a route the visitor agreed, and show it on the page.
   *
   * :param args: The route, with steps of organisation and document.
   * :return: {ok: true, route_number, steps}, or {ok: false, reason} with nothing saved.
   */
  saveRoute(args) {
    const check = this.checkRoute(args);
    if (!check.ok) {
      return check;
    }
    const route = { route_number: this.routes.length + 1, steps: check.steps };
    this.routes.push(route);
    this.render();
    return { ok: true, ...structuredClone(route) };
  }

  /**
   * Show the saved routes in the page's list.
   */
  render() {
    const list = typeof document === "undefined" ? null : document.getElementById("saved-routes");
    if (!list) {
      return;
    }
    const items = this.routes.map((route) => {
      // Each route is drawn as a line of stops. The label reads the whole route aloud.
      const item = document.createElement("li");
      item.setAttribute("aria-label", `Route ${route.route_number}: ${route.steps.map((step) => `${step.label} from ${step.organisation}`).join(", then ")}`);
      const number = document.createElement("p");
      number.className = "route-number";
      number.textContent = `Route ${route.route_number}`;
      const steps = document.createElement("ol");
      steps.className = "route-steps";
      steps.setAttribute("aria-hidden", "true");
      steps.append(...route.steps.map((step) => {
        const stop = document.createElement("li");
        stop.className = "stop";
        const from = document.createElement("small");
        from.textContent = `from ${step.organisation}`;
        stop.append(step.label, from);
        return stop;
      }));
      item.append(number, steps);
      return item;
    });
    list.replaceChildren(...items);
    const empty = document.getElementById("no-routes");
    if (empty) {
      empty.hidden = this.routes.length > 0;
    }
  }
}

/**
 * The page's entry point for site.js and site-actions.js.
 */
export class App {
  static page = new Planner();
}
