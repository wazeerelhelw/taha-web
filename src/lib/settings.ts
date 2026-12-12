import { useEffect, useState } from "react";
import { contact, DELIVERY_FEE } from "./data";

export type RoleKey = "gm" | "branch" | "orders" | "content";
export type PermissionModule =
  | "dashboard"
  | "orders"
  | "products"
  | "inventory"
  | "branches"
  | "customers"
  | "offers"
  | "reports"
  | "settings";

export const permissionModules: { key: PermissionModule; label: string }[] = [
  { key: "dashboard", label: "الرئيسية" },
  { key: "orders", label: "الطلبات" },
  { key: "products", label: "المنتجات" },
  { key: "inventory", label: "المخزون" },
  { key: "branches", label: "الفروع" },
  { key: "customers", label: "العملاء" },
  { key: "offers", label: "العروض والكوبونات" },
  { key: "reports", label: "التقارير" },
  { key: "settings", label: "الإعدادات" },
];

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: RoleKey;
  branch: string;
  active: boolean;
};

export type SmtpSettings = {
  enabled: boolean;
  host: string;
  port: number;
  encryption: "tls" | "ssl" | "none";
  username: string;
  password: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
};

export type ContactSettings = {
  phone: string;
  whatsapp: string;
  email: string;
  web: string;
  address: string;
  mapUrl: string;
  workingHours: string;
  facebook: string;
  instagram: string;
  twitter: string;
  tiktok: string;
};

export type StoreSettings = {
  storeName: string;
  currencyLabel: string;
  currencyCode: string;
  deliveryFee: number;
  freeDeliveryAbove: number;
  minOrderAmount: number;
  taxPercent: number;
  orderPrefix: string;
  acceptOrders: boolean;
  maintenanceMode: boolean;
  payments: {
    cod: boolean;
    card: boolean;
    wallet: boolean;
  };
};

export type NotificationSettings = {
  notifyNewOrder: boolean;
  notifyLowStock: boolean;
  notifyCustomerEmail: boolean;
  notifyWhatsapp: boolean;
  adminAlertEmail: string;
  lowStockThreshold: number;
};

export type SeoFaq = {
  id: string;
  question: string;
  answer: string;
};

export type SeoSettings = {
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  canonicalUrl: string;
  robots: "index, follow" | "noindex, nofollow";
  googleAnalyticsId: string;
  metaPixelId: string;
  // GEO (Generative Engine Optimization)
  geo: {
    brandSummary: string;
    serviceAreas: string;
    entityFacts: string;
    allowAiCrawlers: boolean;
    llmsTxtEnabled: boolean;
  };
  // AEO (Answer Engine Optimization)
  aeo: {
    schemaEnabled: boolean;
    schemaType: "Bakery" | "FoodEstablishment" | "Store";
    faqs: SeoFaq[];
  };
};

export type DeliveryZone = {
  id: string;
  city: string;
  district: string;
  deliveryCost: number;
  active: boolean;
};

export type AppSettings = {
  permissions: Record<RoleKey, PermissionModule[]>;
  users: AdminUser[];
  store: StoreSettings;
  deliveryZones: DeliveryZone[];
  contact: ContactSettings;
  smtp: SmtpSettings;
  notifications: NotificationSettings;
  seo: SeoSettings;
};

export const SETTINGS_KEY = "abutaha-settings-v1";

