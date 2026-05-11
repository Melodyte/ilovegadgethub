import Link from "next/link";

const links = ["/admin", "/admin/devices", "/admin/reviews", "/admin/spec-review", "/admin/articles", "/admin/comments", "/admin/users", "/admin/analytics", "/admin/settings"];
const labels: Record<string, string> = {
  "/admin": "dashboard",
  "/admin/devices": "devices",
  "/admin/reviews": "reviews",
  "/admin/spec-review": "spec review",
  "/admin/articles": "news queue",
  "/admin/comments": "comments",
  "/admin/users": "users",
  "/admin/analytics": "analytics",
  "/admin/settings": "settings",
};

export function AdminSidebar() {
  return (
    <aside className="w-56 space-y-1 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      {links.map((link) => <Link key={link} href={link} className="block rounded-md px-2 py-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">{labels[link] || link}</Link>)}
    </aside>
  );
}

