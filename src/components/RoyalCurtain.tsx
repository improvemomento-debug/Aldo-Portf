import { useEffect, useRef } from 'react';

interface RoyalCurtainProps {
  active: boolean;
  label: string;
  chapter: string;
  reducedMotion: boolean;
}

interface CurtainDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

export function RoyalCurtain({ active, label, chapter, reducedMotion }: RoyalCurtainProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Drifting golden dust particles billowing across the velvet curtains
  useEffect(() => {
    if (!active || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = width < 640 ? 52 : 96;
    const particles: CurtainDust[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: height * (0.05 + Math.random() * 0.9),
      vx: (Math.random() - 0.5) * 1.15,
      vy: -(0.45 + Math.random() * 1.45),
      r: 1.0 + Math.random() * 2.8,
      alpha: 0.45 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    const start = performance.now();
    const duration = 1500;

    const draw = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      const envelope =
        elapsed < 260
          ? elapsed / 260
          : elapsed > duration - 340
            ? Math.max(0, (duration - elapsed) / 340)
            : 1;

      for (const p of particles) {
        p.x += p.vx + Math.sin(now * 0.0045 + p.phase) * 0.42;
        p.y += p.vy;
        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        const twinkle = 0.6 + 0.4 * Math.sin(now * 0.01 + p.phase);
        const a = p.alpha * twinkle * envelope;

        ctx.fillStyle = `rgba(245, 212, 132, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed < duration) {
        rafId = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, reducedMotion]);

  if (!active) return null;

  return (
    <div
      id="royal-curtain-layer"
      className={`royal-curtain-stage${reducedMotion ? ' is-reduced' : ' is-animated'}`}
      aria-hidden="true"
    >
      {/* Left & Right Imperial Crimson Velvet Curtain Drapes */}
      <div className="royal-drape royal-drape-left">
        <span className="royal-drape-hem" />
      </div>
      <div className="royal-drape royal-drape-right">
        <span className="royal-drape-hem" />
      </div>

      {/* Center gold seam light flash when drapes kiss */}
      <div className="royal-curtain-seam" />

      {/* Billowing Golden Dust Particles */}
      <canvas ref={canvasRef} className="royal-curtain-dust" />

      {/* Ornate Chapter Title Overlay */}
      <div className="royal-curtain-inner">
        <span className="royal-curtain-chapter">{chapter}</span>
        <div className="royal-curtain-rule">
          <span />
          <i />
          <span />
        </div>
        <strong className="royal-curtain-title">{label}</strong>
      </div>
    </div>
  );
}
