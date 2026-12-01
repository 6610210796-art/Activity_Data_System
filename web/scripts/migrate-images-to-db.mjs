import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = resolve(scriptDirectory, "..");
const uploadDirectory = resolve(projectDirectory, "storage", "uploads");

dotenv.config({ path: resolve(projectDirectory, ".env.local") });

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const STORED_PATH =
  /^storage\/uploads\/(?:site\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/i;

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Set it in web/.env.local.`);
  return value;
}

function getImageMime(bytes) {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function resolveStoredPath(storedPath) {
  if (typeof storedPath !== "string" || !STORED_PATH.test(storedPath)) {
    return null;
  }
  const absolutePath = resolve(
    projectDirectory,
    ...storedPath.split("/"),
  );
  if (!absolutePath.startsWith(`${uploadDirectory}${path.sep}`)) return null;
  return absolutePath;
}

async function migrateTable(connection, config) {
  const [rows] = await connection.execute(config.select);
  let migrated = 0;
  let missing = 0;
  let invalid = 0;

  for (const row of rows) {
    const absolutePath = resolveStoredPath(row.file_path);
    if (!absolutePath) {
      invalid += 1;
      continue;
    }

    let bytes;
    try {
      bytes = await readFile(absolutePath);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        missing += 1;
        continue;
      }
      throw error;
    }

    const mimeType = getImageMime(bytes);
    if (!mimeType || bytes.length > MAX_IMAGE_BYTES) {
      invalid += 1;
      continue;
    }

    const [result] = await connection.execute(config.update, [
      bytes,
      mimeType,
      row.id,
    ]);
    if (result.affectedRows === 1) migrated += 1;
  }

  return { migrated, missing, invalid };
}

async function main() {
  const pool = mysql.createPool({
    host: required("DB_HOST"),
    port: Number(required("DB_PORT")),
    user: required("DB_USER"),
    password: process.env.DB_PASSWORD ?? "",
    database: required("DB_NAME"),
    charset: "utf8mb4",
    ssl:
      process.env.DB_SSL === "true"
        ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
        : undefined,
    waitForConnections: true,
    connectionLimit: 2,
  });

  try {
    const results = {};
    for (const config of [
      {
        name: "past activity images",
        select:
          "SELECT id, file_path FROM past_activity_images WHERE image_data IS NULL",
        update:
          "UPDATE past_activity_images SET image_data = ?, mime_type = ? WHERE id = ? AND image_data IS NULL",
      },
      {
        name: "planned activity banners",
        select:
          "SELECT id, banner_path AS file_path FROM planned_activities WHERE banner_data IS NULL AND banner_path IS NOT NULL",
        update:
          "UPDATE planned_activities SET banner_data = ?, banner_mime = ? WHERE id = ? AND banner_data IS NULL",
      },
      {
        name: "site assets",
        select:
          "SELECT id, file_path FROM site_assets WHERE file_data IS NULL",
        update:
          "UPDATE site_assets SET file_data = ?, mime_type = ? WHERE id = ? AND file_data IS NULL",
      },
    ]) {
      results[config.name] = await migrateTable(pool, config);
    }

    for (const [name, result] of Object.entries(results)) {
      console.log(
        `${name}: migrated ${result.migrated}, missing ${result.missing}, invalid ${result.invalid}`,
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Image migration failed:", error?.code ?? error?.name ?? "unknown error");
  process.exitCode = 1;
});
