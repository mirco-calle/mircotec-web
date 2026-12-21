---
name: minimal-business-ui-cro
description: "Interfaz limpia y orientada a conversión para sitios web de negocios locales en Astro: tokens CSS, estructura de página (hero, prueba social, servicios, proceso, FAQ, contacto), un CTA principal (WhatsApp, llamada o reserva), barra de CTA móvil, formularios de ≤ 3 campos, accesibilidad WCAG 2.2 AA, copy con propuesta de valor y eventos de analítica ligeros. Actívala al diseñar o editar secciones, componentes de UI, copy, CTAs, formularios, navegación o estilos globales. NO la uses para SEO técnico (astro-seo-architecture), el comportamiento del canvas 3D (deferred-canvas-hydration) ni para dashboards o aplicaciones web complejas."
---

## Propósito y alcance

Convierte visitas en contactos: una página rápida, legible y sin fricción donde el 3D refuerza la marca sin estorbar la acción.

- **Entradas:** `SITE` (NAP, WhatsApp, horarios), servicios, propuesta de valor, prueba social real.
- **Salidas:** `src/styles/{tokens.css,global.css}`, componentes (`Header`, `Hero`, `CtaButton`, `StickyCta`, `ServiceCard`, `Faq`, `ContactForm`, `Footer`), `src/lib/track.ts`, `src/lib/contact.ts`.

## Reglas de ingeniería innegociables

- Un único CTA principal por negocio (WhatsApp, llamar o reservar), visible sin scroll en 360×640 y en 1440×900, repetido en el hero, a mitad de página, en el cierre y en una barra fija móvil.
- H1 ≤ 12 palabras con qué hace el negocio + dónde + para quién. Subtítulo ≤ 25 palabras. Beneficios antes que características.
- Cero contenido inventado: sin lorem ipsum, testimonios falsos, cifras sin respaldo ni logos de clientes inexistentes. La prueba social sale de datos reales provistos por el cliente.
- Contraste ≥ 4.5:1 (texto) y ≥ 3:1 (UI y texto grande). Objetivos táctiles ≥ 44×44 CSS px. Foco visible (`:focus-visible`, 2 px, offset 2 px). Cuerpo ≥ 16 px.
- Texto nunca sobre el canvas sin scrim con contraste verificado. Todo texto e información viven en el DOM, no en el 3D.
- Landmarks (`header`, `nav`, `main`, `footer`), skip link, jerarquía de encabezados sin saltos, `lang` correcto.
- Formularios: ≤ 3 campos (nombre, WhatsApp/teléfono, mensaje), etiquetas visibles, `autocomplete` e `inputmode="tel"`, validación nativa + mensaje en línea, honeypot en lugar de CAPTCHA visible, confirmación con `role="status"`.
- UI sin JS: menú con `<details>`, FAQ con `<details>`, sin carruseles. JS solo para el formulario (mejora progresiva) y el tracker.
- CSS vanilla con custom properties, ≤ 20 KB gzip. Sin librerías de UI con runtime JS. Íconos como SVG inline (≤ 8), sin icon fonts.
- Una familia tipográfica, máx. 2 pesos (Fonts API de Astro). Un solo color de acento; fondo neutro.
- Animaciones solo `transform`/`opacity`, ≤ 300 ms, desactivadas con `prefers-reduced-motion`.
- La barra de CTA fija reserva espacio con `padding-bottom` en `body` y respeta `env(safe-area-inset-bottom)`: CLS = 0.
- Enlaces de contacto: `https://wa.me/<dígitos>?text=<codificado>`, `tel:+591…`, `mailto:`. Todos con `rel="noopener"` si abren pestaña.

## Flujo de trabajo paso a paso

1. Definir con el cliente: acción principal, propuesta de valor en una frase, 3–6 servicios, 3 pruebas sociales verificables, horario y zona de cobertura.
2. Crear `tokens.css` y `global.css` (sección 5). Validar contrastes de cada par de color.
3. Construir la página en este orden: Header → Hero (H1, subtítulo, CTA primario, CTA secundario, poster/3D) → Prueba social → Servicios → Cómo trabajamos (3–4 pasos) → Casos/galería → FAQ (≤ 6) → CTA final + contacto → Footer con NAP idéntico al JSON-LD.
4. Implementar `CtaButton` y `StickyCta` con los enlaces de `src/lib/contact.ts`.
5. Añadir `data-track="cta_whatsapp_click"` (y `cta_call_click`, `form_submit`) a cada CTA; cargar `track.ts` con `<script>` (≤ 1 KB gzip) y el proveedor de analítica tras `load` + idle.
6. Revisar el copy: H1, CTA con verbo concreto («Escríbenos por WhatsApp», «Reservar cita»), sin jerga ni superlativos sin prueba.
7. Probar a 360×640, 390×844 y 1440×900; teclado completo; lector de pantalla (VoiceOver/NVDA) en hero, menú y formulario.
8. Ejecutar axe y Lighthouse (production-qa-lighthouse-audit).

## Convenciones de código y arquitectura

```
src/styles/{tokens.css,global.css}
src/components/{Header,Hero,CtaButton,StickyCta,ServiceCard,Faq,ContactForm,Footer}.astro
src/lib/{contact.ts,track.ts}
```

