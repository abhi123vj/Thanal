import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Thanal",
    short_name: "Thanal",
    description: "A personal migraine tracker that stays usable during a migraine.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    // The dark background, so opening the app never flashes white.
    background_color: "#1a1a16",
    theme_color: "#d9e2cf",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
