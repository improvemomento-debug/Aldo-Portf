import type { CSSProperties } from 'react';

export type PageId = 'home' | 'works' | 'studio' | 'contact' | 'cms';

export type PhotoAlign = 'left' | 'right';
export type FrameAspect = '4/5' | '1/1' | '3/4' | '4/3' | '16/9';
export type HeroAspect = FrameAspect;
export type ImageFit = 'cover' | 'contain';
export type WorksLayout = 'showcase' | 'grid' | 'list';
export type SizePreset = 'sm' | 'md' | 'lg';

export interface ImageFrame {
  zoom: number;
  posX: number;
  posY: number;
  fit: ImageFit;
  aspect: FrameAspect;
}

export interface SiteFontSizes {
  brand: number;
  heroTitle: number;
  heroTagline: number;
  statusText: number;
  ctaText: number;
  footerText: number;
  worksHeading: number;
  worksSubheading: number;
  videosHeading: number;
  videosSubheading: number;
  servicesHeading: number;
  servicesSubheading: number;
  aboutHeading: number;
  aboutBody: number;
  bandHeading: number;
  bandBody: number;
  benchHeading: number;
  benchSubheading: number;
  contactHeading: number;
  contactSubheading: number;
  contactEmail: number;
}

export const DEFAULT_HERO_FRAME: ImageFrame = {
  zoom: 100,
  posX: 50,
  posY: 50,
  fit: 'cover',
  aspect: '4/5',
};

export const DEFAULT_PROFILE_FRAME: ImageFrame = {
  zoom: 100,
  posX: 50,
  posY: 50,
  fit: 'cover',
  aspect: '4/5',
};

export const DEFAULT_WORK_FRAME: ImageFrame = {
  zoom: 100,
  posX: 50,
  posY: 50,
  fit: 'cover',
  aspect: '4/3',
};

export const DEFAULT_SITE_FONT_SIZES: SiteFontSizes = {
  brand: 21,
  heroTitle: 160,
  heroTagline: 21,
  statusText: 15,
  ctaText: 16,
  footerText: 14,
  worksHeading: 72,
  worksSubheading: 17,
  videosHeading: 72,
  videosSubheading: 17,
  servicesHeading: 72,
  servicesSubheading: 17,
  aboutHeading: 72,
  aboutBody: 17,
  bandHeading: 46,
  bandBody: 17,
  benchHeading: 72,
  benchSubheading: 17,
  contactHeading: 72,
  contactSubheading: 17,
  contactEmail: 76,
};

export function getImageFrameStyle(frame?: Partial<ImageFrame>): CSSProperties {
  const zoom = typeof frame?.zoom === 'number' ? frame.zoom : 100;
  const posX = typeof frame?.posX === 'number' ? frame.posX : 50;
  const posY = typeof frame?.posY === 'number' ? frame.posY : 50;
  const fit: ImageFit = frame?.fit === 'contain' ? 'contain' : 'cover';

  return {
    objectFit: fit,
    objectPosition: `${posX}% ${posY}%`,
    transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
    transformOrigin: `${posX}% ${posY}%`,
  };
}

export interface WorkItem {
  id: string;
  title: string;
  category: string;
  year: string;
  client: string;
  role: string;
  result: string;
  description: string;
  artClass: string;
  imageUrl: string;
  displaySize: SizePreset;
  displayAlign: PhotoAlign;
  mediaFrame: ImageFrame;
  titleSize: number;
  descSize: number;
  order: number;
}

export interface VideoItem {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeId: string;
  category: string;
  year: string;
  client: string;
  description: string;
  titleSize: number;
  descSize: number;
  order: number;
}

export interface ServiceItem {
  title: string;
  description: string;
  titleSize?: number;
  descSize?: number;
}

export interface MoodCardSpec {
  label: string;
  artClass: string;
  imageUrl: string;
  labelSize?: number;
}

export interface StatItem {
  target: number;
  label: string;
}

