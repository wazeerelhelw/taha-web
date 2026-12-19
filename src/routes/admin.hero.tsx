import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { inputCls, PageHead, Panel } from "@/components/admin/ui";
import { useHeroSlides, type HeroCta, type HeroSlide } from "@/lib/hero-slides";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken, isNetworkError } from "@/lib/api/client";

export const Route = createFileRoute("/admin/hero")({
  head: () => ({
    meta: [
      { title: "إدارة السلايدر الرئيسي | لوحة إدارة أبو طه" },
      { name: "description", content: "إضافة وتعديل وترتيب شرائح السلايدر الرئيسي في الصفحة الرئيسية." },
      { property: "og:title", content: "إدارة السلايدر الرئيسي | أبو طه" },
      { property: "og:description", content: "التحكم في صور ونصوص وروابط السلايدر الرئيسي." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminHeroSlider,
});

const presetImages = [
  { label: "الهيرو الافتراضي", url: img.hero },
  { label: "كنافة نابلسية", url: img.kunafaLarge },
  { label: "علبة هدايا", url: img.giftBox },
  { label: "فرع أبو طه", url: img.store1 },
  { label: "بنر المنتجات", url: img.bannerProducts },
  { label: "بنر الفروع", url: img.bannerBranches },
];

const linkLabels: Record<HeroCta["kind"], string> = {
  products: "صفحة المنتجات",
  offers: "صفحة العروض",
  branches: "صفحة الفروع",
  product: "منتج محدد",
};

function makeEmptySlide(): HeroSlide {
  return {
    id: `slide-${crypto.randomUUID().slice(0, 6)}`,
    image: img.hero,
    alt: "",
    title: ["", ""],
    sub: ["", ""],
    label: "",
    cta: "تسوق الآن",
    link: { kind: "products" },
    active: true,
  };
}

function SlidePreview({ slide }: { slide: HeroSlide }) {
  return (
    <div className="relative min-h-[210px] overflow-hidden rounded-2xl border border-gold/40 bg-brown-deep">
      {slide.image && (
        <img
          src={slide.image}
          alt={slide.alt || slide.label}
          className="absolute inset-y-0 left-0 h-full w-full object-cover md:w-[65%]"
        />
      )}
      <div className="absolute inset-0 bg-hero-fade" />
      <div className="relative flex h-full min-h-[210px] items-center p-6 md:p-8">
        <div className="max-w-md text-right">
          <h3 className="text-2xl font-extrabold leading-tight text-gold-light md:text-3xl">
            {slide.title[0] || "العنوان الرئيسي"}
            {slide.title[1] ? <><br />{slide.title[1]}</> : null}
          </h3>
          <p className="mt-2 text-sm text-brown-foreground md:text-base">
            {slide.sub[0] || "النص الفرعي للعرض"}
            {slide.sub[1] ? <><br />{slide.sub[1]}</> : null}
          </p>
          <span className="mt-4 inline-flex h-9 items-center rounded-xl bg-gold-grad px-6 text-sm font-extrabold text-brown-deep shadow-gold">
            {slide.cta || "تسوق الآن"}
          </span>
        </div>
      </div>
    </div>
  );
}

function mapApiSlide(raw: Record<string, unknown>): { slide: HeroSlide; version?: number } {
  const linkKind = (raw["linkKind"] || "products") as HeroCta["kind"];
  const link: HeroCta =
    linkKind === "product"
      ? { kind: "product", id: String(raw["linkProductId"] || "") }
      : { kind: linkKind };
  return {
    slide: {
      id: String(raw["id"] || ""),
      image: String(raw["imageUrl"] || raw["image"] || ""),
      alt: String(raw["alt"] || ""),
      title: [String(raw["titleLine1"] || ""), String(raw["titleLine2"] || "")],
      sub: [String(raw["subLine1"] || ""), String(raw["subLine2"] || "")],
      label: String(raw["label"] || ""),
      cta: String(raw["ctaText"] || "تسوق الآن"),
      link,
      active: raw["isActive"] !== false,
    },
    ...(typeof raw["version"] === "number" ? { version: raw["version"] } : {}),
  };
}

function slideToApiBody(s: HeroSlide) {
  return {
    imageUrl: s.image,
    alt: s.alt,
    titleLine1: s.title[0],
    titleLine2: s.title[1] || null,
    subLine1: s.sub[0] || null,
    subLine2: s.sub[1] || null,
    label: s.label,
    ctaText: s.cta,
    linkKind: s.link.kind,
    linkProductId: s.link.kind === "product" ? s.link.id : null,
    isActive: s.active,
  };
}

function AdminHeroSlider() {
  const { products } = useStore();
  const { slides, setSlides, resetSlides } = useHeroSlides();
  const [editing, setEditing] = useState<{ slide: HeroSlide; isNew: boolean } | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [versionMap, setVersionMap] = useState<Record<string, number>>({});
  const [orderEtag, setOrderEtag] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const loadSlides = useCallback(async () => {
    if (!getAccessToken("staff")) return;
    try {
      const res = await adminApi.listHeroSlides();
      const rows = Array.isArray(res.data?.data) ? (res.data.data as Record<string, unknown>[]) : [];
      const nextVersions: Record<string, number> = {};
      const mapped = rows.map((r) => {
        const m = mapApiSlide(r);
        if (m.version !== undefined) nextVersions[m.slide.id] = m.version;
        return m.slide;
      });
      if (mapped.length) {
        setSlides(mapped);
        setVersionMap(nextVersions);
      }
      setOrderEtag(res.etag);
    } catch {
      // Offline fallback keeps local slides
    }
  }, [setSlides]);

  useEffect(() => {
    void loadSlides();
    const handler = () => void loadSlides();
    window.addEventListener("abutaha-staff-ready", handler);
    return () => window.removeEventListener("abutaha-staff-ready", handler);
  }, [loadSlides]);

  const activeCount = slides.filter((s) => s.active).length;
  const previewSlide = slides.find((s) => s.id === previewId) ?? slides.find((s) => s.active) ?? slides[0];

  const move = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item!);
    setSlides(next);

    if (getAccessToken("staff") && orderEtag) {
      try {
        await adminApi.reorderHeroSlides(next.map((s) => s.id), orderEtag);
        await loadSlides();
      } catch (err) {
        if (err instanceof ApiProblemError) toast.error(err.messageAr || "تعذر حفظ الترتيب");
      }
    }
  };

  const toggleActive = async (id: string, active: boolean) => {
    setSlides(slides.map((s) => (s.id === id ? { ...s, active } : s)));
    if (getAccessToken("staff")) {
      try {
        const v = versionMap[id];
        await adminApi.updateHeroSlide(id, { isActive: active }, v !== undefined ? String(v) : undefined);
        await loadSlides();
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تحديث الشريحة");
          await loadSlides();
          return;
        }
      }
    }
    toast.success(active ? "تم تفعيل الشريحة" : "تم إخفاء الشريحة");
  };

  const removeSlide = async (id: string) => {
    if (slides.length <= 1) {
      toast.error("يجب الإبقاء على شريحة واحدة على الأقل");
      return;
    }
    if (getAccessToken("staff")) {
      try {
        await adminApi.deleteHeroSlide(id);
        setSlides(slides.filter((s) => s.id !== id));
        await loadSlides();
        toast.success("تم حذف الشريحة");
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر حذف الشريحة");
          return;
        }
        if (!isNetworkError(err)) {
          toast.error("تعذر حذف الشريحة");
          return;
        }
      }
    }
    setSlides(slides.filter((s) => s.id !== id));
    toast.success("تم حذف الشريحة");
  };

  const handleUploadSlideImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editing) return;
    if (!getAccessToken("staff")) {
      toast.error("يجب تسجيل الدخول أولاً لرفع الصور إلى الخادم");
      return;
    }
    setUploadingImage(true);
    try {
      const res = await adminApi.uploadMedia(file);
      setEditing((prev) => (prev ? { ...prev, slide: { ...prev.slide, image: res.url } } : prev));
      toast.success("تم رفع الصورة بنجاح");
    } catch (err) {
      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر رفع الصورة");
    } finally {
      setUploadingImage(false);
    }
  };

  const saveEditing = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const s = editing.slide;
    if (!s.image.trim() || !s.title[0].trim() || !s.cta.trim()) {
      toast.error("أكمل الصورة والعنوان الأول ونص الزر");
      return;
    }
    const cleaned: HeroSlide = {
      ...s,
      image: s.image.trim(),
      alt: s.alt.trim() || s.title[0].trim(),
      label: s.label.trim() || s.title[0].trim(),
      title: [s.title[0].trim(), s.title[1].trim()],
      sub: [s.sub[0].trim(), s.sub[1].trim()],
      cta: s.cta.trim(),
    };

    if (getAccessToken("staff")) {
      try {
        if (editing.isNew) {
          const created = await adminApi.createHeroSlide(slideToApiBody(cleaned));
          await loadSlides();
          toast.success("تمت إضافة الشريحة");
          setPreviewId(String(created["id"] || cleaned.id));
        } else {
          const v = versionMap[cleaned.id];
          await adminApi.updateHeroSlide(
            cleaned.id,
            slideToApiBody(cleaned),
            v !== undefined ? String(v) : undefined,
          );
          await loadSlides();
          toast.success("تم حفظ تعديلات الشريحة");
          setPreviewId(cleaned.id);
        }
        setEditing(null);
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر حفظ الشريحة");
          return;
        }
        if (!isNetworkError(err)) {
          toast.error("تعذر حفظ الشريحة");
          return;
        }
      }
    }

    if (editing.isNew) {
      setSlides([...slides, cleaned]);
      toast.success("تمت إضافة الشريحة");
    } else {
      setSlides(slides.map((x) => (x.id === cleaned.id ? cleaned : x)));
      toast.success("تم حفظ تعديلات الشريحة");
    }
    setPreviewId(cleaned.id);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <PageHead title="إدارة السلايدر الرئيسي">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl"
            onClick={() => {
              resetSlides();
              toast.success("تمت استعادة الشرائح الافتراضية");
            }}
          >
            <RotateCcw className="h-4 w-4" /> استعادة الافتراضي
          </Button>
          <Button
            type="button"
            variant="gold"
            className="h-10 rounded-xl"
            onClick={() => setEditing({ slide: makeEmptySlide(), isNew: true })}
          >
            <Plus className="h-4 w-4" /> إضافة شريحة
          </Button>
        </div>
      </PageHead>

      <p className="text-sm text-muted-foreground">
        الشرائح المفعّلة تظهر فوراً في الصفحة الرئيسية ({activeCount} مفعّلة من أصل {slides.length}). تُحفظ التعديلات في المتصفح (<code className="rounded bg-muted px-1.5 py-0.5 text-xs">abutaha-hero-slides-v1</code>).
      </p>

      {previewSlide && (
        <Panel title={`معاينة مباشرة: ${previewSlide.label || previewSlide.title[0]}`}>
          <SlidePreview slide={previewSlide} />
        </Panel>
      )}

      <div className="space-y-3">
        {slides.map((s, idx) => (
          <div
            key={s.id}
            onClick={() => setPreviewId(s.id)}
            className={`flex cursor-pointer flex-col gap-4 rounded-2xl border bg-card p-4 shadow-card transition-colors sm:flex-row sm:items-center ${
              previewSlide?.id === s.id ? "border-gold ring-1 ring-gold/40" : "border-border hover:border-gold/50"
            }`}
          >
            <img
              src={s.image}
              alt={s.alt}
              className="h-24 w-full shrink-0 rounded-xl border border-border object-cover sm:w-40"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-extrabold text-brown-deep">
                  #{idx + 1}
                </span>
                <b className="truncate text-base">{s.title[0]} {s.title[1]}</b>
                {!s.active && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                    مخفية
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {s.sub[0]} {s.sub[1]}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 font-bold text-brown">
                  الزر: {s.cta}
                </span>
                <span className="text-muted-foreground">
                  الرابط: {linkLabels[s.link.kind]}
                  {s.link.kind === "product" ? ` (${products.find((p) => p.id === (s.link as { kind: "product"; id: string }).id)?.name ?? s.link.id})` : ""}
                </span>
              </div>
            </div>

            <div
              className="flex flex-wrap items-center gap-2 sm:shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Switch
                dir="ltr"
                aria-label={`تفعيل شريحة ${s.label}`}
                checked={s.active}
                onCheckedChange={(v) => toggleActive(s.id, v)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                disabled={idx === 0}
                aria-label="تحريك للأعلى"
                onClick={() => move(idx, -1)}
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                disabled={idx === slides.length - 1}
                aria-label="تحريك للأسفل"
                onClick={() => move(idx, 1)}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                aria-label={`تعديل شريحة ${s.label}`}
                onClick={() => setEditing({ slide: { ...s, title: [...s.title], sub: [...s.sub] }, isNew: false })}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-destructive"
                aria-label={`حذف شريحة ${s.label}`}
                onClick={() => removeSlide(s.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Slide Modal */}
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent dir="rtl" className="max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl">
          <DialogTitle>{editing?.isNew ? "إضافة شريحة جديدة" : "تعديل الشريحة"}</DialogTitle>
          <DialogDescription>عدّل الصورة والعناوين ورابط الزر مع معاينة فورية قبل الحفظ.</DialogDescription>

          {editing && (
            <form onSubmit={saveEditing} className="space-y-4">
              <SlidePreview slide={editing.slide} />

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-bold">
                  <span>العنوان — السطر الأول *</span>
                  <input
                    required
                    value={editing.slide.title[0]}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        slide: { ...editing.slide, title: [e.target.value, editing.slide.title[1]] },
                      })
                    }
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>العنوان — السطر الثاني</span>
                  <input
                    value={editing.slide.title[1]}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        slide: { ...editing.slide, title: [editing.slide.title[0], e.target.value] },
                      })
                    }
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>الوصف — السطر الأول</span>
                  <input
                    value={editing.slide.sub[0]}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        slide: { ...editing.slide, sub: [e.target.value, editing.slide.sub[1]] },
                      })
                    }
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>الوصف — السطر الثاني</span>
                  <input
                    value={editing.slide.sub[1]}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        slide: { ...editing.slide, sub: [editing.slide.sub[0], e.target.value] },
                      })
                    }
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>نص الزر *</span>
                  <input
                    required
                    value={editing.slide.cta}
                    onChange={(e) => setEditing({ ...editing, slide: { ...editing.slide, cta: e.target.value } })}
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>وجهة الرابط</span>
                  <select
                    value={editing.slide.link.kind}
                    onChange={(e) => {
                      const kind = e.target.value as HeroCta["kind"];
                      const link: HeroCta =
                        kind === "product"
                          ? { kind: "product", id: products[0]?.id ?? "kunafa-nabulsi" }
                          : { kind };
                      setEditing({ ...editing, slide: { ...editing.slide, link } });
                    }}
                    className={`${inputCls} w-full rounded-xl`}
                  >
                    <option value="products">صفحة المنتجات</option>
                    <option value="offers">صفحة العروض</option>
                    <option value="branches">صفحة الفروع</option>
                    <option value="product">منتج محدد</option>
                  </select>
                </label>
                {editing.slide.link.kind === "product" && (
                  <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                    <span>اختر المنتج</span>
                    <select
                      value={editing.slide.link.id}
                      onChange={(e) =>
                        setEditing({ ...editing, slide: { ...editing.slide, link: { kind: "product", id: e.target.value } } })
                      }
                      className={`${inputCls} w-full rounded-xl`}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                  <span>رابط الصورة *</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      required
                      dir="ltr"
                      value={editing.slide.image}
                      onChange={(e) => setEditing({ ...editing, slide: { ...editing.slide, image: e.target.value } })}
                      placeholder="/images/hero.jpg"
                      className={`${inputCls} min-w-[200px] flex-1 rounded-xl text-right`}
                    />
                    <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary px-3 text-xs font-bold text-foreground hover:bg-secondary/80">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingImage ? "جاري الرفع..." : "رفع صورة"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        className="hidden"
                        onChange={(e) => void handleUploadSlideImage(e)}
                      />
                    </label>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {presetImages.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setEditing({ ...editing, slide: { ...editing.slide, image: preset.url } })}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          editing.slide.image === preset.url
                            ? "border-gold bg-secondary text-brown-deep"
                            : "border-border bg-card hover:bg-muted"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>اسم مختصر للشريحة</span>
                  <input
                    value={editing.slide.label}
                    onChange={(e) => setEditing({ ...editing, slide: { ...editing.slide, label: e.target.value } })}
                    placeholder="مثال: عروض الموسم"
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
                <label className="grid gap-1 text-sm font-bold">
                  <span>وصف الصورة (Alt Text)</span>
                  <input
                    value={editing.slide.alt}
                    onChange={(e) => setEditing({ ...editing, slide: { ...editing.slide, alt: e.target.value } })}
                    placeholder="وصف للصورة لمحركات البحث"
                    className={`${inputCls} w-full rounded-xl`}
                  />
                </label>
              </div>

              <div className="flex gap-2 border-t border-border pt-4">
                <Button type="submit" variant="gold" className="h-11 px-8">حفظ الشريحة</Button>
                <Button type="button" variant="outline" className="h-11" onClick={() => setEditing(null)}>إلغاء</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
