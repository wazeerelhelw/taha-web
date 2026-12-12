import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { BarChart3, Bell, Boxes, Eye, EyeOff, Gift, Home, Images, Lock, LogOut, MapPin, Menu, Package, Search, Settings, ShoppingCart, Store, Users } from "lucide-react";
import { createContext, useContext, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { img } from "@/lib/images";
import { useSettings, type PermissionModule } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";

export type Role = "gm" | "branch" | "orders" | "content";
export const roleLabels: Record<Role, string> = { gm: "المدير العام", branch: "مدير فرع", orders: "موظف الطلبات", content: "مسؤول المحتوى" };
const RoleCtx = createContext<Role>("gm");
export const useRole = () => useContext(RoleCtx);

const SESSION_KEY = "abutaha-admin-session-v1";
const LOGGED_OUT_KEY = "abutaha-admin-logged-out-v1";

type AdminSession = { id: string; name: string; email: string; role: Role };

const nav: { to: string; label: string; icon: typeof Home; module: PermissionModule }[] = [
  { to: "/admin", label: "الرئيسية", icon: Home, module: "dashboard" },
  { to: "/admin/orders", label: "الطلبات", icon: ShoppingCart, module: "orders" },
  { to: "/admin/products", label: "المنتجات", icon: Package, module: "products" },
  { to: "/admin/inventory", label: "المخزون", icon: Boxes, module: "inventory" },
  { to: "/admin/branches", label: "الفروع", icon: MapPin, module: "branches" },
  { to: "/admin/customers", label: "العملاء", icon: Users, module: "customers" },
  { to: "/admin/offers", label: "العروض", icon: Gift, module: "offers" },
  { to: "/admin/hero", label: "السلايدر", icon: Images, module: "offers" },
  { to: "/admin/reports", label: "التقارير", icon: BarChart3, module: "reports" },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings, module: "settings" },
];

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
  const { orders } = useStore();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);
  const [session, setSession] = useState<AdminSession>({
    id: "u-gm",
    name: "مدير النظام",
    email: "admin@abutaha.com",
    role: "gm",
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(LOGGED_OUT_KEY) === "1") {
        setLoggedOut(true);
        return;
      }
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AdminSession;
        if (parsed?.id && parsed?.role) setSession(parsed);
      }
    } catch {
      /* ignore session errors */
    }
  }, []);

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.setItem(LOGGED_OUT_KEY, "1");
    } catch {
      /* ignore */
    }
    setLoggedOut(true);
    setEmail("");
    setPassword("");
    setLoginError("");
    toast.success("تم تسجيل الخروج بنجاح");
  };

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    const targetEmail = email.trim().toLowerCase();
    const user = settings.users.find((u) => u.email.toLowerCase() === targetEmail);
    if (!user) {
      setLoginError("البريد الإلكتروني غير مسجل");
      return;
    }
    if (!user.active) {
      setLoginError("هذا الحساب معطّل. تواصل مع المدير العام.");
      return;
    }
    if (user.password && user.password !== password) {
      setLoginError("كلمة المرور غير صحيحة");
      return;
    }
    const nextSession: AdminSession = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    try {
      sessionStorage.removeItem(LOGGED_OUT_KEY);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } catch {
      /* ignore */
    }
    setSession(nextSession);
    setLoggedOut(false);
    setLoginError("");
    toast.success(`مرحباً ${user.name}`);
  };

  if (loggedOut) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-card">
          <div className="mb-6 flex flex-col items-center text-center">
            <img src={img.logoDark} alt="أبو طه" className="h-16 w-auto" />
            <h1 className="mt-3 text-2xl font-extrabold">تسجيل الدخول للوحة الإدارة</h1>
            <p className="mt-1 text-sm text-muted-foreground">أدخل بيانات حسابك للمتابعة</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <label className="grid gap-1.5 text-sm font-bold">
              <span>البريد الإلكتروني</span>
              <input
                required
                type="email"
                dir="ltr"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@abutaha.com"
                className="h-11 w-full rounded-xl border border-border bg-background px-4 text-right text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              <span>كلمة المرور</span>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border border-border bg-background px-4 pl-10 text-right text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  type="button"
                  aria-label={showPass ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            {loginError && <p role="alert" className="text-sm font-bold text-destructive">{loginError}</p>}
            <Button type="submit" variant="gold" className="h-11 w-full rounded-xl text-base">
              <Lock className="h-4 w-4" /> دخول
            </Button>
          </form>
          <div className="mt-5 border-t border-border pt-4 text-center">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-gold">
              <Store className="h-4 w-4" /> العودة للمتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const role = session.role;
  const pending = orders.filter((o) => o.status === "new").length;
  const rolePerms = role === "gm" ? null : settings.permissions[role];
  const canAccess = (mod: PermissionModule) => rolePerms === null || rolePerms.includes(mod);
  const items = nav.filter((n) => canAccess(n.module));
  const matchedNav = nav
    .filter((n) => (n.to === "/admin" ? path === "/admin" : path === n.to || path.startsWith(`${n.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  const allowed = matchedNav ? canAccess(matchedNav.module) : canAccess("dashboard");
  const initial = session.name.trim().charAt(0) || "م";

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
          <div className="m-3 space-y-1">
            <Link to="/" className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm hover:bg-sidebar-accent"><Store className="h-4 w-4" />العودة للمتجر</Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-destructive-foreground/90 transition hover:bg-destructive/80"
            >
              <LogOut className="h-4 w-4" />تسجيل الخروج
            </button>
          </div>
        </aside>
        {open && <button aria-label="إغلاق القائمة" className="fixed inset-0 z-40 bg-foreground/40 md:hidden" onClick={() => setOpen(false)} />}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:px-6">
            <button className="flex h-11 w-11 items-center justify-center md:hidden" aria-label="القائمة" onClick={() => setOpen(true)}><Menu /></button>
            <div className="relative hidden max-w-sm flex-1 sm:block"><input placeholder="بحث في النظام..." aria-label="بحث في النظام" className="h-10 w-full rounded-full border border-border bg-card px-4 pl-10 text-sm outline-none" /><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /></div>
            <div className="mr-auto flex items-center gap-3">
              <Link to="/admin/orders" aria-label={`${pending} طلبات جديدة`} className="relative"><Bell className="h-6 w-6 text-brown" />{pending > 0 && <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">{pending}</span>}</Link>
              <div className="flex items-center gap-2 border-r border-border pr-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brown-grad font-bold text-brown-foreground">{initial}</span>
                <div className="text-sm leading-tight">
                  <b className="block">{session.name}</b>
                  <span className="text-xs text-muted-foreground">{roleLabels[role]}</span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="h-9 rounded-xl border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">تسجيل الخروج</span>
              </Button>
            </div>
          </header>
          <main className="p-4 md:p-6">
            {allowed ? (
              <Outlet />
            ) : (
              <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
                <b className="text-lg">🔒 لا تملك صلاحية الوصول لهذه الصفحة</b>
                <p className="mt-1 text-sm text-muted-foreground">صلاحيتك الحالية: {roleLabels[role]}</p>
                <div className="mt-5 flex justify-center gap-2">
                  <Button asChild variant="gold" className="h-10 rounded-xl">
                    <Link to="/admin">العودة للرئيسية</Link>
                  </Button>
                  <Button asChild variant="outline" className="h-10 rounded-xl">
                    <Link to="/">الذهاب للمتجر</Link>
                  </Button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </RoleCtx.Provider>
  );
}
