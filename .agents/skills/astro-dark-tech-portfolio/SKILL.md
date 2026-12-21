---
name: astro-dark-tech-portfolio
description: >-
  Reproduce el diseño visual oscuro de portafolio SaaS/AI/Product Engineering
  (navy-950, glassmorphism, gradientes azul-esmeralda, partículas interactivas,
  carrusel scroll-snap, Swiper de servicios, bilingüe ES/EN, formularios
  accesibles) adaptado de forma nativa a Astro (sin React ni Framer Motion
  innecesarios). Úsala cuando el usuario pida crear o migrar un portafolio,
  landing o sitio profesional con este mismo estilo en Astro.
---

# Skill: Diseño de Portafolio Dark Tech en Astro

Esta skill guía a Claude para **replicar fielmente el sistema visual, la estructura de páginas, las micro-interacciones y la accesibilidad** de este portafolio de referencia (`mircodev-web`, originalmente en Next.js 14 + Tailwind 3 + Framer Motion), adaptándolos a **Astro nativo** con máximo rendimiento, mínimo JavaScript y compatibilidad con despliegue estático (`output: 'static'`) o SSR/Cloudflare/Netlify.

> **Cómo usar esta skill en Claude Code:**  
> Puedes leerla directamente desde la raíz del repo (`SKILL.md`) o copiarla a `.claude/skills/astro-dark-tech-portfolio/SKILL.md` para que Claude Code la descubra automáticamente.

---

## 1. Principios de adaptación a Astro

1. **Cero React/Next.js por defecto:** reemplaza `framer-motion`, `react-type-animation`, `@tsparticles/react`, `swiper/react` y el Context de idioma por primitivas nativas de Astro + vanilla TypeScript en `<script>` y CSS moderno.
2. **Transiciones de página nativas:** usa `<ClientRouter />` (View Transitions de Astro) en `BaseLayout.astro` junto con una cortina CSS (`@keyframes`) para emular el barrido de `TransitionPage`.
3. **i18n nativo y SEO real:** reemplaza el `LanguageProvider` en cliente por el enrutamiento `i18n` de Astro (`/` + `/en/` o `/es/` + `/en/`), diccionarios tipados y etiquetas `hreflang` + `<html lang="...">`.
4. **Imágenes optimizadas sin CLS:** usa `<Image />` de `astro:assets` (WebP/AVIF automático, `width`/`height` explícitos) en lugar de `next/image`.
5. **Iconos sin runtime JS:** usa `lucide-static`, `@lucide/astro` o `astro-icon` (`@iconify-json/lucide`).
6. **Preserva el contenido ajeno:** replica el *sistema de diseño y estructura*, **nunca** copies datos personales, enlaces, correo o proyectos reales de `mircodev-web` al crear un sitio para otra persona o marca (usa placeholders claros o los datos del usuario).

---

## 2. Arquitectura de proyecto recomendada en Astro

```text
/
├── astro.config.mjs            # i18n, integrations (sitemap, tailwind v3 o vite v4)
├── src/
│   ├── assets/
│   │   ├── brand/              # avatar/hero, círculos decorativos, avatares de esquina
│   │   └── projects/           # capturas para Content Collections (astro:assets)
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Header.astro            # Marca, nav pill glass, redes, switcher ES/EN
│   │   │   ├── MobileNavbar.astro      # Barra flotante inferior glass (< md)
│   │   │   ├── ParticlesBg.astro       # tsParticles slim vanilla con transition:persist
│   │   │   ├── PageCurtain.astro       # Cortina animada en View Transitions
│   │   │   ├── CornerAvatar.astro      # Avatar decorativo inferior izquierdo (desktop)
│   │   │   └── CircleDecor.astro       # Círculos decorativos inferior derecho (desktop)
│   │   ├── ui/
│   │   │   ├── Badge.astro             # Pill eyebrow (con o sin punto pulsante)
│   │   │   ├── PortfolioCard.astro     # Tarjeta de proyecto + highlights + badges + CTAs
│   │   │   ├── PortfolioCarousel.astro # Carrusel nativo scroll-snap con loop CSS
│   │   │   ├── ServicesSlider.astro    # Swiper vanilla ESM
│   │   │   └── FaqAccordion.astro      # Acordeón accesible (aria-expanded / details)
│   │   └── forms/
│   │       ├── ContactForm.astro       # Validación accesible + honeypot + fallback mailto
│   │       └── ConsultationForm.astro  # Formulario de llamada técnica 30 min
│   ├── content/
│   │   ├── config.ts                   # Schemas Zod (Astro Content Collections)
│   │   ├── projects/                   # Markdown/JSON por proyecto y locale
│   │   ├── services/                   # Servicios por locale
│   │   └── faq/                        # FAQs por locale
│   ├── i18n/
│   │   ├── ui.ts                       # Textos de UI ES / EN
│   │   └── utils.ts                    # Helpers getLangFromUrl, useTranslations, localizedPath
│   ├── layouts/
│   │   └── BaseLayout.astro            # <head>, fuentes, skip-link, partículas, header, nav
│   ├── pages/
│   │   ├── index.astro                 # Home (Hero + About/Pillars + Stack Matrix + CTA)
│   │   ├── portfolio.astro             # Filtros + Grid 2 col + Bottom CTA
│   │   ├── services.astro              # Swiper + 2 Engagement Models + Bottom CTA
│   │   ├── contact.astro               # 4 Info Cards + Form/Social + FAQ + Bottom CTA
│   │   ├── consultoria.astro           # Form 30 min + 3 métricas + 4 beneficios
│   │   ├── en/                         # Espejo en inglés (o /[lang]/ dinámico)
│   │   │   └── ...
│   │   └── api/
│   │       └── contact.ts              # Endpoint opcional si usas adapter SSR (Resend/Webhook)
│   └── styles/
│       └── global.css                  # Tokens, capas @layer base/components/utilities, carrusel
└── package.json
```

