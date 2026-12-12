// Tools the generated screens call through Query()/Mutation().
// Plain code owns every number: the model only wires these tools into screens.
import { cashIn, deliveries, riders, sellers } from "./data";

const riderName = (id: string | null) => riders.find((r) => r.id === id)?.name ?? "Unassigned";
const findRider = (key: unknown) => {
  const k = String(key ?? "").toLowerCase();
  return riders.find((r) => r.id === k || r.name.toLowerCase() === k);
};

function expectedFrom(riderId: string) {
  return deliveries
    .filter((d) => d.riderId === riderId && d.status === "delivered" && payments[d.id]?.status !== "success")
    .reduce((sum, d) => sum + d.collect, 0);
}

// Pay-at-the-door links, per drop. Paystack splits these itself, so they never
// become cash with a rider or a payout the company owes the seller.
type Payment = { url: string; reference: string; status: string; sellerShare: number | null; companyShare: number | null };
// Kept for the browser tab, so a reload doesn't lose a link the buyer is paying.
const SAVED = "dropbook.payments";
const payments: Record<string, Payment> =
  typeof window !== "undefined" ? JSON.parse(sessionStorage.getItem(SAVED) ?? "{}") : {};
const savePayments = () => typeof window !== "undefined" && sessionStorage.setItem(SAVED, JSON.stringify(payments));

async function json<T>(res: Response): Promise<T> {
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
  return body as T;
}

function payoutFor(sellerId: string) {
  const s = sellers.find((x) => x.id === sellerId)!;
  const done = deliveries.filter((d) => d.seller === sellerId && d.status === "delivered" && payments[d.id]?.status !== "success");
  const collected = done.reduce((sum, d) => sum + d.collect, 0);
  return { collected, fees: done.length * s.feePerDrop, amount: collected - done.length * s.feePerDrop, drops: done.length };
}

export const tools = {
  async today_summary() {
    const open = deliveries.filter((d) => d.status !== "delivered");
    return {
      toDeliver: open.length,
      late: open.filter((d) => d.lateMin > 0).length,
      delivered: deliveries.filter((d) => d.status === "delivered").length,
      total: deliveries.length,
      cashOut: riders.reduce((sum, r) => {
        const handed = cashIn.find((c) => c.riderId === r.id)?.handedIn ?? 0;
        return sum + Math.max(0, expectedFrom(r.id) - handed);
      }, 0),
      sellersToPay: sellers.filter((s) => !s.paidRef && payoutFor(s.id).amount > 0).length,
    };
  },

  async list_late() {
    return {
      rows: deliveries
        .filter((d) => d.status !== "delivered" && d.lateMin > 0)
        .sort((a, b) => b.lateMin - a.lateMin)
        .map((d) => ({
          id: d.id,
          title: `${sellers.find((s) => s.id === d.seller)?.name} → ${d.drop}`,
          rider: riderName(d.riderId),
          lateMin: d.lateMin,
        })),
    };
  },

  async list_riders(args: Record<string, unknown>) {
    const status = args.status as string | undefined;
    return {
      rows: riders
        .filter((r) => !status || r.status === status)
        .map((r) => {
          const expected = expectedFrom(r.id);
          const handed = cashIn.find((c) => c.riderId === r.id)?.handedIn ?? 0;
          return { id: r.id, name: r.name, area: r.area, status: r.status, km: r.km, short: Math.max(0, expected - handed) };
        }),
    };
  },

  async rider_cash(args: Record<string, unknown>) {
    const r = findRider(args.rider);
    if (!r) throw new Error(`No rider called ${String(args.rider)}`);
    const expected = expectedFrom(r.id);
    const entry = cashIn.find((c) => c.riderId === r.id);
    const handedIn = entry?.handedIn ?? 0;
    return { id: r.id, name: r.name, expected, handedIn, short: Math.max(0, expected - handedIn), note: entry?.note ?? "" };
  },

  async list_payouts() {
    return {
      rows: sellers.map((s) => ({ id: s.id, name: s.name, ...payoutFor(s.id), paidRef: s.paidRef ?? "" })),
    };
  },

  async log_shortfall(args: Record<string, unknown>) {
    const r = findRider(args.rider);
    if (!r) throw new Error("Unknown rider");
    const entry = cashIn.find((c) => c.riderId === r.id);
    if (entry) entry.note = String(args.reason ?? "");
    return { ok: true };
  },

  async reassign(args: Record<string, unknown>) {
    const d = deliveries.find((x) => x.id === args.delivery);
    const r = findRider(args.rider);
    if (!d || !r) throw new Error("Unknown delivery or rider");
    d.riderId = r.id;
    d.lateMin = 0;
    r.status = "busy";
    return { ok: true, rider: r.name };
  },

  // Cash drops only: the dispatcher records that the seller was paid by hand.
  // No payment reference is invented; the stamp says "Settled".
  async settle_seller(args: Record<string, unknown>) {
    const s = sellers.find((x) => x.id === args.seller);
    if (!s) throw new Error("Unknown seller");
    s.paidRef = "settled by hand";
    return { ok: true };
  },

  async list_drops() {
    return {
      rows: deliveries
        .filter((d) => d.status !== "delivered")
        .map((d) => ({
          id: d.id,
          title: `${d.customer} · ${d.drop}`,
          seller: sellers.find((s) => s.id === d.seller)?.name ?? "",
          rider: riderName(d.riderId),
          collect: d.collect,
          paid: payments[d.id]?.status === "success",
        })),
    };
  },

  // Everything the Collect page shows for one drop. Amounts come from our records and Paystack.
  async drop_payment(args: Record<string, unknown>) {
    const d = deliveries.find((x) => x.id === args.delivery);
    if (!d) throw new Error("Unknown drop");
    const s = sellers.find((x) => x.id === d.seller)!;
    const p = payments[d.id];
    return {
      customer: d.customer,
      seller: s.name,
      amount: d.collect,
      fee: s.feePerDrop,
      sellerShare: p?.sellerShare ?? d.collect - s.feePerDrop,
      status: p?.status === "success" ? "paid" : p ? "waiting" : "none",
      url: p?.url ?? "",
      reference: p?.reference ?? "",
    };
  },

  // Real Paystack test-mode pay link with the split built in (server route holds the key).
  async collect_link(args: Record<string, unknown>) {
    const res = await fetch("/api/pay/link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delivery: args.delivery }),
    });
    const link = await json<{ url: string; reference: string }>(res);
    payments[String(args.delivery)] = { url: link.url, reference: link.reference, status: "waiting", sellerShare: null, companyShare: null };
    savePayments();
    return link;
  },

  // Asks Paystack whether the buyer has paid; on success the drop is done and needs no cash.
  async check_payment(args: Record<string, unknown>) {
    const id = String(args.delivery);
    const p = payments[id];
    if (!p) throw new Error("Make a pay link first");
    const v = await json<{ status: string; sellerShare: number | null; companyShare: number | null }>(
      await fetch(`/api/pay/verify?reference=${encodeURIComponent(p.reference)}`),
    );
    p.status = v.status;
    savePayments();
    if (v.status === "success") {
      p.sellerShare = v.sellerShare;
      p.companyShare = v.companyShare;
      const d = deliveries.find((x) => x.id === id);
      if (d) {
        d.status = "delivered";
        d.lateMin = 0;
      }
    }
    return { status: v.status };
  },
};
