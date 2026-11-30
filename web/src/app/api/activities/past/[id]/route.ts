import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileTypeFromBuffer } from "file-type";
import { NextResponse } from "next/server";
import type {
  PoolConnection,
  RowDataPacket,
} from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { validateActivityDates } from "@/lib/activity-date-validation";
import { changeActivityArchiveState } from "@/lib/activity-archive";
import { isOptionSelectable } from "@/lib/option-queries";

export const runtime = "nodejs";

interface ActivityRow extends RowDataPacket {
  id: number | string;
  fiscal_year: number | string;
  quarter_no: number | string;
  title: string;
  main_department: string;
  activity_type_id: number | string;
  participant_type_id: number | string;
  start_date: Date | string;
  end_date: Date | string;
  total_participants: number | string;
  result_summary: string | null;
  satisfaction_percent: number | string | null;
  image_consent: number | boolean;
  location: string | null;
  ref_link: string | null;
  planned_id: number | string | null;
}

interface OrganizerRow extends RowDataPacket {
  department_code: string;
}

interface ImageRow extends RowDataPacket {
  id: number | string;
  sort_no: number;
  file_path: string;
}

interface UploadedImage {
  buffer: Buffer;
  filePath: string;
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_REQUEST_SIZE = 5 * MAX_IMAGE_SIZE + 256 * 1024;

function dateValue(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return `${String(value.getFullYear()).padStart(4, "0")}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function validId(id: string) {
  return /^[1-9]\d*$/.test(id);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorKey: "err.session" }, { status: 401 });
  const { id } = await params;
  if (!validId(id)) return NextResponse.json({ errorKey: "err.save" }, { status: 404 });

  const db = getDb();
  const ownershipClause = user.role === "admin" ? "" : " AND created_by = ?";
  const ownershipValues = user.role === "admin" ? [id] : [id, user.id];
  const [rows] = await db.execute<ActivityRow[]>(
    `SELECT id, fiscal_year, quarter_no, title, main_department,
            activity_type_id, participant_type_id, start_date, end_date,
            total_participants, result_summary, satisfaction_percent,
            image_consent, location, ref_link, planned_id
     FROM past_activities
     WHERE id = ? AND deleted_at IS NULL${ownershipClause}
     LIMIT 1`,
    ownershipValues,
  );
  const activity = rows[0];
  if (!activity) return NextResponse.json({ errorKey: "err.save" }, { status: 404 });

  const [[organizers], [images]] = await Promise.all([
    db.execute<OrganizerRow[]>(
      "SELECT department_code FROM past_co_organizers WHERE past_id = ? ORDER BY department_code",
      [id],
    ),
    db.execute<ImageRow[]>(
      "SELECT id, sort_no FROM past_activity_images WHERE past_id = ? ORDER BY sort_no, id",
      [id],
    ),
  ]);
  return NextResponse.json({
    activity: {
      id: String(activity.id),
      fiscal_year: Number(activity.fiscal_year),
      quarter_no: Number(activity.quarter_no),
      title: activity.title,
      main_department: activity.main_department,
      activity_type_id: Number(activity.activity_type_id),
      participant_type_id: Number(activity.participant_type_id),
      start_date: dateValue(activity.start_date),
      end_date: dateValue(activity.end_date),
      total_participants: Number(activity.total_participants),
      result_summary: activity.result_summary ?? "",
      satisfaction_percent:
        activity.satisfaction_percent === null
          ? ""
          : String(activity.satisfaction_percent),
      image_consent: Number(activity.image_consent) === 1,
      location: activity.location ?? "",
      ref_link: activity.ref_link ?? "",
      planned_id: activity.planned_id === null ? "" : String(activity.planned_id),
      co_organizers: organizers.map((row) => row.department_code),
      images: images.map((image) => ({
        id: String(image.id),
        src: `/api/activities/past/images/${image.id}`,
      })),
    },
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorKey: "err.session" }, { status: 401 });
  const { id } = await params;
  if (!validId(id)) return NextResponse.json({ errorKey: "err.save" }, { status: 404 });

  const result = await changeActivityArchiveState({
    user, kind: "past", id, action: "archive",
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });
  if (!result.ok) return NextResponse.json({ errorKey: "err.save" }, { status: result.status });
  return NextResponse.json({ ok: true });
}

function getString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function integer(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function stringArray(value: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function imageIdArray(value: string): string[] | null {
  const parsed = stringArray(value);
  if (!parsed || parsed.some((id) => !/^[1-9]\d*$/.test(id))) return null;
  return parsed;
}

async function validateNewImages(formData: FormData) {
  const entries = formData.getAll("images");
  if (entries.length > 5) return { errorKey: "err.image.max", images: [] as UploadedImage[] };
  const images: UploadedImage[] = [];
  for (const entry of entries) {
    if (typeof entry === "string" || entry.size === 0) {
      return { errorKey: "err.image.content", images: [] as UploadedImage[] };
    }
    if (entry.size > MAX_IMAGE_SIZE) {
      return { errorKey: "err.image.size", images: [] as UploadedImage[] };
    }
    const buffer = Buffer.from(await entry.arrayBuffer());
    const detected = await fileTypeFromBuffer(buffer);
    if (!detected) {
      return { errorKey: "err.image.content", images: [] as UploadedImage[] };
    }
    if (detected.mime !== "image/jpeg" && detected.mime !== "image/png") {
      return { errorKey: "err.image.type", images: [] as UploadedImage[] };
    }
    images.push({
      buffer,
      filePath: `storage/uploads/${randomUUID()}.${detected.mime === "image/jpeg" ? "jpg" : "png"}`,
    });
  }
  return { errorKey: null, images };
}

async function cleanupUploaded(filePaths: readonly string[]) {
  await Promise.all(filePaths.map(async (filePath) => {
    try {
      await unlink(path.join(process.cwd(), "storage", "uploads", path.basename(filePath)));
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return;
      console.error("Could not remove a newly uploaded past activity image", error);
    }
  }));
}

async function removeReplacedFiles(filePaths: readonly string[]) {
  await Promise.all(filePaths.map(async (filePath) => {
    try {
      await unlink(path.join(process.cwd(), "storage", "uploads", path.basename(filePath)));
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return;
      console.error("Could not remove a replaced past activity image", error);
    }
  }));
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorKey: "err.session" }, { status: 401 });
  const { id } = await params;
  if (!validId(id)) return NextResponse.json({ errorKey: "err.save" }, { status: 404 });
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_REQUEST_SIZE) {
    return NextResponse.json({ errorKey: "err.image.size", field: "images" }, { status: 413 });
  }

  let connection: PoolConnection | undefined;
  let transactionStarted = false;
  const writtenFiles: string[] = [];
  let removedPathsAfterCommit: string[] = [];
  try {
    const formData = await request.formData();
    const fiscalYear = integer(getString(formData, "fiscal_year"));
    const quarterNo = integer(getString(formData, "quarter_no"));
    const title = getString(formData, "title");
    const mainDepartment = getString(formData, "main_department");
    const coOrganizers = stringArray(getString(formData, "co_organizers"));
    const activityTypeId = integer(getString(formData, "activity_type_id"));
    const participantTypeId = integer(getString(formData, "participant_type_id"));
    const startDate = getString(formData, "start_date");
    const endDate = getString(formData, "end_date");
    const totalParticipants = integer(getString(formData, "total_participants"));
    const resultSummary = getString(formData, "result_summary") || null;
    const satisfaction = getString(formData, "satisfaction_percent");
    const location = getString(formData, "location") || null;
    const refLink = getString(formData, "ref_link") || null;
    const plannedId = getString(formData, "planned_id") || null;
    const consent = getString(formData, "image_consent");
    const keepImageIds = imageIdArray(getString(formData, "keep_image_ids"));

    if (fiscalYear === null || fiscalYear < 1544 || fiscalYear > 9999) {
      return NextResponse.json({ errorKey: "err.required", field: "fiscal_year" }, { status: 400 });
    }
    if (quarterNo === null || quarterNo < 1 || quarterNo > 4) {
      return NextResponse.json({ errorKey: "err.required", field: "quarter_no" }, { status: 400 });
    }
    if (!title) return NextResponse.json({ errorKey: "err.required", field: "title" }, { status: 400 });
    if ([...title].length > 150) return NextResponse.json({ errorKey: "err.title.max", field: "title" }, { status: 400 });
    if (!mainDepartment) return NextResponse.json({ errorKey: "err.required", field: "main_department" }, { status: 400 });
    if (!coOrganizers) {
      return NextResponse.json({ errorKey: "err.co.duplicate", field: "co_organizers" }, { status: 400 });
    }
    if (coOrganizers.length > 7) return NextResponse.json({ errorKey: "err.co.max", field: "co_organizers" }, { status: 400 });
    if (new Set(coOrganizers).size !== coOrganizers.length || coOrganizers.includes(mainDepartment)) {
      return NextResponse.json({ errorKey: "err.co.duplicate", field: "co_organizers" }, { status: 400 });
    }
    if (activityTypeId === null) return NextResponse.json({ errorKey: "err.required", field: "activity_type_id" }, { status: 400 });
    if (participantTypeId === null) return NextResponse.json({ errorKey: "err.required", field: "participant_type_id" }, { status: 400 });
    if (!startDate) return NextResponse.json({ errorKey: "err.required", field: "start_date" }, { status: 400 });
    if (!endDate) return NextResponse.json({ errorKey: "err.required", field: "end_date" }, { status: 400 });
    if (totalParticipants === null || totalParticipants < 1 || totalParticipants > 2147483647) {
      return NextResponse.json({ errorKey: "err.participants.min", field: "total_participants" }, { status: 400 });
    }
    if (resultSummary && [...resultSummary].length > 500) return NextResponse.json({ errorKey: "err.result.max", field: "result_summary" }, { status: 400 });
    if (location && [...location].length > 255) return NextResponse.json({ errorKey: "err.location.max", field: "location" }, { status: 400 });
    if (refLink && [...refLink].length > 500) return NextResponse.json({ errorKey: "err.ref_link.max", field: "ref_link" }, { status: 400 });
    if (satisfaction && (!/^\d+(?:\.\d)?$/.test(satisfaction) || Number(satisfaction) < 0 || Number(satisfaction) > 100)) {
      return NextResponse.json({ errorKey: /^\d+(?:\.\d)?$/.test(satisfaction) ? "err.satisfaction.range" : "err.satisfaction.precision", field: "satisfaction_percent" }, { status: 400 });
    }
    if (consent !== "1" && consent !== "true") {
      return NextResponse.json({ errorKey: "err.image.consent", field: "image_consent" }, { status: 400 });
    }
    if (plannedId && !/^[1-9]\d*$/.test(plannedId)) {
      return NextResponse.json({ errorKey: "err.planned.invalid", field: "planned_id" }, { status: 400 });
    }
    const dateError = validateActivityDates({
      fiscalYear,
      quarterNo,
      startDate,
      endDate,
      startField: "start_date",
      endField: "end_date",
      startRule: "not_after_today",
    });
    if (dateError) return NextResponse.json({ errorKey: dateError.key, field: dateError.field }, { status: 400 });
    if (keepImageIds === null) {
      return NextResponse.json({ errorKey: "err.image.content", field: "images" }, { status: 400 });
    }

    if (user.role === "unit_user" && (!user.department_code || mainDepartment !== user.department_code)) {
      return NextResponse.json({ errorKey: "err.department.invalid", field: "main_department" }, { status: 403 });
    }
    const db = getDb();
    const ownershipClause = user.role === "admin" ? "" : " AND created_by = ?";
    const ownershipValues = user.role === "admin" ? [id] : [id, user.id];
    const [priorRows] = await db.execute<RowDataPacket[]>(
      `SELECT main_department, activity_type_id, participant_type_id
         FROM past_activities
        WHERE id = ? AND deleted_at IS NULL AND purged_at IS NULL${ownershipClause} LIMIT 1`,
      ownershipValues,
    );
    const prior = priorRows[0] as {
      main_department?: string;
      activity_type_id?: number | string;
      participant_type_id?: number | string;
    } | undefined;
    if (!prior) return NextResponse.json({ errorKey: "err.save" }, { status: 404 });
    const [priorCoRows] = await db.execute<(RowDataPacket & { department_code: string })[]>(
      "SELECT department_code FROM past_co_organizers WHERE past_id = ?",
      [id],
    );
    const previousDepartments = [prior.main_department ?? "", ...priorCoRows.map((row) => row.department_code)];

    const [[quarterRows], canUseMain, canUseType, canUseParticipant] = await Promise.all([
      db.execute<RowDataPacket[]>("SELECT no FROM quarters WHERE no = ? LIMIT 1", [quarterNo]),
      isOptionSelectable("departments", mainDepartment, previousDepartments),
      isOptionSelectable("activity_types", String(activityTypeId), prior ? [String(prior.activity_type_id)] : []),
      isOptionSelectable("participant_types", String(participantTypeId), prior ? [String(prior.participant_type_id)] : []),
    ]);
    if (!canUseMain) return NextResponse.json({ errorKey: "err.department.invalid", field: "main_department" }, { status: 400 });
    if (!quarterRows.length) return NextResponse.json({ errorKey: "err.required", field: "quarter_no" }, { status: 400 });
    if (!canUseType) return NextResponse.json({ errorKey: "err.required", field: "activity_type_id" }, { status: 400 });
    if (!canUseParticipant) return NextResponse.json({ errorKey: "err.required", field: "participant_type_id" }, { status: 400 });
    if (coOrganizers.length) {
      const allowed = await Promise.all(coOrganizers.map((code) => (
        isOptionSelectable("departments", code, previousDepartments)
      )));
      if (allowed.some((ok) => !ok)) {
        return NextResponse.json({ errorKey: "err.department.invalid", field: "co_organizers" }, { status: 400 });
      }
    }
    if (plannedId) {
      const [plans] = await db.execute<RowDataPacket[]>(
        `SELECT id FROM planned_activities
         WHERE id = ? AND fiscal_year = ? AND quarter_no = ?
           AND main_department = ? AND deleted_at IS NULL LIMIT 1`,
        [plannedId, fiscalYear, quarterNo, mainDepartment],
      );
      if (!plans.length) return NextResponse.json({ errorKey: "err.planned.invalid", field: "planned_id" }, { status: 400 });
    }

    const imageResult = await validateNewImages(formData);
    if (imageResult.errorKey) {
      return NextResponse.json({ errorKey: imageResult.errorKey, field: "images" }, { status: 400 });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [existingRows] = await connection.execute<ActivityRow[]>(
      `SELECT id FROM past_activities
       WHERE id = ? AND deleted_at IS NULL${ownershipClause} FOR UPDATE`,
      ownershipValues,
    );
    if (!existingRows.length) {
      await connection.rollback();
      transactionStarted = false;
      return NextResponse.json({ errorKey: "err.save" }, { status: 404 });
    }

    const [currentImages] = await connection.execute<ImageRow[]>(
      "SELECT id, sort_no, file_path FROM past_activity_images WHERE past_id = ? ORDER BY sort_no, id FOR UPDATE",
      [id],
    );
    const existingIds = new Set(currentImages.map((image) => String(image.id)));
    if (keepImageIds.some((imageId) => !existingIds.has(imageId)) ||
      keepImageIds.length + imageResult.images.length < 1 ||
      keepImageIds.length + imageResult.images.length > 5) {
      await connection.rollback();
      transactionStarted = false;
      const key = keepImageIds.length + imageResult.images.length < 1 ? "err.image.required" : "err.image.max";
      return NextResponse.json({ errorKey: key, field: "images" }, { status: 400 });
    }

    if (plannedId) {
      const [plans] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM planned_activities
         WHERE id = ? AND fiscal_year = ? AND quarter_no = ?
           AND main_department = ? AND deleted_at IS NULL LIMIT 1`,
        [plannedId, fiscalYear, quarterNo, mainDepartment],
      );
      if (!plans.length) {
        await connection.rollback();
        transactionStarted = false;
        return NextResponse.json({ errorKey: "err.planned.invalid", field: "planned_id" }, { status: 400 });
      }
    }

    const uploadDirectory = path.join(process.cwd(), "storage", "uploads");
    await mkdir(uploadDirectory, { recursive: true });
    for (const image of imageResult.images) {
      writtenFiles.push(image.filePath);
      await writeFile(path.join(uploadDirectory, path.basename(image.filePath)), image.buffer, { flag: "wx" });
    }

    await connection.execute(
      `UPDATE past_activities SET planned_id = ?, fiscal_year = ?, quarter_no = ?,
        title = ?, main_department = ?, activity_type_id = ?, participant_type_id = ?,
        start_date = ?, end_date = ?, total_participants = ?, result_summary = ?,
        satisfaction_percent = ?, image_consent = 1, location = ?, ref_link = ?
       WHERE id = ? AND deleted_at IS NULL${ownershipClause}`,
      [
        plannedId, fiscalYear, quarterNo, title, mainDepartment, activityTypeId,
        participantTypeId, startDate, endDate, totalParticipants, resultSummary,
        satisfaction || null, location, refLink, ...ownershipValues,
      ],
    );

    await connection.execute("DELETE FROM past_co_organizers WHERE past_id = ?", [id]);
    if (coOrganizers.length) {
      const placeholders = coOrganizers.map(() => "(?, ?)").join(", ");
      await connection.execute(
        `INSERT INTO past_co_organizers (past_id, department_code) VALUES ${placeholders}`,
        coOrganizers.flatMap((code) => [id, code]),
      );
    }

    const kept = currentImages.filter((image) => keepImageIds.includes(String(image.id)));
    removedPathsAfterCommit = currentImages
      .filter((image) => !keepImageIds.includes(String(image.id)))
      .map((image) => image.file_path);
    for (const [index, image] of kept.entries()) {
      await connection.execute(
        "UPDATE past_activity_images SET sort_no = ? WHERE id = ? AND past_id = ?",
        [index + 1, image.id, id],
      );
    }
    for (const image of currentImages) {
      if (!keepImageIds.includes(String(image.id))) {
        await connection.execute(
          "DELETE FROM past_activity_images WHERE id = ? AND past_id = ?",
          [image.id, id],
        );
      }
    }
    for (const [index, image] of imageResult.images.entries()) {
      await connection.execute(
        "INSERT INTO past_activity_images (past_id, file_path, sort_no) VALUES (?, ?, ?)",
        [id, image.filePath, kept.length + index + 1],
      );
    }

    await connection.commit();
    transactionStarted = false;
    await removeReplacedFiles(removedPathsAfterCommit);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Could not roll back past activity edit", rollbackError);
      }
    }
    await cleanupUploaded(writtenFiles);
    console.error("Could not update past activity", error);
    return NextResponse.json({ errorKey: "err.save" }, { status: 500 });
  } finally {
    connection?.release();
  }
}
