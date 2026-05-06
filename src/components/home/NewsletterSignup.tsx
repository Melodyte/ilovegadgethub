"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";

export function NewsletterSignup() {
  const [email, setEmail] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      toast.error("Enter a valid email address.");
      return;
    }
    toast.success("You are on the list for gadget intelligence updates.");
    setEmail("");
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
      <input
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Enter your email"
        className="h-12 border border-research-border bg-white/70 px-4 text-sm text-research-text outline-none placeholder:text-research-textMuted"
      />
      <button
        type="submit"
        className="h-12 bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary/95"
      >
        Subscribe
      </button>
    </form>
  );
}

