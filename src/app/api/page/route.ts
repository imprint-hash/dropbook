// Writes one Dropbook page: the tap's request goes to the model through OpenUI Gateway
// (or, when its free model is out of quota, to a backup model on Nebius), and the page
// streams back as OpenUI Lang. The full prompt (not cloud mode) is used so
// the model is taught Query, Mutation and our tools.
import { createOpenAI } from "@ai-sdk/openai";
import { createParser, generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";
import { streamText } from "ai";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fromTemplate, keyOf, toTemplate } from "@/desk/page-links";
import { promptOptions } from "@/desk/prompt-options";

const gateway = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: process.env.THESYS_API_KEY });
const MODEL = process.env.DROPBOOK_MODEL ?? "google/gemini-3.6-flash-free";
// Backup writer, used only while the Gateway's free model is refusing. Off unless a key is set.
const nebius = process.env.NEBIUS_API_KEY
  ? createOpenAI({ baseURL: process.env.NEBIUS_BASE_URL ?? "https://api.tokenfactory.nebius.com/v1/", apiKey: process.env.NEBIUS_API_KEY })
  : null;
const BACKUP = process.env.NEBIUS_MODEL ?? "zai-org/GLM-5.3";

let system: string | null = null;
function systemPrompt() {
  if (!system) {
    const library = JSON.parse(readFileSync(join(process.cwd(), "src/generated/desk-spec.json"), "utf8")) as LibrarySpec;
    system = generateSystemPrompt({ library, promptOptions });
  }
  return system;
}

// Layouts the model has written, shared by every visitor on this server. A page's numbers
// come from its Query when it opens, so a layout is safe to reuse; this keeps the free
// model's daily quota for pages nobody has asked for yet.
const written = new Map<string, { stored: string; at: number }>();
const KEEP_MS = 6 * 60 * 60 * 1000;
let parser: ReturnType<typeof createParser> | null = null;
function isGoodPage(program: string) {
  if (!parser) {
    const spec = JSON.parse(readFileSync(join(process.cwd(), "src/generated/desk-spec.json"), "utf8"));
    parser = createParser(spec.schema, spec.root);
  }
  const r = parser.parse(program);
  return r.root !== null && !r.meta.incomplete && r.meta.errors.length === 0 && r.meta.unresolved.length === 0;
}

// After a quota refusal, answer "busy" at once for a minute rather than wait ~10 s to be
// refused again.
let busyUntil = 0;

function quietly(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? e);
  return /free-model|quota|429|rate/i.test(msg) ? "busy" : "failed";
}

export async function POST(req: Request) {
  const { request } = (await req.json().catch(() => ({}))) as { request?: string };
  const ask = String(request ?? "Show today").slice(0, 200);
  const key = keyOf(ask);
  const headers = { "Content-Type": "text/plain; charset=utf-8", "X-Dropbook-Model": MODEL };

  const hit = written.get(key);
  if (hit && Date.now() - hit.at < KEEP_MS) {
    const program = fromTemplate(ask, hit.stored);
    if (program) return new Response(program, { headers: { ...headers, "X-Dropbook-Page": "remembered" } });
  }

  // Try the Gateway (unless it refused a moment ago), then the backup. A refusal from one
  // writer becomes a clear 503 only when no writer is left.
  const writers = [
    ...(Date.now() < busyUntil ? [] : [{ name: MODEL, model: gateway.chat(MODEL), primary: true }]),
    ...(nebius ? [{ name: BACKUP, model: nebius.chat(BACKUP), primary: false }] : []),
  ];
  let why = "busy";
  for (const w of writers) {
    try {
      const { parts, first } = await firstWords(w.model, ask);
      return stream(ask, key, parts, first, { ...headers, "X-Dropbook-Model": w.name });
    } catch (e) {
      console.error(`page writer (${w.name}):`, (e as Error)?.message ?? e);
      why = quietly(e);
      if (w.primary && why === "busy") busyUntil = Date.now() + 60_000;
    }
  }
  return Response.json({ error: why }, { status: 503 });
}

// Read the model's first words before answering, so a refusal (quota, outage) is caught
// here instead of reaching the page as an empty 200.
async function firstWords(model: Parameters<typeof streamText>[0]["model"], ask: string) {
  const parts = streamText({ model, system: systemPrompt(), prompt: ask, maxRetries: 0 }).fullStream[Symbol.asyncIterator]();
  for (;;) {
    const { done, value } = await parts.next();
    if (done) throw new Error("empty answer");
    if (value.type === "error") throw value.error;
    if (value.type === "text-delta" && value.text) return { parts, first: value.text };
  }
}

function stream(ask: string, key: string, parts: AsyncIterator<{ type: string; text?: string; error?: unknown }>, first: string, headers: Record<string, string>) {
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      let all = first;
      ctrl.enqueue(enc.encode(first));
      try {
        for (;;) {
          const { done, value } = await parts.next();
          if (done) break;
          if (value.type === "error") throw value.error;
          if (value.type === "text-delta") {
            all += value.text ?? "";
            ctrl.enqueue(enc.encode(value.text ?? ""));
          }
        }
        const stored = isGoodPage(all) ? toTemplate(ask, all) : null;
        if (stored !== null) written.set(key, { stored, at: Date.now() });
      } catch (e) {
        console.error("page writer, mid-page:", (e as Error)?.message ?? e);
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers });
}