### Dependencias mínimas sugeridas

```bash
# Base
npm i @tsparticles/engine @tsparticles/slim swiper

# Iconos (elige una opción)
npm i astro-icon @iconify-json/lucide
# o: npm i @lucide/astro

# Fuentes auto-hospedadas (recomendado para LCP y privacidad)
npm i @fontsource-variable/urbanist @fontsource-variable/jetbrains-mono
```

> **Nota sobre tipografía del repo de referencia:** el original importa `Urbanist` en `app/layout.tsx` (aplicada a `<body>`) y declara `Inter` + `JetBrains Mono` en `globals.css`/`tailwind.config.ts`. Para unificar con máxima fidelidad estética y nitidez en Astro, usa **Urbanist** como `font-sans` principal (con fallback `Inter, system-ui, sans-serif`) y **JetBrains Mono** como `font-mono` para badges, numeración `01/02/03` y etiquetas técnicas.

---

## 3. Sistema de diseño exacto (Tokens y CSS)

### 3.1 Paleta de colores

| Token | Hex | Uso |
|---|---|---|
| `navy-950` / `darkBg` | `#0A0E27` | Fondo global del canvas (`html, body`) |
| `navy-900` | `#0F172A` | Paneles oscuros, nav móvil, chips internos |
| `navy-800` / `slate-800` | `#1E293B` | Superficie de tarjetas (`bg-slate-800/50`) |
| `slate-700` | `#334155` | Bordes sutiles (`border-slate-700/50`) |
| `slate-600` | `#475569` | Bordes de inputs y numeración `01/02/03` |
| `slate-500` | `#64748B` | Acentos neutros |
| Texto base | `#F8FAFC` | Títulos y texto principal (`slate-50`) |
| Texto cuerpo | `slate-300` | Párrafos y listas |
| Texto secundario | `slate-400` | Subtítulos, metadatos, hints |
| `tech-600` | `#2563EB` | Extremo oscuro del gradiente primario |
| `tech-500` / `secondary` | `#3B82F6` | Acento primario, partículas, bordes hover, dots Swiper |
| `tech-400` | `#60A5FA` | Links, eyebrows, focus ring, inicio de `.text-gradient` |
| `intelligent-600` | `#059669` | Extremo oscuro del gradiente éxito |
| `intelligent-500` | `#10B981` | Dot activo Swiper, acento B2B/Care Plan, éxito |
| `intelligent-400` | `#34D399` | Dot pulsante del hero, fin de `.text-gradient` |
| `purple-400` | `#C084FC` | Acento puntual del icono del pilar `03` (Cloud/AI) |

### 3.2 Gradientes, sombras y radios

- **`gradient-cover`:** `linear-gradient(135deg, rgba(10,14,39,0.95) 0%, rgba(30,41,59,0.9) 100%)`
- **`gradient-tech`:** `linear-gradient(135deg, #0A0E27 0%, #1E293B 50%, #334155 100%)`
- **`gradient-accent`:** `linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)`
- **`gradient-intelligent`:** `linear-gradient(135deg, #10B981 0%, #059669 100%)`
- **Texto gradiente (`.text-gradient`):** `bg-gradient-to-r from-tech-400 to-intelligent-400 bg-clip-text text-transparent`
- **`glow-blue`:** `0 0 20px rgba(59, 130, 246, 0.3)`
- **`glow-green`:** `0 0 20px rgba(16, 185, 129, 0.3)`
- **`shadow-card`:** `0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.2)`
- **Radios:** tarjetas `rounded-xl`, botones/inputs `rounded-lg`, chips pequeños `rounded-md`, nav/badges `rounded-full`.

### 3.3 `src/styles/global.css` (Tailwind v4 — recomendado para Astro 5+)

