import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { BarChart3, Bell, Boxes, Copy, Eye, EyeOff, FolderTree, Gift, Home, Images, KeyRound, Lock, LogOut, Mail, MapPin, Menu, Package, Search, Settings, ShieldCheck, ShoppingCart, Store, Users } from "lucide-react";
import { createContext, useContext, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiProblemError, isNetworkError, onSessionExpired } from "@/lib/api/client";
import { staffAuth, type StaffPermission } from "@/lib/api/auth";
import { img } from "@/lib/images";
import { useSettings, type PermissionModule } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";

export type Role = "gm" | "branch" | "orders" | "content";
export const roleLabels: Record<Role, string> = { gm: "المدير العام", branch: "مدير فرع", orders: "موظف الطلبات", content: "مسؤول المحتوى" };
const RoleCtx = createContext<Role>("gm");
export const useRole = () => useContext(RoleCtx);

const LOGGED_OUT_KEY = "abutaha-admin-logged-out-v1";

type AdminSession = {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions?: StaffPermission[];
  mfaEnabled?: boolean;
  offline?: boolean;
};

type AuthStep =
  | { kind: "login" }
  | { kind: "forgot" }
  | { kind: "mfa_verify"; mfaToken: string }
  | { kind: "mfa_enroll"; secret: string; otpauthUri: string; recoveryCodes?: string[] };

