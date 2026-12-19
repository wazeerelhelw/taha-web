import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { FeaturesStrip, PageBanner, SectionTitle } from "@/components/site/Shared";
import { fmt } from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "من نحن | أبو طه للحلويات" },
      { name: "description", content: "قصة أبو طه للحلويات: طعم أصيل وجودة فاخرة منذ سنوات." },
      { property: "og:title", content: "من نحن | أبو طه" },
      { property: "og:description", content: "طعم أصيل وجودة فاخرة." },
    ],
  }),
  component: About,
});

function About() {
  const { storeName, branches, visibleProducts } = useStore();
  const showcaseImage = branches[0]?.image || img.store1;
  return (
    <>
      <PageBanner image={img.hero} title="من نحن" subtitle={`${storeName} — طعم أصيل وجودة فاخرة`} />
      <section className="container-site py-10">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <SectionTitle>لماذا {storeName}؟</SectionTitle>
            <p className="leading-8 text-muted-foreground">
              في {storeName} نصنع الحلويات الشرقية والغربية بأجود المكونات وبكل حب، من البقلاوة بالفستق الحلبي والكنافة النابلسية إلى الجاتوه والتشيز كيك. نحرص على الجودة في كل قطعة، ونوصل طلبك بسرعة إلى باب بيتك في القاهرة والجيزة.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1 sm:max-w-sm">
              <div className="rounded-2xl border border-border bg-card p-4 text-center shadow-card">
                <b className="block text-2xl font-extrabold text-brown">{fmt(visibleProducts.length)}</b>
                <span className="text-xs text-muted-foreground">صنف متوفر</span>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4 text-center shadow-card">
                <b className="block text-2xl font-extrabold text-brown">{fmt(branches.length)}</b>
                <span className="text-xs text-muted-foreground">فرع في خدمتكم</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild variant="gold" className="h-11 px-7">
                <Link to="/products" search={{ q: undefined, cat: undefined }}>تصفح المنتجات</Link>
              </Button>
              <Button asChild variant="outline" className="h-11 px-7">
                <Link to="/branches">فروعنا</Link>
              </Button>
            </div>
          </div>
          <img src={showcaseImage} alt={storeName} className="w-full rounded-2xl object-cover shadow-card" />
        </div>
      </section>
      <FeaturesStrip />
    </>
  );
}
