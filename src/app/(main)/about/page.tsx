import type { Metadata } from "next";
import Link from "next/link";
import { StaticPageLayout } from "@/components/common/StaticPageLayout";

export const metadata: Metadata = {
  title: "About | ilovegadgethub",
  description: "The mission, approach, and people behind ilovegadgethub.",
};

export default function AboutPage() {
  return (
    <StaticPageLayout
      eyebrow="About"
      title="Straight answers about the devices you use."
      description="ilovegadgethub is an independent reference for smartphones and personal technology. We publish specs, reviews, comparisons, and news written to help you choose, understand, and get more out of the devices in your pocket."
    >
      <section className="space-y-3">
        <h2>Why we built this</h2>
        <p>
          Most phone coverage is noisy. You land on a spec page wrapped in four pop-ups, skim a review written for clicks, and still can&apos;t answer the simple question: <em>is this device right for me?</em> We started ilovegadgethub to fix that. A clean catalog, honest reviews, side-by-side comparisons, and news focused on things that actually change what you can do with your phone.
        </p>
      </section>

      <section className="space-y-3">
        <h2>What you&apos;ll find here</h2>
        <ul>
          <li><strong>A growing device database</strong> with full specifications, release dates, and multi-source verification so the numbers match reality.</li>
          <li><strong>Reviews and buyer guides</strong> grounded in the specs, not the press release. We name the tradeoffs.</li>
          <li><strong>Side-by-side comparison</strong> that highlights differences rather than hiding them.</li>
          <li><strong>Daily news</strong> covering launches, leaks, and platform updates — no rumor-as-fact, no rewritten press releases.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2>How we work</h2>
        <p>
          Every device entry starts from manufacturer specifications, then gets cross-checked against regulatory filings and independent hands-on reporting. When sources disagree, we mark it. When specifications change after launch, we update the page and log the change.
        </p>
        <p>
          News is written by humans. We use automation to monitor sources and flag candidates, but every published story is reviewed, edited, and credited — with a link back to the original source every time.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Independence</h2>
        <p>
          We may earn a commission when you buy through affiliate links, clearly marked as such. Those commissions do not influence coverage. Manufacturers do not preview or approve what we publish. We accept review units when available, and we return or disclose them per industry practice. If we ever get this wrong, tell us.
        </p>
      </section>

      <section className="space-y-3">
        <h2>Get in touch</h2>
        <p>
          Corrections, tips, partnership inquiries, or anything else — our <Link href="/contact">contact page</Link> lists the right channel for each.
        </p>
      </section>
    </StaticPageLayout>
  );
}
