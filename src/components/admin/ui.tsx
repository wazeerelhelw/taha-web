import type { ReactNode } from "react";
import { img } from "@/lib/images";
import type { OrderStatus } from "@/lib/data";
import { statusLabels } from "@/lib/data";

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="relative mb-5 overflow-hidden rounded-2xl">
      <img src={img.hero} alt="" className="absolute inset-y-0 left-0 h-full w-1/2 object-cover opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-l from-background via-background/90 to-transparent" />
      <div className="relative flex min-h-24 flex-wrap items-center justify-between gap-3 p-5">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-border bg-card p-5 shadow-card ${className}`}>{title && <h2 className="mb-4 text-lg font-extrabold">{title}</h2>}{children}</section>;
}

export function Kpi({ icon, value, label, trend }: { icon: ReactNode; value: string; label: string; trend?: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border bg-card p-5 text-center shadow-card">
      <span className="text-gold [&_svg]:h-9 [&_svg]:w-9">{icon}</span>
      <b className="mt-2 text-3xl font-extrabold">{value}</b>
      <span className="text-sm text-muted-foreground">{label}</span>
      {trend && <span className="mt-1 text-sm font-bold text-success">↑ {trend}</span>}
    </div>
  );
}

const statusCls: Record<OrderStatus, string> = {
  new: "bg-chart-5/15 text-chart-5", confirmed: "bg-chart-2/15 text-chart-2", preparing: "bg-chart-1/25 text-brown",
  delivering: "bg-chart-4/15 text-chart-4", done: "bg-success/15 text-success", cancelled: "bg-destructive/15 text-destructive",
};
export function StatusBadge({ s }: { s: OrderStatus }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${statusCls[s]}`}>{statusLabels[s]}</span>;
}
export function StockBadge({ stock, min }: { stock: number; min: number }) {
  const [t, c] = stock <= 0 ? ["نفد", "bg-destructive/15 text-destructive"] : stock < min ? ["منخفض", "bg-chart-1/25 text-brown"] : ["متوفر", "bg-success/15 text-success"];
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${c}`}>{t}</span>;
}

export const tableCls = "w-full min-w-[720px] text-sm [&_th]:bg-secondary [&_th]:p-3 [&_th]:text-right [&_th]:font-extrabold [&_td]:border-t [&_td]:border-border [&_td]:p-3";
export const inputCls = "h-10 rounded-full border border-border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-ring";
