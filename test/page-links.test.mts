// The page cache shares one layout across drops and preloads the pages a page links to.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fromTemplate, keyOf, linksIn, toTemplate } from "../src/desk/page-links.ts";

const collect = `root = Screen("Collect", [card])
pay = Query("drop_payment", { delivery: "d3" }, {})
make = Mutation("collect_link", { delivery: "d3" })`;

test("one Collect layout serves every drop", () => {
  assert.equal(keyOf("Collect drop d3"), keyOf("collect  drop D9".replace("D9", "d9")));
  const stored = toTemplate("Collect drop d3", collect)!;
  assert.ok(!stored.includes("d3"));
  assert.equal(fromTemplate("Collect drop d12", stored), collect.replaceAll('"d3"', '"d12"'));
});

test("a page whose id appears outside a plain string is not shared", () => {
  assert.equal(toTemplate("Collect drop d3", `${collect}\nnote = Note(d3)`), null);
});

test("finds fixed links and one sample of each per-drop link", () => {
  const today = `a = Btn("x", @ToAssistant("Show sellers"))
b = Row(d.title, "", "", "done", [Btn("Collect", @ToAssistant("Collect drop " + d.id))])
c = Btn("y", @ToAssistant("Show sellers"))`;
  assert.deepEqual(linksIn(today), ["Collect drop d1", "Show sellers"]);
});
