// What the model is taught besides the components: the tools it may wire, the rules,
// and example pages. Server-safe (no React). Every tool here is implemented in tools.ts.
import type { PromptOptions } from "@openuidev/lang-core";
import { programs } from "./fixtures";

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
const str = { type: "string" };
const num = { type: "number" };
const bool = { type: "boolean" };
const rows = (item: Record<string, unknown>) => obj({ rows: { type: "array", items: obj(item) } });

export const tools = [
  { name: "today_summary", description: "Counts for the day's first page. cashOut is naira still with riders.", inputSchema: obj({}), outputSchema: obj({ toDeliver: num, late: num, delivered: num, total: num, cashOut: num, sellersToPay: num }), annotations: { readOnlyHint: true } },
  { name: "list_late", description: "Late drops, latest first. id is the drop id (d1, d2…).", inputSchema: obj({}), outputSchema: rows({ id: str, title: str, rider: str, lateMin: num }), annotations: { readOnlyHint: true } },
  { name: "list_drops", description: "Drops still on the road. paid is true once the buyer paid the pay link.", inputSchema: obj({}), outputSchema: rows({ id: str, title: str, seller: str, rider: str, collect: num, paid: bool }), annotations: { readOnlyHint: true } },
  { name: "list_riders", description: "Riders. status filter: free or busy. short is naira missing from their cash.", inputSchema: obj({ status: { type: "string", enum: ["free", "busy"] } }), outputSchema: rows({ id: str, name: str, area: str, status: str, km: num, short: num }), annotations: { readOnlyHint: true } },
  { name: "rider_cash", description: "One rider's cash sheet. rider is a name like Tunde.", inputSchema: obj({ rider: str }, ["rider"]), outputSchema: obj({ id: str, name: str, expected: num, handedIn: num, short: num, note: str }), annotations: { readOnlyHint: true } },
  { name: "list_payouts", description: "Cash drops only: what each seller is still owed. paidRef is non-empty once settled.", inputSchema: obj({}), outputSchema: rows({ id: str, name: str, collected: num, fees: num, amount: num, drops: num, paidRef: str }), annotations: { readOnlyHint: true } },
  { name: "drop_payment", description: "Pay-at-the-door details for one drop. status: none, waiting or paid.", inputSchema: obj({ delivery: str }, ["delivery"]), outputSchema: obj({ customer: str, seller: str, amount: num, fee: num, sellerShare: num, status: str, url: str, reference: str }), annotations: { readOnlyHint: true } },
  { name: "collect_link", description: "Mutation: make a Paystack pay link for a drop; the split to the seller is built in.", inputSchema: obj({ delivery: str }, ["delivery"]), outputSchema: obj({ url: str, reference: str }) },
  { name: "check_payment", description: "Mutation: ask Paystack whether the drop's pay link was paid.", inputSchema: obj({ delivery: str }, ["delivery"]), outputSchema: obj({ status: str }) },
  { name: "reassign", description: "Mutation: give a drop to another rider.", inputSchema: obj({ delivery: str, rider: str }, ["delivery", "rider"]), outputSchema: obj({ ok: bool, rider: str }) },
  { name: "log_shortfall", description: "Mutation: record why a rider's cash is short.", inputSchema: obj({ rider: str, reason: str }, ["rider", "reason"]), outputSchema: obj({ ok: bool }) },
  { name: "settle_seller", description: "Mutation: record that a cash seller was paid by hand.", inputSchema: obj({ seller: str }, ["seller"]), outputSchema: obj({ ok: bool }) },
];

export const promptOptions: PromptOptions = {
  preamble:
    "You write one page at a time of Dropbook, a delivery company's logbook for a dispatcher in Lagos. The dispatcher taps; each tap sends you a short request such as \"Show late deliveries\" or \"Collect drop d3\". Answer with exactly one Screen in OpenUI Lang and nothing else.",
  additionalRules: [
    "Never write a number or naira amount yourself. Every count and amount comes from a Query field (for example sum.late or p.amount); components format them.",
    "Anything that opens another page uses @ToAssistant with a short request naming the page and the id, for example @ToAssistant(\"Collect drop \" + d.id) or @ToAssistant(\"Show cash sheet for \" + r.name).",
    "Keep the page short: a title of 1 to 3 words, at most one Note (one sentence, no numbers), and the blocks the request needs. Prefer taps over typing.",
    "For a drop id in the request (d1, d2…), pass it as a string literal to drop_payment, collect_link and check_payment.",
    "Use only the tools listed. If a request doesn't match a page, show the Today page.",
  ],
  tools,
  toolExamples: [programs.today, programs.late, programs.collect.replaceAll("{{id}}", "d2")],
};
