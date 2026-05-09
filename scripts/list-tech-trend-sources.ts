import { TECH_TREND_SOURCES } from "@/config/techTrendSources";

function main() {
  const rows = TECH_TREND_SOURCES
    .slice()
    .sort((a, b) => b.priority - a.priority)
    .map((source) => ({
      id: source.id,
      name: source.name,
      enabled: source.enabled,
      priority: source.priority,
      cadence: source.cadence,
      kind: source.kind,
      category: source.preferredCategory,
      topics: source.defaultTopics.join(", "),
      feedUrl: source.feedUrl,
      listingUrl: source.listingUrl || "",
    }));

  console.table(rows);
}

main();
