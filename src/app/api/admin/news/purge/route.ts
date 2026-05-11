import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth-guards";
import { failure, success } from "@/lib/api-response";

type PurgeScope = "queued" | "published" | "all";

function buildWhere(scope: PurgeScope) {
  if (scope === "queued") return { published: false } as const;
  if (scope === "published") return { published: true } as const;
  return {} as const;
}

/**
 * Hard-delete news articles based on scope.
 *
 *   scope=queued     -> only unpublished (queued drafts)
 *   scope=published  -> only published
 *   scope=all        -> every article in the table
 *
 * Requires ADMIN role.
 */
export async function POST(req: NextRequest) {
  try {
    await requireRole(["ADMIN"]);
  } catch {
    return failure(403, { code: "FORBIDDEN", message: "Admin access required" });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      scope?: PurgeScope;
      confirm?: string;
    };
    const scope: PurgeScope = body.scope === "queued" || body.scope === "published" ? body.scope : "all";
    if (body.confirm !== "PURGE") {
      return failure(400, {
        code: "CONFIRM_REQUIRED",
        message: "Send { confirm: 'PURGE' } to proceed. This is irreversible.",
      });
    }

    const where = buildWhere(scope);
    const result = await prisma.article.deleteMany({ where });

    return success({
      scope,
      deleted: result.count,
      at: new Date().toISOString(),
    });
  } catch (error) {
    return failure(500, {
      code: "PURGE_FAILED",
      message: error instanceof Error ? error.message : "Could not purge articles",
    });
  }
}
