/**
 * Writes the app icons and the logo files in public/brand from
 * src/components/brand/paths.mjs. Run after changing the logo:
 *   node scripts/brand-assets.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { MALAYALAM, SYMBOL, SYMBOL_SMALL, SYMBOL_TINY, WORDMARK } from "../src/components/brand/paths.mjs";

const INK = "#2f4a37";
const LEAF = "#a9be9c";
/** The tile behind the symbol: pale sage (D-56). */
const TILE = "#e6eadd";
const COLOUR = { ink: INK, leaf: LEAF };
const ON_DARK = { ink: "#f4efe6", leaf: "#a9be9c" };
const MONO = { ink: "#26261f", leaf: "#26261f" };

const at = (x, y, scale, inner) => `<g transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`;
const stroke = (lines, width, ink) =>
  `<g fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">` +
  `${lines.map((d) => `<path d="${d}"/>`).join("")}</g>`;
const symbol = ({ ink, leaf }, shape = SYMBOL) =>
  `${shape.leaves.map((d) => `<path d="${d}" fill="${leaf}"/>`).join("")}` +
  `${shape.solid ? `<path d="${shape.solid}" fill="${ink}"/>` : ""}${stroke(shape.lines, shape.strokeWidth, ink)}`;
const wordmark = ({ ink }) => stroke(WORDMARK.lines, WORDMARK.strokeWidth, ink);
const malayalam = ({ ink }) =>
  `<path transform="translate(0 ${MALAYALAM.baseline})" d="${MALAYALAM.path}" fill="${ink}" stroke="${ink}" stroke-width="${MALAYALAM.strokeWidth}" stroke-linejoin="round"/>`;
const svg = (width, height, inner, background = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Thanal">${background}${inner}</svg>\n`;

const stacked = (c, background) => {
  const malayalamScale = 0.78;
  const middle = (width) => (500 - width) / 2;
  return svg(
    500,
    500,
    at(middle(240), 24, 2, symbol(c)) +
      at(middle(WORDMARK.width), 292, 1, wordmark(c)) +
      at(middle(MALAYALAM.width * malayalamScale), 412, malayalamScale, malayalam(c)),
    background,
  );
};
const horizontal = (c) => svg(575, 140, at(4, 4, 1.1, symbol(c)) + at(158, 17, 1, wordmark(c)));

/** The symbol in the middle of a tile. `share` is how much of the tile it takes. */
const tile = (share, radius, shape = SYMBOL) => {
  const scale = (512 * share) / 120;
  const start = (512 - 120 * scale) / 2;
  return svg(
    512,
    512,
    at(start, start, scale, symbol(COLOUR, shape)),
    `<rect width="512" height="512" rx="${radius}" fill="${TILE}"/>`,
  );
};

const png = (source, width) => sharp(Buffer.from(source), { density: 300 }).resize({ width }).png().toBuffer();

/** An .ico file is a short list of sizes followed by the PNG files themselves. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    head.writeUInt8(size, entry);
    head.writeUInt8(size, entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(data.length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((image) => image.data)]);
}

const root = new URL("../", import.meta.url);
const write = (path, data) => writeFile(new URL(path, root), data);
await mkdir(new URL("public/brand/", root), { recursive: true });

const logos = {
  "thanal-logo": stacked(COLOUR),
  "thanal-logo-on-dark": stacked(ON_DARK),
  "thanal-logo-mono": stacked(MONO),
  "thanal-horizontal": horizontal(COLOUR),
  "thanal-horizontal-on-dark": horizontal(ON_DARK),
  "thanal-symbol": svg(120, 120, symbol(COLOUR)),
  "thanal-symbol-on-dark": svg(120, 120, symbol(ON_DARK)),
};
for (const [name, source] of Object.entries(logos)) {
  await write(`public/brand/${name}.svg`, source);
  await write(`public/brand/${name}.png`, await png(source, 1024));
}

const rounded = tile(0.7, 112);
await write("public/icon-192.png", await png(rounded, 192));
await write("public/icon-512.png", await png(rounded, 512));
// Launchers cut these to their own shape, so the symbol keeps to the middle.
await write("public/icon-maskable-512.png", await png(tile(0.56, 0), 512));
await write("src/app/apple-icon.png", await png(tile(0.68, 0), 180));
await write(
  "src/app/favicon.ico",
  ico(
    await Promise.all(
      [16, 32, 48].map(async (size) => ({
        size,
        data: await png(tile(0.94, 96, size === 16 ? SYMBOL_TINY : SYMBOL_SMALL), size),
      })),
    ),
  ),
);
