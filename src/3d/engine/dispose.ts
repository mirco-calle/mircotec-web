import { ShaderMaterial, Texture } from 'three';
import type { BufferGeometry, InstancedMesh, Material, Object3D } from 'three';

interface Renderable extends Object3D {
  geometry: BufferGeometry;
  material: Material | Material[];
}

const isRenderable = (o: Object3D): o is Renderable =>
  'geometry' in o && 'material' in o;

export function disposeMaterial(m: Material): void {
  for (const v of Object.values(m as unknown as Record<string, unknown>)) {
    if (v instanceof Texture) v.dispose();
  }
  if (m instanceof ShaderMaterial) {
    for (const u of Object.values(m.uniforms)) {
      if (u?.value instanceof Texture) u.value.dispose();
    }
  }
  m.dispose();
}

export function disposeObject(root: Object3D): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();

  root.traverse((o) => {
    if (!isRenderable(o)) return;
    geometries.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) materials.add(m);
    if ((o as InstancedMesh).isInstancedMesh) {
      (o as InstancedMesh).dispose();
    }
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) disposeMaterial(m);
  root.clear();
}
