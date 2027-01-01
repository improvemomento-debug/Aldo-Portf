import { useCallback, useEffect, useRef, useState } from 'react';
import { CmsSection } from './components/CmsSection';
import { ContactSection } from './components/ContactSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroSection } from './components/HeroSection';
import { RoyalBookIntro } from './components/RoyalBookIntro';
import { RoyalCurtain } from './components/RoyalCurtain';
import { StudioSection } from './components/StudioSection';
import { WorksSection } from './components/WorksSection';
import {
  DEFAULT_SITE_CONFIG,
  DEFAULT_VIDEOS,
  DEFAULT_WORKS,
  NAV_ITEMS,
  PAGE_TITLES,
  type PageId,
  type SiteConfig,
  type VideoItem,
  type WorkItem,
} from './data/portfolio';
import { subscribeToPortfolioContent } from './services/cmsService';

function normalizeHashToPage(value: string): PageId | null {
  const clean = value.trim().toLowerCase();
  if (clean === 'home' || clean === 'beranda') return 'home';
  if (clean === 'works' || clean === 'karya') return 'works';
  if (clean === 'studio') return 'studio';
  if (clean === 'contact' || clean === 'kontak') return 'contact';
  if (clean === 'cms') return 'cms';
  return null;
}

function getInitialPage(): PageId {
  if (typeof window === 'undefined') return 'home';
  const parsed = normalizeHashToPage(window.location.hash.slice(1));
  return parsed ?? 'home';
}

const PAGE_CHAPTERS: Record<PageId, string> = {
  home: 'Prologue',
  works: 'Chapter I',
  studio: 'Chapter II',
  contact: 'Chapter III',
  cms: 'Private Archive',
};

