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
