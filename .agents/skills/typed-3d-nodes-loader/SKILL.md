---
name: typed-3d-nodes-loader
description: "Carga GLB en Three.js con nodos del Outliner tipados en compilación: genera uniones de nombres desde el GLB, valida en runtime que existan, mapea prefijos (SM_, INT_, COL_, ANC_, CAM_, FX_) a tipos Three.js, convierte mallas horneadas a MeshBasicMaterial, lee custom properties de Blender como userData tipado y configura Meshopt/Draco/KTX2. Actívala al cargar o consumir un GLB, acceder a nodos por nombre, añadir interactividad sobre objetos del modelo o cuando falle getObjectByName. NO la uses para exportar u optimizar el GLB (blender-to-glb-pipeline) ni para el loop de render (threejs-vanilla-ts-engine)."
---

## Propósito y alcance

Elimina los strings mágicos: cada nodo del GLB es una unión de literales verificada por el compilador y por una aserción de arranque.

- **Entradas:** `assets/export/<escena>.raw.glb` (para generar tipos), `public/models/<escena>.v<N>[.low].glb` (para cargar), `WebGLRenderer`.
- **Salidas:** `src/3d/generated/<escena>.nodes.ts`, `src/3d/loaders/{AssetLoader.ts,nodes.ts}`, `scripts/gen-node-types.mjs`.

## Reglas de ingeniería innegociables

- Los nombres de nodo salen del GLB mediante generación de código; prohibido escribirlos a mano o duplicarlos.
- Todo acceso es `assets.get('SM_Floor')` con `K extends NodeName`. `getObjectByName(string)` suelto está prohibido fuera de `SceneAssets`.
- La carga falla con error explícito si falta algún nodo esperado (en DEV lanza; en producción el host cae al poster).
- Tipos por prefijo: `SM_|INT_|FX_|COL_` → `Mesh`; `GRP_` → `Group`; `ANC_|CAM_` → `Object3D`. Requiere 1 primitiva por mesh (garantizado por el pipeline).
- Meshopt siempre registrado (`MeshoptDecoder`, ~8 KB). `DRACOLoader` y `KTX2Loader` solo con opción explícita y decodificadores servidos desde `public/draco/` y `public/basis/` (self-hosted, nunca CDN).
- `COL_*` se oculta (`visible = false`) en carga. `SM_*` e `INT_*` horneados pasan a `MeshBasicMaterial` con el mapa base; el material original se libera.
- `userData` de Blender se lee con type guards (`readExtras`), nunca con casts directos.
- Reutilizar una única instancia de `GLTFLoader` por sesión; `dispose()` del loader libera workers de Draco/KTX2.
- Cargar el GLB con URL versionada e inmutable; la variante `.low.glb` se deriva del nombre.

## Flujo de trabajo paso a paso

1. Tras exportar el GLB: `npm run glb:types` genera `src/3d/generated/<escena>.nodes.ts`. Commitear el archivo generado.
2. Si el GLB usará Draco o KTX2, copiar decodificadores desde `node_modules/three/examples/jsm/libs/`:
   ```bash
   node -e "require('fs').cpSync('node_modules/three/examples/jsm/libs/draco/gltf','public/draco',{recursive:true})"
   node -e "require('fs').cpSync('node_modules/three/examples/jsm/libs/basis','public/basis',{recursive:true})"
   ```
   Añadirlos a `predev`/`prebuild` de `package.json`.
3. Instanciar `AssetLoader(renderer, opts)` dentro de la sesión (nunca a nivel de módulo).
4. `const assets = await loader.load(url, HERO_NODES)`; añadir `assets.root` a `engine.scene`.
5. Consumir nodos con `assets.get(...)`; para interactividad, `assets.meshes('INT_')` alimenta el raycaster.
6. Al cerrar la sesión: `assets.dispose()` y `loader.dispose()` antes de `engine.dispose()`.
7. Si el GLB cambia, regenerar tipos y ejecutar `npx astro check`: los nodos eliminados o renombrados deben fallar en compilación.

