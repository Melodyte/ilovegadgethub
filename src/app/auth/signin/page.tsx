import { SignInForm } from "@/components/auth/SignInForm";

export default function SignInPage({
  searchParams,
}: {
  searchParams?: { callbackUrl?: string };
}) {
  return <SignInForm callbackUrl={searchParams?.callbackUrl || "/profile"} />;
}
