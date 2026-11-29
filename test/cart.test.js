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
  assert.deepEqual(cart.lines(), [{ sku: "A", unitPrice: 100, quantity: 4, taxCategory: "standard" }]);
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

test("addItem defaults taxCategory to standard", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  assert.deepEqual(cart.lines(), [{ sku: "A", unitPrice: 100, quantity: 1, taxCategory: "standard" }]);
});

test("addItem accepts a reduced taxCategory", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100, taxCategory: "reduced" });
  assert.deepEqual(cart.lines(), [{ sku: "A", unitPrice: 100, quantity: 1, taxCategory: "reduced" }]);
});

test("addItem rejects an unknown taxCategory", () => {
  const cart = new Cart();
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 100, taxCategory: "luxury" }), RangeError);
});

test("adding an existing SKU with a different taxCategory is rejected", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100, taxCategory: "standard" });
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 100, taxCategory: "reduced" }));
});

test("total() stays tax-exclusive regardless of taxCategory", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 300, quantity: 2, taxCategory: "reduced" });
  cart.addItem({ sku: "B", unitPrice: 150, taxCategory: "standard" });
  assert.equal(cart.total(), 750);
});

test("taxBreakdown groups pre-tax subtotals by rate and truncates tax to the yen", () => {
  const cart = new Cart();
  // reduced (8%): subtotal 333 -> tax floor(333 * 0.08) = floor(26.64) = 26
  cart.addItem({ sku: "food", unitPrice: 333, taxCategory: "reduced" });
  // standard (10%): subtotal 301 -> tax floor(301 * 0.10) = floor(30.1) = 30
  cart.addItem({ sku: "goods", unitPrice: 301, taxCategory: "standard" });

  const breakdown = cart.taxBreakdown();
  assert.deepEqual(
    breakdown.find((entry) => entry.taxCategory === "reduced"),
    { taxCategory: "reduced", rate: 0.08, subtotal: 333, tax: 26 },
  );
  assert.deepEqual(
    breakdown.find((entry) => entry.taxCategory === "standard"),
    { taxCategory: "standard", rate: 0.1, subtotal: 301, tax: 30 },
  );
});

test("taxBreakdown omits tax categories with no items", () => {
  const cart = new Cart();
  cart.addItem({ sku: "A", unitPrice: 100 });
  assert.deepEqual(cart.taxBreakdown(), [{ taxCategory: "standard", rate: 0.1, subtotal: 100, tax: 10 }]);
});

test("totalWithTax sums tax-inclusive totals across rates, rounded per rate", () => {
  const cart = new Cart();
  cart.addItem({ sku: "food", unitPrice: 333, taxCategory: "reduced" });
  cart.addItem({ sku: "goods", unitPrice: 301, taxCategory: "standard" });
  // 333 + 26 + 301 + 30 = 690
  assert.equal(cart.totalWithTax(), 690);
});

test("an empty cart has no tax breakdown and zero tax-inclusive total", () => {
  const cart = new Cart();
  assert.deepEqual(cart.taxBreakdown(), []);
  assert.equal(cart.totalWithTax(), 0);
});

test("taxBreakdown rounds once per tax category, not once per line item", () => {
  const cart = new Cart();
  // Two reduced-rate lines of 19 each: per-line floor(19*0.08)=1 would sum to 2,
  // but combining first gives floor(38*0.08)=3. The invoice-style rule requires the latter.
  cart.addItem({ sku: "food-a", unitPrice: 19, taxCategory: "reduced" });
  cart.addItem({ sku: "food-b", unitPrice: 19, taxCategory: "reduced" });

  const breakdown = cart.taxBreakdown();
  assert.deepEqual(
    breakdown.find((entry) => entry.taxCategory === "reduced"),
    { taxCategory: "reduced", rate: 0.08, subtotal: 38, tax: 3 },
  );
});

test("addItem rejects prototype-property taxCategory values, not just unknown strings", () => {
  const cart = new Cart();
  assert.throws(() => cart.addItem({ sku: "A", unitPrice: 100, taxCategory: "__proto__" }), RangeError);
  assert.throws(() => cart.addItem({ sku: "B", unitPrice: 100, taxCategory: "constructor" }), RangeError);
  assert.throws(() => cart.addItem({ sku: "C", unitPrice: 100, taxCategory: "toString" }), RangeError);
});

test("removing the last item of a tax category drops it from taxBreakdown and totalWithTax", () => {
  const cart = new Cart();
  cart.addItem({ sku: "food", unitPrice: 333, taxCategory: "reduced" });
  cart.addItem({ sku: "goods", unitPrice: 301, taxCategory: "standard" });

  cart.removeItem("food");

  assert.deepEqual(cart.taxBreakdown(), [{ taxCategory: "standard", rate: 0.1, subtotal: 301, tax: 30 }]);
  assert.equal(cart.totalWithTax(), 331);
});