export interface SiteConfig {
  brandName: string;
  heroLine1: string;
  heroLine2: string;
  heroTagline: string;
  heroImageUrl: string;
  heroImageSize: number;
  heroImageAlign: PhotoAlign;
  heroImageAspect: HeroAspect;
  heroFrame: ImageFrame;
  statusText: string;
  showStatus: boolean;
  primaryCta: string;
  secondaryCta: string;
  worksHeading: string;
  worksSubheading: string;
  worksLayout: WorksLayout;
  worksCardSize: SizePreset;
  videosHeading: string;
  videosSubheading: string;
  servicesHeading: string;
  servicesSubheading: string;
  services: ServiceItem[];
  benchHeading: string;
  benchSubheading: string;
  moodCards: MoodCardSpec[];
  bandHeading: string;
  bandDescription: string;
  spotifyUrl: string;
  aboutHeading: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  profileImageUrl: string;
  profileImageSize: number;
  profileImageAlign: PhotoAlign;
  profileFrame: ImageFrame;
  stats: StatItem[];
  contactHeading: string;
  contactSubheading: string;
  contactEmail: string;
  projectNeeds: string[];
  instagramUrl: string;
  behanceUrl: string;
  footerText: string;
  fontSizes: SiteFontSizes;
}

export const PAGE_TITLES: Record<PageId, string> = {
  home: 'Home',
  works: 'Works',
  studio: 'Studio',
  contact: 'Contact',
  cms: 'CMS',
};

export const NAV_ITEMS: { id: Exclude<PageId, 'cms'>; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'works', label: 'Works' },
  { id: 'studio', label: 'Studio' },
  { id: 'contact', label: 'Contact' },
];

export const ART_CLASSES = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5'] as const;

export const DEFAULT_WORKS: WorkItem[] = [
  {
    id: 'work-0',
    title: 'Noise Night',
    category: 'Poster',
    year: '2026',
    client: 'Noise Collective',
    role: 'Illustration & typography',
    result: 'Sold out show',
    description:
      'Two-color screenprint poster for an underground collective gig. Outline the brief, concept, and print production here.',
    artClass: 'a0',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'left',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 0,
  },
  {
    id: 'work-1',
    title: 'Album Title',
    category: 'Cover',
    year: '2026',
    client: 'Band Name',
    role: 'Art direction & layout',
    result: 'Physical & digital release',
    description: 'Debut album artwork. Walk through the process from rough sketches to final masters.',
    artClass: 'a1',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'right',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 1,
  },
  {
    id: 'work-2',
    title: 'Tour Tee',
    category: 'Merch',
    year: '2025',
    client: 'Band Name',
    role: 'Design & print production',
    result: '300 shirts sold in one month',
    description: 'Merchandise shirt design for a six-city run. Note screenprint separations and run size.',
    artClass: 'a2',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'left',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 2,
  },
  {
    id: 'work-3',
    title: 'Black Coffee',
    category: 'Identity',
    year: '2025',
    client: 'Black Coffee',
    role: 'Logo & brand guidelines',
    result: 'Rolled out across 3 locations',
    description:
      'Complete visual identity system for an independent coffee shop. Detail the final deliverables handed off.',
    artClass: 'a3',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'right',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 3,
  },
  {
    id: 'work-4',
    title: 'Zine Issue One',
    category: 'Zine',
    year: '2025',
    client: 'Personal project',
    role: 'Editorial & layout',
    result: 'First print run sold out',
    description: '24-page independent print zine documenting the local scene and DIY venues.',
    artClass: 'a4',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'left',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 4,
  },
  {
    id: 'work-5',
    title: 'Band Logo',
    category: 'Identity',
    year: '2024',
    client: 'Band Name',
    role: 'Custom logotype',
    result: 'Used across all band releases',
    description: 'Custom hand-drawn logotype for a hardcore outfit. Explain the letterform choices.',
    artClass: 'a5',
    imageUrl: '',
    displaySize: 'md',
    displayAlign: 'right',
    mediaFrame: { ...DEFAULT_WORK_FRAME },
    titleSize: 40,
    descSize: 16,
    order: 5,
  },
];

