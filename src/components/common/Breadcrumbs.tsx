import Link from "next/link";

export function Breadcrumbs({ items }: { items: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-research-textMuted">
      {items.map((item, index) => (
        <span key={item.href} className="flex items-center gap-2">
          <Link href={item.href} className="transition hover:text-primary">{item.label}</Link>
          {index < items.length - 1 ? <span className="text-research-textMuted/60">/</span> : ""}
        </span>
      ))}
    </nav>
  );
}

