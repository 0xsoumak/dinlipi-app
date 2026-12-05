// Renders the PNG app icons from the SVG sources in packages/config/icons.
// Run after changing the mark: pnpm --filter @dinlipi/web icons
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const src = (f) =>
  readFileSync(fileURLToPath(new URL(`../../../packages/config/icons/${f}`, import.meta.url)));
const out = (f) => fileURLToPath(new URL(`../public/${f}`, import.meta.url));

const icon = src("app-icon.svg");
// Full bleed: the page colour with the mark in the safe zone (maskable, iOS).
const bleed = Buffer.from(
  src("app-icon-foreground.svg")
    .toString("utf8")
    .replace(/<svg([^>]*)>/, '<svg$1><rect width="512" height="512" fill="#f7f4ee"/>'),
);

const jobs = [
  [icon, 192, "icon-192.png"],
  [icon, 512, "icon-512.png"],
  [bleed, 512, "icon-maskable-512.png"],
  [bleed, 180, "apple-touch-icon.png"],
];
for (const [svg, size, file] of jobs) {
  await sharp(svg, { density: 300 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(out(file));
  console.log(`✓ ${file}`);
}
