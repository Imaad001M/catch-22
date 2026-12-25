import assert from "node:assert/strict";
import test from "node:test";
import { findRoute } from "./deadlock.js";
import { DEMO_GOAL, DEMO_HAVE, DEMO_ORGANISATIONS } from "./demo-data.js";

// An organisation with one service, both named by the same id.
function org(id, needs, gives, exceptions) {
  return { organisation: id, name: id, services: [{ id, name: id, needs, gives, exceptions }] };
}

function visited(route) {
  return route.map((step) => step.organisation);
}

test("demo: finds the bank and landlord loop, then the way out", () => {
  const result = findRoute(DEMO_ORGANISATIONS, DEMO_HAVE, DEMO_GOAL);
  assert.equal(result.status, "way_out");
  assert.deepEqual(result.loops, [[
    { organisation: "bank", service: "open_account", needs: "proof_of_address" },
    { organisation: "landlord", service: "sign_lease", needs: "bank_account" },
  ]]);
  assert.deepEqual(visited(result.route), ["university", "bank", "landlord", "phone_company"]);
  assert.deepEqual(result.route[1], {
    organisation: "bank",
    service: "open_account",
    uses: ["passport", "enrolment_letter"],
    gives: ["bank_account"],
    exceptions: [{ replaces: "proof_of_address", accepts: "enrolment_letter", condition: "New students only" }],
  });
  assert.deepEqual(result.missing, []);
});

test("demo: without the exception there is no way out", () => {
  const organisations = structuredClone(DEMO_ORGANISATIONS);
  delete organisations[0].services[0].exceptions;
  const result = findRoute(organisations, DEMO_HAVE, DEMO_GOAL);
  assert.equal(result.status, "no_way_out");
  assert.deepEqual(result.route, []);
  assert.equal(result.loops[0].length, 2);
});

test("demo: someone who already has proof of address meets no loop", () => {
  const result = findRoute(DEMO_ORGANISATIONS, ["passport", "proof_of_address"], DEMO_GOAL);
  assert.equal(result.status, "clear");
  assert.deepEqual(result.loops, []);
  assert.deepEqual(visited(result.route), ["bank", "phone_company"]);
});

test("orders steps by dependency, whatever order the sites reply in", () => {
  const organisations = [org("c", ["b_doc"], ["c_doc"]), org("b", ["a_doc"], ["b_doc"]), org("a", [], ["a_doc"])];
  assert.deepEqual(visited(findRoute(organisations, [], "c_doc").route), ["a", "b", "c"]);
});

test("leaves out steps the goal does not need", () => {
  const organisations = [org("extra", [], ["extra_doc"]), org("other", [], ["goal"])];
  assert.deepEqual(visited(findRoute(organisations, [], "goal").route), ["other"]);
});

test("does not use an exception when the normal rules work", () => {
  const organisations = [
    org("shortcut", [], ["letter"]),
    org("office", [], ["form"]),
    org("bank", ["form"], ["goal"], [{ replaces: "form", accepts: "letter" }]),
  ];
  const result = findRoute(organisations, [], "goal");
  assert.equal(result.status, "clear");
  assert.deepEqual(visited(result.route), ["office", "bank"]);
  assert.deepEqual(result.route[1].exceptions, []);
});

test("an exception does not help when its replacement is out of reach", () => {
  const organisations = [org("bank", ["form"], ["goal"], [{ replaces: "form", accepts: "letter" }])];
  assert.equal(findRoute(organisations, [], "goal").status, "no_way_out");
});

test("reports a document that no site gives, without inventing a loop", () => {
  const result = findRoute([org("bank", ["birth_certificate"], ["goal"])], [], "goal");
  assert.equal(result.status, "no_way_out");
  assert.deepEqual(result.missing, ["birth_certificate"]);
  assert.deepEqual(result.loops, []);
});

test("reports a goal that no site gives", () => {
  assert.deepEqual(findRoute(DEMO_ORGANISATIONS, DEMO_HAVE, "driving_licence").missing, ["driving_licence"]);
});

test("ignores loops that do not block the goal", () => {
  const organisations = [org("a", ["b_doc"], ["a_doc"]), org("b", ["a_doc"], ["b_doc"]), org("c", ["lost"], ["goal"])];
  assert.deepEqual(findRoute(organisations, [], "goal").loops, []);
});

test("finds a loop through three organisations once", () => {
  const organisations = [org("a", ["c_doc"], ["a_doc"]), org("b", ["a_doc"], ["b_doc"]), org("c", ["b_doc"], ["c_doc"])];
  const { loops } = findRoute(organisations, [], "a_doc");
  assert.equal(loops.length, 1);
  assert.deepEqual(loops[0].map((step) => step.organisation), ["a", "c", "b"]);
});

test("finds a service that needs what only it gives", () => {
  assert.deepEqual(findRoute([org("a", ["badge"], ["badge"])], [], "badge").loops, [
    [{ organisation: "a", service: "a", needs: "badge" }],
  ]);
});

test("returns no steps when the user already has the goal", () => {
  const result = findRoute(DEMO_ORGANISATIONS, ["phone_plan"], "phone_plan");
  assert.equal(result.status, "already_have");
  assert.deepEqual(result.route, []);
});

test("demo: asking site by site, the hints lead to the loop and then the way out", () => {
  const known = [];
  const ask = (id) => {
    known.push(DEMO_ORGANISATIONS.find((item) => item.organisation === id));
    return findRoute(known, DEMO_HAVE, DEMO_GOAL);
  };
  assert.deepEqual(findRoute(known, DEMO_HAVE, DEMO_GOAL).lookFor, ["phone_plan"]);
  assert.deepEqual(ask("phone_company").lookFor, ["bank_account", "proof_of_address"]);
  assert.deepEqual(ask("bank").lookFor, ["proof_of_address", "enrolment_letter"]);
  const trapped = ask("landlord");
  assert.equal(trapped.loops.length, 1);
  assert.deepEqual(trapped.lookFor, ["enrolment_letter"]);
  const free = ask("university");
  assert.equal(free.status, "way_out");
  assert.deepEqual(free.lookFor, []);
});

test("hints at what a known giver of an accepted replacement still needs", () => {
  const organisations = [
    org("bank", ["form"], ["goal"], [{ replaces: "form", accepts: "letter" }]),
    org("office", ["form"], ["form"]),
    org("school", ["offer"], ["letter"]),
  ];
  assert.deepEqual(findRoute(organisations, [], "goal").lookFor, ["offer"]);
});

test("does not hint at a need that an exception already covers", () => {
  const organisations = [org("bank", ["form", "stamp"], ["goal"], [{ replaces: "form", accepts: "letter" }])];
  assert.deepEqual(findRoute(organisations, ["letter"], "goal").lookFor, ["stamp"]);
});

test("gives no hints once there is a route or the user has the goal", () => {
  assert.deepEqual(findRoute([org("a", [], ["goal"])], [], "goal").lookFor, []);
  assert.deepEqual(findRoute([], ["goal"], "goal").lookFor, []);
});
