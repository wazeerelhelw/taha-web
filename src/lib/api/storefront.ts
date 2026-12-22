import type { Branch, CategoryId, Coupon, Product, ProductSeo } from "../data";
import type { HeroSlide } from "../hero-slides";
import type { DeliveryZone } from "../settings";
import { apiRequest, fromMinor } from "./client";

export type ApiSiteConfig = {
  storeName: string;
  currencyLabel: string;
  currencyCode: string;
  payments: { cod: boolean; card: boolean; wallet: boolean };
  acceptOrders: boolean;
  maintenanceMode: boolean;
  minOrderAmountMinor: number;
  freeDeliveryAboveMinor: number;
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    web: string;
    address: string;
    mapUrl: string;
    workingHours: string;
    facebook?: string | null;
    instagram?: string | null;
    twitter?: string | null;
    tiktok?: string | null;
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string;
    canonicalUrl: string;
    robots: string;
  };
  deliveryZones: ApiDeliveryZone[];
};

export type ApiDeliveryZone = {
  id: string;
  city: string;
  district: string;
  deliveryCostMinor: number;
  active?: boolean;
};

export type ApiCategory = {
  id: string;
  slug: CategoryId;
  name: string;
  imageUrl: string;
};

export type ApiProductSummary = {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  categorySlug?: CategoryId;
  group: "eastern" | "western";
  unit: string;
  priceMinor: number;
  imageUrl: string;
  description: string;
  rating: number;
  reviewsCount: number;
  tags: string[];
  availability: "in_stock" | "low_stock" | "out_of_stock";
  stock?: number;
  minStock?: number;
  sku?: string;
};

export type ApiProductDetail = ApiProductSummary & {
  sizes?: { id: string; name: string; note: string; priceMinor: number }[];
  weights?: { id: string; label: string; multiplier?: number }[];
  addons?: { id: string; name: string; priceMinor: number }[];
  images?: string[];
  seo?: ProductSeo | null;
};

export type ApiBranch = {
  id: string;
  city: "cairo" | "giza";
  name: string;
  address: string;
  hours: string;
  phone: string;
  imageUrl: string;
  lat: number;
  lng: number;
  mapUrl?: string | null;
};

export type ApiHeroSlide = {
  id: string;
  imageUrl: string;
  alt: string;
  titleLine1: string;
  titleLine2: string;
  subLine1: string;
  subLine2: string;
  label: string;
  cta?: string;
  ctaText?: string;
  linkKind: "products" | "offers" | "branches" | "product";
  linkProductId?: string | null;
};

export type ApiOffer = {
  id?: string;
  code: string;
  title: string;
  description: string;
  type: "percent" | "fixed";
  value: number;
  minOrderMinor: number;
  expiresOn?: string;
  expiresAt?: string;
  imageUrl: string;
};

export type QuoteCartItemInput = {
  productId: string;
  sizeId?: string | null;
  weightId?: string | null;
  addonIds?: string[];
  qty: number;
};

export type CartQuoteResponse = {
  lines: {
    productId: string;
    name: string;
    variantLabel: string;
    unitPriceMinor: number;
    qty: number;
    lineTotalMinor: number;
    availability: string;
  }[];
  coupon: { code: string; applied: boolean; discountMinor: number; error?: string | null } | null;
  totals: {
    subtotalMinor: number;
    discountMinor: number;
    deliveryMinor: number;
    taxMinor: number;
    totalMinor: number;
    freeDeliveryApplied: boolean;
  };
  problems: { code: string; messageAr: string; productId?: string }[];
  canCheckout: boolean;
};

export type DeliverySlotAvailability = {
  id: string;
  date: string;
  slot: "12-15" | "15-18" | "18-21";
  start: string;
  end: string;
  labelAr: string;
  available: boolean;
  reason?: string | null;
  reasonAr?: string | null;
};

export type DeliveryDayAvailability = {
  date: string;
  slots: DeliverySlotAvailability[];
};

export type DeliveryAvailabilityResponse = {
  branchId: string;
  zoneId?: string;
  timezone: string;
  data: DeliveryDayAvailability[];
};

export type CreateOrderInput = {
  customer: { name: string; phone: string; email?: string | null };
  delivery: {
    zoneId: string;
    address: string;
    branchId: string;
    slot?: "asap" | "12-15" | "15-18" | "18-21";
    slotId?: string;
  };
  notes?: string | null;
  paymentMethod: "cod" | "card" | "wallet";
  items: QuoteCartItemInput[];
  couponCode?: string | null;
  captchaToken?: string | null;
};

export type CreateOrderResponse = {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totals: CartQuoteResponse["totals"];
  trackingToken: string;
  createdAt: string;
};

export type TrackOrderResponse = {
  orderNumber: string;
  status: string;
  createdAt: string;
  timeline: { status: string; at: string; note?: string | null }[];
  items: { name: string; variantLabel: string; qty: number; unitPriceMinor: number; lineTotalMinor: number; imageUrl?: string }[];
  totals: CartQuoteResponse["totals"];
};

