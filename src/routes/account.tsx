import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, CheckCheck, Eye, EyeOff, Heart, LogOut, MapPin, Package, RotateCcw, Star, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/site/Shared";
import { ProductCard } from "@/components/site/ProductCard";
import { ApiProblemError, fromMinor, getAccessToken, isNetworkError, onSessionExpired } from "@/lib/api/client";
import { accountApi, type CustomerAddress, type CustomerNotification, type MyOrderSummary } from "@/lib/api/account";
import { customerAuth } from "@/lib/api/auth";
import { storefrontApi, type ApiDeliveryZone } from "@/lib/api/storefront";
import { onWsInvalidate } from "@/lib/api/ws";
import { statusLabels, type OrderStatus } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "حسابي | أبو طه للحلويات" },
      { name: "description", content: "سجّل الدخول لمتابعة طلباتك وعناوينك ومفضلتك في أبو طه للحلويات." },
      { property: "og:title", content: "حسابي | أبو طه" },
      { property: "og:description", content: "طلباتك وعناوينك ومفضلتك وملفك الشخصي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Account,
});

const input = "h-11 w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus:border-gold";
type Tab = "orders" | "notifications" | "addresses" | "favorites" | "profile";
const tabs: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "orders", label: "طلباتي", icon: Package },
  { id: "notifications", label: "الإشعارات", icon: Bell },
  { id: "addresses", label: "عناويني", icon: MapPin },
  { id: "favorites", label: "المفضلة", icon: Heart },
  { id: "profile", label: "الملف الشخصي", icon: User },
];

const CUSTOMER_LOGGED_OUT_KEY = "abutaha-customer-logged-out-v1";