## Convenciones de código y arquitectura

`scripts/gen-node-types.mjs`:
```js
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) { console.error('Uso: gen-node-types.mjs <raw.glb> <salida.ts>'); process.exit(1); }

const NAME_RE = /^(SM|INT|COL|ANC|CAM|FX|GRP)_[A-Z][A-Za-z0-9]*(_\d{2})?$/;
const base = basename(input).split('.')[0];
const constName = `${base.toUpperCase()}_NODES`;
const typeName = `${base.replace(/(^|[-_])(\w)/g, (_, __, c) => c.toUpperCase())}Node`;

const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(input);
const names = doc.getRoot().listNodes().map((n) => n.getName()).filter(Boolean);
const invalid = names.filter((n) => !NAME_RE.test(n));
const dupes = names.filter((n, i) => names.indexOf(n) !== i);
if (invalid.length || dupes.length) {
  console.error('✗ Inválidos:', invalid, 'Duplicados:', dupes);
  process.exit(1);
}
const sorted = [...names].sort();
mkdirSync(dirname(output), { recursive: true });
writeFileSync(
  output,
  `// AUTO-GENERADO por scripts/gen-node-types.mjs — NO EDITAR\n` +
  `export const ${constName} = ${JSON.stringify(sorted, null, 2)} as const;\n` +
  `export type ${typeName} = (typeof ${constName})[number];\n`,
);
console.log(`✓ ${sorted.length} nodos → ${output}`);
```

`src/3d/loaders/nodes.ts`:
```ts
import { Mesh } from 'three';
import type { Group, Object3D } from 'three';
import { disposeObject } from '../engine/dispose';
import type { Disposable } from '../engine/types';

export type NodeOf<N extends string> =
  N extends `${'SM' | 'INT' | 'FX' | 'COL'}_${string}` ? Mesh :
  N extends `GRP_${string}` ? Group :
  Object3D;

export interface NodeExtras {
  cta?: 'whatsapp' | 'call' | 'contact';
  label?: string;
  collider?: 'box' | 'hull';
}

export function readExtras(o: Object3D): NodeExtras {
  const u = o.userData as Record<string, unknown>;
  const out: NodeExtras = {};
  const cta = u['cta'];
  if (cta === 'whatsapp' || cta === 'call' || cta === 'contact') out.cta = cta;
  if (typeof u['label'] === 'string') out.label = u['label'];
  const collider = u['collider'];
  if (collider === 'box' || collider === 'hull') out.collider = collider;
  return out;
}

export class SceneAssets<N extends string> implements Disposable {
  private readonly index = new Map<string, Object3D>();

  constructor(readonly root: Group, expected: readonly N[]) {
    root.traverse((o) => { if (o.name) this.index.set(o.name, o); });
    const missing = expected.filter((n) => !this.index.has(n));
    if (missing.length) throw new Error(`GLB sin los nodos esperados: ${missing.join(', ')}`);
  }

  get<K extends N>(name: K): NodeOf<K> {
    return this.index.get(name) as unknown as NodeOf<K>; // invariante verificada en el constructor
  }

  meshes(...prefixes: string[]): Mesh[] {
    const out: Mesh[] = [];
    this.root.traverse((o) => {
      if (o instanceof Mesh && prefixes.some((p) => o.name.startsWith(p))) out.push(o);
    });
    return out;
  }