function PortfolioApp() {
  const [activePage, setActivePage] = useState<PageId>(getInitialPage);
  const [showBookIntro, setShowBookIntro] = useState<boolean>(() => getInitialPage() === 'home');
  const [homeEntered, setHomeEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return getInitialPage() !== 'home' || reduced;
  });
  const [homeAnimKey, setHomeAnimKey] = useState<number>(0);
  const [curtainLabel, setCurtainLabel] = useState<string>('');
  const [curtainChapter, setCurtainChapter] = useState<string>('');
  const [curtainActive, setCurtainActive] = useState<boolean>(false);
  const [curtainKey, setCurtainKey] = useState<number>(0);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [works, setWorks] = useState<WorkItem[]>(DEFAULT_WORKS);
  const [hasRemoteWorks, setHasRemoteWorks] = useState<boolean>(false);
  const [videos, setVideos] = useState<VideoItem[]>(DEFAULT_VIDEOS);
  const [hasRemoteVideos, setHasRemoteVideos] = useState<boolean>(false);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [finePointer, setFinePointer] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(hover: hover)').matches : false
  );

  const barRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const activePageRef = useRef<PageId>(activePage);
  const transitionTimerRef = useRef<number | null>(null);
  const curtainEndTimerRef = useRef<number | null>(null);
  const tapCountRef = useRef<number>(0);
  const tapResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    activePageRef.current = activePage;
    document.title = `${PAGE_TITLES[activePage]} | ${siteConfig.brandName}`;
  }, [activePage, siteConfig.brandName]);

  // Real-time live sync across phone, laptops, and all active devices
  useEffect(() => {
    const unsubscribe = subscribeToPortfolioContent((res) => {
      setSiteConfig(res.siteConfig);
      setWorks(res.works);
      setHasRemoteWorks(res.hasRemoteWorks);
      setVideos(res.videos);
      setHasRemoteVideos(res.hasRemoteVideos);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerMq = window.matchMedia('(hover: hover)');
    const onMotionChange = () => setReducedMotion(motionMq.matches);
    const onPointerChange = () => setFinePointer(pointerMq.matches);
    motionMq.addEventListener('change', onMotionChange);
    pointerMq.addEventListener('change', onPointerChange);
    return () => {
      motionMq.removeEventListener('change', onMotionChange);
      pointerMq.removeEventListener('change', onPointerChange);
    };
  }, []);

  const navigateTo = useCallback(
    (target: PageId, updateHash = true) => {
      if (updateHash && window.location.hash !== `#${target}`) {
        window.location.hash = `#${target}`;
        return;
      }

      if (target === activePageRef.current) return;

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (curtainEndTimerRef.current !== null) {
        window.clearTimeout(curtainEndTimerRef.current);
      }

      setCurtainLabel(PAGE_TITLES[target]);
      setCurtainChapter(PAGE_CHAPTERS[target]);
      setCurtainKey((prev) => prev + 1);
      setCurtainActive(true);

      const swapDelay = reducedMotion ? 160 : 680;
      const endDelay = reducedMotion ? 480 : 1520;

      transitionTimerRef.current = window.setTimeout(() => {
        setActivePage(target);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }, swapDelay);

      curtainEndTimerRef.current = window.setTimeout(() => {
        setCurtainActive(false);
      }, endDelay);
    },
    [reducedMotion]
  );

  useEffect(() => {
    const onHashChange = () => {
      const nextPage = normalizeHashToPage(window.location.hash.slice(1));
      if (!nextPage) return;
      if (nextPage !== 'home') {
        setShowBookIntro(false);
        setHomeEntered(true);
      }
      navigateTo(nextPage, false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (curtainEndTimerRef.current !== null) {
        window.clearTimeout(curtainEndTimerRef.current);
      }
    };
  }, [navigateTo]);

  // Secret keyboard shortcut (Ctrl+Shift+L / Cmd+Shift+L) to open hidden CMS
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setShowBookIntro(false);
        setHomeEntered(true);
        navigateTo('cms');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (tapResetTimerRef.current !== null) {
        window.clearTimeout(tapResetTimerRef.current);
      }
    };
  }, [navigateTo]);

  useEffect(() => {
    const onScroll = () => {
      const bar = barRef.current;
      if (!bar) return;
      const docEl = document.documentElement;
      const ratio = window.scrollY / Math.max(1, docEl.scrollHeight - window.innerHeight);
      bar.style.transform = `scaleX(${ratio})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activePage]);

  useEffect(() => {
    if (!finePointer) return;

    const cur = cursorRef.current;
    let tx = 0;
    let ty = 0;
    let px = 0;
    let py = 0;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (cur) {
        cur.style.opacity = '1';
        const target = e.target as HTMLElement | null;
        cur.classList.toggle('big', !!target?.closest('a, button, .card'));
      }

      if (!reducedMotion && e.pointerType !== 'touch') {
        const target = e.target as HTMLElement | null;
        const btn = target?.closest('.btn') as HTMLElement | null;
        document.querySelectorAll<HTMLElement>('.btn').forEach((el) => {
          if (el !== btn && el.style.transform) {
            el.style.transform = '';
          }
        });
        if (btn) {
          const r = btn.getBoundingClientRect();
          const dx = (e.clientX - r.left - r.width / 2) * 0.25;
          const dy = (e.clientY - r.top - r.height / 2) * 0.35;
          btn.style.transform = `translate(${dx}px, ${dy}px)`;
        }
      }
    };

    const onPointerLeaveWindow = () => {
      if (cur) cur.style.opacity = '0';
      document.querySelectorAll<HTMLElement>('.btn').forEach((el) => {
        el.style.transform = '';
      });
    };

    const follow = () => {
      px += (tx - px) * 0.2;
      py += (ty - py) * 0.2;
      if (cur) {
        cur.style.transform = `translate(${px}px, ${py}px)`;
      }
      rafId = requestAnimationFrame(follow);
    };

    window.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerleave', onPointerLeaveWindow);
    rafId = requestAnimationFrame(follow);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeaveWindow);
    };
  }, [finePointer, reducedMotion]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const handleSecretTap = (): boolean => {
    tapCountRef.current += 1;
    if (tapResetTimerRef.current !== null) {
      window.clearTimeout(tapResetTimerRef.current);
    }
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      navigateTo('cms');
      return true;
    }
    tapResetTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2000);
    return false;
  };

  const homeEntryClass =
    activePage === 'home' && !reducedMotion
      ? homeEntered
        ? 'home-entering'
        : 'home-pre-entry'
      : '';

  return (
    <>
      <div id="bar" ref={barRef} aria-hidden="true" />

      <header
        key={`top-${homeAnimKey}`}
        className={`top ${homeEntryClass}`.trim()}
        style={{ ['--brand-size' as string]: `${siteConfig.fontSizes.brand}px` }}
      >
        <a
          href="#home"
          className="select-none"
          onClick={(e) => {
            e.preventDefault();
            const opened = handleSecretTap();
            if (!opened) {
              navigateTo('home');
            }
          }}
        >
          {siteConfig.brandName}
        </a>
      </header>

      <nav
        key={`nav-${homeAnimKey}`}
        className={`tabs ${homeEntryClass}`.trim()}
        aria-label="Main navigation"
      >
        <div className="wrap">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  aria-current={activePage === item.id ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo(item.id);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <main id="top">
        <div className={`page${activePage === 'home' ? ' on' : ''}`} id="p-home">
          <HeroSection
            active={activePage === 'home'}
            revealed={homeEntered}
            replayKey={homeAnimKey}
            reducedMotion={reducedMotion}
            config={siteConfig}
            onNavigate={(page) => navigateTo(page)}
          />
        </div>

        <div className={`page${activePage === 'works' ? ' on' : ''}`} id="p-works">
          <WorksSection
            finePointer={finePointer}
            reducedMotion={reducedMotion}
            config={siteConfig}
            works={works}
            videos={videos}
          />
        </div>

        <div className={`page${activePage === 'studio' ? ' on' : ''}`} id="p-studio">
          <StudioSection
            active={activePage === 'studio'}
            reducedMotion={reducedMotion}
            config={siteConfig}
          />
        </div>

        <div className={`page${activePage === 'contact' ? ' on' : ''}`} id="p-contact">
          <ContactSection config={siteConfig} />
        </div>

        <div className={`page${activePage === 'cms' ? ' on' : ''}`} id="p-cms">
          <CmsSection
            siteConfig={siteConfig}
            works={works}
            hasRemoteWorks={hasRemoteWorks}
            videos={videos}
            hasRemoteVideos={hasRemoteVideos}
            onSiteConfigSaved={(next) => setSiteConfig(next)}
            onWorksChanged={(nextWorks, remoteFlag) => {
              setWorks(nextWorks);
              setHasRemoteWorks(remoteFlag);
            }}
            onVideosChanged={(nextVideos, remoteFlag) => {
              setVideos(nextVideos);
              setHasRemoteVideos(remoteFlag);
            }}
            onNavigate={(page) => navigateTo(page)}
          />
        </div>
      </main>

      <footer
        key={`ft-${homeAnimKey}`}
        className={homeEntryClass || undefined}
        style={{ ['--footer-size' as string]: `${siteConfig.fontSizes.footerText}px` }}
      >
        <div className="wrap">
          <span className="select-none" onClick={() => handleSecretTap()}>
            {siteConfig.footerText}
          </span>
          <div className="footer-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                if (activePage !== 'home') {
                  navigateTo('home');
                }
                setHomeEntered(false);
                setHomeAnimKey((k) => k + 1);
                setShowBookIntro(true);
              }}
            >
              Replay book
            </button>
            <button type="button" className="btn ghost" id="up" onClick={scrollToTop}>
              Back to top
            </button>
          </div>
        </div>
      </footer>

      {showBookIntro ? (
        <RoyalBookIntro
          key={`intro-${homeAnimKey}`}
          config={siteConfig}
          reducedMotion={reducedMotion}
          onEntryStart={() => setHomeEntered(true)}
          onComplete={() => {
            setHomeEntered(true);
            setShowBookIntro(false);
          }}
        />
      ) : null}

      <RoyalCurtain
        key={curtainKey}
        active={curtainActive}
        label={curtainLabel}
        chapter={curtainChapter}
        reducedMotion={reducedMotion}
      />
      <div className="cur" id="cur" ref={cursorRef} aria-hidden="true" />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortfolioApp />
    </ErrorBoundary>
  );
}
