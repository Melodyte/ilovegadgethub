import type { Metadata } from "next";
import Link from "next/link";
import { StaticPageLayout } from "@/components/common/StaticPageLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | ilovegadgethub",
  description: "How ilovegadgethub collects, uses, and protects your information.",
};

const LAST_UPDATED = "May 12, 2026";
const CONTACT_EMAIL = "privacy@ilovegadgethub.com";

export default function PrivacyPage() {
  return (
    <StaticPageLayout
      eyebrow="Privacy"
      title="Privacy Policy"
      description="This policy explains what we collect, why, and what your options are. Short version: we collect the minimum we need to run the site and serve you content, we don't sell personal data, and you can reach us any time to ask, correct, or delete."
      updated={LAST_UPDATED}
    >
      <section className="space-y-3">
        <h2>1. Who we are</h2>
        <p>
          &quot;ilovegadgethub&quot;, &quot;we&quot;, &quot;us&quot;, and &quot;our&quot; refer to the operator of <Link href="/">ilovegadgethub.com</Link>. Questions about this policy can be sent to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. What we collect</h2>
        <p>We keep collection narrow and purposeful.</p>
        <ul>
          <li><strong>Account data.</strong> If you create an account, we store your email, display name, profile image (optional), and an encrypted password hash. If you sign in with Google or GitHub, we receive your email, name, and profile image from that provider.</li>
          <li><strong>Content you submit.</strong> Reviews, comments, favorites, and comparisons you create are stored against your account. Published content is public by design.</li>
          <li><strong>Usage and device data.</strong> Standard server logs: IP address, user agent, pages visited, referrer, and timestamps. We use this to operate the site, detect abuse, and measure performance.</li>
          <li><strong>Analytics.</strong> If enabled, we use Google Analytics and Vercel Analytics to understand aggregate traffic patterns. Both are configured to avoid collecting personally identifying details where possible.</li>
          <li><strong>Cookies and local storage.</strong> We use a session cookie to keep you signed in and local storage to remember preferences like theme. Analytics tools set their own cookies; you can block them in your browser.</li>
        </ul>
        <p>
          We do not collect precise location, contacts, payment details, or any special categories of personal data (health, political views, etc.).
        </p>
      </section>

      <section className="space-y-3">
        <h2>3. How we use your information</h2>
        <ul>
          <li>Operate and secure the site (authentication, rate limiting, abuse detection).</li>
          <li>Deliver the features you request (publishing a review, saving a favorite, comparing devices).</li>
          <li>Send transactional email you&apos;ve opted into (account verification, optional newsletter, notifications you enable).</li>
          <li>Improve the product through aggregated analytics and error monitoring.</li>
          <li>Comply with legal obligations.</li>
        </ul>
        <p>
          We do not use your personal data to train AI models, and we do not sell personal data to third parties.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. Who we share data with</h2>
        <p>We share the minimum needed with service providers who help us run the site:</p>
        <ul>
          <li><strong>Hosting and infrastructure:</strong> Vercel (United States).</li>
          <li><strong>Database:</strong> Supabase / Vercel Postgres.</li>
          <li><strong>Authentication providers you choose:</strong> Google, GitHub.</li>
          <li><strong>Email delivery:</strong> Resend or your configured SMTP provider, for transactional messages only.</li>
          <li><strong>Analytics:</strong> Google Analytics, Vercel Analytics.</li>
          <li><strong>Error monitoring:</strong> Sentry (if enabled).</li>
        </ul>
        <p>
          Each provider processes data only on our instructions and under their own security obligations. We may disclose information if required by law or to protect the rights, property, or safety of ilovegadgethub, our users, or the public.
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Data retention</h2>
        <p>
          Account data is retained while your account is active. Delete your account at any time from your profile, or email us to request deletion; we will remove account data within 30 days, except where we must retain specific records for legal or fraud-prevention purposes. Server logs are retained for up to 90 days in the normal course.
        </p>
      </section>

      <section className="space-y-3">
        <h2>6. Your rights</h2>
        <p>Depending on where you live, you may have the right to:</p>
        <ul>
          <li>Access the personal data we hold about you.</li>
          <li>Correct inaccurate data.</li>
          <li>Request deletion of your data.</li>
          <li>Restrict or object to certain processing.</li>
          <li>Port your data to another service.</li>
          <li>Withdraw consent where processing relies on consent.</li>
          <li>Lodge a complaint with your local data protection authority.</li>
        </ul>
        <p>
          To exercise any of these rights, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We respond within 30 days.
        </p>
      </section>

      <section className="space-y-3">
        <h2>7. Children</h2>
        <p>
          ilovegadgethub is not directed at children under 13. We don&apos;t knowingly collect personal data from children under 13. If you believe a child has provided us with personal data, contact us and we will delete it.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. International transfers</h2>
        <p>
          Our infrastructure is primarily hosted in the United States. If you access ilovegadgethub from outside the US, your data will be transferred to and processed there. We rely on standard contractual clauses and comparable safeguards where applicable.
        </p>
      </section>

      <section className="space-y-3">
        <h2>9. Security</h2>
        <p>
          We use industry-standard safeguards including TLS in transit, encrypted storage at rest, role-based access controls, and regular dependency updates. No system is perfectly secure — if you suspect an incident, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we will investigate promptly.
        </p>
      </section>

      <section className="space-y-3">
        <h2>10. Changes to this policy</h2>
        <p>
          We may update this policy to reflect product, legal, or regulatory changes. The &quot;last updated&quot; date at the top of this page always reflects the current version. Material changes will be notified in-app or by email to registered users.
        </p>
      </section>

      <section className="space-y-3">
        <h2>11. Contact</h2>
        <p>
          Privacy questions, data requests, or complaints: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>
    </StaticPageLayout>
  );
}
