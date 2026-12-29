// The Catch-22 page object: the visitor's situation and the routes they saved.
// The page's own markup and the assistant both go through App.page, so they share rules.
import { ORGANISATIONS } from "./organisations.js";

/**
 * Readable names for the document ids the organisation sites use.
 */
export const DOCUMENTS = Object.freeze({
  passport: "Passport",
  offer_letter: "University offer letter",
  enrolment_letter: "University enrolment letter",
  bank_account: "Local bank account",
  proof_of_address: "Proof of address",
  lease: "Lease",
  phone_plan: "Phone plan",
});

/**
 * The most steps a saved route may have.
 */
const MAX_STEPS = 8;

/**
 * Keeps the visitor's situation and saved routes, and shows the routes on the page.
 */
class Planner {
  /**
   * Start with the demo story: a new arrival with a passport and an offer letter who
   * wants a phone plan.
   */
  constructor() {
    this.goal = "phone_plan";
    this.have = ["passport", "offer_letter"];
    this.routes = [];
  }

  /**
   * Return the situation, the organisations Catch-22 can ask, and the saved routes.
   *
   * :return: Plain JSON data.
   */
  getSituation() {
    return {
      goal: { id: this.goal, label: DOCUMENTS[this.goal] },
      have: this.have.map((id) => ({ id: id, label: DOCUMENTS[id] })),
      organisations: structuredClone(ORGANISATIONS),
      saved_routes: structuredClone(this.routes),
    };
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
    const names = new Set(ORGANISATIONS.map((org) => org.name));
    const readable = [];
    const seen = new Set();
    for (const step of steps) {
      if (!names.has(step.organisation)) {
        return { ok: false, reason: `Catch-22 does not know an organisation called "${step.organisation}".` };
      }
      if (!Object.hasOwn(DOCUMENTS, step.document)) {
        return { ok: false, reason: `"${step.document}" is not a document Catch-22 knows.` };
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
