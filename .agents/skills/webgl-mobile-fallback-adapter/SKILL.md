---
name: webgl-mobile-fallback-adapter
description: "Adaptador de calidad y fallback para WebGL: detecta el tier del dispositivo (poster, low, mid, high) con señales baratas (WebGL2 real, deviceMemory, hardwareConcurrency, pointer coarse, saveData, effectiveType, prefers-reduced-motion), define la configuración por tier, degrada en vivo si los FPS caen, gestiona context lost y garantiza que los móviles de gama baja reciban solo el poster. Actívala al decidir qué carga cada dispositivo, al añadir efectos o físicas que dependan de la potencia, o ante quejas de lentitud, calor o batería en móvil. NO la uses para el diseño del poster o del canvas diferido (deferred-canvas-hydration) ni para optimizar el GLB (blender-to-glb-pipeline)."
---

## Propósito y alcance

Decide, antes de descargar nada 3D, cuánto 3D merece cada dispositivo, y lo corrige en vivo si el rendimiento real no acompaña.

- **Entradas:** señales del navegador, `QualityTier` solicitado, métricas de frame en ejecución.
- **Salidas:** `src/3d/capability/{tiers.ts,detectTier.ts,PerformanceGuard.ts}`, política de degradación y override para QA.

## Reglas de ingeniería innegociables

- Cuatro tiers: `poster` (sin 3D), `low`, `mid`, `high`. En duda, elegir el inferior.
- La detección es síncrona, sin importar `three` y ≤ 1.5 KB gzip. Corre antes de cualquier `import()` del motor.
- La sonda de WebGL2 usa `failIfMajorPerformanceCaveat: true` (rechaza renderizado por software) y libera su contexto con `WEBGL_lose_context.loseContext()`.
- `navigator.deviceMemory` solo existe en Chromium (tope 8): `undefined` no es «poco». Safari/Firefox se clasifican por núcleos y puntero.
- Poster obligatorio si: `prefers-reduced-motion: reduce`, `saveData`, `effectiveType` ∈ {`slow-2g`,`2g`,`3g`}, sin WebGL2 real, `deviceMemory ≤ 2` o `hardwareConcurrency ≤ 2`.
- Configuración por tier (única fuente de verdad, ver tabla en sección 5). Ningún componente decide DPR, efectos ni físicas por su cuenta.
- Tier `low`: render bajo demanda, DPR 1, sin antialias, sin shaders personalizados, GLB `.low.glb` (≤ 1024 px de textura).
- Degradación en vivo: tras 30 frames de calentamiento, medir ventanas de 90 frames; si el promedio supera 22 ms, bajar un tier (`high→mid→low→poster`). Una bajada se recuerda en `sessionStorage` (`try/catch`) y nunca se vuelve a subir en la sesión.
- `webglcontextlost` ⇒ `preventDefault()`, destruir la sesión y mostrar el poster (`data-state="fallback"`). No reintentar automáticamente.
- El override `?tier=` solo existe con `import.meta.env.DEV` o `PUBLIC_QA === '1'`. Nunca en producción.
- El poster fallback debe ser una experiencia completa: mismo contenido, mismos CTA, mismo encuadre.

## Flujo de trabajo paso a paso

1. Crear `tiers.ts` con la tabla de configuración y `detectTier.ts` con la lógica de la sección 5.
2. Hacer que `scene-canvas.ts` llame `detectTier()` antes de importar el motor (ya definido en deferred-canvas-hydration).
3. Pasar `TIERS[tier]` al `Engine`; decisiones de efectos, físicas, DPR y variante de modelo leen solo ese objeto.
4. En tier continuo, registrar `PerformanceGuard` con `engine.add()`. Su callback aplica el tier inferior:
   - bajar DPR: `renderer.setPixelRatio(Math.min(devicePixelRatio, TIERS[next].maxDpr))` y volver a llamar `resize`;
   - quitar el pipeline: `engine.setPipeline(null)`;
   - detener físicas y shaders personalizados si el nuevo tier no los permite;
   - si el siguiente es `poster`: llamar `onFallback()` del host.
5. Guardar la bajada en `sessionStorage` (clave `3d-tier-cap`) y leerla en `detectTier()`.
6. Probar la matriz de tiers con `?tier=` en una build con `PUBLIC_QA=1`, y con emulación (CPU 6×, Slow 4G, `--disable-3d-apis`).
7. Verificar en un móvil Android de gama baja/media y en un iPhone real: temperatura, batería y FPS durante 60 s.

## Convenciones de código y arquitectura

`src/3d/capability/tiers.ts`:
```ts
export type Tier = 'poster' | 'low' | 'mid' | 'high';
export type ActiveTier = Exclude<Tier, 'poster'>;

export interface QualityTier {
  name: ActiveTier;
  maxDpr: number;
  antialias: boolean;
  postprocessing: boolean;
  physics: boolean;
  customShaders: boolean;
  renderMode: 'continuous' | 'on-demand';
  modelSuffix: '' | '.low';
}

export const TIERS: Readonly<Record<ActiveTier, QualityTier>> = {
  high: { name: 'high', maxDpr: 1.5, antialias: false, postprocessing: true, physics: true, customShaders: true, renderMode: 'continuous', modelSuffix: '' },
  mid: { name: 'mid', maxDpr: 1.5, antialias: true, postprocessing: false, physics: false, customShaders: true, renderMode: 'continuous', modelSuffix: '' },
  low: { name: 'low', maxDpr: 1, antialias: false, postprocessing: false, physics: false, customShaders: false, renderMode: 'on-demand', modelSuffix: '.low' },
};

export const LOWER: Readonly<Record<Tier, Tier>> = { high: 'mid', mid: 'low', low: 'poster', poster: 'poster' };
```

