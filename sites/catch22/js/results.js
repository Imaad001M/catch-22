// Shows the investigation on the page, with the "Run the example" button.
// A map can replace or join this: both only need App.page.investigation.subscribe().
import { describe } from "./describe.js";
import { DOCUMENTS } from "./documents.js";

/**
 * What the page says for each organisation's status.
 */
const STATUS = Object.freeze({
  not_asked: "Not asked yet",
  asking: "Asking now…",
  answered: "Answered",
  declined: "You chose not to ask",
  failed: "No usable answer",
});

/**
 * Draws a snapshot into the page's own elements. Text from other sites is only ever set
 * as text, never as HTML.
 */
export class Results {
  /**
   * Draw now and after every change, and connect the button.
   *
   * :param page: The page object.
   * :param approve: Asks the visitor about one organisation by name.
   */
  static mount(page, approve) {
    page.investigation.subscribe(Results.draw);
    const button = document.getElementById("run-example");
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const outcome = await page.runExample(approve);
        if (!outcome.ok) {
          document.getElementById("finding").textContent = outcome.reason;
        }
      } finally {
        button.disabled = false;
        button.focus();
      }
    });
  }

  /**
   * Draw one snapshot.
   *
   * :param snapshot: The snapshot from Investigation.
   */
  static draw(snapshot) {
    const label = (id) => DOCUMENTS[id];
    Results.fill("goal", [label(snapshot.goal)], "stop stop-goal");
    Results.fill("have", snapshot.have.length ? snapshot.have.map(label) : ["Nothing yet"], "stop");
    for (const org of snapshot.organisations) {
      const status = document.getElementById(`status-${org.id}`);
      status.textContent = STATUS[org.status];
      status.setAttribute("data-status", org.status);
    }
    const found = describe(snapshot);
    document.getElementById("finding").textContent = found.headline;
    for (const id of ["loops", "route", "fixes", "problems"]) {
      Results.fill(id, found[id], id === "route" ? "stop" : "");
      document.getElementById(`${id}-block`).hidden = found[id].length === 0;
    }
    // Each step is a stop in its organisation's own colour.
    const colors = new Map(snapshot.organisations.map((org) => [org.id, org.color]));
    snapshot.result.route.forEach((step, index) => {
      document.getElementById("route").children[index].setAttribute("style", `--stop: ${colors.get(step.organisation)}`);
    });
  }

  /**
   * Put one list item per sentence in a list.
   *
   * :param id: The list's id.
   * :param sentences: The sentences.
   * :param className: The class for each item, if any.
   */
  static fill(id, sentences, className = "") {
    document.getElementById(id).replaceChildren(...sentences.map((sentence) => {
      const item = document.createElement("li");
      item.className = className;
      item.textContent = sentence;
      return item;
    }));
  }
}
