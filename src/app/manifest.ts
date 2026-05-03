export default function manifest() {
  return {
    name: "ilovegadgethub",
    short_name: "GadgetHub",
    description: "Gadget specifications, reviews, and comparisons",
    start_url: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#3B82F6",
    icons: [
      { src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { src: "/images/logo.svg", sizes: "160x40", type: "image/svg+xml" },
    ],
  };
}