export function mapApiProduct(p: ApiProductSummary | ApiProductDetail, categorySlug: CategoryId = "eastern"): Product {
  const detail = p as ApiProductDetail;
  const stockFallback = p.availability === "out_of_stock" ? 0 : p.availability === "low_stock" ? 5 : 50;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    category: (p.categorySlug ?? p.categoryId ?? categorySlug) as CategoryId,
    group: p.group,
    unit: p.unit,
    price: fromMinor(p.priceMinor),
    image: p.imageUrl,
    gallery: detail.images?.length ? detail.images : [p.imageUrl],
    description: p.description,
    rating: p.rating,
    reviews: p.reviewsCount,
    tags: p.tags,
    stock: p.stock ?? stockFallback,
    minStock: p.minStock ?? 10,
    sku: p.sku ?? p.slug,
    ...(detail.sizes?.length
      ? { sizes: detail.sizes.map((s) => ({ id: s.id, name: s.name, note: s.note, price: fromMinor(s.priceMinor) })) }
      : {}),
    ...(detail.weights?.length
      ? {
          weights: detail.weights.map((w) => w.label),
          weightOptions: detail.weights,
        }
      : {}),
    ...(detail.addons?.length
      ? { addons: detail.addons.map((a) => ({ id: a.id, name: a.name, price: fromMinor(a.priceMinor) })) }
      : {}),
    ...(detail.seo ? { seo: detail.seo } : {}),
  };
}

export function mapApiBranch(b: ApiBranch): Branch {
  return {
    id: b.id,
    city: b.city,
    name: b.name,
    address: b.address,
    hours: b.hours,
    phone: b.phone,
    image: b.imageUrl,
    lat: b.lat,
    lng: b.lng,
    ...(b.mapUrl ? { mapUrl: b.mapUrl } : {}),
  };
}

export function mapApiOffer(o: ApiOffer): Coupon {
  const exp = o.expiresOn ?? o.expiresAt ?? "2099-12-31";
  return {
    code: o.code,
    title: o.title,
    description: o.description,
    type: o.type,
    value: o.type === "fixed" ? fromMinor(o.value) : o.value,
    minOrder: fromMinor(o.minOrderMinor),
    expires: exp.slice(0, 10),
    image: o.imageUrl,
  };
}

export function mapApiDeliveryZone(z: ApiDeliveryZone): DeliveryZone {
  return {
    id: z.id,
    city: z.city,
    district: z.district,
    deliveryCost: fromMinor(z.deliveryCostMinor),
    active: z.active ?? true,
  };
}

export function mapApiHeroSlide(s: ApiHeroSlide): HeroSlide {
  return {
    id: s.id,
    image: s.imageUrl,
    alt: s.alt,
    title: [s.titleLine1, s.titleLine2],
    sub: [s.subLine1, s.subLine2],
    label: s.label,
    cta: s.ctaText || s.cta || "تسوق الآن",
    link:
      s.linkKind === "product" && s.linkProductId
        ? { kind: "product", id: s.linkProductId }
        : s.linkKind === "offers"
          ? { kind: "offers" }
          : s.linkKind === "branches"
            ? { kind: "branches" }
            : { kind: "products" },
    active: true,
  };
}

export const storefrontApi = {
  getSiteConfig: () => apiRequest<ApiSiteConfig>("/api/v1/site-config"),
  getCategories: () => apiRequest<{ data: ApiCategory[] }>("/api/v1/categories"),
  getProducts: (query?: {
    page?: number;
    limit?: number;
    q?: string;
    category?: string;
    tags?: string;
    weights?: string;
    minPrice?: number;
    maxPrice?: number;
    sort?: string;
  }) => apiRequest<{ data: ApiProductSummary[]; meta: { page: number; limit: number; total: number; totalPages: number } }>("/api/v1/products", { query }),
  getProductBySlug: (slug: string) =>
    apiRequest<ApiProductDetail>(`/api/v1/products/${encodeURIComponent(slug)}`),
  getBranches: (city?: "cairo" | "giza") =>
    apiRequest<{ data: ApiBranch[] }>("/api/v1/branches", { query: city ? { city } : undefined }),
  getDeliveryZones: () => apiRequest<{ data: ApiDeliveryZone[] }>("/api/v1/delivery-zones"),
  getDeliveryAvailability: (query: { branchId: string; zoneId?: string; from?: string; days?: number }) =>
    apiRequest<DeliveryAvailabilityResponse>("/api/v1/delivery-availability", { query }),
  getHeroSlides: () => apiRequest<{ data: ApiHeroSlide[] }>("/api/v1/hero-slides"),
  getOffers: () => apiRequest<{ data: ApiOffer[] }>("/api/v1/offers"),
  quoteCart: (body: { items: QuoteCartItemInput[]; couponCode?: string | null; zoneId?: string | null }) =>
    apiRequest<CartQuoteResponse>("/api/v1/cart/quote", { method: "POST", body }),
  createOrder: (body: CreateOrderInput, idempotencyKey: string) =>
    apiRequest<CreateOrderResponse>("/api/v1/orders", {
      method: "POST",
      channel: "customer",
      idempotencyKey,
      body,
    }),
  trackByToken: (token: string) =>
    apiRequest<TrackOrderResponse>(`/api/v1/orders/track/${encodeURIComponent(token)}`),
  trackByPhone: (orderNumber: string, phoneLast4: string) =>
    apiRequest<TrackOrderResponse>("/api/v1/orders/track", {
      method: "POST",
      body: { orderNumber: orderNumber.trim(), phoneLast4: phoneLast4.trim() },
    }),
  sendContact: (body: { name: string; phone: string; message: string; captchaToken?: string | null }) =>
    apiRequest<{ ok?: boolean }>("/api/v1/contact", {
      method: "POST",
      body: {
        name: body.name.trim(),
        phone: body.phone.trim(),
        message: body.message.trim(),
        captchaToken: body.captchaToken ?? "local-dev",
      },
    }),
};
