---
name: technical-seo-schema-jsonld
description: "Genera y valida datos estructurados JSON-LD (schema.org) tipados para sitios Astro de negocios locales: subtipo específico de LocalBusiness, Organization, WebSite, WebPage, Service, BreadcrumbList, Article y FAQPage dentro de un único @graph con @id estables. Actívala al crear o editar páginas que deban aparecer en Google con ficha local o rich results, al tocar NAP, horarios o dirección, o cuando el usuario mencione schema, JSON-LD, rich snippets, SEO local o Google Business. NO la uses para title, meta, canonical o sitemap (astro-seo-architecture) ni para medir rendimiento (core-web-vitals-guardian)."
---

## Propósito y alcance

Emite un bloque JSON-LD válido, consistente con el contenido visible y tipado en compilación, para que Google entienda qué es el negocio, dónde está y qué ofrece.

- **Entradas:** `src/config/site.ts` (NAP, horarios, geo, redes), tipo de página (home, servicio, contacto, artículo), ruta actual.
- **Salidas:** `src/seo/schema.ts` (builders puros), `src/components/seo/JsonLd.astro`, `scripts/validate-jsonld.mjs`, un bloque `@graph` por página.

## Reglas de ingeniería innegociables

- Un único `<script type="application/ld+json">` por página con `@graph`. Prohibido mezclar microdata o RDFa con JSON-LD.
- Tipado con `schema-dts`. `any` y `as unknown as` prohibidos en builders.
- `@id` estables y relativos al origen: `/#organization`, `/#website`, `/#business`, `<url>#webpage`. Las relaciones se expresan con `{ '@id': ... }`, nunca duplicando objetos.
- Usar el subtipo más específico de schema.org (`Dentist`, `Restaurant`, `HVACBusiness`, `AutoRepair`, `LegalService`…). `LocalBusiness` genérico solo si no existe subtipo.
- Los datos salen de `SITE` y coinciden carácter por carácter con lo visible en footer y contacto (NAP idéntico).
- Marcar solo contenido visible en la página. Prohibido inventar `aggregateRating`, `review`, `priceRange`, `sameAs` o `award`.
- Formatos: fechas ISO 8601, horarios `HH:MM` 24 h, teléfono E.164, país ISO 3166-1 alpha-2 (`BO`), URLs absolutas.
- `image` ≥ 1200 px de ancho; `logo` ≥ 112×112 px, rastreable (PNG/WebP/SVG).
- Serializar con `<` escapado como `\u003c`.
- `FAQPage` solo si las preguntas están visibles en la página. Google limita el rich result de FAQ a sitios gubernamentales y de salud: no prometer resultado visual al cliente.

## Flujo de trabajo paso a paso

1. Instalar tipos: `npm i -D schema-dts`.
2. Confirmar el subtipo de negocio en schema.org y fijarlo en `businessNode()`.
3. Crear `src/seo/schema.ts` y `src/components/seo/JsonLd.astro` (sección 5).
4. Insertar en cada página mediante el slot `head` del layout: `<JsonLd slot="head" graph={[...]} />`.
5. Componer el grafo por tipo de página:
   - Home: Organization + WebSite + business + WebPage.
   - Servicio: business (por referencia) + Service + BreadcrumbList + WebPage.
   - Contacto: business + ContactPage + BreadcrumbList.
   - Artículo: Article (`headline`, `datePublished`, `dateModified`, `author`, `image`) + BreadcrumbList.
6. Añadir `"seo:schema": "node scripts/validate-jsonld.mjs"` a `package.json` y ejecutarlo tras `npm run build`.
7. Validación manual obligatoria en Rich Results Test (`search.google.com/test/rich-results`) y Schema Markup Validator (`validator.schema.org`) con la URL de producción o preview.

## Convenciones de código y arquitectura

```
src/seo/schema.ts                    # builders puros, sin side effects
src/components/seo/JsonLd.astro      # serializador
scripts/validate-jsonld.mjs
```

`src/seo/schema.ts`:
```ts
import type { Thing } from 'schema-dts';
import { SITE } from '../config/site';

const origin = SITE.url;
export const ids = {
  org: `${origin}/#organization`,
  site: `${origin}/#website`,
  business: `${origin}/#business`,
} as const;
export const abs = (path: string): string => new URL(path, origin).href;

export function organizationNode(): Thing {
  return { '@type': 'Organization', '@id': ids.org, name: SITE.legalName, url: origin, logo: abs('/logo.png'), sameAs: [...SITE.sameAs] };
}

export function websiteNode(): Thing {
  return { '@type': 'WebSite', '@id': ids.site, url: origin, name: SITE.name, inLanguage: SITE.locale, publisher: { '@id': ids.org } };
}

