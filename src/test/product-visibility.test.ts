import { describe, expect, it } from "vitest";
import { isProductApplicationVisible, isProductVisible } from "@/lib/data";

describe("product storefront visibility", () => {
  it("shows products with their switch on", () => {
    expect(isProductVisible({ visible: true })).toBe(true);
  });
  it("hides products with their switch off", () => {
    expect(isProductVisible({ visible: false })).toBe(false);
  });
  it("keeps existing products visible until switched off", () => {
    expect(isProductVisible({})).toBe(true);
  });
});

describe("independent application visibility", () => {
  it("shows products with the application switch on", () => {
    expect(isProductApplicationVisible({ applicationVisible: true })).toBe(true);
  });
  it("hides products with the application switch off", () => {
    expect(isProductApplicationVisible({ applicationVisible: false })).toBe(false);
  });
  it("defaults existing products to application visibility on", () => {
    expect(isProductApplicationVisible({})).toBe(true);
  });
  it("keeps website visibility independent from application visibility", () => {
    const websiteOnly = { visible: true, applicationVisible: false };
    const applicationOnly = { visible: false, applicationVisible: true };
    expect(isProductVisible(websiteOnly)).toBe(true);
    expect(isProductApplicationVisible(websiteOnly)).toBe(false);
    expect(isProductVisible(applicationOnly)).toBe(false);
    expect(isProductApplicationVisible(applicationOnly)).toBe(true);
  });
});