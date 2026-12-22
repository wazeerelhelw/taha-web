import { createContext, useContext, useEffect, useRef, useState, type Context, type ReactNode } from "react";
import { categories as defaultCategories, contact as defaultContact, isProductVisible, seedOrders, type Branch, type Coupon, type Order, type OrderStatus, type Product } from "./data";
import { useCloudShop } from "./cloud-shop";
import { accountApi } from "./api/account";
import { getAccessToken } from "./api/client";
import { mapApiBranch, mapApiOffer, mapApiProduct, storefrontApi, type ApiSiteConfig } from "./api/storefront";
import { onWsInvalidate, realtimeWs } from "./api/ws";
import type { ShopCustomer } from "./shop-records";

export type CartItem = {
  key: string;
  productId: string;
  name: string;
  image: string;
  variant: string;
  unitPrice: number;
  qty: number;
  sizeId?: string;
  weightId?: string;
  addonIds?: string[];
};
export type Customer = { name: string; phone: string; email: string };
export type Address = { id: string; label: string; area: string; details: string; isDefault: boolean };
export type AuditEntry = { at: string; by: string; action: string };

type State = { cart: CartItem[]; favorites: string[]; orders: Order[]; products: Product[]; audit: AuditEntry[]; branchId: string; user: Customer | null; addresses: Address[] };

export type SiteContactInfo = typeof defaultContact & {
  address?: string;
  mapUrl?: string;
  workingHours?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  tiktok?: string;
};

export type StoreCategory = { id: string; name: string; image: string };