  dispose(): void { disposeObject(this.root); this.index.clear(); }
}
```

`src/3d/loaders/AssetLoader.ts`:
```ts
import { Mesh, MeshBasicMaterial } from 'three';
import type { MeshStandardMaterial, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { Disposable } from '../engine/types';
import { SceneAssets } from './nodes';

export interface AssetLoaderOptions { draco?: boolean; ktx2?: boolean }

function toBaked(mesh: Mesh): void {
  const src = mesh.material as MeshStandardMaterial;
  mesh.material = new MeshBasicMaterial({
    map: src.map,
    side: src.side,
    transparent: src.transparent,
    alphaTest: src.alphaTest,
  });
  src.dispose(); // la textura se conserva: la usa el material nuevo
}

export class AssetLoader implements Disposable {
  private readonly gltf = new GLTFLoader();
  private readonly draco: DRACOLoader | null;
  private readonly ktx2: KTX2Loader | null;

  constructor(renderer: WebGLRenderer, opts: AssetLoaderOptions = {}) {
    this.gltf.setMeshoptDecoder(MeshoptDecoder);
    this.draco = opts.draco ? new DRACOLoader().setDecoderPath('/draco/') : null;
    this.ktx2 = opts.ktx2 ? new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer) : null;
    if (this.draco) this.gltf.setDRACOLoader(this.draco);
    if (this.ktx2) this.gltf.setKTX2Loader(this.ktx2);
  }

  async load<N extends string>(url: string, expected: readonly N[]): Promise<SceneAssets<N>> {
    const gltf = await this.gltf.loadAsync(url);
    const assets = new SceneAssets<N>(gltf.scene, expected);
    assets.root.traverse((o) => { if (o.name.startsWith('COL_')) o.visible = false; });
    for (const m of assets.meshes('SM_', 'INT_')) toBaked(m);
    return assets;
  }

  dispose(): void { this.draco?.dispose(); this.ktx2?.dispose(); }
}
```

Uso:
```ts
import { HERO_NODES } from '../generated/hero.nodes';
const assets = await loader.load('/models/hero.v1.glb', HERO_NODES);
const door = assets.get('INT_Door');   // Mesh
const anchor = assets.get('ANC_Hero'); // Object3D
// assets.get('INT_Puerta')            // error de compilación
```

## Antipatrones prohibidos

- Strings de nombre escritos a mano o `getObjectByName('algo')` fuera de `SceneAssets`.
- Casts `as Mesh` dispersos; `any`; `userData.cta as string` sin type guard.
- Nombres de Blender con `.001`, espacios o acentos (Three los sanea y el tipo deja de coincidir).
- Instanciar `GLTFLoader`/`DRACOLoader` por cada carga o a nivel de módulo (se ejecutan en el bundle inicial).
- Decodificadores Draco/Basis desde CDN o rutas absolutas externas.
- Mantener `MeshStandardMaterial` en escenas horneadas; dejar `COL_*` visibles.
- Ignorar nodos faltantes con `?.` en lugar de fallar al cargar.
- Editar a mano `*.generated.ts` o no commitearlo tras regenerar.
- Cargar GLB sin `await` de verificación antes de añadirlo a la escena.
- No llamar `loader.dispose()` (workers huérfanos).

## Checklist de validación (Definition of Done)

- [ ] `npm run glb:types` genera `src/3d/generated/<escena>.nodes.ts` sin nombres inválidos ni duplicados.
- [ ] `npx astro check` falla si se referencia un nodo inexistente (probado con un nombre falso, luego revertido).
- [ ] La carga lanza un error con la lista de nodos faltantes cuando se elimina uno del GLB (probado en DEV).
- [ ] `grep -rn "getObjectByName" src/` solo aparece dentro de `nodes.ts` (o ninguno).
- [ ] Los `COL_*` tienen `visible === false`; los `SM_*`/`INT_*` son `MeshBasicMaterial`.
- [ ] `readExtras` devuelve `{}` ante `userData` vacío o con valores inválidos (sin excepciones).
- [ ] `renderer.info.memory.textures` = 0 tras `assets.dispose()` + `engine.dispose()`.
- [ ] Draco/KTX2 solo habilitados si el GLB los usa; `public/draco/` y `public/basis/` ausentes en caso contrario.
- [ ] El chunk del loader no aparece en el JS inicial (`check-bundle.mjs`).
