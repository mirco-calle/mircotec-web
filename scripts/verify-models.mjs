import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const ROOT = process.cwd();
const MODELS_DIR = path.join(ROOT, 'public', 'models');

const MAX_BYTES = 2.0 * 1024 * 1024;
const MAX_TRIS_HIGH = 60_000;
const MAX_TRIS_LOW = 25_000;
const NAME_PATTERN = /^(SM|INT|COL|ANC|CAM|FX|GRP)_[A-Z][A-Za-z0-9]*(_\d{2})?$/;

function countTriangles(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      if (indices) {
        tris += indices.getCount() / 3;
      } else {
        const position = prim.getAttribute('POSITION');
        if (position) tris += position.getCount() / 3;
      }
    }
  }
  return Math.round(tris);
}

async function main() {
  let entries = [];
  try {
    entries = await fs.readdir(MODELS_DIR, { withFileTypes: true });
  } catch {
    console.log('[glb:verify] No existe public/models/ todavía. 0 modelos por validar.');
    return;
  }

  const glbFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.glb'))
    .map((entry) => entry.name)
    .sort();

  if (glbFiles.length === 0) {
    console.log('[glb:verify] No hay archivos .glb en public/models/. 0 modelos por validar.');
    return;
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const errors = [];

  for (const file of glbFiles) {
    const filePath = path.join(MODELS_DIR, file);
    const stat = await fs.stat(filePath);
    const isLow = file.endsWith('.low.glb');
    const maxTris = isLow ? MAX_TRIS_LOW : MAX_TRIS_HIGH;

    if (stat.size > MAX_BYTES) {
      errors.push(`${file}: pesa ${(stat.size / 1024 / 1024).toFixed(2)} MB (> ${(MAX_BYTES / 1024 / 1024).toFixed(2)} MB)`);
    }

    const doc = await io.read(filePath);
    const root = doc.getRoot();
    const tris = countTriangles(doc);

    if (tris > maxTris) {
      errors.push(`${file}: ${tris} tris (> ${maxTris})`);
    }
    if (root.listCameras().length > 0) {
      errors.push(`${file}: contiene ${root.listCameras().length} cámara(s)`);
    }

    for (const node of root.listNodes()) {
      const name = node.getName();
      if (name && !NAME_PATTERN.test(name)) {
        errors.push(`${file}: nombre de nodo inválido "${name}"`);
      }
    }

    console.log(
      `[glb:verify] ${file}: ${(stat.size / 1024).toFixed(1)} KB, ${tris} tris, ` +
        `${root.listNodes().length} nodos, ${root.listAnimations().length} anims`,
    );
  }

  if (errors.length > 0) {
    console.error('[glb:verify] Falló la validación:');
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }

  console.log('[glb:verify] Todos los modelos cumplen el presupuesto.');
}

main().catch((err) => {
  console.error('[glb:verify] Error:', err);
  process.exit(1);
});
