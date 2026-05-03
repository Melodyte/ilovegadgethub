"use client";

export function ShareButtons({ url }: { url: string }) {
  async function share() {
    if (navigator.share) await navigator.share({ url });
  }
  return <button onClick={share} className="text-sm text-primary underline">Share</button>;
}

