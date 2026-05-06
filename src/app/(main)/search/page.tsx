import { SearchBar } from "@/components/search/SearchBar";
import { SearchResults } from "@/components/search/SearchResults";
import { AISearchAssistant } from "@/components/search/AISearchAssistant";
import { EmptyState } from "@/components/common/EmptyState";
import { listDevices } from "@/lib/db/devices";
import Link from "next/link";

export default async function SearchPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";
  const page = typeof searchParams.page === "string" ? Number(searchParams.page) : 1;
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;

  const { items, total } = q ? await listDevices(safePage, 24, { q }) : { items: [], total: 0 };
  const totalPages = q ? Math.max(1, Math.ceil(total / 24)) : 1;

  const hrefForPage = (targetPage: number) => `/search?q=${encodeURIComponent(q)}&page=${targetPage}`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="eyebrow">Search</p>
        <h1 className="page-title text-research-text">Search the catalog</h1>
        <p className="max-w-3xl text-sm leading-7 text-research-textMuted">
          {q ? `Showing ${items.length} results for "${q}" (${total} total).` : "Search devices, brands, and chipset names."}
        </p>
      </div>

      <div className="surface-panel p-5">
        <SearchBar />
      </div>
      <AISearchAssistant />

      {q ? (
        items.length > 0 ? (
          <>
            <SearchResults devices={items} />
            <div className="surface-panel flex items-center justify-between px-4 py-4">
              {safePage > 1 ? (
                <Link href={hrefForPage(safePage - 1)} className="text-primary underline">
                  Previous
                </Link>
              ) : (
                <span />
              )}
              {safePage < totalPages ? (
                <Link href={hrefForPage(safePage + 1)} className="text-primary underline">
                  Next
                </Link>
              ) : null}
            </div>
          </>
        ) : (
          <EmptyState title={`No results found for "${q}".`} />
        )
      ) : (
        <EmptyState title="Start typing above to search the catalog." />
      )}
    </div>
  );
}

