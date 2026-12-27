// Shows the investigation as plain text, with the "Run the example" button.
// Person 3's map can replace or join this: both only need App.page.investigation.subscribe().
import { describe } from "./describe.js";
import { DOCUMENTS } from "./documents.js";

/**
 * What the page says for each organisation's status.
 */
const STATUS = Object.freeze({
  not_asked: "not asked yet",
  asking: "asking now",
  answered: "answered",
  declined: "you chose not to ask",
  failed: "no usable answer",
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
    document.getElementById("goal").textContent = label(snapshot.goal);
    document.getElementById("have").textContent = snapshot.have.map(label).join(", ") || "nothing yet";
    const found = describe(snapshot);
    document.getElementById("finding").textContent = found.headline;
    Results.fill("progress", snapshot.organisations.map((org) => `${org.name}: ${STATUS[org.status]}`));
    for (const id of ["loops", "route", "fixes", "problems"]) {
      Results.fill(id, found[id]);
      document.getElementById(`${id}-block`).hidden = found[id].length === 0;
    }
  }

  /**
   * Put one list item per sentence in a list.
   *
   * :param id: The list's id.
   * :param sentences: The sentences.
   */
  static fill(id, sentences) {
    document.getElementById(id).replaceChildren(...sentences.map((sentence) => {
      const item = document.createElement("li");
      item.textContent = sentence;
      return item;
    }));
  }
}
