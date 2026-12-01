import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ACTIVITY_IMAGE_PLACEHOLDER } from "@/lib/activity-image-placeholder";
import { logSafeServerError } from "@/lib/safe-error-log";

export const runtime = "nodejs";

interface ActivityImageRow extends RowDataPacket {
  file_path: string;
  image_data: Buffer | null;
  mime_type: string | null;
  created_by: string;
}

const IMAGE_CACHE_CONTROL = "private, no-store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ imageId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new NextResponse(null, { status: 401 });
  }

  const { imageId } = await params;
  if (!/^[1-9]\d*$/.test(imageId)) {
    return new NextResponse(null, { status: 404 });
  }

  const archiveScope = new URL(request.url).searchParams.get("scope") === "archive";
  let rows: ActivityImageRow[];
  try {
    [rows] = await getDb().execute<ActivityImageRow[]>(
      `SELECT pai.file_path, pai.image_data, pai.mime_type, pa.created_by
     FROM past_activity_images AS pai
     INNER JOIN past_activities AS pa ON pa.id = pai.past_id
     WHERE pai.id = ? AND ((? = 1 AND pa.deleted_at IS NOT NULL AND pa.purged_at IS NULL)
       OR (? = 0 AND pa.deleted_at IS NULL AND pa.purged_at IS NULL))
     LIMIT 1`,
      [imageId, archiveScope ? 1 : 0, archiveScope ? 1 : 0],
    );
  } catch (error) {
    logSafeServerError("Past activity image read failed", error, "select-image");
    return new NextResponse(null, { status: 500 });
  }
  const image = rows[0];
  if (
    !image ||
    (user.role === "unit_user" && String(image.created_by) !== user.id)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const mimeType = image.mime_type;
  if (
    !image.image_data ||
    (mimeType !== "image/jpeg" && mimeType !== "image/png")
  ) {
    return new NextResponse(ACTIVITY_IMAGE_PLACEHOLDER, {
      headers: {
        "Cache-Control": IMAGE_CACHE_CONTROL,
        "Content-Type": "image/svg+xml",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return new NextResponse(new Uint8Array(image.image_data), {
    headers: {
      "Cache-Control": IMAGE_CACHE_CONTROL,
      "Content-Disposition": `inline; filename="${imageId}"`,
      "Content-Type": mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
