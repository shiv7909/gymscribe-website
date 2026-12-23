import { MessageCircle } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { whatsappLink } from "@/lib/whatsapp";

/** Opens the member's WhatsApp chat, empty. Reminders are sent automatically by the backend. */
export function ChatLink({ name, phone, variant = "secondary" }: { name: string; phone: string; variant?: "secondary" | "onDark" }) {
  const href = whatsappLink(phone);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp chat with ${name} (opens in a new tab)`}
      className={buttonClass(variant, true)}
    >
      <MessageCircle size={16} aria-hidden="true" />
      WhatsApp
    </a>
  );
}
