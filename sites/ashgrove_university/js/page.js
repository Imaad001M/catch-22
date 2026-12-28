// The page object. The assistant reads the same rules the page lists.
import { REQUIREMENTS } from "./requirements.js";

/**
 * Ashgrove University's page. The page lists its rules in index.html, and this object gives them
 * to the assistant.
 */
export class App {
  static page = {
    /**
     * Return the published rules, exactly in the team's requirement format, so the
     * deadlock engine can check and read them without changes.
     *
     * :return: A fresh copy of the rules.
     */
    getRequirements() {
      return structuredClone(REQUIREMENTS);
    },
  };
}
