"use client";

/**
 * Installing Thanal as an app. Browsers that allow it from a page (Chrome, Edge,
 * Samsung Internet) offer it once, early, with `beforeinstallprompt`: it is kept
 * here so Settings can use it later. Safari on iPhone and iPad only installs
 * from its Share menu, and others from their own menu.
 */

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallState = "installed" | "ready" | "ios" | "manual";

let offered: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Kept for the button in Settings, rather than the browser's own bar.
    event.preventDefault();
    offered = event as InstallPrompt;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    offered = null;
    changed();
  });
}

const standaloneQuery = "(display-mode: standalone)";

function isStandalone() {
  return (
    window.matchMedia(standaloneQuery).matches ||
    // Safari on iPhone and iPad, which has no display-mode for home-screen apps.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isApple() {
  const agent = navigator.userAgent;
  // iPadOS says it is a Mac, but a Mac has no touch screen.
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
}

export function getInstallState(): InstallState {
  if (installed || isStandalone()) return "installed";
  if (offered) return "ready";
  if (isApple()) return "ios";
  return "manual";
}

export function watchInstall(onChange: () => void) {
  listeners.add(onChange);
  const query = window.matchMedia(standaloneQuery);
  query.addEventListener("change", onChange);
  return () => {
    listeners.delete(onChange);
    query.removeEventListener("change", onChange);
  };
}

/** Shows the browser's own dialog. A prompt can be used only once. */
export async function install() {
  const prompt = offered;
  if (!prompt) return;
  offered = null;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === "accepted") installed = true;
  changed();
}
