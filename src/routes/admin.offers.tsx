import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputCls, PageHead, tableCls } from "@/components/admin/ui";
import { fmt } from "@/lib/data";
import { useStore } from "@/lib/store";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";

export const Route = createFileRoute("/admin/offers")({
  head: () => ({ meta: [
    { title: "العروض والكوبونات | إدارة أبو طه" },
    { name: "description", content: "إضافة وعرض وتعديل وأرشفة العروض والكوبونات في متجر أبو طه." },
    { property: "og:title", content: "العروض والكوبونات | إدارة أبو طه" },
    { property: "og:description", content: "إدارة العروض والكوبونات في متجر أبو طه." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: OffersAdmin,
});

function OffersAdmin() {
  const { coupons } = useStore();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const hasFilters = Boolean(q || status !== "all" || type !== "all");
  const now = new Date();
  const list = coupons.filter((c) => {
    const active = new Date(c.expires) >= now;
    if (status === "active" && !active) return false;
    if (status === "expired" && active) return false;
    if (type !== "all" && c.type !== type) return false;
    if (q) {
      const term = q.trim().toLowerCase();
      if (!c.code.toLowerCase().includes(term) && !c.title.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  return (
    <>
      <PageHead title="العروض والكوبونات"><CreateRecord kind="coupons" /></PageHead>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <RecordArchive kind="coupons" />
        <ExcelActions kind="coupons" rows={list} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <input aria-label="بحث الكوبونات" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالكود أو عنوان العرض..." className={`${inputCls} w-full rounded-xl pl-10`} />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <select aria-label="حالة الكوبون" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل الحالات</option>
          <option value="active">فعّال</option>
          <option value="expired">منتهي</option>
        </select>
        <select aria-label="نوع الخصم" value={type} onChange={(e) => setType(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل أنواع الخصم</option>
          <option value="fixed">مبلغ ثابت</option>
          <option value="percent">نسبة مئوية</option>
        </select>
        {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={() => { setQ(""); setStatus("all"); setType("all"); }}><RotateCcw className="h-4 w-4" /> مسح</Button>}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className={tableCls}><thead><tr><th>الكود</th><th>العرض</th><th>الخصم</th><th>الحد الأدنى</th><th>ينتهي في</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
          <tbody>{list.map((c) => { const active = new Date(c.expires) >= now; return <tr key={c.code}><td dir="ltr" className="text-right font-bold">{c.code}</td><td>{c.title}</td><td>{c.type === "percent" ? `${c.value}%` : `${fmt(c.value)} ج.م`}</td><td>{fmt(c.minOrder)} ج.م</td><td>{new Date(c.expires).toLocaleDateString("ar-EG")}</td><td><span className={`rounded-full px-3 py-1 text-xs font-bold ${active ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>{active ? "✓ فعّال" : "✕ منتهي"}</span></td><td><RecordActions kind="coupons" record={c} /></td></tr>; })}</tbody></table>
      </div>
      {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد كوبونات مطابقة للفلاتر</p>}
    </>
  );
}
