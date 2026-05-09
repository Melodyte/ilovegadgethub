import { put } from "@vercel/blob";
import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth-guards";

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
  } catch {
    return failure(401, { code: "UNAUTHORIZED", message: "Sign in required" });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return failure(400, { code: "BAD_REQUEST", message: "file is required" });
    if (file.size > 5 * 1024 * 1024) return failure(400, { code: "BAD_REQUEST", message: "file too large" });

    const blob = await put(`uploads/${Date.now()}-${file.name}`, file, { access: "public" });
    return success({ url: blob.url });
  } catch (error) {
    return failure(500, {
      code: "UPLOAD_FAILED",
      message: error instanceof Error ? error.message : "Image upload failed",
    });
  }
}

