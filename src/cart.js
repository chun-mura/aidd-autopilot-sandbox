// A shopping cart that holds integer yen prices. Fictional code for aidd-autopilot verification.

const TAX_RATES = { standard: 0.1, reduced: 0.08 };

export class Cart {
  #lines = new Map();

  /** Adds `quantity` units of a product. Adding an existing SKU increases its quantity. */
  addItem({ sku, unitPrice, quantity = 1, taxCategory = "standard" }) {
    if (typeof sku !== "string" || sku === "") throw new TypeError("sku must be a non-empty string");
    if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new RangeError("unitPrice must be a non-negative integer");
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError("quantity must be a positive integer");
    if (!Object.hasOwn(TAX_RATES, taxCategory)) throw new RangeError("taxCategory must be one of: " + Object.keys(TAX_RATES).join(", "));
    const existing = this.#lines.get(sku);
    if (existing !== undefined && existing.unitPrice !== unitPrice) {
      throw new Error(`unitPrice for ${sku} differs from the line already in the cart`);
    }
    if (existing !== undefined && existing.taxCategory !== taxCategory) {
      throw new Error(`taxCategory for ${sku} differs from the line already in the cart`);
    }
    this.#lines.set(sku, { sku, unitPrice, quantity: (existing?.quantity ?? 0) + quantity, taxCategory });
  }

  /** Removes a SKU entirely. Removing an absent SKU is a no-op. */
  removeItem(sku) {
    this.#lines.delete(sku);
  }

  lines() {
    return [...this.#lines.values()].map((line) => ({ ...line }));
  }

  subtotal() {
    let sum = 0;
    for (const { unitPrice, quantity } of this.#lines.values()) sum += unitPrice * quantity;
    return sum;
  }

  total() {
    return this.subtotal();
  }

  /** Pre-tax subtotal and truncated consumption tax, grouped by tax category. */
  taxBreakdown() {
    const subtotals = new Map();
    for (const { unitPrice, quantity, taxCategory } of this.#lines.values()) {
      subtotals.set(taxCategory, (subtotals.get(taxCategory) ?? 0) + unitPrice * quantity);
    }
    return Object.keys(TAX_RATES)
      .filter((taxCategory) => subtotals.has(taxCategory))
      .map((taxCategory) => {
        const rate = TAX_RATES[taxCategory];
        const subtotal = subtotals.get(taxCategory);
        return { taxCategory, rate, subtotal, tax: Math.floor(subtotal * rate) };
      });
  }

  /** Tax-inclusive total: each tax category's subtotal plus its truncated tax. */
  totalWithTax() {
    return this.taxBreakdown().reduce((sum, { subtotal, tax }) => sum + subtotal + tax, 0);
  }
}