// Sustituir 'Dentist' por el subtipo real del cliente.
export function businessNode(): Thing {
  return {
    '@type': 'Dentist',
    '@id': ids.business,
    name: SITE.name,
    url: origin,
    telephone: SITE.phone,
    email: SITE.email,
    image: abs(SITE.defaultOg),
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.address.street,
      addressLocality: SITE.address.city,
      addressRegion: SITE.address.region,
      addressCountry: SITE.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: SITE.geo.lat, longitude: SITE.geo.lng },
    openingHoursSpecification: SITE.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [...h.days],
      opens: h.opens,
      closes: h.closes,
    })),
    sameAs: [...SITE.sameAs],
    parentOrganization: { '@id': ids.org },
  };
}

export function webPageNode(path: string, name: string, description: string): Thing {
  return { '@type': 'WebPage', '@id': `${abs(path)}#webpage`, url: abs(path), name, description, isPartOf: { '@id': ids.site }, about: { '@id': ids.business }, inLanguage: SITE.locale };
}

export function serviceNode(path: string, name: string, description: string): Thing {
  return { '@type': 'Service', '@id': `${abs(path)}#service`, name, description, serviceType: name, provider: { '@id': ids.business }, areaServed: { '@type': 'City', name: SITE.address.city } };
}

export function breadcrumbs(trail: ReadonlyArray<{ name: string; path: string }>): Thing {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: abs(t.path) })),
  };
}

export function faqNode(items: ReadonlyArray<{ q: string; a: string }>): Thing {
  return { '@type': 'FAQPage', mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })) };
}
```

`src/components/seo/JsonLd.astro`:
```astro
---
import type { Thing } from 'schema-dts';
interface Props { graph: Thing[] }
const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': Astro.props.graph }).replace(/</g, '\\u003c');
---
<script type="application/ld+json" set:html={json} is:inline />
```

`scripts/validate-jsonld.mjs`:
```js
import { readdirSync, readFileSync } from 'node:fs';

const BUSINESS_REQUIRED = ['name', 'address', 'telephone', 'url', 'image', 'geo', 'openingHoursSpecification'];
let failures = 0;
const fail = (msg) => { failures++; console.error(`✗ ${msg}`); };

for (const f of readdirSync('dist', { recursive: true }).map(String).filter((p) => p.endsWith('.html') && !p.startsWith('404'))) {
  const html = readFileSync(`dist/${f}`, 'utf8');
  const blocks = [...html.matchAll(/<script type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/g)];
  if (blocks.length !== 1) { fail(`${f}: ${blocks.length} bloques JSON-LD (esperado 1)`); continue; }
  let data;
  try { data = JSON.parse(blocks[0][1]); } catch (e) { fail(`${f}: JSON inválido (${e.message})`); continue; }
  if (data['@context'] !== 'https://schema.org') fail(`${f}: @context incorrecto`);
  const graph = data['@graph'] ?? [];
  const ids = graph.map((n) => n['@id']).filter(Boolean);
  for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) fail(`${f}: @id duplicado ${id}`);
  const biz = graph.find((n) => String(n['@id'] ?? '').endsWith('/#business'));
  if (f === 'index.html') {
    if (!biz) fail(`${f}: falta nodo /#business`);
    else for (const k of BUSINESS_REQUIRED) if (!biz[k]) fail(`${f}: business sin ${k}`);
  }
  if (/REEMPLAZAR|example\.com|lorem/i.test(blocks[0][1])) fail(`${f}: valores placeholder en JSON-LD`);
}
if (failures) process.exit(1);
console.log('✓ JSON-LD válido en todas las páginas');
```

## Antipatrones prohibidos

- Varios `<script type="application/ld+json">` por página o grafos duplicados entre layout y página.
- `LocalBusiness` genérico cuando existe subtipo; `@type` como array sin necesidad.
- NAP del JSON-LD distinto del visible (otro teléfono, otra dirección, formato distinto).
- `aggregateRating` / `review` autogenerados o copiados de otra fuente; `priceRange` inventado.
- Marcar contenido que no aparece en la página (FAQ oculta, servicios no listados).
- `JSON.stringify` sin escapar `<` dentro de `set:html`.
- URLs relativas, fechas con formato local, teléfono con espacios o guiones.
- `sameAs` con perfiles inexistentes o de terceros.
- Construir el JSON-LD a mano como string en cada página en lugar de usar los builders.
- Duplicar objetos completos en vez de referenciar por `@id`.

## Checklist de validación (Definition of Done)

- [ ] `npx astro check` sin errores de tipos en `src/seo/`.
- [ ] `node scripts/validate-jsonld.mjs` con exit 0 tras `npm run build`.
- [ ] Exactamente 1 bloque JSON-LD por página (salvo 404).
- [ ] Rich Results Test: 0 errores y 0 advertencias críticas en home y en una página de servicio.
- [ ] Schema Markup Validator: 0 errores.
- [ ] NAP, horarios y redes del JSON-LD idénticos a los del footer y de `/contacto/` (comparación literal).
- [ ] `@id` únicos por página y `/#business` presente en home.
- [ ] BreadcrumbList coincide con el breadcrumb visible (mismos nombres y orden).
- [ ] Ningún valor placeholder (`REEMPLAZAR`, `example.com`, `lorem`) en `dist/`.
