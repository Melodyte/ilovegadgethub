import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-guards";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || !["ADMIN", "EDITOR"].includes(user.role)) redirect("/auth/signin");

  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[240px_1fr]" id="main-content">
      <AdminSidebar />
      <div>{children}</div>
    </div>
  );
}

