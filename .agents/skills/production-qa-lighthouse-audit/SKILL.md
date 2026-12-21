---
name: production-qa-lighthouse-audit
description: "Auditoría de QA previa a producción para sitios Astro con 3D: Lighthouse CI con aserciones numéricas (móvil y escritorio, mediana de 5 corridas), pruebas Playwright de hidratación diferida, fugas de memoria WebGL, prefers-reduced-motion, ausencia de WebGL, CPU/red lentas, accesibilidad con axe, enlaces rotos, JSON-LD y presupuestos de bundle, más verificación post-despliegue y reporte final. Actívala antes de entregar o publicar cualquier sitio, al cerrar una tarea de rendimiento/SEO/3D, al configurar CI o cuando el usuario pida auditar, validar o probar el sitio. NO la uses para corregir problemas de rendimiento (core-web-vitals-guardian) ni para generar JSON-LD o metadatos (skills de SEO): esta skill solo mide, falla y reporta."
---

## Propósito y alcance

Convierte «creo que está bien» en una puerta de calidad automática: si una métrica no se cumple, el comando termina con error y el sitio no se entrega.

- **Entradas:** build de producción (`dist/`), build de QA (`dist-qa/`, con `PUBLIC_QA=1`), URL desplegada.
- **Salidas:** `lighthouserc.cjs`, `lighthouserc.desktop.cjs`, `playwright.config.ts`, `tests/e2e/*.spec.ts`, scripts `npm run qa*`, `.github/workflows/qa.yml`, `QA-REPORT.md`.

## Reglas de ingeniería innegociables

- Dos builds: producción (`dist/`, sin hooks ni overrides) para Lighthouse y linters; QA (`dist-qa/`, con `PUBLIC_QA=1`) para Playwright, que habilita `?tier=` y `window.__QA__`.
- Lighthouse siempre con 5 corridas y `aggregationMethod: 'median-run'`. Una corrida suelta no es evidencia.
- Umbrales (móvil, simulado): Performance ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95, SEO = 100, LCP ≤ 2000 ms, CLS ≤ 0.05, TBT ≤ 150 ms, JS transferido ≤ 260 KB, transferencia total ≤ 2 MB (incluye GLB).
- Lighthouse se ejecuta con el 3D activo (sin override de tier). Si el 3D empeora los umbrales, se ajusta el disparador (`data-hydrate="interaction"`), no los umbrales.
- Playwright cubre obligatoriamente: poster como LCP, 3D después de `load`, destrucción sin fugas, `prefers-reduced-motion`, ausencia de WebGL, CPU 4× + red lenta, axe WCAG 2.2 AA, CTA visible en el primer viewport, cero errores de consola.
- Cero errores de consola, `pageerror` o requests fallidas (≠ 2xx/3xx) en cualquier prueba.
- Todo fallo bloquea la entrega. Prohibido saltar pruebas, subir umbrales o marcar `test.skip` para «pasar».
- La verificación final incluye dispositivos reales (Android gama media, iPhone) y datos de PageSpeed Insights tras el despliegue.
- El resultado se entrega en `QA-REPORT.md` con valores medidos, no estimados.

## Flujo de trabajo paso a paso

1. Instalar herramientas:
   ```bash
   npm i -D @lhci/cli @playwright/test @axe-core/playwright linkinator cross-env
   npx playwright install --with-deps chromium
   ```
2. En `astro.config.mjs` añadir `outDir: process.env.PUBLIC_QA === '1' ? './dist-qa' : './dist'`.
3. Exponer en la sesión 3D (solo QA): `if (import.meta.env.PUBLIC_QA === '1') (window as unknown as { __QA__?: unknown }).__QA__ = { info: engine.renderer.info };`.
4. Crear los archivos de la sección 5 y los scripts de `package.json`.
5. Ejecutar `npm run qa`. Corregir cada fallo en la skill correspondiente (rendimiento → core-web-vitals-guardian; SEO → astro-seo-architecture/technical-seo-schema-jsonld; 3D → skills 3D) y repetir hasta exit 0.
6. Enlaces: `npx linkinator dist --recurse` (0 rotos).
7. Pruebas manuales: iPhone y Android de gama media (scroll, rotación, 60 s de uso, temperatura), VoiceOver/TalkBack en hero y formulario.
8. Tras desplegar: Rich Results Test y Schema Markup Validator sobre la URL real; PageSpeed Insights (`strategy=mobile`):
   ```bash
   curl -s "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://DOMINIO/&strategy=mobile&category=performance&category=accessibility&category=seo&category=best-practices"
   ```
9. Redactar `QA-REPORT.md` (plantilla en sección 5) y entregarlo con el resultado.

## Convenciones de código y arquitectura

