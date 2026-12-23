/**
 * Draws the app icons and the iPhone launch images from `src/app/icon.svg`. The results are
 * committed, so this runs only after a change of the logo, the name or the list of screens:
 *   npm run icons
 */
import { readFileSync, writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";
import sharp from "sharp";

import { siteConfig } from "../src/config/site.ts";
import { splashFile, splashScreens } from "../src/config/splash.ts";

const logo = readFileSync("src/app/icon.svg", "utf8");
const drawing = logo.match(/<g .*<\/g>/)![0];
/** The logo on a full square: phones cut the corners themselves. `size` is its share of the square. */
const square = (size: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64">
      <rect width="64" height="64" fill="#0e1c3d"/>
      <g transform="translate(32 32) scale(${size}) translate(-32 -32)">${drawing}</g>
    </svg>`,
  );

const png = (svg: Buffer, size: number, file: string) =>
  sharp(svg, { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

await png(Buffer.from(logo), 192, "public/icons/icon-192.png");
await png(Buffer.from(logo), 512, "public/icons/icon-512.png");
// Android may cut away everything outside the middle 80%.
await png(square(0.85), 512, "public/icons/maskable-512.png");
await png(square(1), 180, "src/app/apple-icon.png");

const font = readFileSync(
  "node_modules/@fontsource-variable/heebo/files/heebo-hebrew-wght-normal.woff2",
).toString("base64");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
for (const screen of splashScreens) {
  const page = await browser.newPage({
    viewport: { width: screen.width, height: screen.height },
    deviceScaleFactor: screen.scale,
  });
  await page.setContent(`<html lang="he" dir="rtl"><style>
    @font-face { font-family: Heebo; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) }
    body { margin: 0; height: 100vh; display: grid; place-content: center; justify-items: center;
      gap: 20px; background: ${siteConfig.background}; color: #0e1c3d; font: 700 26px Heebo }
    svg { width: 96px; height: 96px }
  </style>${logo}${siteConfig.name}</html>`);
  await page.evaluate(() => document.fonts.ready);
  const image = await sharp(await page.screenshot())
    .png({ palette: true, compressionLevel: 9 })
    .toBuffer();
  writeFileSync(`public${splashFile(screen)}`, image);
  await page.close();
}
await browser.close();
