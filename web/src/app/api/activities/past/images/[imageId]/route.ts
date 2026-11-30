import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { readUpload } from "@/lib/upload-storage";

export const runtime = "nodejs";

interface ActivityImageRow extends RowDataPacket {
  file_path: string;
  created_by: string;
}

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
  const [rows] = await getDb().execute<ActivityImageRow[]>(
    `SELECT pai.file_path, pa.created_by
     FROM past_activity_images AS pai
     INNER JOIN past_activities AS pa ON pa.id = pai.past_id
     WHERE pai.id = ? AND ((? = 1 AND pa.deleted_at IS NOT NULL AND pa.purged_at IS NULL)
       OR (? = 0 AND pa.deleted_at IS NULL AND pa.purged_at IS NULL))
     LIMIT 1`,
    [imageId, archiveScope ? 1 : 0, archiveScope ? 1 : 0],
  );
  const image = rows[0];
  if (
    !image ||
    (user.role === "unit_user" && String(image.created_by) !== user.id)
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const pathMatch = /^storage\/uploads\/[a-f0-9-]{36}\.(jpg|png)$/.exec(
    image.file_path,
  );
  if (!pathMatch) {
    console.error("Invalid past activity image path in database", image.file_path);
    return new NextResponse(null, { status: 404 });
  }

  try {
    const bytes = await readUpload(image.file_path);
    if (!bytes) {
      console.error("Could not find past activity image", image.file_path);
      return new NextResponse(null, { status: 404 });
    }
    const mimeType = pathMatch[1] === "jpg" ? "image/jpeg" : "image/png";
    const fileName = image.file_path.slice(image.file_path.lastIndexOf("/") + 1);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Content-Type": mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read past activity image", error);
    return new NextResponse(null, { status: 404 });
  }
}
