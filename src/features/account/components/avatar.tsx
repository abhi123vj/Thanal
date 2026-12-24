"use client";

import { cn } from "cn";
import { UserRound } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { SessionUser } from "@/features/auth/data/session";
import { initials } from "@/features/episodes/domain/home";

/** The account's photo, or its initials when there is none or it fails to load. */
export function Avatar({
  user,
  className,
}: {
  user: Pick<SessionUser, "displayName" | "email" | "photoUrl">;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const letters = initials(user.displayName, user.email);
  const photo = user.photoUrl && failed !== user.photoUrl ? user.photoUrl : null;
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-semibold text-on-primary select-none",
        className,
      )}
    >
      {photo ? (
        <Image
          src={photo}
          alt=""
          width={96}
          height={96}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(photo)}
        />
      ) : letters ? (
        letters
      ) : (
        <UserRound className="size-[55%]" />
      )}
    </span>
  );
}
