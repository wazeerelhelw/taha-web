import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CategoryStrip, FeaturesStrip, SectionTitle } from "@/components/site/Shared";
import { HeroSlider } from "@/components/site/HeroSlider";
import { ProductCard } from "@/components/site/ProductCard";
import { mapApiProduct, storefrontApi } from "@/lib/api/storefront";
import type { Product } from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "أبو طه للحلويات | حلويات شرقية وغربية فاخرة" },
      { name: "description", content: "اطلب أشهى البقلاوة والكنافة والبسبوسة والجاتوه من أبو طه، مع توصيل سريع في القاهرة والجيزة." },
      { property: "og:title", content: "أبو طه للحلويات | طعم أصيل وجودة فاخرة" },
      { property: "og:description", content: "حلويات شرقية وغربية بأجود المكونات وتوصيل سريع." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { visibleProducts: products, coupons, backendOnline } = useStore();
  const [apiBest, setApiBest] = useState<Product[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    storefrontApi
      .getProducts({ sort: "bestSelling", limit: 4 })
      .then((res) => {
        if (!cancelled && res.data.length > 0) {
          setApiBest(res.data.map((p) => mapApiProduct(p)));
        }
      })
      .catch(() => {
        /* fallback to local sorting when offline */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fallbackBest = [...products]
    .sort((a, b) => Number(b.tags.includes("best")) - Number(a.tags.includes("best")) || b.reviews - a.reviews)
    .slice(0, 4);
  const best = apiBest ?? fallbackBest;
  const promo = coupons[0];
  return (
    <>
      <HeroSlider />
      <CategoryStrip className="py-4 md:py-5" />
      <section className="container-site">
        <SectionTitle className="mt-2 mb-4 md:mb-5">الأكثر طلباً</SectionTitle>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {best.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>
      {(!backendOnline || promo) && (
        <section className="container-site mt-6">
          <div className="relative overflow-hidden rounded-3xl border border-gold/40 bg-brown-deep">
            <img src={promo?.image || img.giftBox} alt="" className="absolute inset-y-0 left-0 h-full w-1/2 object-cover opacity-90" />
            <div className="absolute inset-0 bg-hero-fade" />
            <div className="relative p-8 md:p-10">
              <span className="rounded-full bg-gold-grad px-3 py-1 text-sm font-bold text-brown-deep">عروض الموسم</span>
              <h2 className="mt-3 text-3xl font-extrabold text-gold-light">{promo?.title || "خصم 100 ج.م على طلبك"}</h2>
              <p className="mt-1 text-brown-foreground">
                {promo ? `استخدم الكود ${promo.code} — ${promo.description}` : "استخدم الكود TAHA100 للطلبات فوق 1000 ج.م"}
              </p>
              <Button asChild variant="gold" className="mt-5 h-11 px-8"><Link to="/offers">شاهد العروض</Link></Button>
            </div>
          </div>
        </section>
      )}
      <FeaturesStrip className="py-6" />
    </>
  );
}
