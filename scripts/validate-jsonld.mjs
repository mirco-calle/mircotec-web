import { readdirSync, readFileSync } from 'node:fs';

const BUSINESS_REQUIRED = ['name', 'address', 'telephone', 'url', 'image'];
let failures = 0;
const fail = (msg) => {
  failures++;
  console.error(`✗ ${msg}`);
};

const pages = readdirSync('dist', { recursive: true })
  .map(String)
  .filter((p) => p.endsWith('.html') && !p.replace(/\\/g, '/').startsWith('404'));

for (const f of pages) {
  const html = readFileSync(`dist/${f}`, 'utf8');
  const blocks = [
    ...html.matchAll(/<script\s+type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi),
  ];
  if (blocks.length !== 1) {
    fail(`${f}: ${blocks.length} bloques JSON-LD (esperado 1)`);
    continue;
  }

  let data;
  try {
    data = JSON.parse(blocks[0][1]);
  } catch (e) {
    fail(`${f}: JSON inválido (${e.message})`);
    continue;
  }

  if (data['@context'] !== 'https://schema.org') fail(`${f}: @context incorrecto`);
  const graph = data['@graph'] ?? [];
  const ids = graph.map((n) => n['@id']).filter(Boolean);
  for (const id of ids) {
    if (ids.indexOf(id) !== ids.lastIndexOf(id)) fail(`${f}: @id duplicado ${id}`);
  }

  const biz = graph.find((n) => String(n['@id'] ?? '').endsWith('/#business'));
  if (f === 'index.html') {
    if (!biz) {
      fail(`${f}: falta nodo /#business`);
    } else {
      for (const k of BUSINESS_REQUIRED) {
        if (!biz[k]) fail(`${f}: business sin ${k}`);
      }
    }
  }

  if (/REEMPLAZAR|example\.com|lorem/i.test(blocks[0][1])) {
    fail(`${f}: valores placeholder en JSON-LD`);
  }
}

if (failures) process.exit(1);
console.log(`✓ JSON-LD válido en ${pages.length} páginas`);
