"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useText } from "@/components/text-provider";
import { Field } from "@/components/ui/field";
import { useUnsent } from "@/features/records/components/use-sync";
import { MAX_NOTES } from "../domain/episode";

const PAUSE_MS = 700;
const COUNT_FROM = MAX_NOTES - 200;

/** Too long is cut to the limit, without splitting an emoji in two. */
function toStored(text: string): string | null {
  const cut = text.slice(0, MAX_NOTES).replace(/[\uD800-\uDBFF]$/, "");
  return cut.trim() ? cut : null;
}

type Draft = {
  text: string;
  isSaved: boolean;
  /** The stored value when the draft was saved, to notice when it changes. */
  storedBefore: string | null;
};

/**
 * Saves after a pause, on blur and on leaving. What the user is typing wins
 * over text arriving from another device until they leave the field.
 */
export function NotesField({
  value,
  onSave,
}: {
  value: string | null;
  onSave: (notes: string | null) => void;
}) {
  const { t, number } = useText();
  const [draft, setDraft] = useState<Draft | null>(null);
  useUnsent(draft !== null && !draft.isSaved);
  const [focused, setFocused] = useState(false);

  // Until the saved text comes back from the store, `value` is still the old one.
  if (draft?.isSaved) {
    const isBack = toStored(draft.text) === value;
    const canFollow = !focused && draft.text.length <= MAX_NOTES;
    if (canFollow && (isBack || value !== draft.storedBefore)) setDraft(null);
    else if (isBack && value !== draft.storedBefore) setDraft({ ...draft, storedBefore: value });
  }

  const save = () => {
    if (!draft || draft.isSaved) return;
    const next = toStored(draft.text);
    if (next !== value) onSave(next);
    setDraft({ ...draft, isSaved: true, storedBefore: value });
  };
  const saveLatest = useEffectEvent(save);

  useEffect(() => {
    if (!draft || draft.isSaved) return;
    const timer = setTimeout(saveLatest, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    // Phones close pages in the background without any other warning.
    const onHide = () => saveLatest();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      saveLatest();
    };
  }, []);

  // A reload or a closed tab gives no "hidden" event first. A save made here
  // is kept at once (D-36), so nothing is lost.
  useEffect(() => {
    const onLeave = () => saveLatest();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  const text = draft?.text ?? value ?? "";
  const over = text.length - MAX_NOTES;
  return (
    <Field
      label={t("common.notes")}
      error={
        over > 0
          ? t("episode.notesLimit", { max: number(MAX_NOTES), over: number(over) })
          : null
      }
      hint={
        text.length >= COUNT_FROM ? t("episode.notesLeft", { count: number(-over) }) : undefined
      }
    >
      {(props) => (
        <textarea
          {...props}
          rows={5}
          value={text}
          onFocus={() => setFocused(true)}
          onChange={(event) =>
            setDraft({ text: event.target.value, isSaved: false, storedBefore: null })
          }
          onBlur={() => {
            save();
            setFocused(false);
          }}
        />
      )}
    </Field>
  );
}
