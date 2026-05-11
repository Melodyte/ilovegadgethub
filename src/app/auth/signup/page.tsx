import { SignUpForm } from "@/components/auth/SignUpForm";

export default function SignUpPage({
  searchParams,
}: {
  searchParams?: { callbackUrl?: string };
}) {
  return <SignUpForm callbackUrl={searchParams?.callbackUrl || "/profile"} />;
}
