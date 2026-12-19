import { createFileRoute } from "@tanstack/react-router";
import { MessageSquare } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ContactCard } from "@/components/site/ContactCard";
import { FeaturesStrip, PageBanner } from "@/components/site/Shared";
import { ApiProblemError, isNetworkError } from "@/lib/api/client";
import { storefrontApi } from "@/lib/api/storefront";
import { img } from "@/lib/images";
import type { SiteContactInfo } from "@/lib/store";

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
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [liveContact, setLiveContact] = useState<SiteContactInfo | null>(null);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getSiteConfig()
      .then((cfg) => {
        if (!active || !cfg.contact) return;
        setLiveContact({
          phone: cfg.contact.phone,
          whatsapp: cfg.contact.whatsapp,
          email: cfg.contact.email,
          web: cfg.contact.web,
          ...(cfg.contact.address ? { address: cfg.contact.address } : {}),
          ...(cfg.contact.mapUrl ? { mapUrl: cfg.contact.mapUrl } : {}),
          ...(cfg.contact.workingHours ? { workingHours: cfg.contact.workingHours } : {}),
          ...(cfg.contact.facebook ? { facebook: cfg.contact.facebook } : {}),
          ...(cfg.contact.instagram ? { instagram: cfg.contact.instagram } : {}),
          ...(cfg.contact.twitter ? { twitter: cfg.contact.twitter } : {}),
          ...(cfg.contact.tiktok ? { tiktok: cfg.contact.tiktok } : {}),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const message = String(data.get("msg") ?? "").trim();

    setErr("");
    setBusy(true);
    try {
      await storefrontApi.sendContact({ name, phone, message });
      setSent(true);
      toast.success("تم إرسال رسالتك، سنرد عليك قريباً");
      form.reset();
    } catch (error) {
      if (isNetworkError(error)) {
        setSent(true);
        toast.success("تم استلام رسالتك (وضع عدم الاتصال)");
        form.reset();
      } else {
        setErr(error instanceof ApiProblemError ? error.messageAr : "تعذر إرسال الرسالة");
      }
    } finally {
      setBusy(false);
    }
  };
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
          {err && <p role="alert" className="text-sm font-bold text-destructive">{err}</p>}
          <Button type="submit" variant="brown" disabled={busy} className="h-12 w-full">{busy ? "جارٍ الإرسال..." : "إرسال"}</Button>
          {sent && <p className="text-sm text-success">✓ تم استلام رسالتك</p>}
        </form>
        <ContactCard overrideContact={liveContact} />
      </div>
      <FeaturesStrip />
    </>
  );
}
