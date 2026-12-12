// Reads a seller's WhatsApp order into a waybill. The model pulls the fields out;
// code then checks each one against the pasted text and drops anything it can't find.
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { sellers } from "@/desk/data";
import { seal, unseal } from "@/server/paystack";
import type { OrderTicket, SellerTicket } from "@/server/tickets";

const gateway = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: process.env.THESYS_API_KEY });
const MODEL = process.env.DROPBOOK_MODEL ?? "google/gemini-3.6-flash-free";

const digits = (s: string) => s.replace(/\D/g, "");
// Every amount written in the text: "25,000", "N18500", "18.5k".
function amountsIn(text: string) {
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)].map((m) => Math.round(Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1)));
}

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
  const lower = text.toLowerCase();
  const pick = (v: unknown) => String(v ?? "").trim().slice(0, 120);
  const customer = pick(raw.customer);
  const address = pick(raw.address);
  const item = pick(raw.item);
  const phone = pick(raw.phone);
  const amount = Math.round(Number(raw.amount) || 0);
  const order: OrderTicket = {
    kind: "order", id, ...seller,
    customer: customer && lower.includes(customer.toLowerCase().split(" ")[0]) ? customer : "",
    phone: phone && digits(text).includes(digits(phone).slice(-10)) ? phone : "",
    address: address && lower.includes(address.toLowerCase().split(/[ ,]/)[0]) ? address : "",
    item: item && lower.includes(item.toLowerCase().split(" ")[0]) ? item : "",
    amount: amount > 0 && amountsIn(text).includes(amount) ? amount : 0,
  };
  const missing = (["customer", "phone", "address", "amount"] as const).filter((k) => !order[k]);
  if (missing.length) {
    return Response.json({ error: `The message doesn't say the ${missing.join(", ")}. Ask the seller and paste again.` }, { status: 422 });
  }
  return Response.json({ order, token: seal(order) });
}
