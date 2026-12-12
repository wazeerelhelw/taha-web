import { describe, expect, it } from "vitest";
import { orderTotals, recordSchemas } from "@/lib/shop-records";

describe("dashboard record rules", () => {
  it("computes order totals from items, delivery and discount", () => {
    expect(orderTotals([{ productId: "a", name: "a", image: "https://x.y/a.jpg", variant: "1", unitPrice: 520, qty: 2 }], 50, 100)).toEqual({ subtotal: 1040, delivery: 50, discount: 100, total: 990 });
  });
  it("never lets a discount exceed the subtotal", () => {
    expect(orderTotals([{ productId: "a", name: "a", image: "https://x.y/a.jpg", variant: "1", unitPrice: 100, qty: 1 }], 50, 500).total).toBe(50);
  });
  it("rejects a percentage coupon above 100%", () => {
    expect(recordSchemas.coupons.safeParse({ code: "X1", title: "t", description: "d", type: "percent", value: 150, minOrder: 0, expires: "2027-01-01", image: "https://x.y/a.jpg" }).success).toBe(false);
  });
});
