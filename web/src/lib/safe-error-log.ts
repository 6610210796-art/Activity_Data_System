interface SafeErrorDetails {
  code: string | number | null;
  errno: number | null;
  sqlMessage: string | null;
}

function getSafeErrorDetails(error: unknown): SafeErrorDetails {
  if (typeof error !== "object" || error === null) {
    return { code: null, errno: null, sqlMessage: null };
  }

  const record = error as Record<string, unknown>;
  return {
    code:
      typeof record.code === "string" || typeof record.code === "number"
        ? record.code
        : null,
    errno: typeof record.errno === "number" ? record.errno : null,
    sqlMessage:
      typeof record.sqlMessage === "string"
        ? record.sqlMessage.slice(0, 500)
        : null,
  };
}

export function logSafeServerError(
  event: string,
  error: unknown,
  step?: string,
): void {
  console.error(event, {
    step: step ?? null,
    ...getSafeErrorDetails(error),
  });
}
