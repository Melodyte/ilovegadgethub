import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", "sans-serif"],
        display: ["var(--font-display)", "sans-serif"],
      },
      colors: {
        primary: "#2f6fed",
        secondary: "#0f766e",
        accent: "#d97706",
        neutral: "#667085",
        success: "#1f9d55",
        error: "#dc2626",
        research: {
          bg: "rgb(var(--bg-page) / <alpha-value>)",
          panel: "rgb(var(--bg-panel) / <alpha-value>)",
          elevated: "rgb(var(--bg-elevated) / <alpha-value>)",
          muted: "rgb(var(--bg-muted) / <alpha-value>)",
          border: "rgb(var(--border-soft) / <alpha-value>)",
          borderStrong: "rgb(var(--border-strong) / <alpha-value>)",
          text: "rgb(var(--text-primary) / <alpha-value>)",
          textMuted: "rgb(var(--text-muted) / <alpha-value>)",
          highlight: "rgb(var(--accent-primary) / <alpha-value>)",
          highlightSoft: "rgb(var(--accent-soft) / <alpha-value>)",
        },
      },
      boxShadow: {
        soft: "0 20px 60px rgba(15, 23, 42, 0.08)",
        card: "0 10px 30px rgba(15, 23, 42, 0.08)",
        glow: "0 12px 40px rgba(47, 111, 237, 0.14)",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};

export default config;

