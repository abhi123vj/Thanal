/**
 * Call when a tap swaps what is under the finger. The second half of a double
 * tap would otherwise land on whatever appeared there, such as Undo.
 */
export function ignoreSecondTap(tap: { clientX: number; clientY: number; detail: number }) {
  if (tap.detail === 0) return; // Keyboard or screen reader: nothing under a finger.
  const stop = (event: MouseEvent) => {
    if (Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) > 24) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const kinds = ["pointerdown", "click"] as const;
  for (const kind of kinds) window.addEventListener(kind, stop, true);
  setTimeout(() => {
    for (const kind of kinds) window.removeEventListener(kind, stop, true);
  }, 400);
}
