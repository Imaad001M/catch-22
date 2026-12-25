// The page object. The assistant reads the same rules the page lists.
import { REQUIREMENTS } from "./requirements.js";

/**
 * Ashgrove University's page. The page lists its rules in index.html, and this object gives them
 * to the assistant.
 */
export class App {
  static page = {
    /**
     * Return the published rules and the link to this page.
     *
     * :param pageUrl: The address of this site's home page.
     * :return: A fresh copy of the rules, with the page's link.
     */
    getRequirements(pageUrl) {
      return {
        ...structuredClone(REQUIREMENTS),
        page: pageUrl,
      };
    },
  };
}