export const DEFAULT_VIDEOS: VideoItem[] = [
  {
    id: 'video-0',
    title: 'Motion Reel 2026',
    youtubeUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    youtubeId: 'aqz-KE-bpKQ',
    category: 'Showreel',
    year: '2026',
    client: 'Studio Reel',
    description:
      'Selected kinetic typography, tour visuals, and animated artwork sequences compiled into one YouTube reel.',
    titleSize: 26,
    descSize: 16,
    order: 0,
  },
  {
    id: 'video-1',
    title: 'Live Stage Visuals',
    youtubeUrl: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    youtubeId: 'eRsGyueVLvQ',
    category: 'Visuals',
    year: '2025',
    client: 'Noise Collective',
    description:
      'Looping monochrome projection backdrop built for a headline warehouse set and festival tour.',
    titleSize: 26,
    descSize: 16,
    order: 1,
  },
  {
    id: 'video-2',
    title: 'Album Teaser Cut',
    youtubeUrl: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    youtubeId: 'R6MlUcmOul8',
    category: 'Music Video',
    year: '2025',
    client: 'Independent Release',
    description:
      'Short-form title sequence and animated cover teaser directed for a vinyl & streaming campaign.',
    titleSize: 26,
    descSize: 16,
    order: 2,
  },
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'Alexander Reinaldo',
  heroLine1: 'MUNDO',
  heroLine2: 'DEL ARTE',
  heroTagline:
    'Graphic designer for bands, brands, and live events. Posters, album covers, merch, and visual identity.',
  heroImageUrl: '',
  heroImageSize: 260,
  heroImageAlign: 'right',
  heroImageAspect: '4/5',
  heroFrame: { ...DEFAULT_HERO_FRAME },
  statusText: 'Booking new projects',
  showStatus: true,
  primaryCta: 'View works',
  secondaryCta: 'Start a project',
  worksHeading: 'Selected works',
  worksSubheading:
    'Filter by category, then click any project to read the case study. Replace placeholder patterns with your own artwork.',
  worksLayout: 'showcase',
  worksCardSize: 'md',
  videosHeading: 'Video gallery',
  videosSubheading:
    'Showreels, stage visuals, and motion cuts streamed straight from YouTube. Hover to preview, click to play.',
  servicesHeading: 'Services',
  servicesSubheading:
    'From initial concept to print-ready masters. Every project includes revisions and clear usage guidelines.',
  services: [
    {
      title: 'Gig posters',
      description: 'Event posters and flyers built for bands, collectives, and independent venues.',
      titleSize: 30,
      descSize: 15,
    },
    {
      title: 'Album covers',
      description: 'Artwork for singles, EPs, and full-lengths, formatted for both vinyl and streaming.',
      titleSize: 30,
      descSize: 15,
    },
    {
      title: 'Merchandise',
      description: 'Apparel, tote bags, stickers, and pins ready for screenprint production.',
      titleSize: 30,
      descSize: 15,
    },
    {
      title: 'Visual identity',
      description: 'Logos, palettes, typography, and brand systems for bands or independent businesses.',
      titleSize: 30,
      descSize: 15,
    },
  ],
  benchHeading: 'Workbench',
  benchSubheading:
    'Drag and toss the cards around. This is how I assemble visual references before designing.',
  moodCards: [
    { label: 'Poster', artClass: 'a0', imageUrl: '', labelSize: 15 },
    { label: 'Cover', artClass: 'a2', imageUrl: '', labelSize: 15 },
    { label: 'Merch', artClass: 'a3', imageUrl: '', labelSize: 15 },
    { label: 'Logo', artClass: 'a4', imageUrl: '', labelSize: 15 },
    { label: 'Zine', artClass: 'a1', imageUrl: '', labelSize: 15 },
  ],
  bandHeading: 'Outside design, I play in a band',
  bandDescription:
    "That's why I understand what musicians need: bold artwork, tight turnaround times, and realistic budgets.",
  spotifyUrl: '',
  aboutHeading: 'About',
  aboutParagraph1:
    'Write who you are here: how long you have been designing, the clients you partner with, and your workflow from brief to final masters.',
  aboutParagraph2:
    'Use this second paragraph for your preferred tools, print methods, and the kinds of collaborations you enjoy most.',
  profileImageUrl: '',
  profileImageSize: 360,
  profileImageAlign: 'right',
  profileFrame: { ...DEFAULT_PROFILE_FRAME },
  stats: [
    { target: 8, label: 'Years active' },
    { target: 120, label: 'Projects shipped' },
    { target: 40, label: 'Clients & bands' },
  ],
  contactHeading: 'Have a project?',
  contactSubheading:
    'Choose your project scope below, then send a brief via email. The subject and outline auto-fill for you.',
  contactEmail: 'hello@yourname.com',
  projectNeeds: ['Gig poster', 'Album cover', 'Merch', 'Visual identity', 'Motion / Video', 'Other'],
  instagramUrl: '',
  behanceUrl: '',
  footerText: 'You can call me Alex/ Aldo!',
  fontSizes: { ...DEFAULT_SITE_FONT_SIZES },
};

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const GOOGLE_DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{15,80}$/;

