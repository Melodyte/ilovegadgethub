import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  return <div className="space-y-2"><h1 className="text-3xl font-bold">Profile</h1><p>{session?.user?.email || "Sign in to see your profile."}</p></div>;
}

