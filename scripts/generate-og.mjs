import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public', 'og');
const OUT_FILE = path.join(OUT_DIR, 'default.jpg');
const PORTRAIT = path.join(ROOT, 'src', 'assets', 'brand', 'mirco-portrait.png');

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  const bgSvg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0a0e27"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
        <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#60a5fa"/>
          <stop offset="100%" stop-color="#34d399"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#bg)"/>
      <rect x="0" y="0" width="1200" height="6" fill="url(#bar)"/>
      <g opacity="0.12" stroke="#60a5fa" stroke-width="1">
        <path d="M0 120H1200M0 240H1200M0 360H1200M0 480H1200"/>
        <path d="M160 0V630M320 0V630M480 0V630M640 0V630"/>
      </g>
      <text x="72" y="185" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#60a5fa" letter-spacing="4">MIRCOTEC · LA PAZ, BOLIVIA</text>
      <text x="72" y="280" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="700" fill="#f8fafc">Cálculo Estructural</text>
      <text x="72" y="352" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="700" fill="url(#bar)">y Modelado BIM</text>
      <text x="72" y="428" font-family="Segoe UI, Arial, sans-serif" font-size="25" fill="#cbd5e1">ETABS · Robot · SAFE · Revit · AutoCAD · LaTeX</text>
      <rect x="72" y="478" width="64" height="4" rx="2" fill="#3b82f6"/>
      <text x="72" y="528" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#e2e8f0">Ing. Mirco — Fundador de MircoTec · CEO de EC Construct</text>
    </svg>
  `);

  const portrait = await sharp(PORTRAIT)
    .resize(440, 460, { fit: 'cover', position: 'top' })
    .toBuffer();

  const roundedMask = Buffer.from(
    '<svg width="440" height="460" xmlns="http://www.w3.org/2000/svg"><rect width="440" height="460" rx="24" ry="24" fill="white"/></svg>',
  );

  const maskedPortrait = await sharp(portrait)
    .composite([{ input: roundedMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  await sharp(bgSvg)
    .composite([{ input: maskedPortrait, left: 696, top: 85 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(OUT_FILE);

  const stat = await fs.stat(OUT_FILE);
  console.log(`[og] OK ${path.relative(ROOT, OUT_FILE)} (${(stat.size / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error('[og] Error:', err);
  process.exit(1);
});
