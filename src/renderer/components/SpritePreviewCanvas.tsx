import { useEffect, useRef } from 'react';

export interface SpritePreviewCanvasProps {
  sheetDataUrl: string;
  cols: number;
  rows: number;
  row?: number;
  fps?: number;
  displaySize?: number;
}

export function SpritePreviewCanvas({
  sheetDataUrl,
  cols,
  rows,
  row = 0,
  fps = 8,
  displaySize = 48,
}: SpritePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sheetDataUrl) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    const img = new Image();

    img.onload = () => {
      if (cancelled) return;
      const safeCols = Math.max(1, Math.floor(cols));
      const safeRows = Math.max(1, Math.floor(rows));
      const fw = Math.max(1, Math.floor(img.width / safeCols));
      const fh = Math.max(1, Math.floor(img.height / safeRows));
      canvas.width = fw;
      canvas.height = fh;

      let frame = 0;
      let lastTime = 0;
      const interval = 1000 / Math.max(1, fps);
      const safeRow = Math.min(safeRows - 1, Math.max(0, row));

      const loop = (now: number) => {
        if (cancelled) return;
        if (now - lastTime >= interval) {
          lastTime = now;
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, fw, fh);
          ctx.drawImage(img, frame * fw, safeRow * fh, fw, fh, 0, 0, fw, fh);
          frame = (frame + 1) % safeCols;
        }
        rafId = requestAnimationFrame(loop);
      };

      rafId = requestAnimationFrame(loop);
    };

    img.src = sheetDataUrl;

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [sheetDataUrl, cols, rows, row, fps]);

  return (
    <canvas
      ref={canvasRef}
      className="pixelated-canvas"
      style={{ width: `${displaySize}px`, height: `${displaySize}px` }}
    />
  );
}
