"use client";

import { useEffect } from "react";
// Listens from the first page, as the browser offers installing only once.
import "../install";

/**
 * F-13. Installs the worker in public/sw.js, which keeps the app's pages so an
 * installed app opens without a connection. Not in development, where build
 * files change on every edit.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        if (cancelled) return;
        // This page loaded before the worker was in control, so it saw none of it.
        const assets = performance
          .getEntriesByType("resource")
          .map((entry) => new URL(entry.name).pathname)
          .filter((path) => path.startsWith("/_next/static/"));
        registration.active?.postMessage({ type: "keep", page: location.pathname, assets });
      })
      // Without a worker the app still works while it has a connection.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
