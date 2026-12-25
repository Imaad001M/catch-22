// The read this site shares with other agent sites, through its action bridge.
// It returns only what the public page already shows, so every site may read it ("*").
import { App } from "../js/page.js";

/**
 * Shares Ashgrove University's published rules with the sites that call its network.
 */
class BridgeActions {
  /**
   * Every site on the web: the rules are public facts, the same as on the page.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readRequirementsAction());
  }

  /**
   * Describe the shared read, with the page action's name and input.
   *
   * :return: The action definition.
   */
  static readRequirementsAction() {
    return {
      name: "get_requirements",
      description: "Read Ashgrove University's published rules: the documents it needs before it gives an enrolment letter for students who accepted a place, the documents it gives, the documents it accepts instead and for whom, what it cannot help with, and the link to its page. Changes nothing. Call it before answering any question about documents or requirements, in each turn that needs it.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readRequirements,
    };
  }

  /**
   * Return the rules, with the link to this site's page.
   *
   * :return: The rules as plain JSON data.
   */
  static readRequirements() {
    return App.page.getRequirements(new URL("../", import.meta.url).href);
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
