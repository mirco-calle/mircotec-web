export type RenderTier = 'high' | 'mid' | 'low' | 'poster';
export type WebGLProbeResult = 'hardware' | 'software' | 'none';

export interface TierReport {
  tier: RenderTier;
  webgl: WebGLProbeResult;
  reason: string;
}

interface NavigatorWithDeviceHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export function probeWebGL2(): WebGLProbeResult {
  if (typeof document === 'undefined') return 'none';

  const canvas = document.createElement('canvas');

  const hardwareCtx = canvas.getContext('webgl2', {
    failIfMajorPerformanceCaveat: true,
  });
  if (hardwareCtx) {
    hardwareCtx.getExtension('WEBGL_lose_context')?.loseContext();
    return 'hardware';
  }

  const softwareCtx = canvas.getContext('webgl2');
  if (softwareCtx) {
    softwareCtx.getExtension('WEBGL_lose_context')?.loseContext();
    return 'software';
  }

  return 'none';
}

export function detectTier(): TierReport {
  if (typeof window === 'undefined') {
    return { tier: 'poster', webgl: 'none', reason: 'ssr' };
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { tier: 'poster', webgl: 'none', reason: 'prefers-reduced-motion' };
  }

  const nav = navigator as NavigatorWithDeviceHints;
  if (nav.connection?.saveData) {
    return { tier: 'poster', webgl: 'none', reason: 'save-data' };
  }

  const effectiveType = nav.connection?.effectiveType;
  if (effectiveType === '2g' || effectiveType === '3g' || effectiveType === 'slow-2g') {
    return { tier: 'poster', webgl: 'none', reason: `network-${effectiveType}` };
  }

  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  if (cores <= 2 || memory <= 2) {
    return { tier: 'poster', webgl: 'none', reason: 'low-device-resources' };
  }

  const webgl = probeWebGL2();
  if (webgl === 'none') {
    return { tier: 'poster', webgl, reason: 'no-webgl2' };
  }

  if (webgl === 'software') {
    return { tier: 'low', webgl, reason: 'webgl2-software-fallback' };
  }

  if (cores >= 8 && memory >= 8) {
    return { tier: 'high', webgl, reason: 'capable-hardware' };
  }

  return { tier: 'mid', webgl, reason: 'standard-hardware' };
}
