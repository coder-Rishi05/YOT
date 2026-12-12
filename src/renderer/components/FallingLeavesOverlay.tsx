import { useEffect, useRef } from 'react';

export interface FallingLeavesOverlayProps {
  enabled: boolean;
  style?: 'sakura' | 'autumn' | 'mixed';
}

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
  color: string;
}

const PALETTES: Record<'sakura' | 'autumn' | 'mixed', string[]> = {
  sakura: ['#ff8fb1', '#ffb5cc', '#ff6b8b', '#ffd6e5'],
  autumn: ['#ffbe6b', '#ff784f', '#ff9f43', '#e85d75'],
  mixed: ['#ff8fb1', '#ffbe6b', '#ff784f', '#ffb5cc', '#ff6b8b'],
};

function createLeaf(
  width: number,
  height: number,
  palette: string[],
  randomY: boolean,
): LeafParticle {
  return {
    x: Math.random() * Math.max(200, width),
    y: randomY ? Math.random() * Math.max(200, height) : -16 - Math.random() * 40,
    vx: -0.25 + Math.random() * 0.55,
    vy: 0.45 + Math.random() * 0.65,
    size: 5 + Math.random() * 5,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.035,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 0.015 + Math.random() * 0.02,
    alpha: 0.35 + Math.random() * 0.35,
    color: palette[Math.floor(Math.random() * palette.length)],
  };
}

/**
 * Non-blocking animated falling leaf/sakura overlay (`pointer-events: none`),
 * capped cleanly and paused automatically when the window is hidden.
 */
export function FallingLeavesOverlay({ enabled, style = 'mixed' }: FallingLeavesOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = PALETTES[style];
    let width = canvas.clientWidth || 800;
    let height = canvas.clientHeight || 600;
    canvas.width = width;
    canvas.height = height;

    const leaves: LeafParticle[] = Array.from({ length: 18 }, () =>
      createLeaf(width, height, palette, true),
    );

    const resizeObserver = new ResizeObserver(() => {
      if (!canvas) return;
      width = canvas.clientWidth || 800;
      height = canvas.clientHeight || 600;
      canvas.width = width;
      canvas.height = height;
    });
    resizeObserver.observe(canvas);

    let rafId = 0;
    let stopped = false;
    let lastTick = 0;

    const drawFrame = (now: number) => {
      if (stopped || document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }

      // Cap at ~30fps so drifting leaves stay fluid with minimal CPU overhead.
      if (now - lastTick >= 33) {
        lastTick = now;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < leaves.length; i += 1) {
          const leaf = leaves[i];
          leaf.swayPhase += leaf.swaySpeed;
          leaf.x += leaf.vx + Math.sin(leaf.swayPhase) * 0.45;
          leaf.y += leaf.vy;
          leaf.angle += leaf.spin;

          if (leaf.y > height + 20 || leaf.x < -30 || leaf.x > width + 30) {
            leaves[i] = createLeaf(width, height, palette, false);
            continue;
          }

          ctx.save();
          ctx.translate(leaf.x, leaf.y);
          ctx.rotate(leaf.angle);
          ctx.globalAlpha = leaf.alpha;
          ctx.fillStyle = leaf.color;
          ctx.beginPath();
          ctx.moveTo(0, -leaf.size);
          ctx.quadraticCurveTo(leaf.size * 0.85, -leaf.size * 0.1, 0, leaf.size);
          ctx.quadraticCurveTo(-leaf.size * 0.85, -leaf.size * 0.1, 0, -leaf.size);
          ctx.fill();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    const handleVisibilityChange = () => {
      if (stopped) return;
      if (document.visibilityState === 'hidden') {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (document.visibilityState !== 'hidden') {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      stopped = true;
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [enabled, style]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="falling-leaves-overlay"
      data-testid="falling-leaves-overlay"
      aria-hidden="true"
    />
  );
}
