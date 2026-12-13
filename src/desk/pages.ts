"use client";
// Pages the model has written, remembered for this browser tab, plus quiet preloading of
// the pages the current one links to. Only the layout is remembered: every number on a
// page still comes from its Query when it opens, so a remembered page is never stale.
import { createParser } from "@openuidev/react-lang";
import { library } from "./library";
import { fromTemplate, keyOf, toTemplate } from "./page-links";

export { linksIn } from "./page-links";

const SAVED = "dropbook.pages.v1";
const parser = createParser(library.toJSONSchema(), "Screen");
const cache: Record<string, string> =
  typeof window !== "undefined" ? JSON.parse(sessionStorage.getItem(SAVED) ?? "{}") : {};
const pending = new Map<string, Promise<string>>();

/** A finished program that parses cleanly against our library. */
export function isGoodPage(program: string) {
  const r = parser.parse(program);
  return r.root !== null && !r.meta.incomplete && r.meta.errors.length === 0 && r.meta.unresolved.length === 0;
}

function remember(request: string, program: string) {
  if (!isGoodPage(program)) return;
  const stored = toTemplate(request, program);
  if (stored === null) return;
  cache[keyOf(request)] = stored;
  try {
    sessionStorage.setItem(SAVED, JSON.stringify(cache));
  } catch {
    // A full sessionStorage only costs a rewrite next time.
  }
}

/** The remembered page for this request, if there is one. */
export function rememberedPage(request: string): string | null {
  const stored = cache[keyOf(request)];
  if (!stored) return null;
  return fromTemplate(request, stored);
}

/** Ask the model for a page. onChunk sees the program grow while it streams. */
export function writePage(request: string, onChunk?: (soFar: string) => void): Promise<string> {
  const running = pending.get(keyOf(request));
  // Already being preloaded: wait for it rather than asking twice.
  if (running) {
    return running.then(
      () => rememberedPage(request) ?? fetchPage(request, onChunk),
      () => fetchPage(request, onChunk),
    );
  }
  return fetchPage(request, onChunk);
}

function fetchPage(request: string, onChunk?: (soFar: string) => void): Promise<string> {
  const key = keyOf(request);
  const job = (async () => {
    const res = await fetch("/api/page", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request }),
    });
    if (!res.ok || !res.body) throw new Error(res.status === 503 ? "busy" : `The page couldn't be written (${res.status}).`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let acc = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      acc += decoder.decode(value, { stream: true });
      onChunk?.(acc);
    }
    if (!acc.trim()) throw new Error("busy");
    remember(request, acc);
    return acc;
  })();
  pending.set(key, job);
  const clear = () => pending.get(key) === job && pending.delete(key);
  job.then(clear, clear);
  return job;
}

/** Quietly write (or fetch already-written) pages the dispatcher is likely to tap next. */
export async function preload(requests: string[]) {
  const todo = requests.filter((r) => !rememberedPage(r) && !pending.has(keyOf(r))).slice(0, 3);
  const next = async (): Promise<void> => {
    const r = todo.shift();
    if (!r) return;
    await writePage(r).catch(() => undefined);
    return next();
  };
  await Promise.all([next(), next()]);
}
