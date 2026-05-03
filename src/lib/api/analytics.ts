export function trackEvent(name: string, props?: Record<string, string | number | boolean>) {
  if (process.env.NODE_ENV !== "production") {
    console.info("[analytics]", name, props || {});
  }
}

