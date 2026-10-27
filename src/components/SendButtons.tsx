import { useState } from "react";
import { Check, Copy, Mail, MessageCircle } from "lucide-react";
import { emailFrom, mailtoHref } from "../i18n/email";
import type { Lang } from "../i18n/templates";
import { useT } from "../i18n/ui";
import { useStore } from "../state/store";

/** Copy, WhatsApp and Email, side by side. Nothing is sent until the person chooses to. */
export function SendButtons({
  text,
  email,
  size = "sm",
  copyLabel,
  waLabel,
}: {
  text: string;
  email: { lang: Lang; name?: string | null; kind: string; id?: string; to?: string };
  size?: "sm" | "md";
  copyLabel?: string;
  waLabel?: string;
}) {
  const t = useT();
  // Reaching out from here counts as contacting the applicant (Acquisition tab); recruitment posts have no ID.
  const record = (via: "WhatsApp" | "Email" | "Copied message") => email.id && useStore.getState().recordContact(email.id, via);
  const [copied, setCopied] = useState(false);
  const sm = size === "sm" ? " btn-sm" : "";
  const icon = size === "sm" ? 14 : 16;
  const mail = mailtoHref(emailFrom(text, email), email.to);
  return (
    <div className="flex flex-wrap gap-2">
      <button
        className={`btn-secondary${sm}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            record("Copied message");
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          } catch {
            /* clipboard blocked */
          }
        }}
      >
        {copied ? <Check size={icon} aria-hidden="true" /> : <Copy size={icon} aria-hidden="true" />} {copied ? t("copied") : copyLabel ?? t("copy")}
      </button>
      <a className={`btn${sm} bg-[#117A43] text-white hover:bg-[#0D6537]`} href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => record("WhatsApp")}>
        <MessageCircle size={icon} aria-hidden="true" /> {waLabel ?? t("whatsapp")}
      </a>
      <a className={`btn-primary${sm}`} href={mail} onClick={() => record("Email")} title="Sends a formal version of this message, with a subject, greeting and signature">
        <Mail size={icon} aria-hidden="true" /> {t("email")}
      </a>
    </div>
  );
}
