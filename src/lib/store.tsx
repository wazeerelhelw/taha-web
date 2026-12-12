import { createContext, useContext, useEffect, useRef, useState, type Context, type ReactNode } from "react";
import { isProductVisible, seedOrders, type Branch, type Coupon, type Order, type OrderStatus, type Product } from "./data";
import { useCloudShop } from "./cloud-shop";
import type { ShopCustomer } from "./shop-records";

export type CartItem = { key: string; productId: string; name: string; image: string; variant: string; unitPrice: number; qty: number };
export type Customer = { name: string; phone: string; email: string };
export type Address = { id: string; label: string; area: string; details: string; isDefault: boolean };
export type AuditEntry = { at: string; by: string; action: string };

type State = { cart: CartItem[]; favorites: string[]; orders: Order[]; products: Product[]; audit: AuditEntry[]; branchId: string; user: Customer | null; addresses: Address[] };

type Ctx = State & {
  cloud: ReturnType<typeof useCloudShop>;
  branches: Branch[];
  coupons: Coupon[];
  customers: ShopCustomer[];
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

  const log = (s: State, action: string): AuditEntry[] => [{ at: new Date().toISOString(), by: "مدير النظام", action }, ...s.audit].slice(0, 200);

  const ctx: Ctx = {
    ...state,
    cloud,
    products: (cloud.records?.products.filter((r) => !r.archived) ?? []) as Product[],
    branches: (cloud.records?.branches.filter((r) => !r.archived) ?? []) as Branch[],
    coupons: (cloud.records?.coupons.filter((r) => !r.archived) ?? []) as Coupon[],
    customers: (cloud.records?.customers.filter((r) => !r.archived) ?? []) as ShopCustomer[],
    orders: (cloud.records.orders.filter((r) => !r.archived)) as Order[],
    audit: cloud.isAdmin ? cloud.audit.map((a) => ({ at: a.created_at, by: "مدير النظام", action: `${a.action} — ${a.entity} #${a.record_id}` })) : state.audit,
    visibleProducts: ((cloud.records?.products.filter((r) => !r.archived) ?? []) as Product[]).filter(isProductVisible),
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
    toggleFavorite: (id) => setState((s) => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] })),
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
