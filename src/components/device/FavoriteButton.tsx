"use client";

import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";

export function FavoriteButton({
  deviceId,
  initiallySaved = false,
}: {
  deviceId: string;
  initiallySaved?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [saved, setSaved] = useState(initiallySaved);
  const [pending, setPending] = useState(false);

  async function toggleFavorite() {
    if (status !== "authenticated" || !session?.user) {
      router.push(`/auth/signin?callbackUrl=${encodeURIComponent(pathname || "/profile")}`);
      return;
    }

    if (!session.user.emailVerified && session.user.role !== "ADMIN" && session.user.role !== "EDITOR") {
      toast.error("Verify your email before saving devices.");
      router.push("/profile");
      return;
    }

    setPending(true);
    try {
      const response = await fetch(saved ? `/api/favorites?deviceId=${encodeURIComponent(deviceId)}` : "/api/favorites", {
        method: saved ? "DELETE" : "POST",
        headers: saved ? undefined : { "content-type": "application/json" },
        body: saved ? undefined : JSON.stringify({ deviceId }),
      });
      const json = await response.json().catch(() => null);

      if (!response.ok) {
        toast.error(json?.error?.message || "Could not update saved devices.");
        return;
      }

      setSaved((value) => !value);
      toast.success(saved ? "Device removed from saved list." : "Device saved.");
      router.refresh();
    } catch {
      toast.error("Could not update saved devices.");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggleFavorite}
      disabled={pending}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-[1rem] border px-4 text-sm font-semibold transition ${
        saved
          ? "border-primary/30 bg-primary/10 text-primary"
          : "border-research-border bg-white/70 text-slate-700 hover:border-primary/30 hover:text-primary"
      } disabled:cursor-not-allowed disabled:opacity-70`}
    >
      <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />
      {pending ? "Saving..." : saved ? "Saved" : "Save"}
    </button>
  );
}
