import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CreateRecord, RecordActions, RecordArchive } from "@/components/admin/RecordControls";
import { ExcelActions } from "@/components/admin/ExcelActions";
import { inputCls, PageHead, StockBadge, tableCls } from "@/components/admin/ui";
import { useCatalogTaxonomies } from "@/lib/catalog-taxonomies";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken, isNetworkError } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";

export const Route = createFileRoute("/admin/inventory")({ head: () => ({ meta: [
  { title: "إدارة المخزون | أبو طه" },
  { name: "description", content: "إدارة منتجات المخزون وأرصدتها وحدودها الدنيا." },
  { property: "og:title", content: "إدارة المخزون | أبو طه" },
  { property: "og:description", content: "إدارة منتجات المخزون وأرصدتها." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
] }), component: Inventory });

type InventoryMovement = {
  id: string;
  productId: string;
  productName: string;
  delta: number;
  stockAfter: number;
  reason?: string;
  actorName?: string;
  note?: string;
  createdAt: string;
};

function Inventory() {
  const { products, updateProduct, audit } = useStore();
  const { categoryOptions } = useCatalogTaxonomies();
  const [tab, setTab] = useState<"stock" | "alerts" | "moves">("stock");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [apiStockMap, setApiStockMap] = useState<Record<string, { stock: number; minStock: number }>>({});
  const [apiAlertIds, setApiAlertIds] = useState<Set<string> | null>(null);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  const loadInventoryData = useCallback(async () => {
    if (!getAccessToken("staff")) return;
    try {
      const [invRes, alertsRes, movesRes] = await Promise.all([
        adminApi.listInventory({ limit: 200 }),
        adminApi.listInventoryAlerts(),
        adminApi.listInventoryMovements({ limit: 50 }),
      ]);
      const nextMap: Record<string, { stock: number; minStock: number }> = {};
      for (const row of invRes.data as Record<string, unknown>[]) {
        if (row["id"]) {
          nextMap[String(row["id"])] = {
            stock: Number(row["stock"] ?? 0),
            minStock: Number(row["minStock"] ?? 0),
          };
        }
      }
      setApiStockMap(nextMap);
      setApiAlertIds(new Set((alertsRes.data as Record<string, unknown>[]).map((r) => String(r["id"]))));
      setMovements(
        (movesRes.data as Record<string, unknown>[]).map((m) => ({
          id: String(m["id"] || Math.random()),
          productId: String(m["productId"] || ""),
          productName: String(m["productName"] || ""),
          delta: Number(m["delta"] ?? 0),
          stockAfter: Number(m["stockAfter"] ?? 0),
          ...(m["reason"] ? { reason: String(m["reason"]) } : {}),
          ...(m["actorName"] ? { actorName: String(m["actorName"]) } : {}),
          ...(m["note"] ? { note: String(m["note"]) } : {}),
          createdAt: String(m["createdAt"] || new Date().toISOString()),
        })),
      );
    } catch {
      // Fallback to store products & audit
    }
  }, []);

  useEffect(() => {
    void loadInventoryData();
    const handler = () => void loadInventoryData();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsub = onWsInvalidate(["inventory", "orders", "products"], () => {
      if (getAccessToken("staff")) void loadInventoryData();
    });
    return () => {
      window.removeEventListener("abutaha-staff-ready", handler);
      unsub();
    };
  }, [loadInventoryData]);

  const mergedProducts = products.map((p) => {
    const remote = apiStockMap[p.id];
    return remote ? { ...p, stock: remote.stock, minStock: remote.minStock } : p;
  });

  const hasFilters = Boolean(q || category !== "all" || status !== "all");
  const reset = () => { setQ(""); setCategory("all"); setStatus("all"); };
  const alerts = apiAlertIds
    ? mergedProducts.filter((p) => apiAlertIds.has(p.id) || p.stock <= p.minStock)
    : mergedProducts.filter((p) => p.stock < p.minStock);
  const list = (tab === "alerts" ? alerts : mergedProducts).filter((p) => {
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
        <ul className="space-y-2 rounded-2xl border border-border bg-card p-5 text-sm shadow-card">
          {movements.length ? (
            movements.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                <span>
                  <b>{m.productName}</b> — التغيير:{" "}
                  <span dir="ltr" className={m.delta >= 0 ? "font-bold text-emerald-700" : "font-bold text-destructive"}>
                    {m.delta >= 0 ? `+${m.delta}` : m.delta}
                  </span>{" "}
                  (الرصيد بعد الحركة: <b>{m.stockAfter}</b>)
                  {m.note ? ` — ${m.note}` : ""}
                </span>
                <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                  {m.actorName ? `${m.actorName} • ` : ""}
                  {new Date(m.createdAt).toLocaleString("ar-EG")}
                </span>
              </li>
            ))
          ) : audit.length ? (
            audit.map((a, i) => <li key={i}>{new Date(a.at).toLocaleString("ar-EG")} — {a.action} — {a.by}</li>)
          ) : (
            <li className="text-muted-foreground">لا توجد حركات بعد</li>
          )}
        </ul>
      ) : <>
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
          <div className="relative min-w-[200px] flex-1">
            <input aria-label="بحث المخزون" value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بالاسم أو الكود..." className={`${inputCls} w-full rounded-xl pl-10`} />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <select aria-label="القسم" value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} rounded-xl`}>
            <option value="all">كل الأقسام</option>
            {categoryOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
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
                <td><input type="number" min={0} aria-label={`رصيد ${p.name}`} key={p.stock} defaultValue={p.stock} onBlur={async (e) => {
                  const stock = Number(e.target.value);
                  if (!Number.isInteger(stock) || stock < 0 || stock === p.stock) return;
                  if (getAccessToken("staff")) {
                    try {
                      await adminApi.adjustInventory(p.id, { setTo: stock, note: "تعديل يدوي من شاشة المخزون" });
                      await updateProduct(p.id, { stock }).catch(() => {});
                      await loadInventoryData();
                      toast.success(`تم تحديث رصيد ${p.name}`);
                      return;
                    } catch (err) {
                      if (err instanceof ApiProblemError) {
                        toast.error(err.messageAr || "تعذر تحديث المخزون");
                        return;
                      }
                      if (!isNetworkError(err)) {
                        toast.error("تعذر تحديث المخزون");
                        return;
                      }
                    }
                  }
                  try { await updateProduct(p.id, { stock }); } catch { /* mutation reports failure */ }
                }} className="h-9 w-20 rounded-lg border border-border px-2 font-bold" /> <span className="text-muted-foreground">{p.unit === "قطعة" ? "قطعة" : "كيلو"}</span></td>
                <td>{p.minStock}</td><td><StockBadge stock={p.stock} min={p.minStock} /></td><td><RecordActions kind="products" record={p} /></td></tr>
            ))}</tbody>
          </table>
          {!list.length && <p className="p-8 text-center text-muted-foreground">لا توجد منتجات مطابقة للفلاتر</p>}
        </div>
      </>}
    </>
  );
}
