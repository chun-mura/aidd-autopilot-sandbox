import { test } from "node:test";
import assert from "node:assert/strict";
import { Cart } from "../src/cart.js";

test("an empty cart totals zero", () => {
  const cart = new Cart();
  assert.equal(cart.subtotal(), 0);
  assert.equal(cart.total(), 0);
});

test("subtotal multiplies unit price by quantity across lines", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 300, quantity: 2 });
  cart.addItem({ sku: "B", unitPrice: 150 });
  assert.equal(cart.subtotal(), 750);
});

test("adding an existing SKU increases its quantity", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  cart.addItem({ sku: "A", unitPrice: 100, quantity: 3 });
  assert.deepEqual(cart.lines(), [{ sku: "A", unitPrice: 100, quantity: 4 }]);
});

test("adding an existing SKU with a different price is rejected", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 120 }));
});

test("invalid inputs are rejected", () => {
  const cart = new Cart();
  assert.throws(() => cart.addItem({ sku: "", unitPrice: 100 }), TypeError);
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: -1 }), RangeError);
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 1.5 }), RangeError);
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 100, quantity: 0 }), RangeError);
});

test("removing a SKU drops its line; removing an absent SKU is a no-op", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  cart.removeItem("A");
  cart.removeItem("missing");
  assert.equal(cart.subtotal(), 0);
});

test("a cart with no coupon reports coupon() as undefined", () => {
  const cart = new Cart();
  assert.equal(cart.coupon(), undefined);
});

test("applying a percentage coupon discounts the total, floored", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 999 });
  cart.applyCoupon({ type: "percentage", value: 10 });
  // 999 * 10% = 99.9 -> floor to 99
  assert.equal(cart.total(), 900);
  assert.equal(cart.subtotal(), 999);
});

test("applying a fixed coupon discounts the total by a flat amount", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300 });
  assert.equal(cart.total(), 700);
});

test("coupon() returns a copy of the applied coupon", () => {
  const cart = new Cart();
  cart.applyCoupon({ type: "fixed", value: 100 });
  const coupon = cart.coupon();
  assert.deepEqual(coupon, { type: "fixed", value: 100, minSubtotal: 0, expiresOn: undefined });
  coupon.value = 999999;
  assert.equal(cart.coupon().value, 100);
});

test("applying a second coupon replaces the first", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 100 });
  cart.applyCoupon({ type: "fixed", value: 300 });
  assert.equal(cart.total(), 700);
  assert.equal(cart.coupon().value, 300);
});

test("removeCoupon clears the applied coupon; it is a no-op when unapplied", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300 });
  cart.removeCoupon();
  assert.equal(cart.coupon(), undefined);
  assert.equal(cart.total(), 1000);
  cart.removeCoupon();
  assert.equal(cart.total(), 1000);
});

test("a coupon below its minimum subtotal does not discount the total", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 500 });
  cart.applyCoupon({ type: "fixed", value: 100, minSubtotal: 1000 });
  assert.equal(cart.total(), 500);
});

test("a coupon that no longer meets its minimum subtotal after item removal stops discounting", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300, minSubtotal: 1000 });
  assert.equal(cart.total(), 700);
  cart.removeItem("A");
  cart.addItem({ sku: "A", unitPrice: 500 });
  assert.equal(cart.total(), 500);
  assert.notEqual(cart.coupon(), undefined);
});

test("a coupon on its expiry date still applies", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300, expiresOn: "2026-06-15" });
  assert.equal(cart.total({ now: new Date("2026-06-15T23:59:00") }), 700);
});

test("a coupon past its expiry date no longer applies", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300, expiresOn: "2026-06-15" });
  assert.equal(cart.total({ now: new Date("2026-06-16T00:00:00") }), 1000);
});

test("a fixed discount larger than the subtotal floors the total at zero", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  cart.applyCoupon({ type: "fixed", value: 500 });
  assert.equal(cart.total(), 0);
});

test("a fixed discount exactly equal to the subtotal brings the total to zero", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 500 });
  cart.applyCoupon({ type: "fixed", value: 500 });
  assert.equal(cart.total(), 0);
});

test("a coupon applies when the subtotal exactly equals the minimum subtotal", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "fixed", value: 300, minSubtotal: 1000 });
  assert.equal(cart.total(), 700);
});

test("a percentage coupon at the boundary values 1 and 100 discounts correctly", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 1000 });
  cart.applyCoupon({ type: "percentage", value: 1 });
  assert.equal(cart.total(), 990);
  cart.applyCoupon({ type: "percentage", value: 100 });
  assert.equal(cart.total(), 0);
});

test("applyCoupon rejects an invalid type", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "bogus", value: 10 }), TypeError);
});

test("applyCoupon rejects an out-of-range percentage value", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "percentage", value: 0 }), RangeError);
  assert.throws(() => cart.applyCoupon({ type: "percentage", value: 101 }), RangeError);
  assert.throws(() => cart.applyCoupon({ type: "percentage", value: 1.5 }), RangeError);
});

test("applyCoupon rejects a non-positive fixed value", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: 0 }), RangeError);
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: -1 }), RangeError);
});

test("applyCoupon rejects an invalid minSubtotal", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: 100, minSubtotal: -1 }), RangeError);
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: 100, minSubtotal: 1.5 }), RangeError);
});

test("applyCoupon rejects an unparseable expiresOn", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: 100, expiresOn: "not-a-date" }), TypeError);
});

test("applyCoupon rejects an expiresOn that is not a real calendar date", () => {
  const cart = new Cart();
  assert.throws(() => cart.applyCoupon({ type: "fixed", value: 100, expiresOn: "2026-02-30" }), TypeError);
});

test("applyCoupon rejects invalid input without changing the existing coupon", () => {
  const cart = new Cart();
  cart.applyCoupon({ type: "fixed", value: 100 });
  assert.throws(() => cart.applyCoupon({ type: "bogus", value: 10 }));
  assert.equal(cart.coupon().value, 100);
});
