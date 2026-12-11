// Parses every hand-written screen against the desk library and fails on any error.
import { readFileSync } from "node:fs";
import { createParser } from "@openuidev/lang-core";
import { programs } from "../src/desk/fixtures.ts";

const spec = JSON.parse(readFileSync(new URL("../src/generated/desk-spec.json", import.meta.url), "utf8"));
let bad = 0;
for (const [name, program] of Object.entries(programs)) {
  const r = createParser(spec.schema, spec.root).parse(program);
  const errs = r.meta.errors;
  const ok = r.root !== null && !r.meta.incomplete && errs.length === 0 && r.meta.unresolved.length === 0 && r.meta.orphaned.length === 0;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`, ok ? "" : JSON.stringify({ errs, unresolved: r.meta.unresolved, orphaned: r.meta.orphaned }));
}
process.exit(bad ? 1 : 0);