```css
@import "tailwindcss";
@import "@fontsource-variable/urbanist";
@import "@fontsource-variable/jetbrains-mono";

@theme {
  --color-navy-950: #0a0e27;
  --color-navy-900: #0f172a;
  --color-navy-800: #1e293b;

  --color-tech-600: #2563eb;
  --color-tech-500: #3b82f6;
  --color-tech-400: #60a5fa;
  --color-tech-300: #93c5fd;

  --color-intelligent-600: #059669;
  --color-intelligent-500: #10b981;
  --color-intelligent-400: #34d399;

  --color-secondary: #3b82f6;
  --color-darkBg: #0a0e27;

  --font-sans: "Urbanist Variable", "Inter", system-ui, sans-serif;
  --font-mono: "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace;

  --shadow-glow-blue: 0 0 20px rgba(59, 130, 246, 0.3);
  --shadow-glow-green: 0 0 20px rgba(16, 185, 129, 0.3);
  --shadow-card: 0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.2);

  --animate-fade-in: fadeIn 0.5s ease-in-out both;
  --animate-slide-up: slideUp 0.6s ease-out both;
  --animate-slide-in: slideIn 0.6s ease-out both;
  --animate-blob: blob 20s infinite;
}

@layer base {
  html {
    scroll-behavior: smooth;
    color-scheme: dark;
  }

  html,
  body {
    color: #f8fafc;
    background: #0a0e27;
    font-family: var(--font-sans);
  }

  main {
    background: transparent;
    min-height: 100vh;
    min-height: 100dvh;
  }

  :where(a:any-link, button, input, textarea, select):focus-visible {
    outline: 2px solid #60a5fa;
    outline-offset: 2px;
  }
}

.visually-hidden:where(:not(:focus-within, :active)) {
  position: absolute !important;
  clip-path: inset(50%) !important;
  overflow: hidden !important;
  width: 1px !important;
  height: 1px !important;
  margin: -1px !important;
  padding: 0 !important;
  border: 0 !important;
  white-space: nowrap !important;
}

@layer components {
  .glass {
    background: rgba(30, 41, 59, 0.4);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(148, 163, 184, 0.1);
  }

  .card {
    @apply bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-xl;
  }

  .card-hover {
    @apply bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-xl
           transition-all duration-300 hover:border-tech-500/50 hover:shadow-glow-blue;
  }

  .btn-primary {
    @apply px-6 py-3 text-white font-medium rounded-lg
           transition-all duration-300 hover:shadow-glow-blue hover:scale-105;
    background-image: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  }

  .btn-secondary {
    @apply px-6 py-3 border-2 border-tech-500 text-tech-400 font-medium rounded-lg
           transition-all duration-300 hover:bg-tech-500/10 hover:shadow-glow-blue;
  }

  .btn-success {
    @apply px-6 py-3 text-white font-medium rounded-lg
           transition-all duration-300 hover:shadow-glow-green hover:scale-105;
    background-image: linear-gradient(135deg, #10b981 0%, #059669 100%);
  }
}

@layer utilities {
  .text-balance {
    text-wrap: balance;
  }

  .text-gradient {
    @apply bg-gradient-to-r from-tech-400 to-intelligent-400 bg-clip-text text-transparent;
  }

  .bg-gradient-accent {
    background-image: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  }

  .bg-gradient-intelligent {
    background-image: linear-gradient(135deg, #10b981 0%, #059669 100%);
  }

  .bg-gradient-cover {
    background-image: linear-gradient(135deg, rgba(10, 14, 39, 0.95) 0%, rgba(30, 41, 59, 0.9) 100%);
  }

  .bg-gradient-tech {
    background-image: linear-gradient(135deg, #0a0e27 0%, #1e293b 50%, #334155 100%);
  }
}

/* Swiper pagination dots */
.swiper-horizontal > .swiper-pagination-bullets .swiper-pagination-bullet,
.swiper-pagination-horizontal.swiper-pagination-bullets .swiper-pagination-bullet {
  background-color: #3b82f6;
}

.swiper-pagination-bullet-active {
  background-color: #10b981 !important;
}

/* Portfolio Scroll-Snap Carousel (CSS pure + infinite order loop) */
.portfolio-carousel-track {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  touch-action: manipulation;
  scrollbar-width: none;
}

.portfolio-carousel-track::-webkit-scrollbar {
  display: none;
}

@media (prefers-reduced-motion: no-preference) {
  .portfolio-carousel-track {
    scroll-behavior: smooth;
  }
}

.portfolio-carousel-track[data-reordering="true"] {
  scroll-snap-type: none;
  scroll-behavior: auto;
}

.portfolio-carousel-track[data-overflow-locked="true"] {
  overflow-x: hidden;
}

.portfolio-carousel-track > * {
  flex: 0 0 100%;
  scroll-snap-align: center;
}

.portfolio-carousel-track[data-loop="true"] > :first-child {
  order: clamp(0, var(--current, 0) - (var(--children-count, sibling-count()) - 3), 1);
}

.portfolio-carousel-track[data-loop="true"] > :last-child {
  order: calc(-1 * clamp(0, 2 - var(--current, 0), 1));
}

/* Keyframes */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes slideIn {
  from { transform: translateX(-20px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

@keyframes blob {
  0%, 100% { transform: translate(0px, 0px) scale(1); }
  33% { transform: translate(30px, -50px) scale(1.05); }
  66% { transform: translate(-20px, 20px) scale(0.95); }
}

/* Cortina de transición de página (reemplaza Framer Motion TransitionPage) */
@keyframes pageCurtainSweep {
  0% { transform: translateX(0%); opacity: 1; }
  100% { transform: translateX(-100%); opacity: 1; }
}

.page-curtain {
  position: fixed;
  inset: 0;
  z-index: 30;
  pointer-events: none;
  background-image: linear-gradient(135deg, #0a0e27 0%, #1e293b 50%, #0f172a 100%);
  transform: translateX(-100%);
}

@media (prefers-reduced-motion: no-preference) {
  .page-curtain.is-animating {
    animation: pageCurtainSweep 0.6s ease-in-out 0.1s forwards;
  }

  .motion-enter-down {
    animation: enterFromTop 0.6s cubic-bezier(0.25, 0.25, 0.25, 0.75) 0.15s both;
  }

  .motion-enter-right {
    animation: enterFromRight 0.6s cubic-bezier(0.25, 0.25, 0.25, 0.75) 0.15s both;
  }
}

@keyframes enterFromTop {
  from { transform: translateY(-40px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes enterFromRight {
  from { transform: translateX(40px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .motion-enter-down,
  .motion-enter-right { animation: none; opacity: 1; transform: none; }
}
```

