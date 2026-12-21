import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Box, Boxes, Coins, FileDown, Gift, PackagePlus, ShoppingBag, User } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Kpi, PageHead, Panel } from "@/components/admin/ui";
import { fmt, statusLabels, type OrderStatus } from "@/lib/data";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { fromMinor, getAccessToken } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

const week = [{ d: "السبت", v: 1950 }, { d: "الجمعة", v: 1700 }, { d: "الخميس", v: 1580 }, { d: "الأربعاء", v: 1200 }, { d: "الثلاثاء", v: 1050 }, { d: "الاثنين", v: 700 }, { d: "الأحد", v: 380 }].reverse();
const colors: Partial<Record<OrderStatus, string>> = { done: "var(--chart-2)", preparing: "var(--chart-1)", delivering: "var(--chart-3)", cancelled: "var(--chart-4)", new: "var(--chart-5)" };

export function Dashboard() {
  const { orders, products } = useStore();
  const [dash, setDash] = useState<Record<string, unknown> | null>(null);
  const [weekRows, setWeekRows] = useState<{ d: string; v: number }[]>(week);
  const [topProducts, setTopProducts] = useState<{ id: string; name: string; image: string; count: number }[] | null>(null);

  useEffect(() => {
    let active = true;
    const loadDash = async () => {
      if (!getAccessToken("staff")) return;
      try {
        const d = await adminApi.getDashboard();
        if (!active) return;
        setDash(d);
        const to = new Date();
        const from = new Date(Date.now() - 6 * 86400_000);
        const [rep, prodRep] = await Promise.all([
          adminApi
            .getSalesReport({
              from: from.toISOString().slice(0, 10),
              to: to.toISOString().slice(0, 10),
              groupBy: "day",
            })
            .catch(() => null),
          adminApi
            .getSalesReport({
              from: from.toISOString().slice(0, 10),
              to: to.toISOString().slice(0, 10),
              groupBy: "product",
            })
            .catch(() => null),
        ]);
        if (!active) return;
        if (rep) {
          const rows = Array.isArray(rep["rows"]) ? (rep["rows"] as Record<string, unknown>[]) : [];
          if (rows.length) {
            setWeekRows(
              rows.map((r) => ({
                d: String(r["label"] || r["date"] || r["bucket"] || ""),
                v: fromMinor(Number(r["salesMinor"] ?? r["totalMinor"] ?? 0)),
              })),
            );
          }
        }
        if (prodRep) {
          const pRows = Array.isArray(prodRep["rows"]) ? (prodRep["rows"] as Record<string, unknown>[]) : [];
          if (pRows.length) {
            setTopProducts(
              pRows.slice(0, 4).map((r) => {
                const key = String(r["key"] || "");
                const matched = products.find((p) => p.id === key || p.name === String(r["label"] || ""));
                return {
                  id: key || String(r["label"] || Math.random()),
                  name: String(r["label"] || matched?.name || ""),
                  image: matched?.image || products[0]?.image || "",
                  count: Number(r["orders"] ?? r["quantity"] ?? 0),
                };
              }),
            );
          }
        }
      } catch {
        // Fallback to local store
      }
    };
    void loadDash();
    const handler = () => void loadDash();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsubWs = onWsInvalidate(["orders", "inventory", "customers"], () => {
      if (getAccessToken("staff")) void loadDash();
    });
    return () => {
      active = false;
      window.removeEventListener("abutaha-staff-ready", handler);
      unsubWs();
    };
  }, [products]);

  const todayStats = (dash?.["today"] as Record<string, unknown> | undefined) ?? undefined;
  const rangeStats = (dash?.["range"] as Record<string, unknown> | undefined) ?? undefined;
  const ordersByStatus = (dash?.["ordersByStatus"] as Record<string, number> | undefined) ?? undefined;

  const ordersCount = typeof todayStats?.["orders"] === "number" ? todayStats["orders"] : orders.length;
  const sales =
    typeof rangeStats?.["salesMinor"] === "number"
      ? fromMinor(rangeStats["salesMinor"])
      : typeof todayStats?.["salesMinor"] === "number"
        ? fromMinor(todayStats["salesMinor"])
        : orders.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);
  const activeCustomers =
    typeof rangeStats?.["activeCustomers"] === "number"
      ? fmt(rangeStats["activeCustomers"])
      : typeof todayStats?.["activeCustomers"] === "number"
        ? fmt(todayStats["activeCustomers"])
        : getAccessToken("staff")
          ? "0"
          : "1,248";

  const pie = (["done", "preparing", "delivering", "new", "cancelled", "pending", "confirmed"] as OrderStatus[])
    .map((s) => ({
      name: statusLabels[s] ?? s,
      s,
      value: ordersByStatus ? (ordersByStatus[s] ?? 0) : orders.filter((o) => o.status === s).length,
    }))
    .filter((x) => x.value > 0);
  const top = topProducts ?? [...products].sort((a, b) => b.reviews - a.reviews).slice(0, 4).map((p) => ({
    id: p.id,
    name: p.name,
    image: p.image,
    count: p.reviews,
  }));
  return (
    <>
      <PageHead title="لوحة التحكم" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<ShoppingBag />} value={fmt(ordersCount)} label="طلب اليوم" trend="12%" />
        <Kpi icon={<Coins />} value={`${fmt(sales)} ج.م`} label="إجمالي المبيعات" trend="18%" />
        <Kpi icon={<User />} value={activeCustomers} label="عميل نشط" trend="7%" />
        <Kpi icon={<Box />} value={fmt(products.filter((p) => p.stock > 0).length)} label="منتج نشط" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="حالة الطلبات اليوم">
          <div className="flex items-center gap-6">
            <ul className="flex-1 space-y-2 text-sm">{pie.map((p) => <li key={p.s} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: colors[p.s] || "var(--chart-1)" }} /><span className="flex-1">{p.name}</span><b>{p.value}</b></li>)}</ul>
            <div className="relative h-40 w-40">
              <ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" innerRadius={50} outerRadius={70} stroke="none">{pie.map((p) => <Cell key={p.s} fill={colors[p.s] || "var(--chart-1)"} />)}</Pie></PieChart></ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><b className="text-2xl">{ordersCount}</b><span className="text-xs">طلب</span></div>
            </div>
          </div>
        </Panel>
        <Panel title="المبيعات خلال 7 أيام">
          <div className="h-48"><ResponsiveContainer><BarChart data={weekRows}><XAxis dataKey="d" fontSize={11} /><YAxis fontSize={11} orientation="right" /><Tooltip /><Bar dataKey="v" name="المبيعات" fill="var(--chart-1)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Panel>
      </div>
      <Panel title="المنتجات الأكثر مبيعاً" className="mt-5">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{top.map((p) => <li key={p.id} className="flex items-center gap-3 rounded-xl bg-secondary p-2">{p.image ? <img src={p.image} alt="" className="h-12 w-12 rounded-lg object-cover" /> : null}<div><b className="text-sm">{p.name}</b><div className="text-xs text-muted-foreground">{fmt(p.count)} طلب</div></div></li>)}</ul>
      </Panel>
      <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-3 shadow-card md:grid-cols-4">
        {[{ to: "/admin/reports", l: "تصدير تقرير", i: FileDown }, { to: "/admin/inventory", l: "إدارة المخزون", i: Boxes }, { to: "/admin/offers", l: "إنشاء عرض", i: Gift }, { to: "/admin/products", l: "إضافة منتج", i: PackagePlus }].map((a) => (
          <Link key={a.l} to={a.to} className="flex flex-col items-center gap-1 rounded-xl p-3 font-bold hover:bg-secondary"><a.i className="h-6 w-6 text-gold" />{a.l}</Link>
        ))}
      </div>
    </>
  );
}
