import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getSiteContent, formatContent } from "@/lib/content";

declare global {
  interface CloudflareEnv {
    EMAIL_FROM?: string;
    NEXT_PUBLIC_APP_URL?: string;
    RESEND_API_KEY?: string;
  }
}

export interface PasswordResetEmailConfig {
  apiKey: string;
  from: string;
  appUrl: string;
}

export class PasswordResetEmailConfigurationError extends Error {
  code = "EMAIL_NOT_CONFIGURED";

  constructor() {
    super("Password reset email configuration is incomplete.");
    this.name = "PasswordResetEmailConfigurationError";
  }
}

async function getRuntimeEmailEnvironment(): Promise<CloudflareEnv> {
  if (process.env.NODE_ENV !== "production") {
    return {
      EMAIL_FROM: process.env.EMAIL_FROM,
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
    };
  }

  const { env } = await getCloudflareContext({ async: true });
  return env;
}

export async function getPasswordResetEmailConfig(): Promise<PasswordResetEmailConfig> {
  const env = await getRuntimeEmailEnvironment();
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.EMAIL_FROM?.trim();
  const appUrlValue = env.NEXT_PUBLIC_APP_URL?.trim();

  if (!apiKey || !from || !appUrlValue) {
    throw new PasswordResetEmailConfigurationError();
  }

  let appUrl: URL;
  try {
    appUrl = new URL(appUrlValue);
  } catch {
    throw new PasswordResetEmailConfigurationError();
  }

  if (
    (appUrl.protocol !== "http:" && appUrl.protocol !== "https:") ||
    appUrl.username ||
    appUrl.password ||
    appUrl.pathname !== "/" ||
    appUrl.search ||
    appUrl.hash ||
    (process.env.NODE_ENV === "production" && appUrl.protocol !== "https:")
  ) {
    throw new PasswordResetEmailConfigurationError();
  }

  return { apiKey, from, appUrl: appUrl.origin };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "\"":
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export async function sendPasswordResetEmail(
  config: PasswordResetEmailConfig,
  email: string,
  token: string,
): Promise<void> {
  const resetUrl = new URL("/login", config.appUrl);
  resetUrl.searchParams.set("resetToken", token);
  const link = resetUrl.toString();
  const content = await getSiteContent([
    "password.reset.email_subject",
    "password.reset.email_body",
  ]);
  const template = content["password.reset.email_body"];
  const text = formatContent(template, { link });
  const escapedLink = escapeHtml(link);
  const html = `<p style="font-family:Arial,sans-serif;line-height:1.6">${escapeHtml(template)
    .replace(/\{link\}/g, `<a href="${escapedLink}">${escapedLink}</a>`)
    .replace(/\r?\n/g, "<br>")}</p>`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: content["password.reset.email_subject"],
      text,
      html,
    }),
  });

  if (!response.ok) {
    const error = new Error("Email provider returned a non-success status.");
    Object.assign(error, { code: `RESEND_HTTP_${response.status}` });
    throw error;
  }
}
