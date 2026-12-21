---
name: astro-seo-architecture
description: "Arquitectura SEO de sitios estáticos Astro para negocios reales: estructura de rutas, layout base, componente Seo, title/description, canonical, Open Graph, sitemap, robots, hreflang, imágenes y fuentes. Actívala SIEMPRE que se cree un proyecto Astro, se añadan páginas o secciones, se toque el head, las URLs, el sitemap, el i18n o astro.config. NO la uses para JSON-LD (technical-seo-schema-jsonld), medir rendimiento (core-web-vitals-guardian), lógica Three.js/Blender ni copy y UI de conversión (minimal-business-ui-cro)."
---

## Propósito y alcance

Deja la base técnica del sitio lista para rastreo e indexación: rutas limpias, metadatos correctos por página, assets optimizados y 0 KB de JS por defecto.

- **Entradas:** datos del negocio (nombre, dominio, teléfono, dirección, horarios, servicios, ciudades, idioma) y mapa de páginas.
- **Salidas:** `astro.config.mjs`, `tsconfig.json`, `src/config/site.ts`, `src/layouts/Base.astro`, `src/components/seo/Seo.astro`, páginas y colecciones, `src/pages/robots.txt.ts`, `public/_headers`, `scripts/seo-lint.mjs`.

## Reglas de ingeniería innegociables

- Astro ≥ 6 (Node ≥ 22), `output: 'static'`. Prohibido añadir `@astrojs/react|vue|svelte|solid` y adaptadores SSR.
- `tsconfig.json` extiende `astro/tsconfigs/strictest`. `npx astro check` = 0 errores, 0 warnings.
- `site` real obligatorio, `trailingSlash: 'always'` y `build.format: 'directory'`. Una sola forma de URL por página.
- Todo dato del negocio (NAP, horarios, redes) vive en `src/config/site.ts`. Cero duplicados en componentes.
- Por página: `<title>` 15–60 caracteres, meta description 70–160, exactamente un `<h1>`, canonical absoluta, `<html lang>`, Open Graph + Twitter, og:image 1200×630 ≤ 200 KB.
- JS por defecto = 0. `<script>` solo en componentes que lo necesitan. Prohibidos `client:*` y `<ClientRouter />` (el ciclo de vida WebGL no sobrevive a la navegación SPA).
- Imágenes con `astro:assets` (`<Image>`/`<Picture>`), `width`/`height` explícitos y `alt` útil (`alt=""` solo si es decorativa). Solo la imagen LCP lleva `loading="eager"` + `fetchpriority="high"`.
- Fuentes con la Fonts API de Astro 6 (`fonts` en config + `<Font />`): 1 familia, máx. 2 pesos, self-hosted.
- Staging y previews con `noindex` y `Disallow: /`; producción sin ninguno de los dos.
- Contenido repetible (servicios, FAQs, casos) en Content Collections con loader `glob()` y `z` importado de `astro/zod`.

## Flujo de trabajo paso a paso

1. Scaffold (si no existe proyecto):
   ```bash
   npm create astro@latest . -- --template minimal --typescript strictest --install --no-git
   npx astro add sitemap --yes
   npm i -D @astrojs/check typescript
   ```
2. Crear `src/config/site.ts` con datos reales del cliente (interfaz en la sección 5). Ningún placeholder llega a producción.
3. Escribir `astro.config.mjs` (sección 5). Verificar la forma de la opción `fonts` contra la documentación de la versión instalada antes de usarla.
4. Crear `Base.astro` + `Seo.astro`. Toda página usa `Base.astro`; ninguna escribe `<head>` propio.
5. Definir el mapa de rutas: `/`, `/servicios/<slug>/`, `/contacto/`, `/404`. Página por ciudad solo si tiene contenido único (≥ 300 palabras propias, datos locales reales).
6. Implementar `robots.txt.ts` y `public/_headers` (sección 5).
7. Crear `scripts/seo-lint.mjs` y añadir `"seo:lint": "node scripts/seo-lint.mjs"` a `package.json`.
8. Ejecutar `npx astro check && npm run build && npm run seo:lint`. Corregir hasta exit 0.

## Convenciones de código y arquitectura

```
src/
  config/site.ts            # única fuente de verdad del negocio
  layouts/Base.astro
  components/seo/Seo.astro
  content.config.ts         # colecciones (servicios, faqs)
  content/servicios/*.md
  pages/index.astro, contacto.astro, 404.astro, servicios/[slug].astro, robots.txt.ts
  styles/global.css
public/_headers, favicon.svg
scripts/seo-lint.mjs
```