```
lighthouserc.cjs
lighthouserc.desktop.cjs
playwright.config.ts
tests/e2e/{hydration,memory,reduced-motion,no-webgl,lowend,a11y,cta}.spec.ts
.github/workflows/qa.yml
QA-REPORT.md
```

`package.json`:
```json
{
  "scripts": {
    "build": "astro build",
    "build:qa": "cross-env PUBLIC_QA=1 astro build",
    "qa:static": "astro check && npm run build && node scripts/seo-lint.mjs && node scripts/validate-jsonld.mjs && node scripts/check-bundle.mjs && npx linkinator dist --recurse",
    "qa:lh": "lhci autorun --config=lighthouserc.cjs && lhci autorun --config=lighthouserc.desktop.cjs",
    "qa:e2e": "npm run build:qa && playwright test",
    "qa": "npm run qa:static && npm run qa:lh && npm run qa:e2e"
  }
}
```

`lighthouserc.cjs`:
```js
module.exports = {
  ci: {
    collect: { staticDistDir: './dist', numberOfRuns: 5 },
    assert: {
      aggregationMethod: 'median-run',
      assertions: {
        'categories:performance': ['error', { minScore: 0.95 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.95 }],
        'categories:seo': ['error', { minScore: 1 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 2000 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.05 }],
        'total-blocking-time': ['error', { maxNumericValue: 150 }],
        'resource-summary:script:size': ['error', { maxNumericValue: 260000 }],
        'resource-summary:total:size': ['error', { maxNumericValue: 2000000 }],
        'unsized-images': 'error',
        'font-display': 'error',
        'uses-text-compression': 'error',
        'is-crawlable': 'error',
        'canonical': 'error',
        'meta-description': 'error',
        'document-title': 'error',
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
```

`lighthouserc.desktop.cjs`:
```js
const base = require('./lighthouserc.cjs');
module.exports = {
  ci: {
    ...base.ci,
    collect: { ...base.ci.collect, settings: { preset: 'desktop' } },
    upload: { target: 'filesystem', outputDir: '.lighthouseci-desktop' },
  },
};
```

`playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4321' },
  webServer: {
    command: 'npx cross-env PUBLIC_QA=1 astro preview --port 4321',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 5'] }, testIgnore: /no-webgl/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /no-webgl/ },
    { name: 'no-webgl', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--disable-3d-apis'] } }, testMatch: /no-webgl/ },
  ],
});
```

`tests/e2e/hydration.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

type W = { __lcp?: string; __stateAtLoad?: string };

test('el poster es el LCP y el 3D no hidrata antes de load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    const w = window as unknown as W;
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1) as (PerformanceEntry & { element?: Element }) | undefined;
      w.__lcp = last?.element?.tagName;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    window.addEventListener('load', () => {
      w.__stateAtLoad = document.querySelector('scene-canvas')?.getAttribute('data-state') ?? 'none';
    });
  });
  await page.goto('/?tier=mid');
  await expect(page.locator('scene-canvas')).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  const { lcp, atLoad } = await page.evaluate(() => {
    const w = window as unknown as W;
    return { lcp: w.__lcp, atLoad: w.__stateAtLoad };
  });
  expect(lcp).not.toBe('CANVAS');
  expect(['IMG', 'H1', 'P']).toContain(lcp);
  expect(atLoad).toBe('idle');
  expect(errors).toEqual([]);
});
```

`tests/e2e/memory.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

type QA = { __QA__?: { info: { memory: { geometries: number; textures: number } } } };

test('destruir la escena libera la memoria WebGL', async ({ page }) => {
  await page.goto('/?tier=mid');
  await expect(page.locator('scene-canvas')).toHaveAttribute('data-state', 'ready', { timeout: 20_000 });
  const mem = () => page.evaluate(() => {
    const q = (window as unknown as QA).__QA__;
    return q ? { g: q.info.memory.geometries, t: q.info.memory.textures } : null;
  });
  expect((await mem())?.g).toBeGreaterThan(0);
  await page.evaluate(() => document.querySelector('scene-canvas')?.remove());
  await expect.poll(mem).toEqual({ g: 0, t: 0 });
});
```

`tests/e2e/reduced-motion.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('prefers-reduced-motion: solo poster y 0 descargas 3D', async ({ page }) => {
  const glb: string[] = [];
  page.on('request', (r) => { if (/\.glb($|\?)/.test(r.url())) glb.push(r.url()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('scene-canvas')).toHaveAttribute('data-state', 'poster');
  await expect(page.locator('scene-canvas canvas')).toHaveCount(0);
  await page.waitForTimeout(3500);
  expect(glb).toEqual([]);
});
```

