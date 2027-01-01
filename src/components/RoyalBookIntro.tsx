import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import royalCoverLeather from '../assets/images/royal_book_leather_cover_1798528874873.jpg';
import royalCrestEmblem from '../assets/images/royal_crest_emblem_1798528876741.jpg';
import royalEndpaperMarble from '../assets/images/royal_endpaper_marble_1798528877078.jpg';
import type { SiteConfig } from '../data/portfolio';

type IntroPhase = 'closed' | 'unsealing' | 'opening' | 'zooming' | 'loading' | 'done';

interface RoyalBookIntroProps {
  config: SiteConfig;
  reducedMotion: boolean;
  onEntryStart?: () => void;
  onComplete: () => void;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

function playRoyalOpenAudio() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Subtle wax seal / brass clasp release
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(145, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.28);

    // 2. Soft parchment page rustles staggered across the opening leaves
    const noiseLength = Math.floor(ctx.sampleRate * 0.45);
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLength; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.08 * white) / 1.08;
      lastOut = output[i];
      output[i] *= 2.4;
    }

    const rustleTimes = [0.36, 0.78, 1.02, 1.24];
    rustleTimes.forEach((offset, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620 + idx * 140, now + offset);
      filter.frequency.exponentialRampToValueAtTime(1850 + idx * 120, now + offset + 0.16);
      filter.frequency.exponentialRampToValueAtTime(480, now + offset + 0.42);
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.085 : 0.055, now + offset + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.42);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + offset);
      src.stop(now + offset + 0.44);
    });

    // 3. Warm royal fifth chord bloom
    const notes = [146.83, 220.0, 293.66, 369.99]; // D3, A3, D4, F#4
    const masterGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, now + 0.25);
    lp.frequency.exponentialRampToValueAtTime(1250, now + 1.45);
    lp.frequency.exponentialRampToValueAtTime(280, now + 2.8);

    masterGain.gain.setValueAtTime(0.0001, now + 0.25);
    masterGain.gain.linearRampToValueAtTime(0.055, now + 1.15);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.95);

    lp.connect(masterGain);
    masterGain.connect(ctx.destination);

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.25);
      osc.detune.setValueAtTime((i - 1.5) * 4, now + 0.25);
      osc.connect(lp);
      osc.start(now + 0.25);
      osc.stop(now + 3.0);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 3400);
  } catch {
    // Gracefully ignore blocked or unsupported Web Audio contexts
  }
}

function playPortalChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    gain.connect(ctx.destination);

    [440, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      osc.connect(gain);
      osc.start(now + i * 0.06);
      osc.stop(now + 1.0);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Gracefully ignore blocked or unsupported Web Audio contexts
  }
}

