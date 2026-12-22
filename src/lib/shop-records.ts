import { z } from "zod";
import { img } from "./images";
import { MAX_WEIGHT_MULTIPLIER } from "./weights";
import type { Branch, Coupon, Order, Product } from "./data";

export type ShopCustomer = { id: string; name: string; phone: string; city: string; orders: number; spent: number };
export type RecordKind = "products" | "branches" | "coupons" | "customers" | "orders";
export type ShopRecord = Product | Branch | Coupon | ShopCustomer | Order;
export type StoredRecord = ShopRecord & { archived: boolean };
const text = z.string().trim().min(1, "أكمل الحقول المطلوبة").max(200);
const longText = z.string().trim().min(1, "أكمل الحقول المطلوبة").max(2000);
const number = z.coerce.number().finite().nonnegative("القيمة لا يمكن أن تكون سالبة");
const image = z.string().trim().refine((v) => /^(https?:\/\/|\/)/.test(v), "رابط الصورة غير صحيح").default(img.mixed);
const item = z.object({ productId: text, name: text, image, variant: text, unitPrice: number, qty: number.int().min(1).max(99) });
const productSize = z.object({ id: text, code: z.string().optional(), name: text, note: z.string().trim().max(120), price: number.positive("سعر الحجم يجب أن يكون أكبر من صفر") });
const productAddon = z.object({ id: text, code: z.string().optional(), name: text, price: number, isActive: z.boolean().optional() });
const productWeight = z.object({ id: z.string(), label: text, multiplier: z.coerce.number().positive("معامل السعر يجب أن يكون أكبر من صفر").max(MAX_WEIGHT_MULTIPLIER).optional() });
const productSeo = z.object({
  metaTitle: z.string().trim().max(120).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  keywords: z.string().trim().max(300).optional(),
  slug: z.string().trim().max(120).optional(),
  canonicalUrl: z.string().trim().max(300).optional(),
  ogImage: z.string().trim().max(300).optional(),
  aiSummary: z.string().trim().max(500).optional(),
  faqQuestion: z.string().trim().max(240).optional(),
  faqAnswer: z.string().trim().max(500).optional(),
}).optional();
export const recordSchemas = {
  products: z.object({
    id: text, name: text,
    category: text,
    group: text,
    unit: text, price: number.positive(), image, gallery: z.array(image).min(1),
    description: longText, rating: number.max(5), reviews: number.int(),
    tags: z.array(z.string().trim().min(1).max(40)),
    stock: number.int(), minStock: number.int(), sku: text,
    sizes: z.array(productSize).optional(),
    weights: z.array(text).optional(),
    weightOptions: z.array(productWeight).optional(),
    addons: z.array(productAddon).optional(),
    seo: productSeo,
    visible: z.boolean().optional(),
    applicationVisible: z.boolean().optional(),
  }).passthrough(),
  branches: z.object({ id: text, name: text, city: z.enum(["cairo", "giza"]), address: text, hours: text, phone: text, image, lat: z.coerce.number().finite().min(-90).max(90), lng: z.coerce.number().finite().min(-180).max(180), mapUrl: z.string().url().refine((v) => /^https?:\/\//.test(v), "استخدم رابط http أو https").optional() }).passthrough(),
  coupons: z.object({ code: text.regex(/^[A-Z0-9_-]+$/, "استخدم أحرفاً إنجليزية كبيرة وأرقاماً للكود"), title: text, description: text, type: z.enum(["percent", "fixed"]), value: number.positive(), minOrder: number, expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "اختر تاريخاً صحيحاً").refine((v) => !Number.isNaN(Date.parse(v)), "التاريخ غير صحيح"), image }).passthrough().refine((v) => v.type !== "percent" || v.value <= 100, "النسبة لا تتجاوز 100%"),
  customers: z.object({ id: text, name: text, phone: text, city: text, orders: number.int(), spent: number }).passthrough(),
  orders: z.object({ id: text, customer: text, phone: text, governorate: text, area: text, address: text, branch: text, payment: z.enum(["cod", "card", "wallet"]), items: z.array(item).min(1, "أضف منتجاً للطلب"), subtotal: number, delivery: number, discount: number, total: number, status: z.enum(["new", "confirmed", "preparing", "delivering", "done", "cancelled"]), source: z.enum(["website", "app", "phone"]), createdAt: z.string(), history: z.array(z.object({ status: z.enum(["new", "confirmed", "preparing", "delivering", "done", "cancelled"]), at: z.string(), by: text })) }).passthrough(),
};
export function validateRecord(kind: RecordKind, record: unknown): ShopRecord {
  return recordSchemas[kind].parse(record) as ShopRecord;
}
export function recordId(record: ShopRecord): string { return "code" in record ? record.code : record.id; }
export function recordName(record: ShopRecord): string { return "title" in record ? record.title : "customer" in record ? `#${record.id} — ${record.customer}` : record.name; }
export function orderTotals(items: Order["items"], delivery: number, discount: number) {
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.qty, 0);
  const safeDiscount = Math.min(Math.max(0, discount), subtotal);
  return { subtotal, delivery, discount: safeDiscount, total: subtotal + delivery - safeDiscount };
}
