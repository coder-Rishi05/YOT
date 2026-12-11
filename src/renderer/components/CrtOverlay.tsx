export interface CrtOverlayProps {
  enabled: boolean;
  scanlineOpacity: number;
  vignette: boolean;
}

export function CrtOverlay({ enabled, scanlineOpacity, vignette }: CrtOverlayProps) {
  if (!enabled) return null;

  const clampedOpacity = Math.max(0, Math.min(0.5, scanlineOpacity));

  return (
    <div
      className="crt-overlay"
      data-testid="crt-overlay"
      aria-hidden="true"
      style={{ '--yot-crt-opacity': String(clampedOpacity) } as React.CSSProperties}
    >
      <div className="crt-scanlines" />
      {vignette && <div className="crt-vignette" />}
    </div>
  );
}