type Ctx = State & {
  backendOnline: boolean;
  cloud: ReturnType<typeof useCloudShop>;
  categories: StoreCategory[];
  branches: Branch[];
  coupons: Coupon[];
  customers: ShopCustomer[];
  siteContact: SiteContactInfo;
  siteSeo: ApiSiteConfig["seo"] | null;
  storeName: string;
  maintenanceMode: boolean;
  visibleProducts: Product[];
  addToCart: (item: Omit<CartItem, "key"> & { key?: string }) => void;
  setQty: (key: string, qty: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  toggleFavorite: (id: string) => void;
  placeOrder: (o: Omit<Order, "id" | "createdAt" | "history" | "status">) => Order;
  setOrderStatus: (id: string, s: OrderStatus) => void;
  updateProduct: (id: string, patch: Partial<Product>) => Promise<void>;
  addProduct: (p: Product) => Promise<void>;
  setBranchId: (id: string) => void;
  login: (u: Customer) => void;
  logout: () => void;
  addAddress: (a: Omit<Address, "id" | "isDefault">) => void;
  removeAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  cartCount: number;
};

// A hot reload can load this module a second time in the same page. Keep one context
// object per page so a provider from one copy still reaches consumers from the other.
const g = globalThis as typeof globalThis & { __abutahaStoreCtx?: Context<Ctx | null> };
const StoreCtx = (g.__abutahaStoreCtx ??= createContext<Ctx | null>(null));
const KEY = "abutaha-store-v1";

export function StoreProvider({ children }: { children: ReactNode }) {
  const cloud = useCloudShop();
  const [backendOnline, setBackendOnline] = useState(false);
  const [apiCatalog, setApiCatalog] = useState<{ categories?: StoreCategory[]; products?: Product[]; branches?: Branch[]; coupons?: Coupon[] }>({});
  const [siteContact, setSiteContact] = useState<SiteContactInfo>(defaultContact);
  const [siteSeo, setSiteSeo] = useState<ApiSiteConfig["seo"] | null>(null);
  const [storeName, setStoreName] = useState("أبو طه للحلويات");
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [state, setState] = useState<State>({ cart: [], favorites: [], orders: seedOrders, products: [], audit: [], branchId: "tahrir", user: null, addresses: [] });
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const { products: _products, ...saved } = JSON.parse(raw.replace(/\/__l5e\/assets-v1\/[^/"']+\/([^/"']+)/g, "/images/$1")); setState((s) => ({ ...s, ...saved, products: [] })); }
    } catch { /* ignore */ }
    loaded.current = true;
  }, []);
  useEffect(() => { if (loaded.current) localStorage.setItem(KEY, JSON.stringify(state)); }, [state]);

  useEffect(() => {
    let cancelled = false;
    realtimeWs.start();

    const loadSiteConfig = async () => {
      try {
        const cfg = await storefrontApi.getSiteConfig();
        if (cancelled) return;
        if (cfg.storeName) setStoreName(cfg.storeName);
        setMaintenanceMode(Boolean(cfg.maintenanceMode));
        if (cfg.seo) setSiteSeo(cfg.seo);
        if (cfg.contact) {
          setSiteContact((prev) => ({
            ...prev,
            phone: cfg.contact.phone || prev.phone,
            whatsapp: cfg.contact.whatsapp || prev.whatsapp,
            email: cfg.contact.email || prev.email,
            web: cfg.contact.web || prev.web,
            ...(cfg.contact.address ? { address: cfg.contact.address } : {}),
            ...(cfg.contact.mapUrl ? { mapUrl: cfg.contact.mapUrl } : {}),
            ...(cfg.contact.workingHours ? { workingHours: cfg.contact.workingHours } : {}),
            ...(cfg.contact.facebook ? { facebook: cfg.contact.facebook } : {}),
            ...(cfg.contact.instagram ? { instagram: cfg.contact.instagram } : {}),
            ...(cfg.contact.twitter ? { twitter: cfg.contact.twitter } : {}),
            ...(cfg.contact.tiktok ? { tiktok: cfg.contact.tiktok } : {}),
          }));
        }
      } catch {
        /* ignore if offline */
      }
    };

    const loadCatalog = async () => {
      try {
        const [prods, brs, offs, cats] = await Promise.all([
          storefrontApi.getProducts({ limit: 100 }),
          storefrontApi.getBranches(),
          storefrontApi.getOffers(),
          storefrontApi.getCategories().catch(() => null),
        ]);
        if (cancelled) return;
        setBackendOnline(true);
        const mappedCats: StoreCategory[] | undefined =
          cats?.data?.length
            ? cats.data.map((c) => {
                const fallback = defaultCategories.find((dc) => dc.id === c.slug || dc.id === c.id);
                return {
                  id: c.slug || c.id,
                  name: c.name,
                  image: c.imageUrl || fallback?.image || defaultCategories[0]!.image,
                };
              })
            : undefined;
        setApiCatalog({
          ...(mappedCats ? { categories: mappedCats } : {}),
          products: prods.data.map((p) => mapApiProduct(p)),
          branches: brs.data.map(mapApiBranch),
          coupons: offs.data.map(mapApiOffer),
        });
      } catch {
        /* stay in offline local mode when backend is unreachable */
      }
    };

    void loadSiteConfig();
    void loadCatalog();

    const unsubCatalog = onWsInvalidate(
      ["products", "categories", "branches", "offers", "coupons", "inventory"],
      () => { void loadCatalog(); },
    );
    const unsubConfig = onWsInvalidate(
      ["site-config", "settings", "delivery-zones"],
      () => { void loadSiteConfig(); },
    );

    return () => {
      cancelled = true;
      unsubCatalog();
      unsubConfig();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const syncFavorites = async () => {
      if (!getAccessToken("customer")) return;
      try {
        const res = await accountApi.listFavorites();
        if (!active) return;
        if (Array.isArray(res.data)) {
          setState((s) => ({ ...s, favorites: res.data }));
        }
      } catch {
        /* ignore */
      }
    };
    void syncFavorites();
    const onReady = () => void syncFavorites();
    window.addEventListener("abutaha-customer-ready", onReady);
    return () => {
      active = false;
      window.removeEventListener("abutaha-customer-ready", onReady);
    };
  }, []);

  const log = (s: State, action: string): AuditEntry[] => [{ at: new Date().toISOString(), by: "مدير النظام", action }, ...s.audit].slice(0, 200);

  const isStaff = Boolean(getAccessToken("staff"));
  const adminProducts = (cloud.records?.products.filter((r) => !r.archived) ?? []) as Product[];
  const adminBranches = (cloud.records?.branches.filter((r) => !r.archived) ?? []) as Branch[];
  const adminCoupons = (cloud.records?.coupons.filter((r) => !r.archived) ?? []) as Coupon[];

  const effectiveProducts = isStaff && adminProducts.length ? adminProducts : (apiCatalog.products ?? adminProducts);
  const effectiveBranches = isStaff && adminBranches.length ? adminBranches : (apiCatalog.branches ?? adminBranches);
  const effectiveCoupons = isStaff && adminCoupons.length ? adminCoupons : (apiCatalog.coupons ?? adminCoupons);

  const ctx: Ctx = {
    ...state,
    backendOnline,
    cloud,
    siteContact,
    siteSeo,
    storeName,
    maintenanceMode,
    products: effectiveProducts,
    categories: apiCatalog.categories ?? defaultCategories,
    branches: effectiveBranches,
    coupons: effectiveCoupons,
    customers: (cloud.records?.customers.filter((r) => !r.archived) ?? []) as ShopCustomer[],
    orders: (cloud.records.orders.filter((r) => !r.archived)) as Order[],
    audit: cloud.isAdmin ? cloud.audit.map((a) => ({ at: a.created_at, by: "مدير النظام", action: `${a.action} — ${a.entity} #${a.record_id}` })) : state.audit,
    visibleProducts: (apiCatalog.products ?? adminProducts).filter(isProductVisible),
    cartCount: state.cart.reduce((a, c) => a + c.qty, 0),
    addToCart: (item) => setState((s) => {
      const key = item.key ?? `${item.productId}|${item.variant}`;
      const ex = s.cart.find((c) => c.key === key);
      const cart = ex ? s.cart.map((c) => (c.key === key ? { ...c, qty: c.qty + item.qty } : c)) : [...s.cart, { ...item, key }];
      return { ...s, cart };
    }),
    setQty: (key, qty) => setState((s) => ({ ...s, cart: s.cart.map((c) => (c.key === key ? { ...c, qty: Math.max(1, Math.min(99, qty)) } : c)) })),
    removeFromCart: (key) => setState((s) => ({ ...s, cart: s.cart.filter((c) => c.key !== key) })),
    clearCart: () => setState((s) => ({ ...s, cart: [] })),
    toggleFavorite: (id) => {
      const removing = state.favorites.includes(id);
      setState((s) => ({ ...s, favorites: removing ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] }));
      if (getAccessToken("customer")) {
        void (removing ? accountApi.removeFavorite(id) : accountApi.addFavorite(id)).catch(() => {});
      }
    },
    placeOrder: (o) => {
      const maxId = Math.max(12584, ...cloud.records.orders.map((x) => Number((x as Order).id)).filter(Number.isFinite));
      const now = new Date().toISOString();
      const order: Order = { ...o, id: String(maxId + 1), createdAt: now, status: "new", history: [{ status: "new", at: now, by: "العميل" }] };
      void cloud.saveRecord({ kind: "orders", record: order, create: true }).catch(() => {});
      setState((s) => ({ ...s, cart: [] }));
      return order;
    },
    setOrderStatus: (id, status) => {
      const order = cloud.records?.orders.find((o) => "id" in o && o.id === id) as Order | undefined;
      if (order) void cloud.saveRecord({ kind: "orders", record: { ...order, status, history: [...order.history, { status, at: new Date().toISOString(), by: "مدير النظام" }] } }).catch(() => {});
    },
    updateProduct: async (id, patch) => {
      const product = cloud.records?.products.find((p) => "id" in p && p.id === id) as Product | undefined;
      if (!product) throw new Error("المنتج غير موجود");
      await cloud.saveRecord({ kind: "products", record: { ...product, ...patch } });
    },
    addProduct: async (p) => { await cloud.saveRecord({ kind: "products", record: p, create: true }); },
    setBranchId: (branchId) => setState((s) => ({ ...s, branchId })),
    login: (user) => setState((s) => ({ ...s, user })),
    logout: () => setState((s) => ({ ...s, user: null })),
    addAddress: (a) => setState((s) => ({ ...s, addresses: [...s.addresses, { ...a, id: String(Date.now()), isDefault: s.addresses.length === 0 }] })),
    removeAddress: (id) => setState((s) => {
      const rest = s.addresses.filter((x) => x.id !== id);
      if (rest.length && !rest.some((x) => x.isDefault)) rest[0] = { ...rest[0]!, isDefault: true };
      return { ...s, addresses: rest };
    }),
    setDefaultAddress: (id) => setState((s) => ({ ...s, addresses: s.addresses.map((x) => ({ ...x, isDefault: x.id === id })) })),
  };
  return <StoreCtx.Provider value={ctx}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore must be used inside StoreProvider");
  return c;
}
