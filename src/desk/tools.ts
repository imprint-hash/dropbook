// Tools the generated screens call through Query()/Mutation().
// Plain code owns every number: the model only wires these tools into screens.
import { deliveries, riders, sellers, type Delivery, type Seller } from "./data";

const riderName = (id: string | null) => riders.find((r) => r.id === id)?.name ?? "Unassigned";
const findRider = (key: unknown) => {
  const k = String(key ?? "").toLowerCase();
  return riders.find((r) => r.id === k || r.name.toLowerCase() === k);
};

// Pay-at-the-door links, per drop. The buyer transfers to a one-time account Paystack
// confirms itself, and Paystack splits it: seller's share to the seller, fee to the company.
// checked is set once someone has asked Paystack and the money had not landed yet.
type Payment = { url: string; reference: string; status: string; sellerShare: number | null; companyShare: number | null; checked?: boolean };
// Kept for the browser tab, so a reload doesn't lose a link the buyer is paying.
const SAVED = "dropbook.payments";
const payments: Record<string, Payment> =
  typeof window !== "undefined" ? JSON.parse(sessionStorage.getItem(SAVED) ?? "{}") : {};
const savePayments = () => typeof window !== "undefined" && sessionStorage.setItem(SAVED, JSON.stringify(payments));

// Sellers and orders added in the app, kept for the browser tab like the pay links.
const ADDED = "dropbook.added";
type Added = { sellers: Seller[]; deliveries: Delivery[] };
const added: Added = typeof window !== "undefined" ? JSON.parse(sessionStorage.getItem(ADDED) ?? '{"sellers":[],"deliveries":[]}') : { sellers: [], deliveries: [] };
for (const s of added.sellers) if (!sellers.some((x) => x.id === s.id)) sellers.push(s);
for (const d of added.deliveries) if (!deliveries.some((x) => x.id === d.id)) deliveries.push(d);
// A drop Paystack already confirmed stays delivered after a reload.
for (const [id, p] of Object.entries(payments)) {
  const d = p.status === "success" ? deliveries.find((x) => x.id === id) : undefined;
  if (d) { d.status = "delivered"; d.lateMin = 0; }
}
const saveAdded = () => typeof window !== "undefined" && sessionStorage.setItem(ADDED, JSON.stringify(added));
const nextDropId = () => "d" + (Math.max(0, ...deliveries.map((d) => Number(d.id.slice(1)) || 0)) + 1);
const naira = (n: number) => "₦" + n.toLocaleString("en-NG");
type Read = { order: { id: string; customer: string; phone: string; address: string; item: string; amount: number; sellerId: string; sellerName: string; fee: number }; token: string };
let lastRead: Read | null = null;

async function post<T>(url: string, body: unknown): Promise<T> {
  return json<T>(await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) throw new Error(body?.error ?? "Something went wrong on our side. Try again in a moment.");
  return body as T;
}

