import * as XLSX from "xlsx";
import type { Addon, Branch, Coupon, Order, Product, Size } from "./data";
import { img } from "./images";
import type { DeliveryZone } from "./settings";
import { validateRecord, type RecordKind, type ShopCustomer, type ShopRecord } from "./shop-records";

type ColumnDef = {
  key: string;
  label: string;
  width?: number;
  required?: boolean;
  hint?: string;
};

export const EXCEL_COLUMNS: Record<RecordKind, ColumnDef[]> = {
  products: [
    { key: "id", label: "المعرّف", width: 20, hint: "اتركه فارغاً لإنشاء معرّف تلقائي" },
    { key: "name", label: "اسم المنتج", width: 24, required: true },
    { key: "category", label: "القسم", width: 14, required: true, hint: "eastern | kunafa | basbousa | gateau | western | biscuits | offers" },
    { key: "group", label: "المجموعة", width: 14, required: true, hint: "eastern | western" },
    { key: "unit", label: "الوحدة", width: 12, required: true, hint: "مثال: 1 كجم أو قطعة" },
    { key: "price", label: "السعر", width: 12, required: true },
    { key: "stock", label: "الكمية", width: 12, required: true },
    { key: "minStock", label: "الحد الأدنى", width: 12, required: true },
    { key: "sku", label: "كود المخزون", width: 14, required: true },
    { key: "rating", label: "التقييم", width: 10, hint: "من 0 إلى 5" },
    { key: "reviews", label: "عدد التقييمات", width: 14 },
    { key: "description", label: "الوصف", width: 38, required: true },
    { key: "image", label: "رابط الصورة الرئيسية", width: 28, required: true, hint: "يبدأ بـ / أو https://" },
    { key: "gallery", label: "معرض الصور", width: 32, hint: "روابط مفصولة بفاصلة" },
    { key: "tags", label: "الوسوم", width: 22, hint: "مفصولة بفاصلة: best, new, offer أو وسوم مخصصة" },
    { key: "weights", label: "الأوزان", width: 22, hint: "مفصولة بفاصلة: 1 كجم, 1.5 كجم" },
    { key: "sizes", label: "الأحجام (JSON)", width: 42, hint: '[{"id":"s","name":"صغير","note":"لـ 2-4","price":320}]' },
    { key: "addons", label: "الإضافات (JSON)", width: 40, hint: '[{"id":"p","name":"فستق إضافي","price":60}]' },
    { key: "visible", label: "ظاهر في المتجر", width: 14, hint: "true | false" },
    { key: "applicationVisible", label: "ظاهر في التطبيق", width: 14, hint: "true | false" },
  ],
  branches: [
    { key: "id", label: "المعرّف", width: 18, hint: "اتركه فارغاً لإنشاء معرّف تلقائي" },
    { key: "name", label: "اسم الفرع", width: 22, required: true },
    { key: "city", label: "المدينة", width: 12, required: true, hint: "cairo | giza" },
    { key: "address", label: "العنوان", width: 36, required: true },
    { key: "hours", label: "المواعيد", width: 26, required: true },
    { key: "phone", label: "الهاتف", width: 18, required: true },
    { key: "lat", label: "خط العرض", width: 12, required: true },
    { key: "lng", label: "خط الطول", width: 12, required: true },
    { key: "mapUrl", label: "رابط الخريطة", width: 32, hint: "اختياري (http أو https)" },
    { key: "image", label: "رابط الصورة", width: 26, required: true },
  ],
  coupons: [
    { key: "code", label: "كود الكوبون", width: 16, required: true, hint: "أحرف إنجليزية كبيرة وأرقام فقط" },
    { key: "title", label: "العرض", width: 28, required: true },
    { key: "description", label: "الوصف", width: 38, required: true },
    { key: "type", label: "نوع الخصم", width: 14, required: true, hint: "fixed | percent" },
    { key: "value", label: "قيمة الخصم", width: 14, required: true },
    { key: "minOrder", label: "الحد الأدنى للطلب", width: 16, required: true },
    { key: "expires", label: "ينتهي في", width: 14, required: true, hint: "YYYY-MM-DD" },
    { key: "image", label: "رابط الصورة", width: 26, required: true },
  ],
  customers: [
    { key: "id", label: "المعرّف", width: 18, hint: "اتركه فارغاً لإنشاء معرّف تلقائي" },
    { key: "name", label: "اسم العميل", width: 24, required: true },
    { key: "phone", label: "الهاتف", width: 18, required: true },
    { key: "city", label: "المدينة", width: 16, required: true },
    { key: "orders", label: "عدد الطلبات", width: 14, required: true },
    { key: "spent", label: "إجمالي الإنفاق", width: 16, required: true },
  ],
  orders: [
    { key: "id", label: "رقم الطلب", width: 14, required: true },
    { key: "customer", label: "اسم العميل", width: 22, required: true },
    { key: "phone", label: "الهاتف", width: 18, required: true },
    { key: "governorate", label: "المحافظة", width: 14, required: true },
    { key: "area", label: "المنطقة", width: 16, required: true },
    { key: "address", label: "العنوان", width: 30, required: true },
    { key: "branch", label: "الفرع", width: 18, required: true },
    { key: "payment", label: "طريقة الدفع", width: 14, required: true, hint: "cod | card | wallet" },
    { key: "status", label: "الحالة", width: 14, required: true, hint: "new | confirmed | preparing | delivering | done | cancelled" },
    { key: "source", label: "المصدر", width: 12, required: true, hint: "website | app | phone" },
    { key: "delivery", label: "رسوم التوصيل", width: 14, required: true },
    { key: "discount", label: "الخصم", width: 12, required: true },
    { key: "subtotal", label: "المجموع الفرعي", width: 16 },
    { key: "total", label: "الإجمالي", width: 14 },
    { key: "createdAt", label: "التاريخ", width: 24, hint: "ISO date" },
    { key: "items", label: "البنود (JSON)", width: 48, required: true, hint: '[{"productId":"baklava-pistachio","name":"بقلاوة فستق","image":"/images/baklava.jpg","variant":"1 كجم","unitPrice":520,"qty":1}]' },
  ],
};

