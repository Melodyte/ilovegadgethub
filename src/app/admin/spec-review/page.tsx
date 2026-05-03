import { requireRole } from "@/lib/auth-guards";
import { listSpecReviewQueue } from "@/lib/spec-review";
import { SpecReviewTable } from "@/components/admin/SpecReviewTable";

export default async function AdminSpecReviewPage() {
  await requireRole(["ADMIN", "EDITOR"]);
  const items = await listSpecReviewQueue(200);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Spec Review Queue</h1>
        <p className="text-sm text-slate-500">
          Ordered by OPEN first, then priority desc, then oldest created first.
        </p>
      </div>
      <SpecReviewTable items={items} />
    </div>
  );
}
