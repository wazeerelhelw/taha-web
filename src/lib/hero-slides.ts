import { useEffect, useState } from "react";
import { img } from "./images";

export type HeroCta =
  | { kind: "products" }
  | { kind: "offers" }
  | { kind: "branches" }
  | { kind: "product"; id: string };

export type HeroSlide = {
  id: string;
  image: string;
  alt: string;
  title: [string, string];
  sub: [string, string];
  label: string;
  cta: string;
  link: HeroCta;
  active: boolean;
};

export const HERO_SLIDES_KEY = "abutaha-hero-slides-v1";
const SYNC_EVENT = "abutaha-hero-slides-updated";

export const defaultHeroSlides: HeroSlide[] = [
  {
    id: "slide-1",
    image: img.hero,
    alt: "تشكيلة حلويات أبو طه",
    title: ["طعم أصيل", "وجودة فاخرة"],
    sub: ["أشهى الحلويات الشرقية والغربية", "بأجود المكونات وبكل حب"],
    label: "الحلويات الشرقية والغربية",
    cta: "تسوق الآن",
    link: { kind: "products" },
    active: true,
  },
  {
    id: "slide-2",
    image: img.kunafaLarge,
    alt: "كنافة نابلسية بالجبنة والفستق",
    title: ["كنافة نابلسية", "بالجبنة والفستق"],
    sub: ["تُحضَّر طازجة يومياً", "وتُقدَّم ساخنة على مائدتك"],
    label: "كنافة نابلسية",
    cta: "اطلب الكنافة",
    link: { kind: "product", id: "kunafa-nabulsi" },
    active: true,
  },
  {
    id: "slide-3",
    image: img.giftBox,
    alt: "علبة هدايا حلويات أبو طه",
    title: ["عروض الموسم", "خصم 100 ج.م"],
    sub: ["استخدم الكود TAHA100", "للطلبات فوق 1000 ج.م"],
    label: "عروض الموسم",
    cta: "شاهد العروض",
    link: { kind: "offers" },
    active: true,
  },
  {
    id: "slide-4",
    image: img.store1,
    alt: "أحد فروع أبو طه للحلويات",
    title: ["فروع في القاهرة", "والجيزة"],
    sub: ["3 فروع في القاهرة وفرعان في الجيزة", "ونوصّلك لأقرب فرع"],
    label: "فروع أبو طه",
    cta: "شاهد الفروع",
    link: { kind: "branches" },
    active: true,
  },
];

function readSlides(): HeroSlide[] {
  if (typeof window === "undefined") return defaultHeroSlides;
  try {
    const raw = localStorage.getItem(HERO_SLIDES_KEY);
    if (!raw) return defaultHeroSlides;
    const parsed = JSON.parse(raw) as HeroSlide[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    /* ignore corrupt storage */
  }
  return defaultHeroSlides;
}

export function useHeroSlides() {
  const [slides, setSlidesState] = useState<HeroSlide[]>(defaultHeroSlides);

  useEffect(() => {
    setSlidesState(readSlides());
    const onSync = () => setSlidesState(readSlides());
    window.addEventListener(SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const setSlides = (next: HeroSlide[]) => {
    setSlidesState(next);
    try {
      localStorage.setItem(HERO_SLIDES_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(SYNC_EVENT));
    } catch {
      /* ignore storage errors */
    }
  };

  const resetSlides = () => setSlides(defaultHeroSlides);

  return { slides, setSlides, resetSlides };
}