const SHEET_NAMES: Record<RecordKind, string> = {
  products: "المنتجات",
  branches: "الفروع",
  coupons: "العروض والكوبونات",
  customers: "العملاء",
  orders: "الطلبات",
};

const FILE_PREFIX: Record<RecordKind, string> = {
  products: "abutaha-products",
  branches: "abutaha-branches",
  coupons: "abutaha-coupons",
  customers: "abutaha-customers",
  orders: "abutaha-orders",
};

function makeTemplateRow(kind: RecordKind): ShopRecord {
  const examples: Record<RecordKind, ShopRecord> = {
    products: {
      id: "sample-baklava",
      name: "بقلاوة فستق (مثال)",
      category: "eastern",
      group: "eastern",
      unit: "1 كجم",
      price: 520,
      stock: 40,
      minStock: 15,
      sku: "SW-SAMPLE-1",
      rating: 4.9,
      reviews: 120,
      description: "بقلاوة مقرمشة محشوة بالفستق الحلبي الفاخر.",
      image: img.baklava,
      gallery: [img.baklava],
      tags: ["best", "new"],
      weights: ["1 كجم", "1.5 كجم", "2 كجم"],
      sizes: [
        { id: "s", name: "صغير", note: "(لـ 2-4 أشخاص)", price: 320 },
        { id: "l", name: "كبير", note: "(لـ 8-10 أشخاص)", price: 780 },
      ],
      addons: [{ id: "pistachio", name: "فستق حلبي إضافي", price: 60 }],
      visible: true,
      applicationVisible: true,
    } satisfies Product,
    branches: {
      id: "sample-branch",
      name: "فرع تجريبي",
      city: "cairo",
      address: "شارع التحرير، وسط البلد، القاهرة",
      hours: "يومياً 9 ص - 12 ص",
      phone: "+20 100 000 0000",
      lat: 30.0444,
      lng: 31.2357,
      mapUrl: "https://maps.google.com/?q=30.0444,31.2357",
      image: img.store1,
    } satisfies Branch,
    coupons: {
      code: "TAHA50",
      title: "خصم 50 ج.م (مثال)",
      description: "خصم 50 ج.م على الطلبات فوق 500 ج.م.",
      type: "fixed",
      value: 50,
      minOrder: 500,
      expires: "2027-12-31",
      image: img.giftBox,
    } satisfies Coupon,
    customers: {
      id: "sample-customer",
      name: "عميل تجريبي",
      phone: "+20 100 000 0000",
      city: "القاهرة",
      orders: 3,
      spent: 1250,
    } satisfies ShopCustomer,
    orders: {
      id: "99001",
      customer: "أحمد علي",
      phone: "+20 100 000 0000",
      governorate: "القاهرة",
      area: "مدينة نصر",
      address: "شارع عباس العقاد",
      branch: "القاهرة",
      payment: "cod",
      status: "new",
      source: "website",
      delivery: 50,
      discount: 0,
      subtotal: 520,
      total: 570,
      createdAt: new Date().toISOString(),
      history: [{ status: "new", at: new Date().toISOString(), by: "النظام" }],
      items: [
        {
          productId: "baklava-pistachio",
          name: "بقلاوة فستق",
          image: img.baklava,
          variant: "1 كجم",
          unitPrice: 520,
          qty: 1,
        },
      ],
    } satisfies Order,
  };
  return examples[kind];
}

