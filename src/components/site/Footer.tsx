import { Facebook, Globe, Instagram, Mail, Phone, Twitter } from "lucide-react";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";

export function Footer() {
  const { siteContact: contact, storeName } = useStore();
  return (
    <footer className="mt-8 rounded-t-[48px] border-t-4 border-gold bg-brown-grad text-brown-foreground">
      <div className="container-site flex flex-col items-center gap-6 py-6 md:flex-row md:justify-between">
        <img src={img.logoDark} alt="أبو طه" className="h-16 w-auto" />
        <div className="flex flex-col items-center gap-3 text-[15px] md:flex-row md:gap-0" dir="ltr">
          <a href={`https://${contact.web}`} className="flex items-center gap-2 px-6"><Globe className="h-5 w-5 text-gold-light" />{contact.web}</a>
          <span className="hidden h-6 w-px bg-gold/50 md:block" />
          <a href={`mailto:${contact.email}`} className="flex items-center gap-2 px-6"><Mail className="h-5 w-5 text-gold-light" />{contact.email}</a>
          <span className="hidden h-6 w-px bg-gold/50 md:block" />
          <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 px-6"><Phone className="h-5 w-5 text-gold-light" />{contact.phone}</a>
        </div>
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm">تابعنا على</span>
          <div className="flex gap-2">
            {[
              { Icon: Facebook, href: contact.facebook || "#", label: "فيسبوك" },
              { Icon: Instagram, href: contact.instagram || "#", label: "إنستغرام" },
              { Icon: Twitter, href: contact.twitter || "#", label: "إكس" },
              { Icon: Globe, href: contact.web ? `https://${contact.web.replace(/^https?:\/\//, "")}` : "#", label: "الموقع" },
            ].map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target={href.startsWith("http") ? "_blank" : undefined}
                rel={href.startsWith("http") ? "noreferrer" : undefined}
                aria-label={label}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/60 text-gold-light hover:bg-gold/20"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
      </div>
      <p className="pb-4 text-center text-xs opacity-70">© 2026 {storeName} — تطوير Mr. Hafez Rahim</p>
    </footer>
  );
}
