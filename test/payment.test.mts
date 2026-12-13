// The rule Dropbook exists for: a parcel is only "paid" when Paystack says the money landed.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { deliveries, riders } from "../src/desk/data.ts";
import { tools } from "../src/desk/tools.ts";

let paystack: { status: string; sellerShare: number | null; companyShare: number | null };
beforeEach(() => {
  paystack = { status: "abandoned", sellerShare: null, companyShare: null };
  globalThis.fetch = (async (url: string) => {
    const body = String(url).startsWith("/api/pay/link")
      ? { url: "https://checkout.paystack.com/test", reference: "dropbook_d3_1" }
      : paystack;
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
});

test("no link yet, then waiting once a link is made", async () => {
  assert.equal((await tools.drop_payment({ delivery: "d3" })).status, "none");
  await tools.collect_link({ delivery: "d3" });
  assert.equal((await tools.drop_payment({ delivery: "d3" })).status, "waiting");
  assert.equal((await tools.today_summary()).waiting, 1);
});

test("a buyer's screenshot proves nothing: unpaid stays 'not landed'", async () => {
  await tools.check_payment({ delivery: "d3" });
  const p = await tools.drop_payment({ delivery: "d3" });
  assert.equal(p.status, "notyet");
  assert.notEqual(deliveries.find((d) => d.id === "d3")!.status, "delivered");
});

test("once Paystack confirms, the drop is paid and split", async () => {
  paystack = { status: "success", sellerShare: 10000, companyShare: 1720 };
  await tools.check_payment({ delivery: "d3" });
  const p = await tools.drop_payment({ delivery: "d3" });
  assert.equal(p.status, "paid");
  assert.equal(p.sellerShare, 10000);
  const sum = await tools.today_summary();
  assert.equal(sum.paidTotal, 12000);
  assert.equal(sum.feesEarned, 1720);
  assert.equal(deliveries.find((d) => d.id === "d3")!.status, "delivered");
});

test("checking before a link exists is refused", async () => {
  await assert.rejects(() => tools.check_payment({ delivery: "d2" }), /pay link first/);
});

test("the nearest free rider takes a late drop", async () => {
  const free = await tools.list_riders({ status: "free" });
  assert.ok(free.rows.every((r) => r.status === "free"));
  const r = await tools.reassign({ delivery: "d1", rider: "Bayo" });
  assert.equal(r.rider, "Bayo");
  assert.equal(riders.find((x) => x.name === "Bayo")!.status, "busy");
});