function serializeCell(value: unknown, key: string): string | number | boolean {
  if (value == null) return "";
  if (key === "gallery" || key === "tags" || key === "weights") {
    return Array.isArray(value) ? value.join(", ") : String(value);
  }
  if (key === "sizes" || key === "addons" || key === "items") {
    return Array.isArray(value) && value.length > 0 ? JSON.stringify(value) : "";
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number" || typeof value === "string") return value;
  return JSON.stringify(value);
}

function recordToRowObject(kind: RecordKind, record: ShopRecord): Record<string, string | number | boolean> {
  const row: Record<string, string | number | boolean> = {};
  const map = record as Record<string, unknown>;
  for (const col of EXCEL_COLUMNS[kind]) {
    row[col.label] = serializeCell(map[col.key], col.key);
  }
  return row;
}

function buildWorkbook(kind: RecordKind, rows: ShopRecord[], includeInstructions: boolean): XLSX.WorkBook {
  const cols = EXCEL_COLUMNS[kind];
  const data = rows.map((r) => recordToRowObject(kind, r));
  const ws = XLSX.utils.json_to_sheet(data, { header: cols.map((c) => c.label) });
  ws["!cols"] = cols.map((c) => ({ wch: c.width ?? 18 }));

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, SHEET_NAMES[kind]);

  if (includeInstructions) {
    const infoRows = cols.map((c) => ({
      "العمود": c.label,
      "المفتاح": c.key,
      "مطلوب؟": c.required ? "نعم" : "اختياري",
      "ملاحظات / قيم مسموحة": c.hint ?? "—",
    }));
    const infoSheet = XLSX.utils.json_to_sheet(infoRows);
    infoSheet["!cols"] = [{ wch: 22 }, { wch: 20 }, { wch: 12 }, { wch: 48 }];
    XLSX.utils.book_append_sheet(wb, infoSheet, "تعليمات");
  }
  return wb;
}

export function exportRecordsToExcel(kind: RecordKind, rows: ShopRecord[], fileNameOverride?: string) {
  const wb = buildWorkbook(kind, rows, false);
  const date = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, fileNameOverride ?? `${FILE_PREFIX[kind]}-${date}.xlsx`);
}

export function downloadExcelTemplate(kind: RecordKind) {
  const wb = buildWorkbook(kind, [makeTemplateRow(kind)], true);
  XLSX.writeFile(wb, `${FILE_PREFIX[kind]}-template.xlsx`);
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return fallback;
  if (["true", "1", "yes", "نعم", "ظاهر"].includes(s)) return true;
  if (["false", "0", "no", "لا", "مخفي"].includes(s)) return false;
  return fallback;
}

function parseList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  const s = String(value ?? "").trim();
  if (!s) return [];
  return s.split(/[,،]/).map((v) => v.trim()).filter(Boolean);
}

