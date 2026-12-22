import { Link } from "@tanstack/react-router";
import { Check, Crown, Heart, ShoppingCart, Sparkles, Star, Tag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Price, QtyStepper } from "./Shared";

function getBadge(tags: Product["tags"]) {
  if (tags.includes("offer")) {
    return {
      label: "عرض خاص",
      icon: Tag,
      className: "bg-price text-destructive-foreground shadow-sm",
    };
  }
  if (tags.includes("best")) {
    return {
      label: "الأكثر مبيعاً",
      icon: Crown,
      className: "bg-gold-grad text-brown-deep shadow-gold",
    };
  }
  if (tags.includes("new")) {
    return {
      label: "جديد",
      icon: Sparkles,
      className: "bg-brown-deep text-gold-light shadow-sm",
    };
  }
  const custom = tags.find((t) => t.trim().length > 0);
  if (custom) {
    return {
      label: custom,
      icon: Tag,
      className: "bg-brown-deep text-gold-light shadow-sm",
    };
  }
  return null;
}

export function ProductCard({ p, withQty = false }: { p: Product; withQty?: boolean }) {
  const { addToCart, favorites, toggleFavorite } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fav = favorites.includes(p.id);
  const out = p.stock <= 0;
  const low = !out && p.stock <= p.minStock;
  const badge = getBadge(p.tags);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleAdd = () => {
    addToCart({
      productId: p.id,
      name: p.name,
      image: p.image,
      variant: p.unit,
      unitPrice: p.price,
      qty,
      ...(p.sizes?.[0]?.id ? { sizeId: p.sizes[0].id } : {}),
      ...(p.weightOptions?.[0]?.id ? { weightId: p.weightOptions[0].id } : {}),
    });
    toast.success(`تمت إضافة ${p.name} إلى السلة`);
    setQty(1);
    setAdded(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAdded(false), 1200);
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[0_14px_32px_-12px_oklch(0.37_0.065_50/0.26)]">
      {/* Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        <Link
          to="/products/$id"
          params={{ id: p.id }}
          className="block h-full w-full"
          aria-label={p.name}
        >
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            className={cn(
              "h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105",
              out && "grayscale-[35%] opacity-80",
            )}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-brown-deep/35 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </Link>

        {/* Favorite button */}
        <button
          type="button"
          onClick={() => toggleFavorite(p.id)}
          aria-label={fav ? "إزالة من المفضلة" : "إضافة للمفضلة"}
          aria-pressed={fav}
          className={cn(
            "absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-border/40 bg-card/90 text-brown shadow-sm backdrop-blur-md transition-all duration-200 hover:scale-110 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            fav && "border-destructive/20 bg-card",
          )}
        >
          <Heart
            className={cn(
              "h-4.5 w-4.5 transition-colors",
              fav ? "fill-destructive text-destructive" : "text-brown",
            )}
          />
        </button>

        {/* Promo / Best / New badge */}
        {badge && !out && (
          <span
            className={cn(
              "pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-tight",
              badge.className,
            )}
          >
            <badge.icon className="h-3 w-3" />
            {badge.label}
          </span>
        )}

        {/* Rating pill */}
        {!out && p.rating > 0 && (
          <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-card/92 px-2.5 py-0.5 text-xs font-bold text-foreground shadow-sm backdrop-blur-sm">
            <Star className="h-3 w-3 fill-gold text-gold" />
            <span className="tabular-nums">{p.rating.toFixed(1)}</span>
          </span>
        )}

        {/* Stock badges */}
        {out ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-brown-deep/45 backdrop-blur-[1px]">
            <span className="rounded-full bg-destructive px-4 py-1.5 text-xs font-extrabold text-destructive-foreground shadow-md">
              نفد المخزون
            </span>
          </div>
        ) : (
          low && (
            <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-card/92 px-2.5 py-0.5 text-[11px] font-bold text-price shadow-sm backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-price" />
              كمية محدودة
            </span>
          )
        )}
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            to="/products/$id"
            params={{ id: p.id }}
            className="line-clamp-1 text-base font-extrabold leading-snug text-foreground transition-colors hover:text-gold md:text-[17px]"
          >
            {p.name}
          </Link>
        </div>

        <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs leading-5 text-muted-foreground">
          {p.description}
        </p>

        {/* Price & Unit footer */}
        <div className="mt-auto pt-3">
          <div className="flex items-baseline justify-between gap-2 border-t border-border/60 pt-3">
            <Price value={p.price} className="text-lg font-extrabold tabular-nums md:text-xl" />
            <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-secondary-foreground">
              {p.unit}
            </span>
          </div>

          {/* Actions */}
          {withQty ? (
            <div className="mt-3 flex items-center gap-2">
              <QtyStepper
                value={qty}
                onChange={setQty}
                className="h-9 shrink-0 rounded-xl border-border/80 bg-background/70"
              />
              <Button
                variant={added ? "default" : "gold"}
                size="sm"
                className={cn(
                  "h-9 flex-1 rounded-xl text-xs font-extrabold transition-all",
                  added && "bg-success text-success-foreground hover:bg-success/90",
                )}
                disabled={out}
                onClick={handleAdd}
              >
                {added ? (
                  <>
                    <Check className="h-4 w-4" />
                    تمت الإضافة
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" />
                    {out ? "غير متوفر" : "أضف"}
                  </>
                )}
              </Button>
            </div>
          ) : (
            <Button
              variant={added ? "default" : "gold"}
              size="sm"
              className={cn(
                "mt-3 h-10 w-full rounded-xl text-sm font-extrabold transition-all",
                added && "bg-success text-success-foreground hover:bg-success/90",
              )}
              disabled={out}
              onClick={handleAdd}
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" />
                  تمت الإضافة للسلة
                </>
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4" />
                  {out ? "غير متوفر حالياً" : "أضف إلى السلة"}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
