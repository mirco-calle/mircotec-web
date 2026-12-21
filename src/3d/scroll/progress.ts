export interface ScrollState {
  progress: number;
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function computeDomProgress(root: HTMLElement): number {
  const rect = root.getBoundingClientRect();
  const total = rect.height;
  if (total <= 0) return 0;
  return clamp01(-rect.top / total);
}