> **Si el proyecto usa Tailwind v3 (`@astrojs/tailwind`):** traslada `colors`, `backgroundImage`, `fontFamily`, `boxShadow`, `keyframes`, `animation` y `screens: { "max-768": { max: "768px" } }` a `tailwind.config.mjs`.

---

## 4. Blueprint visual exacto por página y sección

### 4.1 Chrome global (`BaseLayout.astro`)

- **Skip link:** `<a href="#main-content" class="visually-hidden focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-tech-600 focus:text-white focus:font-semibold">Saltar al contenido principal</a>`
- **Capa de fondo (`z-0`):** `<ParticlesBg />` persistido con `transition:persist="particles"`.
- **Capa de cortina (`z-30`):** `<PageCurtain />` (`pointer-events-none`).
- **Capa de contenido (`relative z-10`):**
  1. `<Header />` (`absolute z-40 w-full top-4 md:top-5 px-4 sm:px-6 md:px-16 lg:px-20`)
     - Contenedor: `max-w-6xl mx-auto md:flex justify-between items-center gap-4`
     - Marca: nombre en `text-2xl md:text-3xl font-bold tracking-tight`, apellido en `.text-gradient`, pill mono `text-[10px] ml-2 px-2 py-0.5 rounded-full border border-tech-500/30 text-tech-400 font-mono font-normal align-middle`, subtítulo debajo en `text-xs md:text-sm text-slate-400 font-medium`.
     - Nav desktop (`hidden md:block`): pill `.glass` con items `px-3.5 py-2 text-sm font-medium rounded-full hover:bg-tech-500/20`. Item activo (`aria-current="page"`): `bg-tech-500/30 text-tech-300 font-semibold`.
     - Redes sociales: en móvil (`md:hidden`) en fila centrada; en desktop (`hidden md:flex`) botones circulares `p-2 rounded-full glass text-slate-200 hover:text-tech-400 hover:border-tech-500/40`.
     - Switcher ES/EN: `<a href={alternateUrl}>` estilizado `px-3 py-1.5 rounded-full glass border border-tech-500/30 text-xs font-mono font-semibold text-tech-300 hover:bg-tech-500/20 min-h-[36px] flex items-center`.
  2. `<main id="main-content" tabindex="-1"><slot /></main>`
  3. `<MobileNavbar />` (`fixed z-40 bottom-3 w-full flex justify-center pointer-events-none md:hidden`)
     - Pill: `pointer-events-auto flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/85 backdrop-blur-md border border-slate-700/70 shadow-lg`
     - Icon links: `p-2.5 rounded-full hover:bg-tech-500/30`; activo: `bg-tech-500/40 text-white`; inactivo: `text-slate-300`.
- **Gráficos decorativos de esquina (subpáginas):** `hidden md:block md:fixed md:bottom-0 pointer-events-none select-none z-0 opacity-90` (`left-0` avatar `300x300`, `right-0` círculos `300x300`). Nota: usar `pointer-events-none` evita que tapen botones o enlaces en pantallas medianas.

---

### 4.2 Home (`/` y `/en/`)

1. **Hero (`min-h-screen flex items-center`):**
   - Padding interior: `w-full px-4 py-24 pt-32 sm:px-6 md:px-8 lg:px-12 md:py-20`
   - Grid: `max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center`
   - **Columna 1 (Imagen):** avatar circular `w-48 h-48 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-80 lg:h-80 rounded-full border-4 border-tech-500/30 shadow-glow-blue object-cover`, con `loading="eager"` y `fetchpriority="high"` (LCP).
   - **Columna 2 (Copy):**
     - Badge status: `inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-tech-500/10 border border-tech-500/20 w-fit mb-3 mx-auto md:mx-0` + punto pulsante `w-2 h-2 rounded-full bg-intelligent-400 animate-pulse` + texto uppercase `text-xs font-semibold text-tech-400 tracking-wide`.
     - `<h1>`: `mb-4 text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-tight text-center md:text-left font-bold` con segunda línea `<span class="block mt-2 text-gradient">`.
     - Línea typewriter: `mb-4 sm:mb-6 text-base sm:text-lg md:text-xl font-medium text-tech-400 text-center md:text-left min-h-[32px]` (script vanilla que respeta `prefers-reduced-motion` mostrando el primer texto estático).
     - Párrafo descriptivo: `text-sm sm:text-base md:text-lg text-slate-300 leading-relaxed mb-6` con términos clave en `<strong class="text-white font-semibold">`.
     - CTAs: `flex flex-col sm:flex-row gap-3 sm:gap-4` con `.btn-primary` (con flecha `→`) + `.btn-secondary`.
     - Quick proof links: `text-xs text-slate-400 mt-4` separados por `·` (LinkedIn / GitHub).
     - Pills de pilares técnicos: `flex mt-6 pt-5 border-t border-slate-700/50 flex-wrap justify-center md:justify-start gap-2.5 text-xs text-slate-300`, cada uno `px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700/70` con check `✓` alternando `text-tech-400` / `text-intelligent-400`.

