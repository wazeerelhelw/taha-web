import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { mapApiHeroSlide, storefrontApi } from "@/lib/api/storefront";
import { onWsInvalidate } from "@/lib/api/ws";
import { defaultHeroSlides, useHeroSlides, type HeroSlide as Slide } from "@/lib/hero-slides";

function SlideCta({ slide }: { slide: Slide }) {
  const cls = "mt-6 h-12 rounded-xl px-8 text-base font-bold shadow-gold transition-transform duration-200 hover:scale-[1.02] md:px-10 md:text-lg";
  if (slide.link.kind === "product") {
    return (
      <Button asChild variant="gold" size="lg" className={cls}>
        <Link to="/products/$id" params={{ id: slide.link.id }}>{slide.cta}</Link>
      </Button>
    );
  }
  if (slide.link.kind === "offers") {
    return (
      <Button asChild variant="gold" size="lg" className={cls}>
        <Link to="/offers">{slide.cta}</Link>
      </Button>
    );
  }
  if (slide.link.kind === "branches") {
    return (
      <Button asChild variant="gold" size="lg" className={cls}>
        <Link to="/branches">{slide.cta}</Link>
      </Button>
    );
  }
  return (
    <Button asChild variant="gold" size="lg" className={cls}>
      <Link to="/products" search={{ q: undefined, cat: undefined }}>{slide.cta}</Link>
    </Button>
  );
}

export function HeroSlider() {
  const { slides: allSlides } = useHeroSlides();
  const [apiSlides, setApiSlides] = useState<Slide[] | null>(null);
  const activeSlides = (apiSlides ?? allSlides).filter((s) => s.active);
  const slides = activeSlides.length > 0 ? activeSlides : defaultHeroSlides;
  const n = slides.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const currentIdx = i % n;

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      storefrontApi
        .getHeroSlides()
        .then((res) => {
          if (!cancelled && res.data.length > 0) {
            setApiSlides(res.data.map(mapApiHeroSlide));
          }
        })
        .catch(() => {
          /* keep local/default slides when offline */
        });
    };
    load();
    const unsub = onWsInvalidate(["hero"], load);
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const go = useCallback((d: number) => setI((p) => (p + d + n) % n), [n]);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((p) => (p + 1) % n), 6000);
    return () => clearInterval(t);
  }, [paused, n]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="أبرز ما قدّمه أبو طه"
      className="relative min-h-[420px] overflow-hidden bg-brown-deep md:min-h-[470px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={(e) => { const t = e.touches[0]; if (t) touchX.current = t.clientX; }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        const t = e.changedTouches[0];
        if (start == null || !t) return;
        const dx = t.clientX - start;
        if (Math.abs(dx) > 45) go(dx > 0 ? -1 : 1);
      }}
    >
      {slides.map((s, idx) => {
        const on = idx === currentIdx;
        return (
          <div
            key={s.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${idx + 1} من ${n}: ${s.label}`}
            aria-hidden={!on}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${on ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <img
              src={s.image}
              alt={s.alt}
              loading={idx === 0 ? "eager" : "lazy"}
              className="absolute inset-y-0 left-0 h-full w-full object-cover object-center md:w-[70%]"
            />
            <div className="absolute inset-0 bg-brown-deep/55 md:bg-transparent md:bg-hero-fade" />
            <div className="container-site relative flex h-full items-center pt-10 pb-16 md:pt-12 md:pb-20">
              {on && (
                <div className="max-w-xl animate-hero-in text-center md:ps-10 md:text-right">
                  <h1 className="text-3xl font-extrabold leading-[1.2] text-gold-light drop-shadow-sm sm:text-4xl md:text-5xl">
                    {s.title[0]}
                    {s.title[1] ? <><br />{s.title[1]}</> : null}
                  </h1>
                  <p className="mt-3 text-base leading-relaxed text-brown-foreground/95 md:mt-4 md:text-xl">
                    {s.sub[0]}
                    {s.sub[1] ? <><br />{s.sub[1]}</> : null}
                  </p>
                  <SlideCta slide={s} />
                </div>
              )}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        aria-label="الشريحة السابقة"
        onClick={() => go(-1)}
        className="absolute start-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-brown-deep/75 text-gold-light backdrop-blur-sm transition hover:bg-brown-deep sm:flex md:start-5 md:h-11 md:w-11"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="الشريحة التالية"
        onClick={() => go(1)}
        className="absolute end-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-brown-deep/75 text-gold-light backdrop-blur-sm transition hover:bg-brown-deep sm:flex md:end-5 md:h-11 md:w-11"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div className="container-site absolute inset-x-0 bottom-7 z-10 flex justify-center">
        <div className="flex items-center gap-1 rounded-full border border-gold/20 bg-brown-deep/65 px-2.5 py-1 backdrop-blur-sm">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`الانتقال إلى ${s.label}`}
              aria-current={idx === currentIdx}
              onClick={() => setI(idx)}
              className="flex h-6 items-center justify-center px-1"
            >
              <span className={`h-2 rounded-full transition-all duration-300 ${idx === currentIdx ? "w-6 bg-gold" : "w-2 bg-brown-foreground/45 hover:bg-brown-foreground/80"}`} />
            </button>
          ))}
        </div>
      </div>

      <div className="absolute -bottom-8 left-0 right-0 h-12 rounded-t-[50%] border-t-4 border-gold bg-background" />
    </section>
  );
}
