// "Check your own rules": anyone types what each organisation needs and gives, and the same
// engine looks for a trap. Everything happens on this page. Nothing is sent anywhere.
import { findRoute } from "../engine/deadlock.js";
import { findFixes } from "../engine/fixes.js";
import { checkRequirements } from "../engine/requirements.js";

const MAX_ROWS = 10;

/**
 * Rules to start from. Each row is one organisation: its name, needs, gives and exception.
 * The supplier's rules are made up. The student's are the four demo sites' rules.
 */
export const EXAMPLES = Object.freeze({
  supplier: {
    have: "registration, business plan",
    want: "signed contract",
    rows: [
      ["Big buyer", "registration, proof of insurance", "signed contract", ""],
      ["Insurer", "registration, business account", "proof of insurance", ""],
      ["Bank", "registration, signed contract", "business account", "support letter instead of signed contract if under a year old"],
      ["Enterprise agency", "registration, business plan", "support letter", ""],
    ],
  },
  student: {
    have: "passport, offer letter",
    want: "phone plan",
    rows: [
      ["Phone company", "bank account, proof of address", "phone plan", ""],
      ["Bank", "passport, proof of address", "bank account", "enrolment letter instead of proof of address if New students only"],
      ["Landlord", "passport, bank account", "lease, proof of address", ""],
      ["University", "passport, offer letter", "enrolment letter", ""],
    ],
  },
  empty: { have: "", want: "", rows: [["", "", "", ""], ["", "", "", ""]] },
});

/**
 * Turn typed rules into replies in the requirement format, and check them like a site's.
 *
 * :param typed: {have, want, rows}, all as the visitor typed them.
 * :return: {replies, have, goal, label}, where label gives the typed words for an id.
 * :raises Error: What to change, in words for the visitor.
 */
export function readRules({ have, want, rows }) {
  const words = new Map();
  const id = (text) => {
    const plain = text.trim().replace(/^(an?|the)\s+/i, "");
    const made = plain.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    if (!made) {
      throw new Error(`Write "${text.trim()}" with letters from A to Z.`);
    }
    if (!words.has(made)) {
      words.set(made, plain);
    }
    return made;
  };
  const ids = (text) => [...new Set(text.split(",").filter((part) => part.trim()).map(id))];
  if (!want.trim()) {
    throw new Error("Say which document people want.");
  }
  const replies = rows.filter((row) => row.some((cell) => cell.trim())).map(([name, needs, gives, instead], index) => {
    if (!name.trim() || !gives.trim()) {
      throw new Error("Each organisation needs a name and something it gives.");
    }
    const service = { id: "service", name: name.trim(), needs: ids(needs), gives: ids(gives) };
    if (instead.trim()) {
      const parts = /^(.+?)\s+instead of\s+(.+?)(?:\s+if\s+(.+))?$/i.exec(instead.trim());
      if (!parts) {
        throw new Error(`Write ${name.trim()}'s exception like this: support letter instead of signed contract.`);
      }
      const [, accepts, replaces, condition] = parts;
      if (!service.needs.includes(id(replaces))) {
        throw new Error(`${name.trim()} doesn't need "${replaces}", so it can't accept something instead.`);
      }
      service.exceptions = [{ replaces: id(replaces), accepts: id(accepts), ...(condition && { condition }) }];
    }
    return checkRequirements({ organisation: `org_${index}`, name: name.trim(), services: [service] });
  });
  if (!replies.length) {
    throw new Error("Add at least one organisation.");
  }
  return { replies, have: ids(have), goal: id(want), label: (document) => words.get(document) };
}

/**
 * Look for a trap in checked rules, and put the result into words.
 *
 * :param rules: What readRules() returned.
 * :return: {headline, trap, route, change}. trap and route are lists of {title, detail}.
 */
