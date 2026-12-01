import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import {
  getPasswordResetEmailConfig,
  PasswordResetEmailConfigurationError,
  sendPasswordResetEmail,
} from "@/lib/password-reset-email";
import { logSafeServerError } from "@/lib/safe-error-log";
import {
  createPasswordResetToken,
  hashPasswordResetToken,
} from "@/lib/password-reset-token";
import { normalizeEmail, validateEmail } from "@/lib/password-security";

export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const requestAttempts = new Map<string, number[]>();

interface ResetProfile extends RowDataPacket {
  email: string;
}

function isRateLimited(request: NextRequest): boolean {
  const address =
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const key = createHash("sha256").update(address).digest("hex");
  const now = Date.now();
  const attempts = (requestAttempts.get(key) ?? []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS,
  );

  if (attempts.length >= MAX_REQUESTS_PER_WINDOW) {
    requestAttempts.set(key, attempts);
    return true;
  }

  if (!requestAttempts.has(key) && requestAttempts.size >= 5000) {
    const oldestKey = requestAttempts.keys().next().value;
    if (oldestKey !== undefined) requestAttempts.delete(oldestKey);
  }

  attempts.push(now);
  requestAttempts.set(key, attempts);
  return false;
}

export async function POST(request: NextRequest) {
  if (isRateLimited(request)) {
    return NextResponse.json(
      { error: "rate_limit" },
      { status: 429, headers: { "Retry-After": String(RATE_WINDOW_MS / 1000) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("email" in body) ||
    typeof body.email !== "string"
  ) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const email = normalizeEmail(body.email);
  if (!validateEmail(email) || email.length > 190) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  try {
    const emailConfig = await getPasswordResetEmailConfig();
    const [rows] = await getDb().execute<ResetProfile[]>(
      "SELECT email FROM profiles WHERE email = ? AND is_active = 1 LIMIT 1",
      [email],
    );
    const profile = rows[0];
    if (!profile) {
      return NextResponse.json({ ok: true });
    }

    const token = createPasswordResetToken();
    const tokenHash = await hashPasswordResetToken(token);
    const connection = await getDb().getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const [lockedProfiles] = await connection.execute<ResetProfile[]>(
        "SELECT email FROM profiles WHERE email = ? AND is_active = 1 LIMIT 1 FOR UPDATE",
        [profile.email],
      );
      if (!lockedProfiles[0]) {
        await connection.commit();
        transactionStarted = false;
        return NextResponse.json({ ok: true });
      }

      await connection.execute(
        `INSERT INTO password_reset_tokens (email, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
        [lockedProfiles[0].email, tokenHash],
      );
      await connection.commit();
      transactionStarted = false;
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    try {
      await sendPasswordResetEmail(emailConfig, profile.email, token);
    } catch (error) {
      try {
        await getDb().execute(
          `UPDATE password_reset_tokens
              SET consumed_at = UTC_TIMESTAMP()
            WHERE token_hash = ? AND consumed_at IS NULL`,
          [tokenHash],
        );
      } catch (revokeError) {
        logSafeServerError(
          "Failed to revoke an unsent password reset token",
          revokeError,
          "email_delivery_revoke",
        );
      }
      throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logSafeServerError("Password reset request failed", error, "request");
    return NextResponse.json(
      {
        error:
          error instanceof PasswordResetEmailConfigurationError
            ? "email_not_configured"
            : "server",
      },
      { status: 503 },
    );
  }
}
