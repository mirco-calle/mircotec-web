import { readdirSync, readFileSync } from 'node:fs';

const pages = readdirSync('dist', { recursive: true })
  .map(String)
  .filter((f) => f.endsWith('.html'));

let failures = 0;

for (const f of pages) {
  const html = readFileSync(`dist/${f}`, 'utf8');
  const is404 = f.replace(/\\/g, '/').startsWith('404');
  const titleMatch = html.match(/<title>([^<]*)<\/title>/);
  const titleLen = titleMatch ? titleMatch[1].length : 0;
  const descMatch = html.match(/<meta\s+name=["']?description["']?\s+content=["']([^"']*)["']/i);
  const descLen = descMatch ? descMatch[1].length : 0;

  const imgs = [...html.matchAll(/<img\b[^>]*>/g)];
  const imgsOk = imgs.every(
    ([tag]) => /\swidth=/.test(tag) && /\sheight=/.test(tag) && /\salt=/.test(tag),
  );

  const checks = {
    'exactamente un <h1>': (html.match(/<h1[\s>]/g) ?? []).length === 1,
    [`title 15-60 (actual: ${titleLen})`]: titleLen >= 15 && titleLen <= 60,
    [`description 70-160 (actual: ${descLen})`]: descLen >= 70 && descLen <= 160,
    'canonical absoluta': is404 || /<link\s+rel=["']?canonical["']?\s+href=["']https:\/\//.test(html),
    'html lang': /<html[^>]*\slang=/.test(html),
    'sin REEMPLAZAR/localhost': !/REEMPLAZAR|localhost/.test(html),
    'img con width/height/alt': imgsOk,
  };

  for (const [name, ok] of Object.entries(checks)) {
    if (!ok) {
      failures++;
      console.error(`✗ ${f}: ${name}`);
    }
  }
}

if (failures) {
  console.error(`${failures} fallo(s) SEO`);
  process.exit(1);
}

console.log(`✓ ${pages.length} páginas SEO OK`);
