import { useEffect, useRef } from 'react';

function tokenColor(token, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim() || fallback;
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const context = probe.getContext('2d');
  if (!context) return 0x000000;
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  return (r << 16) | (g << 8) | b;
}

export function VantaNetBackdrop({ className = '' }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let cancelled = false;
    let effect;

    (async () => {
      try {
        const [{ default: NET }, THREE] = await Promise.all([
          import('vanta/dist/vanta.net.min'),
          import('three'),
        ]);
        if (cancelled) return;

        const compact = window.innerWidth < 768;
        effect = NET({
          el: host,
          THREE,
          mouseControls: false,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1,
          scaleMobile: 1,
          color: tokenColor('--color-success-bg', '#ede9fe'),
          backgroundColor: tokenColor('--color-ink', '#171427'),
          points: compact ? 6 : 9,
          maxDistance: compact ? 18 : 22,
          spacing: compact ? 24 : 18,
          showDots: true,
        });
      } catch {
        // Gradient fallback stays visible.
      }
    })();

    return () => {
      cancelled = true;
      effect?.destroy();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-ink via-primary-deep to-primary [&>canvas]:h-full [&>canvas]:w-full ${className}`}
    />
  );
}
