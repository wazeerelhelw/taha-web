import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { BarChart3, Bell, Boxes, Gift, Home, Images, LogOut, MapPin, Menu, Package, Search, Settings, ShoppingCart, Users } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { img } from "@/lib/images";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";

export type Role = "gm" | "branch" | "orders" | "content";
export const roleLabels: Record<Role, string> = { gm: "المدير العام", branch: "مدير فرع", orders: "موظف الطلبات", content: "مسؤول المحتوى" };
const RoleCtx = createContext<Role>("gm");
export const useRole = () => useContext(RoleCtx);

const nav = [
  { to: "/admin", label: "الرئيسية", icon: Home, roles: ["gm", "branch", "orders", "content"] },
  { to: "/admin/orders", label: "الطلبات", icon: ShoppingCart, roles: ["gm", "branch", "orders"] },
  { to: "/admin/products", label: "المنتجات", icon: Package, roles: ["gm", "content"] },
  { to: "/admin/inventory", label: "المخزون", icon: Boxes, roles: ["gm", "branch"] },
  { to: "/admin/branches", label: "الفروع", icon: MapPin, roles: ["gm"] },
  { to: "/admin/customers", label: "العملاء", icon: Users, roles: ["gm", "branch", "orders"] },
  { to: "/admin/offers", label: "العروض", icon: Gift, roles: ["gm", "content"] },
  { to: "/admin/hero", label: "السلايدر", icon: Images, roles: ["gm", "content"] },
  { to: "/admin/reports", label: "التقارير", icon: BarChart3, roles: ["gm", "branch"] },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings, roles: ["gm"] },
] as const;

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة | أبو طه للحلويات" },
      { name: "description", content: "لوحة إدارة الطلبات والمنتجات والمخزون والتقارير لأبو طه." },
      { property: "og:title", content: "لوحة إدارة أبو طه" },
      { property: "og:description", content: "إدارة الطلبات والمنتجات والمخزون." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") });
  const [role, setRole] = useState<Role>("gm");
  const [open, setOpen] = useState(false);
  const { orders } = useStore();
  const pending = orders.filter((o) => o.status === "new").length;
  const items = nav.filter((n) => (n.roles as readonly string[]).includes(role));
  const allowed = items.some((n) => (n.to === "/admin" ? path === "/admin" : path.startsWith(n.to)));
  return (
    <RoleCtx.Provider value={role}>
      <div className="flex min-h-screen bg-background">
        <aside className={cn("fixed inset-y-0 right-0 z-50 w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-transform md:sticky md:top-0 md:flex md:h-screen md:translate-x-0", open ? "flex translate-x-0" : "hidden translate-x-full")}>
          <div className="flex flex-col items-center gap-1 py-6"><img src={img.logoDark} alt="أبو طه" className="h-16 w-auto" /><span className="text-lg font-bold">لوحة الإدارة</span></div>
          <nav className="flex flex-1 flex-col gap-1 px-3">
            {items.map((n) => {
              const active = n.to === "/admin" ? path === "/admin" : path.startsWith(n.to);
              return (
                <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={cn("flex items-center gap-3 rounded-xl px-4 py-2.5 font-bold transition", active ? "bg-gold-grad text-brown-deep shadow-gold" : "hover:bg-sidebar-accent")}>
                  <n.icon className="h-5 w-5" />{n.label}
                </Link>
              );
            })}
          </nav>
          <Link to="/" className="m-3 flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm hover:bg-sidebar-accent"><LogOut className="h-4 w-4" />العودة للمتجر</Link>
        </aside>
        {open && <button aria-label="إغلاق القائمة" className="fixed inset-0 z-40 bg-foreground/40 md:hidden" onClick={() => setOpen(false)} />}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:px-6">
            <button className="flex h-11 w-11 items-center justify-center md:hidden" aria-label="القائمة" onClick={() => setOpen(true)}><Menu /></button>
            <div className="relative hidden max-w-sm flex-1 sm:block"><input placeholder="بحث في النظام..." aria-label="بحث في النظام" className="h-10 w-full rounded-full border border-border bg-card px-4 pl-10 text-sm outline-none" /><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /></div>
            <div className="mr-auto flex items-center gap-4">
              <Link to="/admin/orders" aria-label={`${pending} طلبات جديدة`} className="relative"><Bell className="h-6 w-6 text-brown" />{pending > 0 && <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">{pending}</span>}</Link>
              <div className="flex items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brown-grad font-bold text-brown-foreground">م</span>
                <div className="text-sm"><b className="block">مدير النظام</b>
                  <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="الصلاحية" className="bg-transparent text-xs text-muted-foreground outline-none">
                    {Object.entries(roleLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </header>
          <main className="p-4 md:p-6">
            {allowed ? <Outlet /> : <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card"><b className="text-lg">🔒 لا تملك صلاحية الوصول لهذه الصفحة</b><p className="mt-1 text-sm text-muted-foreground">صلاحيتك الحالية: {roleLabels[role]}</p></div>}
          </main>
        </div>
      </div>
    </RoleCtx.Provider>
  );
}