export const defaultSettings: AppSettings = {
  permissions: {
    gm: ["dashboard", "orders", "products", "inventory", "branches", "customers", "offers", "reports", "settings"],
    branch: ["dashboard", "orders", "inventory", "customers", "reports"],
    orders: ["dashboard", "orders", "customers"],
    content: ["dashboard", "products", "offers"],
  },
  users: [
    { id: "u-gm", name: "مدير النظام", email: "admin@abutaha.com", role: "gm", branch: "كل الفروع", active: true },
    { id: "u-br", name: "أحمد فتحي", email: "giza@abutaha.com", role: "branch", branch: "فرع ميدان الجيزة", active: true },
    { id: "u-ord", name: "ندى حسن", email: "orders@abutaha.com", role: "orders", branch: "كل الفروع", active: true },
    { id: "u-cnt", name: "كريم عادل", email: "content@abutaha.com", role: "content", branch: "كل الفروع", active: true },
  ],
  store: {
    storeName: "أبو طه للحلويات",
    currencyLabel: "ج.م",
    currencyCode: "EGP",
    deliveryFee: DELIVERY_FEE,
    freeDeliveryAbove: 1500,
    minOrderAmount: 100,
    taxPercent: 0,
    orderPrefix: "AT-",
    acceptOrders: true,
    maintenanceMode: false,
    payments: { cod: true, card: true, wallet: true },
  },
  deliveryZones: [
    { id: "dz-1", city: "القاهرة", district: "ميدان التحرير", deliveryCost: DELIVERY_FEE, active: true },
    { id: "dz-2", city: "القاهرة", district: "مدينة نصر", deliveryCost: DELIVERY_FEE, active: true },
    { id: "dz-3", city: "القاهرة", district: "مصر الجديدة", deliveryCost: 55, active: true },
    { id: "dz-4", city: "الجيزة", district: "ميدان الجيزة", deliveryCost: DELIVERY_FEE, active: true },
    { id: "dz-5", city: "الجيزة", district: "الدقي", deliveryCost: 45, active: true },
    { id: "dz-6", city: "الجيزة", district: "المهندسين", deliveryCost: 50, active: true },
  ],
  contact: {
    phone: contact.phone,
    whatsapp: contact.whatsapp,
    email: contact.email,
    web: contact.web,
    address: "ميدان التحرير، وسط البلد، القاهرة، مصر",
    mapUrl: "https://maps.google.com/?q=30.0444,31.2357",
    workingHours: "يومياً من 8:00 ص إلى 12:00 ص",
    facebook: "",
    instagram: "",
    twitter: "",
    tiktok: "",
  },
  smtp: {
    enabled: false,
    host: "",
    port: 587,
    encryption: "tls",
    username: "",
    password: "",
    fromName: "أبو طه للحلويات",
    fromEmail: "no-reply@abutaha.com",
    replyTo: contact.email,
  },
  notifications: {
    notifyNewOrder: true,
    notifyLowStock: true,
    notifyCustomerEmail: true,
    notifyWhatsapp: false,
    adminAlertEmail: contact.email,
    lowStockThreshold: 15,
  },
  seo: {
    metaTitle: "أبو طه للحلويات | حلويات شرقية وغربية فاخرة",
    metaDescription: "اطلب أشهى البقلاوة والكنافة والبسبوسة والجاتوه من أبو طه، مع توصيل سريع في القاهرة والجيزة.",
    keywords: "أبو طه، حلويات شرقية، كنافة، بقلاوة، بسبوسة، جاتوه، القاهرة، الجيزة",
    canonicalUrl: "https://www.abutaha.com",
    robots: "index, follow",
    googleAnalyticsId: "",
    metaPixelId: "",
    geo: {
      brandSummary: "أبو طه للحلويات علامة مصرية متخصصة في الحلويات الشرقية والغربية الطازجة يومياً، تقدم البقلاوة والكنافة النابلسية والبسبوسة والجاتوه مع توصيل سريع في القاهرة والجيزة.",
      serviceAreas: "القاهرة، الجيزة، مدينة نصر، مصر الجديدة، الدقي، المهندسين، وسط البلد",
      entityFacts: "مكونات طبيعية • سمن بلدي وفستق حلبي • 5 فروع في القاهرة والجيزة • توصيل يومي",
      allowAiCrawlers: true,
      llmsTxtEnabled: true,
    },
    aeo: {
      schemaEnabled: true,
      schemaType: "Bakery",
      faqs: [
        {
          id: "faq-1",
          question: "ما هي مناطق التوصيل في أبو طه للحلويات؟",
          answer: "نوفر التوصيل السريع في جميع مناطق القاهرة والجيزة يومياً من 8:00 صباحاً حتى 12:00 منتصف الليل.",
        },
        {
          id: "faq-2",
          question: "هل الحلويات طازجة يومياً؟",
          answer: "نعم، جميع الحلويات الشرقية والغربية تُحضّر طازجة يومياً باستخدام مكونات طبيعية وسمن بلدي ومكسرات فاخرة.",
        },
      ],
    },
  },
};

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<AppSettings>;
        setSettings({
          permissions: { ...defaultSettings.permissions, ...saved.permissions },
          users: Array.isArray(saved.users) ? saved.users : defaultSettings.users,
          store: {
            ...defaultSettings.store,
            ...saved.store,
            payments: { ...defaultSettings.store.payments, ...saved.store?.payments },
          },
          deliveryZones: Array.isArray(saved.deliveryZones) ? saved.deliveryZones : defaultSettings.deliveryZones,
          contact: { ...defaultSettings.contact, ...saved.contact },
          smtp: { ...defaultSettings.smtp, ...saved.smtp },
          notifications: { ...defaultSettings.notifications, ...saved.notifications },
          seo: {
            ...defaultSettings.seo,
            ...saved.seo,
            geo: { ...defaultSettings.seo.geo, ...saved.seo?.geo },
            aeo: {
              ...defaultSettings.seo.aeo,
              ...saved.seo?.aeo,
              faqs: Array.isArray(saved.seo?.aeo?.faqs) ? saved.seo.aeo.faqs : defaultSettings.seo.aeo.faqs,
            },
          },
        });
      }
    } catch {
      /* ignore corrupt storage */
    }
    setLoaded(true);
  }, []);

  const persist = (next: AppSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* ignore storage errors */
    }
  };

  const resetAll = () => persist(defaultSettings);

  return { settings, setSettings: persist, loaded, resetAll };
}