function parseJsonArray<T>(value: unknown): T[] | undefined {
  const s = String(value ?? "").trim();
  if (!s) return undefined;
  const parsed = JSON.parse(s);
  if (!Array.isArray(parsed)) throw new Error("يجب أن يكون التنسيق مصفوفة JSON");
  return parsed as T[];
}

function genId(prefix: string): string {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function parseExcelRows(kind: RecordKind, rawRows: Record<string, unknown>[]): {
  records: ShopRecord[];
  errors: { row: number; message: string }[];
} {
  const cols = EXCEL_COLUMNS[kind];
  const headerToKey = new Map<string, string>();
  for (const col of cols) {
    headerToKey.set(col.label.trim().toLowerCase(), col.key);
    headerToKey.set(col.key.trim().toLowerCase(), col.key);
  }

  const records: ShopRecord[] = [];
  const errors: { row: number; message: string }[] = [];

  rawRows.forEach((raw, idx) => {
    const excelRow = idx + 2; // +1 header, +1 1-indexed
    const mapped: Record<string, unknown> = {};
    let hasAnyValue = false;

    for (const [h, v] of Object.entries(raw)) {
      const key = headerToKey.get(h.trim().toLowerCase());
      if (!key) continue;
      if (v !== "" && v != null) hasAnyValue = true;
      mapped[key] = v;
    }
    if (!hasAnyValue) return;

    try {
      let candidate: Record<string, unknown> = { ...mapped };

      if (kind === "products") {
        const mainImg = String(mapped["image"] ?? "").trim() || img.mixed;
        const galleryList = parseList(mapped["gallery"]);
        const weights = parseList(mapped["weights"]);
        const sizes = parseJsonArray<Size>(mapped["sizes"]);
        const addons = parseJsonArray<Addon>(mapped["addons"]);
        const cat = String(mapped["category"] ?? "eastern").trim();
        const grp = String(mapped["group"] ?? (["western", "gateau"].includes(cat) ? "western" : "eastern")).trim();

        candidate = {
          id: String(mapped["id"] ?? "").trim() || genId("prod"),
          name: String(mapped["name"] ?? "").trim(),
          category: cat,
          group: grp,
          unit: String(mapped["unit"] ?? "1 كجم").trim() || "1 كجم",
          price: Number(mapped["price"]),
          stock: mapped["stock"] === "" || mapped["stock"] == null ? 0 : Number(mapped["stock"]),
          minStock: mapped["minStock"] === "" || mapped["minStock"] == null ? 10 : Number(mapped["minStock"]),
          sku: String(mapped["sku"] ?? "").trim() || genId("SW").toUpperCase(),
          rating: mapped["rating"] === "" || mapped["rating"] == null ? 5 : Number(mapped["rating"]),
          reviews: mapped["reviews"] === "" || mapped["reviews"] == null ? 0 : Number(mapped["reviews"]),
          description: String(mapped["description"] ?? "").trim(),
          image: mainImg,
          gallery: galleryList.length ? galleryList : [mainImg],
          tags: parseList(mapped["tags"]),
          ...(weights.length ? { weights } : {}),
          ...(sizes && sizes.length ? { sizes } : {}),
          ...(addons && addons.length ? { addons } : {}),
          visible: parseBool(mapped["visible"], true),
          applicationVisible: parseBool(mapped["applicationVisible"], true),
        };
      } else if (kind === "branches") {
        const mapUrl = String(mapped["mapUrl"] ?? "").trim();
        candidate = {
          id: String(mapped["id"] ?? "").trim() || genId("br"),
          name: String(mapped["name"] ?? "").trim(),
          city: String(mapped["city"] ?? "cairo").trim(),
          address: String(mapped["address"] ?? "").trim(),
          hours: String(mapped["hours"] ?? "").trim(),
          phone: String(mapped["phone"] ?? "").trim(),
          lat: Number(mapped["lat"]),
          lng: Number(mapped["lng"]),
          image: String(mapped["image"] ?? "").trim() || img.store1,
          ...(mapUrl ? { mapUrl } : {}),
        };
      } else if (kind === "coupons") {
        candidate = {
          code: String(mapped["code"] ?? "").trim().toUpperCase(),
          title: String(mapped["title"] ?? "").trim(),
          description: String(mapped["description"] ?? "").trim(),
          type: String(mapped["type"] ?? "fixed").trim(),
          value: Number(mapped["value"]),
          minOrder: mapped["minOrder"] === "" || mapped["minOrder"] == null ? 0 : Number(mapped["minOrder"]),
          expires: String(mapped["expires"] ?? "").trim().slice(0, 10),
          image: String(mapped["image"] ?? "").trim() || img.giftBox,
        };
      } else if (kind === "customers") {
        candidate = {
          id: String(mapped["id"] ?? "").trim() || genId("cust"),
          name: String(mapped["name"] ?? "").trim(),
          phone: String(mapped["phone"] ?? "").trim(),
          city: String(mapped["city"] ?? "").trim(),
          orders: mapped["orders"] === "" || mapped["orders"] == null ? 0 : Number(mapped["orders"]),
          spent: mapped["spent"] === "" || mapped["spent"] == null ? 0 : Number(mapped["spent"]),
        };
      } else if (kind === "orders") {
        const items = parseJsonArray<Order["items"][number]>(mapped["items"]) ?? [];
        const delivery = mapped["delivery"] === "" || mapped["delivery"] == null ? 0 : Number(mapped["delivery"]);
        const discount = mapped["discount"] === "" || mapped["discount"] == null ? 0 : Number(mapped["discount"]);
        const computedSub = items.reduce((s, i) => s + Number(i.unitPrice) * Number(i.qty), 0);
        const subtotal = mapped["subtotal"] === "" || mapped["subtotal"] == null ? computedSub : Number(mapped["subtotal"]);
        const total = mapped["total"] === "" || mapped["total"] == null ? subtotal + delivery - discount : Number(mapped["total"]);
        const createdAt = String(mapped["createdAt"] ?? "").trim() || new Date().toISOString();
        const status = String(mapped["status"] ?? "new").trim();
        candidate = {
          id: String(mapped["id"] ?? "").trim() || genId("M"),
          customer: String(mapped["customer"] ?? "").trim(),
          phone: String(mapped["phone"] ?? "").trim(),
          governorate: String(mapped["governorate"] ?? "").trim(),
          area: String(mapped["area"] ?? "").trim(),
          address: String(mapped["address"] ?? "").trim(),
          branch: String(mapped["branch"] ?? "").trim(),
          payment: String(mapped["payment"] ?? "cod").trim(),
          status,
          source: String(mapped["source"] ?? "website").trim(),
          delivery,
          discount,
          subtotal,
          total,
          createdAt,
          items,
          history: [{ status, at: createdAt, by: "استيراد Excel" }],
        };
      }

      records.push(validateRecord(kind, candidate));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "صف غير صالح";
      errors.push({ row: excelRow, message: msg });
    }
  });

  return { records, errors };
}

export async function importRecordsFromExcelFile(kind: RecordKind, file: File) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return { records: [] as ShopRecord[], errors: [{ row: 0, message: "الملف لا يحتوي على أي أوراق عمل" }] };
  const sheet = wb.Sheets[firstSheet];
  if (!sheet) return { records: [] as ShopRecord[], errors: [{ row: 0, message: "تعذر قراءة الورقة الأولى" }] };
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return parseExcelRows(kind, rawRows);
}

