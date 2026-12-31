import { textLinkClass } from "@/components/ui";
import { site } from "@/lib/site";

export const NeedHelp = () => (
  <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
    Need help?{" "}
    <a href={`https://wa.me/${site.supportWhatsApp}`} className={textLinkClass}>Message us on WhatsApp</a>{" "}
    or{" "}
    <a href={`mailto:${site.supportEmail}`} className={textLinkClass}>send an email</a>.
  </p>
);
