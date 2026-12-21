"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { sendPasswordReset, signInWithEmail, signUpWithEmail } from "../data/session";
import {
  emailProblem,
  emailSignInMessage,
  errorCode,
  MIN_PASSWORD,
  newPasswordProblem,
  signUpMessage,
} from "../domain/sign-in-error";
import { linkClass } from "./link-class";
import { useSession } from "./session-provider";

type Problems = { email?: string | null; password?: string | null };

function EmailField({ error }: { error?: string | null }) {
  return (
    <Field label="Email" error={error}>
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
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<Problems>({});
  const [message, setMessage] = useState<string | null>(null);
  const isNew = mode === "signUp";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = read(event.currentTarget);
    const found = {
      email: emailProblem(email),
      password: isNew ? newPasswordProblem(password) : password ? null : "Enter your password.",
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
      <EmailField error={problems.email} />
      <Field
        label="Password"
        error={problems.password}
        hint={isNew ? `At least ${MIN_PASSWORD} characters.` : undefined}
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
        {message}
      </p>
      <Button type="submit" size="lg" className="w-full" disabled={busy || session === undefined}>
        {isNew ? "Create account" : "Sign in"}
      </Button>
    </form>
  );
}

export function ResetForm() {
  const session = useSession();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "offline">("idle");
  const [problem, setProblem] = useState<string | null>(null);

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
      <EmailField error={problem} />
      <p role="status" className="empty:hidden">
        {state === "sent" &&
          "If this address has an account, an email with a link is on its way. If nothing arrives in a few minutes, check your spam folder, then try again."}
        {state === "offline" && "No connection. Check your internet, then try again."}
      </p>
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={state === "busy" || session === undefined}
      >
        Send reset link
      </Button>
      <Link href="/login" className={linkClass}>
        Back to sign in
      </Link>
    </form>
  );
}
