// Pure helpers for the page cache (pages.ts), kept apart so they can be tested in Node.

// "Collect drop d7" and "Collect drop d3" share one layout: the drop id is swapped in.
export const DROP = /\bd\d{1,4}\b/;
export const keyOf = (request: string) => request.trim().toLowerCase().replace(/\s+/g, " ").replace(DROP, "{drop}");

/** The program to store for a request: its drop id becomes a placeholder, or null if it can't be shared safely. */
export function toTemplate(request: string, program: string): string | null {
  const id = request.match(DROP)?.[0];
  if (!id) return program;
  const stored = program.replaceAll(`"${id}"`, '"{drop}"');
  // The id must only appear as a plain string literal, or swapping it could break the page.
  return stored.includes(id) ? null : stored;
}

/** A stored program made concrete for this request. */
export function fromTemplate(request: string, stored: string): string {
  const id = request.match(DROP)?.[0];
  return id ? stored.replaceAll('"{drop}"', `"${id}"`) : stored;
}

/** The pages a program opens. A per-drop link such as @ToAssistant("Collect drop " + d.id)
 * is preloaded once as "Collect drop d1": the layout is shared by every drop. */
export function linksIn(program: string): string[] {
  const fixed = [...program.matchAll(/@ToAssistant\("([^"\\]{3,80})"\)/g)].map((m) => m[1]);
  const perDrop = [...program.matchAll(/@ToAssistant\("([^"\\]{3,60}) " \+ \w+\.id\)/g)].map((m) => `${m[1]} d1`);
  return [...new Set([...perDrop, ...fixed])];
}
