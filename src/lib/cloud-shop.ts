import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { adminApi } from "./api/admin";
import { ApiProblemError, fromMinor, getAccessToken, toMinor } from "./api/client";
import { onWsInvalidate } from "./api/ws";
import { branches, coupons, customers, products, seedOrders, type Branch, type CategoryId, type Coupon, type Order, type OrderStatus, type Product } from "./data";
import { img } from "./images";
import { resolveWeights, type WeightOption } from "./weights";
import { recordId, validateRecord, type RecordKind, type ShopCustomer, type ShopRecord, type StoredRecord } from "./shop-records";

// Frontend-only fallback records: saved in this browser's storage when offline.
type Records = Record<RecordKind, StoredRecord[]>;
type AuditRow = { id: string; created_at: string; entity: string; record_id: string; action: string };
const KEY = "abutaha-records-v1";
const seed = (): Records => ({
  products: products.map((r) => ({ ...r, archived: false })),
  branches: branches.map((r) => ({ ...r, archived: false })),
  coupons: coupons.map((r) => ({ ...r, archived: false })),
  customers: customers.map((r) => ({ ...r, archived: false })),
  orders: seedOrders.map((r) => ({ ...r, archived: false })),
});

const normalizeAssetUrls = (raw: string) =>
  raw.replace(/\/__l5e\/assets-v1\/[^/"']+\/([^/"']+)/g, "/images/$1");

export function mapAdminProduct(r: Record<string, unknown>): { rec: StoredRecord; version: number } {
  const sizes = Array.isArray(r["sizes"])
    ? (r["sizes"] as Record<string, unknown>[]).map((s) => ({
        id: String(s["id"] ?? ""),
        ...(s["code"] ? { code: String(s["code"]) } : {}),
        name: String(s["name"] ?? ""),
        note: String(s["note"] ?? ""),
        price: fromMinor(Number(s["priceMinor"] ?? 0)),
      }))
    : undefined;
  const weightOptions: WeightOption[] = Array.isArray(r["weights"])
    ? (r["weights"] as Record<string, unknown>[]).map((w) => ({
        id: String(w["id"] ?? ""),
        label: String(w["label"] ?? ""),
        ...(typeof w["multiplier"] === "number" ? { multiplier: w["multiplier"] } : {}),
      }))
    : [];
  const addons = Array.isArray(r["addons"])
    ? (r["addons"] as Record<string, unknown>[]).map((a) => ({
        id: String(a["id"] ?? ""),
        ...(a["code"] ? { code: String(a["code"]) } : {}),
        ...(typeof a["isActive"] === "boolean" ? { isActive: a["isActive"] } : {}),
        name: String(a["name"] ?? ""),
        price: fromMinor(Number(a["priceMinor"] ?? 0)),
      }))
    : undefined;
  const imageUrl = String(r["imageUrl"] ?? img.mixed);
  const images = Array.isArray(r["images"]) && (r["images"] as string[]).length ? (r["images"] as string[]) : [imageUrl];

  const prod: Product & { archived: boolean } = {
    id: String(r["id"]),
    slug: String(r["slug"] ?? r["id"]),
    name: String(r["name"] ?? ""),
    category: (r["categoryId"] ?? "eastern") as CategoryId,
    group: (r["group"] ?? "eastern") as "eastern" | "western",
    unit: String(r["unit"] ?? "1 كجم"),
    price: fromMinor(Number(r["priceMinor"] ?? 0)),
    image: imageUrl,
    gallery: images,
    description: String(r["description"] ?? ""),
    rating: Number(r["rating"] ?? 5),
    reviews: Number(r["reviewsCount"] ?? 0),
    tags: Array.isArray(r["tags"]) ? (r["tags"] as string[]) : [],
    stock: Number(r["stock"] ?? 0),
    minStock: Number(r["minStock"] ?? 10),
    sku: String(r["sku"] ?? r["slug"] ?? ""),
    visible: r["visibleWeb"] !== false,
    applicationVisible: r["visibleApp"] !== false,
    archived: Boolean(r["archivedAt"]),
    ...(sizes?.length ? { sizes } : {}),
    ...(weightOptions.length ? { weights: weightOptions.map((w) => w.label), weightOptions } : {}),
    ...(addons?.length ? { addons } : {}),
    ...(r["seo"] ? { seo: r["seo"] as NonNullable<Product["seo"]> } : {}),
  };
  return { rec: prod, version: Number(r["version"] ?? 1) };
}

/** Sizes, weights and add-ons as the API expects them, keeping the values it already has. */
export function productOptionsPayload(p: Product, stored?: Product) {
  return {
    sizesPayload: p.sizes?.map((s, idx) => ({
      code: s.code ?? stored?.sizes?.find((x) => x.id === s.id)?.code ?? (s.id && s.id.length <= 20 ? s.id : `sz-${idx + 1}`),
      name: s.name.slice(0, 60),
      note: s.note ? s.note.slice(0, 120) : null,
      priceMinor: toMinor(s.price),
    })),
    weightsPayload: p.weights
      ? resolveWeights(p.weights, [...(p.weightOptions ?? []), ...(stored?.weightOptions ?? [])]).map((w) => ({
          ...w,
          label: w.label.slice(0, 30),
        }))
      : undefined,
    addonsPayload: p.addons?.map((a, idx) => {
      const known = stored?.addons?.find((x) => x.id === a.id);
      return {
        code: a.code ?? known?.code ?? (a.id && a.id.length <= 20 ? a.id : `ad-${idx + 1}`),
        name: a.name.slice(0, 60),
        priceMinor: toMinor(a.price),
        isActive: a.isActive ?? known?.isActive ?? true,
      };
    }),
  };
}

function mapAdminBranch(r: Record<string, unknown>): { rec: StoredRecord; version: number } {
  const b: Branch & { archived: boolean } = {
    id: String(r["id"]),
    city: (r["city"] ?? "cairo") as "cairo" | "giza",
    name: String(r["name"] ?? ""),
    address: String(r["address"] ?? ""),
    hours: String(r["hours"] ?? ""),
    phone: String(r["phone"] ?? ""),
    image: String(r["imageUrl"] ?? img.store1),
    lat: Number(r["lat"] ?? 30.0444),
    lng: Number(r["lng"] ?? 31.2357),
    archived: Boolean(r["archivedAt"]),
    ...(r["mapUrl"] ? { mapUrl: String(r["mapUrl"]) } : {}),
    ...(typeof r["opensAt"] === "string" ? { opensAt: r["opensAt"] } : {}),
    ...(typeof r["closesAt"] === "string" ? { closesAt: r["closesAt"] } : {}),
    ...(Array.isArray(r["closedWeekdays"]) ? { closedWeekdays: r["closedWeekdays"] as number[] } : {}),
    ...(r["slotCapacity"] !== undefined ? { slotCapacity: r["slotCapacity"] === null ? null : Number(r["slotCapacity"]) } : {}),
    ...(typeof r["ordersCount"] === "number" ? { ordersCount: r["ordersCount"] } : {}),
  };
  return { rec: b, version: Number(r["version"] ?? 1) };
}

function mapAdminCoupon(r: Record<string, unknown>): { rec: StoredRecord; version: number; uuid: string } {
  const type = (r["type"] ?? "fixed") as "percent" | "fixed";
  const c: Coupon & { archived: boolean } = {
    code: String(r["code"] ?? ""),
    title: String(r["title"] ?? ""),
    description: String(r["description"] ?? ""),
    type,
    value: type === "fixed" ? fromMinor(Number(r["value"] ?? 0)) : Number(r["value"] ?? 0),
    minOrder: fromMinor(Number(r["minOrderMinor"] ?? 0)),
    expires: String(r["expiresOn"] ?? "2027-01-01").slice(0, 10),
    image: String(r["imageUrl"] ?? img.giftBox),
    archived: Boolean(r["archivedAt"]),
  };
  return { rec: c, version: Number(r["version"] ?? 1), uuid: String(r["id"] ?? "") };
}

function mapAdminCustomer(r: Record<string, unknown>): { rec: StoredRecord; version: number } {
  const c: ShopCustomer & { archived: boolean } = {
    id: String(r["id"]),
    name: String(r["name"] ?? ""),
    phone: String(r["phone"] ?? ""),
    city: String(r["email"] ?? "القاهرة"),
    orders: Number(r["ordersCount"] ?? 0),
    spent: fromMinor(Number(r["spentMinor"] ?? 0)),
    archived: false,
  };
  return { rec: c, version: Number(r["version"] ?? 1) };
}

function mapAdminOrder(r: Record<string, unknown>, branchNames: Map<string, string>): { rec: StoredRecord; version: number; uuid: string } {
  const branchId = String(r["branchId"] ?? "");
  const o: Order & { archived: boolean } = {
    id: String(r["orderNumber"] ?? r["id"]),
    customer: String(r["customerName"] ?? ""),
    phone: String(r["phone"] ?? ""),
    governorate: "القاهرة",
    area: "",
    address: "",
    branch: branchNames.get(branchId) ?? branchId,
    payment: (r["paymentMethod"] ?? "cod") as Order["payment"],
    items: [],
    subtotal: fromMinor(Number(r["totalMinor"] ?? 0)),
    delivery: 0,
    discount: 0,
    total: fromMinor(Number(r["totalMinor"] ?? 0)),
    status: (r["status"] ?? "new") as OrderStatus,
    source: (r["source"] ?? "website") as Order["source"],
    createdAt: String(r["createdAt"] ?? new Date().toISOString()),
    history: [],
    archived: Boolean(r["archivedAt"]),
  };
  return { rec: o, version: Number(r["version"] ?? 1), uuid: String(r["id"]) };
}

export function useCloudShop() {
  const [records, setRecords] = useState<Records>(seed);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const versionsRef = useRef<Map<string, number>>(new Map());
  const uuidsRef = useRef<Map<string, string>>(new Map());

  const loadFromBackend = useCallback(async () => {
    if (!getAccessToken("staff")) return false;
    setLoading(true);
    try {
      const [prods, brs, coups, custs, ords, logs] = await Promise.all([
        adminApi.listProducts({ limit: 100, archived: "include" }),
        adminApi.listBranches({ archived: "include" }),
        adminApi.listCoupons({ archived: "include" }),
        adminApi.listCustomers({ limit: 100 }),
        adminApi.listOrders({ limit: 100, archived: "include" }),
        adminApi.listAuditLogs({ limit: 50 }).catch(() => ({ data: [] })),
      ]);

      const nextVersions = new Map<string, number>();
      const nextUuids = new Map<string, string>();
      const branchNames = new Map<string, string>();

      const mappedBranches = (brs.data as Record<string, unknown>[]).map((r) => {
        const m = mapAdminBranch(r);
        branchNames.set(String(r["id"]), String(r["name"] ?? ""));
        nextVersions.set(`branches:${recordId(m.rec)}`, m.version);
        return m.rec;
      });
      const mappedProducts = (prods.data as Record<string, unknown>[]).map((r) => {
        const m = mapAdminProduct(r);
        nextVersions.set(`products:${recordId(m.rec)}`, m.version);
        return m.rec;
      });
      const mappedCoupons = (coups.data as Record<string, unknown>[]).map((r) => {
        const m = mapAdminCoupon(r);
        nextVersions.set(`coupons:${recordId(m.rec)}`, m.version);
        if (m.uuid) nextUuids.set(`coupons:${recordId(m.rec)}`, m.uuid);
        return m.rec;
      });
      const mappedCustomers = (custs.data as Record<string, unknown>[]).map((r) => {
        const m = mapAdminCustomer(r);
        nextVersions.set(`customers:${recordId(m.rec)}`, m.version);
        return m.rec;
      });
      const mappedOrders = (ords.data as Record<string, unknown>[]).map((r) => {
        const m = mapAdminOrder(r, branchNames);
        nextVersions.set(`orders:${recordId(m.rec)}`, m.version);
        nextUuids.set(`orders:${recordId(m.rec)}`, m.uuid);
        return m.rec;
      });

      versionsRef.current = nextVersions;
      uuidsRef.current = nextUuids;
      setRecords({
        products: mappedProducts,
        branches: mappedBranches,
        coupons: mappedCoupons,
        customers: mappedCustomers,
        orders: mappedOrders,
      });
      setAudit(
        (logs.data as Record<string, unknown>[]).map((l) => ({
          id: String(l["id"] ?? ""),
          created_at: String(l["createdAt"] ?? new Date().toISOString()),
          entity: String(l["entity"] ?? ""),
          record_id: String(l["entityId"] ?? ""),
          action: String(l["action"] ?? ""),
        })),
      );
      return true;
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(normalizeAssetUrls(raw)) as { records: Records; audit: AuditRow[] };
        setRecords({ ...seed(), ...saved.records });
        setAudit(saved.audit ?? []);
      }
    } catch {
      /* ignore */
    }
    setLoaded(true);
    void loadFromBackend();

    const onStaffReady = () => {
      void loadFromBackend();
    };
    window.addEventListener("abutaha-staff-ready", onStaffReady);
    const unsubWs = onWsInvalidate(
      ["orders", "products", "branches", "coupons", "customers", "inventory"],
      () => {
        if (getAccessToken("staff")) void loadFromBackend();
      },
    );
    return () => {
      window.removeEventListener("abutaha-staff-ready", onStaffReady);
      unsubWs();
    };
  }, [loadFromBackend]);

  useEffect(() => {
    if (loaded && !getAccessToken("staff")) {
      localStorage.setItem(KEY, JSON.stringify({ records, audit }));
    }
  }, [records, audit, loaded]);

  const saveRecord = async (change: { kind: RecordKind; record: ShopRecord; create?: boolean; archived?: boolean }) => {
    try {
      const valid = validateRecord(change.kind, change.record);
      const id = recordId(valid);

      if (getAccessToken("staff")) {
        setSaving(true);
        try {
          const ver = versionsRef.current.get(`${change.kind}:${id}`) ?? 1;
          const realUuid = uuidsRef.current.get(`${change.kind}:${id}`) ?? id;
          const wasArchived = Boolean(records[change.kind].find((r) => recordId(r) === id)?.archived);

          if (change.kind === "products") {
            const p = valid as Product;
            const stored = records.products.find((r) => recordId(r) === id) as Product | undefined;
            const { sizesPayload, weightsPayload, addonsPayload } = productOptionsPayload(p, stored);
            const seoKeys = [
              "metaTitle",
              "metaDescription",
              "keywords",
              "slug",
              "canonicalUrl",
              "ogImage",
              "aiSummary",
              "faqQuestion",
              "faqAnswer",
            ] as const;
            const seoPayload = p.seo
              ? Object.fromEntries(
                  seoKeys
                    .filter((k) => typeof p.seo?.[k] === "string")
                    .map((k) => [k, p.seo![k]!.trim()]),
                )
              : undefined;

            if (change.archived === true) {
              await adminApi.archiveProduct(p.id, ver);
            } else if (wasArchived && change.archived === false) {
              await adminApi.restoreProduct(p.id);
            } else if (change.create) {
              await adminApi.createProduct({
                slug: p.slug ?? p.sku.toLowerCase(),
                name: p.name,
                categoryId: p.category,
                group: p.group,
                unit: p.unit,
                priceMinor: toMinor(p.price),
                imageUrl: p.image,
                images: p.gallery,
                description: p.description,
                rating: p.rating,
                reviewsCount: p.reviews,
                tags: p.tags,
                sku: p.sku,
                stock: p.stock,
                minStock: p.minStock,
                visibleWeb: p.visible ?? true,
                visibleApp: p.applicationVisible ?? true,
                ...(sizesPayload ? { sizes: sizesPayload } : {}),
                ...(weightsPayload ? { weights: weightsPayload } : {}),
                ...(addonsPayload ? { addons: addonsPayload } : {}),
                ...(seoPayload && Object.keys(seoPayload).length ? { seo: seoPayload } : {}),
              });
            } else {
              await adminApi.updateProduct(
                p.id,
                {
                  name: p.name,
                  categoryId: p.category,
                  group: p.group,
                  unit: p.unit,
                  priceMinor: toMinor(p.price),
                  imageUrl: p.image,
                  images: p.gallery,
                  description: p.description,
                  rating: p.rating,
                  reviewsCount: p.reviews,
                  tags: p.tags,
                  sku: p.sku,
                  minStock: p.minStock,
                  visibleWeb: p.visible ?? true,
                  visibleApp: p.applicationVisible ?? true,
                  ...(sizesPayload ? { sizes: sizesPayload } : {}),
                  ...(weightsPayload ? { weights: weightsPayload } : {}),
                  ...(addonsPayload ? { addons: addonsPayload } : {}),
                  ...(seoPayload && Object.keys(seoPayload).length ? { seo: seoPayload } : {}),
                },
                ver,
              );
            }
            await loadFromBackend();
            return;
          }

          if (change.kind === "branches") {
            const b = valid as Branch;
            if (change.archived === true) {
              await adminApi.archiveBranch(b.id, ver);
            } else if (wasArchived && change.archived === false) {
              await adminApi.restoreBranch(b.id);
            } else if (change.create) {
              const slug = b.id.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30) || `branch-${Date.now()}`;
              await adminApi.createBranch({
                slug,
                name: b.name,
                city: b.city,
                address: b.address,
                hours: b.hours,
                phone: b.phone,
                lat: b.lat,
                lng: b.lng,
                imageUrl: b.image,
                ...(b.mapUrl ? { mapUrl: b.mapUrl } : {}),
                ...(b.opensAt ? { opensAt: b.opensAt } : {}),
                ...(b.closesAt ? { closesAt: b.closesAt } : {}),
                ...(b.closedWeekdays ? { closedWeekdays: b.closedWeekdays } : {}),
                ...(b.slotCapacity !== undefined ? { slotCapacity: b.slotCapacity } : {}),
              });
            } else {
              await adminApi.updateBranch(
                b.id,
                {
                  name: b.name,
                  city: b.city,
                  address: b.address,
                  hours: b.hours,
                  phone: b.phone,
                  lat: b.lat,
                  lng: b.lng,
                  imageUrl: b.image,
                  ...(b.mapUrl ? { mapUrl: b.mapUrl } : {}),
                  ...(b.opensAt ? { opensAt: b.opensAt } : {}),
                  ...(b.closesAt ? { closesAt: b.closesAt } : {}),
                  ...(b.closedWeekdays ? { closedWeekdays: b.closedWeekdays } : {}),
                  ...(b.slotCapacity !== undefined ? { slotCapacity: b.slotCapacity } : {}),
                },
                ver,
              );
            }
            await loadFromBackend();
            return;
          }

          if (change.kind === "coupons") {
            const c = valid as Coupon;
            if (change.archived === true) {
              await adminApi.archiveCoupon(realUuid, ver);
            } else if (wasArchived && change.archived === false) {
              await adminApi.restoreCoupon(realUuid);
            } else if (change.create) {
              await adminApi.createCoupon({
                code: c.code,
                title: c.title,
                description: c.description,
                type: c.type,
                value: c.type === "fixed" ? toMinor(c.value) : c.value,
                minOrderMinor: toMinor(c.minOrder),
                expiresOn: c.expires,
                imageUrl: c.image,
              });
            } else {
              await adminApi.updateCoupon(
                realUuid,
                {
                  title: c.title,
                  description: c.description,
                  type: c.type,
                  value: c.type === "fixed" ? toMinor(c.value) : c.value,
                  minOrderMinor: toMinor(c.minOrder),
                  expiresOn: c.expires,
                  imageUrl: c.image,
                },
                ver,
              );
            }
            await loadFromBackend();
            return;
          }

          if (change.kind === "customers") {
            const cu = valid as ShopCustomer;
            await adminApi.updateCustomer(cu.id, { name: cu.name }, ver);
            await loadFromBackend();
            return;
          }

          if (change.kind === "orders") {
            const o = valid as Order;
            if (change.archived === true) {
              await adminApi.archiveOrder(realUuid, ver);
            } else if (wasArchived && change.archived === false) {
              await adminApi.restoreOrder(realUuid);
            } else if (change.create) {
              const zonesRes = await adminApi.listDeliveryZones().catch(() => ({ data: [] }));
              const zones = zonesRes.data as Record<string, unknown>[];
              const matchedZone =
                zones.find((z) => String(z["district"] ?? "") === o.area || String(z["city"] ?? "") === o.governorate) ??
                zones[0];
              const matchedBranch =
                (records.branches as Branch[]).find((br) => br.name === o.branch || br.id === o.branch) ??
                (records.branches[0] as Branch | undefined);
              if (matchedZone && matchedBranch) {
                await adminApi.createOrder(
                  {
                    customer: {
                      name: o.customer,
                      phone: o.phone,
                      ...(o.email ? { email: o.email } : {}),
                    },
                    delivery: {
                      zoneId: String(matchedZone["id"]),
                      address: o.address || o.area || "غير محدد",
                      branchId: matchedBranch.id,
                      slot: "asap",
                    },
                    paymentMethod: o.payment,
                    items: o.items.map((it) => ({
                      productId: it.productId,
                      qty: it.qty,
                      addonIds: [],
                    })),
                  },
                  crypto.randomUUID(),
                );
              }
            } else {
              await adminApi.transitionOrderStatus(realUuid, o.status, undefined, ver);
            }
            await loadFromBackend();
            return;
          }
        } finally {
          setSaving(false);
        }
      }

      const list = records[change.kind];
      if (change.create && list.some((r) => recordId(r) === id)) throw new Error("الكود أو المعرّف موجود بالفعل");
      const row = { ...valid, archived: change.archived ?? false } as StoredRecord;
      setRecords((all) => ({ ...all, [change.kind]: change.create ? [...all[change.kind], row] : all[change.kind].map((r) => (recordId(r) === id ? row : r)) }));
      const action = change.create ? "create" : change.archived ? "archive" : change.archived === false && list.find((r) => recordId(r) === id)?.archived ? "restore" : "update";
      setAudit((a) => [{ id: `${Date.now()}`, created_at: new Date().toISOString(), entity: change.kind, record_id: id, action }, ...a].slice(0, 200));
    } catch (e) {
      if (e instanceof ApiProblemError && e.status === 409) {
        void loadFromBackend();
      }
      let msg = "تحقق من البيانات المدخلة";
      if (e instanceof ApiProblemError) {
        const firstErr = e.errors?.[0];
        msg = firstErr ? `${e.messageAr}: ${firstErr.path} (${firstErr.messageAr})` : e.messageAr;
      } else if (e && typeof e === "object" && "issues" in e && Array.isArray((e as { issues?: { message?: string }[] }).issues)) {
        msg = (e as { issues: { message?: string }[] }).issues[0]?.message || msg;
      } else if (e instanceof Error) {
        msg = e.message;
      }
      toast.error(msg);
      throw new Error(msg);
    }
  };

  return {
    user: null,
    isAdmin: true,
    ready: true,
    records,
    loading,
    error: null as Error | null,
    audit,
    saveRecord,
    saving,
    retry: async () => { await loadFromBackend(); },
  };
}
