import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Heart, Menu, Search, ShoppingCart, User, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { matchesProductSearch } from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Price } from "./Shared";

const nav = [
  { to: "/", label: "الرئيسية" },
  { to: "/products", label: "المنتجات" },
  { to: "/offers", label: "العروض" },
  { to: "/branches", label: "الفروع" },
  { to: "/about", label: "من نحن" },
  { to: "/contact", label: "تواصل معنا" },
] as const;

export function Header() {
  const { cartCount, favorites, visibleProducts } = useStore();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const urlQuery = useRouterState({
    select: (s) => {
      const search = s.location.search as Record<string, unknown> | undefined;
      return typeof search?.["q"] === "string" ? search["q"] : "";
    },
  });
  const navigate = useNavigate();
  const [q, setQ] = useState(urlQuery);
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQ(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const suggestions = useMemo(() => {
    const trimmed = q.trim();
    if (!trimmed) return [];
    return visibleProducts.filter((p) => matchesProductSearch(p, trimmed)).slice(0, 5);
  }, [q, visibleProducts]);

  const isActive = (to: string) => (to === "/" ? path === "/" : path.startsWith(to));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate({ to: "/products", search: { q: q.trim() || undefined, cat: undefined } });
    setFocused(false);
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="container-site flex items-center gap-4 py-2">
        <Link to="/" className="shrink-0" aria-label="أبو طه - الرئيسية">
          <img src={img.logo} alt="أبو طه" className="h-14 w-auto md:h-20" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-3">
            <div ref={searchBoxRef} className="relative mx-auto hidden min-w-0 w-full max-w-md md:block">
              <form onSubmit={submit} className="relative">
                <input
                  value={q}
                  onFocus={() => setFocused(true)}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setFocused(true);
                  }}
                  placeholder="ابحث عن منتج..."
                  aria-label="ابحث عن منتج"
                  className="h-10 w-full rounded-full border border-border bg-card px-5 pl-16 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
                {q && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => {
                      setQ("");
                      if (path.startsWith("/products")) {
                        navigate({ to: "/products", search: { q: undefined, cat: undefined } });
                      }
                    }}
                    className="absolute left-9 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button type="submit" aria-label="بحث" className="absolute left-3 top-1/2 -translate-y-1/2 text-brown hover:text-gold">
                  <Search className="h-5 w-5" />
                </button>
              </form>

              {focused && q.trim().length > 0 && (
                <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border border-border bg-card shadow-lg">
                  {suggestions.length > 0 ? (
                    <>
                      <ul className="divide-y divide-border/60">
                        {suggestions.map((p) => (
                          <li key={p.id}>
                            <Link
                              to="/products/$id"
                              params={{ id: p.id }}
                              onClick={() => setFocused(false)}
                              className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/50"
                            >
                              <img src={p.image} alt="" className="h-10 w-12 shrink-0 rounded-lg object-cover" />
                              <div className="min-w-0 flex-1">
                                <b className="block truncate text-sm">{p.name}</b>
                                <span className="text-xs text-muted-foreground">{p.unit}</span>
                              </div>
                              <Price value={p.price} className="shrink-0 text-sm" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={submit}
                        className="w-full border-t border-border bg-secondary/40 py-2 text-center text-xs font-bold text-brown hover:bg-secondary"
                      >
                        عرض جميع النتائج لـ "{q.trim()}"
                      </button>
                    </>
                  ) : (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                      لا توجد منتجات مطابقة لـ "{q.trim()}"
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="mr-auto flex items-center gap-2">
              <Link to="/cart" aria-label="السلة" className="relative flex h-11 w-11 items-center justify-center text-brown">
                <ShoppingCart className="h-7 w-7" />
                <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground">{cartCount}</span>
              </Link>
              <Link to="/favorites" aria-label="المفضلة" className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-brown">
                <Heart className="h-5 w-5" />
                {favorites.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{favorites.length}</span>}
              </Link>
              <Link to="/account" aria-label="حسابي" className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-brown"><User className="h-5 w-5" /></Link>
              <button onClick={() => setOpen(!open)} aria-label="القائمة" className="flex h-11 w-11 items-center justify-center text-brown md:hidden">{open ? <X /> : <Menu />}</button>
            </div>
          </div>
          <nav className="hidden items-center justify-center gap-1 md:flex">
            {nav.map((n, i) => (
              <div key={n.to} className="flex items-center">
                <Link to={n.to} className={cn("rounded-full px-5 py-1.5 text-[15px] font-bold transition", isActive(n.to) ? "bg-gold-grad text-brown-deep shadow-gold" : "text-foreground hover:text-gold")}>{n.label}</Link>
                {i < nav.length - 1 && <span className="mx-1 h-4 w-px bg-border" />}
              </div>
            ))}
          </nav>
        </div>
      </div>
      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <form onSubmit={submit} className="container-site relative py-3">
            <div className="relative">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن منتج..." aria-label="ابحث عن منتج" className="h-11 w-full rounded-full border border-border bg-card px-5 pl-12 text-sm outline-none" />
              <button type="submit" aria-label="بحث" className="absolute left-3 top-1/2 -translate-y-1/2 text-brown">
                <Search className="h-5 w-5" />
              </button>
            </div>
          </form>
          <nav className="container-site flex flex-col pb-3">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={cn("rounded-xl px-4 py-3 font-bold", isActive(n.to) ? "bg-gold-grad text-brown-deep" : "text-foreground")}>{n.label}</Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
