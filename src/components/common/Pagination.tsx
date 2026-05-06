import Link from "next/link";

type PaginationProps = {
  page: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
};

export function Pagination({ page, totalPages, hrefForPage }: PaginationProps) {
  if (totalPages <= 1) {
    return <p className="text-sm text-slate-500">Page 1 of 1</p>;
  }

  const visibleSet = new Set<number>([1, totalPages, page, page - 1, page + 1].filter((value) => value >= 1 && value <= totalPages));
  const pages = Array.from(visibleSet).sort((a, b) => a - b);
  const tokens: Array<number | "ellipsis"> = [];
  for (let index = 0; index < pages.length; index += 1) {
    const current = pages[index];
    const previous = pages[index - 1];
    if (index > 0 && current - previous > 1) tokens.push("ellipsis");
    tokens.push(current);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-0 py-3 text-sm">
      <p className="text-research-textMuted/90">
        Page {page} of {totalPages}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        {page > 1 ? (
          <Link href={hrefForPage(page - 1)} className="font-medium text-research-textMuted transition-colors hover:text-primary">Prev,</Link>
        ) : null}
        {tokens.map((token, index) =>
          token === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="text-research-textMuted">...,</span>
          ) : (
            <Link
              key={token}
              href={hrefForPage(token)}
              aria-current={token === page ? "page" : undefined}
              className={token === page ? "font-semibold text-primary" : "font-medium text-research-text transition-colors hover:text-primary"}
            >
              {token}
              {index < tokens.length - 1 ? "," : ""}
            </Link>
          ),
        )}
        {page < totalPages ? (
          <Link href={hrefForPage(page + 1)} className="font-medium text-research-textMuted transition-colors hover:text-primary">, Next</Link>
        ) : null}
      </div>
    </div>
  );
}

