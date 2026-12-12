import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Heart, LogOut, MapPin, Package, RotateCcw, Star, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/site/Shared";
import { ProductCard } from "@/components/site/ProductCard";
import { statusLabels } from "@/lib/data";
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
type Tab = "orders" | "addresses" | "favorites" | "profile";
const tabs: { id: Tab; label: string; icon: typeof User }[] = [
  { id: "orders", label: "طلباتي", icon: Package },
  { id: "addresses", label: "عناويني", icon: MapPin },
  { id: "favorites", label: "المفضلة", icon: Heart },
  { id: "profile", label: "الملف الشخصي", icon: User },
];

function Account() {
  const { user, logout } = useStore();
  const [tab, setTab] = useState<Tab>("orders");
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
            </button>
          ))}
          <button onClick={() => { logout(); toast.success("تم تسجيل الخروج"); }} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-semibold text-destructive hover:bg-secondary/60"><LogOut className="h-5 w-5" /> تسجيل الخروج</button>
        </nav>
      </aside>
      <section>
        {tab === "orders" && <Orders />}
        {tab === "addresses" && <Addresses />}
        {tab === "favorites" && <Favorites />}
        {tab === "profile" && <Profile />}
      </section>
    </div>
  );
}

function AuthForm() {
  const { login } = useStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^01\d{9}$/.test(f.phone)) return setErr("رقم الموبايل يجب أن يكون 11 رقماً ويبدأ بـ 01");
    if (f.password.length < 6) return setErr("كلمة المرور 6 أحرف على الأقل");
    if (mode === "register" && f.name.trim().length < 2) return setErr("اكتب الاسم بالكامل");
    login({ name: f.name.trim() || "عميل أبو طه", phone: f.phone, email: f.email });
    toast.success(mode === "login" ? "أهلاً بك من جديد" : "تم إنشاء حسابك بنجاح");
  };
  return (
    <div className="container-site py-12">
      <form onSubmit={submit} className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="grid grid-cols-2 rounded-xl bg-secondary p-1">
          {(["login", "register"] as const).map((m) => (
            <button type="button" key={m} onClick={() => { setMode(m); setErr(""); }} className={`h-11 rounded-lg font-bold ${mode === m ? "bg-card text-brown shadow-card" : "text-muted-foreground"}`}>{m === "login" ? "تسجيل الدخول" : "حساب جديد"}</button>
          ))}
        </div>
        {mode === "register" && <label className="block text-sm font-semibold">الاسم<input className={`${input} mt-1`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>}
        <label className="block text-sm font-semibold">رقم الموبايل<input dir="ltr" inputMode="tel" className={`${input} mt-1 text-right`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="01xxxxxxxxx" /></label>
        {mode === "register" && <label className="block text-sm font-semibold">البريد الإلكتروني (اختياري)<input type="email" className={`${input} mt-1`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>}
        <label className="block text-sm font-semibold">كلمة المرور<input type="password" className={`${input} mt-1`} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {err && <p role="alert" className="text-sm font-semibold text-destructive">⚠ {err}</p>}
        <Button type="submit" variant="gold" className="h-12 w-full text-base">{mode === "login" ? "دخول" : "إنشاء الحساب"}</Button>
      </form>
    </div>
  );
}

function Orders() {
  const { orders, visibleProducts: products, addToCart } = useStore();
  const mine = orders.filter((o) => o.history[0]?.by === "العميل");
  const reorder = (id: string) => {
    const o = orders.find((x) => x.id === id)!;
    let skipped = 0;
    o.items.forEach((i) => {
      const p = products.find((x) => x.id === i.productId);
      if (!p || p.stock <= 0) { skipped++; return; }
      addToCart({ ...i, unitPrice: i.variant === p.unit ? p.price : i.unitPrice });
    });
    toast[skipped ? "warning" : "success"](skipped ? `تمت إضافة المتاح فقط — ${skipped} منتج غير متوفر حالياً` : "تمت إضافة الطلب إلى السلة بالأسعار الحالية");
  };
  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">طلباتي</h1>
      {mine.length === 0 ? (
        <Empty icon={Package} text="لا توجد طلبات بعد." />
      ) : (
        <ul className="space-y-4">{mine.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className="flex-1"><b className="text-lg">طلب #{o.id}</b><div className="text-sm text-muted-foreground">{new Date(o.createdAt).toLocaleString("ar-EG")} — {o.items.length} منتج</div></div>
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-brown">{statusLabels[o.status]}</span>
            <Price value={o.total} />
            <Button asChild variant="cream" size="sm" className="h-10"><Link to="/orders/$id" params={{ id: o.id }}>تتبع</Link></Button>
            <Button variant="gold" size="sm" className="h-10" onClick={() => reorder(o.id)}><RotateCcw /> إعادة الطلب</Button>
          </li>
        ))}</ul>
      )}
    </>
  );
}