const nav: { to: string; label: string; icon: typeof Home; module: StaffPermission }[] = [
  { to: "/admin", label: "الرئيسية", icon: Home, module: "dashboard" },
  { to: "/admin/orders", label: "الطلبات", icon: ShoppingCart, module: "orders" },
  { to: "/admin/products", label: "المنتجات", icon: Package, module: "products" },
  { to: "/admin/categories", label: "الأقسام والمجموعات", icon: FolderTree, module: "products" },
  { to: "/admin/inventory", label: "المخزون", icon: Boxes, module: "inventory" },
  { to: "/admin/branches", label: "الفروع", icon: MapPin, module: "branches" },
  { to: "/admin/customers", label: "العملاء", icon: Users, module: "customers" },
  { to: "/admin/messages", label: "الرسائل", icon: Mail, module: "customers" },
  { to: "/admin/offers", label: "العروض", icon: Gift, module: "offers" },
  { to: "/admin/hero", label: "السلايدر", icon: Images, module: "hero" },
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
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") });
  const isStandaloneSetPassword = path === "/admin/set-password";
  const { orders, products, customers } = useStore();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggedOut, setLoggedOut] = useState(false);
  const [authStep, setAuthStep] = useState<AuthStep>({ kind: "login" });
  const [session, setSession] = useState<AdminSession>({
    id: "u-gm",
    name: "مدير النظام",
    email: "admin@abutaha.com",
    role: "gm",
    offline: true,
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Attempt silent refresh from HttpOnly staff_rt cookie on mount
  useEffect(() => {
    if (isStandaloneSetPassword) {
      setCheckingSession(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        if (sessionStorage.getItem(LOGGED_OUT_KEY) === "1") {
          if (!cancelled) setLoggedOut(true);
          return;
        }
        const token = await staffAuth.refresh();
        if (token) {
          const me = await staffAuth.me();
          if (!cancelled) {
            setSession({
              id: me.user.id,
              name: me.user.name,
              email: me.user.email,
              role: me.user.role,
              permissions: me.permissions,
              mfaEnabled: me.mfaEnabled,
              offline: false,
            });
            setLoggedOut(false);
            window.dispatchEvent(new Event("abutaha-staff-ready"));
          }
          return;
        }
        // No cookie session: test if backend is reachable; if so, require real login.
        try {
          await staffAuth.me();
        } catch (err) {
          if (!cancelled) {
            if (isNetworkError(err)) {
              // Offline frontend mode
              setLoggedOut(false);
            } else {
              setLoggedOut(true);
            }
          }
        }
      } catch {
        if (!cancelled) setLoggedOut(false);
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    })();

    const unsub = onSessionExpired("staff", () => {
      setLoggedOut(true);
      setAuthStep({ kind: "login" });
      toast.error("انتهت جلستك، يرجى تسجيل الدخول مرة أخرى");
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [isStandaloneSetPassword]);

  if (isStandaloneSetPassword) {
    return <Outlet />;
  }

  const handleLogout = async () => {
    setBusy(true);
    try {
      await staffAuth.logout();
    } catch {
      /* ignore network errors on logout */
    } finally {
      setBusy(false);
    }
    try {
      sessionStorage.setItem(LOGGED_OUT_KEY, "1");
    } catch {
      /* ignore */
    }
    setLoggedOut(true);
    setAuthStep({ kind: "login" });
    setEmail("");
    setPassword("");
    setMfaCode("");
    setLoginError("");
    toast.success("تم تسجيل الخروج بنجاح");
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const res = await staffAuth.login(email, password);
      if (res.mfaRequired && res.mfaToken) {
        setAuthStep({ kind: "mfa_verify", mfaToken: res.mfaToken });
        setMfaCode("");
        return;
      }
      if (res.mfaEnrollmentRequired) {
        const enrolled = await staffAuth.enrollMfa();
        setAuthStep({ kind: "mfa_enroll", secret: enrolled.secret, otpauthUri: enrolled.otpauthUri });
        setMfaCode("");
        return;
      }
      const me = await staffAuth.me();
      try {
        sessionStorage.removeItem(LOGGED_OUT_KEY);
      } catch {
        /* ignore */
      }
      setSession({
        id: me.user.id,
        name: me.user.name,
        email: me.user.email,
        role: me.user.role,
        permissions: me.permissions,
        mfaEnabled: me.mfaEnabled,
        offline: false,
      });
      setLoggedOut(false);
      window.dispatchEvent(new Event("abutaha-staff-ready"));
      toast.success(`مرحباً ${me.user.name}`);
    } catch (err) {
      if (isNetworkError(err)) {
        // Offline local-only fallback when backend isn't running
        const targetEmail = email.trim().toLowerCase();
        const user = settings.users.find((u) => u.email.toLowerCase() === targetEmail);
        if (!user) {
          setLoginError("البريد الإلكتروني غير مسجل (وضع عدم الاتصال)");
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
        try {
          sessionStorage.removeItem(LOGGED_OUT_KEY);
        } catch {
          /* ignore */
        }
        setSession({ id: user.id, name: user.name, email: user.email, role: user.role, offline: true });
        setLoggedOut(false);
        toast.success(`مرحباً ${user.name} (وضع عدم الاتصال)`);
      } else {
        setLoginError(err instanceof ApiProblemError ? err.messageAr : "تعذر تسجيل الدخول");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMfaVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (authStep.kind !== "mfa_verify") return;
    setLoginError("");
    setBusy(true);
    try {
      await staffAuth.verifyMfa(authStep.mfaToken, mfaCode);
      const me = await staffAuth.me();
      try {
        sessionStorage.removeItem(LOGGED_OUT_KEY);
      } catch {
        /* ignore */
      }
      setSession({
        id: me.user.id,
        name: me.user.name,
        email: me.user.email,
        role: me.user.role,
        permissions: me.permissions,
        mfaEnabled: me.mfaEnabled,
        offline: false,
      });
      setLoggedOut(false);
      setAuthStep({ kind: "login" });
      window.dispatchEvent(new Event("abutaha-staff-ready"));
      toast.success(`مرحباً ${me.user.name}`);
    } catch (err) {
      setLoginError(err instanceof ApiProblemError ? err.messageAr : "رمز التحقق غير صحيح");
    } finally {
      setBusy(false);
    }
  };

  const handleMfaConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (authStep.kind !== "mfa_enroll") return;
    setLoginError("");
    setBusy(true);
    try {
      const { recoveryCodes } = await staffAuth.confirmMfa(mfaCode);
      setAuthStep({ ...authStep, recoveryCodes });
      toast.success("تم تفعيل المصادقة الثنائية! احفظ رموز الاسترداد ثم سجّل الدخول.");
    } catch (err) {
      setLoginError(err instanceof ApiProblemError ? err.messageAr : "رمز التحقق غير صحيح");
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      await staffAuth.forgotPassword(email);
      toast.success("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني");
      setAuthStep({ kind: "login" });
    } catch (err) {
      setLoginError(err instanceof ApiProblemError ? err.messageAr : "تعذر إرسال الرابط");
    } finally {
      setBusy(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-sm font-bold text-muted-foreground">
        جارٍ التحقق من الجلسة...
      </div>
    );
  }

  if (loggedOut) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-card">
          <div className="mb-6 flex flex-col items-center text-center">
            <img src={img.logoDark} alt="أبو طه" className="h-16 w-auto" />
            <h1 className="mt-3 text-2xl font-extrabold">
              {authStep.kind === "mfa_verify"
                ? "التحقق بخطوتين (MFA)"
                : authStep.kind === "mfa_enroll"
                  ? "تفعيل المصادقة الثنائية"
                  : authStep.kind === "forgot"
                    ? "استعادة كلمة المرور"
                    : "تسجيل الدخول للوحة الإدارة"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {authStep.kind === "mfa_verify"
                ? "أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة"
                : authStep.kind === "mfa_enroll"
                  ? "يجب تفعيل المصادقة الثنائية لحساب المدير العام"
                  : authStep.kind === "forgot"
                    ? "أدخل بريدك الإلكتروني لإرسال رابط إعادة التعيين"
                    : "أدخل بيانات حسابك للمتابعة"}
            </p>
          </div>

          {authStep.kind === "login" && (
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
                    required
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
              <div className="text-left">
                <button
                  type="button"
                  onClick={() => { setLoginError(""); setAuthStep({ kind: "forgot" }); }}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              {loginError && <p role="alert" className="text-sm font-bold text-destructive">{loginError}</p>}
              <Button type="submit" variant="gold" disabled={busy} className="h-11 w-full rounded-xl text-base">
                <Lock className="h-4 w-4" /> {busy ? "جارٍ الدخول..." : "دخول"}
              </Button>
            </form>
          )}

          {authStep.kind === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <label className="grid gap-1.5 text-sm font-bold">
                <span>البريد الإلكتروني</span>
                <input
                  required
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@abutaha.com"
                  className="h-11 w-full rounded-xl border border-border bg-background px-4 text-right text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              {loginError && <p role="alert" className="text-sm font-bold text-destructive">{loginError}</p>}
              <Button type="submit" variant="gold" disabled={busy} className="h-11 w-full rounded-xl text-base">
                <KeyRound className="h-4 w-4" /> {busy ? "جارٍ الإرسال..." : "إرسال رابط التعيين"}
              </Button>
              <Button type="button" variant="outline" className="h-10 w-full rounded-xl" onClick={() => { setLoginError(""); setAuthStep({ kind: "login" }); }}>
                العودة لتسجيل الدخول
              </Button>
            </form>
          )}

          {authStep.kind === "mfa_verify" && (
            <form onSubmit={handleMfaVerify} className="space-y-4">
              <label className="grid gap-1.5 text-sm font-bold">
                <span>رمز التحقق (أو رمز الاسترداد)</span>
                <input
                  required
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  className="h-11 w-full rounded-xl border border-border bg-background px-4 text-center text-lg font-extrabold tracking-widest outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              {loginError && <p role="alert" className="text-sm font-bold text-destructive">{loginError}</p>}
              <Button type="submit" variant="gold" disabled={busy} className="h-11 w-full rounded-xl text-base">
                <ShieldCheck className="h-4 w-4" /> {busy ? "جارٍ التحقق..." : "تأكيد الدخول"}
              </Button>
              <Button type="button" variant="outline" className="h-10 w-full rounded-xl" onClick={() => { setLoginError(""); setAuthStep({ kind: "login" }); }}>
                إلغاء
              </Button>
            </form>
          )}

          {authStep.kind === "mfa_enroll" && (
            authStep.recoveryCodes ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-gold/40 bg-secondary/50 p-4 text-sm">
                  <p className="font-bold text-brown-deep">احفظ رموز الاسترداد التالية في مكان آمن (تظهر مرة واحدة فقط):</p>
                  <div dir="ltr" className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
                    {authStep.recoveryCodes.map((c) => (
                      <div key={c} className="rounded-lg border border-border bg-card px-2 py-1.5 text-center font-bold">{c}</div>
                    ))}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="gold"
                  className="h-11 w-full rounded-xl"
                  onClick={() => {
                    setPassword("");
                    setMfaCode("");
                    setAuthStep({ kind: "login" });
                  }}
                >
                  متابعة لتسجيل الدخول
                </Button>
              </div>
            ) : (
              <form onSubmit={handleMfaConfirm} className="space-y-4">
                <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs">
                  <div className="font-bold">المفتاح السري لتطبيق المصادقة:</div>
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-card p-2 font-mono" dir="ltr">
                    <span className="truncate">{authStep.secret}</span>
                    <button
                      type="button"
                      aria-label="نسخ المفتاح"
                      onClick={() => { navigator.clipboard?.writeText(authStep.secret); toast.success("تم نسخ المفتاح"); }}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <label className="grid gap-1.5 text-sm font-bold">
                  <span>أدخل الرمز من تطبيق المصادقة</span>
                  <input
                    required
                    dir="ltr"
                    inputMode="numeric"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456"
                    className="h-11 w-full rounded-xl border border-border bg-background px-4 text-center text-lg font-extrabold tracking-widest outline-none focus:ring-2 focus:ring-ring"
                  />
                </label>
                {loginError && <p role="alert" className="text-sm font-bold text-destructive">{loginError}</p>}
                <Button type="submit" variant="gold" disabled={busy} className="h-11 w-full rounded-xl text-base">
                  <ShieldCheck className="h-4 w-4" /> {busy ? "جارٍ التفعيل..." : "تفعيل المصادقة"}
                </Button>
              </form>
            )
          )}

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
  const backendPerms = session.permissions;
  const offlinePerms = role === "gm" ? null : settings.permissions[role];
  const canAccess = (mod: StaffPermission) => {
    if (backendPerms) return backendPerms.includes(mod);
    if (offlinePerms === null) return true;
    const mapped: PermissionModule = mod === "hero" ? "offers" : mod === "users" || mod === "audit" ? "settings" : mod;
    return offlinePerms.includes(mapped);
  };
  const items = nav.filter((n) => canAccess(n.module));
  const matchedNav = nav
    .filter((n) => (n.to === "/admin" ? path === "/admin" : path === n.to || path.startsWith(`${n.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  const allowed = matchedNav ? canAccess(matchedNav.module) : canAccess("dashboard");
  const initial = session.name.trim().charAt(0) || "م";

  return (
    <RoleCtx.Provider value={role}>
      <div className="flex min-h-screen bg-background">
        <aside className={cn("fixed inset-y-0 right-0 z-50 w-64 shrink-0 flex-col border-l border-sidebar-border/60 bg-sidebar text-sidebar-foreground shadow-xl transition-transform md:sticky md:top-0 md:flex md:h-screen md:translate-x-0", open ? "flex translate-x-0" : "hidden translate-x-full")}>
          <div className="flex flex-col items-center gap-1.5 border-b border-sidebar-border/60 px-4 py-5">
            <img src={img.logoDark} alt="أبو طه" className="h-14 w-auto drop-shadow-sm" />
            <span className="text-base font-extrabold tracking-tight text-sidebar-foreground">لوحة الإدارة</span>
            <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold-light">
              إدارة المتجر والطلبات
            </span>
          </div>
          <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
            {items.map((n) => {
              const active = n.to === "/admin" ? path === "/admin" : path.startsWith(n.to);
              const badgeCount = n.to === "/admin/orders" && pending > 0 ? pending : 0;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all",
                    active
                      ? "bg-gold-grad text-brown-deep shadow-gold ring-1 ring-gold/40"
                      : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <n.icon className={cn("h-4 w-4 shrink-0 transition-transform group-hover:scale-105", active ? "text-brown-deep" : "text-gold-light/85")} />
                    <span>{n.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-extrabold",
                        active ? "bg-brown-deep/15 text-brown-deep" : "bg-destructive text-destructive-foreground",
                      )}
                    >
                      {badgeCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="space-y-1.5 border-t border-sidebar-border/60 p-3">
            <Link to="/" className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-sidebar-foreground/85 transition hover:bg-sidebar-accent hover:text-sidebar-foreground">
              <Store className="h-4 w-4 text-gold-light/85" />
              العودة للمتجر
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-destructive-foreground/90 transition hover:bg-destructive/80"
            >
              <LogOut className="h-4 w-4" />
              تسجيل الخروج
            </button>
          </div>
        </aside>
        {open && <button aria-label="إغلاق القائمة" className="fixed inset-0 z-40 bg-foreground/40 backdrop-blur-[1px] md:hidden" onClick={() => setOpen(false)} />}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border/80 bg-background/95 px-4 py-3 shadow-xs backdrop-blur md:px-6">
            <button className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card md:hidden" aria-label="القائمة" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="h-2 w-2 rounded-full bg-gold" />
              <span className="text-sm font-extrabold text-foreground">{matchedNav?.label ?? "لوحة الإدارة"}</span>
            </div>
            <div className="relative hidden max-w-xs flex-1 md:block mr-4">
              <input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                placeholder="بحث في النظام..."
                aria-label="بحث في النظام"
                className="h-10 w-full rounded-xl border border-border bg-card px-4 pl-10 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
              />
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              {searchFocused && globalQuery.trim().length > 0 && (() => {
                const term = globalQuery.trim().toLowerCase();
                const pageHits = items.filter((it) => it.label.toLowerCase().includes(term)).slice(0, 4);
                const orderHits = orders.filter((o) => o.id.toLowerCase().includes(term) || o.customer.toLowerCase().includes(term) || o.phone.includes(term)).slice(0, 3);
                const productHits = products.filter((p) => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)).slice(0, 3);
                const customerHits = customers.filter((c) => c.name.toLowerCase().includes(term) || c.phone.includes(term)).slice(0, 3);
                const hasAny = pageHits.length + orderHits.length + productHits.length + customerHits.length > 0;
                return (
                  <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl">
                    {!hasAny ? (
                      <p className="p-3 text-center text-xs text-muted-foreground">لا توجد نتائج مطابقة</p>
                    ) : (
                      <div className="max-h-80 space-y-1 overflow-y-auto text-xs">
                        {pageHits.map((p) => (
                          <button key={p.to} type="button" onMouseDown={() => { setGlobalQuery(""); void navigate({ to: p.to }); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right hover:bg-secondary">
                            <b>{p.label}</b><span className="text-muted-foreground">صفحة</span>
                          </button>
                        ))}
                        {orderHits.map((o) => (
                          <button key={o.id} type="button" onMouseDown={() => { setGlobalQuery(""); void navigate({ to: "/admin/orders/$id", params: { id: o.id } }); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right hover:bg-secondary">
                            <span><b>#{o.id}</b> — {o.customer}</span><span className="text-gold">طلب</span>
                          </button>
                        ))}
                        {productHits.map((p) => (
                          <button key={p.id} type="button" onMouseDown={() => { setGlobalQuery(""); void navigate({ to: "/admin/products" }); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right hover:bg-secondary">
                            <span><b>{p.name}</b></span><span className="text-muted-foreground">منتج</span>
                          </button>
                        ))}
                        {customerHits.map((c) => (
                          <button key={c.id} type="button" onMouseDown={() => { setGlobalQuery(""); void navigate({ to: "/admin/customers" }); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right hover:bg-secondary">
                            <span><b>{c.name}</b> — {c.phone}</span><span className="text-muted-foreground">عميل</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            <div className="mr-auto flex items-center gap-3">
              <Link to="/admin/orders" aria-label={`${pending} طلبات جديدة`} className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card transition hover:border-gold/50">
                <Bell className="h-5 w-5 text-brown" />
                {pending > 0 && <span className="absolute -left-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{pending}</span>}
              </Link>
              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-1.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brown-grad text-xs font-extrabold text-brown-foreground ring-2 ring-gold/30">{initial}</span>
                <div className="text-xs leading-tight">
                  <b className="block text-sm text-foreground">{session.name}</b>
                  <span className="text-[11px] text-muted-foreground">{roleLabels[role]}</span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={handleLogout}
                className="h-10 rounded-xl border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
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
