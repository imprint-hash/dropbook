// Server-only Paystack client (imported by API routes only). Test keys only: a live key is refused.
// Split at the door: the buyer pays one link; the seller's share settles to the
// seller's subaccount and the delivery fee stays with the delivery company.
import { createHmac, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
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

// Seller subaccount codes, kept on disk so each seller is created once. Hosted
// servers only allow writes under the temp folder, so the cache goes there.
const DIR = process.env.VERCEL ? join(tmpdir(), "dropbook") : join(process.cwd(), ".data");
const STORE = join(DIR, "paystack.json");
type Store = { subaccounts: Record<string, string> };
function readStore(): Store {
  const preset = process.env.PAYSTACK_SUBACCOUNTS ? (JSON.parse(process.env.PAYSTACK_SUBACCOUNTS) as Record<string, string>) : {};
  const saved = existsSync(STORE) ? (JSON.parse(readFileSync(STORE, "utf8")) as Store) : { subaccounts: {} };
  return { subaccounts: { ...preset, ...saved.subaccounts } };
}
function writeStore(s: Store) {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(STORE, JSON.stringify(s, null, 2));
  } catch {
    // A read-only disk only costs a fresh subaccount next time.
  }
}

// Signed tickets: sellers and orders added in the app travel with the browser,
// sealed by the server, so a pay link is only made from values the server checked.
function sealKey() {
  return createHmac("sha256", "dropbook-seal").update(process.env.DROPBOOK_SEAL_SECRET ?? secretKey()).digest();
}
export function seal(value: object): string {
  const body = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${body}.${createHmac("sha256", sealKey()).update(body).digest("base64url")}`;
}
export function unseal<T>(token: unknown): T | null {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(createHmac("sha256", sealKey()).update(body).digest("base64url"));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return JSON.parse(Buffer.from(body, "base64url").toString()) as T;
}

// The banks a Lagos seller is most likely to use, with Paystack's own codes.
const COMMON = ["057", "058", "044", "011", "033", "999992", "50515", "999991", "50211", "070", "214", "035", "232", "221", "032", "050", "076"];
let bankCache: { value: string; label: string }[] | null = null;
export async function banks() {
  if (!bankCache) {
    const all = await call<{ code: string; name: string }[]>("/bank?country=nigeria&perPage=300");
    const byCode = new Map(all.map((b) => [b.code, b.name]));
    bankCache = COMMON.filter((c) => byCode.has(c)).map((c) => ({ value: c, label: byCode.get(c)! }));
  }
  return bankCache;
}
export async function bankName(code: string) {
  return (await banks()).find((b) => b.value === code)?.label ?? code;
}

// Paystack looks up the name on the account, so the money can't go to a typo.
export async function resolveAccount(bank: string, account: string) {
  if (!/^\d{10}$/.test(account)) throw new Error("An account number is ten digits.");
  const d = await call<{ account_name: string }>(`/bank/resolve?account_number=${account}&bank_code=${encodeURIComponent(bank)}`);
  return { accountName: d.account_name, bankName: await bankName(bank) };
}

export async function createSellerSubaccount(opts: { name: string; bank: string; account: string }) {
  const d = await call<{ subaccount_code: string }>("/subaccount", {
    method: "POST",
    body: { business_name: `${opts.name} (Dropbook)`, percentage_charge: 0, description: "Added in Dropbook", settlement_bank: opts.bank, account_number: opts.account },
  });
  return d.subaccount_code;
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
  subaccount?: string;
  returnTo?: string;
}) {
  const subaccount = opts.subaccount ?? (await sellerSubaccount(opts.sellerId, opts.sellerName));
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
      // The buyer pays by bank transfer to a one-time account Paystack confirms itself,
      // so a fake "transfer successful" screenshot can't release the parcel. Card stays as a backup.
      channels: ["bank_transfer", "card"],
      ...(opts.returnTo ? { callback_url: opts.returnTo } : {}),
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
