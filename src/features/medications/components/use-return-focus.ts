import { useLayoutEffect } from "react";

/** Puts focus back on whatever opened a sheet, once it has closed. */
export function useReturnFocus(open: boolean) {
  // A layout effect runs before the sheet moves focus into itself.
  useLayoutEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    return () => {
      setTimeout(() => {
        if (opener instanceof HTMLElement && opener !== document.body) {
          opener.focus({ preventScroll: true });
        }
      });
    };
  }, [open]);
}
