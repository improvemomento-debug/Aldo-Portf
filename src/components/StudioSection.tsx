import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Pause, Play } from 'lucide-react';
import {
  getSoundCloudEmbedUrl,
  isSoundCloudUrl,
  sanitizeImageUrl,
  sanitizeUrl,
  type SiteConfig,
} from '../data/portfolio';

interface SoundCloudWidget {
  bind: (eventName: string, listener: () => void) => void;
  unbind: (eventName: string) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
}

interface SoundCloudApi {
  Widget: ((element: HTMLIFrameElement) => SoundCloudWidget) & {
    Events: {
      READY: string;
      PLAY: string;
      PAUSE: string;
      FINISH: string;
    };
  };
}

let scApiPromise: Promise<SoundCloudApi | null> | null = null;

function loadSoundCloudWidgetApi(): Promise<SoundCloudApi | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = (window as unknown as { SC?: SoundCloudApi }).SC;
  if (existing?.Widget) return Promise.resolve(existing);
  if (scApiPromise) return scApiPromise;

  scApiPromise = new Promise((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://w.soundcloud.com/player/api.js"]'
    );
    const finish = () => {
      const api = (window as unknown as { SC?: SoundCloudApi }).SC;
      resolve(api?.Widget ? api : null);
    };

    if (existingScript) {
      existingScript.addEventListener('load', finish, { once: true });
      existingScript.addEventListener('error', () => resolve(null), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://w.soundcloud.com/player/api.js';
    script.async = true;
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', () => resolve(null), { once: true });
    document.head.appendChild(script);
  });

  return scApiPromise;
}

interface StudioSectionProps {
  active: boolean;
  reducedMotion: boolean;
  config: SiteConfig;
}

interface CardPhysics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: boolean;
  ox: number;
  oy: number;
  lx: number;
  ly: number;
  raf: number;
  rot: number;
}

