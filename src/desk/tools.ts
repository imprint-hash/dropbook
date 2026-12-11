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
    .filter((d) => d.riderId === riderId && d.status === "delivered")
    .reduce((sum, d) => sum + d.collect, 0);
}

function payoutFor(sellerId: string) {
  const s = sellers.find((x) => x.id === sellerId)!;
  const done = deliveries.filter((d) => d.seller === sellerId && d.status === "delivered");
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

  // Day-1 stand-in; replaced by a real Paystack test transfer on the server.
  async pay_seller(args: Record<string, unknown>) {
    const s = sellers.find((x) => x.id === args.seller);
    if (!s) throw new Error("Unknown seller");
    s.paidRef = "TRF_" + Math.random().toString(36).slice(2, 8).toUpperCase();
    return { ref: s.paidRef };
  },
};