`src/config/site.ts`:
```ts
export interface SiteConfig {
  name: string;
  legalName: string;
  url: `https://${string}`;
  locale: 'es' | 'en';
  phone: string;              // E.164: +5917XXXXXXX
  whatsapp: string;           // solo dígitos: 5917XXXXXXX
  email: string;
  address: { street: string; city: string; region: string; postalCode?: string; country: 'BO' };
  geo: { lat: number; lng: number };
  hours: ReadonlyArray<{ days: ReadonlyArray<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'>; opens: string; closes: string }>;
  sameAs: readonly string[];
  defaultOg: string;          // ruta absoluta desde la raíz: /og/default.jpg
}
// export const SITE = { ...datos reales del cliente } satisfies SiteConfig;
```

`astro.config.mjs`:
```js
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://REEMPLAZAR.com', // seo-lint falla si queda REEMPLAZAR
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [sitemap({ filter: (url) => !/\/(gracias|404)\//.test(url) })],
  fonts: [{
    provider: fontProviders.fontsource(),
    name: 'Inter',
    cssVariable: '--font-sans',
    weights: [400, 600],
    styles: ['normal'],
    subsets: ['latin'],
  }],
});
```

`src/components/seo/Seo.astro`:
```astro
---
import { SITE } from '../../config/site';
interface Props { title: string; description: string; path: string; ogImage?: string; noindex?: boolean }
const { title, description, path, ogImage = SITE.defaultOg, noindex = false } = Astro.props;
const canonical = new URL(path, Astro.site).href;
const og = new URL(ogImage, Astro.site).href;
---
<title>{title}</title>
<meta name="description" content={description} />
<link rel="canonical" href={canonical} />
{noindex && <meta name="robots" content="noindex,follow" />}
<meta property="og:type" content="website" />
<meta property="og:site_name" content={SITE.name} />
<meta property="og:title" content={title} />
<meta property="og:description" content={description} />
<meta property="og:url" content={canonical} />
<meta property="og:image" content={og} />
<meta property="og:locale" content={SITE.locale === 'es' ? 'es_BO' : 'en_US'} />
<meta name="twitter:card" content="summary_large_image" />
```

`src/layouts/Base.astro`:
```astro
---
import '../styles/tokens.css';
import '../styles/global.css';
import { Font } from 'astro:assets';
import Seo from '../components/seo/Seo.astro';
import { SITE } from '../config/site';
interface Props { title: string; description: string; path: string; ogImage?: string; noindex?: boolean }
---
<!doctype html>
<html lang={SITE.locale}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <Font cssVariable="--font-sans" preload />
    <Seo {...Astro.props} />
    <slot name="head" />
  </head>
  <body><slot /></body>
</html>
```

`src/pages/robots.txt.ts`:
```ts
import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => {
  const closed = import.meta.env.PUBLIC_NOINDEX === '1';
  const body = closed
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
```

`public/_headers` (Cloudflare Pages / Netlify). Los GLB deben llevar versión en el nombre (ver blender-to-glb-pipeline):
```
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
/models/*
  Cache-Control: public, max-age=31536000, immutable
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
```

`scripts/seo-lint.mjs`:
```js
import { readdirSync, readFileSync } from 'node:fs';

const pages = readdirSync('dist', { recursive: true }).filter((f) => String(f).endsWith('.html'));
let failures = 0;
for (const f of pages) {
  const html = readFileSync(`dist/${f}`, 'utf8');
  const is404 = String(f).startsWith('404');
  const checks = {
    'exactamente un <h1>': (html.match(/<h1[\s>]/g) ?? []).length === 1,
    'title 15-60': /<title>[^<]{15,60}<\/title>/.test(html),
    'description 70-160': /<meta name=["']?description["']? content=["']?[^"'>]{70,160}/.test(html),
    'canonical absoluta': is404 || /<link rel=["']?canonical["']? href=["']?https:\/\//.test(html),
    'html lang': /<html[^>]*\slang=/.test(html),
    'sin REEMPLAZAR/localhost': !/REEMPLAZAR|localhost/.test(html),
    'img con width/height/alt': [...html.matchAll(/<img\b[^>]*>/g)].every(([t]) => /\swidth=/.test(t) && /\sheight=/.test(t) && /\salt=/.test(t)),
  };
  for (const [name, ok] of Object.entries(checks)) {
    if (!ok) { failures++; console.error(`✗ ${f}: ${name}`); }
  }
}
if (failures) { console.error(`${failures} fallo(s) SEO`); process.exit(1); }
console.log(`✓ ${pages.length} páginas OK`);
```

## Antipatrones prohibidos

- `client:load|idle|visible` o un framework UI para interactividad trivial. Reescribir con `<script>` vanilla.
- `<ClientRouter />` / View Transitions en sitios con canvas WebGL.
- `<img>` crudo para assets locales, imágenes sin `width`/`height`, `loading="lazy"` en la imagen LCP.
- Google Fonts por `<link>` o `@import` remoto.
- `title`/`description` duplicados entre páginas; más de un `<h1>`; `<h1>` oculto con `display:none`.
- Canonical relativa, ausente o apuntando a staging; mezcla de URLs con y sin `/` final.
- Sitemap escrito a mano; `robots.txt` que bloquea `/_astro/` (rompe el renderizado en Googlebot).
- Páginas de ciudad/servicio clonadas cambiando una palabra (doorway pages).
- Texto indexable solo dentro del canvas o inyectado por JS tras la carga.
- Scripts de terceros síncronos en `<head>` (GTM, widgets de chat).
- `noindex` olvidado tras el lanzamiento o `site` con valor placeholder.

## Checklist de validación (Definition of Done)

- [ ] `npx astro check` → 0 errores, 0 warnings, 0 hints.
- [ ] `npm run build` sin warnings y `node scripts/seo-lint.mjs` con exit 0.
- [ ] `dist/` contiene `sitemap-index.xml`, `sitemap-0.xml` y `robots.txt` con URL absoluta del sitemap.
- [ ] Ningún `dist/**/*.html` contiene `REEMPLAZAR` ni `localhost`.
- [ ] Páginas sin 3D envían 0 bytes de JS propio.
- [ ] Una sola imagen con `fetchpriority="high"` por página; el resto `loading="lazy"`.
- [ ] `dist/_astro/` contiene ≤ 2 archivos `.woff2`.
- [ ] Todas las URLs internas terminan en `/` y devuelven 200 (verificado con `npx linkinator dist --recurse`).
- [ ] Producción sin `noindex`; staging con `PUBLIC_NOINDEX=1`.
