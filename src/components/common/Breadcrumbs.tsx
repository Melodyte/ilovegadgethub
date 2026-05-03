import Link from "next/link";

export function Breadcrumbs({ items }: { items: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
      {items.map((item, index) => (
        <span key={item.href}>
          <Link href={item.href} className="hover:text-primary">{item.label}</Link>
          {index < items.length - 1 ? " / " : ""}
        </span>
      ))}
    </nav>
  );
}

