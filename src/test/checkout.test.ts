import { beforeEach, describe, expect, it } from "vitest";
import { checkoutKey, clearCheckoutKey } from "@/lib/checkout";

const cart = [{ productId: "p1", weightId: "w1", qty: 1 }];

describe("checkout idempotency key", () => {
  beforeEach(() => clearCheckoutKey());

  it("stays the same when the same cart is sent again", () => {
    expect(checkoutKey([...cart])).toBe(checkoutKey(cart));
  });
  it("changes when the cart changes", () => {
    const first = checkoutKey(cart);
    expect(checkoutKey([{ ...cart[0]!, qty: 2 }])).not.toBe(first);
  });
  it("changes after a confirmed order, so an identical repeat order is accepted", () => {
    const first = checkoutKey(cart);
    clearCheckoutKey();
    expect(checkoutKey(cart)).not.toBe(first);
  });
});