export function explain({ replies, have, goal, label }) {
  const { status, loops, missing, route } = findRoute(replies, have, goal);
  const [fix] = findFixes(replies, have, goal);
  const name = (id) => replies.find((reply) => reply.organisation === id).name;
  const all = (documents) => documents.map(label).join(", ");
  const trapped = loops.length > 0;
  const headline = {
    already_have: `People already have the ${label(goal)}.`,
    clear: `No trap. The normal rules lead to the ${label(goal)}.`,
    way_out: trapped ? "These rules trap people. An exception opens a way out." : `The normal rules don't lead to the ${label(goal)}, but an exception does.`,
    no_way_out: trapped ? "These rules trap people, and there is no way out." : `There is no way to get the ${label(goal)}. Nobody here gives: ${all(missing)}.`,
  }[status];
  const [loop = []] = loops;
  return {
    headline: headline,
    trap: [
      ...loop.map((step) => ({ title: name(step.organisation), detail: `needs ${label(step.needs)}` })),
      ...loop.slice(0, 1).map((step) => ({ title: `Back to ${name(step.organisation)}`, detail: "" })),
    ],
    route: route.map((step) => {
      const conditions = step.exceptions.map((item) => item.condition).filter(Boolean);
      return {
        title: name(step.organisation),
        detail: `${step.uses.length ? `bring ${all(step.uses)}, ` : ""}get ${all(step.gives)}${conditions.length ? `. Only if: ${conditions.join(", ")}` : ""}`,
      };
    }),
    change: fix ? `${name(fix.organisation)} accepts ${label(fix.accepts)} ${fix.widens === null ? `instead of ${label(fix.replaces)}` : "from everyone"}.` : "",
  };
}

/**
 * Connects the section's form to the engine.
 */
export class Checker {
  static COLUMNS = ["Organisation", "Needs", "Gives", "Accepts instead"];

  /**
   * Load the first example and check again after every change.
   */
  static mount() {
    const select = document.getElementById("checker-example");
    const load = () => Checker.load(EXAMPLES[select.value] ?? EXAMPLES.supplier);
    select.addEventListener("change", load);
    document.getElementById("checker-form").addEventListener("input", (event) => {
      if (event.target !== select) {
        Checker.check();
      }
    });
    document.getElementById("checker-form").addEventListener("submit", (event) => event.preventDefault());
    document.getElementById("checker-add").addEventListener("click", () => {
      const row = Checker.addRow(["", "", "", ""]);
      row[0].focus();
    });
    load();
  }

  /**
   * Fill the form.
   *
   * :param example: One of EXAMPLES.
   */
  static load({ have, want, rows }) {
    document.getElementById("checker-have").value = have;
    document.getElementById("checker-want").value = want;
    Checker.rows = [];
    document.getElementById("checker-rows").replaceChildren();
    rows.forEach(Checker.addRow);
    Checker.check();
  }

  /**
   * Add one organisation's row.
   *
   * :param cells: The text for each column.
   * :return: The row's inputs.
   */
  static addRow(cells) {
    const number = Checker.rows.length + 1;
    const row = document.createElement("tr");
    const inputs = Checker.COLUMNS.map((column, index) => {
      const input = document.createElement("input");
      input.value = cells[index];
      input.maxLength = 200;
      input.setAttribute("aria-label", `${column}, row ${number}`);
      const cell = document.createElement("td");
      cell.setAttribute("data-label", column);
      cell.append(input);
      row.append(cell);
      return input;
    });
    Checker.rows.push(inputs);
    document.getElementById("checker-rows").append(row);
    document.getElementById("checker-add").disabled = Checker.rows.length >= MAX_ROWS;
    return inputs;
  }

  /**
   * Check what is typed now, and show the result or what to change.
   */
  static check() {
    const show = (id, items) => {
      document.getElementById(`${id}-block`).hidden = items.length === 0;
      document.getElementById(id).replaceChildren(...items.map(({ title, detail }) => {
        const stop = document.createElement("li");
        stop.className = "stop";
        const small = document.createElement("small");
        small.textContent = detail;
        stop.append(title, small);
        return stop;
      }));
    };
    let result;
    try {
      result = explain(readRules({
        have: document.getElementById("checker-have").value,
        want: document.getElementById("checker-want").value,
        rows: Checker.rows.map((inputs) => inputs.map((input) => input.value)),
      }));
    } catch (error) {
      result = { headline: error.message, trap: [], route: [], change: "" };
    }
    document.getElementById("checker-headline").textContent = result.headline;
    show("checker-trap", result.trap);
    show("checker-route", result.route);
    document.getElementById("checker-change-block").hidden = !result.change;
    document.getElementById("checker-change").textContent = result.change;
  }
}
