/**
 * Draws the app icons, the iPhone launch images and the picture of a shared link from `src/app/icon.svg`. The results are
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
      gap: 20px; background: ${siteConfig.background}; color: #f5f5f7; font: 700 26px Heebo }
    svg { width: 96px; height: 96px }
  </style>${logo}${siteConfig.name}</html>`);
  await page.evaluate(() => document.fonts.ready);
  const image = await sharp(await page.screenshot())
    .png({ palette: true, compressionLevel: 9 })
    .toBuffer();
  writeFileSync(`public${splashFile(screen)}`, image);
  await page.close();
}

// The picture that WhatsApp and others show for a link. They drop large files, so it is a JPEG.
const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await card.setContent(`<html lang="he" dir="rtl"><style>
  @font-face { font-family: Heebo; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) }
  body { margin: 0; height: 100vh; display: grid; place-content: center; justify-items: center;
    gap: 26px; color: #f5f5f7; font: 800 104px/1.1 Heebo; background:
    radial-gradient(circle at 85% 0, #2b1f6b, transparent 55%),
    radial-gradient(circle at 10% 100%, #0b4a5a, transparent 55%), ${siteConfig.background} }
  svg { width: 190px; height: 190px }
  p { margin: 0; font-size: 46px; font-weight: 400; color: #c3c3d2 }
</style>${logo}${siteConfig.name}<p>${siteConfig.tagline}</p></html>`);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: "public/icons/share.jpg", type: "jpeg", quality: 88 });
await browser.close();
