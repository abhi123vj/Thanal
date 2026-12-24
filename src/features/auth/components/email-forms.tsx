"use client";

import Link from "next/link";
import { useState } from "react";
import { useText } from "@/components/text-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { sendPasswordReset, signInWithEmail, signUpWithEmail } from "../data/session";
import {
  type AuthProblem,
  emailProblem,
  emailSignInMessage,
  errorCode,
  MIN_PASSWORD,
  newPasswordProblem,
  signUpMessage,
} from "../domain/sign-in-error";
import { linkClass } from "./link-class";
import { useSession } from "./session-provider";

type Problems = { email?: AuthProblem | null; password?: AuthProblem | null };

function useProblem() {
  const { t } = useText();
  return (problem: AuthProblem | null | undefined) =>
    problem ? t(`auth.problems.${problem}`, { min: MIN_PASSWORD }) : null;
}

function EmailField({ error }: { error?: string | null }) {
  const { t } = useText();
  return (
    <Field label={t("auth.email")} error={error}>
      {(props) => (
        <input
          {...props}
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
        />
      )}
    </Field>
  );
}

/** Reads the form when it is sent, so what a password manager filled in counts. */
const read = (form: HTMLFormElement) => {
  const data = new FormData(form);
  return {
    email: String(data.get("email") ?? "").trim(),
    password: String(data.get("password") ?? ""),
  };
};

export function PasswordForm({ mode }: { mode: "signIn" | "signUp" }) {
  const session = useSession();
  const { t } = useText();
  const say = useProblem();
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [message, setMessage] = useState<AuthProblem | null>(null);
  const isNew = mode === "signUp";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = read(event.currentTarget);
    const found = {
      email: emailProblem(email),
      password: isNew ? newPasswordProblem(password) : password ? null : ("enterPassword" as const),
    };
    setProblems(found);
    setMessage(null);
    if (found.email || found.password) return;
    setBusy(true);
    try {
      // On success the page moves on by itself, once the session is known.
      await (isNew ? signUpWithEmail : signInWithEmail)(email, password);
    } catch (error) {
      setMessage((isNew ? signUpMessage : emailSignInMessage)(errorCode(error)));
      setBusy(false);
    }
  }

  return (
    <form noValidate method="post" onSubmit={handleSubmit} className="space-y-4">
      <EmailField error={say(problems.email)} />
      <Field
        label={t("auth.password")}
        error={say(problems.password)}
        hint={isNew ? t("auth.passwordHint", { min: MIN_PASSWORD }) : undefined}
      >
        {(props) => (
          <input
            {...props}
            name="password"
            type="password"
            autoComplete={isNew ? "new-password" : "current-password"}
          />
        )}
      </Field>
      <p role="alert" className="text-danger empty:hidden">
        {say(message)}
      </p>
      <Button
        type="submit"
        variant="brand"
        size="lg"
        className="min-h-13 w-full rounded-full text-lg"
        disabled={busy || session === undefined}
      >
        {t(isNew ? "auth.createAccount" : "auth.signIn")}
      </Button>
    </form>
  );
}

export function ResetForm() {
  const session = useSession();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "offline">("idle");
  const { t } = useText();
  const say = useProblem();
  const [problem, setProblem] = useState<AuthProblem | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email } = read(event.currentTarget);
    const found = emailProblem(email);
    setProblem(found);
    if (found) return;
    setState("busy");
    try {
      await sendPasswordReset(email);
      setState("sent");
    } catch {
      setState("offline");
    }
  }

  return (
    <form noValidate method="post" onSubmit={handleSubmit} className="space-y-4">
      <EmailField error={say(problem)} />
      <p role="status" className="empty:hidden">
        {state === "sent" && t("auth.resetSent")}
        {state === "offline" && t("auth.problems.noConnection")}
      </p>
      <Button
        type="submit"
        variant="brand"
        size="lg"
        className="min-h-13 w-full rounded-full text-lg"
        disabled={state === "busy" || session === undefined}
      >
        {t("auth.sendReset")}
      </Button>
      <Link href="/login" className={linkClass}>
        {t("auth.backToSignIn")}
      </Link>
    </form>
  );
}
