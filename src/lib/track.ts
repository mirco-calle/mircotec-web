declare global {
  interface Window {
    plausible?: (event: string) => void;
    gtag?: (command: 'event', name: string) => void;
  }
}

document.addEventListener(
  'click',
  (e) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('[data-track]');
    const name = el?.dataset['track'];
    if (!name) return;
    window.plausible?.(name);
    window.gtag?.('event', name);
  },
  { passive: true },
);

export {};
