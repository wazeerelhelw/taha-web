import { createFileRoute } from "@tanstack/react-router";
import { MapPin, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputCls, PageHead, tableCls } from "@/components/admin/ui";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/branches")({
  head: () => ({ meta: [
    { title: "إدارة الفروع | أبو طه" },
    { name: "description", content: "عناوين فروع أبو طه ومواعيدها وأرقام التواصل وروابط الخرائط." },
    { property: "og:title", content: "إدارة الفروع | أبو طه" },
    { property: "og:description", content: "عناوين الفروع ومواعيدها وأرقام التواصل وروابط الخرائط." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: BranchesAdmin,
});

function BranchesAdmin() {
  const { orders, branches } = useStore();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("all");
  const hasFilters = Boolean(q || city !== "all");
  const list = branches.filter((b) => {
    if (city !== "all" && b.city !== city) return false;
    if (q) {
      const term = q.trim().toLowerCase();
      if (!b.name.toLowerCase().includes(term) && !b.address.toLowerCase().includes(term) && !b.phone.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  return (
    <>
      <PageHead title="الفروع"><CreateRecord kind="branches" /></PageHead>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <RecordArchive kind="branches" />
        <ExcelActions kind="branches" rows={list} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <input aria-label="بحث الفروع" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو العنوان أو الهاتف..." className={`${inputCls} w-full rounded-xl pl-10`} />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <select aria-label="المدينة" value={city} onChange={(e) => setCity(e.target.value)} className={`${inputCls} rounded-xl`}>
          <option value="all">كل المدن</option>
          <option value="cairo">القاهرة</option>
          <option value="giza">الجيزة</option>
        </select>
        {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={() => { setQ(""); setCity("all"); }}><RotateCcw className="h-4 w-4" /> مسح</Button>}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className={tableCls}><thead><tr><th>الفرع</th><th>العنوان</th><th>المواعيد</th><th>الهاتف</th><th>رابط الخريطة</th><th>الطلبات</th><th>الإجراءات</th></tr></thead>
          <tbody>{list.map((b) => <tr key={b.id}><td><div className="flex items-center gap-3"><img src={b.image} alt="" className="h-10 w-14 rounded-lg object-cover" /><b>{b.name}</b></div></td><td>{b.address}</td><td>{b.hours}</td><td dir="ltr" className="text-right">{b.phone}</td><td><Button asChild variant="outline" size="sm" className="h-11 whitespace-nowrap"><a href={b.mapUrl || `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noopener noreferrer" aria-label={`فتح خريطة ${b.name}`}><MapPin aria-hidden="true" /> فتح الخريطة</a></Button></td><td>{orders.filter((o) => o.branch === b.name).length}</td><td><RecordActions kind="branches" record={b} /></td></tr>)}</tbody></table>
      </div>
      {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد فروع مطابقة للفلاتر</p>}
    </>
  );
}
