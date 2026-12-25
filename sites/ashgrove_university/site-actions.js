// Registers this website's one operation with the agent runtime: reading its rules.
import { App } from "./js/page.js";

/**
 * Describes the site's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readRequirementsAction());
  }

  /**
   * Describe the read action that returns the published rules.
   *
   * :return: The action definition.
   */
  static readRequirementsAction() {
    return {
      name: "get_requirements",
      description: "Read Ashgrove University's published rules: the documents it needs before it gives an enrolment letter for students who accepted a place, the documents it gives, the documents it accepts instead and for whom, what it cannot help with, and the link to its page. Changes nothing. Call it before answering any question about documents or requirements, in each turn that needs it.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readRequirements,
    };
  }

  /**
   * Return the rules, with this page's link.
   *
   * :return: The rules as plain JSON data.
   */
  static readRequirements() {
    return App.page.getRequirements(new URL("./", import.meta.url).href);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
