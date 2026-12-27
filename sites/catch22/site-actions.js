// Registers the Catch-22 site's operations with the agent runtime.
import { App, DOCUMENTS } from "./js/page.js";
import { ORGANISATIONS } from "./js/organisations.js";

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
    actions.register(SiteActions.readSituationAction());
    actions.register(SiteActions.saveRouteAction());
  }

  /**
   * Describe the read of the visitor's situation.
   *
   * :return: The action definition.
   */
  static readSituationAction() {
    return {
      name: "get_situation",
      description: "Read the visitor's goal, the documents they already have, the organisations Catch-22 can ask with their page links, and the routes saved so far. Call it first in each turn that needs any of these.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.readSituation,
    };
  }

  /**
   * Return the situation.
   *
   * :return: Plain JSON data.
   */
  static readSituation() {
    return App.page.getSituation();
  }

  /**
   * Describe saving a route, which the visitor must confirm.
   *
   * :return: The action definition.
   */
  static saveRouteAction() {
    return {
      name: "save_route",
      description: "Save a route to the visitor's page: the order in which to get documents, each from one organisation. Call it only when the visitor asks to save a route, with the steps they agreed. The browser asks the visitor to confirm. Returns the route number, or ok false with a reason.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["steps"],
        properties: {
          steps: {
            type: "array",
            minItems: 1,
            maxItems: 8,
            description: "The steps in order.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["organisation", "document"],
              properties: {
                organisation: { type: "string", enum: ORGANISATIONS.map((org) => org.name), description: "The organisation to visit." },
                document: { type: "string", enum: Object.keys(DOCUMENTS), description: "The document it gives." },
              },
            },
          },
        },
      },
      execute: SiteActions.saveRoute,
    };
  }

  /**
   * Save through the page's own function.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The receipt.
   */
  static saveRoute(args) {
    return App.page.saveRoute(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
