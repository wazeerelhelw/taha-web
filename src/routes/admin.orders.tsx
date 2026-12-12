import { createFileRoute, Outlet, useMatchRoute, useNavigate } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { inputCls, PageHead, StatusBadge, tableCls } from "@/components/admin/ui";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";
import { fmt, paymentLabels, statusLabels, type OrderStatus } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/orders")({ head: () => ({ meta: [
  { title: "إدارة الطلبات | أبو طه" },
  { name: "description", content: "إضافة وعرض وتعديل وأرشفة طلبات أبو طه." },
  { property: "og:title", content: "إدارة الطلبات | أبو طه" },
  { property: "og:description", content: "إضافة وعرض وتعديل وأرشفة الطلبات." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: OrdersLayout });
function OrdersLayout() {
  const match = useMatchRoute();
  if (match({ to: "/admin/orders/$id", fuzzy: true })) return <Outlet />;
  return <Orders />;
}
const tabs: (OrderStatus | "all")[] = ["all", "new", "confirmed", "preparing", "delivering", "done", "cancelled"];
const sourceLabels: Record<string, string> = { website: "الموقع", app: "التطبيق", phone: "الهاتف" };
const time = (iso: string) => new Date(iso).toLocaleString("ar-EG");
function Orders() {
  const { orders, branches } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof tabs)[number]>("all");
  const [q, setQ] = useState("");
  const [branch, setBranch] = useState("all");
  const [payment, setPayment] = useState("all");
  const [source, setSource] = useState("all");
  const hasFilters = Boolean(q || branch !== "all" || payment !== "all" || source !== "all");
  const reset = () => { setQ(""); setBranch("all"); setPayment("all"); setSource("all"); };
  const branchNames = Array.from(new Set([...branches.map((b) => b.name), ...orders.map((o) => o.branch).filter(Boolean)]));

  const list = orders.filter((o) =>
    (tab === "all" || o.status === tab) &&
    (branch === "all" || o.branch === branch) &&
    (payment === "all" || o.payment === payment) &&
    (source === "all" || o.source === source) &&
    (!q || o.id.includes(q.trim()) || o.customer.toLowerCase().includes(q.trim().toLowerCase()) || o.phone.includes(q.trim())),
  );

  return <>
    <PageHead title="إدارة الطلبات"><CreateRecord kind="orders" /></PageHead>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <RecordArchive kind="orders" />
      <ExcelActions kind="orders" rows={list} />
    </div>
    <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2 shadow-card">{tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-bold ${tab === t ? "bg-gold-grad text-brown-deep" : "hover:bg-secondary"}`}>{t === "all" ? "كل الطلبات" : statusLabels[t]} ({t === "all" ? orders.length : orders.filter((o) => o.status === t).length})</button>)}</div>
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
      <div className="relative min-w-[200px] flex-1">
        <input aria-label="بحث الطلبات" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث برقم الطلب أو اسم العميل أو الهاتف..." className={`${inputCls} w-full rounded-xl pl-10`} />
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      <select aria-label="الفرع" value={branch} onChange={(e) => setBranch(e.target.value)} className={`${inputCls} rounded-xl`}>
        <option value="all">كل الفروع</option>
        {branchNames.map((b) => <option key={b} value={b}>{b}</option>)}
      </select>
      <select aria-label="طريقة الدفع" value={payment} onChange={(e) => setPayment(e.target.value)} className={`${inputCls} rounded-xl`}>
        <option value="all">كل طرق الدفع</option>
        {Object.entries(paymentLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <select aria-label="المصدر" value={source} onChange={(e) => setSource(e.target.value)} className={`${inputCls} rounded-xl`}>
        <option value="all">كل المصادر</option>
        {Object.entries(sourceLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {hasFilters && <Button type="button" variant="outline" size="sm" className="h-10 rounded-xl" onClick={reset}><RotateCcw className="h-4 w-4" /> مسح</Button>}
    </div>
    <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card"><table className={tableCls}><thead><tr><th>رقم الطلب</th><th>العميل</th><th>القيمة</th><th>طريقة الدفع</th><th>الفرع</th><th>الحالة</th><th>التاريخ</th><th>الإجراءات</th></tr></thead><tbody>{list.map((o) => <tr key={o.id} role="link" tabIndex={0} onClick={() => navigate({ to: "/admin/orders/$id", params: { id: o.id } })} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate({ to: "/admin/orders/$id", params: { id: o.id } }); } }} className="cursor-pointer transition-colors hover:bg-secondary/50 focus-visible:bg-secondary/50 focus-visible:outline-none"><td className="font-bold text-primary">#{o.id}</td><td>{o.customer}</td><td className="font-bold">{fmt(o.total)} ج.م</td><td>{paymentLabels[o.payment]}</td><td>{o.branch}</td><td><StatusBadge s={o.status} /></td><td suppressHydrationWarning>{time(o.createdAt)}</td><td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><RecordActions kind="orders" record={o} /></td></tr>)}</tbody></table>{!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد طلبات مطابقة للفلاتر</p>}</div>
  </>;
}
