// The Morning book: pages the dispatcher pinned. A pin keeps the page's program (its layout and
// its Query/Mutation wiring), never its numbers. When the book opens, each pinned program runs
// again against the data, so the numbers are today's and no model is asked to write anything.
import { keyOf } from "./page-links";

export type Pin = { key: string; request: string; title: string; program: string; pinnedAt: string };

export const MAX_PINS = 6;
const STORE = "dropbook.morning.v1";

/** The page's own title, from root = Screen("Title", ...). */
export function titleOf(program: string, request: string): string {
  return program.match(/Screen\(\s*"([^"\\]{1,40})"/)?.[1] ?? request;
}

/** Pins can only hold pages that read live data, or they would just be a photo of yesterday. */
export const readsLiveData = (program: string) => /\bQuery\(\s*"/.test(program);

export function addPin(pins: Pin[], request: string, program: string, now = new Date()): Pin[] {
  const key = keyOf(request);
  const pin: Pin = { key, request, title: titleOf(program, request), program, pinnedAt: now.toISOString() };
  const rest = pins.filter((p) => p.key !== key);
  return [...rest, pin].slice(-MAX_PINS);
}

export const removePin = (pins: Pin[], request: string) => pins.filter((p) => p.key !== keyOf(request));
export const isPinned = (pins: Pin[], request: string) => pins.some((p) => p.key === keyOf(request));

/** "pinned Mon" / "pinned today", in the book's handwriting. */
export function pinnedLabel(pin: Pin, now = new Date()): string {
  const d = new Date(pin.pinnedAt);
  if (d.toDateString() === now.toDateString()) return "pinned today";
  return "pinned " + d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

// Pins live in this browser (localStorage), so they are still there tomorrow morning.
export function loadPins(): Pin[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(raw) ? raw.filter((p) => p && typeof p.program === "string" && typeof p.request === "string") : [];
  } catch {
    return [];
  }
}

export function savePins(pins: Pin[]) {
  try {
    localStorage.setItem(STORE, JSON.stringify(pins));
  } catch {
    // Full storage: the pin simply doesn't stick.
  }
}
