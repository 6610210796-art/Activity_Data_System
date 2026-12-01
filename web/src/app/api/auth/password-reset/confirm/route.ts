import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getDb } from "@/lib/db";
import { logSafeServerError } from "@/lib/safe-error-log";
import {
  hashPasswordResetToken,
  isValidPasswordResetToken,
} from "@/lib/password-reset-token";
import {
  hashPassword,
  validatePasswordPolicy,
} from "@/lib/password-security";

export const dynamic = "force-dynamic";

interface ResetTokenRow extends RowDataPacket {
  email: string;
}

export async function POST(request: Request) {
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
    !("token" in body) ||
    !("newPassword" in body) ||
    !("confirmPassword" in body) ||
    typeof body.newPassword !== "string" ||
    typeof body.confirmPassword !== "string"
  ) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  if (!isValidPasswordResetToken(body.token)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (body.newPassword !== body.confirmPassword) {
    return NextResponse.json({ error: "password_mismatch" }, { status: 400 });
  }
  if (validatePasswordPolicy(body.newPassword)) {
    return NextResponse.json({ error: "password_policy" }, { status: 400 });
  }

  try {
    const db = getDb();
    const tokenHash = await hashPasswordResetToken(body.token);
    const [validTokens] = await db.execute<ResetTokenRow[]>(
      `SELECT email
         FROM password_reset_tokens
        WHERE token_hash = ?
          AND consumed_at IS NULL
          AND expires_at > UTC_TIMESTAMP()
        LIMIT 1`,
      [tokenHash],
    );
    if (!validTokens[0]) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const passwordHash = await hashPassword(body.newPassword);
    const connection = await db.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const [lockedTokens] = await connection.execute<ResetTokenRow[]>(
        `SELECT email
           FROM password_reset_tokens
          WHERE token_hash = ?
            AND consumed_at IS NULL
            AND expires_at > UTC_TIMESTAMP()
          LIMIT 1
          FOR UPDATE`,
        [tokenHash],
      );
      const resetToken = lockedTokens[0];
      if (!resetToken) {
        await connection.rollback();
        transactionStarted = false;
        return NextResponse.json({ error: "invalid" }, { status: 400 });
      }

      const [updateResult] = await connection.execute<ResultSetHeader>(
        "UPDATE profiles SET password_hash = ? WHERE email = ? AND is_active = 1",
        [passwordHash, resetToken.email],
      );
      if (updateResult.affectedRows !== 1) {
        await connection.rollback();
        transactionStarted = false;
        return NextResponse.json({ error: "invalid" }, { status: 400 });
      }

      const [consumeResult] = await connection.execute<ResultSetHeader>(
        `UPDATE password_reset_tokens
            SET consumed_at = UTC_TIMESTAMP()
          WHERE email = ? AND consumed_at IS NULL`,
        [resetToken.email],
      );
      if (consumeResult.affectedRows < 1) {
        await connection.rollback();
        transactionStarted = false;
        return NextResponse.json({ error: "invalid" }, { status: 400 });
      }

      await connection.commit();
      transactionStarted = false;
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    logSafeServerError("Password reset confirmation failed", error, "confirm");
    return NextResponse.json({ error: "server" }, { status: 503 });
  }
}
