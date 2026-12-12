import { createFileRoute } from "@tanstack/react-router";
import { FeaturesStrip, PageBanner, SectionTitle } from "@/components/site/Shared";
import { img } from "@/lib/images";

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
  return (
    <>
      <PageBanner image={img.hero} title="من نحن" subtitle="طعم أصيل وجودة فاخرة" />
      <section className="container-site py-10">
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <SectionTitle>لماذا أبو طه؟</SectionTitle>
            <p className="leading-8 text-muted-foreground">في أبو طه نصنع الحلويات الشرقية والغربية بأجود المكونات وبكل حب، من البقلاوة بالفستق الحلبي والكنافة النابلسية إلى الجاتوه والتشيز كيك. نحرص على الجودة في كل قطعة، ونوصل طلبك بسرعة إلى باب بيتك في القاهرة والجيزة.</p>
          </div>
          <img src={img.store1} alt="فرع أبو طه" className="w-full rounded-2xl object-cover shadow-card" />
        </div>
      </section>
      <FeaturesStrip />
    </>
  );
}
