import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputCls, PageHead, tableCls } from "@/components/admin/ui";
import { fmt } from "@/lib/data";
import { useStore } from "@/lib/store";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";

export const Route = createFileRoute("/admin/customers")({
  head: () => ({ meta: [
    { title: "العملاء | إدارة أبو طه" },
    { name: "description", content: "إضافة وعرض وتعديل وأرشفة العملاء في متجر أبو طه." },
    { property: "og:title", content: "العملاء | إدارة أبو طه" },
    { property: "og:description", content: "إدارة العملاء في متجر أبو طه." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CustomersAdmin,
});

function CustomersAdmin() {
  const { customers } = useStore();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("all");
  const [sort, setSort] = useState("default");
  const cities = Array.from(new Set(customers.map((c) => c.city).filter(Boolean)));
  const hasFilters = Boolean(q || city !== "all" || sort !== "default");

  let list = customers.filter((c) => {
    if (city !== "all" && c.city !== city) return false;
    if (q) {
      const term = q.trim().toLowerCase();
      if (!c.name.toLowerCase().includes(term) && !c.phone.toLowerCase().includes(term)) return false;
    }
    return true;
  });
  if (sort === "spent") list = [...list].sort((a, b) => b.spent - a.spent);
  if (sort === "orders") list = [...list].sort((a, b) => b.orders - a.orders);
  if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name, "ar"));

  return (
    <>
      <PageHead title="العملاء"><CreateRecord kind="customers" /></PageHead>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <RecordArchive kind="customers" />
        <ExcelActions kind="customers" rows={list} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <input aria-label="بحث العملاء" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الهاتف..." className={`${inputCls} w-full rounded-xl pl-10`} />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <select aria-label="المدينة" value={city} onChange={(e) => setCity(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل المدن</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="ترتيب العملاء" value={sort} onChange={(e) => setSort(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="default">الترتيب الافتراضي</option>
          <option value="spent">الأكثر إنفاقاً</option>
          <option value="orders">الأكثر طلباً</option>
          <option value="name">الاسم (أ-ي)</option>
        </select>
        {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={() => { setQ(""); setCity("all"); setSort("default"); }}><RotateCcw className="h-4 w-4" /> مسح</Button>}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className={tableCls}><thead><tr><th>العميل</th><th>الهاتف</th><th>المدينة</th><th>عدد الطلبات</th><th>إجمالي الإنفاق</th><th>الإجراءات</th></tr></thead>
          <tbody>{list.map((c) => <tr key={c.id}><td className="font-bold">{c.name}</td><td dir="ltr" className="text-right">{c.phone}</td><td>{c.city}</td><td>{c.orders}</td><td className="font-bold">{fmt(c.spent)} ج.م</td><td><RecordActions kind="customers" record={c} /></td></tr>)}</tbody></table>
      </div>
      {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد سجلات مطابقة للفلاتر</p>}
    </>
  );
}
