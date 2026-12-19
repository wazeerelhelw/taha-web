import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Copy, ShoppingBag, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FeaturesStrip, PageBanner } from "@/components/site/Shared";
import { fmt } from "@/lib/data";
import { useStore } from "@/lib/store";
import { img } from "@/lib/images";

export const Route = createFileRoute("/offers")({
  head: () => ({
    meta: [
      { title: "العروض والكوبونات | أبو طه للحلويات" },
      { name: "description", content: "أحدث عروض وأكواد خصم أبو طه للحلويات." },
      { property: "og:title", content: "عروض أبو طه للحلويات" },
      { property: "og:description", content: "أكواد خصم وعروض موسمية." },
    ],
  }),
  component: Offers,
});

function Offers() {
  const { coupons } = useStore();
  const now = new Date();
  return (
    <>
      <PageBanner image={img.giftBox} title="العروض الخاصة" subtitle="عروض موسمية وأكواد خصم حصرية" icon={<TicketPercent className="hidden h-14 w-14 text-gold-light md:block" />} />
      <div className="container-site py-10">
        {coupons.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
            <TicketPercent className="mx-auto h-12 w-12 text-gold" />
            <p className="mt-3 text-muted-foreground">لا توجد عروض متاحة حالياً، تابعنا قريباً.</p>
            <Button asChild variant="gold" className="mt-4 h-11 px-8">
              <Link to="/products" search={{ q: undefined, cat: undefined }}>تصفح المنتجات</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => {
              const expired = new Date(c.expires) < now;
              const discountLabel = c.type === "percent" ? `خصم ${c.value}%` : `خصم ${fmt(c.value)} ج.م`;
              return (
                <article key={c.code} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                  <div className="relative">
                    <img src={c.image} alt={c.title} className="aspect-[5/3] w-full object-cover" loading="lazy" />
                    <span className="absolute right-3 top-3 rounded-full bg-gold-grad px-3 py-1 text-xs font-extrabold text-brown-deep shadow-gold">
                      {discountLabel}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col space-y-2.5 p-5">
                    <h2 className="text-xl font-extrabold">{c.title}</h2>
                    <p className="text-sm text-muted-foreground">{c.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />صالح حتى {new Date(c.expires).toLocaleDateString("ar-EG")}</span>
                      {c.minOrder > 0 && <span className="rounded-full bg-secondary px-2 py-0.5 font-bold text-brown-deep">الحد الأدنى: {fmt(c.minOrder)} ج.م</span>}
                    </div>
                    <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-gold bg-secondary px-4 py-2">
                      <b dir="ltr" className="tracking-widest text-brown">{c.code}</b>
                      <Button variant="ghost" size="sm" disabled={expired} onClick={() => { navigator.clipboard?.writeText(c.code); toast.success("تم نسخ الكود"); }}><Copy /> {expired ? "منتهي" : "نسخ"}</Button>
                    </div>
                    <Button asChild variant="gold" className="mt-auto h-10 w-full rounded-xl">
                      <Link to="/products" search={{ q: undefined, cat: undefined }}>
                        <ShoppingBag className="h-4 w-4" /> تسوق الآن
                      </Link>
                    </Button>
                    <p className="text-xs text-muted-foreground">* الشروط: كود واحد لكل طلب، يتم التحقق عند إتمام الطلب.</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <FeaturesStrip />
    </>
  );
}
