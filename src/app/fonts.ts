import localFont from "next/font/local";

/*
 * Anek Malayalam (SIL Open Font License, ./fonts/OFL.txt): one design for both
 * scripts, so English and Malayalam sit together at the same weight and height.
 * Each script is its own file and family; the browser takes each letter from
 * the first family that has it. Both are preloaded, because the language
 * switch shows Malayalam on every page.
 */
export const latin = localFont({
  src: "./fonts/anek-malayalam-latin-wght-normal.woff2",
  weight: "100 800",
  display: "swap",
  variable: "--font-latin",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

export const malayalam = localFont({
  src: "./fonts/anek-malayalam-malayalam-wght-normal.woff2",
  weight: "100 800",
  display: "swap",
  variable: "--font-malayalam",
  // Arial has no Malayalam, so its measurements would not help.
  adjustFontFallback: false,
  declarations: [
    // Malayalam letters are drawn larger and denser than Latin ones at the same
    // size; this evens them out without changing the English beside them.
    { prop: "size-adjust", value: "92%" },
    {
      prop: "unicode-range",
      value:
        "U+0307, U+0323, U+0951-0952, U+0964-0965, U+0D00-0D7F, U+1CDA, U+1CF2, U+200C-200D, U+20B9, U+25CC, U+A830-A832",
    },
  ],
});

/*
 * The public page's display type. Fraunces (./fonts/OFL-fraunces.txt), its
 * "soft" cut, for English headings: a warm serif, set light rather than bold.
 * Noto Serif Malayalam (./fonts/OFL-noto-serif-malayalam.txt) for Malayalam
 * headings, since Fraunces has no Malayalam. Only the public page uses them,
 * and the Malayalam file is fetched only when Malayalam is on screen.
 */
export const displayLatin = localFont({
  src: "./fonts/fraunces-latin-soft-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-display-latin",
  fallback: ["Georgia", "serif"],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

export const displayMalayalam = localFont({
  src: "./fonts/noto-serif-malayalam-malayalam-wght-normal.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-display-malayalam",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value: "U+0307, U+0323, U+0951-0952, U+0964-0965, U+0D00-0D7F, U+1CDA, U+1CF2, U+200C-200D, U+20B9, U+25CC, U+A830-A832",
    },
  ],
});
