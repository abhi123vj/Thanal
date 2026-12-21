"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  type FirebaseSettings,
  type SessionUser,
  watchSession,
} from "../data/session";

/** undefined while the browser is still checking, null when signed out. */
type Session = SessionUser | null | undefined;

const SessionContext = createContext<Session>(undefined);

export function SessionProvider({
  settings,
  children,
}: {
  settings: FirebaseSettings;
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<Session>(undefined);
  // The settings are fixed for the life of the page.
  const [initialSettings] = useState(settings);
  useEffect(() => watchSession(initialSettings, setSession), [initialSettings]);
  return <SessionContext value={session}>{children}</SessionContext>;
}

export const useSession = () => useContext(SessionContext);
