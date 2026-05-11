"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type DashboardReview = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  device: {
    name: string;
    slug: string;
  };
};

type DashboardFavorite = {
  id: string;
  device: {
    name: string;
    slug: string;
    mainImage: string | null;
    brand: {
      name: string;
    };
  };
};

type ProfileDashboardProps = {
  user: {
    name: string;
    email: string;
    image: string | null;
    bio: string | null;
    website: string | null;
    emailVerified: boolean;
    favorites: DashboardFavorite[];
    reviews: DashboardReview[];
  };
};

export function ProfileDashboard({ user }: ProfileDashboardProps) {
  const [name, setName] = useState(user.name);
  const [image, setImage] = useState(user.image || "");
  const [bio, setBio] = useState(user.bio || "");
  const [website, setWebsite] = useState(user.website || "");
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);

  async function saveProfile() {
    setSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, image, bio, website }),
    });
    const json = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      toast.error(json?.error?.message || "Could not save profile.");
      return;
    }

    toast.success("Profile updated.");
  }

  async function resendVerification() {
    setResending(true);
    const response = await fetch("/api/auth/verification/resend", {
      method: "POST",
    });
    const json = await response.json().catch(() => null);
    setResending(false);

    if (!response.ok) {
      toast.error(json?.error?.message || "Could not resend verification email.");
      return;
    }

    if (json?.data?.alreadyVerified) {
      toast.success("Your account is already verified.");
      return;
    }

    toast.success("Verification email sent.");
  }

  return (
    <div className="space-y-8">
      <section className="surface-panel space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="eyebrow">User dashboard</p>
            <h1 className="text-3xl font-bold text-research-text">Your account</h1>
            <p className="text-sm leading-7 text-research-textMuted">{user.email}</p>
          </div>
          <Button variant="outline" className="rounded-[1rem]" onClick={() => signOut({ callbackUrl: "/" })}>
            Sign out
          </Button>
        </div>

        <div className={`rounded-2xl border px-4 py-3 text-sm ${user.emailVerified ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
          {user.emailVerified ? "Email verified. You can comment, review, and save devices." : "Verify your email before posting comments, reviews, or saving devices."}
        </div>

        {!user.emailVerified ? (
          <div className="flex flex-wrap gap-3">
            <Button className="rounded-[1rem]" onClick={resendVerification} disabled={resending}>
              {resending ? "Sending..." : "Resend verification email"}
            </Button>
          </div>
        ) : null}
      </section>

      <section className="surface-panel space-y-4 p-6">
        <div>
          <h2 className="text-xl font-semibold text-research-text">Profile details</h2>
          <p className="mt-1 text-sm text-research-textMuted">Update the information visible on your account.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Display name" className="h-12 rounded-[1rem] border-research-border bg-white/80" />
          <Input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="Website" className="h-12 rounded-[1rem] border-research-border bg-white/80" />
        </div>
        <Input value={image} onChange={(event) => setImage(event.target.value)} placeholder="Profile image URL" className="h-12 rounded-[1rem] border-research-border bg-white/80" />
        <Textarea value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Short bio" className="min-h-28 rounded-[1rem] border-research-border bg-white/80" />
        <Button onClick={saveProfile} disabled={saving} className="rounded-[1rem]">
          {saving ? "Saving..." : "Save profile"}
        </Button>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="surface-panel space-y-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-research-text">Saved devices</h2>
            <Link href="/favorites" className="text-sm font-semibold text-primary">
              View all
            </Link>
          </div>
          {user.favorites.length === 0 ? (
            <p className="text-sm text-research-textMuted">No saved devices yet.</p>
          ) : (
            <div className="space-y-3">
              {user.favorites.slice(0, 5).map((favorite) => (
                <Link key={favorite.id} href={`/devices/${favorite.device.slug}`} className="block rounded-2xl border border-research-border px-4 py-3 transition hover:border-primary/40">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-research-textMuted">{favorite.device.brand.name}</p>
                  <p className="mt-1 text-sm font-semibold text-research-text">{favorite.device.name}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="surface-panel space-y-4 p-6">
          <h2 className="text-xl font-semibold text-research-text">Your reviews</h2>
          {user.reviews.length === 0 ? (
            <p className="text-sm text-research-textMuted">No reviews submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {user.reviews.slice(0, 5).map((review) => (
                <Link key={review.id} href={`/devices/${review.device.slug}`} className="block rounded-2xl border border-research-border px-4 py-3 transition hover:border-primary/40">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-research-text">{review.title}</p>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-research-textMuted">{review.status}</span>
                  </div>
                  <p className="mt-1 text-sm text-research-textMuted">{review.device.name}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
