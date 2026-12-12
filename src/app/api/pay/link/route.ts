// Makes a Paystack pay link for one drop. The amount and the split come from the
// server's own records, never from the browser.
import { deliveries, sellers } from "@/desk/data";
import { createPayLink } from "@/server/paystack";

export async function POST(req: Request) {
  const { delivery } = (await req.json().catch(() => ({}))) as { delivery?: string };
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
    });
    return Response.json({ ...link, amount: d.collect, fee: s.feePerDrop, sellerShare: d.collect - s.feePerDrop, seller: s.name, customer: d.customer });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