export function StudioSection({ active, reducedMotion, config }: StudioSectionProps) {
  const benchRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const physicsRef = useRef<CardPhysics[]>([]);
  const zCounterRef = useRef(10);
  const initializedCountRef = useRef(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const riffTimeoutRef = useRef<number | null>(null);
  const scIframeRef = useRef<HTMLIFrameElement | null>(null);
  const scWidgetRef = useRef<SoundCloudWidget | null>(null);
  const [eqActive, setEqActive] = useState(false);
  const [vinylSpinning, setVinylSpinning] = useState(false);
  const [scReady, setScReady] = useState(false);
  const [bandNotice, setBandNotice] = useState('');
  const [profileImgError, setProfileImgError] = useState(false);
  const [failedCardImages, setFailedCardImages] = useState<Record<number, boolean>>({});

  const statRefs = useRef<(HTMLElement | null)[]>([]);
  const [statValues, setStatValues] = useState<string[]>(() =>
    config.stats.map((s) => (reducedMotion ? `${s.target}+` : '0'))
  );

  useEffect(() => {
    setProfileImgError(false);
  }, [config.profileImageUrl]);

  // Initialize and position throwable moodboard cards when Studio becomes visible or cards count changes
  useEffect(() => {
    if (!active) return;
    const bench = benchRef.current;
    if (!bench) return;

    const placeCard = (index: number) => {
      const el = cardRefs.current[index];
      const state = physicsRef.current[index];
      if (!el || !state) return;
      const box = bench.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;

      state.x = Math.max(0, Math.min(box.width - el.offsetWidth, state.x));
      state.y = Math.max(0, Math.min(box.height - el.offsetHeight, state.y));
      el.style.left = `${state.x}px`;
      el.style.top = `${state.y}px`;
      el.style.transform = `rotate(${state.drag ? 0 : state.rot}deg)`;
    };

    const count = config.moodCards.length;
    if (initializedCountRef.current !== count) {
      const bw = bench.clientWidth;
      const divisor = Math.max(1, count - 1);
      physicsRef.current = config.moodCards.map((_, i) => ({
        x: Math.max(0, Math.min(bw - 170, 20 + (i * Math.max(0, bw - 190)) / divisor)),
        y: 30 + ((i * 97) % 260),
        vx: 0,
        vy: 0,
        drag: false,
        ox: 0,
        oy: 0,
        lx: 0,
        ly: 0,
        raf: 0,
        rot: (i % 2 ? 1 : -1) * (3 + (i % 4) * 2),
      }));
      initializedCountRef.current = count;
    }

    config.moodCards.forEach((_, i) => placeCard(i));

    const handleResize = () => {
      config.moodCards.forEach((_, i) => placeCard(i));
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [active, config.moodCards]);

  useEffect(() => {
    return () => {
      physicsRef.current.forEach((p) => cancelAnimationFrame(p.raf));
      if (riffTimeoutRef.current !== null) {
        window.clearTimeout(riffTimeoutRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const placeSingleCard = (index: number) => {
    const bench = benchRef.current;
    const el = cardRefs.current[index];
    const state = physicsRef.current[index];
    if (!bench || !el || !state) return;
    const b = bench.getBoundingClientRect();
    state.x = Math.max(0, Math.min(b.width - el.offsetWidth, state.x));
    state.y = Math.max(0, Math.min(b.height - el.offsetHeight, state.y));
    el.style.left = `${state.x}px`;
    el.style.top = `${state.y}px`;
    el.style.transform = `rotate(${state.drag ? 0 : state.rot}deg)`;
  };

  const glideCard = (index: number) => {
    const bench = benchRef.current;
    const el = cardRefs.current[index];
    const state = physicsRef.current[index];
    if (!bench || !el || !state || state.drag) return;

    const b = bench.getBoundingClientRect();
    state.x += state.vx;
    state.y += state.vy;
    state.vx *= 0.93;
    state.vy *= 0.93;

    if (state.x < 0 || state.x > b.width - el.offsetWidth) {
      state.vx *= -0.6;
    }
    if (state.y < 0 || state.y > b.height - el.offsetHeight) {
      state.vy *= -0.6;
    }

    placeSingleCard(index);

    if (Math.abs(state.vx) + Math.abs(state.vy) > 0.2) {
      state.raf = requestAnimationFrame(() => glideCard(index));
    }
  };

  const handleCardPointerDown = (index: number, e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRefs.current[index];
    const state = physicsRef.current[index];
    if (!el || !state) return;

    state.drag = true;
    cancelAnimationFrame(state.raf);
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    el.style.zIndex = String(++zCounterRef.current);

    const r = el.getBoundingClientRect();
    state.ox = e.clientX - r.left;
    state.oy = e.clientY - r.top;
    state.lx = e.clientX;
    state.ly = e.clientY;
    state.vx = 0;
    state.vy = 0;
    placeSingleCard(index);
  };

  const handleCardPointerMove = (index: number, e: React.PointerEvent<HTMLDivElement>) => {
    const bench = benchRef.current;
    const state = physicsRef.current[index];
    if (!bench || !state || !state.drag) return;

    const b = bench.getBoundingClientRect();
    state.x = e.clientX - b.left - state.ox;
    state.y = e.clientY - b.top - state.oy;
    state.vx = e.clientX - state.lx;
    state.vy = e.clientY - state.ly;
    state.lx = e.clientX;
    state.ly = e.clientY;
    placeSingleCard(index);
  };

  const handleCardPointerEnd = (index: number) => {
    const el = cardRefs.current[index];
    const state = physicsRef.current[index];
    if (!el || !state || !state.drag) return;

    state.drag = false;
    el.classList.remove('drag');
    if (reducedMotion) {
      state.vx = 0;
      state.vy = 0;
      placeSingleCard(index);
      return;
    }
    glideCard(index);
  };

  const playRiff = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current || new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const playChord = (freq: number, at: number) => {
        [1, 1.5, 2].forEach((ratio) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = freq * ratio;
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.09, at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(at);
          osc.stop(at + 0.52);
        });
      };

      const now = ctx.currentTime;
      playChord(82, now);
      playChord(98, now + 0.3);
      playChord(110, now + 0.6);
      playChord(73, now + 0.9);
    } catch {
      // Ignore audio errors on restricted devices
    }

    setEqActive(true);
    setVinylSpinning(true);
    if (riffTimeoutRef.current !== null) {
      window.clearTimeout(riffTimeoutRef.current);
    }
    riffTimeoutRef.current = window.setTimeout(() => {
      setEqActive(false);
    }, 1500);
  };

  useEffect(() => {
    if (!active) return;

    if (reducedMotion) {
      setStatValues(config.stats.map((s) => `${s.target}+`));
      return;
    }

    setStatValues(config.stats.map(() => '0'));
    const animRafs: number[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);

          const index = Number((entry.target as HTMLElement).dataset.idx);
          const target = config.stats[index]?.target ?? 0;
          const startTime = performance.now();

          const tick = (now: number) => {
            const progress = Math.min(1, (now - startTime) / 1200);
            const eased = 1 - Math.pow(1 - progress, 3);
            const currentVal = Math.round(target * eased);
            const suffix = progress === 1 ? '+' : '';
            setStatValues((prev) => {
              const next = [...prev];
              next[index] = `${currentVal}${suffix}`;
              return next;
            });
            if (progress < 1) {
              animRafs.push(requestAnimationFrame(tick));
            }
          };

          animRafs.push(requestAnimationFrame(tick));
        });
      },
      { threshold: 0.6 }
    );

    statRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      animRafs.forEach((id) => cancelAnimationFrame(id));
    };
  }, [active, config.stats, reducedMotion]);

  const safeMusicUrl = sanitizeUrl(config.spotifyUrl);
  const isSoundCloud = isSoundCloudUrl(safeMusicUrl);
  const soundCloudEmbedUrl = isSoundCloud ? getSoundCloudEmbedUrl(safeMusicUrl) : '';
  const safeProfileUrl = sanitizeImageUrl(config.profileImageUrl);
  const fs = config.fontSizes;
  const profileFrame = config.profileFrame;
  const labelInitial = (config.brandName || 'A').trim().charAt(0).toUpperCase();

  // Connect two-way sync to the embedded SoundCloud player via official Widget API
  useEffect(() => {
    setScReady(false);
    scWidgetRef.current = null;
    if (!soundCloudEmbedUrl) {
      setVinylSpinning(false);
      setEqActive(false);
      return;
    }

    let cancelled = false;
    let boundWidget: SoundCloudWidget | null = null;
    let events: SoundCloudApi['Widget']['Events'] | null = null;

    loadSoundCloudWidgetApi().then((SC) => {
      if (cancelled || !SC?.Widget || !scIframeRef.current) return;
      try {
        const widget = SC.Widget(scIframeRef.current);
        boundWidget = widget;
        events = SC.Widget.Events;
        scWidgetRef.current = widget;

        widget.bind(events.READY, () => {
          if (cancelled) return;
          setScReady(true);
        });
        widget.bind(events.PLAY, () => {
          if (cancelled) return;
          setVinylSpinning(true);
          setEqActive(true);
          setBandNotice('');
        });
        widget.bind(events.PAUSE, () => {
          if (cancelled) return;
          setVinylSpinning(false);
          setEqActive(false);
        });
        widget.bind(events.FINISH, () => {
          if (cancelled) return;
          setVinylSpinning(false);
          setEqActive(false);
        });
      } catch {
        setScReady(false);
      }
    });

    return () => {
      cancelled = true;
      if (boundWidget && events) {
        try {
          boundWidget.unbind(events.READY);
          boundWidget.unbind(events.PLAY);
          boundWidget.unbind(events.PAUSE);
          boundWidget.unbind(events.FINISH);
        } catch {
          // Ignore teardown errors from detached iframe
        }
      }
      scWidgetRef.current = null;
    };
  }, [soundCloudEmbedUrl]);

  const handleMusicToggle = () => {
    if (soundCloudEmbedUrl) {
      const widget = scWidgetRef.current;
      if (widget && scReady) {
        try {
          widget.toggle();
          return;
        } catch {
          // Fallback message below
        }
      }
      setBandNotice('Tap the play button on the SoundCloud player once to start audio.');
      return;
    }
    setVinylSpinning((prev) => {
      const next = !prev;
      setEqActive(next);
      return next;
    });
  };

  return (
    <>
      <section
        id="bench-section"
        style={{
          ['--sec-h-size' as string]: `${fs.benchHeading}px`,
          ['--sec-sub-size' as string]: `${fs.benchSubheading}px`,
        }}
      >
        <div className="wrap">
          <h2>{config.benchHeading}</h2>
          <p className="sub">{config.benchSubheading}</p>
          <div className="bench" id="bench" ref={benchRef}>
            {config.moodCards.map((card, i) => {
              const safeCardImg = sanitizeImageUrl(card.imageUrl);
              const showCardImg = Boolean(safeCardImg) && !failedCardImages[i];
              return (
                <div
                  key={`${card.label}-${i}`}
                  className="card"
                  style={{ ['--card-label-size' as string]: `${card.labelSize ?? 15}px` }}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  onPointerDown={(e) => handleCardPointerDown(i, e)}
                  onPointerMove={(e) => handleCardPointerMove(i, e)}
                  onPointerUp={() => handleCardPointerEnd(i)}
                  onPointerCancel={() => handleCardPointerEnd(i)}
                >
                  <span className={`art ${card.artClass}`}>
                    {showCardImg ? (
                      <img
                        src={safeCardImg}
                        alt={card.label}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover block pointer-events-none"
                        onError={() => setFailedCardImages((prev) => ({ ...prev, [i]: true }))}
                      />
                    ) : null}
                  </span>
                  <em>{card.label}</em>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="band"
        style={{
          ['--band-h-size' as string]: `${fs.bandHeading}px`,
          ['--band-b-size' as string]: `${fs.bandBody}px`,
        }}
      >
        <div className="wrap">
          <div className="bandbox bandbox-vinyl">
            <div className="band-top">
              {/* Interactive Spinning Vinyl Turntable synced with SoundCloud */}
              <button
                type="button"
                className={`vinyl-deck${vinylSpinning ? ' is-playing' : ''}`}
                aria-pressed={vinylSpinning}
                aria-label={vinylSpinning ? 'Pause music and vinyl' : 'Play music and spin vinyl'}
                onClick={handleMusicToggle}
              >
                <span className="vinyl-platter" aria-hidden="true">
                  <span className="vinyl-disc">
                    <span className="vinyl-grooves" />
                    <span className="vinyl-sheen" />
                    <span className="vinyl-label">
                      <span className="vinyl-label-ring" />
                      <b>{labelInitial}</b>
                      <span className="vinyl-hole" />
                    </span>
                  </span>
                </span>
                <span className="vinyl-arm" aria-hidden="true">
                  <span className="vinyl-arm-pivot" />
                  <span className="vinyl-arm-rod" />
                  <span className="vinyl-arm-head" />
                </span>
              </button>

              <div className="band-copy">
                <h3>
                  {config.bandHeading}
                  <span className={`eq${eqActive || vinylSpinning ? ' on' : ''}`} id="eq" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                </h3>
                <p>{config.bandDescription}</p>
                {bandNotice ? (
                  <p role="status" className="mt-3 text-sm text-[#8c8c8c]">
                    {bandNotice}
                  </p>
                ) : null}
                <div className="row band-acts">
                  {soundCloudEmbedUrl ? (
                    <button
                      type="button"
                      className="btn"
                      id="riff"
                      aria-pressed={vinylSpinning}
                      onClick={handleMusicToggle}
                    >
                      {vinylSpinning ? (
                        <>
                          <Pause className="w-4 h-4 inline-block mr-2 align-text-bottom fill-current" />
                          Pause track
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 inline-block mr-2 align-text-bottom fill-current" />
                          Play track
                        </>
                      )}
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn" id="riff" onClick={playRiff}>
                        Play riff
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={handleMusicToggle}
                      >
                        {vinylSpinning ? 'Pause vinyl' : 'Spin vinyl'}
                      </button>
                    </>
                  )}
                  <a
                    className="btn ghost"
                    href={safeMusicUrl || 'https://soundcloud.com'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!safeMusicUrl) {
                        e.preventDefault();
                        setBandNotice('SoundCloud link has not been added in CMS yet.');
                      }
                    }}
                  >
                    <ExternalLink className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                    {isSoundCloud ? 'Open SoundCloud' : safeMusicUrl ? 'Listen on Spotify' : 'SoundCloud'}
                  </a>
                </div>
              </div>
            </div>

            {soundCloudEmbedUrl ? (
              <div className="vinyl-sc-wrap">
                <iframe
                  ref={scIframeRef}
                  title={`${config.brandName} SoundCloud player`}
                  src={soundCloudEmbedUrl}
                  allow="autoplay"
                  className="vinyl-sc-iframe"
                />
              </div>
            ) : (
              <p className="vinyl-sc-empty">
                Paste a SoundCloud track or playlist link in <strong>CMS → Studio &amp; Profile</strong> to stream your music right here.
              </p>
            )}
          </div>
        </div>
      </section>

      <section
        id="about"
        style={{
          ['--sec-h-size' as string]: `${fs.aboutHeading}px`,
          ['--about-b-size' as string]: `${fs.aboutBody}px`,
        }}
      >
        <div className="wrap">
          <div
            className={`about${config.profileImageAlign === 'left' ? ' is-left' : ' is-right'}`}
            style={{
              ['--profile-photo-w' as string]: `${config.profileImageSize || 360}px`,
              ['--profile-photo-ratio' as string]: profileFrame.aspect || '4/5',
              ['--profile-img-fit' as string]: profileFrame.fit,
              ['--profile-img-pos' as string]: `${profileFrame.posX}% ${profileFrame.posY}%`,
              ['--profile-img-zoom' as string]: `${profileFrame.zoom / 100}`,
            }}
          >
            <div className="about-copy">
              <h2>{config.aboutHeading}</h2>
              <p>{config.aboutParagraph1}</p>
              {config.aboutParagraph2 ? <p>{config.aboutParagraph2}</p> : null}
              <div className="stats">
                {config.stats.map((stat, i) => (
                  <div key={`${stat.label}-${i}`}>
                    <b
                      data-n={stat.target}
                      data-idx={i}
                      ref={(el) => {
                        statRefs.current[i] = el;
                      }}
                    >
                      {statValues[i] ?? '0'}
                    </b>
                    <span>{stat.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div
              className="photo overflow-hidden"
              role={safeProfileUrl && !profileImgError ? undefined : 'img'}
              aria-label={safeProfileUrl && !profileImgError ? undefined : 'Profile photo slot'}
            >
              {safeProfileUrl && !profileImgError ? (
                <img
                  src={safeProfileUrl}
                  alt={config.brandName}
                  referrerPolicy="no-referrer"
                  className="profile-photo-img"
                  onError={() => setProfileImgError(true)}
                />
              ) : (
                'Your photo'
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
