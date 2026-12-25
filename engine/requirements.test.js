import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_ORGANISATIONS } from "./demo-data.js";
import { checkRequirements } from "./requirements.js";

// A valid reply with one change made to it.
function bankWith(change) {
  const reply = structuredClone(DEMO_ORGANISATIONS[0]);
  change(reply, reply.services[0]);
  return reply;
}

test("accepts and returns every demo organisation", () => {
  for (const reply of DEMO_ORGANISATIONS) assert.equal(checkRequirements(reply), reply);
});

test("accepts a service that needs nothing", () => {
  const reply = bankWith((_, service) => {
    service.needs = [];
    delete service.exceptions;
  });
  assert.equal(checkRequirements(reply), reply);
});

const BAD = [
  ["a reply that is not an object", () => "I don't know", /reply must be an object/],
  ["a null reply", () => null, /reply must be an object/],
  ["an array reply", () => [], /reply must be an object/],
  ["a badly written id", () => bankWith((r) => { r.organisation = "The Bank"; }), /reply\.organisation/],
  ["a blank name", () => bankWith((r) => { r.name = " "; }), /reply\.name/],
  ["no services", () => bankWith((r) => { r.services = []; }), /reply\.services/],
  ["needs that is not a list", () => bankWith((_, s) => { s.needs = "passport"; }), /services\[0\]\.needs/],
  ["a missing needs list", () => bankWith((_, s) => { delete s.needs; }), /services\[0\]\.needs/],
  ["an empty gives list", () => bankWith((_, s) => { s.gives = []; }), /services\[0\]\.gives/],
  ["a misspelt field", () => bankWith((_, s) => { s.exception = s.exceptions; delete s.exceptions; }), /unknown field exception/],
  ["an exception for something not needed", () => bankWith((_, s) => { s.exceptions[0].replaces = "lease"; }), /exceptions\[0\]\.replaces/],
  ["an exception without a replacement", () => bankWith((_, s) => { delete s.exceptions[0].accepts; }), /exceptions\[0\]\.accepts/],
  ["a condition that is not text", () => bankWith((_, s) => { s.exceptions[0].condition = true; }), /exceptions\[0\]\.condition/],
  ["two services with one id", () => bankWith((r, s) => { r.services.push(structuredClone(s)); }), /services\[1\]\.id/],
];

for (const [name, make, message] of BAD) {
  test(`rejects ${name}`, () => assert.throws(() => checkRequirements(make()), message));
}
