import { img } from "./images";

export type CategoryId = "eastern" | "kunafa" | "basbousa" | "gateau" | "western" | "biscuits" | "offers";
export const categories: { id: CategoryId; name: string; image: string }[] = [
  { id: "eastern", name: "الحلويات الشرقية", image: img.catEastern },
  { id: "kunafa", name: "الكنافة", image: img.catKunafa },
  { id: "basbousa", name: "البسبوسة", image: img.catBasbousa },
  { id: "gateau", name: "الجاتوه والتورت", image: img.catGateau },
  { id: "western", name: "الحلويات الغربية", image: img.catWestern },
  { id: "biscuits", name: "البسكويت والمعجنات", image: img.catBiscuits },
  { id: "offers", name: "العروض الخاصة", image: img.catOffers },
];

export type Size = { id: string; code?: string; name: string; note: string; price: number };
export type Addon = { id: string; code?: string; name: string; price: number; isActive?: boolean };
export type ProductSeo = {
  metaTitle?: string;
  metaDescription?: string;
  keywords?: string;
  slug?: string;
  canonicalUrl?: string;
  ogImage?: string;
  aiSummary?: string;
  faqQuestion?: string;
  faqAnswer?: string;
};
export type Product = {
  id: string; slug?: string; name: string; category: CategoryId; group: "eastern" | "western";
  unit: string; price: number; image: string; gallery: string[];
  description: string; rating: number; reviews: number;
  tags: string[]; stock: number; minStock: number; sku: string;
  sizes?: Size[]; weights?: string[]; weightOptions?: { id: string; label: string; multiplier?: number }[]; addons?: Addon[]; seo?: ProductSeo; visible?: boolean; applicationVisible?: boolean;
};

// Older product records without a visibility setting stay visible.
export const isProductVisible = (product: Pick<Product, "visible">): boolean => product.visible !== false;
// Application visibility is independent of the website and defaults to on.
export const isProductApplicationVisible = (product: Pick<Product, "applicationVisible">): boolean => product.applicationVisible !== false;

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

export function matchesProductSearch(product: Product, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const catName = categories.find((c) => c.id === product.category)?.name ?? "";
  const haystack = normalizeSearchText(
    `${product.name} ${product.description} ${product.sku} ${catName} ${product.tags.join(" ")}`,
  );
  return haystack.includes(q);
}

const defaultAddons: Addon[] = [
  { id: "pistachio", name: "فستق حلبي إضافي", price: 60 },
  { id: "cream", name: "قشطة بلدي", price: 50 },
  { id: "honey", name: "عسل إضافي", price: 20 },
];

export const products: Product[] = [
  { id: "baklava-pistachio", name: "بقلاوة فستق", category: "eastern", group: "eastern", unit: "1 كجم", price: 520, image: img.baklava, gallery: [img.baklava], description: "بقلاوة مقرمشة بطبقات رقيقة من العجين محشوة بالفستق الحلبي الفاخر ومسقية بالشربات.", rating: 4.8, reviews: 932, tags: ["best"], stock: 42, minStock: 20, sku: "SW-002", weights: ["1 كجم", "1.5 كجم", "2 كجم"], addons: defaultAddons },
  { id: "kunafa-nabulsi", name: "كنافة نابلسية", category: "kunafa", group: "eastern", unit: "1 كجم", price: 320, image: img.kunafa, gallery: [img.kunafaLarge, img.kunafaThumb3, img.kunafaThumb2, img.kunafaThumb1], description: "كنافة نابلسية أصلية محضرة بأجود المكونات، طبقات مقرمشة محشوة بالجبنة الطرية، ومزينة بالفستق الحلبي.", rating: 4.9, reviews: 1248, tags: ["best"], stock: 85, minStock: 30, sku: "SW-001",
    sizes: [ { id: "s", name: "صغير", note: "(لـ 2-4 أشخاص)", price: 320 }, { id: "m", name: "وسط", note: "(لـ 4-6 أشخاص)", price: 520 }, { id: "l", name: "كبير", note: "(لـ 8-10 أشخاص)", price: 780 } ],
    weights: ["1 كجم", "1.5 كجم", "2 كجم"], addons: defaultAddons },
  { id: "basbousa-cream", name: "بسبوسة بالقشطة", category: "basbousa", group: "eastern", unit: "1 كجم", price: 280, image: img.basbousa, gallery: [img.basbousa], description: "بسبوسة طرية محشوة بالقشطة البلدي ومزينة باللوز.", rating: 4.7, reviews: 640, tags: ["best"], stock: 18, minStock: 25, sku: "SW-003", weights: ["1 كجم", "1.5 كجم", "2 كجم"], addons: defaultAddons },
  { id: "mixed-eastern", name: "مشكل شرقي فاخر", category: "eastern", group: "eastern", unit: "1 كجم", price: 450, image: img.mixed, gallery: [img.mixed], description: "تشكيلة فاخرة من أشهر الحلويات الشرقية في علبة واحدة.", rating: 4.8, reviews: 410, tags: ["best", "offer"], stock: 60, minStock: 40, sku: "SW-005", weights: ["1 كجم", "1.5 كجم", "2 كجم"], addons: defaultAddons },
  { id: "pistachio-cake", name: "كيك فستق", category: "western", group: "western", unit: "قطعة", price: 110, image: img.pistachioCake, gallery: [img.pistachioCake], description: "كيك إسفنجي بكريمة الفستق وصوص الفستق الحلبي.", rating: 4.6, reviews: 210, tags: ["new"], stock: 24, minStock: 10, sku: "SW-006" },
  { id: "tiramisu", name: "تيراميسو", category: "western", group: "western", unit: "قطعة", price: 90, image: img.tiramisu, gallery: [img.tiramisu], description: "تيراميسو إيطالي بطبقات الماسكاربوني والقهوة.", rating: 4.7, reviews: 305, tags: [], stock: 0, minStock: 10, sku: "SW-007" },
  { id: "strawberry-cheesecake", name: "تشيز كيك فراولة", category: "western", group: "western", unit: "قطعة", price: 95, image: img.cheesecake, gallery: [img.cheesecake], description: "تشيز كيك كريمي بصوص وقطع الفراولة الطازجة.", rating: 4.8, reviews: 388, tags: ["best"], stock: 30, minStock: 10, sku: "SW-008" },
  { id: "chocolate-gateau", name: "جاتوه شوكولاتة", category: "gateau", group: "western", unit: "قطعة", price: 85, image: img.gateau, gallery: [img.gateau], description: "جاتوه بطبقات الشوكولاتة الداكنة والكريمة.", rating: 4.6, reviews: 276, tags: ["offer"], stock: 36, minStock: 20, sku: "SW-004" },
];