function Addresses() {
  const { addresses, addAddress, removeAddress, setDefaultAddress } = useStore();
  const [f, setF] = useState({ label: "المنزل", area: "", details: "" });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.area.trim() || !f.details.trim()) { toast.error("اكتب المنطقة والعنوان بالتفصيل"); return; }
    addAddress(f); setF({ label: "المنزل", area: "", details: "" }); toast.success("تم حفظ العنوان");
  };
  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">عناويني</h1>
      {addresses.length === 0 ? <Empty icon={MapPin} text="لم تحفظ أي عنوان بعد." /> : (
        <ul className="mb-6 grid gap-4 md:grid-cols-2">{addresses.map((a) => (
          <li key={a.id} className={`rounded-2xl border bg-card p-5 shadow-card ${a.isDefault ? "border-gold" : "border-border"}`}>
            <div className="mb-2 flex items-center gap-2"><MapPin className="h-5 w-5 text-gold" /><b>{a.label}</b>{a.isDefault && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-brown">★ الافتراضي</span>}</div>
            <p className="text-sm text-muted-foreground">{a.area} — {a.details}</p>
            <div className="mt-3 flex gap-2">
              {!a.isDefault && <Button variant="cream" size="sm" className="h-10" onClick={() => setDefaultAddress(a.id)}><Star /> اجعله الافتراضي</Button>}
              <Button variant="outline" size="sm" className="h-10 text-destructive" onClick={() => removeAddress(a.id)}><Trash2 /> حذف</Button>
            </div>
          </li>
        ))}</ul>
      )}
      <form onSubmit={add} className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-5 shadow-card md:grid-cols-3">
        <b className="md:col-span-3">إضافة عنوان جديد</b>
        <select className={input} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })}><option>المنزل</option><option>العمل</option><option>أخرى</option></select>
        <input className={input} placeholder="المنطقة (مثال: مدينة نصر)" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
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
  const { user, login } = useStore();
  const [f, setF] = useState(user!);
  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">الملف الشخصي</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (!/^01\d{9}$/.test(f.phone)) { toast.error("رقم الموبايل غير صحيح"); return; } login(f); toast.success("تم حفظ البيانات"); }} className="grid max-w-xl gap-4 rounded-2xl border border-border bg-card p-6 shadow-card">
        <label className="text-sm font-semibold">الاسم<input className={`${input} mt-1`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="text-sm font-semibold">رقم الموبايل<input dir="ltr" className={`${input} mt-1 text-right`} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label className="text-sm font-semibold">البريد الإلكتروني<input type="email" className={`${input} mt-1`} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <Button type="submit" variant="gold" className="h-12">حفظ التغييرات</Button>
      </form>
    </>
  );
}

function Empty({ icon: Icon, text }: { icon: typeof User; text: string }) {
  return <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card"><Icon className="mx-auto h-12 w-12 text-gold" /><p className="mt-3 text-muted-foreground">{text}</p></div>;
}
