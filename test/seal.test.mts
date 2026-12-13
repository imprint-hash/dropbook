// Sellers and orders added in the app travel as server-sealed tickets: a pay link is only
// ever made from values the server itself checked.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DROPBOOK_SEAL_SECRET = "test-only-secret";
const { seal, unseal } = await import("../src/server/paystack.ts");

const order = { kind: "order", id: "d7", customer: "Adaeze", amount: 18500, fee: 1500, sellerName: "Bisi Bakes" };

test("a sealed ticket opens to exactly what was sealed", () => {
  assert.deepEqual(unseal(seal(order)), order);
});

test("changing the amount inside a ticket breaks it", () => {
  const [body, sig] = seal(order).split(".");
  const forged = Buffer.from(JSON.stringify({ ...order, amount: 100 })).toString("base64url");
  assert.equal(unseal(`${forged}.${sig}`), null);
  assert.equal(unseal(`${body}.${sig.slice(0, -2)}xx`), null);
});

test("junk is rejected, not thrown", () => {
  for (const t of [undefined, "", "abc", "a.b", "eyJ4IjoxfQ.bad"]) assert.equal(unseal(t), null);
});