export { buildWorkbook, makeTemplateRow };

const ZONE_COLUMNS: ColumnDef[] = [
  { key: "city", label: "المدينة", width: 20, required: true, hint: "مثال: القاهرة أو الجيزة" },
  { key: "district", label: "الحي / المنطقة", width: 24, required: true, hint: "مثال: المعادي" },
  { key: "deliveryCost", label: "تكلفة التوصيل", width: 16, required: true, hint: "رقم أكبر من أو يساوي 0" },
  { key: "active", label: "مفعّلة", width: 12, hint: "true | false أو نعم | لا" },
];

function buildDeliveryZonesWorkbook(zones: DeliveryZone[], includeInstructions: boolean): XLSX.WorkBook {
  const data = zones.map((z) => ({
    "المدينة": z.city,
    "الحي / المنطقة": z.district,
    "تكلفة التوصيل": z.deliveryCost,
    "مفعّلة": z.active ? "true" : "false",
  }));
  const ws = XLSX.utils.json_to_sheet(data, { header: ZONE_COLUMNS.map((c) => c.label) });
  ws["!cols"] = ZONE_COLUMNS.map((c) => ({ wch: c.width ?? 18 }));

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(wb, ws, "مناطق التوصيل");

  if (includeInstructions) {
    const infoRows = ZONE_COLUMNS.map((c) => ({
      "العمود": c.label,
      "المفتاح": c.key,
      "مطلوب؟": c.required ? "نعم" : "اختياري",
      "ملاحظات / قيم مسموحة": c.hint ?? "—",
    }));
    const infoSheet = XLSX.utils.json_to_sheet(infoRows);
    infoSheet["!cols"] = [{ wch: 20 }, { wch: 18 }, { wch: 12 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, infoSheet, "تعليمات");
  }
  return wb;
}

export function exportDeliveryZonesToExcel(zones: DeliveryZone[]) {
  const wb = buildDeliveryZonesWorkbook(zones, false);
  const date = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `abutaha-delivery-zones-${date}.xlsx`);
}

