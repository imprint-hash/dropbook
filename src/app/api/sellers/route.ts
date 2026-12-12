// Adds a seller: checks the account name again, opens their Paystack split account,
// and hands back a sealed ticket the browser keeps.
import { createSellerSubaccount, resolveAccount, seal } from "@/server/paystack";
import type { SellerTicket } from "@/server/tickets";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(b.name ?? "").trim().slice(0, 60);
  const bank = String(b.bank ?? "");
  const account = String(b.account ?? "").trim();
  const fee = Math.round(Number(b.fee));
  if (name.length < 2) return Response.json({ error: "Type the shop's name." }, { status: 400 });
  if (!Number.isFinite(fee) || fee < 0 || fee > 50000) return Response.json({ error: "The delivery fee looks wrong." }, { status: 400 });
  try {
    const checked = await resolveAccount(bank, account);
    const subaccount = await createSellerSubaccount({ name, bank, account });
    const ticket: SellerTicket = {
      kind: "seller", id: "s" + Date.now().toString(36), name, fee, subaccount,
      bankName: checked.bankName, last4: account.slice(-4), accountName: checked.accountName,
    };
    return Response.json({ seller: ticket, token: seal(ticket) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
