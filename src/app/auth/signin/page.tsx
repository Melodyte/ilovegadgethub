"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="container-page max-w-md py-16 space-y-3">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <Input placeholder="Email or Username" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button onClick={() => signIn("credentials", { email, password, callbackUrl: "/" })}>Continue</Button>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => signIn("google")}>Google</Button>
        <Button variant="outline" onClick={() => signIn("github")}>GitHub</Button>
      </div>
    </div>
  );
}

