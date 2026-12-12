import { describe, expect, it } from "vitest";
import { applyCoupon } from "@/lib/data";

describe("coupons", () => {
  it("TAHA100 gives 100 EGP off orders of 1000+", () => {
    const r = applyCoupon("taha100", 1200);
    expect(r.ok && r.discount).toBe(100);
  });
  it("TAHA100 is rejected under the 1000 minimum", () => {
    expect(applyCoupon("TAHA100", 900).ok).toBe(false);
  });
  it("unknown codes are rejected", () => {
    expect(applyCoupon("NOPE", 5000).ok).toBe(false);
  });
});
