// Lets Node's built-in test runner load the app's TypeScript as written: extensionless
// relative imports and the "@/" alias resolve to .ts files under src/. No packages needed.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const src = new URL("../src/", import.meta.url);

export async function resolve(specifier, context, next) {
  let spec = specifier;
  if (spec.startsWith("@/")) spec = new URL(spec.slice(2), src).href;
  const isRelative = spec.startsWith(".") || spec.startsWith("file:");
  if (isRelative && !/\.[cm]?[jt]sx?$|\.json$/.test(spec)) {
    const base = spec.startsWith("file:") ? spec : new URL(spec, context.parentURL).href;
    for (const ext of [".ts", "/index.ts"]) {
      if (existsSync(fileURLToPath(base + ext))) return next(base + ext, context);
    }
  }
  return next(spec, context);
}
