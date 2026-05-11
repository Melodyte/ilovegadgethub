import Link from "next/link";

function resolveErrorMessage(code?: string) {
  switch (code) {
    case "OAuthSignin":
    case "OAuthCallback":
    case "OAuthCreateAccount":
      return "Google or GitHub sign-in could not be completed. Retry the provider sign-in, and confirm the callback URL matches the provider console settings.";
    case "AccessDenied":
      return "Access was denied during sign-in.";
    case "CredentialsSignin":
      return "The email, username, or password was not accepted.";
    default:
      return "Authentication could not be completed.";
  }
}

export default function AuthErrorPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const code = searchParams?.error;
  const message = resolveErrorMessage(code);

  return (
    <div className="container-page max-w-xl space-y-5 py-16">
      <p className="eyebrow">Authentication</p>
      <h1 className="text-3xl font-bold text-research-text">Sign-in error</h1>
      <p className="text-base leading-8 text-research-textMuted">{message}</p>
      {code ? <p className="text-sm text-research-textMuted">Error code: {code}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Link href="/auth/signin" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
          Back to sign in
        </Link>
        <Link href="/auth/signup" className="rounded-xl border border-research-border px-4 py-2 text-sm font-semibold text-research-text">
          Create account
        </Link>
      </div>
    </div>
  );
}