`tests/e2e/no-webgl.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('sin WebGL: poster, sin errores', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await expect(page.locator('scene-canvas')).toHaveAttribute('data-state', 'poster');
  expect(errors).toEqual([]);
});
```

`tests/e2e/lowend.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('CPU 4× + red lenta: hidratación acotada', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP solo en Chromium');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __tbt: number };
    w.__tbt = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__tbt += Math.max(0, e.duration - 50); })
      .observe({ type: 'longtask', buffered: true });
  });
  await page.goto('/?tier=mid');
  await expect(page.locator('scene-canvas')).toHaveAttribute('data-state', 'ready', { timeout: 40_000 });
  const { tbt, ttf } = await page.evaluate(() => ({
    tbt: (window as unknown as { __tbt: number }).__tbt,
    ttf: performance.getEntriesByName('3d:ttf')[0]?.duration ?? Infinity,
  }));
  expect(tbt).toBeLessThan(300);
  expect(ttf).toBeLessThan(8000);
});
```

`tests/e2e/a11y.spec.ts`:
```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of ['/', '/contacto/']) {
  test(`axe WCAG 2.2 AA en ${path}`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations).toEqual([]);
  });
}
```

`tests/e2e/cta.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('el CTA principal es visible sin scroll', async ({ page }) => {
  await page.goto('/');
  const box = await page.locator('[data-track="cta_whatsapp_click"]').first().boundingBox();
  const vp = page.viewportSize();
  expect(box && vp && box.y + box.height <= vp.height).toBe(true);
  expect(box && box.height >= 44).toBe(true);
});
```

`.github/workflows/qa.yml`:
```yaml
name: qa
on: [pull_request]
jobs:
  qa:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run qa
      - uses: actions/upload-artifact@v4
        if: always()
        with: { name: lighthouse, path: '.lighthouseci*' }
```

`QA-REPORT.md` (plantilla):
```md
# QA <dominio> — <fecha>
| Métrica | Móvil (mediana de 5) | Escritorio | Límite |
|---|---|---|---|
| Performance / A11y / BP / SEO | | | ≥95 / ≥95 / ≥95 / 100 |
| LCP / CLS / TBT | | | ≤2.0 s / ≤0.05 / ≤150 ms |
| JS / Total transferido | | | ≤260 KB / ≤2 MB |
Playwright: <n> pruebas OK · axe: 0 violaciones · linkinator: 0 rotos · JSON-LD: OK
Dispositivos reales: <modelo, navegador, FPS, temperatura, observaciones>
PageSpeed Insights (campo/CrUX si existe): <valores>
Pendientes: <ninguno | lista>
```

## Antipatrones prohibidos

- Auditar con DevTools abierto, una sola corrida, caché caliente o `localhost` con compresión desactivada.
- Ejecutar Lighthouse sobre `dist-qa/` o con `?tier=` forzado (no refleja producción).
- Subir umbrales, añadir `test.skip`, `retries` altos o `continue-on-error` para ocultar fallos.
- Validar solo la home; olvidar páginas de servicio, contacto y 404.
- Dar por bueno «Performance 100» con el 3D desactivado.
- Probar únicamente en escritorio; declarar «móvil OK» sin dispositivo real.
- Pruebas con `waitForTimeout` como única sincronización (usar `toHaveAttribute`/`expect.poll`).
- Dejar `__QA__`, `?tier=` o `PUBLIC_QA` en el build desplegado.
- Reportar métricas estimadas o de memoria en lugar de las medidas.
- Ignorar warnings de consola de WebGL (`CONTEXT_LOST`, `GL_INVALID`, texturas no potencia de 2).

## Checklist de validación (Definition of Done)

- [ ] `npm run qa` termina con exit 0 en local y en CI.
- [ ] Lighthouse móvil (mediana de 5) en todas las páginas: Performance ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95, SEO = 100, LCP ≤ 2000 ms, CLS ≤ 0.05, TBT ≤ 150 ms.
- [ ] Lighthouse escritorio con los mismos umbrales.
- [ ] Playwright (mobile, desktop, no-webgl) 100 % verde; 0 errores de consola.
- [ ] axe: 0 violaciones WCAG 2.2 AA en `/` y `/contacto/`.
- [ ] `linkinator`: 0 enlaces rotos; `seo-lint`, `validate-jsonld` y `check-bundle` con exit 0.
- [ ] Rich Results Test y Schema Markup Validator sin errores sobre la URL desplegada.
- [ ] PageSpeed Insights sobre la URL real con Performance ≥ 90 móvil y sin regresión frente a Lighthouse local.
- [ ] Prueba manual en Android gama media e iPhone documentada.
- [ ] El build desplegado no contiene `PUBLIC_QA`, `__QA__` ni el override `?tier=`.
- [ ] `QA-REPORT.md` entregado con valores medidos.
