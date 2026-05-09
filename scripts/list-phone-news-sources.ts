import { TECH_TREND_SOURCES } from "@/config/techTrendSources";

function main() {
  const rows = TECH_TREND_SOURCES.filter((source) => source.kind === "company_newsroom")
    .slice()
    .sort((a, b) => b.priority - a.priority)
    .map((source) => ({
      id: source.id,
      name: source.name,
      enabled: source.enabled,
      priority: source.priority,
      listingUrl: source.listingUrl || "",
      homepageUrl: source.homepageUrl,
      linkSelector: source.linkSelector || "",
    }));

  console.table(rows);
}

main();
