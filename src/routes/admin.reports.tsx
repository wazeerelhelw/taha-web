import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Box, CalendarDays, Coins, FileDown, MapPin, ShoppingCart, User, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Kpi, PageHead, Panel, inputCls } from "@/components/admin/ui";
import { fmt, statusLabels } from "@/lib/data";
import { useStore } from "@/lib/store";
import { adminApi, type AdminExcelEntity } from "@/lib/api/admin";
import { fromMinor, getAccessToken } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";

export const Route = createFileRoute("/admin/reports")({ component: Reports });

const daily = [40, 60, 62, 85, 70, 105, 120, 98, 190].map((v, i) => ({ d: `${i + 1}/11`, v: v * 1000 }));
const byBranch = [{ n: "ميدان الجيزة", v: 42, c: "var(--chart-5)" }, { n: "القاهرة", v: 35, c: "var(--chart-1)" }, { n: "الجيزة", v: 18, c: "var(--chart-2)" }, { n: "أخرى", v: 5, c: "var(--chart-4)" }];

const chartPalette = ["var(--chart-5)", "var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)"];

function Reports() {
  const { orders, branches } = useStore();
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [branch, setBranch] = useState("all");
  const [status, setStatus] = useState("all");
  const [dailyRows, setDailyRows] = useState<{ d: string; v: number }[]>(daily);
  const [branchPie, setBranchPie] = useState<{ n: string; v: number; c: string }[]>(byBranch);
  const [totalSalesMinor, setTotalSalesMinor] = useState<number | null>(null);
  const [netSalesMinor, setNetSalesMinor] = useState<number | null>(null);
  const [rangeOrdersCount, setRangeOrdersCount] = useState<number | null>(null);
  const [activeCustomers, setActiveCustomers] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadReport = async () => {
      if (!getAccessToken("staff")) return;
      try {
        const [salesRes, branchRes, dashRes] = await Promise.all([
          adminApi.getSalesReport({
            from,
            to,
            groupBy: "day",
            ...(branch !== "all" ? { branchId: branch } : {}),
            ...(status !== "all" ? { status } : {}),
          }),
          adminApi
            .getSalesReport({
              from,
              to,
              groupBy: "branch",
              ...(status !== "all" ? { status } : {}),
            })
            .catch(() => null),
          adminApi.getDashboard({ from, to }),
        ]);
        if (!active) return;
        const rows = Array.isArray(salesRes["rows"]) ? (salesRes["rows"] as Record<string, unknown>[]) : [];
        if (rows.length) {
          setDailyRows(
            rows.map((r) => ({
              d: String(r["label"] || r["date"] || r["bucket"] || ""),
              v: fromMinor(Number(r["salesMinor"] ?? r["totalMinor"] ?? 0)),
            })),
          );
        }
        if (typeof salesRes["totalSalesMinor"] === "number") {
          setTotalSalesMinor(salesRes["totalSalesMinor"]);
        }
        if (branchRes) {
          const bRows = Array.isArray(branchRes["rows"]) ? (branchRes["rows"] as Record<string, unknown>[]) : [];
          const totalMinor = Number(branchRes["totalSalesMinor"] ?? 0);
          if (bRows.length) {
            setBranchPie(
              bRows.map((r, i) => {
                const sMinor = Number(r["salesMinor"] ?? 0);
                const pct = totalMinor > 0 ? Math.round((sMinor / totalMinor) * 100) : 0;
                return {
                  n: String(r["label"] || r["key"] || "فرع"),
                  v: pct,
                  c: chartPalette[i % chartPalette.length]!,
                };
              }),
            );
          }
        }
        const range = dashRes["range"] as Record<string, unknown> | undefined;
        if (typeof range?.["orders"] === "number") {
          setRangeOrdersCount(range["orders"]);
        }
        if (typeof range?.["activeCustomers"] === "number") {
          setActiveCustomers(range["activeCustomers"]);
        }
        if (typeof range?.["netSalesMinor"] === "number") {
          setNetSalesMinor(range["netSalesMinor"]);
        }
      } catch {
        // Fallback to local sample data
      }
    };
    void loadReport();
    const handler = () => void loadReport();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsubWs = onWsInvalidate(["orders", "customers"], () => {
      if (getAccessToken("staff")) void loadReport();
    });
    return () => {
      active = false;
      window.removeEventListener("abutaha-staff-ready", handler);
      unsubWs();
    };
  }, [from, to, branch, status]);

  const exportEntity = async (entity: AdminExcelEntity) => {
    if (getAccessToken("staff")) {
      try {
        const blob = await adminApi.exportExcel(
          entity,
          entity === "orders" ? { from, to } : undefined,
        );
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `abutaha-${entity}-${from}-${to}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("تم تصدير التقرير");
        return;
      } catch {
        // Fall through to local CSV
      }
    }
    const rows = orders.filter((o) => (status === "all" || o.status === status) && (branch === "all" || o.branch.includes(branch)));
    const csv = "\uFEFFرقم الطلب,العميل,الفرع,الحالة,الإجمالي,التاريخ\n" + rows.map((o) => [o.id, o.customer, o.branch, statusLabels[o.status], o.total, o.createdAt].join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `abutaha-report-${from}-${to}.csv`; a.click();
    toast.success("تم تصدير التقرير");
  };

  const isStaff = Boolean(getAccessToken("staff"));
  const displaySales = totalSalesMinor !== null ? `${fmt(fromMinor(totalSalesMinor))} ج.م` : isStaff ? "0 ج.م" : "964,500 ج.م";
  const displayOrders = rangeOrdersCount !== null ? fmt(rangeOrdersCount) : isStaff ? "0" : fmt(2840);
  const displayNetSales = netSalesMinor !== null ? `${fmt(fromMinor(netSalesMinor))} ج.م` : isStaff ? "0 ج.م" : "346,200 ج.م";
  const displayCustomers = activeCustomers !== null ? fmt(activeCustomers) : isStaff ? "0" : "1,962";

  return (
    <>
      <PageHead title="التقارير">
        <div className="flex flex-wrap gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة" className={inputCls}><option value="all">كل الحالات</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="الفرع" className={inputCls}>
            <option value="all">كل الفروع</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <label className={`${inputCls} flex items-center gap-1`}><CalendarDays className="h-4 w-4 text-gold" /><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="من" className="bg-transparent" />-<input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="إلى" className="bg-transparent" /></label>
        </div>
      </PageHead>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<BarChart3 />} value={displayNetSales} label="صافي المبيعات" />
        <Kpi icon={<Coins />} value={displaySales} label="إجمالي المبيعات" />
        <Kpi icon={<User />} value={displayCustomers} label="عميل نشط" />
        <Kpi icon={<ShoppingCart />} value={displayOrders} label="عدد الطلبات" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="المبيعات اليومية"><div className="h-56"><ResponsiveContainer><LineChart data={dailyRows}><XAxis dataKey="d" fontSize={11} reversed /><YAxis fontSize={11} orientation="right" tickFormatter={(v) => `${v / 1000}K`} /><Tooltip /><Line dataKey="v" name="المبيعات" stroke="var(--chart-1)" strokeWidth={3} /></LineChart></ResponsiveContainer></div></Panel>
        <Panel title="المبيعات حسب الفروع">
          <div className="flex items-center gap-4">
            <ul className="flex-1 space-y-2 text-sm">{branchPie.map((b) => <li key={b.n} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: b.c }} /><span className="flex-1">{b.n}</span><b>{b.v}%</b></li>)}</ul>
            <div className="relative h-40 w-40"><ResponsiveContainer><PieChart><Pie data={branchPie} dataKey="v" innerRadius={50} outerRadius={70} stroke="none">{branchPie.map((b) => <Cell key={b.n} fill={b.c} />)}</Pie></PieChart></ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-xs"><span>الإجمالي</span><b className="text-sm">{displaySales}</b></div></div>
          </div>
        </Panel>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {([
          ["تقرير المبيعات", BarChart3, "orders"],
          ["تقرير المنتجات", Box, "products"],
          ["تقرير الفروع", MapPin, "branches"],
          ["تقرير العملاء", Users, "customers"],
          ["تصدير (Excel)", FileDown, "orders"],
        ] as const).map(([l, Icon, entity]) => (
          <button key={l} onClick={() => void exportEntity(entity)} className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-card p-4 font-bold shadow-card hover:bg-secondary"><Icon className="h-6 w-6 text-gold" />{l}</button>
        ))}
      </div>
    </>
  );
}
