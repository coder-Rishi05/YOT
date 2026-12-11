import { useEffect, useRef, useState } from 'react';
import { EyeOff } from 'lucide-react';
import type { LoadedSpritePack, SpriteAnimationName } from '@shared/sprites';

export interface AnimeCompanionProps {
  enabled: boolean;
  pack: LoadedSpritePack | null;
  animation: SpriteAnimationName;
  position: 'bottom-right' | 'bottom-left' | 'top-right';
  scale: number;
  opacity: number;
  onReactionComplete: () => void;
  onHide: () => void;
}

export function AnimeCompanion({
  enabled,
  pack,
  animation,
  position,
  scale,
  opacity,
  onReactionComplete,
  onHide,
}: AnimeCompanionProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const onReactionCompleteRef = useRef(onReactionComplete);

  useEffect(() => {
    onReactionCompleteRef.current = onReactionComplete;
  }, [onReactionComplete]);

  useEffect(() => {
    if (!pack) return;
    let active = true;
    const img = new Image();
    img.onload = () => {
      if (!active) return;
      imageRef.current = img;
      setImageReady(true);
    };
    img.src = pack.sheetDataUrl;
    return () => {
      active = false;
    };
  }, [pack]);

  useEffect(() => {
    if (!enabled || !pack || !imageReady) return;
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { manifest } = pack;
    const animConfig = manifest.animations[animation] ?? manifest.animations.idle;
    const fps = animConfig.fps ?? manifest.fps;
    const frameIntervalMs = 1000 / Math.max(1, fps);
    const shouldLoop = animConfig.loop ?? (animation === 'idle' || animation === 'typing');

    let frameIndex = 0;
    let lastDrawTime = 0;
    let rafId = 0;
    let stopped = false;

    const drawFrame = (idx: number) => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, manifest.frameWidth, manifest.frameHeight);
      ctx.drawImage(
        img,
        idx * manifest.frameWidth,
        animConfig.row * manifest.frameHeight,
        manifest.frameWidth,
        manifest.frameHeight,
        0,
        0,
        manifest.frameWidth,
        manifest.frameHeight,
      );
    };

    drawFrame(0);

    const tick = (now: number) => {
      if (stopped || document.visibilityState === 'hidden') {
        rafId = 0;
        return;
      }

      if (now - lastDrawTime >= frameIntervalMs) {
        lastDrawTime = now;
        drawFrame(frameIndex);

        if (frameIndex + 1 >= animConfig.frames) {
          if (shouldLoop) {
            frameIndex = 0;
          } else {
            onReactionCompleteRef.current();
            return;
          }
        } else {
          frameIndex += 1;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (stopped) return;
      if (document.visibilityState === 'hidden') {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        lastDrawTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (document.visibilityState !== 'hidden') {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [enabled, pack, imageReady, animation]);

  if (!enabled || !pack) return null;

  const displayWidth = pack.manifest.frameWidth * scale;
  const displayHeight = pack.manifest.frameHeight * scale;

  return (
    <div
      className={`anime-companion pos-${position}`}
      data-testid="anime-companion"
      data-character-id={pack.manifest.id}
      data-animation={animation}
      style={{
        opacity,
        transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStateRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: dragOffset.x,
          origY: dragOffset.y,
        };
      }}
      onPointerMove={(e) => {
        const drag = dragStateRef.current;
        if (!drag) return;
        setDragOffset({
          x: drag.origX + (e.clientX - drag.startX),
          y: drag.origY + (e.clientY - drag.startY),
        });
      }}
      onPointerUp={() => {
        dragStateRef.current = null;
      }}
    >
      <button
        type="button"
        className="companion-hide-btn"
        title="Hide companion"
        aria-label="Hide companion"
        onClick={onHide}
      >
        <EyeOff size={11} />
      </button>
      <canvas
        ref={canvasRef}
        className="pixelated-canvas"
        width={pack.manifest.frameWidth}
        height={pack.manifest.frameHeight}
        style={{ width: `${displayWidth}px`, height: `${displayHeight}px` }}
      />
      <span className="companion-caption">{pack.manifest.name}</span>
    </div>
  );
}
