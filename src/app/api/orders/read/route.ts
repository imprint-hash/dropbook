// Reads a seller's WhatsApp order into a waybill. The model pulls the fields out;
// code then checks each one against the pasted text and drops anything it can't find.
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { sellers } from "@/desk/data";
import { checkOrder } from "@/server/order-check";
import { seal, unseal } from "@/server/paystack";
import type { OrderTicket, SellerTicket } from "@/server/tickets";

const gateway = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: process.env.THESYS_API_KEY });
const MODEL = process.env.DROPBOOK_MODEL ?? "google/gemini-3.6-flash-free";


export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = String(b.text ?? "").slice(0, 1500);
  const id = String(b.id ?? "");
  if (text.trim().length < 10) return Response.json({ error: "Paste the seller's message first." }, { status: 400 });
  if (!/^d\d{1,4}$/.test(id)) return Response.json({ error: "Bad drop id." }, { status: 400 });

  const builtIn = sellers.find((s) => s.id === b.seller);
  const added = builtIn ? null : unseal<SellerTicket>(b.sellerToken);
  if (!builtIn && (!added || added.kind !== "seller")) return Response.json({ error: "Pick the seller first." }, { status: 400 });
  const seller = builtIn
    ? { sellerId: builtIn.id, sellerName: builtIn.name, fee: builtIn.feePerDrop }
    : { sellerId: added!.id, sellerName: added!.name, fee: added!.fee, subaccount: added!.subaccount };

  let raw: Record<string, unknown>;
  try {
    const { text: out } = await generateText({
      model: gateway.chat(MODEL),
      system:
        'You read Nigerian online-shop delivery orders sent on WhatsApp. Reply with one JSON object and nothing else: {"customer": string, "phone": string, "address": string, "item": string, "amount": number}. amount is the naira the buyer pays at the door, 0 if the message gives none. Copy words from the message; never guess. Use "" for anything missing.',
      prompt: text,
    });
    raw = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
  } catch {
    return Response.json({ error: "Couldn't read that message. Try again." }, { status: 502 });
  }

  // Keep only what the message really says.
  const { order: read, missing } = checkOrder(raw, text);
  const order: OrderTicket = { kind: "order", id, ...seller, ...read };
  if (missing.length) {
    return Response.json({ error: `The message doesn't say the ${missing.join(", ")}. Ask the seller and paste again.` }, { status: 422 });
  }
  try {
    return Response.json({ order, token: seal(order) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
