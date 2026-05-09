export type TechTrendTopic =
  | "AI"
  | "CHIPSETS"
  | "MOBILE_OS"
  | "WEARABLES"
  | "CONNECTIVITY"
  | "POLICY"
  | "SECURITY"
  | "INDUSTRY";

export type SourceKind = "publisher_rss" | "company_newsroom" | "developer_blog" | "standards_body" | "aggregator";
export type SourceCadence = "hourly" | "daily" | "twice_daily";

export type TechTrendSource = {
  id: string;
  name: string;
  kind: SourceKind;
  feedUrl: string;
  homepageUrl: string;
  listingUrl?: string;
  linkSelector?: string;
  includeTitleKeywords?: string[];
  excludeTitleKeywords?: string[];
  enabled: boolean;
  allowRewrite: boolean;
  queueOnly: boolean;
  cadence: SourceCadence;
  priority: number;
  defaultTopics: TechTrendTopic[];
  preferredCategory: "NEWS" | "RUMOR" | "LAUNCH_EVENT" | "GUIDE";
  baseTags: string[];
};

export const TECH_TREND_SOURCES: TechTrendSource[] = [
  {
    id: "gsmarena_news_rss",
    name: "GSMArena News",
    kind: "publisher_rss",
    feedUrl: "https://www.gsmarena.com/rss-news-reviews.php3",
    homepageUrl: "https://www.gsmarena.com/news.php3",
    enabled: false,
    allowRewrite: false,
    queueOnly: true,
    cadence: "hourly",
    priority: 90,
    defaultTopics: ["INDUSTRY", "MOBILE_OS", "CHIPSETS"],
    preferredCategory: "NEWS",
    baseTags: ["tech-trend", "mobile-news", "source:gsmarena"],
  },
  {
    id: "techcrunch_rss",
    name: "TechCrunch",
    kind: "publisher_rss",
    feedUrl: "https://techcrunch.com/feed/",
    homepageUrl: "https://techcrunch.com",
    enabled: false,
    allowRewrite: false,
    queueOnly: true,
    cadence: "daily",
    priority: 70,
    defaultTopics: ["AI", "INDUSTRY", "SECURITY"],
    preferredCategory: "NEWS",
    baseTags: ["tech-trend", "source:techcrunch"],
  },
  {
    id: "android_developers_blog",
    name: "Android Developers Blog",
    kind: "developer_blog",
    feedUrl: "https://android-developers.googleblog.com/atom.xml",
    homepageUrl: "https://android-developers.googleblog.com",
    enabled: true,
    allowRewrite: true,
    queueOnly: true,
    cadence: "daily",
    priority: 80,
    defaultTopics: ["MOBILE_OS", "AI", "SECURITY"],
    preferredCategory: "GUIDE",
    baseTags: ["tech-trend", "source:android-developers"],
  },
  {
    id: "google_ai_blog",
    name: "Google AI Blog",
    kind: "developer_blog",
    feedUrl: "https://blog.google/technology/ai/rss/",
    homepageUrl: "https://blog.google/technology/ai/",
    enabled: true,
    allowRewrite: true,
    queueOnly: true,
    cadence: "daily",
    priority: 75,
    defaultTopics: ["AI", "INDUSTRY"],
    preferredCategory: "NEWS",
    baseTags: ["tech-trend", "source:google-ai"],
  },
  {
    id: "bluetooth_sig_news",
    name: "Bluetooth SIG News",
    kind: "standards_body",
    feedUrl: "https://www.bluetooth.com/blog/feed/",
    homepageUrl: "https://www.bluetooth.com/blog/",
    enabled: true,
    allowRewrite: true,
    queueOnly: true,
    cadence: "daily",
    priority: 65,
    defaultTopics: ["CONNECTIVITY", "INDUSTRY"],
    preferredCategory: "NEWS",
    baseTags: ["tech-trend", "source:bluetooth-sig"],
  },
  {
    id: "ars_technica_all_news",
    name: "Ars Technica",
    kind: "publisher_rss",
    feedUrl: "https://feeds.arstechnica.com/arstechnica/index",
    homepageUrl: "https://arstechnica.com",
    enabled: true,
    allowRewrite: true,
    queueOnly: true,
    cadence: "daily",
    priority: 78,
    defaultTopics: ["AI", "SECURITY", "INDUSTRY", "MOBILE_OS"],
    preferredCategory: "NEWS",
    baseTags: ["tech-trend", "source:arstechnica"],
  },
  {
    id: "apple_iphone_newsroom",
    name: "Apple iPhone Newsroom",
    kind: "company_newsroom",
    feedUrl: "",
    homepageUrl: "https://www.apple.com/newsroom/topics/iphone/",
    listingUrl: "https://www.apple.com/newsroom/topics/iphone/",
    linkSelector: "a[href*='/newsroom/']",
    enabled: true,
    allowRewrite: false,
    queueOnly: true,
    cadence: "daily",
    priority: 95,
    defaultTopics: ["MOBILE_OS", "INDUSTRY"],
    preferredCategory: "NEWS",
    baseTags: ["phone-news", "source:apple", "source:iphone-newsroom"],
  },
  {
    id: "samsung_mobile_newsroom",
    name: "Samsung Mobile Newsroom",
    kind: "company_newsroom",
    feedUrl: "",
    homepageUrl: "https://news.samsung.com/us/category/product/product-mobile/",
    listingUrl: "https://news.samsung.com/us/category/product/product-mobile/",
    linkSelector: "a[href*='/us/']",
    enabled: true,
    allowRewrite: false,
    queueOnly: true,
    cadence: "daily",
    priority: 92,
    defaultTopics: ["MOBILE_OS", "WEARABLES", "INDUSTRY"],
    preferredCategory: "NEWS",
    baseTags: ["phone-news", "source:samsung", "source:samsung-mobile"],
  },
  {
    id: "google_pixel_blog",
    name: "Google Pixel Blog",
    kind: "company_newsroom",
    feedUrl: "",
    homepageUrl: "https://blog.google/products-and-platforms/devices/pixel/",
    listingUrl: "https://blog.google/products-and-platforms/devices/pixel/",
    linkSelector: "a[href*='/products/'], a[href*='/devices/']",
    enabled: true,
    allowRewrite: false,
    queueOnly: true,
    cadence: "daily",
    priority: 91,
    defaultTopics: ["MOBILE_OS", "AI", "INDUSTRY"],
    preferredCategory: "NEWS",
    baseTags: ["phone-news", "source:google", "source:pixel"],
  },
  {
    id: "phonearena_phone_news",
    name: "PhoneArena Phone News",
    kind: "aggregator",
    feedUrl: "",
    homepageUrl: "https://www.phonearena.com/news",
    listingUrl: "https://www.phonearena.com/news",
    linkSelector: "a[href*='/news/'], a[href*='/reviews/'], a[href*='/news']",
    includeTitleKeywords: [
      "iphone",
      "galaxy",
      "pixel",
      "oneplus",
      "xiaomi",
      "motorola",
      "nothing",
      "sony",
      "xperia",
      "huawei",
      "honor",
      "realme",
      "oppo",
      "vivo",
      "fold",
      "flip",
      "phone",
      "smartphone",
      "camera",
      "android",
    ],
    excludeTitleKeywords: [
      "t-mobile",
      "verizon",
      "at&t",
      "postpaid",
      "prepaid",
      "carrier",
      "speed test",
      "discount",
      "deal",
      "free line",
      "plan",
      "fee",
      "sponsored",
      "airpods",
      "fitbit",
      "earbuds",
      "tablet market",
    ],
    enabled: true,
    allowRewrite: false,
    queueOnly: true,
    cadence: "daily",
    priority: 82,
    defaultTopics: ["MOBILE_OS", "INDUSTRY", "CHIPSETS"],
    preferredCategory: "NEWS",
    baseTags: ["phone-news", "source:phonearena", "source:editorial-secondary"],
  },
];

export function getTechTrendSourceById(id: string) {
  return TECH_TREND_SOURCES.find((source) => source.id === id);
}
