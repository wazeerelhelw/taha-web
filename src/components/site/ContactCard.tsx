import { Clock, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useStore, type SiteContactInfo } from "@/lib/store";

export function ContactCard({ overrideContact }: { overrideContact?: SiteContactInfo | null }) {
  const { siteContact } = useStore();
  const contact = overrideContact ?? siteContact;
  const rows = [
    ...(contact.phone
      ? [{ icon: Phone, label: "اتصل بنا", value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, "")}`, ltr: true }]
      : []),
    ...(contact.whatsapp
      ? [{ icon: MessageCircle, label: "واتساب", value: contact.whatsapp, href: `https://wa.me/${contact.whatsapp.replace(/[^\d]/g, "")}`, ltr: true }]
      : []),
    ...(contact.email
      ? [{ icon: Mail, label: "البريد الإلكتروني", value: contact.email, href: `mailto:${contact.email}`, ltr: true }]
      : []),
    ...(contact.web
      ? [{ icon: Globe, label: "الموقع الإلكتروني", value: contact.web, href: `https://${contact.web.replace(/^https?:\/\//, "")}`, ltr: true }]
      : []),
    ...(contact.workingHours
      ? [{ icon: Clock, label: "ساعات العمل", value: contact.workingHours, href: "", ltr: false }]
      : []),
    ...(contact.address
      ? [{ icon: MapPin, label: "العنوان", value: contact.address, href: contact.mapUrl || "", ltr: false }]
      : []),
  ];
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <h2 className="mb-4 text-xl font-extrabold">تواصل معنا</h2>
      <ul className="space-y-3">
        {rows.map((r) => {
          const content = (
            <>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-gold"><r.icon className="h-5 w-5" /></span>
              <span><span className="block text-sm text-muted-foreground">{r.label}</span><b dir={r.ltr ? "ltr" : "rtl"}>{r.value}</b></span>
            </>
          );
          return (
            <li key={r.label}>
              {r.href ? (
                <a href={r.href} target={r.href.startsWith("http") ? "_blank" : undefined} rel={r.href.startsWith("http") ? "noreferrer" : undefined} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary">
                  {content}
                </a>
              ) : (
                <div className="flex items-center gap-3 rounded-xl p-2">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
