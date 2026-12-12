// Asks Paystack whether a drop's pay link has been paid, and how it was split.
import { verifyPayment } from "@/server/paystack";

export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get("reference") ?? "";
  if (!/^dropbook_[\w-]+$/.test(reference)) return Response.json({ error: "Bad reference" }, { status: 400 });
  try {
    return Response.json(await verifyPayment(reference));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
