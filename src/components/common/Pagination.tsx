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

  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, page + 2);
  const pages = Array.from({ length: windowEnd - windowStart + 1 }, (_, index) => windowStart + index);

  return (
    <div className="surface-panel rounded-none border-x-0 flex flex-wrap items-center justify-between gap-3 px-0 py-4 text-sm">
      <p className="text-research-textMuted">
        Page {page} of {totalPages}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {page > 1 ? (
          <Link
            href={hrefForPage(page - 1)}
            className="border border-research-border bg-research-elevated px-4 py-2 font-semibold text-research-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            Previous
          </Link>
        ) : null}
        {pages.map((targetPage) => (
          <Link
            key={targetPage}
            href={hrefForPage(targetPage)}
            aria-current={targetPage === page ? "page" : undefined}
            className={`border px-4 py-2 font-semibold transition-colors ${
              targetPage === page
                ? "border-primary bg-primary text-white"
                : "border-research-border bg-research-elevated text-research-text hover:border-primary/40 hover:text-primary"
            }`}
          >
            {targetPage}
          </Link>
        ))}
        {page < totalPages ? (
          <Link
            href={hrefForPage(page + 1)}
            className="border border-research-border bg-research-elevated px-4 py-2 font-semibold text-research-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            Next
          </Link>
        ) : null}
      </div>
    </div>
  );
}

