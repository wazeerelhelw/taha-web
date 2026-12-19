import { createFileRoute } from "@tanstack/react-router";
import { FolderPlus, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { inputCls, PageHead, StockBadge, tableCls } from "@/components/admin/ui";
import { fmt, isProductApplicationVisible, isProductVisible } from "@/lib/data";
import { useCatalogTaxonomies } from "@/lib/catalog-taxonomies";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/products")({
  head: () => ({ meta: [
    { title: "إدارة المنتجات | أبو طه" },
    { name: "description", content: "إدارة منتجات أبو طه وأسعارها وظهورها في المتجر." },
    { property: "og:title", content: "إدارة المنتجات | أبو طه" },
    { property: "og:description", content: "إدارة المنتجات وأسعارها وظهورها في المتجر." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminProducts,
});

function AdminProducts() {
  const { products, updateProduct, cloud } = useStore();
  const { categoryOptions, groupOptions, addCategory, removeCategory, addGroup, removeGroup } = useCatalogTaxonomies();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [group, setGroup] = useState("all");
  const [stock, setStock] = useState("all");
  const [visibility, setVisibility] = useState("all");
  const [taxOpen, setTaxOpen] = useState(false);
  const [taxTab, setTaxTab] = useState<"categories" | "groups">("categories");
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [grpName, setGrpName] = useState("");
  const [grpKey, setGrpKey] = useState("");

  const submitCategory = (e: FormEvent) => {
    e.preventDefault();
    const created = addCategory(catName, catSlug);
    if (!created) {
      toast.error("أدخل اسم القسم الجديد");
      return;
    }
    setCatName("");
    setCatSlug("");
    toast.success(`تمت إضافة قسم «${created.label}»`);
  };

  const submitGroup = (e: FormEvent) => {
    e.preventDefault();
    const created = addGroup(grpName, grpKey);
    if (!created) {
      toast.error("أدخل اسم المجموعة الجديدة");
      return;
    }
    setGrpName("");
    setGrpKey("");
    toast.success(`تمت إضافة مجموعة «${created.label}»`);
  };

  const hasFilters = Boolean(q || category !== "all" || group !== "all" || stock !== "all" || visibility !== "all");
  const reset = () => { setQ(""); setCategory("all"); setGroup("all"); setStock("all"); setVisibility("all"); };

  const list = products.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q.trim().toLowerCase()) && !p.sku.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (category !== "all" && p.category !== category) return false;
    if (group !== "all" && p.group !== group) return false;
    if (stock === "in" && p.stock <= p.minStock) return false;
    if (stock === "low" && !(p.stock > 0 && p.stock <= p.minStock)) return false;
    if (stock === "out" && p.stock > 0) return false;
    if (visibility === "visible" && !isProductVisible(p)) return false;
    if (visibility === "hidden" && isProductVisible(p)) return false;
    return true;
  });

  return (
    <>
      <PageHead title="إدارة المنتجات">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={() => setTaxOpen(true)}>
            <FolderPlus className="h-4 w-4 text-gold" />
            الأقسام والمجموعات
          </Button>
          <CreateRecord kind="products" />
        </div>
      </PageHead>
      <p className="mb-4 text-sm text-muted-foreground">الظهور في التطبيق مستقل عن المتجر. يُحفظ هذا الإعداد لتطبيق مستقبلي، ولن يؤثر على تطبيق منفصل حتى يتم ربطه.</p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <RecordArchive kind="products" />
        <ExcelActions kind="products" rows={list} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <input aria-label="بحث المنتجات" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو كود المخزون..." className={`${inputCls} w-full rounded-xl pl-10`} />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <select aria-label="القسم" value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل الأقسام</option>
          {categoryOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select aria-label="المجموعة" value={group} onChange={(e) => setGroup(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل المجموعات</option>
          {groupOptions.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </select>
        <select aria-label="حالة المخزون" value={stock} onChange={(e) => setStock(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل حالات المخزون</option>
          <option value="in">متوفر</option>
          <option value="low">مخزون منخفض</option>
          <option value="out">نفد المخزون</option>
        </select>
        <select aria-label="الظهور في المتجر" value={visibility} onChange={(e) => setVisibility(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل حالات الظهور</option>
          <option value="visible">ظاهر في المتجر</option>
          <option value="hidden">مخفي من المتجر</option>
        </select>
        {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={reset}><RotateCcw className="h-4 w-4" /> مسح</Button>}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className={tableCls}>
          <thead><tr><th>المنتج</th><th>القسم</th><th>السعر (ج.م)</th><th>الخيارات</th><th>الكمية</th><th>الحالة</th><th>الظهور في المتجر</th><th>الظهور في التطبيق</th><th>الإجراءات</th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}><td><div className="flex items-center gap-3"><img src={p.image} alt="" className="h-11 w-14 rounded-lg object-cover" /><div><b>{p.name}</b><div className="mt-0.5 text-xs text-muted-foreground">{p.unit} • ★ {p.rating} ({fmt(p.reviews)})</div></div></div></td><td>{categoryOptions.find((c) => c.value === p.category)?.label ?? p.category}</td>
              <td><input type="number" min={1} aria-label={`سعر ${p.name}`} key={p.price} defaultValue={p.price} onBlur={async (e) => { const v = Number(e.target.value); if (v > 0 && v !== p.price) { try { await updateProduct(p.id, { price: v }); toast.success(`تم تحديث سعر ${p.name} إلى ${fmt(v)} ج.م`); } catch { /* reported by mutation */ } } }} className="h-9 w-24 rounded-lg border border-border px-2 font-bold" /></td>
              <td><div className="flex flex-wrap gap-1 text-[11px] font-bold">
                {p.sizes?.length ? <span className="rounded-full bg-secondary px-2 py-0.5 text-brown-deep">{p.sizes.length} أحجام</span> : null}
                {p.weights?.length ? <span className="rounded-full bg-secondary px-2 py-0.5 text-brown-deep">{p.weights.length} أوزان</span> : null}
                {p.addons?.length ? <span className="rounded-full bg-secondary px-2 py-0.5 text-brown-deep">{p.addons.length} إضافات</span> : null}
                {p.gallery.length > 1 ? <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{p.gallery.length} صور</span> : null}
                {!p.sizes?.length && !p.weights?.length && !p.addons?.length && p.gallery.length <= 1 ? <span className="text-muted-foreground">—</span> : null}
              </div></td>
              <td>{p.stock}</td><td><StockBadge stock={p.stock} min={p.minStock} /></td>
              <td><div className="flex min-h-11 items-center gap-3"><Switch dir="ltr" aria-label={`إظهار ${p.name} في المتجر`} disabled={cloud.saving} checked={isProductVisible(p)} onCheckedChange={async (visible) => { try { await updateProduct(p.id, { visible }); toast.success(visible ? `تم إظهار ${p.name} في المتجر` : `تم إخفاء ${p.name} من المتجر`); } catch { /* reported by mutation */ } }} /><span className={`whitespace-nowrap text-xs font-bold ${isProductVisible(p) ? "text-success" : "text-muted-foreground"}`}>{isProductVisible(p) ? "ظاهر" : "مخفي"}</span></div></td>
              <td><div className="flex min-h-11 items-center gap-3"><Switch dir="ltr" aria-label={`إظهار ${p.name} في التطبيق`} disabled={cloud.saving} checked={isProductApplicationVisible(p)} onCheckedChange={async (applicationVisible) => { try { await updateProduct(p.id, { applicationVisible }); toast.success(`تم حفظ إعداد ${p.name}: ${applicationVisible ? "ظاهر" : "مخفي"} في التطبيق المستقبلي`); } catch { /* reported by mutation */ } }} /><span className={`whitespace-nowrap text-xs font-bold ${isProductApplicationVisible(p) ? "text-success" : "text-muted-foreground"}`}>{isProductApplicationVisible(p) ? "ظاهر" : "مخفي"}</span></div></td><td><RecordActions kind="products" record={p} /></td></tr>
          ))}</tbody>
        </table>
      </div>
      {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد منتجات مطابقة للفلاتر</p>}
      <Dialog open={taxOpen} onOpenChange={setTaxOpen}>
        <DialogContent dir="rtl" className="max-h-[85vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl">
          <DialogTitle>إدارة الأقسام والمجموعات</DialogTitle>
          <DialogDescription>
            أضف أقساماً أو مجموعات جديدة لاستخدامها في المنتجات. الأقسام والمجموعات الافتراضية مرتبطة بقاعدة البيانات.
          </DialogDescription>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/40 p-1">
            <button
              type="button"
              onClick={() => setTaxTab("categories")}
              className={`rounded-lg py-2 text-sm font-bold transition ${taxTab === "categories" ? "bg-gold-grad text-brown-deep shadow-sm" : "hover:bg-card"}`}
            >
              الأقسام ({categoryOptions.length})
            </button>
            <button
              type="button"
              onClick={() => setTaxTab("groups")}
              className={`rounded-lg py-2 text-sm font-bold transition ${taxTab === "groups" ? "bg-gold-grad text-brown-deep shadow-sm" : "hover:bg-card"}`}
            >
              المجموعات ({groupOptions.length})
            </button>
          </div>

          {taxTab === "categories" ? (
            <div className="space-y-4">
              <form onSubmit={submitCategory} className="grid gap-3 rounded-xl border border-border bg-secondary/30 p-3 sm:grid-cols-3">
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="اسم القسم (مثال: تورتات)"
                  className={`${inputCls} h-10 rounded-xl bg-card`}
                />
                <input
                  dir="ltr"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="المعرف (اختياري: cakes)"
                  className={`${inputCls} h-10 rounded-xl bg-card text-right`}
                />
                <Button type="submit" variant="gold" className="h-10 rounded-xl">
                  <Plus className="h-4 w-4" /> إضافة قسم
                </Button>
              </form>
              <ul className="max-h-60 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card">
                {categoryOptions.map((c) => (
                  <li key={c.value} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <div>
                      <b className="text-foreground">{c.label}</b>
                      <span dir="ltr" className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {c.value}
                      </span>
                    </div>
                    {!c.isBuiltin && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        aria-label={`حذف قسم ${c.label}`}
                        onClick={() => {
                          removeCategory(c.value);
                          toast.success(`تم حذف قسم «${c.label}»`);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-4">
              <form onSubmit={submitGroup} className="grid gap-3 rounded-xl border border-border bg-secondary/30 p-3 sm:grid-cols-3">
                <input
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                  placeholder="اسم المجموعة (مثال: مخبوزات)"
                  className={`${inputCls} h-10 rounded-xl bg-card`}
                />
                <input
                  dir="ltr"
                  value={grpKey}
                  onChange={(e) => setGrpKey(e.target.value)}
                  placeholder="المعرف (اختياري: bakery)"
                  className={`${inputCls} h-10 rounded-xl bg-card text-right`}
                />
                <Button type="submit" variant="gold" className="h-10 rounded-xl">
                  <Plus className="h-4 w-4" /> إضافة مجموعة
                </Button>
              </form>
              <ul className="max-h-60 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-card">
                {groupOptions.map((g) => (
                  <li key={g.value} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <div>
                      <b className="text-foreground">{g.label}</b>
                      <span dir="ltr" className="mr-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {g.value}
                      </span>
                    </div>
                    {!g.isBuiltin && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        aria-label={`حذف مجموعة ${g.label}`}
                        onClick={() => {
                          removeGroup(g.value);
                          toast.success(`تم حذف مجموعة «${g.label}»`);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
