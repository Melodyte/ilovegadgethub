import type { ReactNode } from "react";

type Props = {
  eyebrow: string;
  title: string;
  description?: string;
  updated?: string;
  children: ReactNode;
};

/**
 * Shared shell for About / Privacy / Terms / Contact. Keeps the hero, section
 * typography, and max-width consistent across informational pages.
 */
export function StaticPageLayout({ eyebrow, title, description, updated, children }: Props) {
  return (
    <article className="mx-auto max-w-3xl space-y-10 py-2">
      <header className="space-y-4 border-b border-research-border pb-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title text-research-text">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-base leading-8 text-research-textMuted sm:text-lg">{description}</p>
        ) : null}
        {updated ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-research-textMuted">
            Last updated {updated}
          </p>
        ) : null}
      </header>

      <div className="space-y-10 text-base leading-8 text-research-textMuted [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/40 [&_a]:underline-offset-4 [&_a:hover]:text-primary/80 [&_h2]:mt-2 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-research-text [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-research-text [&_strong]:text-research-text [&_li]:my-1 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6">
        {children}
      </div>
    </article>
  );
}
