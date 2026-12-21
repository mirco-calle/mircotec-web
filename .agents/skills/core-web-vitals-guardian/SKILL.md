---
name: core-web-vitals-guardian
description: "Guardián de rendimiento para sitios Astro con 3D: fija presupuestos medibles de LCP, INP, CLS, TBT, JS, CSS, fuentes e imágenes, protege el LCP con el poster WebP, y bloquea cualquier cambio que los rompa. Actívala al optimizar velocidad, ante PageSpeed o Lighthouse bajos, al añadir scripts, fuentes, imágenes, librerías o terceros, y antes de dar por cerrada cualquier página con canvas. NO la uses para diseñar la carga diferida del canvas (deferred-canvas-hydration), el pipeline de assets 3D (blender-to-glb-pipeline) ni la auditoría final de QA completa (production-qa-lighthouse-audit)."
---

## Propósito y alcance

Convierte «que cargue rápido» en límites numéricos verificables en cada commit. Detecta qué elemento es el LCP, qué desplaza el layout y qué bloquea el hilo principal.

- **Entradas:** build de producción (`dist/`), páginas nuevas o modificadas, dependencias nuevas.
- **Salidas:** `scripts/check-bundle.mjs`, `src/lib/rum.ts` (opcional), correcciones aplicadas y tabla de métricas antes/después.

## Reglas de ingeniería innegociables

Presupuestos (lab = Lighthouse móvil, mediana de 5 corridas):

| Métrica | Límite lab | Límite campo p75 |
|---|---|---|
| LCP | ≤ 2.0 s | ≤ 2.5 s |
| INP | n/a | ≤ 200 ms |
| CLS | ≤ 0.05 | ≤ 0.1 |
| TBT | ≤ 150 ms | n/a |
| JS inicial (gzip, antes de hidratar 3D) | ≤ 20 KB | |
| Chunks 3D lazy (three + engine + loaders, gzip) | ≤ 180 KB | |
| Chunk físicas Rapier (gzip, solo tras interacción) | ≤ 900 KB | |
| CSS total (gzip) | ≤ 20 KB | |
| Transferencia inicial sin 3D | ≤ 350 KB | |
| Poster hero móvil (WebP 768 w) | ≤ 80 KB | |
| GLB por escena | ≤ 1.5 MB | |
| Fuentes | ≤ 2 `.woff2`, ≤ 60 KB total | |

- El elemento LCP es siempre texto (H1) o el `<img>` poster del hero en el HTML inicial. Nunca un `<canvas>`, nunca un `background-image` CSS, nunca algo inyectado por JS.
- El canvas no puede alterar el LCP: se crea después del evento `load` (ver deferred-canvas-hydration).
- Todo contenedor con medios reserva espacio con `aspect-ratio` o `width`/`height`. CLS por canvas = 0.
- Ningún script de terceros en el camino crítico. Analítica y chat se cargan tras `load` + idle o primera interacción.
- Handlers de eventos ≤ 50 ms. Tareas largas > 50 ms se parten con `scheduler.yield()` (fallback `setTimeout`).
- Listeners de `scroll`, `touchstart`, `wheel` y `pointermove` siempre `{ passive: true }`.
- Toda dependencia nueva > 5 KB gzip requiere medir su impacto con `rollup-plugin-visualizer` antes de aceptarla.

## Flujo de trabajo paso a paso

1. Línea base: `npm run build && npx lhci autorun` (config en production-qa-lighthouse-audit). Registrar LCP, CLS, TBT, peso por tipo.
2. Identificar el elemento LCP: DevTools → Performance → «LCP element», o `web-vitals/attribution` (`onLCP` → `attribution.element`). Confirmar que es H1 o poster.
3. Corregir en este orden, re-midiendo tras cada paso:
   1. **Descubrimiento del LCP:** poster como `<img>` en el HTML con `fetchpriority="high"`, `loading="eager"`, `decoding="async"`, `srcset` con 480/768/1280 y `sizes`.
   2. **Render-blocking:** CSS ≤ 20 KB gzip, sin `@import`; ningún `<script>` síncrono en `<head>`.
   3. **Fuentes:** Fonts API de Astro con `preload` solo del peso usado above-the-fold, `font-display: swap` y fallback con métricas ajustadas (lo genera Astro).
   4. **JS:** mover todo lo 3D/GSAP/Lenis a `import()` dinámico; verificar con `check-bundle.mjs`.
   5. **CLS:** `aspect-ratio` en el contenedor del hero, dimensiones en todas las imágenes, sin inyección de contenido sobre el fold.
   6. **INP:** reducir trabajo por evento, delegar listeners, `content-visibility: auto` + `contain-intrinsic-size` en secciones bajo el fold.
4. Ejecutar `node scripts/check-bundle.mjs`; cualquier exceso falla el build.
5. Re-ejecutar Lighthouse (5 corridas) y adjuntar tabla antes/después en la respuesta.
6. Opcional: activar RUM (`src/lib/rum.ts`) con `PUBLIC_RUM_ENDPOINT`.

## Convenciones de código y arquitectura

```
scripts/check-bundle.mjs     # presupuestos de bundle, falla con exit 1
src/lib/rum.ts               # web-vitals/attribution, carga diferida
src/lib/yield.ts             # yieldToMain()
```

`src/lib/yield.ts`:
```ts
type SchedulerLike = { yield?: () => Promise<void> };

export function yieldToMain(): Promise<void> {
  const s = (globalThis as { scheduler?: SchedulerLike }).scheduler;
  return s?.yield ? s.yield() : new Promise((resolve) => setTimeout(resolve, 0));
}
```