2. **Capacidades de Ingeniería (`#sobre-mi`, `py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto`):**
   - Header centrado (`max-w-3xl mx-auto mb-14`): eyebrow pill + `<h2>` (`text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight`) con `.text-gradient` + párrafo `text-slate-300`.
   - Grid 3 columnas (`grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 mb-12`):
     - Cada tarjeta `.card p-6 md:p-7 flex flex-col justify-between hover:border-tech-500/50 hover:shadow-glow-blue transition-all duration-300 group`.
     - Cabecera interna: icono en `w-12 h-12 rounded-xl bg-slate-800 border border-slate-700/80` (color `tech-400`, `intelligent-400`, `purple-400` respectivamente) + número `01`/`02`/`03` en `text-2xl font-mono font-bold text-slate-600 group-hover:text-tech-400`.
     - Título, subtítulo uppercase (`text-xs text-slate-400 tracking-wider`), descripción, divider `border-t border-slate-700/50` y lista de 3 bullets con icono check `tech-400`.
   - **Matriz de Stack Tecnológico (`card p-6 md:p-8 mb-12 border-slate-700/60 bg-slate-900/60`):**
     - Cabecera flex con badge mono verde `text-intelligent-400 bg-intelligent-500/10 border border-intelligent-500/20`.
     - Grid 4 columnas (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5`): cada categoría en `p-4 rounded-xl bg-slate-800/50 border border-slate-700/50`, título `text-xs font-semibold uppercase tracking-wider text-tech-400 mb-3`, chips `px-2.5 py-1 rounded-md text-xs font-medium bg-slate-900/80 border border-slate-700/60 text-slate-200`.
   - **Callout horizontal final:** `card p-6 md:p-8 bg-gradient-to-r from-slate-900/90 via-slate-800/80 to-slate-900/90 border-tech-500/30` con texto a la izquierda y `.btn-primary whitespace-nowrap` a la derecha.

---

### 4.3 Portfolio (`/portfolio` y `/en/portfolio`)

- Contenedor: `relative z-10 min-h-screen pt-36 pb-24 md:py-36` → `max-w-6xl mx-auto px-4 md:px-6 lg:px-8`.
- Header centrado (`max-w-3xl mx-auto mb-10 md:mb-14`): eyebrow + `<h1>` (`text-3xl md:text-5xl lg:text-6xl font-bold`) con `.text-gradient` + párrafo + barra divisoria `w-20 h-1 bg-gradient-accent mx-auto mt-6`.
- **Barra de filtros:** `role="group"`, botones `min-h-[44px] px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all duration-300`.
  - Activo (`aria-pressed="true"`): `bg-gradient-accent text-white shadow-glow-blue`.
  - Inactivo (`aria-pressed="false"`): `bg-slate-800/80 text-slate-300 hover:bg-slate-700/80 border border-slate-700/50`.
  - En Astro: filtra los `<article data-category="...">` desde `<script>` alternando `hidden` sin frameworks.
- **Grid de proyectos:** `grid gap-8 sm:grid-cols-2 max-w-5xl mx-auto`.
- **Tarjeta (`PortfolioCard.astro`):**
  - Featured: `border-tech-500/40 bg-slate-800/70`; normal: `border-slate-700/50`.
  - Marco de imagen: `relative overflow-hidden rounded-lg mb-4 bg-slate-900 border border-slate-700/50`, altura fija `h-52 sm:h-64`, overlay `bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent opacity-70 group-hover:opacity-40`.
  - Badge superior izquierdo (categoría): `bg-slate-900/90 backdrop-blur-md border border-slate-700/60 rounded-full text-xs font-semibold text-slate-200`.
  - Badge superior derecho (estado): Cliente/NDA (`bg-emerald-500/90 text-slate-950 font-bold`) o Destacado (`bg-tech-500/90 text-white font-semibold`).
  - Highlights técnicos: `<ul class="mb-4 space-y-1.5 border-l-2 border-tech-500/40 pl-3">` con prefijo `›` en `text-tech-400`.
  - Tags: `px-2.5 py-0.5 rounded text-[11px] font-medium bg-slate-900/60 border border-slate-700/50 text-slate-300`.
  - Footer de acciones (`pt-4 border-t border-slate-700/50 flex flex-wrap gap-3`): Demo `.btn-primary` (o CTA NDA `border-intelligent-500/30 text-intelligent-400 bg-slate-800/90`) + botón Código (`bg-slate-800 hover:bg-slate-700 border border-slate-700`).
- **Callout inferior:** `mt-16 md:mt-20 card p-6 md:p-8 max-w-4xl mx-auto text-center border-tech-500/30`.

---

### 4.4 Servicios (`/services` y `/en/services`)

- Contenedor: `relative z-10 min-h-screen flex items-center` → `max-w-7xl mx-auto px-6 md:px-12 lg:px-20 pt-40 pb-24 md:py-32`.
- Header centrado (`max-w-4xl mx-auto mb-16 md:mb-20`): eyebrow + `<h1>` (`text-3xl md:text-5xl lg:text-6xl font-bold`) + barra `w-20 h-1 bg-gradient-accent` + párrafo con `<strong class="text-white">`.
- **Slider Swiper (`ServicesSlider.astro`):**
  - Config: `slidesPerView: 1` (`768px: 2`, `1024px: 3`), `spaceBetween: 20`, `pagination: { clickable: true, dynamicBullets: true }`, `autoplay: { delay: 3800, disableOnInteraction: false, pauseOnMouseEnter: true }`.
  - Tarjetas: `.card-hover px-6 py-6 h-full min-h-[340px] flex flex-col group`, icono `text-tech-500 group-hover:text-intelligent-400`, categoría `text-[11px] font-mono uppercase tracking-wider text-tech-400`, título, descripción, pie `border-t border-slate-700/50` con `→`.
- **Dos modelos de contratación (`grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 max-w-5xl mx-auto mb-16 md:mb-20`):**
  - Card izquierda (equipos tech / remoto): `border-tech-500/30`, icono en `bg-tech-500/15 text-tech-400`.
  - Card derecha (B2B / Care Plan): `border-intelligent-500/30`, icono en `bg-intelligent-500/15 text-intelligent-400`.
- **CTA card final:** `max-w-2xl mx-auto card p-8 md:p-10 border-tech-500/30` con `.btn-primary` (WhatsApp) + `.btn-secondary` (Contacto).

---

### 4.5 Contacto (`/contact` y `/en/contact`)

- Contenedor: `relative z-10 min-h-fit md:min-h-screen flex items-center pt-40 pb-24 md:py-32` → `max-w-6xl mx-auto px-4 md:px-6 lg:px-8`.
- Header centrado (`max-w-3xl mx-auto mb-12 md:mb-16`): eyebrow + `<h1>` con `.text-gradient block` en segunda línea.
- **4 Info Cards (`grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-12 md:mb-16`):**
  - Tarjetas centradas (`p-5 md:p-6`), icono `text-4xl md:text-5xl mb-3`, título blanco, valor `text-tech-400 font-semibold break-all`, descripción `text-slate-400 text-xs md:text-sm`. Las accionables son `<a>` con `hover:border-tech-500/50 hover:shadow-glow-blue`.
- **Sección 2 columnas asimétrica (`grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12 mb-16 md:mb-20`):**
  - `lg:col-span-2`: `ContactForm.astro` (`card p-6 md:p-8 max-w-2xl mx-auto`).
    - Honeypot oculto con `.visually-hidden` (`name="website"`, `tabindex="-1"`, `autocomplete="off"`).
    - Inputs `min-h-[48px] bg-slate-700/50 border border-slate-600/60 focus:border-tech-500 rounded-lg text-white placeholder:text-slate-400 text-base`.
    - Validación al enviar y en `blur` (si el campo fue tocado), limpieza inmediata al corregir en `input`, foco automático al primer campo inválido, `aria-invalid` + `aria-describedby`.
    - Estados: `loading` (spinner), `error` (`role="alert"`), `fallback` (`role="status"` con botones `mailto:` pre-llenado + WhatsApp), `success` (`border-l-4 border-l-intelligent-500`).
  - `lg:col-span-1`: lista de perfiles sociales (`card p-4 md:p-5 flex items-start gap-4`) + banner de disponibilidad horaria (`bg-gradient-to-br from-intelligent-500/10 to-tech-500/10 border-l-4 border-l-intelligent-500`).
- **FAQ (`max-w-4xl mx-auto mb-16 md:mb-20 space-y-3`):** acordeón accesible (`aria-expanded`, `aria-controls`, `hidden`, chevron con `rotate-180 transition-transform duration-300`).
- **CTA final (`max-w-3xl mx-auto card p-6 md:p-10 bg-gradient-to-br from-tech-500/5 to-intelligent-500/5`):** botón `.btn-primary`.

---

### 4.6 Consultoría / Discovery Call (`/consultoria` y `/en/consultoria`)

- Contenedor: `max-w-4xl mx-auto px-6 pt-36 pb-24`.
- Card principal (`card p-8`): icono Calendar `text-tech-500`, título, subtítulo, fila de 3 mini KPIs (`grid md:grid-cols-3 gap-4 mb-8`, cada uno `p-4 bg-slate-800/50 rounded-lg` con dato `text-2xl font-bold text-tech-400`), formulario en grid 2 columnas + textarea, `.btn-primary w-full py-4 text-lg`, fallback `mailto:`.
- Beneficios debajo (`mt-16`, `grid md:grid-cols-2 gap-6`): 4 tarjetas `.card p-6` con icono, título y descripción.

---

## 5. Implementaciones Astro de los módulos interactivos

### 5.1 Partículas interactivas (`src/components/layout/ParticlesBg.astro`)

Usa `@tsparticles/slim` directamente sin React y persiste el canvas entre navegaciones:

```astro
<div
  id="tsparticles"
  transition:persist="particles"
  aria-hidden="true"
  class="fixed inset-0 z-0 pointer-events-none"
></div>

<script>
  import { tsParticles } from "@tsparticles/engine";
  import { loadSlim } from "@tsparticles/slim";

  const initParticles = async () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((window as any).__particlesReady) return;
    const el = document.getElementById("tsparticles");
    if (!el) return;

    (window as any).__particlesReady = true;
    await loadSlim(tsParticles);
    await tsParticles.load({
      id: "tsparticles",
      options: {
        fullScreen: { enable: false },
        fpsLimit: 60,
        detectRetina: true,
        interactivity: {
          detectsOn: "window",
          events: {
            onClick: { enable: true, mode: "push" },
            onHover: { enable: true, mode: "repulse" },
          },
          modes: {
            push: { quantity: 2 },
            repulse: { distance: 150, duration: 0.4 },
          },
        },
        particles: {
          color: { value: "#3B82F6" },
          links: {
            color: "#3B82F6",
            distance: 150,
            enable: true,
            opacity: 1,
            width: 1,
          },
          move: {
            direction: "none",
            enable: true,
            outModes: { default: "bounce" },
            random: false,
            speed: 2,
            straight: false,
          },
          number: {
            density: { enable: true },
            value: 80,
          },
          opacity: { value: 0.4 },
          shape: { type: "circle" },
          size: { value: { min: 8, max: 10 } },
        },
      },
    });
  };

  if ("requestIdleCallback" in window) {
    requestIdleCallback(initParticles, { timeout: 1200 });
  } else {
    setTimeout(initParticles, 300);
  }