`src/styles/tokens.css`:
```css
:root {
  color-scheme: light;
  --bg: #ffffff;
  --fg: #111418;
  --muted: #4b5563;
  --line: #e5e7eb;
  --accent: #0a5cff;       /* 5.3:1 sobre blanco */
  --accent-fg: #ffffff;
  --space-1: .25rem; --space-2: .5rem; --space-3: 1rem; --space-4: 1.5rem; --space-5: 3rem;
  --space-section: clamp(3rem, 8vw, 7rem);
  --step-0: clamp(1rem, .96rem + .2vw, 1.125rem);
  --step-3: clamp(2rem, 1.4rem + 3vw, 3.5rem);
  --radius: .75rem;
  --tap: 2.75rem;          /* 44 px */
  --container: 70rem;
}
```

`src/styles/global.css` (fragmentos esenciales; importar `tokens.css` antes que este archivo desde `Base.astro`, nunca con `@import` en runtime):
```css
*, *::before, *::after { box-sizing: border-box; }
html { scroll-padding-top: 4.5rem; }
body { margin: 0; font: var(--step-0)/1.6 var(--font-sans, system-ui, sans-serif); color: var(--fg); background: var(--bg); padding-bottom: calc(var(--tap) + 1.5rem + env(safe-area-inset-bottom)); }
@media (min-width: 48rem) { body { padding-bottom: 0; } }
h1 { font-size: var(--step-3); line-height: 1.1; max-width: 18ch; text-wrap: balance; }
.container { width: min(100% - 2rem, var(--container)); margin-inline: auto; }
.section { padding-block: var(--space-section); }
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: var(--tap); padding-inline: var(--space-4); border-radius: var(--radius); background: var(--accent); color: var(--accent-fg); font-weight: 600; text-decoration: none; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.skip-link { position: absolute; left: -999px; } .skip-link:focus { left: var(--space-3); top: var(--space-3); background: var(--bg); padding: var(--space-2); z-index: 10; }
.sticky-cta { position: fixed; inset-inline: 0; bottom: 0; padding: .75rem 1rem calc(.75rem + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); z-index: 5; }
@media (min-width: 48rem) { .sticky-cta { display: none; } }
@media (prefers-reduced-motion: reduce) { * { animation-duration: .01ms !important; transition-duration: .01ms !important; } }
```

`src/lib/contact.ts`:
```ts
import { SITE } from '../config/site';

export const whatsappUrl = (message: string): string =>
  `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
export const telUrl = `tel:${SITE.phone}`;
```

`src/lib/track.ts`:
```ts
declare global {
  interface Window {
    plausible?: (event: string) => void;
    gtag?: (command: 'event', name: string) => void;
  }
}

document.addEventListener('click', (e) => {
  const el = (e.target as Element | null)?.closest<HTMLElement>('[data-track]');
  const name = el?.dataset['track'];
  if (!name) return;
  window.plausible?.(name);
  window.gtag?.('event', name);
}, { passive: true });

export {};
```

Estructura mínima del formulario:
```html
<form method="post" action="/api/contacto" novalidate>
  <label for="n">Nombre</label><input id="n" name="nombre" autocomplete="name" required>
  <label for="t">WhatsApp</label><input id="t" name="telefono" type="tel" inputmode="tel" autocomplete="tel" required>
  <label for="m">¿En qué podemos ayudarte?</label><textarea id="m" name="mensaje" rows="4"></textarea>
  <input name="web" tabindex="-1" autocomplete="off" hidden>   <!-- honeypot -->
  <button class="btn" type="submit" data-track="form_submit">Enviar</button>
  <p role="status" aria-live="polite"></p>
</form>
```

## Antipatrones prohibidos

- Hero sin CTA visible; varios CTA primarios compitiendo; CTA dentro del canvas.
- Carruseles automáticos, modales de entrada, popups, cookie banners enormes, chat flotante pesado.
- Texto blanco sobre imagen/3D sin scrim; texto en imágenes; gris claro sobre blanco.
- Formularios de 5+ campos, CAPTCHA visible, placeholders como única etiqueta.
- Menú hamburguesa con JS o más de 5 ítems de navegación.
- Copy genérico («somos líderes», «soluciones integrales»), superlativos sin prueba, testimonios o cifras inventadas.
- Íconos con icon-font, librerías UI con runtime (Bootstrap JS, Material, etc.), más de 2 familias tipográficas.
- Barra de CTA que cubre contenido o provoca CLS al aparecer; `100vh` para layouts móviles.
- Animaciones de scroll que ocultan contenido hasta que ocurre un evento.
- Eliminar `outline` sin reemplazo; ítems táctiles < 44 px.

## Checklist de validación (Definition of Done)

- [ ] CTA principal visible dentro del primer viewport a 360×640 y 1440×900 (Playwright: `box.y + box.height <= viewport.height`).
- [ ] axe-core (WCAG 2.2 AA): 0 violaciones; Lighthouse Accessibility ≥ 95.
- [ ] Contraste ≥ 4.5:1 en todo texto, incluido el texto sobre el poster (muestreado en capturas).
- [ ] Todos los controles interactivos ≥ 44×44 px; foco visible en cada uno; navegación completa con teclado.
- [ ] El formulario tiene ≤ 3 campos y funciona sin JS (envío nativo).
- [ ] Enlaces `wa.me`, `tel:` y `mailto:` abren la acción correcta en móvil real.
- [ ] CLS = 0 al aparecer la barra de CTA; el footer no queda tapado.
- [ ] NAP del footer idéntico al JSON-LD y a `SITE`.
- [ ] Eventos `cta_whatsapp_click`, `cta_call_click` y `form_submit` visibles en la analítica al probarlos.
- [ ] CSS total ≤ 20 KB gzip; 0 librerías de UI con JS; ≤ 2 `.woff2`.
