"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignInForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitCredentials() {
    if (!email.trim() || !password.trim()) {
      toast.error("Enter your email or username and password.");
      return;
    }

    setLoading(true);
    const result = await signIn("credentials", {
      email: email.trim(),
      password,
      callbackUrl,
      redirect: false,
    });
    setLoading(false);

    if (!result) {
      toast.error("Could not complete sign in.");
      return;
    }

    if (result.error) {
      toast.error("Invalid sign-in details.");
      return;
    }

    router.push(result.url || callbackUrl);
    router.refresh();
  }

  return (
    <div className="container-page max-w-md space-y-5 py-16">
      <div className="space-y-2">
        <p className="eyebrow">Welcome back</p>
        <h1 className="text-3xl font-bold text-research-text">Sign in</h1>
        <p className="text-sm leading-7 text-research-textMuted">
          Sign in to save devices, post comments, and manage your account.
        </p>
      </div>

      <div className="surface-panel space-y-4 p-5">
        <Input
          placeholder="Email or username"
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
        <Button onClick={submitCredentials} disabled={loading} className="h-11 w-full rounded-[1rem]">
          {loading ? "Signing in..." : "Continue"}
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" className="h-11 rounded-[1rem]" onClick={() => signIn("google", { callbackUrl })}>
          Continue with Google
        </Button>
        <Button variant="outline" className="h-11 rounded-[1rem]" onClick={() => signIn("github", { callbackUrl })}>
          Continue with GitHub
        </Button>
      </div>

      <p className="text-sm text-research-textMuted">
        New here?{" "}
        <Link href={`/auth/signup${callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`} className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </div>
  );
}
