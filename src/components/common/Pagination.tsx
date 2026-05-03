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
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
      <p className="text-slate-500">
        Page {page} of {totalPages}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {page > 1 ? (
          <Link
            href={hrefForPage(page - 1)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 transition-colors hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-200"
          >
            Previous
          </Link>
        ) : null}
        {pages.map((targetPage) => (
          <Link
            key={targetPage}
            href={hrefForPage(targetPage)}
            aria-current={targetPage === page ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              targetPage === page
                ? "bg-primary text-white"
                : "border border-slate-300 text-slate-700 hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-200"
            }`}
          >
            {targetPage}
          </Link>
        ))}
        {page < totalPages ? (
          <Link
            href={hrefForPage(page + 1)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-slate-700 transition-colors hover:border-primary hover:text-primary dark:border-slate-700 dark:text-slate-200"
          >
            Next
          </Link>
        ) : null}
      </div>
    </div>
  );
}