export const tools = {
  async today_summary() {
    const open = deliveries.filter((d) => d.status !== "delivered");
    const paid = Object.values(payments).filter((p) => p.status === "success");
    return {
      late: open.filter((d) => d.lateMin > 0).length,
      onRoad: open.length,
      waiting: Object.values(payments).filter((p) => p.status !== "success").length,
      paidCount: paid.length,
      paidTotal: deliveries.filter((d) => payments[d.id]?.status === "success").reduce((sum, d) => sum + d.collect, 0),
      feesEarned: paid.reduce((sum, p) => sum + (p.companyShare ?? 0), 0),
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
        .map((r) => ({ id: r.id, name: r.name, area: r.area, status: r.status, km: r.km })),
    };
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
          pay: payments[d.id]?.status === "success" ? "paid" : payments[d.id] ? "waiting" : "none",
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
      status: p?.status === "success" ? "paid" : p?.checked ? "notyet" : p ? "waiting" : "none",
      url: p?.url ?? "",
      reference: p?.reference ?? "",
    };
  },

  // Real Paystack test-mode pay link with the split built in (server route holds the key).
  async collect_link(args: Record<string, unknown>) {
    const res = await fetch("/api/pay/link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delivery: args.delivery, token: deliveries.find((d) => d.id === args.delivery)?.token }),
    });
    const link = await json<{ url: string; reference: string }>(res);
    payments[String(args.delivery)] = { url: link.url, reference: link.reference, status: "waiting", sellerShare: null, companyShare: null };
    savePayments();
    return link;
  },

  // Asks Paystack whether the transfer really landed. A screenshot or SMS alert proves nothing;
  // only this check turns the drop to paid.
  async check_payment(args: Record<string, unknown>) {
    const id = String(args.delivery);
    const p = payments[id];
    if (!p) throw new Error("Make a pay link first");
    const v = await json<{ status: string; sellerShare: number | null; companyShare: number | null }>(
      await fetch(`/api/pay/verify?reference=${encodeURIComponent(p.reference)}`),
    );
    p.status = v.status;
    p.checked = v.status !== "success";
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

  // ---- Sellers ----
  async list_sellers() {
    return {
      rows: sellers.map((s) => ({
        id: s.id,
        name: s.name,
        sub: `${naira(s.feePerDrop)} a drop · ${s.bank ?? "Paystack test bank"}`,
        tag: s.token ? "New" : "Ready",
      })),
    };
  },

  async seller_options() {
    return { rows: sellers.map((s) => ({ value: s.id, label: s.name })) };
  },

  async bank_options() {
    return json<{ rows: { value: string; label: string }[] }>(await fetch("/api/sellers/banks"));
  },

  // Paystack reads out the name on the account before anything is saved.
  async check_account(args: Record<string, unknown>) {
    return post<{ accountName: string; bankName: string; masked: string }>("/api/sellers/check", { bank: args.bank, account: args.account });
  },

  async add_seller(args: Record<string, unknown>) {
    const r = await post<{ seller: { id: string; name: string; fee: number; bankName: string; last4: string; accountName: string }; token: string }>(
      "/api/sellers",
      { name: args.name, bank: args.bank, account: args.account, fee: args.fee ?? 2000 },
    );
    const s: Seller = { id: r.seller.id, name: r.seller.name, feePerDrop: r.seller.fee, paidRef: null, bank: `${r.seller.bankName} ••${r.seller.last4}`, token: r.token };
    sellers.push(s);
    added.sellers.push(s);
    saveAdded();
    return { id: s.id, name: s.name, accountName: r.seller.accountName };
  },

  // ---- Paste order ----
  async read_order(args: Record<string, unknown>) {
    const seller = sellers.find((s) => s.id === args.seller);
    if (!seller) throw new Error("Pick the seller first.");
    lastRead = await post<Read>("/api/orders/read", { text: args.text, seller: seller.id, sellerToken: seller.token, id: nextDropId() });
    const o = lastRead.order;
    return { customer: o.customer, phone: o.phone, address: o.address, item: o.item || "Parcel", amount: o.amount, seller: o.sellerName, fee: o.fee };
  },

  // Saves the waybill just read and gives it to the nearest free rider.
  async save_order() {
    if (!lastRead) throw new Error("Read the order first.");
    const o = lastRead.order;
    const rider = riders.filter((r) => r.status === "free").sort((a, b) => a.km - b.km)[0];
    const d: Delivery = {
      id: o.id, seller: o.sellerId, pickup: o.sellerName, drop: o.address, customer: o.customer,
      riderId: rider?.id ?? null, collect: o.amount, status: rider ? "on_way" : "waiting", lateMin: 0,
      phone: o.phone, item: o.item, token: lastRead.token,
    };
    if (rider) rider.status = "busy";
    deliveries.push(d);
    added.deliveries.push(d);
    saveAdded();
    lastRead = null;
    return { id: d.id, rider: rider?.name ?? "nobody yet" };
  },
};
