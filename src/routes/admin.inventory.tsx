import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";
import { inputCls, PageHead, StockBadge, tableCls } from "@/components/admin/ui";
import { categories } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/inventory")({ head: () => ({ meta: [
  { title: "إدارة المخزون | أبو طه" },
  { name: "description", content: "إدارة منتجات المخزون وأرصدتها وحدودها الدنيا." },
  { property: "og:title", content: "إدارة المخزون | أبو طه" },
  { property: "og:description", content: "إدارة منتجات المخزون وأرصدتها." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: Inventory });

function Inventory() {
  const { products, updateProduct, audit } = useStore();
  const [tab, setTab] = useState<"stock" | "alerts" | "moves">("stock");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const hasFilters = Boolean(q || category !== "all" || status !== "all");
  const reset = () => { setQ(""); setCategory("all"); setStatus("all"); };
  const alerts = products.filter((p) => p.stock < p.minStock);
  const list = (tab === "alerts" ? alerts : products).filter((p) => {
    if (category !== "all" && p.category !== category) return false;
    if (status === "in" && p.stock <= p.minStock) return false;
    if (status === "low" && !(p.stock > 0 && p.stock <= p.minStock)) return false;
    if (status === "out" && p.stock > 0) return false;
    if (q) {
      const term = q.trim().toLowerCase();
      if (!p.name.toLowerCase().includes(term) && !p.sku.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  return (
    <>
      <PageHead title="إدارة المخزون"><CreateRecord kind="products" /></PageHead>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <RecordArchive kind="products" />
        <ExcelActions kind="products" rows={list} fileName={`abutaha-inventory-${new Date().toISOString().slice(0, 10)}.xlsx`} />
      </div>
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-2 shadow-card">
        {([["stock", "الأرصدة الحالية"], ["alerts", `تنبيهات المخزون (${alerts.length})`], ["moves", "حركة المخزون"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-xl py-2.5 text-sm font-bold ${tab === k ? "bg-gold-grad text-brown-deep" : "hover:bg-secondary"} ${k === "alerts" && tab !== k ? "text-destructive" : ""}`}>{l}</button>
        ))}
      </div>
      {tab === "moves" ? (
        <ul className="space-y-2 rounded-2xl border border-border bg-card p-5 text-sm shadow-card">{audit.length ? audit.map((a, i) => <li key={i}>{new Date(a.at).toLocaleString("ar-EG")} — {a.action} — {a.by}</li>) : <li className="text-muted-foreground">لا توجد حركات بعد</li>}</ul>
      ) : <>
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
          <div className="relative min-w-[200px] flex-1">
            <input aria-label="بحث المخزون" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكود..." className={`${inputCls} w-full rounded-xl pl-10`} />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <select aria-label="القسم" value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} rounded-xl`}>
            <option value="all">كل الأقسام</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="حالة المخزون" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} rounded-xl`}>
            <option value="all">كل الحالات</option>
            <option value="in">متوفر</option>
            <option value="low">مخزون منخفض</option>
            <option value="out">نفد المخزون</option>
          </select>
          {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={reset}><RotateCcw className="h-4 w-4" /> مسح</Button>}
        </div>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
          <table className={tableCls}>
            <thead><tr><th>المنتج</th><th>الكود</th><th>الرصيد الحالي</th><th>الحد الأدنى</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}><td><div className="flex items-center gap-3"><img src={p.image} alt="" className="h-11 w-14 rounded-lg object-cover" /><b>{p.name}</b></div></td><td dir="ltr" className="text-right">{p.sku}</td>
                <td><input type="number" min={0} aria-label={`رصيد ${p.name}`} key={p.stock} defaultValue={p.stock} onBlur={async (e) => { const stock = Number(e.target.value); if (Number.isInteger(stock) && stock >= 0 && stock !== p.stock) { try { await updateProduct(p.id, { stock }); } catch { /* mutation reports failure */ } } }} className="h-9 w-20 rounded-lg border border-border px-2 font-bold" /> <span className="text-muted-foreground">{p.unit === "قطعة" ? "قطعة" : "كيلو"}</span></td>
                <td>{p.minStock}</td><td><StockBadge stock={p.stock} min={p.minStock} /></td><td><RecordActions kind="products" record={p} /></td></tr>
            ))}</tbody>
          </table>
          {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد منتجات مطابقة للفلاتر</p>}
        </div>
      </>}
    </>
  );
}
