// The Morning book keeps page programs, not numbers, one pin per page, at most six.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addPin, isPinned, MAX_PINS, pinnedLabel, readsLiveData, removePin, titleOf } from "../src/desk/pins.ts";
import { programs } from "../src/desk/fixtures.ts";

test("a pin takes the page's own title", () => {
  assert.equal(titleOf(programs.late, "Show late deliveries"), "Late");
  assert.equal(titleOf("note = Note(\"hi\")", "Show today"), "Show today");
});

test("only pages that read live data can be pinned", () => {
  assert.ok(readsLiveData(programs.today));
  assert.ok(readsLiveData(programs.late));
  assert.equal(readsLiveData(`root = Screen("Hi", [n])\nn = Note("static")`), false);
});

test("pinning the same page twice keeps one pin, with the newer layout", () => {
  let pins = addPin([], "Show late deliveries", programs.late);
  pins = addPin(pins, "show  late deliveries", programs.late + "\n");
  assert.equal(pins.length, 1);
  assert.ok(pins[0].program.endsWith("\n"));
  assert.ok(isPinned(pins, "Show late deliveries"));
  assert.equal(removePin(pins, "Show late deliveries").length, 0);
});

test("the book holds at most six pins; the oldest goes first", () => {
  let pins = addPin([], "page 0", programs.today);
  for (let i = 1; i <= MAX_PINS + 1; i++) pins = addPin(pins, `page ${i}`, programs.today);
  assert.equal(pins.length, MAX_PINS);
  assert.equal(pins[0].request, "page 2");
});

test("a pin stores no numbers, only the wiring that fetches them", () => {
  const pin = addPin([], "Show today", programs.today)[0];
  assert.ok(pin.program.includes('Query("today_summary"'));
  assert.equal(/₦\s?\d/.test(pin.program), false);
});

test("pinned labels read like handwriting", () => {
  const now = new Date("2026-12-15T08:00:00");
  const [pin] = addPin([], "Show today", programs.today, new Date("2026-12-14T17:00:00"));
  assert.equal(pinnedLabel(pin, now), "pinned Mon 14 Dec");
  assert.equal(pinnedLabel({ ...pin, pinnedAt: now.toISOString() }, now), "pinned today");
});
