import type { Metadata } from "next";
import { Mail, Flag, Handshake, MessageSquare } from "lucide-react";
import { StaticPageLayout } from "@/components/common/StaticPageLayout";

export const metadata: Metadata = {
  title: "Contact | ilovegadgethub",
  description: "How to reach the ilovegadgethub editorial team for tips, corrections, partnerships, and support.",
};

const SUPPORT_EMAIL = "hello@ilovegadgethub.com";
const PRESS_EMAIL = "press@ilovegadgethub.com";
const PARTNERS_EMAIL = "partners@ilovegadgethub.com";
const CORRECTIONS_EMAIL = "corrections@ilovegadgethub.com";

const channels: Array<{ icon: typeof Mail; label: string; email: string; description: string }> = [
  {
    icon: MessageSquare,
    label: "General questions",
    email: SUPPORT_EMAIL,
    description: "Product feedback, account issues, or anything you can't find elsewhere on the site.",
  },
  {
    icon: Flag,
    label: "Corrections and fact-checks",
    email: CORRECTIONS_EMAIL,
    description: "Spot an error in a spec, review, or news article? Send the URL and the correction. We respond within two business days.",
  },
  {
    icon: Handshake,
    label: "Partnerships and review units",
    email: PARTNERS_EMAIL,
    description: "Press pitches, review unit loans, and brand partnerships. Please include product details, timing, and expected coverage scope.",
  },
  {
    icon: Mail,
    label: "Press",
    email: PRESS_EMAIL,
    description: "Media and press inquiries about ilovegadgethub itself.",
  },
];

export default function ContactPage() {
  return (
    <StaticPageLayout
      eyebrow="Contact"
      title="Get in touch."
      description="Pick the channel that matches what you need. We reply faster when messages are routed to the right inbox."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {channels.map(({ icon: Icon, label, email, description }) => (
          <a
            key={email}
            href={`mailto:${email}`}
            className="group flex gap-4 rounded-2xl border border-research-border bg-white/80 p-5 transition hover:-translate-y-0.5 hover:border-primary/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-research-muted text-research-text">
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-research-text">{label}</p>
              <p className="break-all text-sm font-medium text-primary group-hover:underline">{email}</p>
              <p className="text-sm leading-6 text-research-textMuted">{description}</p>
            </div>
          </a>
        ))}
      </div>

      <section className="space-y-3">
        <h2>Response times</h2>
        <p>
          We aim to reply to all inquiries within two business days. Corrections are prioritized and usually handled the same day. Partnership pitches that don&apos;t fit our editorial focus may not receive a response.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Security and privacy reports</h2>
        <p>
          If you&apos;ve found a vulnerability in this site or a concern about how we handle data, email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with the subject line &quot;Security&quot;. Please don&apos;t publicly disclose until we&apos;ve had a reasonable window to respond.
        </p>
      </section>
    </StaticPageLayout>
  );
}
