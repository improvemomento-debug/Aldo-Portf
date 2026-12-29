import { useEffect, useRef, useState } from 'react';
import { sanitizeImageUrl, type PageId, type SiteConfig } from '../data/portfolio';

interface HeroSectionProps {
  active: boolean;
  reducedMotion: boolean;
  config: SiteConfig;
  onNavigate: (page: PageId) => void;
}

interface Dot {
  x: number;
  y: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

interface Ripple {
  x: number;
  y: number;
  t: number;
}

export function HeroSection({ active, reducedMotion, config, onNavigate }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const photoCardRef = useRef<HTMLButtonElement | null>(null);

  const [colorMode, setColorMode] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  const lineOneChars = Array.from(config.heroLine1 || 'MUNDO');
  const lineTwoChars = Array.from(config.heroLine2 || '');
  const safeHeroPhoto = sanitizeImageUrl(config.heroImageUrl);
  const hasPhoto = Boolean(safeHeroPhoto) && !photoError;

  useEffect(() => {
    setPhotoError(false);
  }, [config.heroImageUrl]);

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    if (!hero || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    const mouse = { x: -999, y: -999 };
    let ripples: Ripple[] = [];
    let rafId = 0;

    const sizeCanvas = () => {
      const rect = hero.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const spacing = 26;
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          dots.push({ x, y, ox: x, oy: y, vx: 0, vy: 0 });
        }
      }
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(244, 241, 234, 0.14)';
      for (const d of dots) {
        ctx.beginPath();
        ctx.arc(d.ox, d.oy, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    sizeCanvas();
    if (reducedMotion) {
      drawStatic();
    }

    const handleResize = () => {
      sizeCanvas();
      if (reducedMotion) drawStatic();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = hero.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      hero.style.setProperty('--mx', `${relX}px`);
      hero.style.setProperty('--my', `${relY}px`);
      mouse.x = relX;
      mouse.y = relY;

      if (reducedMotion) return;
      letterRefs.current.forEach((el) => {
        if (!el) return;
        const box = el.getBoundingClientRect();
        const dist = Math.hypot(
          e.clientX - (box.left + box.width / 2),
          e.clientY - (box.top + box.height / 2)
        );
        const p = Math.max(0, 1 - dist / 300);
        el.style.fontVariationSettings = `"wght" ${Math.round(380 + 420 * p)}`;
        el.style.transform = `translateY(${-p * 18}px)`;
      });
    };

    const handlePointerLeave = () => {
      hero.style.setProperty('--mx', '-999px');
      mouse.x = -999;
      mouse.y = -999;
      letterRefs.current.forEach((el) => {
        if (!el) return;
        el.style.fontVariationSettings = '';
        el.style.transform = '';
      });
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = hero.getBoundingClientRect();
      ripples.push({ x: e.clientX - rect.left, y: e.clientY - rect.top, t: 0 });
    };

    const loop = () => {
      if (!active || hero.getBoundingClientRect().bottom < 0) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      ctx.clearRect(0, 0, width, height);
      for (const r of ripples) {
        r.t += 9;
      }
      ripples = ripples.filter((r) => r.t < 700);

      for (const d of dots) {
        const dx = d.x - mouse.x;
        const dy = d.y - mouse.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 150) {
          const f = ((150 - dist) / 150) * 3.2;
          d.vx += (dx / dist) * f;
          d.vy += (dy / dist) * f;
        }
        for (const r of ripples) {
          const diff = Math.hypot(d.ox - r.x, d.oy - r.y) - r.t;
          if (Math.abs(diff) < 40) {
            const k = (1 - Math.abs(diff) / 40) * (1 - r.t / 700) * 4;
            const angle = Math.atan2(d.oy - r.y, d.ox - r.x);
            d.vx += Math.cos(angle) * k;
            d.vy += Math.sin(angle) * k;
          }
        }
        d.vx += (d.ox - d.x) * 0.06;
        d.vy += (d.oy - d.y) * 0.06;
        d.vx *= 0.84;
        d.vy *= 0.84;
        d.x += d.vx;
        d.y += d.vy;

        const moved = Math.min(1, Math.hypot(d.x - d.ox, d.y - d.oy) / 30);
        ctx.fillStyle = `rgba(244, 241, 234, ${0.14 + 0.7 * moved})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.4 + 2.2 * moved, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('resize', handleResize);
    hero.addEventListener('pointermove', handlePointerMove);
    hero.addEventListener('pointerleave', handlePointerLeave);
    hero.addEventListener('pointerdown', handlePointerDown);

    if (!reducedMotion && active) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      hero.removeEventListener('pointermove', handlePointerMove);
      hero.removeEventListener('pointerleave', handlePointerLeave);
      hero.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [active, reducedMotion]);

  const handlePhotoPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const card = photoCardRef.current;
    if (!card || reducedMotion || e.pointerType === 'touch') return;
    const r = card.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    const rotY = (nx - 0.5) * 16;
    const rotX = (0.5 - ny) * 16;
    card.style.setProperty('--hx', `${nx * 100}%`);
    card.style.setProperty('--hy', `${ny * 100}%`);
    card.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.02)`;
  };

  const handlePhotoPointerLeave = () => {
    const card = photoCardRef.current;
    if (!card) return;
    card.style.transform = '';
    card.style.setProperty('--hx', '50%');
    card.style.setProperty('--hy', '50%');
  };

  const heroFrame = config.heroFrame;
  const fs = config.fontSizes;

  return (
    <header
      className="hero"
      id="hero"
      ref={heroRef}
      style={{
        ['--hero-title-size' as string]: `${fs.heroTitle}px`,
        ['--hero-tagline-size' as string]: `${fs.heroTagline}px`,
        ['--hero-status-size' as string]: `${fs.statusText}px`,
        ['--hero-cta-size' as string]: `${fs.ctaText}px`,
      }}
    >
      <canvas id="dots" ref={canvasRef} aria-hidden="true" />
      <div className="wrap">
        <div
          className={`hero-grid${config.heroImageAlign === 'left' ? ' is-left' : ' is-right'}`}
          style={{
            ['--hero-photo-w' as string]: `${config.heroImageSize || 260}px`,
            ['--hero-photo-ratio' as string]: heroFrame.aspect || config.heroImageAspect || '4/5',
            ['--hero-img-fit' as string]: heroFrame.fit,
            ['--hero-img-pos' as string]: `${heroFrame.posX}% ${heroFrame.posY}%`,
            ['--hero-img-zoom' as string]: `${heroFrame.zoom / 100}`,
          }}
        >
          <h1 aria-label={config.brandName}>
            <span className="line" aria-hidden="true">
              {lineOneChars.map((char, i) => (
                <span
                  key={`l1-${i}-${char}`}
                  className="l"
                  style={{ animationDelay: `${i * 70}ms` }}
                  ref={(el) => {
                    letterRefs.current[i] = el;
                  }}
                >
                  {char === ' ' ? '\u00A0' : char}
                </span>
              ))}
            </span>
            {lineTwoChars.length > 0 ? (
              <span className="line" aria-hidden="true">
                {lineTwoChars.map((char, i) => {
                  const index = lineOneChars.length + i;
                  return (
                    <span
                      key={`l2-${i}-${char}`}
                      className="l"
                      style={{ animationDelay: `${index * 70}ms` }}
                      ref={(el) => {
                        letterRefs.current[index] = el;
                      }}
                    >
                      {char === ' ' ? '\u00A0' : char}
                    </span>
                  );
                })}
              </span>
            ) : null}
          </h1>

          <div className="hero-portrait-slot">
            <button
              type="button"
              ref={photoCardRef}
              className={`hero-photo${colorMode ? ' is-color' : ''}`}
              aria-pressed={colorMode}
              aria-label={
                hasPhoto
                  ? `Portrait of ${config.brandName}. Click to toggle display mode`
                  : 'Hero portrait slot. Click to toggle display mode'
              }
              onPointerMove={handlePhotoPointerMove}
              onPointerLeave={handlePhotoPointerLeave}
              onClick={() => setColorMode((prev) => !prev)}
            >
              {hasPhoto ? (
                <img
                  src={safeHeroPhoto}
                  alt={config.brandName}
                  referrerPolicy="no-referrer"
                  className="hero-photo-img"
                  onError={() => setPhotoError(true)}
                />
              ) : (
                <span className="hero-photo-empty">
                  <b>Your photo</b>
                  <span>Click to toggle mode</span>
                </span>
              )}
              <span className="hero-photo-sheen" aria-hidden="true" />
              <span className="hero-photo-caption">
                <span>{config.brandName}</span>
                <span>{colorMode ? 'Color' : 'Monochrome'}</span>
              </span>
            </button>
          </div>
        </div>

        <div className="meta">
          <p>{config.heroTagline}</p>
          <div>
            {config.showStatus && config.statusText ? (
              <div className="status">
                <i aria-hidden="true" />
                {config.statusText}
              </div>
            ) : null}
            <div className="row">
              <a
                className="btn"
                href="#works"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('works');
                }}
              >
                {config.primaryCta}
              </a>
              <a
                className="btn ghost"
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
              >
                {config.secondaryCta}
              </a>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