export function extractGoogleDriveId(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (
      host !== 'drive.google.com' &&
      host !== 'docs.google.com' &&
      host !== 'lh3.googleusercontent.com'
    ) {
      return '';
    }
    const idParam = url.searchParams.get('id');
    if (idParam && GOOGLE_DRIVE_ID_REGEX.test(idParam)) {
      return idParam;
    }
    const match = url.pathname.match(/\/(?:file|document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]{15,80})/);
    if (match && match[1]) {
      return match[1];
    }
    const directMatch = url.pathname.match(/^\/d\/([a-zA-Z0-9_-]{15,80})/);
    if (directMatch && directMatch[1]) {
      return directMatch[1];
    }
  } catch {
    return '';
  }
  return '';
}

export function getGoogleDriveImageUrl(fileId: string, width = 1600): string {
  if (!GOOGLE_DRIVE_ID_REGEX.test(fileId)) return '';
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w${width}`;
}

export function getGoogleDrivePreviewUrl(fileId: string): string {
  if (!GOOGLE_DRIVE_ID_REGEX.test(fileId)) return '';
  return `https://drive.google.com/file/d/${fileId}/preview`;
}

export function getGoogleDriveViewUrl(fileId: string): string {
  if (!GOOGLE_DRIVE_ID_REGEX.test(fileId)) return '';
  return `https://drive.google.com/file/d/${fileId}/view`;
}

export function sanitizeImageUrl(raw: string): string {
  const safe = sanitizeUrl(raw);
  if (!safe) return '';
  const driveId = extractGoogleDriveId(safe);
  if (driveId) {
    return getGoogleDriveImageUrl(driveId);
  }
  return safe;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function extractYouTubeId(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return YOUTUBE_ID_REGEX.test(seg) ? seg : '';
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
        return vParam;
      }
      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' ||
          segments[0] === 'shorts' ||
          segments[0] === 'live' ||
          segments[0] === 'v')
      ) {
        const candidate = segments[1];
        return YOUTUBE_ID_REGEX.test(candidate) ? candidate : '';
      }
    }
  } catch {
    return '';
  }
  return '';
}

export function normalizeYouTubeUrl(raw: string): string {
  const id = extractYouTubeId(raw);
  return id ? `https://www.youtube.com/watch?v=${id}` : '';
}

export function getYouTubeThumbnailUrl(
  youtubeId: string,
  quality: 'hqdefault' | 'mqdefault' | 'maxresdefault' = 'hqdefault'
): string {
  if (!YOUTUBE_ID_REGEX.test(youtubeId)) return '';
  return `https://i.ytimg.com/vi/${youtubeId}/${quality}.jpg`;
}

export function getYouTubePreviewEmbedUrl(youtubeId: string): string {
  if (!YOUTUBE_ID_REGEX.test(youtubeId)) return '';
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${youtubeId}&modestbranding=1&rel=0&playsinline=1`;
}

export function getYouTubePlayerEmbedUrl(youtubeId: string): string {
  if (!YOUTUBE_ID_REGEX.test(youtubeId)) return '';
  return `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
}

export function isSoundCloudUrl(raw: string): boolean {
  const safe = sanitizeUrl(raw);
  if (!safe) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase().replace(/^www\./, '');
    return (
      host === 'soundcloud.com' ||
      host === 'm.soundcloud.com' ||
      host === 'on.soundcloud.com' ||
      host === 'snd.sc'
    );
  } catch {
    return false;
  }
}

export function getSoundCloudEmbedUrl(raw: string): string {
  const safe = sanitizeUrl(raw);
  if (!safe || !isSoundCloudUrl(safe)) return '';
  return `https://w.soundcloud.com/player/?url=${encodeURIComponent(safe)}&color=%23d9b56c&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&show_artwork=true&visual=true`;
}

