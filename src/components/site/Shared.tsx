import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Gift, Headphones, MapPin, ShieldCheck, Truck, Minus, Plus, type LucideIcon } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("my-8 flex items-center justify-center gap-2 md:gap-4", className)}>
      <span className="h-px min-w-0 max-w-10 flex-1 bg-gradient-to-l from-gold to-transparent md:max-w-40" /><span className="shrink-0 text-gold">◈</span>
      <h2 className="shrink-0 whitespace-nowrap text-2xl font-extrabold text-foreground md:text-3xl">{children}</h2>
      <span className="shrink-0 text-gold">◈</span><span className="h-px min-w-0 max-w-10 flex-1 bg-gradient-to-r from-gold to-transparent md:max-w-40" />
    </div>
  );
}

export function PageBanner({ image, title, subtitle, icon }: { image: string; title: string; subtitle: string; icon?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-brown-deep">
      <img src={image} alt="" className="absolute inset-y-0 left-0 h-full w-3/5 object-cover" />
      <div className="absolute inset-0 bg-hero-fade" />
      <div className="container-site relative flex min-h-[180px] items-center py-8 md:min-h-[200px]">
        <div className="flex items-center gap-5">
          {icon}
          <div>
            <h1 className="text-3xl font-extrabold text-brown-foreground md:text-5xl">{title}</h1>
            <p className="mt-2 text-lg font-semibold text-gold-light md:text-xl">{subtitle}</p>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-6 left-0 right-0 h-10 rounded-t-[50%] border-t-4 border-gold bg-background" />
    </section>
  );
}

export function CategoryStrip({ active, onSelect, className }: { active?: string | undefined; onSelect?: (id: string) => void; className?: string }) {
  const { categories } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * 200, behavior: "smooth" });
  return (
    <div className={cn("container-site relative flex items-center gap-2 py-6", className)}>
      <button onClick={() => scroll(1)} aria-label="السابق" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-card md:flex"><ChevronRight /></button>
      <div ref={ref} className="flex flex-1 gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none]">
        {categories.map((c) => {
          const inner = (
            <>
              <img src={c.image} alt="" className="h-20 w-32 object-contain mix-blend-multiply" loading="lazy" />
              <span className="mt-2 text-[15px] font-bold text-foreground">{c.name}</span>
            </>
          );
          const cls = `flex w-40 shrink-0 flex-col items-center rounded-2xl border bg-card p-3 shadow-card transition hover:-translate-y-0.5 ${active === c.id ? "border-gold ring-2 ring-gold/40" : "border-border"}`;
          return onSelect ? (
            <button key={c.id} onClick={() => onSelect(c.id)} className={cls}>{inner}</button>
          ) : (
            <Link key={c.id} to="/products" search={{ cat: c.id, q: undefined }} className={cls}>{inner}</Link>
          );
        })}
      </div>
      <button onClick={() => scroll(-1)} aria-label="التالي" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-card md:flex"><ChevronLeft /></button>
    </div>
  );
}

type Feature = { icon: LucideIcon; title: string; sub: string };
export const homeFeatures: Feature[] = [
  { icon: MapPin, title: "فروع متعددة", sub: "في القاهرة والجيزة" },
  { icon: Truck, title: "توصيل سريع", sub: "داخل القاهرة والجيزة" },
  { icon: ShieldCheck, title: "جودة مضمونة", sub: "بأجود المكونات" },
  { icon: Headphones, title: "دعم العملاء", sub: "طوال أيام الأسبوع" },
];
export const branchFeatures: Feature[] = [
  { icon: ShieldCheck, title: "جودة مضمونة", sub: "وطعم أصيل" },
  { icon: Truck, title: "توصيل سريع", sub: "لجميع الفروع" },
  { icon: MapPin, title: "فروع متعددة", sub: "في القاهرة والجيزة" },
  { icon: Gift, title: "عروض خاصة", sub: "للفروع" },
];
export function FeaturesStrip({ items = homeFeatures, className }: { items?: Feature[]; className?: string }) {
  return (
    <div className={cn("container-site grid grid-cols-2 gap-y-6 py-8 md:grid-cols-4", className)}>
      {items.map((f, i) => (
        <div key={f.title} className={`flex flex-col items-center text-center ${i > 0 ? "md:border-r md:border-border" : ""}`}>
          <f.icon className="h-10 w-10 text-gold" strokeWidth={1.5} />
          <div className="mt-2 text-lg font-extrabold">{f.title}</div>
          <div className="text-sm text-muted-foreground">{f.sub}</div>
        </div>
      ))}
    </div>
  );
}

export function QtyStepper({ value, onChange, size = "sm", className }: { value: number; onChange: (n: number) => void; size?: "sm" | "lg"; className?: string }) {
  const h = size === "lg" ? "h-12" : "h-8";
  return (
    <div className={cn("inline-flex items-center overflow-hidden rounded-lg border border-border bg-card", h, className)} dir="ltr">
      <button type="button" aria-label="إنقاص" onClick={() => onChange(Math.max(1, value - 1))} className="flex h-full w-9 items-center justify-center text-brown transition-colors hover:bg-secondary"><Minus className="h-4 w-4" /></button>
      <span className={`min-w-8 text-center font-bold tabular-nums ${size === "lg" ? "w-14 text-lg" : "text-sm"}`}>{value}</span>
      <button type="button" aria-label="زيادة" onClick={() => onChange(Math.min(99, value + 1))} className="flex h-full w-9 items-center justify-center text-brown transition-colors hover:bg-secondary"><Plus className="h-4 w-4" /></button>
    </div>
  );
}

export function Price({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`font-extrabold text-price ${className}`}>{value.toLocaleString("en-US")} ج.م</span>;
}
