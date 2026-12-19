import { createFileRoute } from "@tanstack/react-router";
import { Building2, Check, Clock, MapPin, MapPinCheck, MessageCircle, Navigation, Phone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { branchFeatures, FeaturesStrip, PageBanner } from "@/components/site/Shared";
import { ContactCard } from "@/components/site/ContactCard";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/branches")({
  head: () => ({
    meta: [
      { title: "فروعنا | أبو طه للحلويات" },
      { name: "description", content: "عناوين ومواعيد وأرقام فروع أبو طه للحلويات في القاهرة والجيزة." },
      { property: "og:title", content: "فروع أبو طه للحلويات" },
      { property: "og:description", content: "فروع أبو طه في القاهرة والجيزة." },
    ],
  }),
  component: BranchesPage,
});

function BranchesPage() {
  const [city, setCity] = useState<"cairo" | "giza">("cairo");
  const { branchId, setBranchId, branches, siteContact: contact } = useStore();
  const list = branches.filter((b) => b.city === city);
  const [sel, setSel] = useState(list[0]?.id ?? "");
  const focus = branches.find((b) => b.id === sel) ?? list[0] ?? branches[0];
  if (!focus) return <p className="container-site py-20 text-center">لا توجد فروع حالياً</p>;
  const activeBranchId = focus.id;
  const d = 0.06;
  const bbox = `${focus.lng - d},${focus.lat - d},${focus.lng + d},${focus.lat + d}`;
  return (
    <>
      <PageBanner image={img.bannerBranches} title="فروعنا" subtitle="أقرب إليك.. في كل مكان" icon={<MapPin className="hidden h-14 w-14 text-gold-light md:block" />} />
      <div className="container-site py-8">
        <div className="mb-6 flex justify-center">
          <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-card" role="tablist">
            {(["cairo", "giza"] as const).map((c) => (
              <button key={c} role="tab" aria-selected={city === c} onClick={() => { setCity(c); setSel(branches.find((b) => b.city === c)?.id ?? ""); }}
                className={`flex items-center gap-2 rounded-full px-6 py-2.5 font-bold ${city === c ? "bg-brown-grad text-brown-foreground" : "text-foreground"}`}>
                <Building2 className="h-4 w-4" /> {c === "cairo" ? "القاهرة" : "الجيزة"} <span className="text-xs opacity-80">({branches.filter((b) => b.city === c).length} {c === "cairo" ? "فروع" : "فرع"})</span>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-4">
            {list.map((b) => (
              <article key={b.id} onClick={() => setSel(b.id)} className={`flex min-w-0 cursor-pointer flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card sm:flex-row ${activeBranchId === b.id ? "border-gold ring-2 ring-gold/30" : "border-border"}`}>
                <img src={b.image} alt={b.name} className="h-40 w-full rounded-xl object-cover sm:w-56" loading="lazy" />
                <div className="flex-1 space-y-2 text-sm">
                  <h2 className="flex items-center gap-2 text-xl font-extrabold"><MapPin className="h-5 w-5 text-gold" />{b.name}</h2>
                  <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gold" />{b.address}</p>
                  <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-gold" />{b.hours}</p>
                  <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-gold" /><span dir="ltr">{b.phone}</span></p>
                  <div className="flex flex-nowrap items-center gap-2 pt-2">
                    <Button asChild variant="cream" size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label={`اتصال ب${b.name}`} title="اتصال">
                      <a href={`tel:${b.phone.replace(/\s/g, "")}`}><Phone className="h-5 w-5" /></a>
                    </Button>
                    <Button asChild variant="whatsapp" size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label={`واتساب ${b.name}`} title="واتساب">
                      <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle className="h-5 w-5" /></a>
                    </Button>
                    <Button asChild variant="gold" size="sm" className="h-11 min-w-0 flex-1 justify-center gap-1 rounded-full px-2 sm:px-3" title="الاتجاهات">
                      <a href={b.mapUrl || `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noreferrer"><Navigation className="hidden sm:block" /> الاتجاهات</a>
                    </Button>
                    <Button variant={branchId === b.id ? "brown" : "outline"} size="sm" className="h-11 min-w-0 flex-1 justify-center gap-1 rounded-full px-2 sm:px-3" aria-label={branchId === b.id ? `فرعك الحالي: ${b.name}` : `اختر ${b.name}`} title={branchId === b.id ? "فرعك الحالي" : "اختر هذا الفرع"} onClick={(e) => { e.stopPropagation(); setBranchId(b.id); }}>
                      {branchId === b.id ? <><Check className="hidden sm:block" /> فرعك الحالي</> : <><MapPinCheck className="hidden sm:block" /> اختر هذا الفرع</>}
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="min-w-0 space-y-6">
            <div className="overflow-hidden rounded-2xl border border-border shadow-card">
              <iframe title={`خريطة ${focus.name}`} className="h-80 w-full" loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${focus.lat},${focus.lng}`} />
            </div>
            <ContactCard />
          </div>
        </div>
      </div>
      <FeaturesStrip items={branchFeatures} />
    </>
  );
}