export const getProduct = (id: string) => products.find((p) => p.id === id);

export type Branch = {
  id: string;
  city: "cairo" | "giza";
  name: string;
  address: string;
  hours: string;
  phone: string;
  image: string;
  lat: number;
  lng: number;
  mapUrl?: string;
  opensAt?: string;
  closesAt?: string;
  closedWeekdays?: number[];
  slotCapacity?: number | null;
  ordersCount?: number;
};
export const branches: Branch[] = [
  { id: "tahrir", city: "cairo", name: "فرع ميدان التحرير", address: "ميدان التحرير - القاهرة", hours: "يومياً من 8:00 ص إلى 12:00 ص", phone: "0100 741 9344", image: img.store1, lat: 30.0444, lng: 31.2357 },
  { id: "nasr", city: "cairo", name: "فرع مدينة نصر", address: "شارع عباس العقاد - مدينة نصر - القاهرة", hours: "يومياً من 8:00 ص إلى 12:00 ص", phone: "0102 345 6789", image: img.store2, lat: 30.0566, lng: 31.3417 },
  { id: "heliopolis", city: "cairo", name: "فرع مصر الجديدة", address: "شارع خليفة المأمون - مصر الجديدة - القاهرة", hours: "يومياً من 8:00 ص إلى 12:00 ص", phone: "0109 876 5432", image: img.store3, lat: 30.0911, lng: 31.3226 },
  { id: "giza-sq", city: "giza", name: "فرع ميدان الجيزة", address: "شارع الجامعة - ميدان الجيزة - الجيزة", hours: "يومياً من 8:00 ص إلى 12:00 ص", phone: "0100 741 9344", image: img.store1, lat: 30.0131, lng: 31.2089 },
  { id: "dokki", city: "giza", name: "فرع الدقي", address: "شارع التحرير - الدقي - الجيزة", hours: "يومياً من 8:00 ص إلى 12:00 ص", phone: "0102 345 6789", image: img.store2, lat: 30.0385, lng: 31.2123 },
];

export const contact = { phone: "0100 741 9344", whatsapp: "201007419344", email: "info@abutaha.com", web: "www.abutaha.com" };

export type Coupon = { code: string; title: string; description: string; type: "percent" | "fixed"; value: number; minOrder: number; expires: string; image: string };
export const coupons: Coupon[] = [
  { code: "TAHA100", title: "خصم 100 ج.م", description: "على الطلبات فوق 1000 ج.م", type: "fixed", value: 100, minOrder: 1000, expires: "2026-12-31", image: img.giftBox },
  { code: "KUNAFA15", title: "خصم 15% على الكنافة", description: "على أي طلب فوق 300 ج.م", type: "percent", value: 15, minOrder: 300, expires: "2026-11-30", image: img.kunafa },
  { code: "WELCOME10", title: "10% لأول طلب", description: "للعملاء الجدد على أي طلب", type: "percent", value: 10, minOrder: 0, expires: "2027-01-31", image: img.mixed },
];