export function downloadDeliveryZonesTemplate() {
  const sample: DeliveryZone[] = [
    { id: "sample", city: "القاهرة", district: "المعادي", deliveryCost: 55, active: true },
  ];
  const wb = buildDeliveryZonesWorkbook(sample, true);
  XLSX.writeFile(wb, "abutaha-delivery-zones-template.xlsx");
}

export async function importDeliveryZonesFromExcelFile(file: File): Promise<{
  zones: DeliveryZone[];
  errors: { row: number; message: string }[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return { zones: [], errors: [{ row: 0, message: "الملف لا يحتوي على أي أوراق عمل" }] };
  const sheet = wb.Sheets[firstSheet];
  if (!sheet) return { zones: [], errors: [{ row: 0, message: "تعذر قراءة الورقة الأولى" }] };
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

  const headerToKey = new Map<string, string>();
  for (const col of ZONE_COLUMNS) {
    headerToKey.set(col.label.trim().toLowerCase(), col.key);
    headerToKey.set(col.key.trim().toLowerCase(), col.key);
  }
  headerToKey.set("الحي", "district");
  headerToKey.set("المنطقة", "district");
  headerToKey.set("تكلفة التوصيل الافتراضية", "deliveryCost");
  headerToKey.set("cost", "deliveryCost");

  const zones: DeliveryZone[] = [];
  const errors: { row: number; message: string }[] = [];

  rawRows.forEach((raw, idx) => {
    const excelRow = idx + 2;
    const mapped: Record<string, unknown> = {};
    let hasAnyValue = false;
    for (const [h, v] of Object.entries(raw)) {
      const key = headerToKey.get(h.trim().toLowerCase());
      if (!key) continue;
      if (v !== "" && v != null) hasAnyValue = true;
      mapped[key] = v;
    }
    if (!hasAnyValue) return;

    const city = String(mapped["city"] ?? "").trim();
    const district = String(mapped["district"] ?? "").trim();
    const costRaw = mapped["deliveryCost"];
    const deliveryCost = costRaw === "" || costRaw == null ? NaN : Number(costRaw);

    if (!city) {
      errors.push({ row: excelRow, message: "اسم المدينة مطلوب" });
      return;
    }
    if (!district) {
      errors.push({ row: excelRow, message: "اسم الحي / المنطقة مطلوب" });
      return;
    }
    if (!Number.isFinite(deliveryCost) || deliveryCost < 0) {
      errors.push({ row: excelRow, message: "تكلفة التوصيل يجب أن تكون رقماً غير سالب" });
      return;
    }

    zones.push({
      id: genId("dz"),
      city,
      district,
      deliveryCost,
      active: parseBool(mapped["active"], true),
    });
  });

  return { zones, errors };
}
