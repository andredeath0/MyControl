import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
];

const hasLocalChrome = CHROME_CANDIDATES.some((p) => fs.existsSync(p));
const outDir = path.resolve(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

function buildIconSvg({ size, radius, iconScale }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2563eb"/>
      <stop offset="55%" stop-color="#3b82f6"/>
      <stop offset="100%" stop-color="#4f46e5"/>
    </linearGradient>
    <linearGradient id="cardGloss" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="url(#bg)"/>
  <rect x="0" y="0" width="${size}" height="${Math.round(size * 0.52)}" rx="${radius}" ry="${radius}" fill="url(#cardGloss)"/>
  <g transform="translate(${size / 2}, ${size / 2}) scale(${iconScale}) translate(-12, -12)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/>
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>
  </g>
</svg>`;
}

const SPECS = [
  { fileName: "icon-192.png", size: 192, radius: 42, iconScale: 4.5, transparent: true },
  { fileName: "icon-512.png", size: 512, radius: 112, iconScale: 12, transparent: true },
  { fileName: "icon-maskable-512.png", size: 512, radius: 0, iconScale: 9.2, transparent: false },
  { fileName: "apple-touch-icon.png", size: 180, radius: 0, iconScale: 4.2, transparent: false },
];

const browser = await chromium.launch({
  ...(hasLocalChrome ? { channel: "chrome" } : {}),
  headless: true,
});

try {
  for (const spec of SPECS) {
    const page = await browser.newPage({
      viewport: { width: spec.size, height: spec.size },
      deviceScaleFactor: 1,
    });
    const svgMarkup = buildIconSvg(spec);
    await page.setContent(`<!doctype html>
<html>
  <body style="margin:0;padding:0;background:transparent;overflow:hidden;width:${spec.size}px;height:${spec.size}px;">
    ${svgMarkup}
  </body>
</html>`);

    const targetPath = path.join(outDir, spec.fileName);
    await page.screenshot({
      path: targetPath,
      omitBackground: spec.transparent,
    });
    await page.close();
    const stat = fs.statSync(targetPath);
    console.log(`Generated ${spec.fileName} (${stat.size} bytes)`);
  }
} finally {
  await browser.close();
}
