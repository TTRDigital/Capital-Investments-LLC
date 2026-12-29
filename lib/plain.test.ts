import { test } from "node:test";
import assert from "node:assert/strict";
import { plain, pressTitle } from "./plain.ts";

const HREF = "/services/property-management/";

test("a title typed as a link gives its words and, apart from them, the address", () => {
  for (const typed of [`[Property Management](${HREF})`, `**[Property Management](${HREF})**`, `[**Property Management**](${HREF})`, `**[**Property Management**](${HREF})**`])
    assert.deepEqual(pressTitle(typed), { label: "Property Management", href: HREF }, typed);
  assert.deepEqual(pressTitle(`Our [Property Management](${HREF}) team`), { label: "Our Property Management team", href: HREF });
  assert.deepEqual(pressTitle("[Property Management]()"), { label: "Property Management", href: undefined });
});

test("a title without a link is kept as typed, and an empty one is no error", () => {
  for (const typed of ["Acquisition & Sales", "Our *Services*", "Class A (Office) [Brickell]", "Q1_Q2 report"]) assert.deepEqual(pressTitle(typed), { label: typed });
  assert.deepEqual(pressTitle(undefined), { label: "" });
});

test("plain takes the marks out of a link's words too", () => {
  assert.equal(plain(`See [**our** _services_](${HREF}) *today*\nor call`), "See our services today or call");
});
