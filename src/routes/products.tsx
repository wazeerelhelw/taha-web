import { createFileRoute, Outlet, useMatchRoute, useNavigate } from "@tanstack/react-router";
import { Crown, Search, Sparkles, Star, Tag, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CategoryStrip, FeaturesStrip, PageBanner } from "@/components/site/Shared";
import { ProductCard } from "@/components/site/ProductCard";
import { Slider } from "@/components/ui/slider";
import { categories, matchesProductSearch } from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";

type S = { q?: string | undefined; cat?: string | undefined };
export const Route = createFileRoute("/products")({
  validateSearch: (s: Record<string, unknown>): S => ({ q: typeof s["q"] === "string" ? s["q"] : undefined, cat: typeof s["cat"] === "string" ? s["cat"] : undefined }),
  head: () => ({
    meta: [
      { title: "المنتجات | أبو طه للحلويات" },
      { name: "description", content: "تصفح الحلويات الشرقية والغربية من أبو طه: بقلاوة، كنافة، بسبوسة، تشيز كيك وتيراميسو." },
      { property: "og:title", content: "منتجات أبو طه للحلويات" },
      { property: "og:description", content: "حلويات شرقية وغربية بأجود المكونات." },
    ],
  }),
  component: ProductsLayout,
});

function ProductsLayout() {
  const match = useMatchRoute();
  if (match({ to: "/products/$id", fuzzy: true })) return <Outlet />;
  return <ProductsPage />;
}

const MAX = 1000;
function ProductsPage() {
  const { q, cat } = Route.useSearch();
  const navigate = useNavigate({ from: "/products" });
  const { visibleProducts: products } = useStore();
  const [price, setPrice] = useState<[number, number]>([0, MAX]);
  const [tags, setTags] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [sort, setSort] = useState("default");
  const [term, setTerm] = useState(q ?? "");

  useEffect(() => {
    setTerm(q ?? "");
  }, [q]);

  const activeQuery = term.trim() || q || "";

  const list = useMemo(() => {
    let l = products.filter((p) => p.price >= price[0] && p.price <= price[1]);
    if (cat) l = l.filter((p) => p.category === cat || (cat === "offers" && p.tags.includes("offer")));
    if (activeQuery) l = l.filter((p) => matchesProductSearch(p, activeQuery));
    if (tags.length) l = l.filter((p) => tags.some((t) => p.tags.includes(t as never)));
    if (sizes.length) l = l.filter((p) => sizes.includes(p.unit) || p.weights?.some((w) => sizes.includes(w)));
    if (sort === "asc") l = [...l].sort((a, b) => a.price - b.price);
    if (sort === "desc") l = [...l].sort((a, b) => b.price - a.price);
    if (sort === "stock") l = [...l].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
    return l;
  }, [products, price, cat, activeQuery, tags, sizes, sort]);
  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const eastern = list.filter((p) => p.group === "eastern");
  const western = list.filter((p) => p.group === "western");

  return (
    <>
      <PageBanner image={img.bannerProducts} title="منتجاتنا" subtitle="حلويات شرقية وغربية بأجود المكونات" />
      <CategoryStrip active={cat} onSelect={(id) => navigate({ search: { q, cat: cat === id ? undefined : id } })} />
      <div className="container-site grid gap-6 md:grid-cols-[260px_1fr]">
        <div className="order-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); navigate({ search: { cat, q: term.trim() || undefined } }); }}>
              <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="ابحث في المنتجات..." aria-label="بحث" className="h-11 w-full rounded-xl border border-border bg-card px-4 pl-16 text-sm outline-none focus:ring-2 focus:ring-ring" />
              {term && (
                <button
                  type="button"
                  aria-label="مسح البحث"
                  onClick={() => { setTerm(""); navigate({ search: { cat, q: undefined } }); }}
                  className="absolute left-10 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button type="submit" aria-label="تطبيق البحث" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-brown">
                <Search className="h-5 w-5" />
              </button>
            </form>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="ترتيب" className="h-11 rounded-xl border border-border bg-card px-3 text-sm">
              <option value="default">الترتيب الافتراضي</option>
              <option value="asc">السعر: من الأقل</option>
              <option value="desc">السعر: من الأعلى</option>
              <option value="stock">المتوفر أولاً</option>
            </select>
          </div>
          {list.length === 0 && <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">لا توجد منتجات مطابقة لبحثك. جرّب تغيير الفلاتر.</div>}
          {eastern.length > 0 && <Group title="الحلويات الشرقية" items={eastern} />}
          {western.length > 0 && <Group title="الحلويات الغربية" items={western} />}
        </div>
        <aside className="order-1 h-fit rounded-2xl border border-border bg-card p-5 shadow-card">
          <h3 className="mb-3 font-extrabold">السعر</h3>
          <Slider dir="rtl" min={0} max={MAX} step={10} value={price} onValueChange={(v) => setPrice(v as [number, number])} />
          <div className="mt-2 flex justify-between text-sm text-muted-foreground"><span>{price[0]} ج.م</span><span>{price[1]} ج.م</span></div>
          <hr className="my-4 border-border" />
          <h3 className="mb-3 font-extrabold">الحجم / الوزن</h3>
          {["قطعة", "1 كجم", "1.5 كجم", "2 كجم"].map((s) => (
            <label key={s} className="flex cursor-pointer items-center gap-2 py-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-gold" checked={sizes.includes(s)} onChange={() => toggle(sizes, setSizes, s)} />{s === "قطعة" ? "قطع فردية" : s}</label>
          ))}
          <hr className="my-4 border-border" />
          <h3 className="mb-3 font-extrabold">التصنيفات</h3>
          {[{ id: "best", l: "الأكثر مبيعاً", i: Crown }, { id: "new", l: "جديد", i: Sparkles }, { id: "offer", l: "عروض خاصة", i: Tag }].map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-2 py-1.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-gold" checked={tags.includes(t.id)} onChange={() => toggle(tags, setTags, t.id)} /><t.i className="h-4 w-4 text-gold" />{t.l}</label>
          ))}
          <hr className="my-4 border-border" />
          <h3 className="mb-2 font-extrabold">الأقسام</h3>
          {categories.map((c) => <button key={c.id} onClick={() => navigate({ search: { q, cat: cat === c.id ? undefined : c.id } })} className={`block w-full rounded-lg px-2 py-1.5 text-right text-sm ${cat === c.id ? "bg-secondary font-bold text-brown" : "hover:bg-muted"}`}>{c.name}</button>)}
          <div className="mt-4 flex items-center gap-1 text-xs text-muted-foreground"><Star className="h-3 w-3 fill-gold text-gold" />الأسعار شاملة الضريبة</div>
        </aside>
      </div>
      <FeaturesStrip />
    </>
  );
}

function Group({ title, items }: { title: string; items: ReturnType<typeof useStore>["products"] }) {
  return (
    <section className="mb-8">
      <h2 className="mb-4 flex items-center gap-2 text-2xl font-extrabold"><span className="text-gold">◈</span>{title}</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <ProductCard key={p.id} p={p} withQty />)}</div>
    </section>
  );
}