function Account() {
  const { user, login, logout } = useStore();
  const [tab, setTab] = useState<Tab>("orders");
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user || !getAccessToken("customer")) {
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    const refreshCount = () => {
      accountApi
        .getUnreadNotificationsCount()
        .then((res) => { if (!cancelled) setUnreadCount(res.count ?? 0); })
        .catch(() => {});
    };
    refreshCount();
    const unsub = onWsInvalidate(["notifications"], refreshCount);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [user?.phone]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (sessionStorage.getItem(CUSTOMER_LOGGED_OUT_KEY) === "1") return;
        const token = await customerAuth.refresh();
        if (token) {
          const me = await customerAuth.getMe();
          if (!cancelled) {
            login({ name: me.name, phone: me.phone, email: me.email ?? "" });
            window.dispatchEvent(new Event("abutaha-customer-ready"));
          }
        }
      } catch {
        /* ignore if offline or unauthenticated */
      }
    })();

    const unsub = onSessionExpired("customer", () => {
      logout();
      toast.error("انتهت جلستك، يرجى تسجيل الدخول مرة أخرى");
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  if (!user) return <AuthForm />;
  return (
    <div className="container-site grid gap-6 py-10 lg:grid-cols-[260px_1fr]">
      <aside className="h-fit rounded-2xl border border-border bg-card p-4 shadow-card">
        <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-gold-grad text-lg font-bold text-primary-foreground">{user.name.charAt(0)}</span>
          <div><b>{user.name}</b><div className="text-sm text-muted-foreground" dir="ltr">{user.phone}</div></div>
        </div>
        <nav className="flex gap-2 overflow-x-auto lg:flex-col">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-semibold ${tab === t.id ? "bg-secondary text-brown" : "hover:bg-secondary/60"}`}>
              <t.icon className="h-5 w-5 text-gold" /> {t.label}
              {t.id === "notifications" && unreadCount > 0 && (
                <span className="mr-auto rounded-full bg-gold px-2 py-0.5 text-xs font-extrabold text-brown-deep">{unreadCount}</span>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={async () => {
              try {
                await customerAuth.logout();
              } finally {
                try { sessionStorage.setItem(CUSTOMER_LOGGED_OUT_KEY, "1"); } catch { /* ignore */ }
                logout();
                toast.success("تم تسجيل الخروج");
              }
            }}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-semibold text-destructive hover:bg-secondary/60"
          >
            <LogOut className="h-5 w-5" /> تسجيل الخروج
          </button>
        </nav>
      </aside>
      <section>
        {tab === "orders" && <Orders />}
        {tab === "notifications" && <NotificationsTab onUnreadChange={setUnreadCount} />}
        {tab === "addresses" && <Addresses />}
        {tab === "favorites" && <Favorites />}
        {tab === "profile" && <Profile />}
      </section>
    </div>
  );
}

function AuthForm() {
  const { login } = useStore();
  const [mode, setMode] = useState<"login" | "register" | "verify" | "forgot" | "reset">("login");
  const [loginType, setLoginType] = useState<"phone" | "email">("phone");
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", code: "" });
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const useEmailLogin = mode === "login" && loginType === "email";

    if (useEmailLogin) {
      if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) {
        return setErr("يرجى إدخال بريد إلكتروني صحيح");
      }
    } else if (!/^01[0125]\d{8}$/.test(f.phone.trim())) {
      return setErr("رقم الموبايل يجب أن يكون 11 رقماً مصرياً (010 / 011 / 012 / 015)");
    }

    if (mode === "forgot") {
      setBusy(true);
      try {
        await customerAuth.forgotPassword(f.phone);
        toast.success("تم إرسال رمز التحقق إلى رقم موبايلك");
        setMode("reset");
      } catch (error) {
        setErr(error instanceof ApiProblemError ? error.messageAr : "تعذر إرسال رمز التحقق");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === "verify" || mode === "reset") {
      if (!/^\d{6}$/.test(f.code.trim())) return setErr("أدخل رمز التحقق المكون من 6 أرقام");
      if (mode === "reset" && (f.password.length < 8 || f.password.length > 128)) {
        return setErr("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
      }
      setBusy(true);
      try {
        if (mode === "verify") {
          await customerAuth.verifyRegistration(f.phone, f.code);
          const me = await customerAuth.getMe();
          try { sessionStorage.removeItem(CUSTOMER_LOGGED_OUT_KEY); } catch { /* ignore */ }
          login({ name: me.name, phone: me.phone, email: me.email ?? "" });
          window.dispatchEvent(new Event("abutaha-customer-ready"));
          toast.success("تم تفعيل حسابك بنجاح");
        } else {
          await customerAuth.resetPassword(f.phone, f.code, f.password);
          toast.success("تم تغيير كلمة المرور، يمكنك تسجيل الدخول الآن");
          setMode("login");
        }
      } catch (error) {
        setErr(error instanceof ApiProblemError ? error.messageAr : "رمز التحقق غير صحيح");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (f.password.length < 8 || f.password.length > 128) {
      return setErr("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
    }
    if (mode === "register" && f.name.trim().length < 2) {
      return setErr("اكتب الاسم بالكامل");
    }

    setBusy(true);
    try {
      if (mode === "register") {
        await customerAuth.register({ name: f.name, phone: f.phone, email: f.email, password: f.password });
        toast.success("تم إرسال رمز تأكيد مكون من 6 أرقام إلى موبايلك");
        setMode("verify");
      } else if (useEmailLogin) {
        // Customer backend login only accepts { phone, password }; check if backend is reachable first.
        try {
          await fetch(`${import.meta.env?.["VITE_API_URL"] || "https://api-test.2-25-22-11.sslip.io"}/health/live`);
          setErr("الخادم يدعم تسجيل دخول العملاء برقم الموبايل فقط حالياً — اختر رقم الموبايل");
          return;
        } catch {
          try { sessionStorage.removeItem(CUSTOMER_LOGGED_OUT_KEY); } catch { /* ignore */ }
          login({ name: f.email.trim().split("@")[0] || "عميل أبو طه", phone: "", email: f.email.trim() });
          toast.success("أهلاً بك (وضع عدم الاتصال)");
        }
      } else {
        await customerAuth.login(f.phone, f.password);
        const me = await customerAuth.getMe();
        try { sessionStorage.removeItem(CUSTOMER_LOGGED_OUT_KEY); } catch { /* ignore */ }
        login({ name: me.name, phone: me.phone, email: me.email ?? "" });
        window.dispatchEvent(new Event("abutaha-customer-ready"));
        toast.success("أهلاً بك من جديد");
      }
    } catch (error) {
      if (isNetworkError(error)) {
        // Offline local fallback when backend isn't running
        try { sessionStorage.removeItem(CUSTOMER_LOGGED_OUT_KEY); } catch { /* ignore */ }
        login({ name: f.name.trim() || "عميل أبو طه", phone: f.phone.trim(), email: f.email.trim() });
        toast.success(mode === "login" ? "أهلاً بك (وضع عدم الاتصال)" : "تم إنشاء حسابك محلياً (وضع عدم الاتصال)");
      } else {
        setErr(error instanceof ApiProblemError ? error.messageAr : "تعذر تنفيذ العملية");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-site py-12">
      <form onSubmit={submit} className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card">
        {(mode === "login" || mode === "register") && (
          <div className="grid grid-cols-2 rounded-xl bg-secondary p-1">
            {(["login", "register"] as const).map((m) => (
              <button type="button" key={m} onClick={() => { setMode(m); setErr(""); }} className={`h-11 rounded-lg font-bold ${mode === m ? "bg-card text-brown shadow-card" : "text-muted-foreground"}`}>{m === "login" ? "تسجيل الدخول" : "حساب جديد"}</button>
            ))}
          </div>
        )}
        {mode === "verify" && <h2 className="text-center text-lg font-extrabold">تأكيد رقم الموبايل (OTP)</h2>}
        {mode === "forgot" && <h2 className="text-center text-lg font-extrabold">استعادة كلمة المرور</h2>}
        {mode === "reset" && <h2 className="text-center text-lg font-extrabold">تعيين كلمة مرور جديدة</h2>}

        {mode === "login" && (
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-muted-foreground">تسجيل الدخول بواسطة</span>
            <div className="grid grid-cols-2 rounded-xl border border-border bg-background p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => { setLoginType("phone"); setErr(""); }}
                className={`h-9 rounded-lg transition-colors ${loginType === "phone" ? "bg-gold-grad text-brown-deep shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                رقم الموبايل
              </button>
              <button
                type="button"
                onClick={() => { setLoginType("email"); setErr(""); }}
                className={`h-9 rounded-lg transition-colors ${loginType === "email" ? "bg-gold-grad text-brown-deep shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                البريد الإلكتروني
              </button>
            </div>
          </div>
        )}

        {mode === "register" && <label className="block text-sm font-semibold">الاسم<input className={`${input} mt-1`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>}
        {!(mode === "login" && loginType === "email") ? (
          <label className="block text-sm font-semibold">رقم الموبايل<input type="tel" dir="ltr" inputMode="numeric" autoComplete="tel-national" pattern="01[0125][0-9]{8}" maxLength={11} className={`${input} mt-1 text-right`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 11) })} placeholder="01xxxxxxxxx" /></label>
        ) : (
          <label className="block text-sm font-semibold">البريد الإلكتروني<input type="email" dir="ltr" autoComplete="email" className={`${input} mt-1 text-right`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@example.com" /></label>
        )}
        {mode === "register" && <label className="block text-sm font-semibold">البريد الإلكتروني (اختياري)<input type="email" dir="ltr" className={`${input} mt-1 text-right`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>}
        {(mode === "verify" || mode === "reset") && (
          <label className="block text-sm font-semibold">رمز التحقق (6 أرقام)<input dir="ltr" inputMode="numeric" maxLength={6} className={`${input} mt-1 text-center font-bold tracking-widest`} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="123456" /></label>
        )}
        {(mode === "login" || mode === "register" || mode === "reset") && (
          <label className="block text-sm font-semibold">
            كلمة المرور
            <div className="relative mt-1">
              <input
                type={showPass ? "text" : "password"}
                dir="ltr"
                className={`${input} pl-10 text-right`}
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
                placeholder="8 أحرف على الأقل"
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
        )}
        {mode === "login" && (
          <div className="text-left">
            <button type="button" onClick={() => { setErr(""); setMode("forgot"); }} className="text-xs font-bold text-primary hover:underline">نسيت كلمة المرور؟</button>
          </div>
        )}
        {err && <p role="alert" className="text-sm font-semibold text-destructive">⚠ {err}</p>}
        <Button type="submit" variant="gold" disabled={busy} className="h-12 w-full text-base">
          {busy
            ? "جارٍ المعالجة..."
            : mode === "login"
              ? "دخول"
              : mode === "register"
                ? "إنشاء الحساب"
                : mode === "verify"
                  ? "تأكيد الرمز"
                  : mode === "forgot"
                    ? "إرسال رمز التحقق"
                    : "حفظ كلمة المرور"}
        </Button>
        {(mode === "verify" || mode === "forgot" || mode === "reset") && (
          <Button type="button" variant="outline" className="h-10 w-full" onClick={() => { setErr(""); setMode("login"); }}>العودة لتسجيل الدخول</Button>
        )}
      </form>
    </div>
  );
}

function Orders() {
  const { orders, visibleProducts: products, addToCart } = useStore();
  const [apiOrders, setApiOrders] = useState<MyOrderSummary[] | null>(null);
  const isApiSession = Boolean(getAccessToken("customer"));

  useEffect(() => {
    if (!isApiSession) return;
    const load = () => {
      accountApi.listOrders().then((r) => setApiOrders(r.data)).catch(() => {});
    };
    load();
    return onWsInvalidate(["orders"], load);
  }, [isApiSession]);

  const mine = orders.filter((o) => o.history[0]?.by === "العميل");
  const reorderLocal = (id: string) => {
    const o = orders.find((x) => x.id === id)!;
    let skipped = 0;
    o.items.forEach((i) => {
      const p = products.find((x) => x.id === i.productId);
      if (!p || p.stock <= 0) { skipped++; return; }
      addToCart({ ...i, unitPrice: i.variant === p.unit ? p.price : i.unitPrice });
    });
    toast[skipped ? "warning" : "success"](skipped ? `تمت إضافة المتاح فقط — ${skipped} منتج غير متوفر حالياً` : "تمت إضافة الطلب إلى السلة بالأسعار الحالية");
  };

  const reorderApi = async (orderNumber: string) => {
    try {
      const res = await accountApi.reorder(orderNumber);
      for (const item of res.items) {
        const p = products.find((x) => x.id === item.productId);
        if (!p) continue;
        addToCart({
          productId: p.id,
          name: p.name,
          image: p.image,
          variant: p.unit,
          unitPrice: p.price,
          qty: item.qty,
          ...(item.sizeId ? { sizeId: item.sizeId } : {}),
          ...(item.weightId ? { weightId: item.weightId } : {}),
          ...(item.addonIds?.length ? { addonIds: item.addonIds } : {}),
        });
      }
      toast[res.skipped ? "warning" : "success"](
        res.skipped ? `تمت إضافة المتاح فقط — ${res.skipped} منتج غير متوفر` : "تمت إضافة الطلب إلى السلة",
      );
    } catch (err) {
      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر إعادة الطلب");
    }
  };

  const list = apiOrders
    ? apiOrders.map((o) => ({
        id: o.orderNumber,
        trackId: o.trackingToken ?? o.orderNumber,
        createdAt: o.createdAt,
        count: o.itemsCount,
        status: o.status as OrderStatus,
        total: fromMinor(o.totalMinor),
      }))
    : mine.map((o) => ({
        id: o.id,
        trackId: o.id,
        createdAt: o.createdAt,
        count: o.items.length,
        status: o.status,
        total: o.total,
      }));

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">طلباتي</h1>
      {list.length === 0 ? (
        <Empty icon={Package} text="لا توجد طلبات بعد." />
      ) : (
        <ul className="space-y-4">{list.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className="flex-1"><b className="text-lg">طلب #{o.id}</b><div className="text-sm text-muted-foreground">{new Date(o.createdAt).toLocaleString("en-GB")} — {o.count} منتج</div></div>
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-brown">{statusLabels[o.status] ?? o.status}</span>
            <Price value={o.total} />
            <Button asChild variant="cream" size="sm" className="h-10"><Link to="/orders/$id" params={{ id: o.trackId }}>تتبع</Link></Button>
            <Button variant="gold" size="sm" className="h-10" onClick={() => (apiOrders ? reorderApi(o.id) : reorderLocal(o.id))}><RotateCcw /> إعادة الطلب</Button>
          </li>
        ))}</ul>
      )}
    </>
  );
}

function Addresses() {
  const { addresses, addAddress, removeAddress, setDefaultAddress } = useStore();
  const [apiAddrs, setApiAddrs] = useState<CustomerAddress[] | null>(null);
  const [zones, setZones] = useState<ApiDeliveryZone[]>([]);
  const [f, setF] = useState({ label: "المنزل", area: "", zoneId: "", details: "" });
  const isApiSession = Boolean(getAccessToken("customer"));

  useEffect(() => {
    storefrontApi.getDeliveryZones().then((r) => setZones(r.data)).catch(() => {});
    if (!isApiSession) return;
    accountApi.listAddresses().then((r) => setApiAddrs(r.data)).catch(() => {});
  }, [isApiSession]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isApiSession && zones.length) {
      if (!f.zoneId || !f.details.trim()) { toast.error("اختر المنطقة واكتب العنوان بالتفصيل"); return; }
      try {
        const res = await accountApi.createAddress({ label: f.label, zoneId: f.zoneId, details: f.details.trim() });
        setApiAddrs((list) => [...(list ?? []), res.data]);
        setF({ label: "المنزل", area: "", zoneId: "", details: "" });
        toast.success("تم حفظ العنوان");
      } catch (err) {
        toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر حفظ العنوان");
      }
      return;
    }
    if (!f.area.trim() || !f.details.trim()) { toast.error("اكتب المنطقة والعنوان بالتفصيل"); return; }
    addAddress({ label: f.label, area: f.area, details: f.details });
    setF({ label: "المنزل", area: "", zoneId: "", details: "" });
    toast.success("تم حفظ العنوان");
  };

  const list = apiAddrs ?? addresses.map((a) => ({ ...a, zoneId: "", city: "", district: a.area }));

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">عناويني</h1>
      {list.length === 0 ? <Empty icon={MapPin} text="لم تحفظ أي عنوان بعد." /> : (
        <ul className="mb-6 grid gap-4 md:grid-cols-2">{list.map((a) => (
          <li key={a.id} className={`rounded-2xl border bg-card p-5 shadow-card ${a.isDefault ? "border-gold" : "border-border"}`}>
            <div className="mb-2 flex items-center gap-2"><MapPin className="h-5 w-5 text-gold" /><b>{a.label}</b>{a.isDefault && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-brown">★ الافتراضي</span>}</div>
            <p className="text-sm text-muted-foreground">{[a.city, a.district || ("area" in a ? a.area : "")].filter(Boolean).join(" - ")} — {a.details}</p>
            <div className="mt-3 flex gap-2">
              {!a.isDefault && (
                <Button
                  variant="cream"
                  size="sm"
                  className="h-10"
                  onClick={async () => {
                    if (apiAddrs) {
                      await accountApi.setDefaultAddress(a.id).catch(() => {});
                      setApiAddrs((cur) => cur?.map((x) => ({ ...x, isDefault: x.id === a.id })) ?? null);
                    } else {
                      setDefaultAddress(a.id);
                    }
                  }}
                >
                  <Star /> اجعله الافتراضي
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-10 text-destructive"
                onClick={async () => {
                  if (apiAddrs) {
                    await accountApi.deleteAddress(a.id).catch(() => {});
                    setApiAddrs((cur) => cur?.filter((x) => x.id !== a.id) ?? null);
                  } else {
                    removeAddress(a.id);
                  }
                }}
              >
                <Trash2 /> حذف
              </Button>
            </div>
          </li>
        ))}</ul>
      )}
      <form onSubmit={add} className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-5 shadow-card md:grid-cols-3">
        <b className="md:col-span-3">إضافة عنوان جديد</b>
        <select className={input} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })}><option>المنزل</option><option>العمل</option><option>أخرى</option></select>
        {isApiSession && zones.length ? (
          <select className={input} value={f.zoneId} onChange={(e) => setF({ ...f, zoneId: e.target.value })}>
            <option value="">اختر المنطقة</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.city} — {z.district}</option>)}
          </select>
        ) : (
          <input className={input} placeholder="المنطقة (مثال: مدينة نصر)" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
        )}
        <input className={input} placeholder="الشارع، العمارة، الدور" value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} />
        <Button type="submit" variant="gold" className="h-11 md:col-span-3">حفظ العنوان</Button>
      </form>
    </>
  );
}

function Favorites() {
  const { favorites, visibleProducts: products } = useStore();
  const list = products.filter((p) => favorites.includes(p.id));
  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">المفضلة</h1>
      {list.length === 0 ? <Empty icon={Heart} text="لا توجد منتجات في المفضلة." /> : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </>
  );
}

function Profile() {
  const { user, login, logout } = useStore();
  const [f, setF] = useState(user!);
  const [busy, setBusy] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneStep, setPhoneStep] = useState<"idle" | "verify">("idle");
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const hasApiSession = Boolean(getAccessToken("customer"));

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">الملف الشخصي</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (hasApiSession) {
            setBusy(true);
            try {
              const updated = await accountApi.updateProfile({ name: f.name.trim(), email: f.email.trim() || null });
              login({ name: updated.name, phone: updated.phone, email: updated.email ?? "" });
              toast.success("تم حفظ البيانات");
            } catch (err) {
              toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر حفظ البيانات");
            } finally {
              setBusy(false);
            }
            return;
          }
          if (!/^01\d{9}$/.test(f.phone)) { toast.error("رقم الموبايل غير صحيح"); return; }
          login(f);
          toast.success("تم حفظ البيانات");
        }}
        className="grid max-w-xl gap-4 rounded-2xl border border-border bg-card p-6 shadow-card"
      >
        <label className="text-sm font-semibold">الاسم<input className={`${input} mt-1`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="text-sm font-semibold">رقم الموبايل<input dir="ltr" disabled={hasApiSession} className={`${input} mt-1 text-right disabled:opacity-60`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="text-sm font-semibold">البريد الإلكتروني<input type="email" dir="ltr" className={`${input} mt-1 text-right`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <Button type="submit" variant="gold" disabled={busy} className="h-12">{busy ? "جارٍ الحفظ..." : "حفظ التغييرات"}</Button>
      </form>

      {hasApiSession && (
        <div className="mt-6 grid max-w-xl gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!/^01\d{9}$/.test(newPhone.trim())) {
                toast.error("أدخل رقم موبايل مصري صحيح");
                return;
              }
              setPhoneBusy(true);
              try {
                if (phoneStep === "idle") {
                  await accountApi.changePhone(newPhone.trim());
                  setPhoneStep("verify");
                  toast.success("تم إرسال رمز التحقق إلى الرقم الجديد");
                } else {
                  if (!phoneCode.trim()) {
                    toast.error("أدخل رمز التحقق");
                    return;
                  }
                  await accountApi.changePhone(newPhone.trim(), phoneCode.trim());
                  const me = await customerAuth.getMe();
                  login({ name: me.name, phone: me.phone, email: me.email ?? "" });
                  setF({ name: me.name, phone: me.phone, email: me.email ?? "" });
                  setNewPhone("");
                  setPhoneCode("");
                  setPhoneStep("idle");
                  toast.success("تم تحديث رقم الموبايل بنجاح");
                }
              } catch (err) {
                toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر تحديث رقم الموبايل");
              } finally {
                setPhoneBusy(false);
              }
            }}
            className="grid gap-3 rounded-2xl border border-border bg-card p-6 shadow-card"
          >
            <h2 className="text-lg font-extrabold">تغيير رقم الموبايل</h2>
            <label className="text-sm font-semibold">
              رقم الموبايل الجديد
              <input
                dir="ltr"
                inputMode="numeric"
                maxLength={11}
                disabled={phoneStep === "verify"}
                placeholder="01xxxxxxxxx"
                className={`${input} mt-1 text-right disabled:opacity-60`}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              />
            </label>
            {phoneStep === "verify" && (
              <label className="text-sm font-semibold">
                رمز التحقق
                <input
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="أدخل رمز التحقق"
                  className={`${input} mt-1 text-right`}
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value)}
                />
              </label>
            )}
            <div className="flex gap-2">
              <Button type="submit" variant="brown" disabled={phoneBusy} className="h-11 flex-1">
                {phoneBusy ? "جارٍ التنفيذ..." : phoneStep === "idle" ? "إرسال رمز التحقق" : "تأكيد تغيير الرقم"}
              </Button>
              {phoneStep === "verify" && (
                <Button type="button" variant="outline" className="h-11" onClick={() => { setPhoneStep("idle"); setPhoneCode(""); }}>
                  إلغاء
                </Button>
              )}
            </div>
          </form>

          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
            <h2 className="text-lg font-extrabold text-destructive">حذف الحساب</h2>
            <p className="mt-1 text-sm text-muted-foreground">سيتم حذف حسابك وإخفاء بياناتك الشخصية بشكل دائم ولا يمكن التراجع عن هذا الإجراء.</p>
            {!confirmDelete ? (
              <Button type="button" variant="outline" className="mt-4 h-10 border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" /> حذف حسابي
              </Button>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleteBusy}
                  className="h-10"
                  onClick={async () => {
                    setDeleteBusy(true);
                    try {
                      await accountApi.deleteAccount();
                      try { sessionStorage.setItem(CUSTOMER_LOGGED_OUT_KEY, "1"); } catch { /* ignore */ }
                      logout();
                      toast.success("تم حذف الحساب");
                    } catch (err) {
                      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر حذف الحساب");
                    } finally {
                      setDeleteBusy(false);
                    }
                  }}
                >
                  {deleteBusy ? "جارٍ الحذف..." : "تأكيد الحذف النهائي"}
                </Button>
                <Button type="button" variant="outline" className="h-10" onClick={() => setConfirmDelete(false)}>إلغاء</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function NotificationsTab({ onUnreadChange }: { onUnreadChange: (count: number) => void }) {
  const [items, setItems] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busyAll, setBusyAll] = useState(false);

  const load = async (onlyUnread = unreadOnly) => {
    if (!getAccessToken("customer")) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const [listRes, countRes] = await Promise.all([
        accountApi.listNotifications({ limit: 30, ...(onlyUnread ? { unread: true } : {}) }),
        accountApi.getUnreadNotificationsCount(),
      ]);
      setItems(listRes.data ?? []);
      onUnreadChange(countRes.count ?? 0);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    void load(unreadOnly);
    const unsub = onWsInvalidate(["notifications"], () => {
      void load(unreadOnly);
    });
    return () => unsub();
  }, [unreadOnly]);

  const markRead = async (n: CustomerNotification) => {
    if (n.readAt) return;
    try {
      const updated = await accountApi.markNotificationRead(n.id);
      setItems((cur) => cur.map((x) => (x.id === n.id ? updated : x)));
      const c = await accountApi.getUnreadNotificationsCount();
      onUnreadChange(c.count ?? 0);
    } catch {
      /* ignore */
    }
  };

  const markAll = async () => {
    setBusyAll(true);
    try {
      await accountApi.markAllNotificationsRead();
      setItems((cur) => cur.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
      onUnreadChange(0);
      toast.success("تم تحديد جميع الإشعارات كمقروءة");
    } catch (err) {
      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر تحديث الإشعارات");
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">الإشعارات</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant={!unreadOnly ? "gold" : "outline"} size="sm" onClick={() => setUnreadOnly(false)}>الكل</Button>
          <Button type="button" variant={unreadOnly ? "gold" : "outline"} size="sm" onClick={() => setUnreadOnly(true)}>غير المقروءة</Button>
          <Button type="button" variant="outline" size="sm" disabled={busyAll || !items.some((x) => !x.readAt)} onClick={markAll}>
            <CheckCheck className="h-4 w-4" /> تحديد الكل كمقروء
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-muted-foreground">جارٍ تحميل الإشعارات...</p>
      ) : !getAccessToken("customer") ? (
        <Empty icon={Bell} text="سجّل الدخول لعرض إشعارات طلباتك." />
      ) : items.length === 0 ? (
        <Empty icon={Bell} text={unreadOnly ? "لا توجد إشعارات غير مقروءة." : "لا توجد إشعارات بعد."} />
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li
              key={n.id}
              onClick={() => void markRead(n)}
              className={`cursor-pointer rounded-2xl border p-4 shadow-card transition ${
                n.readAt ? "border-border bg-card" : "border-gold/60 bg-secondary/40"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.readAt && <span className="h-2.5 w-2.5 rounded-full bg-gold" />}
                    <b className="text-base">{n.title}</b>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground" suppressHydrationWarning>
                  {new Date(n.createdAt).toLocaleString("en-GB")}
                </span>
              </div>
              {n.orderNumber && (
                <div className="mt-2 text-xs font-bold text-gold">طلب #{n.orderNumber}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof User; text: string }) {
  return <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card"><Icon className="mx-auto h-12 w-12 text-gold" /><p className="mt-3 text-muted-foreground">{text}</p></div>;
}
