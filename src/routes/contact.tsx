import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ContactCard } from "@/components/site/ContactCard";
import { FeaturesStrip, PageBanner } from "@/components/site/Shared";
import { img } from "@/lib/images";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "تواصل معنا | أبو طه للحلويات" },
      { name: "description", content: "تواصل مع أبو طه للحلويات بالهاتف أو واتساب أو البريد الإلكتروني." },
      { property: "og:title", content: "تواصل مع أبو طه" },
      { property: "og:description", content: "نسعد بخدمتك طوال أيام الأسبوع." },
    ],
  }),
  component: ContactPage,
});

const field = "h-11 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-ring";
function ContactPage() {
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setSent(true); toast.success("تم إرسال رسالتك، سنرد عليك قريباً"); e.currentTarget.reset(); };
  return (
    <>
      <PageBanner image={img.bannerBranches} title="تواصل معنا" subtitle="نسعد بخدمتك طوال أيام الأسبوع" icon={<MessageSquare className="hidden h-14 w-14 text-gold-light md:block" />} />
      <div className="container-site grid gap-6 py-10 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card">
          <h2 className="text-xl font-extrabold">أرسل لنا رسالة</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input required name="name" placeholder="الاسم" aria-label="الاسم" className={field} />
            <input required name="phone" type="tel" placeholder="رقم الهاتف" aria-label="رقم الهاتف" className={field} />
          </div>
          <textarea required name="msg" rows={5} placeholder="رسالتك" aria-label="رسالتك" className={`${field} h-auto py-3`} />
          <Button type="submit" variant="brown" className="h-12 w-full">إرسال</Button>
          {sent && <p className="text-sm text-success">✓ تم استلام رسالتك</p>}
        </form>
        <ContactCard />
      </div>
      <FeaturesStrip />
    </>
  );
}
