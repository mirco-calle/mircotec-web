import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const ROOT = process.cwd();
const INPUT_DIR = path.join(ROOT, 'assets', 'blender');
const OUTPUT_DIR = path.join(ROOT, 'public', 'models');

const NAME_PATTERN = /^(SM|INT|COL|ANC|CAM|FX|GRP)_[A-Z][A-Za-z0-9]*(_\d{2})?$/;

/**
 * Normalizes node names to the strict SM_/INT_/GRP_ pattern while preserving
 * animation bindings by mutating Node objects directly.
 * Structural engineering GLBs use COL_ for concrete columns, so we prefix them
 * with SM_Col... to prevent them from being mistaken for physics colliders.
 */
function toValidNodeName(rawName, index, usedNames) {
  const original = rawName || `Node${index}`;
  let candidate;

  if (/^(ZAP|COL|VIG|LOS|MUR|ESC|APO)_/i.test(original)) {
    const compact = original
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join('');
    candidate = `SM_${compact}`;
  } else {
    const cleaned = original.replace(/[^A-Za-z0-9_]/g, '').replace(/^_+/, '');
    if (NAME_PATTERN.test(cleaned) && !/^COL_/i.test(cleaned)) {
      candidate = cleaned;
    } else {
      const base = cleaned
        .replace(/^(sm|int|col|anc|cam|fx|grp)_/i, '')
        .replace(/[^A-Za-z0-9]/g, '');
      const capitalized = base
        ? base.charAt(0).toUpperCase() + base.slice(1)
        : `Node${index}`;
      candidate = `SM_${capitalized}`;
    }
  }

  let finalName = candidate;
  let suffix = 1;
  while (usedNames.has(finalName)) {
    finalName = `${candidate}${String(suffix).padStart(2, '0')}`;
    suffix += 1;
  }
  usedNames.add(finalName);
  return finalName;
}

async function optimizeVariant(io, inputPath, outputPath, opts) {
  const doc = await io.read(inputPath);
  const root = doc.getRoot();

  // Remove residual cameras before pruning
  for (const camera of root.listCameras()) {
    camera.dispose();
  }

  // Normalize node names while keeping object references intact
  const usedNames = new Set();
  let idx = 0;
  for (const node of root.listNodes()) {
    idx += 1;
    node.setName(toValidNodeName(node.getName(), idx, usedNames));
  }

  // Remove duplicate images/accessors/materials, drop redundant linear keyframes,
  // and compress oversized PNG textures to WebP.
  await doc.transform(
    dedup(),
    resample({ tolerance: opts.resampleTolerance }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [opts.textureSize, opts.textureSize],
      quality: opts.textureQuality,
    }),
    prune(),
  );

  // Convert un-textured PBR double-sided metallic=0 materials cleanly if needed;
  // leave material data intact for Three.js loader.
  await io.write(outputPath, doc);
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  let entries = [];
  try {
    entries = await fs.readdir(INPUT_DIR, { withFileTypes: true });
  } catch {
    console.log('[glb:optimize] No existe assets/blender/ todavía. Nada que optimizar.');
    return;
  }

  const glbFiles = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.glb'))
    .map((entry) => entry.name)
    .sort();

  if (glbFiles.length === 0) {
    console.log('[glb:optimize] No hay archivos .glb en assets/blender/.');
    return;
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

  for (const file of glbFiles) {
    const baseName = path.basename(file, path.extname(file));
    const inputPath = path.join(INPUT_DIR, file);
    const highOut = path.join(OUTPUT_DIR, `${baseName}.v1.glb`);
    const lowOut = path.join(OUTPUT_DIR, `${baseName}.v1.low.glb`);

    const srcStat = await fs.stat(inputPath);

    await optimizeVariant(io, inputPath, highOut, {
      textureSize: 1024,
      textureQuality: 78,
      resampleTolerance: 0.0005,
    });

    await optimizeVariant(io, inputPath, lowOut, {
      textureSize: 512,
      textureQuality: 70,
      resampleTolerance: 0.002,
    });

    const highStat = await fs.stat(highOut);
    const lowStat = await fs.stat(lowOut);

    console.log(
      `[glb:optimize] OK ${file} (${(srcStat.size / 1024 / 1024).toFixed(2)} MB) -> ` +
        `${path.basename(highOut)} (${(highStat.size / 1024).toFixed(1)} KB), ` +
        `${path.basename(lowOut)} (${(lowStat.size / 1024).toFixed(1)} KB)`,
    );
  }
}

main().catch((err) => {
  console.error('[glb:optimize] Error:', err);
  process.exit(1);
});