`src/lib/rum.ts` (cargar con `import()` tras `load` + idle; `npm i web-vitals`):
```ts
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals/attribution';

const endpoint = import.meta.env.PUBLIC_RUM_ENDPOINT as string | undefined;

function send(m: Metric): void {
  if (!endpoint) return;
  const body = JSON.stringify({ name: m.name, value: m.value, rating: m.rating, id: m.id, path: location.pathname });
  navigator.sendBeacon(endpoint, body);
}

export function startRum(): void {
  onLCP(send);
  onINP(send);
  onCLS(send);
}
```

`scripts/check-bundle.mjs`:
```js
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const KB = 1024;
const BUDGET = { initialJs: 20 * KB, lazy3d: 180 * KB, physics: 900 * KB, css: 20 * KB };
const WASM_B64 = 'AGFzbQEAAAA'; // magic "\0asm" en base64: identifica el chunk de Rapier (-compat)
const gz = (buf) => gzipSync(buf, { level: 9 }).length;

const html = readFileSync('dist/index.html', 'utf8');
const entries = new Set([...html.matchAll(/\/_astro\/([^"'\s>]+\.js)/g)].map((m) => m[1]));

// Cierre transitivo de imports ESTÁTICOS (los import() dinámicos no cuentan como iniciales).
const initial = new Set();
const queue = [...entries];
while (queue.length) {
  const f = queue.pop();
  if (initial.has(f)) continue;
  initial.add(f);
  const src = readFileSync(`dist/_astro/${f}`, 'utf8');
  for (const m of src.matchAll(/(?:from|import)\s*["']\.\/([^"']+\.js)["']/g)) queue.push(m[1]);
}

const all = readdirSync('dist/_astro').filter((f) => f.endsWith('.js'));
const lazy = all.filter((f) => !initial.has(f));
const physics = lazy.filter((f) => readFileSync(`dist/_astro/${f}`, 'latin1').includes(WASM_B64));
const three = lazy.filter((f) => !physics.includes(f));
const css = readdirSync('dist/_astro').filter((f) => f.endsWith('.css'));

const size = (files, dir = 'dist/_astro') => files.reduce((n, f) => n + gz(readFileSync(`${dir}/${f}`)), 0);
const inlineJs = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
  .filter((m) => !/application\/ld\+json/.test(m[0]))
  .reduce((n, m) => n + gz(Buffer.from(m[1])), 0);

const rows = [
  ['JS inicial', size([...initial]) + inlineJs, BUDGET.initialJs],
  ['JS lazy 3D', size(three), BUDGET.lazy3d],
  ['JS físicas', size(physics), BUDGET.physics],
  ['CSS', size(css), BUDGET.css],
];
let failed = false;
for (const [name, bytes, limit] of rows) {
  const ok = bytes <= limit;
  failed ||= !ok;
  console.log(`${ok ? '✓' : '✗'} ${name.padEnd(12)} ${(bytes / KB).toFixed(1)} KB / ${(limit / KB).toFixed(0)} KB`);
}
const leaked = three.filter((f) => initial.has(f));
if (leaked.length) { failed = true; console.error('✗ chunks 3D en la carga inicial:', leaked.join(', ')); }
process.exit(failed ? 1 : 0);
```

CSS para proteger CLS y render del hero:
```css
.hero3d { position: relative; aspect-ratio: 16 / 9; contain: layout paint; background: var(--hero-bg, #0b0b0c); }
.section-deferred { content-visibility: auto; contain-intrinsic-size: auto 600px; }
```

## Antipatrones prohibidos

- `<canvas>` o `background-image` como elemento LCP; poster cargado desde JS.
- `loading="lazy"` en el poster; `fetchpriority="high"` en más de una imagen.
- `import * as THREE from 'three'`, `import gsap` o Lenis en el bundle inicial.
- Fuentes remotas, más de 2 pesos, `font-display: block`, icon fonts.
- Imágenes sin `width`/`height`; contenedores del hero sin `aspect-ratio`.
- GTM, Hotjar, chat widgets u otros terceros síncronos o en `<head>`.
- Animar `top`, `left`, `width`, `height` o `margin`; usar `will-change` permanente.
- Listeners de scroll/touch no pasivos; `document.write`; `@import` en CSS.
- Medir con una sola corrida de Lighthouse o con DevTools abierto en modo desktop.
- Subir un presupuesto para que «pase» sin justificación numérica escrita.

## Checklist de validación (Definition of Done)

- [ ] Lighthouse móvil (mediana de 5): LCP ≤ 2.0 s, CLS ≤ 0.05, TBT ≤ 150 ms, Performance ≥ 95.
- [ ] El elemento LCP reportado es el `<img>` poster o el H1 (verificado con `web-vitals/attribution` o DevTools).
- [ ] `node scripts/check-bundle.mjs` con exit 0.
- [ ] Ningún chunk con `WebGLRenderer` aparece referenciado en `dist/index.html`.
- [ ] Transferencia inicial sin 3D ≤ 350 KB (pestaña Network, caché desactivada, throttling «Slow 4G»).
- [ ] CLS = 0 al montar el canvas y al mostrar la barra de CTA móvil.
- [ ] INP en laboratorio ≤ 200 ms en 3 interacciones (menú, CTA, FAQ) con CPU 4× más lenta.
- [ ] `dist/_astro/` con ≤ 2 `.woff2` y ≤ 60 KB de fuentes.
- [ ] Tabla antes/después incluida en el resumen entregado.
