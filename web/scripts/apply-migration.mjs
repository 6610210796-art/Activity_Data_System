import mysql from "mysql2/promise";

const tables = [
  "past_activity_images",
  "planned_activities",
  "site_assets",
];

const columns = [
  { table: "past_activity_images", name: "image_data", type: "MEDIUMBLOB" },
  { table: "past_activity_images", name: "mime_type", type: "VARCHAR(50)" },
  { table: "planned_activities", name: "banner_data", type: "MEDIUMBLOB" },
  { table: "planned_activities", name: "banner_mime", type: "VARCHAR(50)" },
  { table: "site_assets", name: "file_data", type: "MEDIUMBLOB" },
  { table: "site_assets", name: "mime_type", type: "VARCHAR(50)" },
];

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required database configuration: ${name}`);
  }
  return value;
}

function safeErrorDetails(error) {
  if (typeof error !== "object" || error === null) {
    return { code: null, errno: null, sqlMessage: null };
  }

  const record = error;
  return {
    code: typeof record.code === "string" || typeof record.code === "number"
      ? record.code
      : null,
    errno: typeof record.errno === "number" ? record.errno : null,
    sqlMessage: typeof record.sqlMessage === "string"
      ? record.sqlMessage
      : null,
  };
}

async function main() {
  const database = required("DB_NAME");
  const pool = mysql.createPool({
    host: required("DB_HOST"),
    port: Number(required("DB_PORT")),
    user: required("DB_USER"),
    password: process.env.DB_PASSWORD ?? "",
    database,
    charset: "utf8mb4",
    ssl:
      process.env.DB_SSL === "true"
        ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
        : undefined,
    waitForConnections: true,
    connectionLimit: 2,
  });

  let added = 0;
  let skipped = 0;

  try {
    for (const column of columns) {
      const [rows] = await pool.execute(
        `SELECT COUNT(*) AS column_count
           FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [database, column.table, column.name],
      );

      if (Number(rows[0]?.column_count ?? 0) > 0) {
        console.log(`มีอยู่แล้ว: ${column.table}.${column.name}`);
        skipped += 1;
        continue;
      }

      await pool.query(
        `ALTER TABLE \`${column.table}\`
           ADD COLUMN \`${column.name}\` ${column.type} NULL`,
      );
      console.log(`เพิ่มแล้ว: ${column.table}.${column.name}`);
      added += 1;
    }

    const tablePlaceholders = tables.map(() => "?").join(", ");
    const [columnRows] = await pool.execute(
      `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
         FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${tablePlaceholders})
        ORDER BY TABLE_NAME, ORDINAL_POSITION`,
      [database, ...tables],
    );

    console.log(`สรุป: เพิ่ม ${added} คอลัมน์, ข้าม ${skipped} คอลัมน์`);
    console.log("คอลัมน์ของตารางหลัง migration:");
    for (const table of tables) {
      const names = columnRows
        .filter((column) => column.TABLE_NAME === table)
        .map(
          (column) =>
            `${column.COLUMN_NAME} ${column.COLUMN_TYPE} ${column.IS_NULLABLE === "YES" ? "NULL" : "NOT NULL"}`,
        );
      console.log(`${table}: ${names.join(", ")}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(safeErrorDetails(error));
  process.exitCode = 1;
});
