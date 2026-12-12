// Looks up the name on a seller's bank account before any money is pointed at it.
import { resolveAccount } from "@/server/paystack";

export async function POST(req: Request) {
  const { bank, account } = (await req.json().catch(() => ({}))) as { bank?: string; account?: string };
  if (!bank) return Response.json({ error: "Pick the bank first." }, { status: 400 });
  try {
    const r = await resolveAccount(String(bank), String(account ?? "").trim());
    return Response.json({ ...r, masked: "••" + String(account).trim().slice(-4) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
