import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Box, CalendarDays, Coins, FileDown, MapPin, ShoppingCart, User, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Kpi, PageHead, Panel, inputCls } from "@/components/admin/ui";
import { fmt, statusLabels } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/admin/reports")({ component: Reports });

const daily = [40, 60, 62, 85, 70, 105, 120, 98, 190].map((v, i) => ({ d: `${i + 1}/11`, v: v * 1000 }));
const byBranch = [{ n: "ميدان الجيزة", v: 42, c: "var(--chart-5)" }, { n: "القاهرة", v: 35, c: "var(--chart-1)" }, { n: "الجيزة", v: 18, c: "var(--chart-2)" }, { n: "أخرى", v: 5, c: "var(--chart-4)" }];

function Reports() {
  const { orders } = useStore();
  const [from, setFrom] = useState("2026-11-01"); const [to, setTo] = useState("2026-11-09");
  const [branch, setBranch] = useState("all"); const [status, setStatus] = useState("all");
  const exportCsv = () => {
    const rows = orders.filter((o) => (status === "all" || o.status === status) && (branch === "all" || o.branch.includes(branch)));
    const csv = "\uFEFFرقم الطلب,العميل,الفرع,الحالة,الإجمالي,التاريخ\n" + rows.map((o) => [o.id, o.customer, o.branch, statusLabels[o.status], o.total, o.createdAt].join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `abutaha-report-${from}-${to}.csv`; a.click();
    toast.success("تم تصدير التقرير");
  };
  return (
    <>
      <PageHead title="التقارير">
        <div className="flex flex-wrap gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة" className={inputCls}><option value="all">كل الحالات</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="الفرع" className={inputCls}><option value="all">كل الفروع</option><option value="القاهرة">القاهرة</option><option value="الجيزة">الجيزة</option></select>
          <label className={`${inputCls} flex items-center gap-1`}><CalendarDays className="h-4 w-4 text-gold" /><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="من" className="bg-transparent" />-<input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="إلى" className="bg-transparent" /></label>
        </div>
      </PageHead>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<BarChart3 />} value="346,200 ج.م" label="صافي الأرباح" />
        <Kpi icon={<Coins />} value="964,500 ج.م" label="إجمالي المبيعات" />
        <Kpi icon={<User />} value="1,962" label="عميل نشط" />
        <Kpi icon={<ShoppingCart />} value={fmt(2840)} label="عدد الطلبات" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="المبيعات اليومية"><div className="h-56"><ResponsiveContainer><LineChart data={daily}><XAxis dataKey="d" fontSize={11} reversed /><YAxis fontSize={11} orientation="right" tickFormatter={(v) => `${v / 1000}K`} /><Tooltip /><Line dataKey="v" name="المبيعات" stroke="var(--chart-1)" strokeWidth={3} /></LineChart></ResponsiveContainer></div></Panel>
        <Panel title="المبيعات حسب الفروع">
          <div className="flex items-center gap-4">
            <ul className="flex-1 space-y-2 text-sm">{byBranch.map((b) => <li key={b.n} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: b.c }} /><span className="flex-1">{b.n}</span><b>{b.v}%</b></li>)}</ul>
            <div className="relative h-40 w-40"><ResponsiveContainer><PieChart><Pie data={byBranch} dataKey="v" innerRadius={50} outerRadius={70} stroke="none">{byBranch.map((b) => <Cell key={b.n} fill={b.c} />)}</Pie></PieChart></ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-xs"><span>الإجمالي</span><b className="text-sm">964,500 ج.م</b></div></div>
          </div>
        </Panel>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["تقرير المبيعات", BarChart3], ["تقرير المنتجات", Box], ["تقرير الفروع", MapPin], ["تقرير العملاء", Users], ["تصدير (Excel)", FileDown]].map(([l, I]) => {
          const Icon = I as typeof Box;
          return <button key={l as string} onClick={exportCsv} className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-card p-4 font-bold shadow-card hover:bg-secondary"><Icon className="h-6 w-6 text-gold" />{l as string}</button>;
        })}
      </div>
    </>
  );
}