export const DELIVERY_FEE = 50;

export function applyCoupon(code: string, subtotal: number, availableCoupons: Coupon[] = coupons): { ok: true; discount: number; coupon: Coupon } | { ok: false; error: string } {
  const c = availableCoupons.find((x) => x.code === code.trim().toUpperCase());
  if (!c) return { ok: false, error: "كود الخصم غير صحيح" };
  if (new Date(c.expires + "T23:59:59") < new Date()) return { ok: false, error: "انتهت صلاحية هذا الكود" };
  if (subtotal < c.minOrder) return { ok: false, error: `الحد الأدنى للطلب ${c.minOrder} ج.م` };
  const discount = c.type === "fixed" ? c.value : Math.round((subtotal * c.value) / 100);
  return { ok: true, discount: Math.min(discount, subtotal), coupon: c };
}

export type OrderStatus = "new" | "confirmed" | "preparing" | "delivering" | "done" | "cancelled";
export const statusLabels: Record<OrderStatus, string> = { new: "جديد", confirmed: "مؤكد", preparing: "قيد التجهيز", delivering: "قيد التوصيل", done: "مكتمل", cancelled: "ملغي" };
export const statusFlow: OrderStatus[] = ["new", "confirmed", "preparing", "delivering", "done"];

export type OrderItem = { productId: string; name: string; image: string; variant: string; unitPrice: number; qty: number };
export type Order = {
  id: string; customer: string; phone: string; email?: string; governorate: string; area: string; address: string;
  branch: string; payment: "cod" | "card" | "wallet"; items: OrderItem[]; subtotal: number; delivery: number; discount: number; total: number;
  status: OrderStatus; source: "website" | "app" | "phone"; createdAt: string; history: { status: OrderStatus; at: string; by: string }[];
};
export const paymentLabels = { cod: "دفع عند الاستلام", card: "بطاقة بنكية", wallet: "محفظة إلكترونية" } as const;
export const sourceLabels = { website: "الموقع", app: "التطبيق", phone: "هاتف" } as const;

const today = new Date();
const at = (h: number, m: number) => { const d = new Date(today); d.setHours(h, m, 0, 0); return d.toISOString(); };
const mk = (id: string, customer: string, total: number, payment: Order["payment"], branch: string, status: OrderStatus, h: number, m: number, items: OrderItem[]): Order => ({
  id, customer, phone: "+20 100 000 0000", governorate: "القاهرة", area: branch, address: "عنوان تجريبي", branch, payment, items,
  subtotal: total - DELIVERY_FEE, delivery: DELIVERY_FEE, discount: 0, total, status, source: "website", createdAt: at(h, m),
  history: [{ status: "new", at: at(h, m), by: "النظام" }],
});
const it = (p: Product, qty = 1): OrderItem => ({ productId: p.id, name: p.name, image: p.image, variant: p.unit, unitPrice: p.price, qty });
export const seedOrders: Order[] = [
  mk("12584", "أحمد محمود", 320, "cod", "ميدان الجيزة", "new", 11, 20, [it(products[1]!)]),
  mk("12583", "سارة علي", 780, "card", "الجيزة", "preparing", 10, 55, [it(products[0]!), it(products[2]!)]),
  mk("12582", "محمد حسن", 520, "cod", "القاهرة", "delivering", 10, 40, [it(products[0]!)]),
  mk("12581", "هبة إبراهيم", 1200, "wallet", "ميدان الجيزة", "done", 9, 30, [it(products[0]!), it(products[1]!), it(products[3]!)]),
  mk("12580", "محمود سعيد", 450, "cod", "القاهرة", "done", 9, 10, [it(products[3]!)]),
];

export const customers = [
  { id: "c1", name: "أحمد محمود", phone: "+20 100 111 2233", orders: 12, spent: 5420, city: "الجيزة" },
  { id: "c2", name: "سارة علي", phone: "+20 101 222 3344", orders: 8, spent: 3980, city: "الجيزة" },
  { id: "c3", name: "محمد حسن", phone: "+20 102 333 4455", orders: 5, spent: 2150, city: "القاهرة" },
  { id: "c4", name: "هبة إبراهيم", phone: "+20 106 444 5566", orders: 15, spent: 8900, city: "الجيزة" },
  { id: "c5", name: "محمود سعيد", phone: "+20 109 555 6677", orders: 3, spent: 1270, city: "القاهرة" },
];

export const fmt = (n: number) => n.toLocaleString("en-US");
