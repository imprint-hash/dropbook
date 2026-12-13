// Every hand-written page (used by /test and as the model's examples) parses cleanly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createParser } from "@openuidev/lang-core";
import { programs } from "../src/desk/fixtures.ts";

const spec = JSON.parse(readFileSync(new URL("../src/generated/desk-spec.json", import.meta.url), "utf8"));
for (const [name, program] of Object.entries(programs)) {
  test(`page "${name}" parses against the Dropbook library`, () => {
    const r = createParser(spec.schema, spec.root).parse(program.replaceAll("{{id}}", "d1"));
    assert.ok(r.root, "has a root Screen");
    assert.deepEqual(r.meta.errors, []);
    assert.deepEqual(r.meta.unresolved, []);
    assert.deepEqual(r.meta.orphaned, []);
  });
}