export function RoyalBookIntro({
  config,
  reducedMotion,
  onEntryStart,
  onComplete,
}: RoyalBookIntroProps) {
  const [phase, setPhase] = useState<IntroPhase>('closed');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  const [loadProgress, setLoadProgress] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const bookWrapRef = useRef<HTMLDivElement | null>(null);
  const dustCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const loadRafRef = useRef<number>(0);
  const entryFiredRef = useRef<boolean>(false);
  const phaseRef = useRef<IntroPhase>('closed');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Lock page scrolling while the royal book stage is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
      cancelAnimationFrame(loadRafRef.current);
    };
  }, []);

  const triggerEntryStart = useCallback(() => {
    if (entryFiredRef.current) return;
    entryFiredRef.current = true;
    onEntryStart?.();
  }, [onEntryStart]);

  // Smooth futuristic progress counter when entering the loading portal phase
  useEffect(() => {
    if (phase !== 'loading') return;
    if (soundEnabled) {
      playPortalChime();
    }

    const duration = 1120;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Crisp ease-out-quart curve so the rail accelerates then settles gracefully at 100%
      const eased = 1 - Math.pow(1 - t, 3.6);
      setLoadProgress(Math.round(eased * 100));

      if (t < 1) {
        loadRafRef.current = requestAnimationFrame(tick);
      } else {
        const settleTimer = window.setTimeout(() => {
          triggerEntryStart();
          setIsLeaving(true);
          setPhase('done');
          const doneTimer = window.setTimeout(() => {
            onComplete();
          }, 520);
          timersRef.current.push(doneTimer);
        }, 140);
        timersRef.current.push(settleTimer);
      }
    };

    loadRafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(loadRafRef.current);
  }, [onComplete, phase, soundEnabled, triggerEntryStart]);

  // Gentle golden dust motes floating in the candlelight chamber
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = dustCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let motes: DustMote[] = [];
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 640 ? 28 : 54;
      motes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.14 - Math.random() * 0.28,
        r: 0.7 + Math.random() * 1.9,
        alpha: 0.16 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        m.x += m.vx + Math.sin(time * 0.0005 + m.phase) * 0.12;
        m.y += m.vy;
        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        const twinkle = 0.65 + 0.35 * Math.sin(time * 0.002 + m.phase);
        ctx.fillStyle = `rgba(229, 193, 118, ${m.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  // Interactive 3D tilt & specular gold-foil sheen on pointer move while closed
  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reducedMotion || phaseRef.current !== 'closed' || e.pointerType === 'touch') return;
      const wrap = bookWrapRef.current;
      const stage = stageRef.current;
      if (!wrap || !stage) return;

      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;

      wrap.style.setProperty('--tilt-x', `${(-ny * 14).toFixed(2)}deg`);
      wrap.style.setProperty('--tilt-y', `${(nx * 18).toFixed(2)}deg`);
      wrap.style.setProperty('--sheen-x', `${(50 + nx * 90).toFixed(1)}%`);
      wrap.style.setProperty('--sheen-y', `${(50 + ny * 90).toFixed(1)}%`);
      stage.style.setProperty('--glow-x', `${(50 + nx * 24).toFixed(1)}%`);
      stage.style.setProperty('--glow-y', `${(48 + ny * 20).toFixed(1)}%`);
    },
    [reducedMotion]
  );

  const handleStagePointerLeave = useCallback(() => {
    const wrap = bookWrapRef.current;
    if (!wrap) return;
    wrap.style.setProperty('--tilt-x', '0deg');
    wrap.style.setProperty('--tilt-y', '0deg');
    wrap.style.setProperty('--sheen-x', '50%');
    wrap.style.setProperty('--sheen-y', '35%');
  }, []);

  const skipIntro = useCallback(() => {
    if (isLeaving) return;
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    cancelAnimationFrame(loadRafRef.current);
    triggerEntryStart();
    setIsLeaving(true);
    setPhase('done');
    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, reducedMotion ? 160 : 420);
    timersRef.current.push(doneTimer);
  }, [isLeaving, onComplete, reducedMotion, triggerEntryStart]);

  const openBook = useCallback(() => {
    if (phaseRef.current !== 'closed') return;

    if (reducedMotion) {
      skipIntro();
      return;
    }

    if (soundEnabled) {
      playRoyalOpenAudio();
    }

    // Reset tilt smoothly so the cover swings cleanly on axis
    const wrap = bookWrapRef.current;
    if (wrap) {
      wrap.style.setProperty('--tilt-x', '0deg');
      wrap.style.setProperty('--tilt-y', '0deg');
    }

    setLoadProgress(0);
    setPhase('unsealing');

    timersRef.current.push(
      window.setTimeout(() => setPhase('opening'), 360),
      window.setTimeout(() => setPhase('zooming'), 1720),
      window.setTimeout(() => setPhase('loading'), 2100)
    );
  }, [reducedMotion, skipIntro, soundEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipIntro();
      } else if ((e.key === 'Enter' || e.key === ' ') && phaseRef.current === 'closed') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        openBook();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openBook, skipIntro]);

  const heroTitle = [config.heroLine1, config.heroLine2].filter(Boolean).join(' ').trim() || 'MUNDO DEL ARTE';
  const line1 = config.heroLine1 || 'MUNDO';
  const line2 = config.heroLine2 || '';

  return (
    <div
      ref={stageRef}
      className={`royal-stage phase-${phase}${isLeaving ? ' is-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${config.brandName} royal portfolio book introduction`}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
    >
      {/* Candlelight radial chamber backdrop & warm golden dust */}
      <div className="royal-backdrop" aria-hidden="true" />
      <div className="royal-vignette" aria-hidden="true" />
      <canvas ref={dustCanvasRef} className="royal-dust" aria-hidden="true" />

      {/* Top utility controls: Mute toggle + Skip */}
      <div className="royal-topbar">
        <button
          type="button"
          className="royal-util-btn"
          onClick={() => setSoundEnabled((prev) => !prev)}
          aria-pressed={!soundEnabled}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
        >
          {soundEnabled ? <Volume2 size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
          <span>{soundEnabled ? 'Sound on' : 'Muted'}</span>
        </button>

        <button type="button" className="royal-util-btn" onClick={skipIntro}>
          Skip intro
        </button>
      </div>

      {/* Interactive 3D Royal Codex */}
      <div className="royal-scene">
        <div ref={bookWrapRef} className={`royal-book-wrap phase-${phase}`}>
          {/* Soft floor shadow beneath the heavy folio */}
          <div className="royal-book-shadow" aria-hidden="true" />

          <div className={`royal-book phase-${phase}`}>
            {/* Right Static Base Board + Inner Illuminated Title Reveal */}
            <div className="royal-board-back" aria-hidden="true">
              <div className="royal-page-block-right" />
              <div className="royal-page-block-bottom" />
              <div className="royal-base-page">
                <div className="royal-base-gutter" />
                <div className="royal-folio-frame">
                  <span className="royal-folio-numeral">Edition I · Portfolio</span>
                  <div className="royal-folio-rule" />
                  <h2 className="royal-folio-display">
                    <span>{line1}</span>
                    {line2 ? <span>{line2}</span> : null}
                  </h2>
                  <div className="royal-folio-divider">
                    <span />
                    <i />
                    <span />
                  </div>
                  <p className="royal-folio-sub">{config.brandName}</p>
                </div>
              </div>
            </div>

            {/* Golden Light Burst emitted when the inner pages open */}
            <div className="royal-inner-light" aria-hidden="true" />

            {/* Flipping Leaf 3 — Entrance Folio */}
            <div className="royal-leaf royal-leaf-3" aria-hidden="true">
              <div className="royal-leaf-face royal-leaf-front royal-parchment-dark">
                <div className="royal-folio-frame is-subtle">
                  <span className="royal-folio-numeral">Chapter III</span>
                  <p className="royal-folio-quote">
                    Designed for bands, brands, and live stages.
                  </p>
                  <div className="royal-folio-rule" />
                  <span className="royal-folio-caption">Entering the archive</span>
                </div>
              </div>
              <div className="royal-leaf-face royal-leaf-back royal-parchment-light" />
            </div>

            {/* Flipping Leaf 2 — Discipline Index Folio */}
            <div className="royal-leaf royal-leaf-2" aria-hidden="true">
              <div className="royal-leaf-face royal-leaf-front royal-parchment-dark">
                <div className="royal-folio-frame is-subtle">
                  <span className="royal-folio-numeral">Index of Works</span>
                  <div className="royal-index-list">
                    <div>
                      <span>01</span>
                      <span>Posters &amp; Print</span>
                    </div>
                    <div>
                      <span>02</span>
                      <span>Album Artwork</span>
                    </div>
                    <div>
                      <span>03</span>
                      <span>Merch &amp; Apparel</span>
                    </div>
                    <div>
                      <span>04</span>
                      <span>Motion &amp; Film</span>
                    </div>
                  </div>
                  <div className="royal-folio-rule" />
                  <span className="royal-folio-caption">{config.brandName}</span>
                </div>
              </div>
              <div className="royal-leaf-face royal-leaf-back">
                <img
                  src={royalEndpaperMarble}
                  alt=""
                  className="royal-full-img"
                />
                <div className="royal-endpaper-tint" />
              </div>
            </div>

            {/* Flipping Leaf 1 — Illuminated Title Plate */}
            <div className="royal-leaf royal-leaf-1" aria-hidden="true">
              <div className="royal-leaf-face royal-leaf-front royal-parchment-ivory">
                <div className="royal-folio-frame is-ivory">
                  <span className="royal-folio-numeral is-dark">Ex Libris</span>
                  <div className="royal-folio-crest-sm">
                    <img src={royalCrestEmblem} alt="" className="royal-crest-img" />
                  </div>
                  <p className="royal-folio-title-serif is-dark">{heroTitle}</p>
                  <div className="royal-folio-rule is-dark" />
                  <span className="royal-folio-caption is-dark">{config.brandName}</span>
                </div>
              </div>
              <div className="royal-leaf-face royal-leaf-back royal-parchment-dark">
                <div className="royal-folio-frame is-subtle">
                  <span className="royal-folio-numeral">Volume I</span>
                  <p className="royal-folio-quote">
                    Every poster, cover, and visual identity gathered in one volume.
                  </p>
                </div>
              </div>
            </div>

            {/* Ribbed Leather Spine */}
            <div className="royal-spine" aria-hidden="true">
              <span className="royal-spine-rib" />
              <span className="royal-spine-rib" />
              <span className="royal-spine-rib" />
              <span className="royal-spine-rib" />
              <span className="royal-spine-rib" />
            </div>

            {/* Heavy Front Hardcover — Interactive Trigger */}
            <div className="royal-cover">
              {/* Outer Leather Face */}
              <button
                type="button"
                className="royal-cover-face royal-cover-front"
                onClick={openBook}
                disabled={phase !== 'closed'}
                aria-label={`Open ${config.brandName} portfolio book`}
              >
                <div className="royal-leather-wrap" aria-hidden="true">
                  <img
                    src={royalCoverLeather}
                    alt=""
                    className="royal-leather-img"
                  />
                  <div className="royal-leather-grade" />
                </div>

                {/* Specular gold-foil sweep reacting to pointer */}
                <div className="royal-cover-sheen" aria-hidden="true" />

                {/* Debossed gold double border frame */}
                <div className="royal-gold-border" aria-hidden="true">
                  <span className="royal-corner tl" />
                  <span className="royal-corner tr" />
                  <span className="royal-corner bl" />
                  <span className="royal-corner br" />
                </div>

                {/* Embossed Royal Crest Medallion & Title */}
                <div className="royal-cover-content">
                  <span className="royal-cover-kicker">{config.brandName}</span>

                  <div className="royal-crest-frame" aria-hidden="true">
                    <img
                      src={royalCrestEmblem}
                      alt=""
                      className="royal-crest-img"
                    />
                  </div>

                  <div className="royal-cover-titles">
                    <span className="royal-cover-title">{heroTitle}</span>
                    <span className="royal-cover-divider" aria-hidden="true">
                      <span />
                      <i />
                      <span />
                    </span>
                    <span className="royal-cover-sub">Selected Works Archive</span>
                  </div>
                </div>

                {/* Brass Leather Clasp & Interactive Crimson Wax Seal */}
                <div className="royal-clasp" aria-hidden="true">
                  <span className="royal-clasp-strap" />
                  <span className="royal-clasp-plate" />
                </div>

                <span className={`royal-wax-seal${phase !== 'closed' ? ' is-broken' : ''}`} aria-hidden="true">
                  <span className="royal-wax-ring" />
                  <span className="royal-wax-monogram">
                    {(config.brandName || 'A').trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="royal-wax-crack" />
                </span>
              </button>

              {/* Inner Marbled Endpaper Face */}
              <div className="royal-cover-face royal-cover-inside" aria-hidden="true">
                <img
                  src={royalEndpaperMarble}
                  alt=""
                  className="royal-full-img"
                />
                <div className="royal-endpaper-tint" />
                <div className="royal-bookplate">
                  <span>Ex Libris</span>
                  <strong>{config.brandName}</strong>
                  <i />
                  <span>Visual Archive</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom clean invitation CTA */}
      <div className={`royal-cta-area${phase !== 'closed' ? ' is-hidden' : ''}`}>
        <button
          type="button"
          className="royal-open-btn"
          onClick={openBook}
        >
          Open Portfolio
        </button>
        <p className="royal-hint">Click the seal or press Enter to open</p>
      </div>

      {/* Futuristic Minimal Portal Loading Scene */}
      {phase === 'loading' || phase === 'done' ? (
        <div
          className={`royal-portal${isLeaving ? ' is-leaving' : ''}`}
          aria-hidden={isLeaving}
        >
          <div className="royal-portal-shutter royal-portal-shutter-top" />
          <div className="royal-portal-shutter royal-portal-shutter-bottom" />
          <div className="royal-portal-grid" />
          <div className="royal-portal-glow" />
          <div className="royal-portal-scan" />

          <div className="royal-portal-center">
            <span className="royal-portal-brand">{config.brandName}</span>
            <p className="royal-portal-title">{heroTitle}</p>

            <div className="royal-portal-meter" role="progressbar" aria-valuenow={loadProgress} aria-valuemin={0} aria-valuemax={100}>
              <div className="royal-portal-rail">
                <div
                  className="royal-portal-fill"
                  style={{ transform: `scaleX(${loadProgress / 100})` }}
                />
              </div>
              <span className="royal-portal-pct">{String(loadProgress).padStart(2, '0')}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
