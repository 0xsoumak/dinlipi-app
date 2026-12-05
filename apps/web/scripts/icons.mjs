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

// The Android app's icons (apps/mobile/assets, read by app.config.ts).
const mobile = (f) => fileURLToPath(new URL(`../../mobile/assets/${f}`, import.meta.url));
const fg = src("app-icon-foreground.svg");
// Monochrome (themed icons): one colour, the line cut out of the circle.
const mono = Buffer.from(
  fg
    .toString("utf8")
    .replace(
      /<circle([^>]*)fill="[^"]*"\/>/,
      '<mask id="m"><rect width="512" height="512" fill="#fff"/><path d="M172 288c30-5 46-36 68-55 20-18 39-11 36 9-5 25-36 41-22 57 13 14 43-5 64-27" fill="none" stroke="#000" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/></mask><circle$1fill="#fff" mask="url(#m)"/>',
    )
    .replace(/<path d="M172[^>]*\/>\s*<\/svg>/, "</svg>"),
);
const mobileJobs = [
  [bleed, 1024, "icon.png"],
  [fg, 1024, "adaptive-icon.png"],
  [mono, 1024, "monochrome-icon.png"],
  [fg, 512, "splash-icon.png"],
];
for (const [svg, size, file] of mobileJobs) {
  await sharp(svg, { density: 300 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(mobile(file));
  console.log(`✓ mobile/${file}`);
}
