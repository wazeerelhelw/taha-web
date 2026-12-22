import { useState, type ChangeEvent, type FormEvent } from "react";
import { Archive, Eye, Pencil, Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { inputCls } from "./ui";
import { categories, DELIVERY_FEE, paymentLabels, statusLabels, type Addon, type Order, type Product, type ProductSeo, type Size } from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";
import { orderTotals, recordId, recordName, validateRecord, type RecordKind, type ShopRecord } from "@/lib/shop-records";
import { MAX_WEIGHT_MULTIPLIER, parseWeightMultiplier, type WeightOption } from "@/lib/weights";
import { useCatalogTaxonomies } from "@/lib/catalog-taxonomies";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken } from "@/lib/api/client";

type Field = { key: string; label: string; type?: "number" | "date" | "url" | "textarea"; options?: { value: string; label: string }[]; optional?: boolean };
type ProductTab = "basic" | "media" | "variants" | "extras" | "seo";
const options = (values: Record<string, string>) => Object.entries(values).map(([value, label]) => ({ value, label }));
const tagLabels: Record<string, string> = { best: "الأكثر مبيعاً", new: "جديد", offer: "عروض خاصة" };
const builtInTags = ["best", "new", "offer"];
const tagLabel = (t: string) => tagLabels[t] ?? t;
const groupLabels: Record<Product["group"], string> = { eastern: "حلويات شرقية", western: "حلويات غربية" };
const fields: Record<RecordKind, Field[]> = {
  products: [
    { key: "name", label: "اسم المنتج" },
    { key: "category", label: "القسم", options: categories.map((c) => ({ value: c.id, label: c.name })) },
    { key: "group", label: "المجموعة", options: options(groupLabels) },
    { key: "unit", label: "الوحدة" },
    { key: "price", label: "السعر", type: "number" },
    { key: "stock", label: "الكمية", type: "number" },
    { key: "minStock", label: "الحد الأدنى", type: "number" },
    { key: "sku", label: "كود المخزون" },
    { key: "rating", label: "التقييم (0 - 5)", type: "number" },
    { key: "reviews", label: "عدد التقييمات", type: "number" },
    { key: "description", label: "الوصف", type: "textarea" },
    { key: "image", label: "رابط الصورة الرئيسية" },
  ],
  branches: [{ key: "name", label: "اسم الفرع" }, { key: "city", label: "المدينة", options: options({ cairo: "القاهرة", giza: "الجيزة" }) }, { key: "address", label: "العنوان" }, { key: "hours", label: "المواعيد" }, { key: "phone", label: "الهاتف" }, { key: "opensAt", label: "وقت الفتح (HH:MM)", optional: true }, { key: "closesAt", label: "وقت الإغلاق (HH:MM)", optional: true }, { key: "slotCapacity", label: "سعة الفترة (طلبات/فترة)", type: "number", optional: true }, { key: "lat", label: "خط العرض", type: "number" }, { key: "lng", label: "خط الطول", type: "number" }, { key: "mapUrl", label: "رابط الخريطة", type: "url", optional: true }, { key: "image", label: "رابط الصورة" }],
  coupons: [{ key: "code", label: "كود الكوبون" }, { key: "title", label: "العرض" }, { key: "description", label: "الوصف", type: "textarea" }, { key: "type", label: "نوع الخصم", options: options({ fixed: "مبلغ ثابت", percent: "نسبة مئوية" }) }, { key: "value", label: "قيمة الخصم", type: "number" }, { key: "minOrder", label: "الحد الأدنى للطلب", type: "number" }, { key: "expires", label: "ينتهي في", type: "date" }, { key: "image", label: "رابط الصورة" }],
  customers: [{ key: "name", label: "اسم العميل" }, { key: "phone", label: "الهاتف" }, { key: "city", label: "المدينة" }, { key: "orders", label: "عدد الطلبات", type: "number" }, { key: "spent", label: "إجمالي الإنفاق", type: "number" }],
  orders: [{ key: "customer", label: "اسم العميل" }, { key: "phone", label: "الهاتف" }, { key: "governorate", label: "المحافظة" }, { key: "area", label: "المنطقة" }, { key: "address", label: "العنوان" }, { key: "branch", label: "الفرع" }, { key: "payment", label: "طريقة الدفع", options: options(paymentLabels) }, { key: "status", label: "الحالة", options: options(statusLabels) }, { key: "delivery", label: "رسوم التوصيل", type: "number" }, { key: "discount", label: "الخصم", type: "number" }],
};
const titles: Record<RecordKind, string> = { products: "منتج", branches: "فرع", coupons: "كوبون", customers: "عميل", orders: "طلب" };
function defaults(kind: RecordKind): ShopRecord {
  const id = crypto.randomUUID();
  const common = { id, name: "", image: img.mixed };
  const records = {
    products: { ...common, category: "eastern", group: "eastern", price: 1, stock: 0, minStock: 10, sku: `SW-${id.slice(0, 8)}`, unit: "1 كجم", description: "", gallery: [img.mixed], rating: 5, reviews: 0, tags: ["new"], visible: true, applicationVisible: true },
    branches: { ...common, image: img.store1, city: "cairo", address: "", hours: "", phone: "", lat: 30.0444, lng: 31.2357 },
    coupons: { code: "", title: "", description: "", type: "fixed", value: 1, minOrder: 0, expires: "", image: img.giftBox },
    customers: { id, name: "", phone: "", city: "", orders: 0, spent: 0 },
    orders: { id: `M-${id.slice(0, 8)}`, customer: "", phone: "", governorate: "", area: "", address: "", branch: "", payment: "cod", items: [], subtotal: 0, delivery: DELIVERY_FEE, discount: 0, total: DELIVERY_FEE, status: "new", source: "phone", createdAt: new Date().toISOString(), history: [] },
  };
  return records[kind] as ShopRecord;
}
function valueOf(record: ShopRecord, key: string): string { const value = Object.entries(record).find(([k]) => k === key)?.[1]; return value == null ? "" : String(value); }

