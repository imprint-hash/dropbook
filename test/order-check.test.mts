// A pasted WhatsApp order only becomes a waybill with what the message really says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { amountsIn, checkOrder, foundIn } from "../src/server/order-check.ts";

const msg = "Hi dispatch 🙏 new order: Deliver to Mrs Adaeze Okafor, 0803 456 7890, 14 Admiralty Way Lekki Phase 1. 2 boxes of red velvet cupcakes. Collect 18.5k on delivery. Thanks!";

test("reads naira the way sellers write it", () => {
  assert.deepEqual(amountsIn("pay 25,000 or N18500 or 18.5k"), [25000, 18500, 18500]);
});

test("keeps every field the message supports", () => {
  const { order, missing } = checkOrder(
    { customer: "Mrs Adaeze Okafor", phone: "0803 456 7890", address: "14 Admiralty Way Lekki Phase 1", item: "2 boxes of red velvet cupcakes", amount: 18500 },
    msg,
  );
  assert.deepEqual(missing, []);
  assert.equal(order.amount, 18500);
  assert.equal(order.customer, "Mrs Adaeze Okafor");
});

test("an amount the message never states is refused, not guessed", () => {
  const { order, missing } = checkOrder({ customer: "Tolu", phone: "08099887766", address: "12 Bourdillon Rd Ikoyi", amount: 15000 }, "Send to Tolu at 12 Bourdillon Rd Ikoyi, 08099887766, one bag");
  assert.equal(order.amount, 0);
  assert.deepEqual(missing, ["amount"]);
});

test("a made-up name or address that shares only a first word is dropped", () => {
  const { order } = checkOrder({ customer: "Mrs Funke Bello", address: "14 Allen Avenue Ikeja", phone: "0803 456 7890", amount: 18500 }, msg);
  assert.equal(order.customer, "");
  assert.equal(order.address, "");
});

test("a phone number needs all ten digits in the message", () => {
  assert.equal(checkOrder({ phone: "7890" }, msg).order.phone, "");
  assert.equal(checkOrder({ phone: "+234 803 456 7890" }, msg).order.phone, "+234 803 456 7890");
});

test("foundIn tolerates punctuation and case", () => {
  assert.ok(foundIn("admiralty way, lekki phase 1", msg));
  assert.ok(!foundIn("", msg));
});
