import { describe, expect, it } from "vitest";
import { mapAdminProduct, productOptionsPayload } from "@/lib/cloud-shop";
import type { Product } from "@/lib/data";
import { validateRecord } from "@/lib/shop-records";
import { parseWeightMultiplier, resolveWeights } from "@/lib/weights";

describe("weight labels", () => {
  it.each([
    ["1 كجم", 1],
    ["1.5 كجم", 1.5],
    ["2كجم", 2],
    ["٢ كجم", 2],
    ["١٫٥ كجم", 1.5],
    ["1,5 كجم", 1.5],
    ["2 كيلو", 2],
    ["2 كيلوجرام", 2],
    ["2 kg", 2],
    ["500 جم", 0.5],
    ["250 جرام", 0.25],
    ["750 g", 0.75],
    ["1,500 جم", 1.5],
    ["500 جم (نصف كيلو)", 0.5],
    ["نصف كيلو", 0.5],
    ["ربع كيلو", 0.25],
    ["ثلاثة أرباع كيلو", 0.75],
    ["كيلو", 1],
    ["كيلو ونصف", 1.5],
    ["2 كيلو ونصف", 2.5],
    ["2", 2],
  ])("reads %s as %d", (label, expected) => {
    expect(parseWeightMultiplier(label)).toBe(expected);
  });

  it.each(["علبة كبيرة", "12 قطعة", "0 كجم", "100 كجم", ""])("does not guess a weight for «%s»", (label) => {
    expect(parseWeightMultiplier(label)).toBeNull();
  });

  it("rejects an unreadable new weight but keeps a known multiplier", () => {
    expect(() => resolveWeights(["علبة كبيرة"])).toThrow("علبة كبيرة");
    expect(resolveWeights(["علبة كبيرة"], [{ id: "w", label: "علبة كبيرة", multiplier: 3 }])).toEqual([{ label: "علبة كبيرة", multiplier: 3 }]);
  });
});

describe("saving a product loaded from the API", () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const raw = {
    id: uuid(0),
    name: "كنافة",
    description: "وصف",
    sku: "SW-1",
    priceMinor: 32000,
    sizes: [{ id: uuid(1), code: "m", name: "وسط", note: null, priceMinor: 52000 }],
    weights: [
      { id: uuid(2), label: "1 كجم", multiplier: 1 },
      { id: uuid(3), label: "2 كجم", multiplier: 1.9 },
    ],
    addons: [{ id: uuid(4), code: "honey", name: "عسل", priceMinor: 2000, isActive: false }],
  };
  const expected = {
    sizesPayload: [{ code: "m", name: "وسط", note: null, priceMinor: 52000 }],
    weightsPayload: [
      { label: "1 كجم", multiplier: 1 },
      { label: "2 كجم", multiplier: 1.9 },
    ],
    addonsPayload: [{ code: "honey", name: "عسل", priceMinor: 2000, isActive: false }],
  };

  it("sends back the same codes, multipliers and add-on state", () => {
    const product = validateRecord("products", mapAdminProduct(raw).rec) as Product;
    expect(productOptionsPayload(product)).toEqual(expected);
  });

  it("fills values missing from an Excel row using the stored product", () => {
    const stored = mapAdminProduct(raw).rec as Product;
    const row: Product = {
      ...stored,
      sizes: [{ id: uuid(1), name: "وسط", note: "", price: 520 }],
      addons: [{ id: uuid(4), name: "عسل", price: 20 }],
    };
    delete row.weightOptions;
    expect(productOptionsPayload(row, stored)).toEqual(expected);
  });
});
