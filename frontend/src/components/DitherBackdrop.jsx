import { useEffect, useRef } from 'react';

const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((value) => (value + 0.5) / 16));

const RAMP_TOKENS = [
  '--color-ink',
  '--color-primary-deep',
  '--color-primary',
  '--color-success-bg',
  '--color-surface',
];

export function DitherBackdrop({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return undefined;

    const rootStyle = getComputedStyle(document.documentElement);
    const ramp = RAMP_TOKENS.map((token) => rootStyle.getPropertyValue(token).trim()).filter(Boolean);
    if (ramp.length < 2) return undefined;

    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const probeContext = probe.getContext('2d');
    if (!probeContext) return undefined;

    const colors = ramp.map((color) => {
      probeContext.clearRect(0, 0, 1, 1);
      probeContext.fillStyle = color;
      probeContext.fillRect(0, 0, 1, 1);
      return probeContext.getImageData(0, 0, 1, 1).data;
    });

    let frame = 0;
    const draw = () => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const cell = rect.width < 640 ? 3 : 4;
      const cols = Math.max(1, Math.ceil(rect.width / cell));
      const rows = Math.max(1, Math.ceil(rect.height / cell));
      canvas.width = cols;
      canvas.height = rows;

      const context = canvas.getContext('2d');
      if (!context) return;

      const image = context.createImageData(cols, rows);
      const data = image.data;
      const last = ramp.length - 1;

      for (let y = 0; y < rows; y += 1) {
        const ny = rows === 1 ? 0.5 : y / (rows - 1);
        for (let x = 0; x < cols; x += 1) {
          const nx = cols === 1 ? 0.5 : x / (cols - 1);
          const flow = 0.5 + 0.5 * Math.sin(nx * 6.2 + Math.sin(ny * 4.7) * 1.6);
          const ribbon = 0.5 + 0.5 * Math.sin((nx * 2.4 + ny * 1.7) * Math.PI * 2 + Math.sin(ny * 7.5) * 0.8);
          const glowTop = Math.exp(-(((nx - 0.95) / 0.16) ** 2 + ((ny - 0.08) / 0.25) ** 2));
          const glowBottom = Math.exp(-(((nx - 0.86) / 0.2) ** 2 + ((ny - 0.95) / 0.25) ** 2));
          const leftScrim = 0.32 + 0.68 * Math.min(1, nx / 0.8);
          let value = (flow * 0.36 + ribbon * 0.24 + glowTop * 0.55 + glowBottom * 0.18) * leftScrim;
          value = Math.max(0, Math.min(1, value ** 1.25));

          const scaled = value * last;
          const base = Math.floor(scaled);
          const fraction = scaled - base;
          const threshold = BAYER_4[y % 4][x % 4];
          const index = Math.min(last, base + (fraction > threshold ? 1 : 0));
          const offset = (y * cols + x) * 4;
          const color = colors[index];

          data[offset] = color[0];
          data[offset + 1] = color[1];
          data[offset + 2] = color[2];
          data[offset + 3] = 255;
        }
      }

      context.putImageData(image, 0, 0);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(host);
    schedule();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full [image-rendering:pixelated] ${className}`}
    />
  );
}
