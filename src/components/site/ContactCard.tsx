import { Globe, Mail, MessageCircle, Phone } from "lucide-react";
import { contact } from "@/lib/data";

export function ContactCard() {
  const rows = [
    { icon: Phone, label: "اتصل بنا", value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, "")}` },
    { icon: MessageCircle, label: "واتساب", value: contact.phone, href: `https://wa.me/${contact.whatsapp}` },
    { icon: Mail, label: "البريد الإلكتروني", value: contact.email, href: `mailto:${contact.email}` },
    { icon: Globe, label: "الموقع الإلكتروني", value: contact.web, href: `https://${contact.web}` },
  ];
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <h2 className="mb-4 text-xl font-extrabold">تواصل معنا</h2>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label}><a href={r.href} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-gold"><r.icon className="h-5 w-5" /></span>
            <span><span className="block text-sm text-muted-foreground">{r.label}</span><b dir="ltr">{r.value}</b></span>
          </a></li>
        ))}
      </ul>
    </div>
  );
}
