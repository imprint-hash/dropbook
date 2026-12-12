// Server-only Paystack client (imported by API routes only). Test keys only: a live key is refused.
// Split at the door: the buyer pays one link; the seller's share settles to the
// seller's subaccount and the delivery fee stays with the delivery company.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const API = "https://api.paystack.co";

function secretKey(): string {
  let key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key && process.env.NODE_ENV !== "production") {
    const file = join(homedir(), ".secrets", "paystack-test.txt");
    if (existsSync(file)) key = readFileSync(file, "utf8").trim();
  }
  if (!key) throw new Error("Paystack key is not set (PAYSTACK_SECRET_KEY).");
  if (!/^(sk|rk)_test_/.test(key)) throw new Error("Dropbook only runs on a Paystack test key.");
  return key;
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const send = () =>
    fetch(API + path, {
      method: init?.method ?? "GET",
      headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json" },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  // One retry when the connection drops; Paystack's own refusals are not retried.
  let res: Response;
  try {
    res = await send();
  } catch {
    res = await send().catch(() => {
      throw new Error("Couldn't reach Paystack. Check the connection and try again.");
    });
  }
  const json = (await res.json()) as { status: boolean; message: string; data: T };
  if (!json.status) throw new Error(`Paystack: ${json.message}`);
  return json.data;
}

// Seller subaccount codes, kept on disk so each seller is created once.
const STORE = join(process.cwd(), ".data", "paystack.json");
type Store = { subaccounts: Record<string, string> };
function readStore(): Store {
  return existsSync(STORE) ? (JSON.parse(readFileSync(STORE, "utf8")) as Store) : { subaccounts: {} };
}
function writeStore(s: Store) {
  mkdirSync(join(process.cwd(), ".data"), { recursive: true });
  writeFileSync(STORE, JSON.stringify(s, null, 2));
}

// Paystack's test bank account (bank 057, account 1000000001) stands in for every demo seller.
const TEST_BANK = { settlement_bank: "057", account_number: "1000000001" };

export async function sellerSubaccount(sellerId: string, sellerName: string): Promise<string> {
  const store = readStore();
  if (store.subaccounts[sellerId]) return store.subaccounts[sellerId];
  const data = await call<{ subaccount_code: string }>("/subaccount", {
    method: "POST",
    body: { business_name: `${sellerName} (Dropbook demo seller)`, percentage_charge: 0, description: "Dropbook demo seller", ...TEST_BANK },
  });
  store.subaccounts[sellerId] = data.subaccount_code;
  writeStore(store);
  return data.subaccount_code;
}

export async function createPayLink(opts: {
  deliveryId: string;
  sellerId: string;
  sellerName: string;
  amountNaira: number;
  feeNaira: number;
  buyerEmail: string;
}) {
  const subaccount = await sellerSubaccount(opts.sellerId, opts.sellerName);
  const reference = `dropbook_${opts.deliveryId}_${Date.now()}`;
  const data = await call<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: opts.buyerEmail,
      amount: Math.round(opts.amountNaira * 100),
      reference,
      subaccount,
      transaction_charge: Math.round(opts.feeNaira * 100), // the delivery fee stays with the company
      bearer: "account", // the company pays Paystack's fee, the seller gets their full share
      metadata: { dropbook_delivery: opts.deliveryId, demo: true },
    },
  });
  return { url: data.authorization_url, reference: data.reference };
}

type Verified = {
  status: string;
  reference: string;
  amount: number;
  paid_at: string | null;
  channel: string;
  fees: number | null;
  fees_split?: { subaccount?: number; integration?: number; paystack?: number } | null;
  subaccount?: { subaccount_code?: string } | null;
};

export async function verifyPayment(reference: string) {
  const d = await call<Verified>(`/transaction/verify/${encodeURIComponent(reference)}`);
  const split = d.fees_split ?? null;
  return {
    status: d.status, // "success", "abandoned", "failed", "ongoing"...
    reference: d.reference,
    amount: d.amount / 100,
    paidAt: d.paid_at,
    channel: d.channel,
    sellerShare: split?.subaccount != null ? split.subaccount / 100 : null,
    companyShare: split?.integration != null ? split.integration / 100 : null,
    paystackFee: d.fees != null ? d.fees / 100 : null,
  };
}
