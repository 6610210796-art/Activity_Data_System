import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ACTIVITY_IMAGE_PLACEHOLDER } from "@/lib/activity-image-placeholder";
import { logSafeServerError } from "@/lib/safe-error-log";

export const runtime = "nodejs";

interface BannerRow extends RowDataPacket {
  banner_path: string;
  banner_data: Buffer | null;
  banner_mime: string | null;
  created_by: string;
}

const IMAGE_CACHE_CONTROL = "private, no-store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ plannedId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401 });

  const { plannedId } = await params;
  if (!/^[1-9]\d*$/.test(plannedId)) {
    return new NextResponse(null, { status: 404 });
  }

  const archiveScope = new URL(request.url).searchParams.get("scope") === "archive";
  let rows: BannerRow[];
  try {
    [rows] = await getDb().execute<BannerRow[]>(
      `SELECT banner_path, banner_data, banner_mime, created_by
     FROM planned_activities
     WHERE id = ? AND ((? = 1 AND deleted_at IS NOT NULL AND purged_at IS NULL)
       OR (? = 0 AND deleted_at IS NULL AND purged_at IS NULL))
     LIMIT 1`,
      [plannedId, archiveScope ? 1 : 0, archiveScope ? 1 : 0],
    );
  } catch (error) {
    logSafeServerError("Planned activity banner read failed", error, "select-banner");
    return new NextResponse(null, { status: 500 });
  }
  const banner = rows[0];
  if (
    !banner ||
    (user.role === "unit_user" && String(banner.created_by) !== user.id)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  if (!banner.banner_path) return new NextResponse(null, { status: 404 });
  const mimeType = banner.banner_mime;
  if (
    !banner.banner_data ||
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

  return new NextResponse(new Uint8Array(banner.banner_data), {
    headers: {
      "Cache-Control": IMAGE_CACHE_CONTROL,
      "Content-Disposition": `inline; filename="${plannedId}"`,
      "Content-Type": mimeType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
