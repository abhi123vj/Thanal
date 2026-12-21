"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Field } from "@/components/ui/field";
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
  const [draft, setDraft] = useState<Draft | null>(null);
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

  // A reload or a closed tab ends the page before the device has stored a
  // save started on the way out. Asking first gives it that time.
  const isDirty = Boolean(draft && !draft.isSaved);
  useEffect(() => {
    if (!isDirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      saveLatest();
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [isDirty]);

  const text = draft?.text ?? value ?? "";
  const over = text.length - MAX_NOTES;
  const number = (n: number) => n.toLocaleString("en-GB");
  return (
    <Field
      label="Notes"
      error={
        over > 0
          ? `Only the first ${number(MAX_NOTES)} characters are saved. Remove ${number(over)} to keep the rest.`
          : null
      }
      hint={
        text.length >= COUNT_FROM ? `${number(-over)} characters left` : undefined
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
