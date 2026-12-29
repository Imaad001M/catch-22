// Turns a snapshot into plain sentences. The page and the assistant use the same ones,
// so the assistant never has to put a rule into its own words.
import { DOCUMENTS } from "./documents.js";

/**
 * Name a document inside a sentence.
 *
 * :param id: The document's id.
 * :return: Its readable name.
 */
function documentName(id) {
  const label = Object.hasOwn(DOCUMENTS, id) ? DOCUMENTS[id] : id.replaceAll("_", " ");
  return label[0].toLowerCase() + label.slice(1);
}

/**
 * Name a document with "a" where English needs it. A site can send an id we don't know,
 * and we can't tell whether that one takes "a", so it gets none.
 *
 * :param id: The document's id.
 * :return: The text, such as "a lease" or "proof of address".
 */
export function aDocument(id) {
  const countable = Object.hasOwn(DOCUMENTS, id) && id !== "proof_of_address";
  return `${countable ? "a " : ""}${documentName(id)}`;
}

/**
 * Join names with commas and a last word.
 *
 * :param items: The names.
 * :param word: The last word, "and" or "or".
 * :return: The text.
 */
function list(items, word = "and") {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;
}

/**
 * Show another site's own words as a short quote, so they can't pass for Catch-22's advice.
 *
 * :param text: The site's text.
 * :return: The quote.
 */
function quote(text) {
  return `"${text.length > 120 ? `${text.slice(0, 120)}…` : text}"`;
}

/**
 * Say where the investigation stands, in one or two sentences.
 *
 * :param snapshot: The snapshot from Investigation.
 * :param name: Gives an organisation's name for its id.
 * :return: The text.
 */
function headline({ goal, organisations, result, askNext, unheard, final }, name) {
  const target = documentName(goal);
  const trapped = result.loops.length > 0;
  if (result.status === "already_have") {
    return `You already have your goal: ${target}.`;
  }
  if (result.status === "clear") {
    return `The normal rules work. There is a route to your ${target}.`;
  }
  if (result.status === "way_out" && !final) {
    const rest = askNext ? `Next, ask ${name(askNext)}` : `There is no answer from ${list(unheard.map(name))}`;
    return `An exception opens a way to your ${target}. ${rest}, because the normal rules may work too.`;
  }
  if (result.status === "way_out") {
    return `${trapped ? "The normal rules trap you" : "The normal rules do not get you there"}, but an exception opens a way to your ${target}.`;
  }
  if (organisations.every((org) => org.status === "not_asked")) {
    return "No organisation has been asked yet.";
  }
  const soFar = trapped ? "These rules trap you." : "There is no route yet.";
  if (askNext) {
    return `${soFar} Next, ask ${name(askNext)}.`;
  }
  if (final) {
    const wanted = result.lookFor.slice(0, 5).map(aDocument);
    const hint = wanted.length ? ` None of them gives ${list(wanted, "or")}, which could help.` : "";
    return `${soFar} All ${organisations.length} organisations answered, and none of them opens a way out.${hint}`;
  }
  return `${soFar} There may still be a way out, because there is no answer from ${list(unheard.map(name))}.`;
}

/**
 * Describe a snapshot.
 *
 * :param snapshot: The snapshot from Investigation.
 * :return: {headline, loops, route, fixes, problems}, where all but headline are lists of
 *   sentences.
 */
export function describe(snapshot) {
  const names = new Map(snapshot.organisations.map((org) => [org.id, org.name]));
  const name = (id) => names.get(id);
  const { loops, route } = snapshot.result;
  return {
    headline: headline(snapshot, name),
    loops: loops.slice(0, 3).map((loop) => `${loop.map((step, index) => (
      `${name(step.organisation)} needs ${aDocument(step.needs)} from ${name(loop[(index + 1) % loop.length].organisation)}`
    )).join(", and ")}.`),
    route: route.map((step) => {
      const bring = step.uses.length ? `bring ${list(step.uses.map(aDocument))}` : "bring nothing";
      const conditions = step.exceptions.map((item) => item.condition).filter(Boolean).map(quote);
      const check = conditions.length ? ` Check this applies to you: ${list(conditions)}.` : "";
      return `${name(step.organisation)}: ${bring}. You get ${list(step.gives.map(aDocument))}.${check}`;
    }),
    // While there are still sites to ask, a rule change would be a guess.
    fixes: (snapshot.askNext ? [] : snapshot.fixes).map((fix) => {
      const everyone = fix.widens === null ? "" : " from everyone";
      const now = fix.widens ? ` Today it does this with a condition: ${quote(fix.widens)}.` : "";
      return `If ${name(fix.organisation)} accepted ${aDocument(fix.accepts)}${everyone} instead of ${aDocument(fix.replaces)}, this trap would disappear.${now}`;
    }),
    problems: snapshot.organisations.filter((org) => org.status === "declined" || org.status === "failed").map((org) => (
      org.status === "declined" ? `${org.name} was not asked, because you chose not to.` : org.reason
    )),
  };
}
