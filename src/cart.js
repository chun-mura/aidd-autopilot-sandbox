// A shopping cart that holds integer yen prices. Fictional code for aidd-autopilot verification.

export class Cart {
  #lines = new Map();

  /** Adds `quantity` units of a product. Adding an existing SKU increases its quantity. */
  addItem({ sku, unitPrice, quantity = 1 }) {
    if (typeof sku !== "string" || sku === "") throw new TypeError("sku must be a non-empty string");
    if (!Number.isInteger(unitPrice) || unitPrice < 0) throw new RangeError("unitPrice must be a non-negative integer");
    if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError("quantity must be a positive integer");
    const existing = this.#lines.get(sku);
    if (existing !== undefined && existing.unitPrice !== unitPrice) {
      throw new Error(`unitPrice for ${sku} differs from the line already in the cart`);
    }
    this.#lines.set(sku, { sku, unitPrice, quantity: (existing?.quantity ?? 0) + quantity });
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
}
