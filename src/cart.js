// A shopping cart that holds integer yen prices. Fictional code for aidd-autopilot verification.

export class Cart {
  #lines = new Map();
  #coupon;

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

  /** Validates and applies a coupon, replacing any coupon already applied. */
  applyCoupon({ type, value, minSubtotal = 0, expiresOn } = {}) {
    if (type !== "percentage" && type !== "fixed") {
      throw new TypeError('type must be "percentage" or "fixed"');
    }
    if (type === "percentage" && (!Number.isInteger(value) || value < 1 || value > 100)) {
      throw new RangeError("percentage value must be an integer between 1 and 100");
    }
    if (type === "fixed" && (!Number.isInteger(value) || value <= 0)) {
      throw new RangeError("fixed value must be a positive integer");
    }
    if (!Number.isInteger(minSubtotal) || minSubtotal < 0) {
      throw new RangeError("minSubtotal must be a non-negative integer");
    }
    if (expiresOn !== undefined && parseDateOnly(expiresOn) === null) {
      throw new TypeError("expiresOn must be a YYYY-MM-DD date string");
    }
    this.#coupon = { type, value, minSubtotal, expiresOn };
  }

  /** Removes the applied coupon, if any. A no-op when no coupon is applied. */
  removeCoupon() {
    this.#coupon = undefined;
  }

  coupon() {
    return this.#coupon === undefined ? undefined : { ...this.#coupon };
  }

  total({ now = new Date() } = {}) {
    const subtotal = this.subtotal();
    const coupon = this.#coupon;
    const isExpired = coupon?.expiresOn !== undefined && parseDateOnly(coupon.expiresOn) < startOfDay(now);
    if (coupon === undefined || subtotal < coupon.minSubtotal || isExpired) {
      return subtotal;
    }
    const discount =
      coupon.type === "percentage"
        ? Math.floor((subtotal * coupon.value) / 100)
        : Math.min(coupon.value, subtotal);
    return Math.max(0, subtotal - discount);
  }
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Parses "YYYY-MM-DD" as a local-midnight Date, independent of the host timezone;
// `new Date("YYYY-MM-DD")` would parse it as UTC and could shift the day locally.
function parseDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  const isValid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return isValid ? date : null;
}
