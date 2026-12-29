import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  DEFAULT_HERO_FRAME,
  DEFAULT_PROFILE_FRAME,
  DEFAULT_SITE_CONFIG,
  DEFAULT_SITE_FONT_SIZES,
  DEFAULT_VIDEOS,
  DEFAULT_WORKS,
  DEFAULT_WORK_FRAME,
  extractYouTubeId,
  normalizeYouTubeUrl,
  sanitizeImageUrl,
  sanitizeUrl,
  type FrameAspect,
  type ImageFrame,
  type SiteConfig,
  type SiteFontSizes,
  type VideoItem,
  type WorkItem,
} from '../data/portfolio';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from '../firebase';

function clampString(value: string, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

function requiredString(value: string, fallback: string, maxLength: number, minLength = 1): string {
  const cleaned = clampString(value, maxLength);
  return cleaned.length >= minLength ? cleaned : fallback.slice(0, maxLength);
}

function normalizeAlign(val: unknown, fallback: 'left' | 'right' = 'right'): 'left' | 'right' {
  return val === 'left' || val === 'right' ? val : fallback;
}

function normalizeSizePreset(val: unknown, fallback: 'sm' | 'md' | 'lg' = 'md'): 'sm' | 'md' | 'lg' {
  return val === 'sm' || val === 'md' || val === 'lg' ? val : fallback;
}

function normalizeHeroAspect(val: unknown, fallback: FrameAspect = '4/5'): FrameAspect {
  return val === '4/5' || val === '1/1' || val === '3/4' || val === '4/3' || val === '16/9'
    ? val
    : fallback;
}

function normalizeWorksLayout(val: unknown): 'showcase' | 'grid' | 'list' {
  return val === 'showcase' || val === 'grid' || val === 'list' ? val : 'showcase';
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeImageFrame(raw: Partial<ImageFrame> | undefined, fallback: ImageFrame): ImageFrame {
  return {
    zoom: clampNumber(raw?.zoom, 50, 250, fallback.zoom),
    posX: clampNumber(raw?.posX, 0, 100, fallback.posX),
    posY: clampNumber(raw?.posY, 0, 100, fallback.posY),
    fit: raw?.fit === 'contain' ? 'contain' : 'cover',
    aspect: normalizeHeroAspect(raw?.aspect, fallback.aspect),
  };
}

function normalizeSiteFontSizes(raw: Partial<SiteFontSizes> | undefined): SiteFontSizes {
  const d = DEFAULT_SITE_FONT_SIZES;
  return {
    brand: clampNumber(raw?.brand, 14, 40, d.brand),
    heroTitle: clampNumber(raw?.heroTitle, 48, 240, d.heroTitle),
    heroTagline: clampNumber(raw?.heroTagline, 14, 42, d.heroTagline),
    statusText: clampNumber(raw?.statusText, 11, 24, d.statusText),
    ctaText: clampNumber(raw?.ctaText, 12, 24, d.ctaText),
    footerText: clampNumber(raw?.footerText, 11, 24, d.footerText),
    worksHeading: clampNumber(raw?.worksHeading, 24, 120, d.worksHeading),
    worksSubheading: clampNumber(raw?.worksSubheading, 12, 36, d.worksSubheading),
    videosHeading: clampNumber(raw?.videosHeading, 24, 120, d.videosHeading),
    videosSubheading: clampNumber(raw?.videosSubheading, 12, 36, d.videosSubheading),
    servicesHeading: clampNumber(raw?.servicesHeading, 24, 120, d.servicesHeading),
    servicesSubheading: clampNumber(raw?.servicesSubheading, 12, 36, d.servicesSubheading),
    aboutHeading: clampNumber(raw?.aboutHeading, 24, 120, d.aboutHeading),
    aboutBody: clampNumber(raw?.aboutBody, 12, 36, d.aboutBody),
    bandHeading: clampNumber(raw?.bandHeading, 20, 84, d.bandHeading),
    bandBody: clampNumber(raw?.bandBody, 12, 32, d.bandBody),
    benchHeading: clampNumber(raw?.benchHeading, 24, 120, d.benchHeading),
    benchSubheading: clampNumber(raw?.benchSubheading, 12, 36, d.benchSubheading),
    contactHeading: clampNumber(raw?.contactHeading, 24, 120, d.contactHeading),
    contactSubheading: clampNumber(raw?.contactSubheading, 12, 36, d.contactSubheading),
    contactEmail: clampNumber(raw?.contactEmail, 20, 120, d.contactEmail),
  };
}

function normalizeSitePayload(config: SiteConfig) {
  const heroFrame = normalizeImageFrame(config.heroFrame, {
    ...DEFAULT_HERO_FRAME,
    aspect: normalizeHeroAspect(config.heroImageAspect, '4/5'),
  });
  const profileFrame = normalizeImageFrame(config.profileFrame, DEFAULT_PROFILE_FRAME);

  return {
    brandName: requiredString(config.brandName, 'Alexander Reinaldo', 60),
    heroLine1: requiredString(config.heroLine1, 'MUNDO', 24),
    heroLine2: clampString(config.heroLine2, 24),
    heroTagline: requiredString(config.heroTagline, DEFAULT_SITE_CONFIG.heroTagline, 240),
    heroImageUrl: clampString(sanitizeImageUrl(config.heroImageUrl), 300),
    heroImageSize: clampNumber(config.heroImageSize, 140, 560, 260),
    heroImageAlign: normalizeAlign(config.heroImageAlign, 'right'),
    heroImageAspect: heroFrame.aspect,
    heroFrame,
    statusText: clampString(config.statusText, 80),
    showStatus: Boolean(config.showStatus),
    primaryCta: requiredString(config.primaryCta, 'View works', 40),
    secondaryCta: requiredString(config.secondaryCta, 'Start a project', 40),
    worksHeading: requiredString(config.worksHeading, 'Selected works', 80),
    worksSubheading: clampString(config.worksSubheading, 260),
    worksLayout: normalizeWorksLayout(config.worksLayout),
    worksCardSize: normalizeSizePreset(config.worksCardSize, 'md'),
    videosHeading: requiredString(config.videosHeading, 'Video gallery', 80),
    videosSubheading: clampString(config.videosSubheading, 260),
    servicesHeading: requiredString(config.servicesHeading, 'Services', 80),
    servicesSubheading: clampString(config.servicesSubheading, 260),
    services: (Array.isArray(config.services) ? config.services : DEFAULT_SITE_CONFIG.services)
      .slice(0, 12)
      .map((item) => ({
        title: requiredString(item.title, 'Service', 60),
        description: clampString(item.description || '', 240),
        titleSize: clampNumber(item.titleSize, 16, 56, 30),
        descSize: clampNumber(item.descSize, 12, 28, 15),
      })),
    benchHeading: requiredString(config.benchHeading, 'Workbench', 80),
    benchSubheading: clampString(config.benchSubheading, 260),
    moodCards: (Array.isArray(config.moodCards) ? config.moodCards : DEFAULT_SITE_CONFIG.moodCards)
      .slice(0, 12)
      .map((card) => ({
        label: requiredString(card.label, 'Card', 40),
        artClass: /^a[0-5]$/.test(card.artClass) ? card.artClass : 'a0',
        imageUrl: clampString(sanitizeImageUrl(card.imageUrl), 300),
        labelSize: clampNumber(card.labelSize, 10, 28, 15),
      })),
    bandHeading: requiredString(config.bandHeading, 'Outside design, I play in a band', 120),
    bandDescription: clampString(config.bandDescription, 320),
    spotifyUrl: clampString(sanitizeUrl(config.spotifyUrl), 300),
    aboutHeading: requiredString(config.aboutHeading, 'About', 80),
    aboutParagraph1: clampString(config.aboutParagraph1, 1000),
    aboutParagraph2: clampString(config.aboutParagraph2, 1000),
    profileImageUrl: clampString(sanitizeImageUrl(config.profileImageUrl), 300),
    profileImageSize: clampNumber(config.profileImageSize, 160, 560, 360),
    profileImageAlign: normalizeAlign(config.profileImageAlign, 'right'),
    profileFrame,
    stats: (Array.isArray(config.stats) ? config.stats : DEFAULT_SITE_CONFIG.stats)
      .slice(0, 6)
      .map((s) => ({
        target: Math.max(0, Math.min(99999, Math.round(Number(s.target) || 0))),
        label: requiredString(s.label, 'Stat', 60),
      })),
    contactHeading: requiredString(config.contactHeading, 'Have a project?', 80),
    contactSubheading: clampString(config.contactSubheading, 260),
    contactEmail: requiredString(config.contactEmail, 'hello@yourname.com', 120, 3),
    projectNeeds: (Array.isArray(config.projectNeeds)
      ? config.projectNeeds
      : DEFAULT_SITE_CONFIG.projectNeeds
    )
      .slice(0, 12)
      .map((n) => clampString(n, 40))
      .filter(Boolean),
    instagramUrl: clampString(sanitizeUrl(config.instagramUrl), 300),
    behanceUrl: clampString(sanitizeUrl(config.behanceUrl), 300),
    footerText: requiredString(config.footerText, 'You can call me Alex/ Aldo!', 80),
    fontSizes: normalizeSiteFontSizes(config.fontSizes),
  };
}

function normalizeWorkPayload(work: Omit<WorkItem, 'id'>, indexFallback = 0) {
  return {
    title: requiredString(work.title, 'New Project', 100),
    category: requiredString(work.category, 'Poster', 40),
    year: requiredString(work.year, String(new Date().getFullYear()), 16),
    client: requiredString(work.client, 'Client', 100),
    role: requiredString(work.role, 'Graphic design', 120),
    result: requiredString(work.result, 'Completed', 120),
    description: requiredString(work.description, 'Case study overview.', 1200),
    artClass: /^a[0-5]$/.test(work.artClass) ? work.artClass : 'a0',
    imageUrl: clampString(sanitizeImageUrl(work.imageUrl), 300),
    displaySize: normalizeSizePreset(work.displaySize, 'md'),
    displayAlign: normalizeAlign(work.displayAlign, indexFallback % 2 === 0 ? 'left' : 'right'),
    mediaFrame: normalizeImageFrame(work.mediaFrame, DEFAULT_WORK_FRAME),
    titleSize: clampNumber(work.titleSize, 18, 84, 40),
    descSize: clampNumber(work.descSize, 12, 32, 16),
    order: Math.max(0, Math.min(10000, Math.round(Number(work.order ?? indexFallback)))),
  };
}

function normalizeVideoPayload(video: Omit<VideoItem, 'id'>, indexFallback = 0) {
  const youtubeId = extractYouTubeId(video.youtubeUrl || video.youtubeId);
  const youtubeUrl = normalizeYouTubeUrl(video.youtubeUrl || youtubeId);
  if (!youtubeId || !youtubeUrl) {
    throw new Error('Please enter a valid YouTube link (youtube.com or youtu.be).');
  }
  return {
    title: requiredString(video.title, 'Untitled Video', 100),
    youtubeUrl: clampString(youtubeUrl, 300),
    youtubeId,
    category: requiredString(video.category, 'Showreel', 40),
    year: requiredString(video.year, String(new Date().getFullYear()), 16),
    client: requiredString(video.client, 'Studio', 100),
    description: requiredString(video.description, 'YouTube video showcase.', 1200),
    titleSize: clampNumber(video.titleSize, 16, 64, 26),
    descSize: clampNumber(video.descSize, 12, 32, 16),
    order: Math.max(0, Math.min(10000, Math.round(Number(video.order ?? indexFallback)))),
  };
}

export async function verifyAdminStatus(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchPortfolioContent(): Promise<{
  siteConfig: SiteConfig;
  works: WorkItem[];
  hasRemoteWorks: boolean;
  videos: VideoItem[];
  hasRemoteVideos: boolean;
}> {
  let siteConfig = DEFAULT_SITE_CONFIG;
  let works = DEFAULT_WORKS;
  let hasRemoteWorks = false;
  let videos = DEFAULT_VIDEOS;
  let hasRemoteVideos = false;

  try {
    const siteSnap = await getDoc(doc(db, 'portfolio', 'site'));
    if (siteSnap.exists()) {
      const data = siteSnap.data() as Partial<SiteConfig>;
      const heroFrame = normalizeImageFrame(data.heroFrame, {
        ...DEFAULT_HERO_FRAME,
        aspect: normalizeHeroAspect(data.heroImageAspect, DEFAULT_HERO_FRAME.aspect),
      });
      const profileFrame = normalizeImageFrame(data.profileFrame, DEFAULT_PROFILE_FRAME);
      siteConfig = {
        ...DEFAULT_SITE_CONFIG,
        ...data,
        heroImageSize: clampNumber(data.heroImageSize, 140, 560, DEFAULT_SITE_CONFIG.heroImageSize),
        heroImageAlign: normalizeAlign(data.heroImageAlign, DEFAULT_SITE_CONFIG.heroImageAlign),
        heroImageAspect: heroFrame.aspect,
        heroFrame,
        worksLayout: normalizeWorksLayout(data.worksLayout),
        worksCardSize: normalizeSizePreset(data.worksCardSize, DEFAULT_SITE_CONFIG.worksCardSize),
        profileImageSize: clampNumber(
          data.profileImageSize,
          160,
          560,
          DEFAULT_SITE_CONFIG.profileImageSize
        ),
        profileImageAlign: normalizeAlign(
          data.profileImageAlign,
          DEFAULT_SITE_CONFIG.profileImageAlign
        ),
        profileFrame,
        services: Array.isArray(data.services) ? data.services : DEFAULT_SITE_CONFIG.services,
        moodCards: Array.isArray(data.moodCards) ? data.moodCards : DEFAULT_SITE_CONFIG.moodCards,
        stats: Array.isArray(data.stats) ? data.stats : DEFAULT_SITE_CONFIG.stats,
        projectNeeds: Array.isArray(data.projectNeeds)
          ? data.projectNeeds
          : DEFAULT_SITE_CONFIG.projectNeeds,
        fontSizes: normalizeSiteFontSizes(data.fontSizes),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'portfolio/site');
  }

  try {
    const q = query(collection(db, 'works'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    if (!snap.empty) {
      hasRemoteWorks = true;
      works = snap.docs.map((d, idx) => {
        const raw = d.data() as Partial<WorkItem>;
        return {
          id: d.id,
          title: raw.title || 'Untitled',
          category: raw.category || 'Poster',
          year: raw.year || '2026',
          client: raw.client || '-',
          role: raw.role || '-',
          result: raw.result || '-',
          description: raw.description || '-',
          artClass: raw.artClass || 'a0',
          imageUrl: raw.imageUrl || '',
          displaySize: normalizeSizePreset(raw.displaySize, 'md'),
          displayAlign: normalizeAlign(raw.displayAlign, idx % 2 === 0 ? 'left' : 'right'),
          mediaFrame: normalizeImageFrame(raw.mediaFrame, DEFAULT_WORK_FRAME),
          titleSize: clampNumber(raw.titleSize, 18, 84, 40),
          descSize: clampNumber(raw.descSize, 12, 32, 16),
          order: typeof raw.order === 'number' ? raw.order : idx,
        };
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'works');
  }

  try {
    const q = query(collection(db, 'videos'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    if (!snap.empty) {
      hasRemoteVideos = true;
      videos = snap.docs
        .map((d, idx) => {
          const raw = d.data() as Partial<VideoItem>;
          const youtubeId = extractYouTubeId(raw.youtubeId || raw.youtubeUrl || '');
          const youtubeUrl = normalizeYouTubeUrl(raw.youtubeUrl || youtubeId);
          return {
            id: d.id,
            title: raw.title || 'Untitled Video',
            youtubeUrl,
            youtubeId,
            category: raw.category || 'Showreel',
            year: raw.year || '2026',
            client: raw.client || '-',
            description: raw.description || '-',
            titleSize: clampNumber(raw.titleSize, 16, 64, 26),
            descSize: clampNumber(raw.descSize, 12, 32, 16),
            order: typeof raw.order === 'number' ? raw.order : idx,
          };
        })
        .filter((v) => Boolean(v.youtubeId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'videos');
  }

  return { siteConfig, works, hasRemoteWorks, videos, hasRemoteVideos };
}

export function subscribeToPortfolioContent(
  callback: (res: {
    siteConfig: SiteConfig;
    works: WorkItem[];
    hasRemoteWorks: boolean;
    videos: VideoItem[];
    hasRemoteVideos: boolean;
  }) => void
): () => void {
  let siteConfig = DEFAULT_SITE_CONFIG;
  let works = DEFAULT_WORKS;
  let hasRemoteWorks = false;
  let videos = DEFAULT_VIDEOS;
  let hasRemoteVideos = false;

  const emit = () => {
    callback({ siteConfig, works, hasRemoteWorks, videos, hasRemoteVideos });
  };

  const unsubSite = onSnapshot(
    doc(db, 'portfolio', 'site'),
    (siteSnap) => {
      if (siteSnap.exists()) {
        const data = siteSnap.data() as Partial<SiteConfig>;
        const heroFrame = normalizeImageFrame(data.heroFrame, {
          ...DEFAULT_HERO_FRAME,
          aspect: normalizeHeroAspect(data.heroImageAspect, DEFAULT_HERO_FRAME.aspect),
        });
        const profileFrame = normalizeImageFrame(data.profileFrame, DEFAULT_PROFILE_FRAME);
        siteConfig = {
          ...DEFAULT_SITE_CONFIG,
          ...data,
          heroImageSize: clampNumber(data.heroImageSize, 140, 560, DEFAULT_SITE_CONFIG.heroImageSize),
          heroImageAlign: normalizeAlign(data.heroImageAlign, DEFAULT_SITE_CONFIG.heroImageAlign),
          heroImageAspect: heroFrame.aspect,
          heroFrame,
          worksLayout: normalizeWorksLayout(data.worksLayout),
          worksCardSize: normalizeSizePreset(data.worksCardSize, DEFAULT_SITE_CONFIG.worksCardSize),
          profileImageSize: clampNumber(
            data.profileImageSize,
            160,
            560,
            DEFAULT_SITE_CONFIG.profileImageSize
          ),
          profileImageAlign: normalizeAlign(
            data.profileImageAlign,
            DEFAULT_SITE_CONFIG.profileImageAlign
          ),
          profileFrame,
          services: Array.isArray(data.services) ? data.services : DEFAULT_SITE_CONFIG.services,
          moodCards: Array.isArray(data.moodCards) ? data.moodCards : DEFAULT_SITE_CONFIG.moodCards,
          stats: Array.isArray(data.stats) ? data.stats : DEFAULT_SITE_CONFIG.stats,
          projectNeeds: Array.isArray(data.projectNeeds)
            ? data.projectNeeds
            : DEFAULT_SITE_CONFIG.projectNeeds,
          fontSizes: normalizeSiteFontSizes(data.fontSizes),
        };
      }
      emit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'portfolio/site');
    }
  );

  const unsubWorks = onSnapshot(
    query(collection(db, 'works'), orderBy('order', 'asc'), limit(50)),
    (snap) => {
      if (!snap.empty) {
        hasRemoteWorks = true;
        works = snap.docs.map((d, idx) => {
          const raw = d.data() as Partial<WorkItem>;
          return {
            id: d.id,
            title: raw.title || 'Untitled',
            category: raw.category || 'Poster',
            year: raw.year || '2026',
            client: raw.client || '-',
            role: raw.role || '-',
            result: raw.result || '-',
            description: raw.description || '-',
            artClass: raw.artClass || 'a0',
            imageUrl: raw.imageUrl || '',
            displaySize: normalizeSizePreset(raw.displaySize, 'md'),
            displayAlign: normalizeAlign(raw.displayAlign, idx % 2 === 0 ? 'left' : 'right'),
            mediaFrame: normalizeImageFrame(raw.mediaFrame, DEFAULT_WORK_FRAME),
            titleSize: clampNumber(raw.titleSize, 18, 84, 40),
            descSize: clampNumber(raw.descSize, 12, 32, 16),
            order: typeof raw.order === 'number' ? raw.order : idx,
          };
        });
      } else {
        hasRemoteWorks = false;
        works = DEFAULT_WORKS;
      }
      emit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'works');
    }
  );

  const unsubVideos = onSnapshot(
    query(collection(db, 'videos'), orderBy('order', 'asc'), limit(50)),
    (snap) => {
      if (!snap.empty) {
        hasRemoteVideos = true;
        videos = snap.docs
          .map((d, idx) => {
            const raw = d.data() as Partial<VideoItem>;
            const youtubeId = extractYouTubeId(raw.youtubeId || raw.youtubeUrl || '');
            const youtubeUrl = normalizeYouTubeUrl(raw.youtubeUrl || youtubeId);
            return {
              id: d.id,
              title: raw.title || 'Untitled Video',
              youtubeUrl,
              youtubeId,
              category: raw.category || 'Showreel',
              year: raw.year || '2026',
              client: raw.client || '-',
              description: raw.description || '-',
              titleSize: clampNumber(raw.titleSize, 16, 64, 26),
              descSize: clampNumber(raw.descSize, 12, 32, 16),
              order: typeof raw.order === 'number' ? raw.order : idx,
            };
          })
          .filter((v) => Boolean(v.youtubeId));
      } else {
        hasRemoteVideos = false;
        videos = DEFAULT_VIDEOS;
      }
      emit();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'videos');
    }
  );

  return () => {
    unsubSite();
    unsubWorks();
    unsubVideos();
  };
}

export async function saveSiteConfig(config: SiteConfig): Promise<SiteConfig> {
  const payload = normalizeSitePayload(config);
  const path = 'portfolio/site';
  try {
    await setDoc(doc(db, 'portfolio', 'site'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return { ...config, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createWorkInFirestore(
  work: Omit<WorkItem, 'id'>,
  customId?: string
): Promise<WorkItem> {
  const safeId =
    customId && /^[a-zA-Z0-9_-]{1,128}$/.test(customId)
      ? customId
      : `work_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = normalizeWorkPayload(work);
  const path = `works/${safeId}`;
  try {
    await setDoc(doc(db, 'works', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: safeId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkInFirestore(work: WorkItem): Promise<WorkItem> {
  const payload = normalizeWorkPayload(work);
  const path = `works/${work.id}`;
  try {
    await updateDoc(doc(db, 'works', work.id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return { id: work.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkInFirestore(workId: string): Promise<void> {
  const path = `works/${workId}`;
  try {
    await deleteDoc(doc(db, 'works', workId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultWorksToFirestore(): Promise<WorkItem[]> {
  const created: WorkItem[] = [];
  for (let i = 0; i < DEFAULT_WORKS.length; i++) {
    const w = DEFAULT_WORKS[i];
    const saved = await createWorkInFirestore(
      {
        title: w.title,
        category: w.category,
        year: w.year,
        client: w.client,
        role: w.role,
        result: w.result,
        description: w.description,
        artClass: w.artClass,
        imageUrl: w.imageUrl,
        displaySize: w.displaySize,
        displayAlign: w.displayAlign,
        mediaFrame: w.mediaFrame,
        titleSize: w.titleSize,
        descSize: w.descSize,
        order: i,
      },
      w.id
    );
    created.push(saved);
  }
  return created;
}

export async function createVideoInFirestore(
  video: Omit<VideoItem, 'id'>,
  customId?: string
): Promise<VideoItem> {
  const safeId =
    customId && /^[a-zA-Z0-9_-]{1,128}$/.test(customId)
      ? customId
      : `video_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = normalizeVideoPayload(video);
  const path = `videos/${safeId}`;
  try {
    await setDoc(doc(db, 'videos', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: safeId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVideoInFirestore(video: VideoItem): Promise<VideoItem> {
  const payload = normalizeVideoPayload(video);
  const path = `videos/${video.id}`;
  try {
    await updateDoc(doc(db, 'videos', video.id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    return { id: video.id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVideoInFirestore(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultVideosToFirestore(): Promise<VideoItem[]> {
  const created: VideoItem[] = [];
  for (let i = 0; i < DEFAULT_VIDEOS.length; i++) {
    const v = DEFAULT_VIDEOS[i];
    const saved = await createVideoInFirestore(
      {
        title: v.title,
        youtubeUrl: v.youtubeUrl,
        youtubeId: v.youtubeId,
        category: v.category,
        year: v.year,
        client: v.client,
        description: v.description,
        titleSize: v.titleSize,
        descSize: v.descSize,
        order: i,
      },
      v.id
    );
    created.push(saved);
  }
  return created;
}

async function compressImageIfNeeded(file: File): Promise<{ contentType: string; base64Data: string }> {
  const readAsDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to read image file.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(blob);
    });

  if (file.type === 'image/gif' || file.size <= 1_500_000) {
    return { contentType: file.type, base64Data: await readAsDataUrl(file) };
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image for resizing.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1800;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { contentType: file.type, base64Data: await readAsDataUrl(file) };
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outType = file.type === 'image/png' ? 'image/png' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, 0.86));
    if (!blob) {
      return { contentType: file.type, base64Data: await readAsDataUrl(file) };
    }
    return { contentType: outType, base64Data: await readAsDataUrl(blob) };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadCmsImage(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first before uploading an image.');
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Image format must be JPG, PNG, WebP, or GIF.');
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Maximum source image size is 20MB.');
  }

  const { contentType, base64Data } = await compressImageIfNeeded(file);

  const idToken = await user.getIdToken();
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      contentType,
      base64Data,
    }),
  });

  const contentTypeHeader = res.headers.get('content-type') || '';
  if (!contentTypeHeader.includes('application/json')) {
    throw new Error(
      'Direct file upload is not available on static hosting (Cloudflare Pages). Please use "Pick from Drive" or paste a Google Drive share link instead.'
    );
  }

  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Failed to upload image.');
  }

  return data.url;
}
