// Makes a Paystack pay link for one drop. The amount and the split come from the
// server's own records, never from the browser.
import { deliveries, sellers } from "@/desk/data";
import { createPayLink, unseal } from "@/server/paystack";
import type { OrderTicket } from "@/server/tickets";

export async function POST(req: Request) {
  const { delivery, token } = (await req.json().catch(() => ({}))) as { delivery?: string; token?: string };
  // After paying, Paystack sends the phone back to the logbook on this drop.
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  const returnTo = /^https?:\/\/[\w.:-]+$/.test(origin) ? `${origin}/?paid=${encodeURIComponent(String(delivery))}` : undefined;
  // An order pasted in the app carries the server's own sealed ticket.
  const t = token ? unseal<OrderTicket>(token) : null;
  if (t && t.kind === "order" && t.id === delivery) {
    try {
      const link = await createPayLink({
        deliveryId: t.id, sellerId: t.sellerId, sellerName: t.sellerName, amountNaira: t.amount, feeNaira: t.fee,
        buyerEmail: `${t.customer.toLowerCase().replace(/[^a-z]/g, "") || "buyer"}.buyer@example.com`, subaccount: t.subaccount, returnTo,
      });
      return Response.json(link);
    } catch (e) {
      return Response.json({ error: (e as Error).message }, { status: 502 });
    }
  }
  const d = deliveries.find((x) => x.id === delivery);
  const s = d && sellers.find((x) => x.id === d.seller);
  if (!d || !s) return Response.json({ error: "Unknown drop" }, { status: 404 });
  try {
    const link = await createPayLink({
      deliveryId: d.id,
      sellerId: s.id,
      sellerName: s.name,
      amountNaira: d.collect,
      feeNaira: s.feePerDrop,
      buyerEmail: `${d.customer.toLowerCase()}.buyer@example.com`,
      returnTo,
    });
    return Response.json({ ...link, amount: d.collect, fee: s.feePerDrop, sellerShare: d.collect - s.feePerDrop, seller: s.name, customer: d.customer });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
