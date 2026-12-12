// Writes one Dropbook page: the tap's request goes to the model through OpenUI Gateway,
// and the page streams back as OpenUI Lang. The full prompt (not cloud mode) is used so
// the model is taught Query, Mutation and our tools.
import { createOpenAI } from "@ai-sdk/openai";
import { generateSystemPrompt, type LibrarySpec } from "@openuidev/lang-core";
import { streamText } from "ai";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promptOptions } from "@/desk/prompt-options";

const gateway = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: process.env.THESYS_API_KEY });
const MODEL = process.env.DROPBOOK_MODEL ?? "google/gemini-3.6-flash-free";

let system: string | null = null;
function systemPrompt() {
  if (!system) {
    const library = JSON.parse(readFileSync(join(process.cwd(), "src/generated/desk-spec.json"), "utf8")) as LibrarySpec;
    system = generateSystemPrompt({ library, promptOptions });
  }
  return system;
}

export async function POST(req: Request) {
  const { request } = (await req.json().catch(() => ({}))) as { request?: string };
  const ask = String(request ?? "Show today").slice(0, 200);
  const result = streamText({ model: gateway.chat(MODEL), system: systemPrompt(), prompt: ask });
  return result.toTextStreamResponse({ headers: { "X-Dropbook-Model": MODEL } });
}
