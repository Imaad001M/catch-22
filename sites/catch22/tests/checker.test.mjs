// Checks "Check your own rules" with no browser.
// Run: node --test "sites/catch22/tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { findRoute } from "../engine/deadlock.js";
import { Checker, EXAMPLES, explain, readRules } from "../js/checker.js";
import { StubDocument } from "./stub_document.mjs";

const { supplier, student } = EXAMPLES;
const check = (typed) => explain(readRules(typed));
const titles = (steps) => steps.map((step) => step.title);

test("the supplier's rules make a three-way trap, and the agency opens the way out", () => {
  const found = check(supplier);
  assert.equal(found.headline, "These rules trap people. An exception opens a way out.");
  assert.deepEqual(titles(found.trap), ["Big buyer", "Insurer", "Bank", "Back to Big buyer"]);
  assert.deepEqual(titles(found.route), ["Enterprise agency", "Bank", "Insurer", "Big buyer"]);
  assert.match(found.route[1].detail, /Only if: under a year old$/);
  assert.equal(found.change, "Bank accepts support letter from everyone.");
});

test("without the exception there is no way out, and with an easier insurer there is no trap", () => {
  const change = (row, column, text) => ({
    ...supplier,
    rows: supplier.rows.map((cells, at) => cells.map((cell, index) => (at === row && index === column ? text : cell))),
  });
  assert.equal(check(change(2, 3, "")).headline, "These rules trap people, and there is no way out.");
  assert.equal(check(change(1, 1, "registration")).headline, "No trap. The normal rules lead to the signed contract.");
});

test("the student example has the same rules as the four demo sites", async () => {
  const sites = await Promise.all(["bramble_mobile", "larkspur_bank", "tidewell_lettings", "ashgrove_university"].map(async (id) => (
    JSON.parse(await readFile(new URL(`../../../orgs/${id}.json`, import.meta.url), "utf8"))
  )));
  const rules = ({ needs, gives, exceptions }) => ({ needs, gives, exceptions });
  assert.deepEqual(readRules(student).replies.map((reply) => rules(reply.services[0])), sites.map((site) => rules(site.services[0])));
});

test("typed words match whatever their case, article or accents", () => {
  const { replies, have, goal, label } = readRules({
    have: "A Passport, passport", want: "the Lease", rows: [["Landlord", "passport,, Café receipt", "lease", ""]],
  });
  assert.deepEqual([have, goal, label("lease"), label("cafe_receipt")], [["passport"], "lease", "lease", "Café receipt"]);
  assert.equal(findRoute(replies, have, goal).status, "no_way_out");
  assert.match(check({ have: "", want: "lease", rows: [["Landlord", "deposit", "lease", ""]] }).headline, /Nobody here gives: deposit\./);
});

for (const [name, typed, message] of [
  ["no goal", { want: " " }, /Say which document people want/],
  ["no organisation", { rows: [["", "", "", ""]] }, /Add at least one organisation/],
  ["no name", { rows: [["", "a", "b", ""]] }, /needs a name/],
  ["an exception it can't read", { rows: [["Bank", "a", "b", "maybe c"]] }, /Write Bank's exception like this/],
  ["an exception for something it doesn't need", { rows: [["Bank", "a", "b", "c instead of d"]] }, /Bank doesn't need "d"/],
  ["other alphabets", { have: "旅券" }, /letters from A to Z/],
]) {
  test(`says what to change: ${name}`, () => {
    assert.throws(() => readRules({ ...supplier, ...typed }), message);
  });
}

test("the form shows the result, and a mistake replaces it with what to change", async () => {
  globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), "http://127.0.0.1:8080/");
  Checker.mount();
  const shown = (id) => !document.getElementById(id).hidden;
  assert.equal(document.getElementById("checker-trap").children.length, 4);
  assert.ok(shown("checker-trap-block") && shown("checker-route-block") && shown("checker-change-block"));
  Checker.rows[2][3].value = "a support letter";
  document.getElementById("checker-form").dispatch("input", { target: Checker.rows[2][3] });
  assert.match(document.getElementById("checker-headline").textContent, /Write Bank's exception/);
  assert.ok(!shown("checker-trap-block") && !shown("checker-route-block") && !shown("checker-change-block"));
});
