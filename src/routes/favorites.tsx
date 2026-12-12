import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/site/ProductCard";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/favorites")({
  head: () => ({
    meta: [
      { title: "المفضلة | أبو طه للحلويات" },
      { name: "description", content: "منتجاتك المفضلة من أبو طه للحلويات." },
      { property: "og:title", content: "المفضلة | أبو طه" },
      { property: "og:description", content: "منتجاتك المفضلة." },
    ],
  }),
  component: Fav,
});

function Fav() {
  const { favorites, visibleProducts: products } = useStore();
  const list = products.filter((p) => favorites.includes(p.id));
  return (
    <div className="container-site py-10">
      <h1 className="mb-6 text-3xl font-extrabold">المفضلة</h1>
      {list.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card"><Heart className="mx-auto h-12 w-12 text-gold" /><p className="mt-3 text-muted-foreground">لم تضف أي منتج للمفضلة بعد.</p>
          <Button asChild variant="gold" className="mt-4 h-11 px-8"><Link to="/products" search={{ q: undefined, cat: undefined }}>تصفح المنتجات</Link></Button></div>
      ) : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </div>
  );
}