</script>
```

> **Tip de rendimiento móvil:** opcionalmente reduce `number.value` a `40` cuando `window.innerWidth < 768` y desactiva `links` en dispositivos con `navigator.deviceMemory <= 2`.

### 5.2 Cortina de transición (`PageCurtain.astro` con View Transitions)

```astro
<div id="page-curtain" class="page-curtain" aria-hidden="true"></div>

<script>
  const playCurtain = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const curtain = document.getElementById("page-curtain");
    if (!curtain) return;
    curtain.classList.remove("is-animating");
    void curtain.offsetWidth; // force reflow
    curtain.classList.add("is-animating");
  };

  document.addEventListener("astro:page-load", playCurtain);
</script>
```

### 5.3 Typewriter vanilla en el Hero

```html
<div class="mb-4 sm:mb-6 text-base sm:text-lg md:text-xl font-medium text-tech-400 text-center md:text-left min-h-[32px]">
  <span
    data-typewriter
    data-phrases={JSON.stringify(phrases)}
  >{phrases[0]}</span>
</div>

<script>
  const setupTypewriters = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelectorAll<HTMLElement>("[data-typewriter]").forEach((el) => {
      if (el.dataset.bound === "true") return;
      el.dataset.bound = "true";
      const phrases: string[] = JSON.parse(el.dataset.phrases || "[]");
      if (phrases.length < 2) return;

      let pIdx = 0;
      let cIdx = phrases[0].length;
      let deleting = true;

      const tick = () => {
        if (!document.body.contains(el)) return;
        const current = phrases[pIdx];
        if (!deleting) {
          cIdx++;
          el.textContent = current.slice(0, cIdx);
          if (cIdx === current.length) {
            deleting = true;
            setTimeout(tick, 2200);
            return;
          }
          setTimeout(tick, 50);
        } else {
          cIdx--;
          el.textContent = current.slice(0, cIdx);
          if (cIdx === 0) {
            deleting = false;
            pIdx = (pIdx + 1) % phrases.length;
            setTimeout(tick, 350);
            return;
          }
          setTimeout(tick, 28);
        }
      };

      setTimeout(tick, 2200);
    });
  };

  document.addEventListener("astro:page-load", setupTypewriters);
