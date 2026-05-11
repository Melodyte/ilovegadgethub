export default function manifest() {
  return {
    name: "ilovegadgethub",
    short_name: "GadgetHub",
    description: "Gadget specifications, reviews, and comparisons",
    start_url: "/",
    display: "standalone",
    background_color: "#0B1220",
    theme_color: "#E11D48",
    icons: [
      { src: "/icon", sizes: "64x64", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
      { src: "/logo.svg", sizes: "440x72", type: "image/svg+xml" },
    ],
  };
}

