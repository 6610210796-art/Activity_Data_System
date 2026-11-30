import Link from "next/link";
import { UserRoundPlus } from "lucide-react";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/register-form";
import { SiteLogo } from "@/components/site-logo";
import { getCurrentUser } from "@/lib/auth";
import { getDepartmentOptions } from "@/lib/admin-users-data";
import { getSiteContent } from "@/lib/content";

export const dynamic = "force-dynamic";

const contentKeys = [
  "app.name",
  "app.org",
  "app.logo.alt",
  "register.title",
  "register.description",
  "register.full_name",
  "register.full_name.placeholder",
  "register.email",
  "register.email.placeholder",
  "register.department",
  "register.department.placeholder",
  "register.password",
  "register.password.placeholder",
  "register.confirm_password",
  "register.confirm_password.placeholder",
  "register.submit",
  "register.submitting",
  "register.error.validation",
  "register.error.email_invalid",
  "register.error.email_duplicate",
  "register.error.department_invalid",
  "register.error.password_policy",
  "register.error.password_mismatch",
  "register.error.rate_limit",
  "register.error.server",
  "register.error.generic",
  "login.password.show",
  "login.password.hide",
] as const;

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/");
  const [content, departments] = await Promise.all([
    getSiteContent(contentKeys),
    getDepartmentOptions(),
  ]);
  const backText = content["register.back"];
  const backTextSeparator = backText.indexOf("?");
  const backQuestion = backTextSeparator >= 0 ? backText.slice(0, backTextSeparator + 1) : "";
  const backLink = backTextSeparator >= 0
    ? backText.slice(backTextSeparator + 1).trim()
    : backText;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 py-10">
      <div className="login-wrap">
        <div className="login-heading">
          <div className="login-mark">
            <SiteLogo className="login-logo" fallbackAlt={content["app.logo.alt"]} />
          </div>
          <h1>{content["register.title"]}</h1>
          <p>{content["app.name"]} · {content["app.org"]}</p>
        </div>
        <section aria-label={content["register.title"]} className="login-card">
          <div className="login-card-brand">
            <UserRoundPlus aria-hidden="true" size={19} />
            <span>{content["register.description"]}</span>
          </div>
          <div className="login-card-content">
            <RegisterForm content={content} departments={departments} />
            <p className="login-register">
              {backQuestion}{" "}
              <Link className="login-register-link" href="/login">
                {backLink}
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
