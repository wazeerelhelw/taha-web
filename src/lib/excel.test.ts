import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { buildWorkbook, makeTemplateRow, parseExcelRows } from "./excel";
import type { RecordKind } from "./shop-records";

const kinds: RecordKind[] = ["products", "branches", "coupons", "customers", "orders"];

describe("excel template round-trip", () => {
  it.each(kinds)("exports and re-imports the %s template with zero errors", (kind) => {
    const wb = buildWorkbook(kind, [makeTemplateRow(kind)], true);
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const parsedWb = XLSX.read(buffer, { type: "buffer" });
    expect(parsedWb.SheetNames).toContain("تعليمات");
    const firstSheet = parsedWb.Sheets[parsedWb.SheetNames[0]!]!;
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });

    const { records, errors } = parseExcelRows(kind, rawRows);
    expect(errors).toEqual([]);
    expect(records).toHaveLength(1);
  });
});
