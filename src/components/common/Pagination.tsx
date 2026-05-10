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

  const pages =
    totalPages <= 9
      ? Array.from({ length: totalPages }, (_, index) => index + 1)
      : [...Array.from({ length: 8 }, (_, index) => index + 1), totalPages];
  const tokens: Array<number | "ellipsis"> = [];
  for (let index = 0; index < pages.length; index += 1) {
    const current = pages[index];
    const previous = pages[index - 1];
    if (index > 0 && current - previous > 1) tokens.push("ellipsis");
    tokens.push(current);
  }

  const baseLink =
    "inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-research-border/60 bg-white/60 px-2 text-sm transition-colors hover:border-primary/40 hover:text-primary dark:bg-slate-900/40";
  const activeLink =
    "inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-primary/50 bg-primary/10 px-2 text-sm font-semibold text-primary";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-research-border/80 px-0 py-4 text-sm">
      <p className="text-research-textMuted/90">
        Page {page} of {totalPages}
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {page > 1 ? (
          <Link href={hrefForPage(page - 1)} className={`${baseLink} px-3 font-medium text-research-textMuted`} aria-label="Previous page">Prev</Link>
        ) : null}
        {tokens.map((token, index) =>
          token === "ellipsis" ? (
            <span key={`ellipsis-${index}`} className="px-1 text-research-textMuted">...</span>
          ) : (
            <Link
              key={token}
              href={hrefForPage(token)}
              aria-current={token === page ? "page" : undefined}
              aria-label={`Page ${token}`}
              className={token === page ? activeLink : `${baseLink} text-research-text`}
            >
              {token}
            </Link>
          ),
        )}
        {page < totalPages ? (
          <Link href={hrefForPage(page + 1)} className={`${baseLink} px-3 font-medium text-research-textMuted`} aria-label="Next page">Next</Link>
        ) : null}
      </div>
    </div>
  );
}