`src/3d/capability/detectTier.ts`:
```ts
import type { Tier } from './tiers';
export type { Tier } from './tiers';

interface NavLike extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

const CAP_KEY = '3d-tier-cap';
const ORDER: readonly Tier[] = ['poster', 'low', 'mid', 'high'];

function hasWebGL2(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return true;
}

function forced(): Tier | null {
  if (!import.meta.env.DEV && import.meta.env.PUBLIC_QA !== '1') return null;
  const t = new URLSearchParams(location.search).get('tier');
  return t === 'poster' || t === 'low' || t === 'mid' || t === 'high' ? t : null;
}

function capped(tier: Tier): Tier {
  try {
    const cap = sessionStorage.getItem(CAP_KEY) as Tier | null;
    return cap && ORDER.indexOf(cap) < ORDER.indexOf(tier) ? cap : tier;
  } catch { return tier; }
}

export function persistDowngrade(tier: Tier): void {
  try { sessionStorage.setItem(CAP_KEY, tier); } catch { /* almacenamiento bloqueado */ }
}

export function detectTier(): Tier {
  const f = forced();
  if (f) return f;
  const nav = navigator as NavLike;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'poster';
  if (nav.connection?.saveData) return 'poster';
  if (['slow-2g', '2g', '3g'].includes(nav.connection?.effectiveType ?? '')) return 'poster';
  if (!hasWebGL2()) return 'poster';

  const mem = nav.deviceMemory;
  const cores = navigator.hardwareConcurrency || 4;
  if ((mem !== undefined && mem <= 2) || cores <= 2) return 'poster';

  const coarse = matchMedia('(pointer: coarse)').matches;
  let tier: Tier;
  if (coarse || (mem !== undefined && mem <= 4) || cores <= 4) tier = 'low';
  else if (cores >= 8 && (mem === undefined || mem >= 8)) tier = 'high';
  else tier = 'mid';
  return capped(tier);
}
```

`src/3d/capability/PerformanceGuard.ts`:
```ts
import type { Updatable } from '../engine/types';

export class PerformanceGuard implements Updatable {
  private frames = 0;
  private acc = 0;

  constructor(
    private readonly onSlow: () => void,
    private readonly warmup = 30,
    private readonly window = 90,
    private readonly maxMs = 22,
  ) {}

  update(dt: number): void {
    if (++this.frames <= this.warmup) return;
    this.acc += dt * 1000;
    if (this.frames - this.warmup < this.window) return;
    const avg = this.acc / this.window;
    this.acc = 0;
    this.frames = this.warmup;
    if (avg > this.maxMs) this.onSlow();
  }
}
```
Solo en modo `continuous`; en `on-demand` los frames son irregulares y el guard no se registra.

Tabla de decisión:

| Tier | Señales | DPR | Efectos | Físicas | Modelo | Render |
|---|---|---|---|---|---|---|
| poster | reduced-motion, saveData, ≤ 3g, sin WebGL2 real, ≤ 2 GB / ≤ 2 núcleos | — | — | — | ninguno | — |
| low | puntero táctil, ≤ 4 GB o ≤ 4 núcleos | 1 | ninguno | no | `.low.glb` | bajo demanda |
| mid | resto de escritorios | 1.5 | shaders de material | no | `.glb` | continuo |
| high | ≥ 8 núcleos y (≥ 8 GB o desconocido), puntero fino | 1.5 | + postprocesado | tras interacción | `.glb` | continuo |

## Antipatrones prohibidos

- Detectar por `navigator.userAgent` o por listas de modelos de dispositivo.
- Tratar `deviceMemory === undefined` como memoria baja, o confiar en `UNMASKED_RENDERER` (los navegadores lo enmascaran).
- Sonda de WebGL sin `loseContext()` (agota el límite de contextos) o sin `failIfMajorPerformanceCaveat`.
- Importar `three` antes de decidir el tier.
- Decidir DPR, efectos o físicas fuera de `TIERS`.
- Subir de tier durante la sesión («flapping») o degradar sin persistir.
- Reintentar crear el contexto en bucle tras `webglcontextlost`.
- Dejar el override `?tier=` accesible en producción.
- Servir el poster fallback como imagen distinta, sin CTA o con otro encuadre.
- Probar solo en escritorio con DevTools y declarar «móvil OK».

## Checklist de validación (Definition of Done)

- [ ] Matriz probada con `?tier=poster|low|mid|high`: cada tier carga solo lo que su fila permite (verificado en Network).
- [ ] Tier `poster` (reduced-motion, saveData, `--disable-3d-apis`, 3g emulado): 0 bytes 3D descargados y `data-state="poster"`.
- [ ] `detectTier.ts` ≤ 1.5 KB gzip y sin import de `three`.
- [ ] Con CPU 6× más lenta, el tier baja de forma automática en ≤ 5 s y queda registrado en `sessionStorage`.
- [ ] `webglcontextlost` simulado: poster visible, sin errores, sin reintentos.
- [ ] Android gama media real: ≥ 30 fps sostenidos en `low`/`mid` y sin calentamiento perceptible tras 60 s.
- [ ] iPhone real: carga correcta, sin recarga forzada por memoria de la pestaña, en `low`.
- [ ] En producción, `?tier=high` no tiene efecto (build sin `PUBLIC_QA`).
