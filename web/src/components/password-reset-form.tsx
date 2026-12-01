"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

interface Props {
  token: string;
  labels: {
    title: string;
    description: string;
    newPassword: string;
    confirmPassword: string;
    submit: string;
    cancel: string;
    invalid: string;
    mismatch: string;
    policy: string;
    serverError: string;
    submitting: string;
    showPassword: string;
    hidePassword: string;
  };
}

export function PasswordResetForm({ token, labels }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [visible, setVisible] = useState({ next: false, confirm: false });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const newPassword = String(data.get("newPassword") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      setError(labels.mismatch);
      return;
    }
    if (newPassword.length < 10) {
      setError(labels.policy);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        if (result.error === "password_policy") {
          setError(labels.policy);
        } else if (result.error === "password_mismatch") {
          setError(labels.mismatch);
        } else if (result.error === "server") {
          setError(labels.serverError);
        } else {
          setError(labels.invalid);
        }
        return;
      }
      router.replace("/login?passwordReset=1");
    } catch {
      setError(labels.serverError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div aria-labelledby="password-reset-title" className="password-reset-content">
      <div className="password-reset-heading">
        <h2 className="password-reset-title" id="password-reset-title">{labels.title}</h2>
        <p>{labels.description}</p>
      </div>
      <form className="password-reset-form" onSubmit={submit}>
        {(["newPassword", "confirmPassword"] as const).map((field) => {
          const isNew = field === "newPassword";
          const shown = isNew ? visible.next : visible.confirm;
          const setShown = () => setVisible((current) => ({ ...current, [isNew ? "next" : "confirm"]: !shown }));
          return (
            <label className="forgot-password-field" key={field}>
              <span className="forgot-password-field-label">{isNew ? labels.newPassword : labels.confirmPassword}</span>
              <span className="input-wrap">
                <KeyRound aria-hidden="true" size={18} />
                <input
                  autoComplete="new-password"
                  className="login-input"
                  minLength={10}
                  name={field}
                  required
                  type={shown ? "text" : "password"}
                />
                <button aria-label={shown ? labels.hidePassword : labels.showPassword} aria-pressed={shown} className="password-visibility" onClick={setShown} type="button">
                  {shown ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
                </button>
              </span>
            </label>
          );
        })}
        {error ? <p aria-live="polite" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p> : null}
        <button className="primary-button password-reset-submit" disabled={submitting} type="submit">
          <KeyRound aria-hidden="true" size={17} />
          {submitting ? labels.submitting : labels.submit}
        </button>
        <Link className="password-reset-back" href="/login">{labels.cancel}</Link>
      </form>
    </div>
  );
}
