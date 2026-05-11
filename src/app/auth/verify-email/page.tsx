import Link from "next/link";
import { verifyEmailToken } from "@/lib/auth-verification";

type VerifyStatus = "success" | "invalid" | "expired" | "missing";

function copyFor(status: VerifyStatus) {
  switch (status) {
    case "success":
      return {
        title: "Email verified",
        body: "Your account is now verified. You can sign in and start posting comments, reviews, and saved devices.",
      };
    case "expired":
      return {
        title: "Verification link expired",
        body: "This verification link has expired. Sign in to your account and request a new verification email from your profile page.",
      };
    case "invalid":
      return {
        title: "Verification link invalid",
        body: "This verification link is invalid or has already been used.",
      };
    default:
      return {
        title: "Verification link missing",
        body: "Open the verification link from your email again, or request a fresh one from your profile page after signing in.",
      };
  }
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams?: { email?: string; token?: string };
}) {
  const email = searchParams?.email?.trim() || "";
  const token = searchParams?.token?.trim() || "";

  let status: VerifyStatus = "missing";

  if (email && token) {
    const result = await verifyEmailToken(email, token);
    status = result.ok ? "success" : result.reason === "expired" ? "expired" : "invalid";
  }

  const copy = copyFor(status);

  return (
    <div className="container-page max-w-xl space-y-5 py-16">
      <p className="eyebrow">Account verification</p>
      <h1 className="text-3xl font-bold text-research-text">{copy.title}</h1>
      <p className="text-base leading-8 text-research-textMuted">{copy.body}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/auth/signin" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
          Sign in
        </Link>
        <Link href="/profile" className="rounded-xl border border-research-border px-4 py-2 text-sm font-semibold text-research-text">
          Go to profile
        </Link>
      </div>
    </div>
  );
}
