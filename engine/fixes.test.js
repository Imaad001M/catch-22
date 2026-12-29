import assert from "node:assert/strict";
import test from "node:test";
import { findRoute } from "./deadlock.js";
import { DEMO_GOAL, DEMO_HAVE, DEMO_ORGANISATIONS } from "./demo-data.js";
import { applyFix, dropException, findFixes } from "./fixes.js";
import { checkRequirements } from "./requirements.js";

// An organisation with one service, both named by the same id.
function org(id, needs, gives, exceptions) {
  return { organisation: id, name: id, services: [{ id, name: id, needs, gives, exceptions }] };
}

// A copy with the fix made and every exception removed.
function apply(organisations, fix) {
  const copy = structuredClone(organisations);
  for (const item of copy) {
    for (const service of item.services) {
      delete service.exceptions;
      if (item.organisation === fix.organisation && service.id === fix.service) {
        service.needs = service.needs.map((need) => (need === fix.replaces ? fix.accepts : need));
      }
    }
  }
  return copy;
}

const demoFixes = () => findFixes(DEMO_ORGANISATIONS, DEMO_HAVE, DEMO_GOAL);

test("demo: suggests four fixes, widening the existing exception first", () => {
  assert.deepEqual(demoFixes(), [
    { organisation: "bank", service: "open_account", replaces: "proof_of_address", accepts: "enrolment_letter", widens: "New students only" },
    { organisation: "bank", service: "open_account", replaces: "proof_of_address", accepts: "offer_letter", widens: null },
    { organisation: "landlord", service: "sign_lease", replaces: "bank_account", accepts: "offer_letter", widens: null },
    { organisation: "landlord", service: "sign_lease", replaces: "bank_account", accepts: "enrolment_letter", widens: null },
  ]);
});

test("demo: every fix really clears the goal under the normal rules", () => {
  for (const fix of demoFixes()) {
    const result = findRoute(apply(DEMO_ORGANISATIONS, fix), DEMO_HAVE, DEMO_GOAL);
    assert.equal(result.status, "clear");
  }
});

test("does not change its input", () => {
  const organisations = structuredClone(DEMO_ORGANISATIONS);
  const have = [...DEMO_HAVE];
  findFixes(organisations, have, DEMO_GOAL);
  assert.deepEqual(organisations, DEMO_ORGANISATIONS);
  assert.deepEqual(have, DEMO_HAVE);
});

test("marks an exception with no condition with an empty string", () => {
  const organisations = [
    org("school", [], ["letter"]),
    org("bank", ["address"], ["account"], [{ replaces: "address", accepts: "letter" }]),
    org("landlord", ["account"], ["address"]),
  ];
  assert.equal(findFixes(organisations, [], "account")[0].widens, "");
});

test("suggests nothing when the goal is held or already clear", () => {
  assert.deepEqual(findFixes(DEMO_ORGANISATIONS, ["phone_plan"], DEMO_GOAL), []);
  assert.deepEqual(findFixes(DEMO_ORGANISATIONS, ["passport", "proof_of_address"], DEMO_GOAL), []);
});

test("suggests nothing when a document is missing and there is no loop", () => {
  assert.deepEqual(findFixes([org("bank", ["birth_certificate"], ["goal"])], ["passport"], "goal"), []);
});

test("suggests nothing when two separate loops block the goal", () => {
  const organisations = [
    org("shop", ["a_doc", "c_doc"], ["goal"]),
    org("a", ["b_doc"], ["a_doc"]),
    org("b", ["a_doc"], ["b_doc"]),
    org("c", ["d_doc"], ["c_doc"]),
    org("d", ["c_doc"], ["d_doc"]),
  ];
  assert.equal(findRoute(organisations, ["passport"], "goal").loops.length, 2);
  assert.deepEqual(findFixes(organisations, ["passport"], "goal"), []);
});

// The demo with one organisation's reply changed, which must still be a valid reply.
function changed(id, change) {
  return DEMO_ORGANISATIONS.map((reply) => (reply.organisation === id ? checkRequirements(change(reply)) : reply));
}

test("applyFix makes the suggested change and leaves the real rules alone", () => {
  const before = structuredClone(DEMO_ORGANISATIONS);
  for (const fix of demoFixes()) {
    const { status, loops } = findRoute(changed(fix.organisation, (reply) => applyFix(reply, fix)), DEMO_HAVE, DEMO_GOAL);
    assert.deepEqual({ status, loops }, { status: "clear", loops: [] });
  }
  assert.deepEqual(DEMO_ORGANISATIONS, before);
});

test("dropException takes away the way out and leaves the real rules alone", () => {
  const before = structuredClone(DEMO_ORGANISATIONS);
  const [{ organisation, service, exceptions: [exception] }] = findRoute(DEMO_ORGANISATIONS, DEMO_HAVE, DEMO_GOAL)
    .route.filter((step) => step.exceptions.length);
  const without = changed(organisation, (reply) => dropException(reply, { service, ...exception }));
  const result = findRoute(without, DEMO_HAVE, DEMO_GOAL);
  assert.equal(result.status, "no_way_out");
  assert.equal(result.loops.length, 1);
  assert.deepEqual(DEMO_ORGANISATIONS, before);
});
