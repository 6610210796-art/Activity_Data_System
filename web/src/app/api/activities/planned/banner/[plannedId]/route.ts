import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readUpload } from "@/lib/upload-storage";

export const runtime = "nodejs";

interface BannerRow extends RowDataPacket {
  banner_path: string;
  created_by: string;
}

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
  const [rows] = await getDb().execute<BannerRow[]>(
    `SELECT banner_path, created_by
     FROM planned_activities
     WHERE id = ? AND ((? = 1 AND deleted_at IS NOT NULL AND purged_at IS NULL)
       OR (? = 0 AND deleted_at IS NULL AND purged_at IS NULL))
     LIMIT 1`,
    [plannedId, archiveScope ? 1 : 0, archiveScope ? 1 : 0],
  );
  const banner = rows[0];
  if (
    !banner ||
    (user.role === "unit_user" && String(banner.created_by) !== user.id)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const pathMatch = /^storage\/uploads\/[a-f0-9-]{36}\.(jpg|png)$/.exec(
    banner.banner_path,
  );
  if (!pathMatch) return new NextResponse(null, { status: 404 });

  try {
    const bytes = await readUpload(banner.banner_path);
    if (!bytes) return new NextResponse(null, { status: 404 });
    const mimeType = pathMatch[1] === "jpg" ? "image/jpeg" : "image/png";
    const fileName = banner.banner_path.slice(banner.banner_path.lastIndexOf("/") + 1);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Content-Type": mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
