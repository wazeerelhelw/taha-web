import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Copy, TicketPercent } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FeaturesStrip, PageBanner } from "@/components/site/Shared";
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
      <div className="container-site grid gap-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => {
          const expired = new Date(c.expires) < now;
          return (
            <article key={c.code} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
              <img src={c.image} alt="" className="aspect-[5/3] w-full object-cover" loading="lazy" />
              <div className="space-y-2 p-5">
                <h2 className="text-xl font-extrabold">{c.title}</h2>
                <p className="text-sm text-muted-foreground">{c.description}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="h-4 w-4" />صالح حتى {new Date(c.expires).toLocaleDateString("ar-EG")}</p>
                <div className="flex items-center justify-between rounded-xl border-2 border-dashed border-gold bg-secondary px-4 py-2">
                  <b dir="ltr" className="tracking-widest text-brown">{c.code}</b>
                  <Button variant="ghost" size="sm" disabled={expired} onClick={() => { navigator.clipboard?.writeText(c.code); toast.success("تم نسخ الكود"); }}><Copy /> {expired ? "منتهي" : "نسخ"}</Button>
                </div>
                <p className="text-xs text-muted-foreground">* الشروط: كود واحد لكل طلب، يتم التحقق عند إتمام الطلب.</p>
              </div>
            </article>
          );
        })}
      </div>
      <FeaturesStrip />
    </>
  );
}
