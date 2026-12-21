"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useSession } from "@/features/auth/components/session-provider";
import { type Records, watchRecords } from "../data/records";

const RecordsContext = createContext<Records | null>(null);

/** Must be inside RequireSession. */
export function RecordsProvider({ children }: { children: React.ReactNode }) {
  const userId = useSession()?.id;
  const [records, setRecords] = useState<Records | null>(null);
  useEffect(() => {
    if (userId) return watchRecords(userId, setRecords);
  }, [userId]);
  if (!userId) return null;
  const value =
    records?.userId === userId ? records : { ...EMPTY, userId };
  return <RecordsContext value={value}>{children}</RecordsContext>;
}

const EMPTY: Omit<Records, "userId"> = {
  status: "loading",
  profile: null,
  episodes: [],
  medications: [],
  doses: [],
  customOptions: [],
  checkIns: [],
  pendingIds: new Set(),
  hasUnsynced: false,
  isComplete: false,
  failedCount: 0,
  unreadableCount: 0,
};

export function useRecords(): Records {
  const records = useContext(RecordsContext);
  if (!records) throw new Error("useRecords needs a RecordsProvider");
  return records;
}