function renderField(f: Field, record: ShopRecord, create: boolean, opts?: { value: string; label: string }[]) {
  return (
    <label key={f.key} className={`grid gap-1 text-sm font-bold ${f.type === "textarea" || f.key === "image" ? "sm:col-span-2" : ""}`}>
      <span>{f.label}{f.optional ? " (اختياري)" : ""}</span>
      {opts ? (
        <select name={f.key} aria-label={f.label} defaultValue={valueOf(record, f.key)} required className={`${inputCls} w-full rounded-xl`}>
          <option value="">اختر</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.type === "textarea" ? (
        <textarea name={f.key} aria-label={f.label} defaultValue={valueOf(record, f.key)} required maxLength={200} className="min-h-24 rounded-xl border border-border bg-card p-3" />
      ) : (
        <input
          name={f.key}
          aria-label={f.label}
          type={f.type ?? "text"}
          step={f.key === "rating" ? "0.1" : f.type === "number" ? "any" : undefined}
          min={f.type === "number" && !["lat", "lng"].includes(f.key) ? 0 : undefined}
          max={f.key === "rating" ? 5 : undefined}
          maxLength={f.type ? undefined : 200}
          defaultValue={valueOf(record, f.key)}
          required={!f.optional}
          disabled={!create && f.key === "code"}
          className={`${inputCls} w-full rounded-xl`}
        />
      )}
    </label>
  );
}

function RecordEditor({ kind, record, create, close }: { kind: RecordKind; record: ShopRecord; create: boolean; close: () => void }) {
  const { cloud, products, branches } = useStore();
  const isProduct = kind === "products";
  const prod = isProduct ? (record as Product) : null;
  const [activeTab, setActiveTab] = useState<ProductTab>("basic");
  const [items, setItems] = useState<Order["items"]>("items" in record ? record.items : []);
  const [mainImgPreview, setMainImgPreview] = useState(prod?.image ?? "");
  const [tags, setTags] = useState<string[]>(prod?.tags ?? []);
  const [newTag, setNewTag] = useState("");
  const [sizes, setSizes] = useState<Size[]>(prod?.sizes ?? []);
  const [weights, setWeights] = useState<WeightOption[]>(() =>
    (prod?.weights ?? []).map((label) => {
      const known = prod?.weightOptions?.find((w) => w.label === label);
      const multiplier = known?.multiplier ?? parseWeightMultiplier(label);
      return { id: known?.id ?? "", label, ...(multiplier === null ? {} : { multiplier }) };
    }),
  );
  const [newWeight, setNewWeight] = useState("");
  const [addons, setAddons] = useState<Addon[]>(prod?.addons ?? []);
  const [extraGallery, setExtraGallery] = useState<string[]>(prod?.gallery ? prod.gallery.slice(1) : []);
  const [seo, setSeo] = useState<ProductSeo>(prod?.seo ?? {});
  const { categoryOptions, groupOptions, addCategory, addGroup } = useCatalogTaxonomies();
  const [selectedCategory, setSelectedCategory] = useState<string>(prod?.category ?? categories[0]?.id ?? "");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatId, setNewCatId] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>(prod?.group ?? "eastern");
  const [addingGroup, setAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupId, setNewGroupId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleAddCategory = () => {
    const created = addCategory(newCatName, newCatId);
    if (!created) {
      toast.error("أدخل اسم القسم الجديد");
      return;
    }
    setSelectedCategory(created.value);
    setNewCatName("");
    setNewCatId("");
    setAddingCategory(false);
    toast.success(`تمت إضافة قسم «${created.label}»`);
  };

  const handleAddGroup = () => {
    const created = addGroup(newGroupName, newGroupId);
    if (!created) {
      toast.error("أدخل اسم المجموعة الجديدة");
      return;
    }
    setSelectedGroup(created.value);
    setNewGroupName("");
    setNewGroupId("");
    setAddingGroup(false);
    toast.success(`تمت إضافة مجموعة «${created.label}»`);
  };

  const toggleTag = (tag: string) =>
    setTags((list) => (list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]));

  const addCustomTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    const match = Object.entries(tagLabels).find(([, label]) => label === trimmed)?.[0];
    const value = match ?? trimmed;
    if (!tags.includes(value)) setTags((list) => [...list, value]);
    setNewTag("");
  };

  const knownCustomTags = Array.from(
    new Set([
      ...products.flatMap((p) => p.tags),
      ...tags,
    ]),
  ).filter((t) => !builtInTags.includes(t));

  const addWeight = () => {
    const trimmed = newWeight.trim();
    if (!trimmed) return;
    const multiplier = parseWeightMultiplier(trimmed);
    if (multiplier === null) {
      toast.error("اكتب الوزن بالأرقام والوحدة، مثل: 1.5 كجم أو 500 جم");
      return;
    }
    if (!weights.some((w) => w.label === trimmed)) setWeights((list) => [...list, { id: "", label: trimmed, multiplier }]);
    setNewWeight("");
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const patch: Record<string, unknown> = Object.fromEntries(fields[kind].map((f) => [f.key, f.type === "number" ? Number(form.get(f.key)) : String(form.get(f.key) ?? "").trim()]));
    if (!create && kind === "coupons") patch["code"] = recordId(record);
    if (kind === "coupons") patch["code"] = String(patch["code"]).toUpperCase();
    if (kind === "branches") {
      if (!patch["mapUrl"]) delete patch["mapUrl"];
      if (!patch["opensAt"]) delete patch["opensAt"];
      if (!patch["closesAt"]) delete patch["closesAt"];
      const rawCap = String(form.get("slotCapacity") ?? "").trim();
      if (!rawCap) {
        delete patch["slotCapacity"];
      } else {
        patch["slotCapacity"] = Number(rawCap);
      }
    }
    if (kind === "products") {
      const mainImage = String(patch["image"] ?? "").trim();
      const cleanedGallery = [mainImage, ...extraGallery.map((u) => u.trim()).filter(Boolean)];
      const cleanedSizes = sizes
        .filter((s) => s.name.trim() || s.price > 0)
        .map((s) => ({ ...s, id: s.id.trim() || crypto.randomUUID().slice(0, 6), name: s.name.trim(), note: s.note.trim(), price: Number(s.price) }));
      const cleanedWeights = weights.filter((w) => w.label);
      const badWeight = cleanedWeights.find((w) => !w.multiplier || w.multiplier <= 0 || w.multiplier > MAX_WEIGHT_MULTIPLIER);
      if (badWeight) {
        setError(`أدخل معامل سعر صحيح للوزن «${badWeight.label}»`);
        setActiveTab("variants");
        return;
      }
      const cleanedAddons = addons
        .filter((a) => a.name.trim())
        .map((a) => ({ ...a, id: a.id.trim() || crypto.randomUUID().slice(0, 6), name: a.name.trim(), price: Number(a.price) }));

      patch["gallery"] = cleanedGallery.length ? cleanedGallery : [mainImage];
      patch["tags"] = tags;
      patch["sizes"] = cleanedSizes.length ? cleanedSizes : undefined;
      patch["weights"] = cleanedWeights.length ? cleanedWeights.map((w) => w.label) : undefined;
      patch["weightOptions"] = cleanedWeights.length ? cleanedWeights : undefined;
      patch["addons"] = cleanedAddons.length ? cleanedAddons : undefined;
      const cleanedSeo: ProductSeo = {};
      for (const [k, v] of Object.entries(seo)) {
        const trimmed = typeof v === "string" ? v.trim() : "";
        if (trimmed) cleanedSeo[k as keyof ProductSeo] = trimmed;
      }
      patch["seo"] = Object.keys(cleanedSeo).length ? cleanedSeo : undefined;
    }
    if (kind === "orders" && "history" in record) {
      Object.assign(patch, { items, ...orderTotals(items, Number(patch["delivery"]), Number(patch["discount"])), history: [...record.history, ...(create || patch["status"] !== record.status ? [{ status: patch["status"], at: new Date().toISOString(), by: "مدير النظام" }] : [])] });
    }
    try {
      const valid = validateRecord(kind, { ...record, ...patch });
      setBusy(true); setError("");
      await cloud.saveRecord({ kind, record: valid, create });
      toast.success(create ? "تمت الإضافة" : "تم حفظ التغييرات"); close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر الحفظ");
      if (isProduct) setActiveTab("basic");
    } finally { setBusy(false); }
  };

  if (isProduct) {
    const basicFields = fields.products.filter((f) => f.key !== "image");
    const tabItems: { id: ProductTab; label: string; count?: number }[] = [
      { id: "basic", label: "البيانات الأساسية" },
      { id: "media", label: "الصور والمعرض", count: 1 + extraGallery.filter((u) => u.trim()).length },
      { id: "variants", label: "الأحجام والأوزان", count: sizes.length + weights.length },
      { id: "extras", label: "الإضافات والوسوم", count: addons.length + tags.length },
      { id: "seo", label: "SEO / GEO / AEO" },
    ];
    return (
      <form onSubmit={submit} className="space-y-5">
        <div role="tablist" aria-label="أقسام المنتج" className="flex flex-wrap gap-2 rounded-2xl border border-border bg-secondary/40 p-1.5">
          {tabItems.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${activeTab === t.id ? "bg-gold-grad text-brown-deep shadow-sm" : "text-foreground/80 hover:bg-card"}`}
            >
              <span>{t.label}</span>
              {typeof t.count === "number" && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${activeTab === t.id ? "bg-brown-deep/15 text-brown-deep" : "bg-muted text-muted-foreground"}`}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab 1: Basic Info */}
        <div role="tabpanel" className={activeTab === "basic" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
          {basicFields.map((f) => {
            if (f.key === "category") {
              const showAdd = addingCategory || categoryOptions.length === 0;
              return (
                <div key="category" className="grid gap-1 text-sm font-bold">
                  <div className="flex items-center justify-between gap-2">
                    <span>القسم</span>
                    <button
                      type="button"
                      onClick={() => setAddingCategory((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {showAdd ? "إلغاء" : "قسم جديد"}
                    </button>
                  </div>
                  {categoryOptions.length > 0 && (
                    <select
                      name="category"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      required
                      className={`${inputCls} w-full rounded-xl`}
                    >
                      {categoryOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  )}
                  {showAdd && (
                    <div className="mt-1 space-y-2 rounded-xl border border-gold/40 bg-secondary/40 p-2.5">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="اسم القسم الجديد (مثال: تورتات)"
                        className={`${inputCls} h-9 w-full rounded-lg bg-card text-xs`}
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          dir="ltr"
                          value={newCatId}
                          onChange={(e) => setNewCatId(e.target.value)}
                          placeholder="المعرف (اختياري: cakes)"
                          className={`${inputCls} h-9 flex-1 rounded-lg bg-card text-xs text-right`}
                        />
                        <Button type="button" variant="gold" size="sm" className="h-9 rounded-lg px-3 text-xs" onClick={handleAddCategory}>
                          إضافة
                        </Button>
                      </div>
                      {categoryOptions.length === 0 && <input type="hidden" name="category" value={selectedCategory} />}
                    </div>
                  )}
                </div>
              );
            }
            if (f.key === "group") {
              const showAddGroup = addingGroup || groupOptions.length === 0;
              return (
                <div key="group" className="grid gap-1 text-sm font-bold">
                  <div className="flex items-center justify-between gap-2">
                    <span>المجموعة</span>
                    <button
                      type="button"
                      onClick={() => setAddingGroup((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {showAddGroup ? "إلغاء" : "مجموعة جديدة"}
                    </button>
                  </div>
                  {groupOptions.length > 0 && (
                    <select
                      name="group"
                      value={selectedGroup}
                      onChange={(e) => setSelectedGroup(e.target.value)}
                      required
                      className={`${inputCls} w-full rounded-xl`}
                    >
                      {groupOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  )}
                  {showAddGroup && (
                    <div className="mt-1 space-y-2 rounded-xl border border-gold/40 bg-secondary/40 p-2.5">
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="اسم المجموعة (مثال: مخبوزات)"
                        className={`${inputCls} h-9 w-full rounded-lg bg-card text-xs`}
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          dir="ltr"
                          value={newGroupId}
                          onChange={(e) => setNewGroupId(e.target.value)}
                          placeholder="المعرف (اختياري: bakery)"
                          className={`${inputCls} h-9 flex-1 rounded-lg bg-card text-xs text-right`}
                        />
                        <Button type="button" variant="gold" size="sm" className="h-9 rounded-lg px-3 text-xs" onClick={handleAddGroup}>
                          إضافة
                        </Button>
                      </div>
                      {groupOptions.length === 0 && <input type="hidden" name="group" value={selectedGroup} />}
                    </div>
                  )}
                </div>
              );
            }
            return renderField(f, record, create, f.options);
          })}
        </div>

        {/* Tab 2: Images & Gallery */}
        <div role="tabpanel" className={activeTab === "media" ? "space-y-4" : "hidden"}>
          <div className="rounded-xl border border-border bg-card p-4">
            <label className="grid gap-2 text-sm font-bold">
              <span>رابط الصورة الرئيسية</span>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                {mainImgPreview && /^(https?:\/\/|\/)/.test(mainImgPreview) ? (
                  <img src={mainImgPreview} alt="" className="h-24 w-32 shrink-0 rounded-xl border border-border object-cover" />
                ) : (
                  <div className="h-24 w-32 shrink-0 rounded-xl border border-dashed border-border bg-muted" />
                )}
                <input
                  name="image"
                  aria-label="رابط الصورة الرئيسية"
                  type="text"
                  maxLength={200}
                  value={mainImgPreview}
                  onChange={(e) => setMainImgPreview(e.target.value)}
                  required
                  className={`${inputCls} h-11 flex-1 rounded-xl`}
                />
                <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary px-3 text-xs font-bold text-foreground hover:bg-secondary/80">
                  <Upload className="h-3.5 w-3.5" />
                  <span>رفع صورة</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (!getAccessToken("staff")) {
                        toast.error("يجب تسجيل الدخول أولاً لرفع الصور");
                        return;
                      }
                      try {
                        const res = await adminApi.uploadMedia(file);
                        setMainImgPreview(res.url);
                        toast.success("تم رفع الصورة الرئيسية");
                      } catch (err) {
                        toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر رفع الصورة");
                      }
                    }}
                  />
                </label>
              </div>
            </label>
          </div>

          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm font-bold">صور إضافية للمعرض ({extraGallery.length})</legend>
              <div className="flex items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 text-xs font-bold text-foreground hover:bg-secondary/80">
                  <Upload className="h-3.5 w-3.5" />
                  <span>رفع صورة للمعرض</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (!getAccessToken("staff")) {
                        toast.error("يجب تسجيل الدخول أولاً لرفع الصور");
                        return;
                      }
                      try {
                        const res = await adminApi.uploadMedia(file);
                        setExtraGallery((list) => [...list, res.url]);
                        toast.success("تمت إضافة الصورة إلى المعرض");
                      } catch (err) {
                        toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر رفع الصورة");
                      }
                    }}
                  />
                </label>
                <Button type="button" variant="outline" size="sm" onClick={() => setExtraGallery((list) => [...list, ""])}>
                  <Plus className="h-4 w-4" /> إضافة صورة
                </Button>
              </div>
            </div>
            {extraGallery.length === 0 && <p className="text-xs text-muted-foreground">تُستخدم الصورة الرئيسية فقط. أضف صوراً أخرى لعرضها كمعرض صور في صفحة المنتج.</p>}
            {extraGallery.map((url, idx) => (
              <div key={idx} className="flex items-center gap-3">
                {url && /^(https?:\/\/|\/)/.test(url) ? (
                  <img src={url} alt="" className="h-12 w-16 shrink-0 rounded-lg border border-border object-cover" />
                ) : (
                  <div className="h-12 w-16 shrink-0 rounded-lg border border-dashed border-border bg-muted" />
                )}
                <input
                  type="text"
                  aria-label={`صورة إضافية ${idx + 1}`}
                  placeholder="/images/example.jpg"
                  value={url}
                  onChange={(e) => setExtraGallery((list) => list.map((item, n) => (n === idx ? e.target.value : item)))}
                  className={`${inputCls} h-10 flex-1 rounded-xl text-sm`}
                />
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10 shrink-0 text-destructive" aria-label={`حذف صورة ${idx + 1}`} onClick={() => setExtraGallery((list) => list.filter((_, n) => n !== idx))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </fieldset>
        </div>

        {/* Tab 3: Sizes & Weights */}
        <div role="tabpanel" className={activeTab === "variants" ? "space-y-4" : "hidden"}>
          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm font-bold">الأحجام ({sizes.length})</legend>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSizes((list) => [...list, { id: `sz-${crypto.randomUUID().slice(0, 6)}`, name: "", note: "", price: prod?.price || 1 }])}
              >
                <Plus className="h-4 w-4" /> إضافة حجم
              </Button>
            </div>
            {sizes.length === 0 && <p className="text-xs text-muted-foreground">اختياري. عند إضافة أحجام، يحل سعر الحجم محل ضرب الوزن في صفحة المنتج.</p>}
            {sizes.map((s, idx) => (
              <div key={s.id} className="grid grid-cols-1 gap-3 rounded-xl bg-secondary/60 p-3 sm:grid-cols-[1fr_1.2fr_130px_auto] sm:items-end">
                <label className="grid gap-1 text-xs font-bold">
                  <span>اسم الحجم</span>
                  <input
                    type="text"
                    placeholder="مثال: صغير"
                    value={s.name}
                    onChange={(e) => setSizes((list) => list.map((item, n) => (n === idx ? { ...item, name: e.target.value } : item)))}
                    className={`${inputCls} h-10 w-full rounded-lg bg-card text-sm`}
                  />
                </label>
                <label className="grid gap-1 text-xs font-bold">
                  <span>ملاحظة</span>
                  <input
                    type="text"
                    placeholder="مثال: (لـ 2-4 أشخاص)"
                    value={s.note}
                    onChange={(e) => setSizes((list) => list.map((item, n) => (n === idx ? { ...item, note: e.target.value } : item)))}
                    className={`${inputCls} h-10 w-full rounded-lg bg-card text-sm`}
                  />
                </label>
                <label className="grid gap-1 text-xs font-bold">
                  <span>السعر (ج.م)</span>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={s.price}
                    onChange={(e) => setSizes((list) => list.map((item, n) => (n === idx ? { ...item, price: Number(e.target.value) } : item)))}
                    className={`${inputCls} h-10 w-full rounded-lg bg-card text-sm`}
                  />
                </label>
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-destructive" aria-label={`حذف حجم ${idx + 1}`} onClick={() => setSizes((list) => list.filter((_, n) => n !== idx))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <legend className="px-1 text-sm font-bold">الأوزان المتاحة ({weights.length})</legend>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="إضافة وزن جديد"
                placeholder="مثال: 1 كجم أو 1.5 كجم أو 2 كجم"
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addWeight(); } }}
                className={`${inputCls} h-10 flex-1 rounded-xl text-sm`}
              />
              <Button type="button" variant="outline" size="sm" className="h-10" onClick={addWeight}>
                <Plus className="h-4 w-4" /> إضافة وزن
              </Button>
            </div>
            {weights.length > 0 ? (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-muted-foreground">سعر الوزن = سعر المنتج × المعامل. مثال: معامل 2 كجم هو 2.</p>
                {weights.map((w, idx) => {
                  const expected = parseWeightMultiplier(w.label);
                  return (
                    <div key={w.label} className="flex flex-wrap items-center gap-2 rounded-xl border border-gold/40 bg-secondary px-3 py-2 text-xs font-bold text-brown-deep">
                      <span className="min-w-20">{w.label}</span>
                      <label className="flex items-center gap-2">
                        المعامل
                        <input
                          type="number"
                          step="any"
                          aria-label={`معامل سعر ${w.label}`}
                          value={w.multiplier ?? ""}
                          onChange={(e) => {
                            const { value } = e.target;
                            setWeights((list) => list.map((x, n) => (n !== idx ? x : { id: x.id, label: x.label, ...(value === "" ? {} : { multiplier: Number(value) }) })));
                          }}
                          className={`${inputCls} h-9 w-24 rounded-lg bg-card text-sm`}
                        />
                      </label>
                      <button type="button" aria-label={`إزالة الوزن ${w.label}`} onClick={() => setWeights((list) => list.filter((_, n) => n !== idx))} className="ms-auto text-muted-foreground hover:text-destructive">
                        <X className="h-4 w-4" />
                      </button>
                      {expected !== null && w.multiplier !== expected && (
                        <p role="alert" className="w-full text-destructive">المعامل لا يطابق الوزن المكتوب. المتوقع: {expected}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">اختياري. أضف أوزاناً لتظهر كأزرار اختيار في صفحة المنتج وفلتر الوزن.</p>
            )}
          </fieldset>
        </div>

        {/* Tab 4: Add-ons & Tags */}
        <div role="tabpanel" className={activeTab === "extras" ? "space-y-4" : "hidden"}>
          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <legend className="px-1 text-sm font-bold">الوسوم (Tags)</legend>
            <div className="flex flex-wrap gap-2.5 pt-1">
              {builtInTags.map((key) => (
                <label key={key} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${tags.includes(key) ? "border-gold bg-secondary text-brown-deep" : "border-border bg-background"}`}>
                  <input type="checkbox" className="h-4 w-4 accent-gold" checked={tags.includes(key)} onChange={() => toggleTag(key)} />
                  {tagLabel(key)}
                </label>
              ))}
              {knownCustomTags.map((key) => (
                <div key={key} className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${tags.includes(key) ? "border-gold bg-secondary text-brown-deep" : "border-border bg-background"}`}>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input type="checkbox" className="h-4 w-4 accent-gold" checked={tags.includes(key)} onChange={() => toggleTag(key)} />
                    {key}
                  </label>
                  {tags.includes(key) && (
                    <button type="button" aria-label={`إزالة الوسم ${key}`} onClick={() => setTags((list) => list.filter((t) => t !== key))} className="text-muted-foreground hover:text-destructive">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
              <input
                type="text"
                aria-label="إضافة وسم جديد"
                placeholder="أضف وسماً جديداً (مثال: حصري، مناسب للدايت، موسمي)..."
                value={newTag}
                maxLength={40}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomTag(); } }}
                className={`${inputCls} h-10 flex-1 rounded-xl text-sm`}
              />
              <Button type="button" variant="outline" size="sm" className="h-10" onClick={addCustomTag}>
                <Plus className="h-4 w-4" /> إضافة وسم
              </Button>
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <legend className="text-sm font-bold">الإضافات الاختيارية ({addons.length})</legend>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAddons((list) => [...list, { id: `ad-${crypto.randomUUID().slice(0, 6)}`, name: "", price: 20 }])}
              >
                <Plus className="h-4 w-4" /> إضافة خيار
              </Button>
            </div>
            {addons.length === 0 && <p className="text-xs text-muted-foreground">اختياري. مثل: فستق حلبي إضافي (+60 ج.م)، قشطة بلدي (+50 ج.م).</p>}
            {addons.map((a, idx) => (
              <div key={a.id} className="grid grid-cols-1 gap-3 rounded-xl bg-secondary/60 p-3 sm:grid-cols-[1fr_150px_auto] sm:items-end">
                <label className="grid gap-1 text-xs font-bold">
                  <span>اسم الإضافة</span>
                  <input
                    type="text"
                    placeholder="مثال: فستق حلبي إضافي"
                    value={a.name}
                    onChange={(e) => setAddons((list) => list.map((item, n) => (n === idx ? { ...item, name: e.target.value } : item)))}
                    className={`${inputCls} h-10 w-full rounded-lg bg-card text-sm`}
                  />
                </label>
                <label className="grid gap-1 text-xs font-bold">
                  <span>السعر الإضافي (ج.م)</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={a.price}
                    onChange={(e) => setAddons((list) => list.map((item, n) => (n === idx ? { ...item, price: Number(e.target.value) } : item)))}
                    className={`${inputCls} h-10 w-full rounded-lg bg-card text-sm`}
                  />
                </label>
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-destructive" aria-label={`حذف إضافة ${idx + 1}`} onClick={() => setAddons((list) => list.filter((_, n) => n !== idx))}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </fieldset>
        </div>

        {/* Tab 5: Product SEO / GEO / AEO */}
        <div role="tabpanel" className={activeTab === "seo" ? "space-y-4" : "hidden"}>
          <div className="rounded-xl border border-border bg-background p-4" dir="rtl">
            <div className="mb-1 text-[11px] font-bold text-muted-foreground">معاينة نتيجة البحث للمنتج (Google Preview)</div>
            <div className="text-xs text-success" dir="ltr">
              {seo.canonicalUrl || `https://www.abutaha.com/products/${seo.slug || prod?.id || "product"}`}
            </div>
            <div className="mt-0.5 text-base font-bold text-primary">
              {seo.metaTitle || (prod?.name ? `${prod.name} | أبو طه للحلويات` : "اسم المنتج | أبو طه للحلويات")}
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              {seo.metaDescription || prod?.description || "وصف المنتج الذي سيظهر في نتائج البحث..."}
            </p>
          </div>

          <fieldset className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-bold">SEO — تحسين محركات البحث</legend>
            <label className="grid gap-1 text-xs font-bold sm:col-span-2">
              <span className="flex justify-between"><span>عنوان SEO (Meta Title)</span><span className="font-normal text-muted-foreground">{(seo.metaTitle ?? "").length} / 60</span></span>
              <input
                value={seo.metaTitle ?? ""}
                maxLength={120}
                onChange={(e) => setSeo((s) => ({ ...s, metaTitle: e.target.value }))}
                placeholder="مثال: كنافة نابلسية أصلية | أبو طه للحلويات"
                className={`${inputCls} h-10 w-full rounded-xl text-sm`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold sm:col-span-2">
              <span className="flex justify-between"><span>وصف SEO (Meta Description)</span><span className="font-normal text-muted-foreground">{(seo.metaDescription ?? "").length} / 160</span></span>
              <textarea
                rows={2}
                value={seo.metaDescription ?? ""}
                maxLength={320}
                onChange={(e) => setSeo((s) => ({ ...s, metaDescription: e.target.value }))}
                placeholder="وصف جذاب ومختصر يظهر أسفل عنوان المنتج في Google..."
                className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold sm:col-span-2">
              <span>الكلمات المفتاحية (Keywords)</span>
              <input
                value={seo.keywords ?? ""}
                maxLength={300}
                onChange={(e) => setSeo((s) => ({ ...s, keywords: e.target.value }))}
                placeholder="كنافة نابلسية، حلويات شرقية، أبو طه..."
                className={`${inputCls} h-10 w-full rounded-xl text-sm`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              <span>الرابط المختصر (Slug)</span>
              <input
                dir="ltr"
                value={seo.slug ?? ""}
                maxLength={120}
                onChange={(e) => setSeo((s) => ({ ...s, slug: e.target.value }))}
                placeholder="kunafa-nabulsi"
                className={`${inputCls} h-10 w-full rounded-xl text-right text-sm`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              <span>الرابط الأساسي (Canonical URL)</span>
              <input
                dir="ltr"
                value={seo.canonicalUrl ?? ""}
                maxLength={300}
                onChange={(e) => setSeo((s) => ({ ...s, canonicalUrl: e.target.value }))}
                placeholder="https://www.abutaha.com/products/..."
                className={`${inputCls} h-10 w-full rounded-xl text-right text-sm`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold sm:col-span-2">
              <span>صورة المشاركة (OG Image URL)</span>
              <input
                dir="ltr"
                value={seo.ogImage ?? ""}
                maxLength={300}
                onChange={(e) => setSeo((s) => ({ ...s, ogImage: e.target.value }))}
                placeholder="/images/kunafa-large.jpg"
                className={`${inputCls} h-10 w-full rounded-xl text-right text-sm`}
              />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 rounded-xl border border-border bg-card p-4">
            <legend className="px-1 text-sm font-bold">GEO — ملخص الذكاء الاصطناعي للمنتج</legend>
            <label className="grid gap-1 text-xs font-bold">
              <span>ملخص دقيق لمحركات الذكاء الاصطناعي (AI Summary)</span>
              <textarea
                rows={2}
                value={seo.aiSummary ?? ""}
                maxLength={500}
                onChange={(e) => setSeo((s) => ({ ...s, aiSummary: e.target.value }))}
                placeholder="حقائق واضحة عن المنتج: المكونات، الوزن، السعر، مناسبة التقديم..."
                className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </fieldset>

          <fieldset className="grid gap-3 rounded-xl border border-border bg-card p-4">
            <legend className="px-1 text-sm font-bold">AEO — سؤال وجواب للمقتطفات والبحث الصوتي</legend>
            <label className="grid gap-1 text-xs font-bold">
              <span>السؤال</span>
              <input
                value={seo.faqQuestion ?? ""}
                maxLength={240}
                onChange={(e) => setSeo((s) => ({ ...s, faqQuestion: e.target.value }))}
                placeholder="مثال: كم شخصاً تكفي كنافة نابلسية وسط؟"
                className={`${inputCls} h-10 w-full rounded-xl text-sm`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              <span>الإجابة المباشرة</span>
              <textarea
                rows={2}
                value={seo.faqAnswer ?? ""}
                maxLength={500}
                onChange={(e) => setSeo((s) => ({ ...s, faqAnswer: e.target.value }))}
                placeholder="تكفي 4 إلى 6 أشخاص وتُقدَّم طازجة يومياً..."
                className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </fieldset>
        </div>

        {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <div className="flex gap-2">
            <Button type="submit" variant="gold" disabled={busy} className="h-11 px-8">{busy ? "جارٍ الحفظ..." : "حفظ المنتج"}</Button>
            <Button type="button" variant="outline" disabled={busy} className="h-11" onClick={close}>إلغاء</Button>
          </div>
          <div className="flex gap-1.5">
            {tabItems.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                aria-label={t.label}
                onClick={() => setActiveTab(t.id)}
                className={`h-2 rounded-full transition-all ${activeTab === t.id ? "w-6 bg-gold" : "w-2 bg-border hover:bg-muted-foreground"}`}
                title={`${idx + 1}. ${t.label}`}
              />
            ))}
          </div>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      {fields[kind].map((f) => {
        const opts = kind === "orders" && f.key === "branch" ? branches.map((b) => ({ value: b.name, label: b.name })) : f.options;
        return renderField(f, record, create, opts);
      })}
      {kind === "orders" && <fieldset className="space-y-3 rounded-xl border border-border p-3 sm:col-span-2"><legend className="px-2 font-bold">منتجات الطلب</legend>
        <select aria-label="إضافة منتج للطلب" className={`${inputCls} w-full rounded-xl`} value="" onChange={(e) => { const p = products.find((p) => p.id === e.target.value); if (p) setItems((list) => [...list, { productId: p.id, name: p.name, image: p.image, variant: p.unit, unitPrice: p.price, qty: 1 }]); }}><option value="">إضافة منتج للطلب</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        {items.map((i, index) => <div key={index} className="grid gap-2 rounded-xl bg-secondary p-3"><b>{i.name}</b><label>الكمية<input aria-label={`كمية البند ${index + 1}`} type="number" min={1} max={99} required value={i.qty} onChange={(e) => setItems((list) => list.map((item, n) => n === index ? { ...item, qty: Number(e.target.value) } : item))} className={`${inputCls} mx-2 w-20 rounded-xl`} /></label><Button type="button" variant="outline" onClick={() => setItems((list) => list.filter((_, n) => n !== index))}>إزالة البند {index + 1}</Button></div>)}
      </fieldset>}
      {error && <p role="alert" className="break-words text-sm text-destructive sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2"><Button type="submit" variant="gold" disabled={busy} className="h-11">{busy ? "جارٍ الحفظ..." : "حفظ"}</Button><Button type="button" variant="outline" disabled={busy} className="h-11" onClick={close}>إلغاء</Button></div>
    </form>
  );
}

function RecordDetails({ kind, record }: { kind: RecordKind; record: ShopRecord }) {
  const prod = kind === "products" ? (record as Product) : null;
  return <>
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
      <dt className="text-muted-foreground">المعرّف</dt>
      <dd className="break-words">{recordId(record)}</dd>
      {fields[kind].map((f) => (
        <div key={f.key} className="contents">
          <dt className="text-muted-foreground">{f.label}</dt>
          <dd className="break-words">{(f.options?.find((o) => o.value === valueOf(record, f.key))?.label ?? valueOf(record, f.key)) || "—"}</dd>
        </div>
      ))}
    </dl>
    {prod && <div className="mt-4 space-y-4 border-t border-border pt-4 text-sm">
      <div>
        <div className="mb-1.5 font-bold text-muted-foreground">الوسوم</div>
        {prod.tags.length ? <div className="flex flex-wrap gap-1.5">{prod.tags.map((t) => <span key={t} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-brown-deep">{tagLabel(t)}</span>)}</div> : <span className="text-muted-foreground">—</span>}
      </div>
      {prod.sizes?.length ? <div>
        <div className="mb-1.5 font-bold text-muted-foreground">الأحجام</div>
        <div className="grid gap-2 sm:grid-cols-3">{prod.sizes.map((s) => <div key={s.id} className="rounded-xl border border-border bg-secondary/50 p-2 text-center"><div className="font-bold">{s.name}</div>{s.note && <div className="text-xs text-muted-foreground">{s.note}</div>}<div className="font-bold text-price">{s.price} ج.م</div></div>)}</div>
      </div> : null}
      {prod.weights?.length ? <div>
        <div className="mb-1.5 font-bold text-muted-foreground">الأوزان</div>
        <div className="flex flex-wrap gap-1.5">{prod.weights.map((w) => <span key={w} className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-bold">{w}</span>)}</div>
      </div> : null}
      {prod.addons?.length ? <div>
        <div className="mb-1.5 font-bold text-muted-foreground">الإضافات</div>
        <div className="space-y-1">{prod.addons.map((a) => <div key={a.id} className="flex justify-between rounded-lg bg-secondary/50 px-3 py-1.5"><span>{a.name}</span><span className="font-bold text-price">+{a.price} ج.م</span></div>)}</div>
      </div> : null}
      {prod.gallery.length > 1 ? <div>
        <div className="mb-1.5 font-bold text-muted-foreground">معرض الصور ({prod.gallery.length})</div>
        <div className="grid grid-cols-4 gap-2">{prod.gallery.map((src, i) => <img key={i} src={src} alt="" className="aspect-[4/3] w-full rounded-lg border border-border object-cover" />)}</div>
      </div> : null}
      {prod.seo && Object.values(prod.seo).some(Boolean) ? <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-1.5">
        <div className="font-bold text-brown-deep">SEO / GEO / AEO</div>
        {prod.seo.metaTitle && <p><b>Meta Title:</b> {prod.seo.metaTitle}</p>}
        {prod.seo.metaDescription && <p><b>Meta Description:</b> {prod.seo.metaDescription}</p>}
        {prod.seo.keywords && <p><b>Keywords:</b> {prod.seo.keywords}</p>}
        {prod.seo.aiSummary && <p><b>AI Summary (GEO):</b> {prod.seo.aiSummary}</p>}
        {prod.seo.faqQuestion && <p><b>FAQ (AEO):</b> {prod.seo.faqQuestion} — {prod.seo.faqAnswer}</p>}
      </div> : null}
    </div>}
    {"items" in record && <div className="mt-4 space-y-2 border-t border-border pt-4">{record.items.map((i, n) => <p key={n}>{i.name} — {i.variant} × {i.qty} — {i.unitPrice * i.qty} ج.م</p>)}<p className="font-bold">الإجمالي: {record.total} ج.م</p></div>}
  </>;
}

export function CreateRecord({ kind }: { kind: RecordKind }) {
  const [record, setRecord] = useState<ShopRecord | null>(null);
  const dialogWidth = kind === "products" ? "sm:max-w-4xl" : "sm:max-w-2xl";
  return <><Button variant="gold" className="h-11" onClick={() => setRecord(defaults(kind))}><Plus /> إضافة {titles[kind]}</Button><Dialog open={!!record} onOpenChange={(open) => { if (!open) setRecord(null); }}><DialogContent dir="rtl" className={`max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl ${dialogWidth}`}><DialogTitle>إضافة {titles[kind]}</DialogTitle><DialogDescription>أدخل البيانات ثم احفظها في المتجر.</DialogDescription>{record && <RecordEditor kind={kind} record={record} create close={() => setRecord(null)} />}</DialogContent></Dialog></>;
}
export function RecordActions({ kind, record }: { kind: RecordKind; record: ShopRecord }) {
  const { cloud } = useStore();
  const [mode, setMode] = useState<"view" | "edit" | "archive" | null>(null);
  const [busy, setBusy] = useState(false);
  const name = recordName(record);
  const dialogWidth = kind === "products" && mode !== "archive" ? "sm:max-w-4xl" : "sm:max-w-2xl";
  return <><div className="flex items-center gap-1">
    <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`عرض ${name}`} onClick={() => setMode("view")}><Eye /></Button>
    <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`تعديل ${name}`} onClick={() => setMode("edit")}><Pencil /></Button>
    <Button variant="ghost" size="icon" className="h-11 w-11 text-destructive" aria-label={`حذف ${name}`} onClick={() => setMode("archive")}><Trash2 /></Button>
  </div><Dialog open={!!mode} onOpenChange={(open) => { if (!open && !busy) setMode(null); }}><DialogContent dir="rtl" className={`max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl ${dialogWidth}`}><DialogTitle>{mode === "view" ? "تفاصيل" : mode === "edit" ? "تعديل" : "تأكيد الحذف"} {name}</DialogTitle><DialogDescription>{mode === "archive" ? "سيُنقل السجل إلى الأرشيف مع الاحتفاظ بالطلبات السابقة. يمكنك استعادته لاحقاً." : "بيانات السجل"}</DialogDescription>
    {mode === "view" && <RecordDetails kind={kind} record={record} />}
    {mode === "edit" && <RecordEditor kind={kind} record={record} create={false} close={() => setMode(null)} />}
    {mode === "archive" && <div className="flex gap-2"><Button variant="destructive" disabled={busy} className="h-11" onClick={async () => { setBusy(true); try { await cloud.saveRecord({ kind, record, archived: true }); toast.success("تم نقل السجل إلى الأرشيف"); setMode(null); } catch { /* mutation reports failure */ } finally { setBusy(false); } }}>تأكيد الحذف</Button><Button variant="outline" disabled={busy} className="h-11" onClick={() => setMode(null)}>إلغاء</Button></div>}
  </DialogContent></Dialog></>;
}
export function RecordArchive({ kind }: { kind: RecordKind }) {
  const { cloud } = useStore();
  const [open, setOpen] = useState(false);
  const list = cloud.records?.[kind].filter((r) => r.archived) ?? [];
  return <><Button variant="outline" className="h-10 rounded-xl" onClick={() => setOpen(true)}><Archive /> الأرشيف ({list.length})</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl" className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl"><DialogTitle>الأرشيف</DialogTitle><DialogDescription>استعادة السجلات المحذوفة دون فقدان تاريخها.</DialogDescription>{list.length ? list.map((r) => <div key={recordId(r)} className="flex items-center justify-between gap-3 border-b border-border py-3"><span className="min-w-0 break-words">{recordName(r)}</span><Button variant="outline" className="h-11 shrink-0" disabled={cloud.saving} aria-label={`استعادة ${recordName(r)}`} onClick={async () => { try { await cloud.saveRecord({ kind, record: r, archived: false }); toast.success("تمت الاستعادة"); } catch { /* mutation reports failure */ } }}><RotateCcw /> استعادة</Button></div>) : <p className="text-muted-foreground">الأرشيف فارغ</p>}</DialogContent></Dialog></>;
}