</script>
```

### 5.4 Services Slider (`ServicesSlider.astro`)

Importa `swiper` en modo ESM vanilla e inicializa sobre `astro:page-load` (guardando una referencia o comprobando `el.swiper` para no duplicar instancias tras View Transitions):

```astro
<script>
  import Swiper from "swiper";
  import { Pagination, Autoplay } from "swiper/modules";
  import "swiper/css";
  import "swiper/css/pagination";

  const initServicesSwiper = () => {
    document.querySelectorAll<HTMLElement>(".services-swiper").forEach((el) => {
      if ((el as any).swiper) return;
      new Swiper(el, {
        modules: [Pagination, Autoplay],
        spaceBetween: 20,
        slidesPerView: 1,
        pagination: {
          el: el.querySelector(".swiper-pagination") as HTMLElement,
          clickable: true,
          dynamicBullets: true,
        },
        autoplay: {
          delay: 3800,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        },
        breakpoints: {
          640: { slidesPerView: 1, spaceBetween: 20 },
          768: { slidesPerView: 2, spaceBetween: 20 },
          1024: { slidesPerView: 3, spaceBetween: 20 },
        },
      });
    });
  };

  document.addEventListener("astro:page-load", initServicesSwiper);
</script>
```

### 5.5 Carrusel de Portfolio (`PortfolioCarousel.astro`)

El carrusel original **ya está construido sobre scroll-snap nativo y CSS `order` + `sibling-count()`**. Para portarlo a Astro:
1. Mantén exactamente el marcado ARIA (`role="region"`, `aria-roledescription="carousel"`, botones Previous/Next **antes** del track en el DOM, `tabindex="0"` en el track, `role="status" aria-live="polite"` para anunciar diapositiva, y `<nav>` de dots con `aria-current="true"`).
2. Reemplaza los `useRef`/`useCallback`/`useEffect` por un `<script>` que recorra `[data-portfolio-carousel]` en `astro:page-load` (con guard `el.dataset.bound = "true"`).
3. Conserva el fallback `if (!CSS.supports("order: sibling-count()")) track.style.setProperty("--children-count", String(slideCount));`.
4. Conserva `scrollend` + debounce fallback de `120ms` para navegadores sin soporte `scrollend`.
5. Conserva el manejo de foco cuando `prevBtn` o `nextBtn` pasan a `disabled` en carruseles de 2 imágenes (`!canLoop`).

### 5.6 Filtros de Portfolio sin React

```astro
<script>
  const initPortfolioFilters = () => {
    const group = document.querySelector("[data-filter-group]");
    if (!group || (group as HTMLElement).dataset.bound === "true") return;
    (group as HTMLElement).dataset.bound = "true";

    const buttons = group.querySelectorAll<HTMLButtonElement>("button[data-filter]");
    const cards = document.querySelectorAll<HTMLElement>("[data-project-card]");

    const activeCls = ["bg-gradient-accent", "text-white", "shadow-glow-blue"];
    const idleCls = ["bg-slate-800/80", "text-slate-300", "hover:bg-slate-700/80", "border", "border-slate-700/50"];

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filter = btn.dataset.filter || "all";
        buttons.forEach((b) => {
          const isCurrent = b === btn;
          b.setAttribute("aria-pressed", String(isCurrent));
          b.classList.remove(...(isCurrent ? idleCls : activeCls));
          b.classList.add(...(isCurrent ? activeCls : idleCls));
        });

        cards.forEach((card) => {
          const cat = card.dataset.category || "";
          const show =
            filter === "all" ||
            (filter === "saas" ? cat === "saas" || cat === "web" : cat === filter);
          card.hidden = !show;
        });
      });
    });
  };

  document.addEventListener("astro:page-load", initPortfolioFilters);
