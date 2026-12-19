import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Heart, Leaf, Share2, ShieldCheck, ShoppingCart, Star, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/site/ProductCard";
import { Price, QtyStepper } from "@/components/site/Shared";
import { mapApiProduct, storefrontApi } from "@/lib/api/storefront";
import { categories, getProduct, type Product } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/products/$id")({
  loader: async ({ params }) => {
    const local = getProduct(params.id);
    if (local) return { name: local.name, description: local.description };
    try {
      const remote = await storefrontApi.getProductBySlug(params.id);
      return { name: remote.name, description: remote.description };
    } catch {
      return null;
    }
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [
      { title: `${loaderData.name} | أبو طه للحلويات` },
      { name: "description", content: loaderData.description },
      { property: "og:title", content: `${loaderData.name} | أبو طه` },
      { property: "og:description", content: loaderData.description },
    ] : [{ title: "المنتج غير متوفر | أبو طه" }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: () => <div className="container-site py-20 text-center"><h1 className="text-2xl font-bold">المنتج غير موجود</h1><Link to="/products" search={{ q: undefined, cat: undefined }} className="mt-4 inline-block text-gold underline">العودة للمنتجات</Link></div>,
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const { visibleProducts } = useStore();
  if (!visibleProducts.some((p) => p.id === id || p.slug === id)) {
    return <div className="container-site py-20 text-center"><h1 className="text-2xl font-bold">المنتج غير متوفر حالياً</h1><Link to="/products" search={{ q: undefined, cat: undefined }} className="mt-4 inline-block text-gold underline">العودة للمنتجات</Link></div>;
  }
  return <VisibleProductPage />;
}

function VisibleProductPage() {
  const { id } = Route.useParams();
  const { visibleProducts: products, addToCart, favorites, toggleFavorite } = useStore();
  const navigate = useNavigate();
  const summary = products.find((x) => x.id === id || x.slug === id)!;
  const [detail, setDetail] = useState<Product | null>(null);
  const p = detail ?? summary;
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState(p.sizes?.[0]?.id);
  const [weight, setWeight] = useState(p.weights?.[0]);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setImgIdx(0);
    setAddons([]);
    const slugOrId = summary.slug ?? summary.id;
    storefrontApi
      .getProductBySlug(slugOrId)
      .then((res) => {
        if (cancelled) return;
        const mapped = mapApiProduct(res, summary.category);
        setDetail(mapped);
        setSize(mapped.sizes?.[0]?.id);
        setWeight(mapped.weights?.[0]);
      })
      .catch(() => {
        /* stay on summary/local product when offline */
      });
    return () => {
      cancelled = true;
    };
  }, [summary.id, summary.slug, summary.category]);

  const cat = categories.find((c) => c.id === p.category);
  const base = p.sizes?.find((s) => s.id === size)?.price ?? p.price;
  const matchedWeight = p.weightOptions?.find((w) => w.label === weight);
  const weightMul = matchedWeight?.multiplier ?? (weight === "1.5 كجم" ? 1.5 : weight === "2 كجم" ? 2 : 1);
  const addonsTotal = (p.addons ?? []).filter((a) => addons.includes(a.id)).reduce((s, a) => s + a.price, 0);
  const unit = Math.round(base * (p.sizes ? 1 : weightMul)) + addonsTotal;
  const total = unit * qty;
  const out = p.stock <= 0;
  const fav = favorites.includes(p.id);
  const variant = [p.sizes?.find((s) => s.id === size)?.name, weight, ...(p.addons ?? []).filter((a) => addons.includes(a.id)).map((a) => a.name)].filter(Boolean).join(" • ") || p.unit;
  const add = (go?: boolean) => {
    addToCart({
      productId: p.id,
      name: p.name,
      image: p.image,
      variant,
      unitPrice: unit,
      qty,
      ...(size ? { sizeId: size } : {}),
      ...(matchedWeight?.id ? { weightId: matchedWeight.id } : {}),
      ...(addons.length ? { addonIds: addons } : {}),
    });
    toast.success(`تمت إضافة ${p.name} إلى السلة`);
    if (go) navigate({ to: "/cart" });
  };
  const similar = products.filter((x) => x.id !== p.id && x.group === p.group).slice(0, 4);
  const g = p.gallery;

  return (
    <div className="container-site py-6">
      <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground" aria-label="مسار التنقل">
        <Link to="/" className="hover:text-gold">الرئيسية</Link><ChevronLeft className="h-4 w-4" />
        <Link to="/products" search={{ q: undefined, cat: undefined }} className="hover:text-gold">المنتجات</Link><ChevronLeft className="h-4 w-4" />
        <Link to="/products" search={{ cat: p.category, q: undefined }} className="hover:text-gold">{cat?.name}</Link><ChevronLeft className="h-4 w-4" />
        <span className="font-bold text-gold">{p.name}</span>
      </nav>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-card">
            {p.tags.includes("best") && <span className="absolute right-4 top-4 z-10 rounded-full bg-gold-grad px-4 py-1 text-sm font-bold text-brown-deep">الأكثر مبيعاً</span>}
            <img src={g[imgIdx]} alt={p.name} className="aspect-[4/3] w-full object-cover" />
            {g.length > 1 && <>
              <button aria-label="الصورة السابقة" onClick={() => setImgIdx((imgIdx + g.length - 1) % g.length)} className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 shadow"><ChevronRight /></button>
              <button aria-label="الصورة التالية" onClick={() => setImgIdx((imgIdx + 1) % g.length)} className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 shadow"><ChevronLeft /></button>
            </>}
          </div>
          {g.length > 1 && <div className="mt-3 grid grid-cols-4 gap-3">{g.map((src, i) => (
            <button key={i} onClick={() => setImgIdx(i)} aria-label={`صورة ${i + 1}`} className={`overflow-hidden rounded-xl border-2 ${i === imgIdx ? "border-gold" : "border-transparent"}`}><img src={src} alt="" className="aspect-[4/3] w-full object-cover" /></button>
          ))}</div>}
        </div>
        <div>
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-4xl font-extrabold">{p.name}</h1>
            <div className="flex gap-2">
              <button aria-label="مشاركة" onClick={() => { navigator.clipboard?.writeText(location.href); toast("تم نسخ رابط المنتج"); }} className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card"><Share2 className="h-5 w-5" /></button>
              <button aria-label="المفضلة" aria-pressed={fav} onClick={() => toggleFavorite(p.id)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card"><Heart className={`h-5 w-5 ${fav ? "fill-destructive text-destructive" : ""}`} /></button>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm"><span className="flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className="h-4 w-4 fill-gold text-gold" />)}</span><b>{p.rating}</b><span className="text-muted-foreground">({p.reviews.toLocaleString("en-US")} تقييم)</span></div>
          <p className="mt-3 leading-7 text-muted-foreground">{p.description}</p>
          <div className="mt-3"><Price value={unit} className="text-3xl" /> <span className="text-sm text-muted-foreground">/ {p.unit}</span></div>
          <hr className="my-5 border-border" />
          {p.sizes && <Opt title="اختر الحجم">
            <div className="grid grid-cols-3 gap-3">{p.sizes.map((s) => (
              <button key={s.id} onClick={() => setSize(s.id)} aria-pressed={size === s.id} className={`rounded-xl border-2 p-3 text-center ${size === s.id ? "border-gold bg-secondary" : "border-border bg-card"}`}>
                <div className="font-extrabold">{s.name}</div><div className="text-xs text-muted-foreground">{s.note}</div><Price value={s.price} className="text-sm" />
              </button>))}</div>
          </Opt>}
          {p.weights && <Opt title="اختر الوزن">
            <div className="grid grid-cols-3 gap-3">{p.weights.map((w) => (
              <button key={w} onClick={() => setWeight(w)} aria-pressed={weight === w} className={`h-12 rounded-xl border-2 font-bold ${weight === w ? "border-gold bg-secondary" : "border-border bg-card"}`}>{w}</button>))}</div>
          </Opt>}
          {p.addons && <Opt title="إضافات (اختياري)">
            <div className="grid gap-3 sm:grid-cols-3">{p.addons.map((a) => (
              <label key={a.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 text-sm ${addons.includes(a.id) ? "border-gold bg-secondary" : "border-border bg-card"}`}>
                <input type="checkbox" className="h-4 w-4 accent-gold" checked={addons.includes(a.id)} onChange={() => setAddons(addons.includes(a.id) ? addons.filter((x) => x !== a.id) : [...addons, a.id])} />
                <span className="flex-1 font-bold">{a.name}</span><span className="text-price">+{a.price} ج.م</span>
              </label>))}</div>
          </Opt>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <QtyStepper size="lg" value={qty} onChange={setQty} />
            <Button variant="brown" className="h-12 flex-1 text-base" disabled={out} onClick={() => add()}><ShoppingCart /> {out ? "نفد المخزون" : `أضف إلى السلة — ${total.toLocaleString("en-US")} ج.م`}</Button>
          </div>
          <Button variant="cream" className="mt-3 h-12 w-full text-base" disabled={out} onClick={() => add(true)}>اشتري الآن</Button>
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-4 text-center text-xs">
            <div><Leaf className="mx-auto mb-1 h-6 w-6 text-gold" />مكونات طبيعية</div>
            <div><ShieldCheck className="mx-auto mb-1 h-6 w-6 text-gold" />جودة مضمونة</div>
            <div><Truck className="mx-auto mb-1 h-6 w-6 text-gold" />توصيل سريع</div>
          </div>
        </div>
      </div>
      {similar.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl font-extrabold">منتجات مشابهة</h2><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{similar.map((s) => <ProductCard key={s.id} p={s} />)}</div></section>}
    </div>
  );
}

function Opt({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mb-5"><h3 className="mb-3 text-lg font-extrabold">{title}</h3>{children}</div>;
}
