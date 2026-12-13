"use client";
// Pages the model has written, remembered for this browser tab, plus quiet preloading of
// the pages the current one links to. Only the layout is remembered: every number on a
// page still comes from its Query when it opens, so a remembered page is never stale.
import { createParser } from "@openuidev/react-lang";
import { library } from "./library";

const SAVED = "dropbook.pages.v1";
const parser = createParser(library.toJSONSchema(), "Screen");
const cache: Record<string, string> =
  typeof window !== "undefined" ? JSON.parse(sessionStorage.getItem(SAVED) ?? "{}") : {};
const pending = new Map<string, Promise<string>>();

// "Collect drop d7" and "Collect drop d3" share one layout: the drop id is swapped in.
const DROP = /\bd\d{1,4}\b/;
const keyOf = (request: string) => request.trim().toLowerCase().replace(/\s+/g, " ").replace(DROP, "{drop}");

/** A finished program that parses cleanly against our library. */
export function isGoodPage(program: string) {
  const r = parser.parse(program);
  return r.root !== null && !r.meta.incomplete && r.meta.errors.length === 0 && r.meta.unresolved.length === 0;
}

function remember(request: string, program: string) {
  if (!isGoodPage(program)) return;
  const id = request.match(DROP)?.[0];
  // Store with the id as a placeholder, only when the id appears as a plain string literal.
  const stored = id ? program.replaceAll(`"${id}"`, '"{drop}"') : program;
  if (id && stored.includes(id)) return;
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
  const id = request.match(DROP)?.[0];
  return id ? stored.replaceAll('"{drop}"', `"${id}"`) : stored;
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
    if (!res.ok || !res.body) throw new Error(`The page couldn't be written (${res.status}).`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let acc = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      acc += decoder.decode(value, { stream: true });
      onChunk?.(acc);
    }
    remember(request, acc);
    return acc;
  })();
  pending.set(key, job);
  const clear = () => pending.get(key) === job && pending.delete(key);
  job.then(clear, clear);
  return job;
}

/** The pages a program opens with a fixed request, e.g. @ToAssistant("Show sellers"). */
// A per-drop link such as @ToAssistant("Collect drop " + d.id) is preloaded once as
// "Collect drop d1": the layout is shared by every drop.
export function linksIn(program: string): string[] {
  const fixed = [...program.matchAll(/@ToAssistant\("([^"\\]{3,80})"\)/g)].map((m) => m[1]);
  const perDrop = [...program.matchAll(/@ToAssistant\("([^"\\]{3,60}) " \+ \w+\.id\)/g)].map((m) => `${m[1]} d1`);
  return [...new Set([...perDrop, ...fixed])];
}

/** Quietly write the pages the dispatcher is likely to tap next, two at a time. */
export async function preload(requests: string[]) {
  const todo = requests.filter((r) => !rememberedPage(r) && !pending.has(keyOf(r))).slice(0, 5);
  const next = async (): Promise<void> => {
    const r = todo.shift();
    if (!r) return;
    await writePage(r).catch(() => undefined);
    return next();
  };
  await Promise.all([next(), next()]);
}
