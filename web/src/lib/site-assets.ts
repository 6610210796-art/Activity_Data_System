import "server-only";

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { CONTENT_FALLBACKS } from "@/lib/content";
import { getDb } from "@/lib/db";
import {
  SITE_ASSET_REGISTRY,
  buildAssetVersion,
  isDatabaseAssetPath,
  mimeTypeForExtension,
  validateLogoUpload,
  type LogoValidationError,
  type SiteAssetKey,
} from "@/lib/site-asset-policy";

interface AssetRow extends RowDataPacket {
  id: number;
  asset_key: string;
  label_th: string;
  file_path: string;
  alt_text: string | null;
  uploaded_by: string | null;
  created_at: Date | string;
  has_file_data?: number;
  file_data?: Buffer | null;
  mime_type?: string | null;
}

export interface SiteAssetView {
  key: SiteAssetKey;
  src: string;
  alt: string;
  version: string;
  isFallback: boolean;
  updatedAt: string | null;
}

export type SaveSiteLogoResult =
  | { ok: true; view: SiteAssetView; warning: boolean }
  | { ok: false; error: LogoValidationError | "server" };

export type ResetSiteLogoResult = { ok: true; view: SiteAssetView; warning: boolean };

export interface SaveSiteLogoInput {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  altText: string;
  actorId: string;
  ipAddress: string | null;
}

function timestamp(value: Date | string): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value.replace(" ", "T") + "+07:00");
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

function fallbackAltText(key: SiteAssetKey): string {
  const fallbackKey = SITE_ASSET_REGISTRY[key].fallbackAltKey;
  return Object.hasOwn(CONTENT_FALLBACKS, fallbackKey)
    ? CONTENT_FALLBACKS[fallbackKey as keyof typeof CONTENT_FALLBACKS]
    : "";
}

function absolutePublicPath(stored: string): string | null {
  if (/^\/[A-Za-z0-9._-]+$/.test(stored)) {
    const publicDirectory = path.join(process.cwd(), "public");
    const filePath = path.join(publicDirectory, stored.slice(1));
    return path.dirname(filePath) === publicDirectory ? filePath : null;
  }
  return null;
}

async function writeAssetAudit(
  connection: PoolConnection,
  actorId: string,
  action: "content.logo_update" | "content.logo_reset",
  ipAddress: string | null,
): Promise<void> {
  await connection.execute(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, detail, ip_address)
     VALUES (?, ?, 'site_assets', ?, ?, ?)`,
    [actorId, action, "logo", JSON.stringify({ key: "logo" }), ipAddress],
  );
}

export async function getSiteAssetView(
  key: SiteAssetKey,
  fallbackText?: string,
): Promise<SiteAssetView> {
  const definition = SITE_ASSET_REGISTRY[key];
  const [rows] = await getDb().execute<AssetRow[]>(
    `SELECT id, asset_key, label_th, file_path, alt_text, uploaded_by, created_at,
            (file_data IS NOT NULL) AS has_file_data
       FROM site_assets
      WHERE asset_key = ? LIMIT 1`,
    [key],
  );
  const row = rows[0] ?? null;
  const safeRow =
    row &&
    Number(row.has_file_data) === 1 &&
    isDatabaseAssetPath(row.file_path)
      ? row
      : null;
  const fallbackSrc = definition.fallbackSrc;
  const version = buildAssetVersion(safeRow, fallbackSrc);

  return {
    key,
    src: `${definition.publicRoute}?v=${encodeURIComponent(version)}`,
    alt: safeRow?.alt_text ?? fallbackText ?? fallbackAltText(key),
    version,
    isFallback: !safeRow,
    updatedAt: safeRow ? timestamp(safeRow.created_at) : null,
  };
}

export interface SiteAssetFile {
  bytes: Uint8Array;
  mimeType: string;
  version: string;
  cacheControl: string;
}

export async function getSiteAssetFile(
  key: SiteAssetKey,
): Promise<SiteAssetFile | null> {
  const definition = SITE_ASSET_REGISTRY[key];
  const [rows] = await getDb().execute<AssetRow[]>(
    `SELECT id, asset_key, label_th, file_path, alt_text, uploaded_by, created_at,
            file_data, mime_type
       FROM site_assets
      WHERE asset_key = ? LIMIT 1`,
    [key],
  );
  const row = rows[0] ?? null;
  if (
    row?.file_data &&
    isDatabaseAssetPath(row.file_path) &&
    ["image/png", "image/jpeg", "image/webp"].includes(row.mime_type ?? "")
  ) {
    return {
      bytes: new Uint8Array(row.file_data),
      mimeType: row.mime_type as string,
      version: buildAssetVersion(row, definition.fallbackSrc),
      cacheControl: "public, max-age=3600",
    };
  }

  const publicPath = absolutePublicPath(definition.fallbackSrc);
  if (!publicPath) return null;
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(publicPath));
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }

  return {
    bytes,
    mimeType: mimeTypeForExtension("png"),
    version: buildAssetVersion(null, definition.fallbackSrc),
    cacheControl: "public, max-age=3600",
  };
}

export async function saveSiteLogo(
  input: SaveSiteLogoInput,
): Promise<SaveSiteLogoResult> {
  const validation = validateLogoUpload({
    fileName: input.fileName,
    mimeType: input.mimeType,
    bytes: input.bytes,
    altText: input.altText,
  });
  if (!validation.ok) return validation;

  const definition = SITE_ASSET_REGISTRY.logo;
  const newStoredPath = `db:${randomUUID()}`;

  let connection: PoolConnection | undefined;
  try {
    connection = await getDb().getConnection();
    await connection.beginTransaction();
    await connection.execute(
      `INSERT INTO site_assets
         (asset_key, label_th, file_path, file_data, mime_type, alt_text, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         file_path = VALUES(file_path),
         file_data = VALUES(file_data),
         mime_type = VALUES(mime_type),
         alt_text = VALUES(alt_text),
         uploaded_by = VALUES(uploaded_by),
         created_at = VALUES(created_at)`,
      [
        "logo",
        definition.labelTh,
        newStoredPath,
        Buffer.from(input.bytes),
        mimeTypeForExtension(validation.extension),
        validation.altText,
        input.actorId,
      ],
    );
    await writeAssetAudit(connection, input.actorId, "content.logo_update", input.ipAddress);
    await connection.commit();
  } catch (error) {
    if (connection) await connection.rollback();
    throw error;
  } finally {
    connection?.release();
  }

  return {
    ok: true,
    view: await getSiteAssetView("logo"),
    warning: false,
  };
}

export async function resetSiteLogo(
  actorId: string,
  ipAddress: string | null,
): Promise<ResetSiteLogoResult> {
  const connection = await getDb().getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("DELETE FROM site_assets WHERE asset_key = ?", ["logo"]);
    await writeAssetAudit(connection, actorId, "content.logo_reset", ipAddress);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return {
    ok: true,
    view: await getSiteAssetView("logo"),
    warning: false,
  };
}
