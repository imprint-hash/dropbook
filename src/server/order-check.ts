// Keeps only what a pasted WhatsApp order really says. The model proposes the fields;
// this code checks each one against the pasted text and drops anything it can't find.
// Pure functions, no I/O, so they are tested directly (test/order-check.test.mts).

const digits = (s: string) => s.replace(/\D/g, "");
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Every amount written in the text: "25,000", "N18500", "18.5k". */
export function amountsIn(text: string) {
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/gi)].map((m) => Math.round(Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1)));
}

/** True when the value is in the text: whole, or at least 4 in 5 of its words. */
export function foundIn(value: string, text: string) {
  const v = words(value);
  const t = ` ${words(text)} `;
  if (!v) return false;
  if (t.includes(` ${v} `)) return true;
  const parts = v.split(" ");
  return parts.filter((p) => t.includes(` ${p} `)).length / parts.length >= 0.8;
}

export type ReadOrder = { customer: string; phone: string; address: string; item: string; amount: number };

/** The checked order and which required fields the message doesn't support. */
export function checkOrder(raw: Record<string, unknown>, text: string): { order: ReadOrder; missing: string[] } {
  const pick = (v: unknown) => String(v ?? "").trim().slice(0, 120);
  const customer = pick(raw.customer);
  const phone = pick(raw.phone);
  const address = pick(raw.address);
  const item = pick(raw.item);
  const amount = Math.round(Number(raw.amount) || 0);
  const phoneDigits = digits(phone).slice(-10);
  const order: ReadOrder = {
    customer: foundIn(customer, text) ? customer : "",
    phone: phoneDigits.length === 10 && digits(text).includes(phoneDigits) ? phone : "",
    address: foundIn(address, text) ? address : "",
    item: foundIn(item, text) ? item : "",
    amount: amount > 0 && amountsIn(text).includes(amount) ? amount : 0,
  };
  const missing = (["customer", "phone", "address", "amount"] as const).filter((k) => !order[k]);
  return { order, missing };
}
