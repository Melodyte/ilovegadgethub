"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignUpForm({ callbackUrl }: { callbackUrl: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setLoading(true);
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        confirmPassword,
      }),
    });
    const json = await response.json().catch(() => null);
    setLoading(false);

    if (!response.ok) {
      const fieldMessage = json?.error?.details?.fieldErrors
        ? Object.values(json.error.details.fieldErrors).flat().find(Boolean)
        : null;
      toast.error(fieldMessage || json?.error?.message || "Could not create account.");
      return;
    }

    setDone(true);
    toast.success("Account created. Check your email for the verification link.");
  }

  return (
    <div className="container-page max-w-md space-y-5 py-16">
      <div className="space-y-2">
        <p className="eyebrow">Create account</p>
        <h1 className="text-3xl font-bold text-research-text">Sign up</h1>
        <p className="text-sm leading-7 text-research-textMuted">
          Create your account, verify your email, then start saving devices, commenting, and reviewing.
        </p>
      </div>

      <div className="surface-panel space-y-4 p-5">
        <Button variant="outline" onClick={() => signIn("google", { callbackUrl })} className="h-11 w-full rounded-[1rem]">
          Continue with Google
        </Button>
        <div className="relative py-1 text-center text-xs font-semibold uppercase tracking-[0.18em] text-research-textMuted">
          <span className="bg-[rgb(var(--bg-panel))] px-3">or use email</span>
        </div>
        <Input
          placeholder="Display name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-12 rounded-[1rem] border-research-border bg-white/80"
        />
        <Input
          placeholder="Email address"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-12 rounded-[1rem] border-research-border bg-white/80"
        />
        <Input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-12 rounded-[1rem] border-research-border bg-white/80"
        />
        <Input
          placeholder="Confirm password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="h-12 rounded-[1rem] border-research-border bg-white/80"
        />
        <Button onClick={submit} disabled={loading || done} className="h-11 w-full rounded-[1rem]">
          {loading ? "Creating account..." : done ? "Account created" : "Create account"}
        </Button>
        {done ? (
          <p className="text-sm leading-7 text-research-textMuted">
            Verification mail has been sent. After verifying, sign in and continue to your dashboard.
          </p>
        ) : null}
      </div>

      <p className="text-sm text-research-textMuted">
        Already have an account?{" "}
        <Link href={`/auth/signin${callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </div>
  );
}
