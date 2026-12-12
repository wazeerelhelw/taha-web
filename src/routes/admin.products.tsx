import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { inputCls, PageHead, StockBadge, tableCls } from "@/components/admin/ui";
import { categories, fmt, isProductApplicationVisible, isProductVisible } from "@/lib/data";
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
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [group, setGroup] = useState("all");
  const [stock, setStock] = useState("all");
  const [visibility, setVisibility] = useState("all");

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
      <PageHead title="إدارة المنتجات"><CreateRecord kind="products" /></PageHead>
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
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select aria-label="المجموعة" value={group} onChange={(e) => setGroup(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل المجموعات</option>
          <option value="eastern">حلويات شرقية</option>
          <option value="western">حلويات غربية</option>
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
            <tr key={p.id}><td><div className="flex items-center gap-3"><img src={p.image} alt="" className="h-11 w-14 rounded-lg object-cover" /><div><b>{p.name}</b><div className="mt-0.5 text-xs text-muted-foreground">{p.unit} • ★ {p.rating} ({fmt(p.reviews)})</div></div></div></td><td>{categories.find((c) => c.id === p.category)?.name}</td>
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
    </>
  );
}
