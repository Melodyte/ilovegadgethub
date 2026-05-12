import type { Metadata } from "next";
import Link from "next/link";
import { StaticPageLayout } from "@/components/common/StaticPageLayout";

export const metadata: Metadata = {
  title: "Terms of Service | ilovegadgethub",
  description: "The rules that govern your use of ilovegadgethub.",
};

const LAST_UPDATED = "May 12, 2026";
const CONTACT_EMAIL = "hello@ilovegadgethub.com";
// TODO: Replace with the governing jurisdiction for your registered entity
// once you incorporate. Until then we default to Nigeria where the operator is based.
const GOVERNING_LAW = "Nigeria";

export default function TermsPage() {
  return (
    <StaticPageLayout
      eyebrow="Terms"
      title="Terms of Service"
      description="These terms govern your use of ilovegadgethub. By using the site you agree to them. If you don't, please stop using the site."
      updated={LAST_UPDATED}
    >
      <section className="space-y-3">
        <h2>1. Who these terms are between</h2>
        <p>
          These Terms of Service (the &quot;Terms&quot;) form a binding agreement between you (&quot;you&quot;, &quot;your&quot;) and ilovegadgethub (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;). They govern your access to and use of the ilovegadgethub website, apps, and related services (collectively, the &quot;Service&quot;).
        </p>
      </section>

      <section className="space-y-3">
        <h2>2. Eligibility</h2>
        <p>
          You may use the Service if you can form a binding contract with us under applicable law. If you are under the age of 13 (or the applicable minimum age in your country), you may not use the Service. If you are under 18, you may use the Service only with the consent of a parent or legal guardian.
        </p>
      </section>

      <section className="space-y-3">
        <h2>3. Accounts</h2>
        <p>
          Some features require an account. You agree to provide accurate information, keep your credentials secure, and take responsibility for activity on your account. Notify us promptly at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> if you suspect unauthorized access. We may suspend or terminate accounts that violate these Terms or create risk for our users or the Service.
        </p>
      </section>

      <section className="space-y-3">
        <h2>4. User-generated content</h2>
        <p>
          You may submit reviews, comments, and other content (&quot;User Content&quot;) through the Service. You retain ownership of your User Content. By submitting it, you grant us a worldwide, non-exclusive, royalty-free license to host, display, reproduce, adapt, and distribute that content in connection with operating and promoting the Service.
        </p>
        <p>
          You represent that your User Content is your own, that you have the right to share it, and that it doesn&apos;t infringe any third-party rights. We may remove or edit User Content that violates these Terms or our community standards.
        </p>
      </section>

      <section className="space-y-3">
        <h2>5. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Post content that is unlawful, defamatory, harassing, hateful, or sexually explicit.</li>
          <li>Impersonate any person or misrepresent your affiliation with any entity.</li>
          <li>Upload malware or attempt to probe, scan, or test the vulnerability of the Service.</li>
          <li>Interfere with or disrupt the Service or its servers.</li>
          <li>Scrape, crawl, or mass-download content except as permitted by our public API, RSS feed, or <code>robots.txt</code>.</li>
          <li>Use the Service to train machine-learning models without our prior written permission.</li>
          <li>Reverse engineer, decompile, or attempt to extract source code from the Service, except to the extent such restriction is prohibited by law.</li>
          <li>Violate any applicable law or these Terms.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>6. Our content</h2>
        <p>
          Editorial content, design, logos, and trademarks on the Service are owned by us or our licensors and are protected by copyright, trademark, and other laws. You may view and share links for personal, non-commercial use. Any other use — including republishing, bulk copying, or commercial redistribution — requires our prior written consent.
        </p>
        <p>
          Device images may originate from manufacturer press kits, Wikimedia Commons, or other licensed sources; those assets remain the property of their respective owners and are used in accordance with their licenses.
        </p>
      </section>

      <section className="space-y-3">
        <h2>7. Affiliate links and advertising</h2>
        <p>
          The Service may include affiliate links. When you click through and make a purchase, we may earn a commission at no additional cost to you. Affiliate relationships do not influence editorial coverage. Where relevant, we disclose the relationship alongside the link.
        </p>
      </section>

      <section className="space-y-3">
        <h2>8. Third-party services</h2>
        <p>
          The Service links to third-party websites, products, and services we do not control. We are not responsible for their content, policies, or practices. Your use of third-party services is governed by the terms and privacy policies of those providers.
        </p>
      </section>

      <section className="space-y-3">
        <h2>9. No warranty</h2>
        <p>
          Specifications, reviews, comparisons, and news on the Service are provided for informational purposes. We verify information from multiple sources and update pages when we learn of changes, but we make no warranty that the content is error-free, current, or suitable for any particular decision you make. The Service is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind, express or implied, including fitness for a particular purpose and non-infringement, to the fullest extent permitted by law.
        </p>
      </section>

      <section className="space-y-3">
        <h2>10. Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, ilovegadgethub and its affiliates, directors, employees, and agents will not be liable for any indirect, incidental, special, consequential, or punitive damages, or any loss of profits, revenue, data, or goodwill, arising out of or related to your use of the Service. Our aggregate liability for any claim related to the Service is limited to the greater of the amount you paid us in the twelve months preceding the claim or USD $100.
        </p>
      </section>

      <section className="space-y-3">
        <h2>11. Indemnification</h2>
        <p>
          You agree to indemnify and hold harmless ilovegadgethub from any claim, demand, or damages arising from your User Content, your use of the Service, or your breach of these Terms.
        </p>
      </section>

      <section className="space-y-3">
        <h2>12. Termination</h2>
        <p>
          You may stop using the Service and delete your account at any time. We may suspend or terminate your access at our discretion if you violate these Terms or create risk or legal exposure for us or other users. Sections that by their nature should survive termination (including sections 4, 6, 9, 10, 11, 13, and 14) will continue in effect.
        </p>
      </section>

      <section className="space-y-3">
        <h2>13. Governing law and disputes</h2>
        <p>
          These Terms are governed by the laws of {GOVERNING_LAW}, without regard to conflict-of-law principles. Any dispute arising out of or related to these Terms or the Service will be brought exclusively in the courts located in {GOVERNING_LAW}, and you consent to personal jurisdiction there. Nothing in this section limits consumer rights you may have under mandatory local law.
        </p>
      </section>

      <section className="space-y-3">
        <h2>14. Changes to these Terms</h2>
        <p>
          We may update these Terms to reflect changes to the Service, applicable law, or our business. Material changes will be notified in-app or by email where we have an address on file. The &quot;last updated&quot; date above always reflects the current version. Continued use after the effective date means you accept the updated Terms.
        </p>
      </section>

      <section className="space-y-3">
        <h2>15. Contact</h2>
        <p>
          Questions about these Terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. For privacy questions, see our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </StaticPageLayout>
  );
}