</script>
```

### 5.7 Endpoint de contacto / Estrategia estática

- **Con `output: 'static'` (Cloudflare Pages / Netlify / GitHub Pages):** usa Formspree, Web3Forms o una Cloudflare Function; si el endpoint no está configurado o falla la red, **muestra siempre el panel `fallbackMailto`** con enlaces pre-llenados de email y WhatsApp.
- **Con SSR adapter (`@astrojs/netlify`, `@astrojs/cloudflare`, `@astrojs/node`):** crea `src/pages/api/contact.ts` exportando `POST: APIRoute` con la misma lógica: honeypot `website`, validación regex de email, soporte `CONTACT_WEBHOOK_URL` o `RESEND_API_KEY` (`https://api.resend.com/emails`) y respuesta `{ ok: false, fallbackMailto: true }` si falta proveedor.

---

## 6. Configuración Astro `i18n`

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://tu-dominio.com",
  output: "static",
  i18n: {
    defaultLocale: "es",
    locales: ["es", "en"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
```

- Con `prefixDefaultLocale: false`, las rutas quedan idénticas al original (`/`, `/portfolio`, `/services`, `/contact`, `/consultoria`) y su equivalente en inglés vive en `/en/`, `/en/portfolio`, `/en/services`, `/en/contact`, `/en/consultoria`.
- Incluye `<link rel="alternate" hreflang="es" ... />` y `<link rel="alternate" hreflang="en" ... />` en `BaseLayout.astro`.

---

## 7. Checklist de QA y accesibilidad antes de entregar

- [ ] **Visual / Tokens:** fondo `#0A0E27`, tarjetas `slate-800/50` con `backdrop-blur-sm` y borde `slate-700/50`, gradientes `#3B82F6 → #2563EB` (botones), `#60A5FA → #34D399` (texto) y `#10B981 → #059669` (éxito/B2B).
- [ ] **Responsive:** probado en `375px` (móvil con `MobileNavbar` flotante inferior sin tapar botones finales gracias a `pb-24`), `768px` (transición a pill nav en Header + 2 columnas) y `1280px+`.
- [ ] **Accesibilidad:** skip link funcional, `focus-visible` azul `#60a5fa`, `aria-current="page"`, `aria-pressed` en filtros, `aria-expanded`/`aria-controls` en FAQ, `aria-invalid`/`aria-describedby` en formularios, `min-h-[44px]`/`48px` en controles táctiles.
- [ ] **Movimiento reducido:** `prefers-reduced-motion: reduce` desactiva partículas, cortina, typewriter y animaciones de entrada.
- [ ] **View Transitions:** todos los `<script>` se inicializan en `astro:page-load` y protegen contra doble-binding (`dataset.bound` / `el.swiper`); `ParticlesBg` conserva `transition:persist`.
- [ ] **Seguridad/Honeypot:** campo `website` oculto con `.visually-hidden`, `rel="noopener noreferrer"` en enlaces `target="_blank"`, y sin datos personales hardcodeados del repo de referencia.
- [ ] **Build limpio:** `ASTRO_TELEMETRY_DISABLED=1 npm run build` sin errores de TypeScript ni Astro, imágenes generadas en WebP/AVIF con dimensiones explícitas (CLS ≈ 0).

---

## 8. Antipatrones a evitar

- ❌ Instalar `@astrojs/react` + `framer-motion` + `react-type-animation` solo para animaciones o tabs simples.
- ❌ Dejar `CornerAvatar` o `CircleDecor` sin `pointer-events-none` (bloquean clics en viewports medianos).
- ❌ Inicializar Swiper/tsParticles únicamente en `DOMContentLoaded` cuando `<ClientRouter />` está activo (dejan de funcionar tras navegar).
- ❌ Omitir el estado `fallbackMailto` en formularios estáticos.
- ❌ Copiar nombres, correos, teléfonos o proyectos de `mircodev-web` al proyecto del usuario.
