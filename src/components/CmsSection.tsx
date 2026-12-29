import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  FolderOpen,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import {
  ART_CLASSES,
  DEFAULT_SITE_CONFIG,
  DEFAULT_WORK_FRAME,
  extractYouTubeId,
  getImageFrameStyle,
  getYouTubeThumbnailUrl,
  normalizeYouTubeUrl,
  sanitizeImageUrl,
  type FrameAspect,
  type ImageFit,
  type ImageFrame,
  type PageId,
  type PhotoAlign,
  type SiteConfig,
  type SiteFontSizes,
  type SizePreset,
  type VideoItem,
  type WorkItem,
  type WorksLayout,
} from '../data/portfolio';
import {
  ADMIN_EMAIL,
  auth,
  clearDriveAccessToken,
  getDriveAccessToken,
  signInWithGoogleForCms,
  signOutFromCms,
} from '../firebase';
import { DrivePickerModal, GoogleDriveBrowser, GoogleSignInButton } from './GoogleDriveBrowser';
import type { DriveFilter } from '../services/driveService';
import {
  createVideoInFirestore,
  createWorkInFirestore,
  deleteVideoInFirestore,
  deleteWorkInFirestore,
  saveSiteConfig,
  seedDefaultVideosToFirestore,
  seedDefaultWorksToFirestore,
  updateVideoInFirestore,
  updateWorkInFirestore,
  uploadCmsImage,
  verifyAdminStatus,
} from '../services/cmsService';

interface CmsSectionProps {
  siteConfig: SiteConfig;
  works: WorkItem[];
  hasRemoteWorks: boolean;
  videos: VideoItem[];
  hasRemoteVideos: boolean;
  onSiteConfigSaved: (next: SiteConfig) => void;
  onWorksChanged: (next: WorkItem[], hasRemote: boolean) => void;
  onVideosChanged: (next: VideoItem[], hasRemote: boolean) => void;
  onNavigate: (page: PageId) => void;
}

type CmsTab = 'home' | 'works' | 'videos' | 'drive' | 'services' | 'studio' | 'contact';

interface ImageFieldProps {
  label: string;
  imageUrl: string;
  fallbackArtClass?: string;
  onChange: (nextUrl: string) => void;
  onArtClassChange?: (nextArt: string) => void;
  onPickFromDrive?: (onSelected: (url: string) => void, title: string) => void;
}

function ImageField({
  label,
  imageUrl,
  fallbackArtClass,
  onChange,
  onArtClassChange,
  onPickFromDrive,
}: ImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const safeImg = sanitizeImageUrl(imageUrl);
  const isDriveFolderLink = /drive\.google\.com\/drive\/.*folders\//i.test(imageUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const uploadedUrl = await uploadCmsImage(file);
      onChange(uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="cms-field">
      <label className="cms-label">{label}</label>
      <div className="cms-media-row">
        <div className="cms-thumb">
          {safeImg && !isDriveFolderLink && !imgFailed ? (
            <img
              src={safeImg}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover block"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className={`art ${fallbackArtClass || 'a0'}`} />
          )}
        </div>
        <div className="cms-media-controls">
          <div className="cms-btn-row">
            {onPickFromDrive ? (
              <button
                type="button"
                className="btn cms-drive-btn"
                onClick={() => onPickFromDrive(onChange, `Select ${label} from Google Drive`)}
              >
                <FolderOpen className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                Pick from Drive
              </button>
            ) : null}
            <label className="btn ghost cms-upload-btn">
              <Upload className="w-4 h-4 inline-block mr-2 align-text-bottom" />
              {uploading ? 'Uploading...' : 'Local upload'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                disabled={uploading}
                onChange={handleFileChange}
              />
            </label>
            {imageUrl ? (
              <button type="button" className="btn ghost" onClick={() => onChange('')}>
                Use default pattern
              </button>
            ) : null}
          </div>
          <input
            type="text"
            className="cms-input"
            placeholder="Paste Google Drive file link (/file/d/...) or image URL (https://...)"
            value={imageUrl}
            onChange={(e) => onChange(e.target.value)}
          />
          {isDriveFolderLink ? (
            <p className="text-xs text-amber-300">
              Itu link <strong>folder</strong> Google Drive, bukan link 1 file foto. Klik tombol{' '}
              <strong>Pick from Drive</strong> di atas, atau buka foldernya di Drive lalu copy link
              langsung dari file fotonya (harus ada <code>/file/d/</code>).
            </p>
          ) : null}
          {imgFailed && !isDriveFolderLink ? (
            <p className="text-xs text-amber-300">
              Foto belum bisa dimuat. Pastikan di Google Drive akses file-nya diset ke{' '}
              <strong>Anyone with the link (Viewer)</strong>.
            </p>
          ) : null}
          {onArtClassChange ? (
            <div className="cms-art-picker">
              <span className="text-xs text-[#8c8c8c]">Fallback pattern:</span>
              {ART_CLASSES.map((art) => (
                <button
                  key={art}
                  type="button"
                  className="chip cms-chip-sm"
                  aria-pressed={fallbackArtClass === art}
                  onClick={() => onArtClassChange(art)}
                >
                  {art.toUpperCase()}
                </button>
              ))}
            </div>
          ) : null}
          {errorMsg ? <p className="text-xs text-red-400">{errorMsg}</p> : null}
        </div>
      </div>
    </div>
  );
}

interface FontControlProps {
  label: string;
  htmlFor?: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}

function FontControl({ label, htmlFor, value, min, max, onChange }: FontControlProps) {
  return (
    <div className="cms-input-head">
      <label className="cms-label" htmlFor={htmlFor}>
        {label}
      </label>
      <div className="cms-font-pill" title={`Font size: ${value}px`}>
        <span>Font</span>
        <input
          type="range"
          className="cms-font-range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-label={`${label} font size`}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span className="cms-font-num">{value}px</span>
      </div>
    </div>
  );
}

const FRAME_ASPECT_OPTIONS: FrameAspect[] = ['4/5', '1/1', '3/4', '4/3', '16/9'];

function clampPercent(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

interface PhotoLayoutStageProps {
  label: string;
  imageUrl: string;
  placeholderTitle: string;
  placeholderSubtitle: string;
  align: PhotoAlign;
  size: number;
  minSize: number;
  maxSize: number;
  frame: ImageFrame;
  onAlignChange: (next: PhotoAlign) => void;
  onSizeChange: (next: number) => void;
  onFrameChange: (next: ImageFrame) => void;
}

function PhotoLayoutStage({
  label,
  imageUrl,
  placeholderTitle,
  placeholderSubtitle,
  align,
  size,
  minSize,
  maxSize,
  frame,
  onAlignChange,
  onSizeChange,
  onFrameChange,
}: PhotoLayoutStageProps) {
  const safeImg = sanitizeImageUrl(imageUrl);
  const resizeDragRef = useRef<{
    startX: number;
    startY: number;
    startSize: number;
  } | null>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    startPosX: number;
    startPosY: number;
  } | null>(null);

  const clampSize = (value: number) =>
    Math.min(maxSize, Math.max(minSize, Math.round(value)));

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    resizeDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startSize: size,
    };

    const handleMove = (ev: PointerEvent) => {
      if (!resizeDragRef.current) return;
      const dx = ev.clientX - resizeDragRef.current.startX;
      const dy = ev.clientY - resizeDragRef.current.startY;
      onSizeChange(clampSize(resizeDragRef.current.startSize + (dx + dy) * 1.4));
    };

    const handleUp = () => {
      resizeDragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handlePanPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!safeImg) return;
    e.preventDefault();
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: frame.posX,
      startPosY: frame.posY,
    };

    const handleMove = (ev: PointerEvent) => {
      if (!panDragRef.current) return;
      const dx = ev.clientX - panDragRef.current.startX;
      const dy = ev.clientY - panDragRef.current.startY;
      onFrameChange({
        ...frame,
        posX: clampPercent(panDragRef.current.startPosX - dx * 0.45, 0, 100),
        posY: clampPercent(panDragRef.current.startPosY - dy * 0.45, 0, 100),
      });
    };

    const handleUp = () => {
      panDragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const previewWidth = Math.min(236, Math.max(68, Math.round(size * 0.42)));
  const previewAspect = frame.aspect.replace('/', ' / ');
  const presets: { label: string; value: number }[] = [
    { label: 'S', value: clampSize(minSize + (maxSize - minSize) * 0.15) },
    { label: 'M', value: clampSize(minSize + (maxSize - minSize) * 0.4) },
    { label: 'L', value: clampSize(minSize + (maxSize - minSize) * 0.72) },
    { label: 'XL', value: maxSize },
  ];

  return (
    <div className="cms-layout-stage">
      <div className="cms-section-bar mb-0">
        <span className="cms-label">{label}</span>
        <div className="cms-btn-row">
          <button
            type="button"
            className="chip cms-chip-sm"
            aria-pressed={align === 'left'}
            onClick={() => onAlignChange('left')}
          >
            <AlignLeft className="w-3.5 h-3.5 inline-block mr-1 align-text-bottom" />
            Left
          </button>
          <button
            type="button"
            className="chip cms-chip-sm"
            aria-pressed={align === 'right'}
            onClick={() => onAlignChange('right')}
          >
            <AlignRight className="w-3.5 h-3.5 inline-block mr-1 align-text-bottom" />
            Right
          </button>
        </div>
      </div>

      <div className={`cms-stage-preview${align === 'left' ? ' is-left' : ''}`}>
        <div className="cms-stage-text">
          <strong>{placeholderTitle || 'Headline'}</strong>
          <span>{placeholderSubtitle}</span>
        </div>
        <div
          className="cms-stage-photo"
          style={{ width: `${previewWidth}px`, aspectRatio: previewAspect }}
          title={safeImg ? 'Drag inside photo to adjust crop position' : undefined}
          onPointerDown={handlePanPointerDown}
        >
          {safeImg ? (
            <img
              src={safeImg}
              alt={label}
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full block pointer-events-none select-none"
              style={getImageFrameStyle(frame)}
            />
          ) : (
            <div className="art a0" />
          )}
          <div
            className="cms-stage-resize-handle"
            role="slider"
            tabIndex={0}
            aria-label={`${label} resize handle`}
            aria-valuemin={minSize}
            aria-valuemax={maxSize}
            aria-valuenow={size}
            title="Drag corner to resize frame"
            onPointerDown={handleResizePointerDown}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onSizeChange(clampSize(size + 15));
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onSizeChange(clampSize(size - 15));
              }
            }}
          >
            ↘
          </div>
        </div>
      </div>

      <div className="cms-grid">
        <div className="cms-field">
          <div className="flex items-center justify-between gap-2">
            <label className="cms-label">Frame Width ({size}px)</label>
            <div className="cms-btn-row">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="chip cms-chip-sm"
                  aria-pressed={Math.abs(size - p.value) <= 15}
                  onClick={() => onSizeChange(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            className="cms-range"
            min={minSize}
            max={maxSize}
            step={10}
            value={size}
            onChange={(e) => onSizeChange(clampSize(Number(e.target.value)))}
          />
        </div>

        <div className="cms-field">
          <div className="flex items-center justify-between gap-2">
            <label className="cms-label">Photo Scale Inside Frame ({frame.zoom}%)</label>
            <div className="cms-btn-row">
              {[75, 100, 135, 175].map((z) => (
                <button
                  key={z}
                  type="button"
                  className="chip cms-chip-sm"
                  aria-pressed={frame.zoom === z}
                  onClick={() => onFrameChange({ ...frame, zoom: z })}
                >
                  {z}%
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            className="cms-range"
            min={50}
            max={250}
            step={5}
            value={frame.zoom}
            onChange={(e) =>
              onFrameChange({ ...frame, zoom: clampPercent(Number(e.target.value), 50, 250) })
            }
          />
        </div>
      </div>

      <div className="cms-grid">
        <div className="cms-field">
          <label className="cms-label">Frame Fit Mode</label>
          <div className="cms-btn-row">
            {(
              [
                ['cover', 'Fill Frame (Crop)'],
                ['contain', 'Fit Whole Photo'],
              ] as [ImageFit, string][]
            ).map(([fitVal, fitLabel]) => (
              <button
                key={fitVal}
                type="button"
                className="chip cms-chip-sm"
                aria-pressed={frame.fit === fitVal}
                onClick={() => onFrameChange({ ...frame, fit: fitVal })}
              >
                {fitLabel}
              </button>
            ))}
            <button
              type="button"
              className="chip cms-chip-sm"
              onClick={() => onFrameChange({ ...frame, zoom: 100, posX: 50, posY: 50 })}
            >
              Center ({frame.posX}% / {frame.posY}%)
            </button>
          </div>
        </div>

        <div className="cms-field">
          <label className="cms-label">Frame Aspect Ratio</label>
          <div className="cms-btn-row">
            {FRAME_ASPECT_OPTIONS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                className="chip cms-chip-sm"
                aria-pressed={frame.aspect === ratio}
                onClick={() => onFrameChange({ ...frame, aspect: ratio })}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface MediaFrameEditorProps {
  imageUrl: string;
  artClass: string;
  frame: ImageFrame;
  onFrameChange: (next: ImageFrame) => void;
}

function MediaFrameEditor({ imageUrl, artClass, frame, onFrameChange }: MediaFrameEditorProps) {
  const safeImg = sanitizeImageUrl(imageUrl);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    startPosX: number;
    startPosY: number;
  } | null>(null);

  const handlePanPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!safeImg) return;
    e.preventDefault();
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPosX: frame.posX,
      startPosY: frame.posY,
    };

    const handleMove = (ev: PointerEvent) => {
      if (!panDragRef.current) return;
      const dx = ev.clientX - panDragRef.current.startX;
      const dy = ev.clientY - panDragRef.current.startY;
      onFrameChange({
        ...frame,
        posX: clampPercent(panDragRef.current.startPosX - dx * 0.45, 0, 100),
        posY: clampPercent(panDragRef.current.startPosY - dy * 0.45, 0, 100),
      });
    };

    const handleUp = () => {
      panDragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  return (
    <div className="cms-grid mt-3">
      <div className="cms-field">
        <label className="cms-label">Live Frame Crop & Position Preview (drag photo)</label>
        <div
          className="cms-stage-photo"
          style={{ width: '100%', maxWidth: '240px', aspectRatio: frame.aspect.replace('/', ' / ') }}
          title={safeImg ? 'Drag inside frame to pan photo' : undefined}
          onPointerDown={handlePanPointerDown}
        >
          {safeImg ? (
            <img
              src={safeImg}
              alt="Artwork frame preview"
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full block pointer-events-none select-none"
              style={getImageFrameStyle(frame)}
            />
          ) : (
            <div className={`art ${artClass || 'a0'}`} />
          )}
        </div>
      </div>

      <div className="cms-stack">
        <div className="cms-field">
          <div className="flex items-center justify-between gap-2">
            <label className="cms-label">Photo Scale Inside Frame ({frame.zoom}%)</label>
            <div className="cms-btn-row">
              {[75, 100, 135, 175].map((z) => (
                <button
                  key={z}
                  type="button"
                  className="chip cms-chip-sm"
                  aria-pressed={frame.zoom === z}
                  onClick={() => onFrameChange({ ...frame, zoom: z })}
                >
                  {z}%
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            className="cms-range"
            min={50}
            max={250}
            step={5}
            value={frame.zoom}
            onChange={(e) =>
              onFrameChange({ ...frame, zoom: clampPercent(Number(e.target.value), 50, 250) })
            }
          />
        </div>

        <div className="cms-field">
          <label className="cms-label">Frame Fit Mode</label>
          <div className="cms-btn-row">
            {(
              [
                ['cover', 'Fill Frame (Crop)'],
                ['contain', 'Fit Whole Photo'],
              ] as [ImageFit, string][]
            ).map(([fitVal, fitLabel]) => (
              <button
                key={fitVal}
                type="button"
                className="chip cms-chip-sm"
                aria-pressed={frame.fit === fitVal}
                onClick={() => onFrameChange({ ...frame, fit: fitVal })}
              >
                {fitLabel}
              </button>
            ))}
            <button
              type="button"
              className="chip cms-chip-sm"
              onClick={() => onFrameChange({ ...frame, zoom: 100, posX: 50, posY: 50 })}
            >
              Center ({frame.posX}% / {frame.posY}%)
            </button>
          </div>
        </div>

        <div className="cms-field">
          <label className="cms-label">Frame Aspect Ratio</label>
          <div className="cms-btn-row">
            {FRAME_ASPECT_OPTIONS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                className="chip cms-chip-sm"
                aria-pressed={frame.aspect === ratio}
                onClick={() => onFrameChange({ ...frame, aspect: ratio })}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CmsSection({
  siteConfig,
  works,
  hasRemoteWorks,
  videos,
  hasRemoteVideos,
  onSiteConfigSaved,
  onWorksChanged,
  onVideosChanged,
  onNavigate,
}: CmsSectionProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [driveToken, setDriveToken] = useState<string | null>(() => getDriveAccessToken());
  const [driveInitialFilter, setDriveInitialFilter] = useState<DriveFilter>('all');
  const [drivePickerState, setDrivePickerState] = useState<{
    open: boolean;
    title: string;
    onSelect: ((url: string) => void) | null;
  }>({ open: false, title: 'Pick a photo from Google Drive', onSelect: null });

  const [activeTab, setActiveTab] = useState<CmsTab>('home');
  const [draftConfig, setDraftConfig] = useState<SiteConfig>(siteConfig);
  const [savingSite, setSavingSite] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusError, setStatusError] = useState('');

  const [editingWork, setEditingWork] = useState<WorkItem | null>(null);
  const [isCreatingWork, setIsCreatingWork] = useState(false);
  const [savingWork, setSavingWork] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [isCreatingVideo, setIsCreatingVideo] = useState(false);
  const [savingVideo, setSavingVideo] = useState(false);
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);

  const [newNeedInput, setNewNeedInput] = useState('');

  useEffect(() => {
    setDraftConfig(siteConfig);
  }, [siteConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const ok = await verifyAdminStatus(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified
        );
        setIsAdmin(ok);
        setDriveToken(getDriveAccessToken());
      } else {
        setIsAdmin(false);
        setDriveToken(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const formatCmsError = (err: unknown, fallback: string): string => {
    if (!(err instanceof Error)) return fallback;
    const raw = err.message || '';
    if (raw.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" belum didaftarkan di Firebase Authentication → Settings → Authorized domains. Gunakan domain utama (aldo-portf.pages.dev) atau tambahkan "${host}" ke Authorized domains di Firebase Console.`;
    }
    if (raw.includes('auth/popup-blocked')) {
      return 'Popup login diblokir browser. Izinkan pop-up untuk situs ini lalu coba login lagi.';
    }
    if (raw.includes('auth/popup-closed-by-user')) {
      return 'Jendela login Google ditutup sebelum selesai. Klik Sign in lagi untuk melanjutkan.';
    }
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'Access denied by database rules. Make sure you are signed in with the verified admin Google account.';
        }
        return parsed.error;
      }
    } catch {
      // Plain error message
    }
    return raw || fallback;
  };

  const handleLogin = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      const res = await signInWithGoogleForCms();
      setDriveToken(res.accessToken);
    } catch (err) {
      setAuthError(formatCmsError(err, 'Failed to sign in with Google.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleConnectDrive = async () => {
    setStatusError('');
    setSigningIn(true);
    try {
      const res = await signInWithGoogleForCms();
      setDriveToken(res.accessToken);
      if (!res.accessToken) {
        setStatusError('Google did not return a Drive access token. Please allow Drive access and try again.');
      } else {
        setStatusMessage('Connected to Google Drive.');
      }
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to connect Google Drive.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleDriveTokenExpired = () => {
    clearDriveAccessToken();
    setDriveToken(null);
  };

  const openDrivePicker = (onSelect: (url: string) => void, title: string) => {
    setDrivePickerState({ open: true, title, onSelect });
  };

  const handleLogout = async () => {
    await signOutFromCms();
    setDriveToken(null);
    setStatusMessage('');
    setStatusError('');
  };

  const handleSaveSite = async () => {
    setSavingSite(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const saved = await saveSiteConfig(draftConfig);
      onSiteConfigSaved(saved);
      setStatusMessage('Changes saved.');
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to save changes.'));
    } finally {
      setSavingSite(false);
    }
  };

  const handleResetDefaults = () => {
    setDraftConfig(DEFAULT_SITE_CONFIG);
    setStatusMessage('Form reset to default English copy. Click "Save changes" to apply.');
    setStatusError('');
  };

  const ensureWorksSeeded = async (): Promise<WorkItem[]> => {
    if (hasRemoteWorks) return works;
    const seeded = await seedDefaultWorksToFirestore();
    onWorksChanged(seeded, true);
    return seeded;
  };

  const ensureVideosSeeded = async (): Promise<VideoItem[]> => {
    if (hasRemoteVideos) return videos;
    const seeded = await seedDefaultVideosToFirestore();
    onVideosChanged(seeded, true);
    return seeded;
  };

  const updateFontSize = <K extends keyof SiteFontSizes>(key: K, nextVal: number) => {
    setDraftConfig((prev) => ({
      ...prev,
      fontSizes: {
        ...prev.fontSizes,
        [key]: nextVal,
      },
    }));
  };

  const openNewWorkEditor = () => {
    setIsCreatingWork(true);
    setEditingWork({
      id: '',
      title: '',
      category: 'Poster',
      year: String(new Date().getFullYear()),
      client: '',
      role: '',
      result: '',
      description: '',
      artClass: 'a0',
      imageUrl: '',
      displaySize: 'md',
      displayAlign: works.length % 2 === 0 ? 'left' : 'right',
      mediaFrame: { ...DEFAULT_WORK_FRAME },
      titleSize: 40,
      descSize: 16,
      order: works.length,
    });
    setStatusMessage('');
    setStatusError('');
  };

  const handleSaveWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWork) return;
    setSavingWork(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = await ensureWorksSeeded();
      if (isCreatingWork) {
        const created = await createWorkInFirestore({
          title: editingWork.title,
          category: editingWork.category,
          year: editingWork.year,
          client: editingWork.client,
          role: editingWork.role,
          result: editingWork.result,
          description: editingWork.description,
          artClass: editingWork.artClass,
          imageUrl: editingWork.imageUrl,
          displaySize: editingWork.displaySize,
          displayAlign: editingWork.displayAlign,
          mediaFrame: editingWork.mediaFrame,
          titleSize: editingWork.titleSize,
          descSize: editingWork.descSize,
          order: baseList.length,
        });
        onWorksChanged([...baseList, created], true);
        setStatusMessage(`Project "${created.title}" added.`);
      } else {
        const updated = await updateWorkInFirestore(editingWork);
        onWorksChanged(
          baseList.map((w) => (w.id === updated.id ? updated : w)),
          true
        );
        setStatusMessage(`Project "${updated.title}" updated.`);
      }
      setEditingWork(null);
      setIsCreatingWork(false);
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to save project.'));
    } finally {
      setSavingWork(false);
    }
  };

  const handleQuickWorkLayout = async (
    work: WorkItem,
    patch: Partial<Pick<WorkItem, 'displayAlign' | 'displaySize'>>
  ) => {
    setSavingWork(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = await ensureWorksSeeded();
      const target = baseList.find((w) => w.id === work.id) || work;
      const updated = await updateWorkInFirestore({ ...target, ...patch });
      onWorksChanged(
        baseList.map((w) => (w.id === updated.id ? updated : w)),
        true
      );
      if (editingWork?.id === updated.id) {
        setEditingWork(updated);
      }
      setStatusMessage(`Updated layout for "${updated.title}".`);
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to update project layout.'));
    } finally {
      setSavingWork(false);
    }
  };

  const handleDeleteWork = async (workId: string) => {
    setSavingWork(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = await ensureWorksSeeded();
      await deleteWorkInFirestore(workId);
      const filtered = baseList.filter((w) => w.id !== workId);
      onWorksChanged(filtered, true);
      setConfirmDeleteId(null);
      setStatusMessage('Project deleted.');
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to delete project.'));
    } finally {
      setSavingWork(false);
    }
  };

  const handleMoveWork = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= works.length) return;
    setSavingWork(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = [...(await ensureWorksSeeded())];
      const temp = baseList[index];
      baseList[index] = baseList[targetIndex];
      baseList[targetIndex] = temp;
      const reindexed = baseList.map((w, idx) => ({ ...w, order: idx }));
      await Promise.all([
        updateWorkInFirestore(reindexed[index]),
        updateWorkInFirestore(reindexed[targetIndex]),
      ]);
      onWorksChanged(reindexed, true);
      setStatusMessage('Project order updated.');
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to reorder projects.'));
    } finally {
      setSavingWork(false);
    }
  };

  const openNewVideoEditor = () => {
    setIsCreatingVideo(true);
    setEditingVideo({
      id: '',
      title: '',
      youtubeUrl: '',
      youtubeId: '',
      category: 'Showreel',
      year: String(new Date().getFullYear()),
      client: '',
      description: '',
      titleSize: 26,
      descSize: 16,
      order: videos.length,
    });
    setStatusMessage('');
    setStatusError('');
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo) return;
    const ytId = extractYouTubeId(editingVideo.youtubeUrl);
    const ytUrl = normalizeYouTubeUrl(editingVideo.youtubeUrl);
    if (!ytId || !ytUrl) {
      setStatusError('Please provide a valid YouTube link (youtube.com or youtu.be).');
      return;
    }

    setSavingVideo(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = await ensureVideosSeeded();
      if (isCreatingVideo) {
        const created = await createVideoInFirestore({
          title: editingVideo.title,
          youtubeUrl: ytUrl,
          youtubeId: ytId,
          category: editingVideo.category,
          year: editingVideo.year,
          client: editingVideo.client,
          description: editingVideo.description,
          titleSize: editingVideo.titleSize,
          descSize: editingVideo.descSize,
          order: baseList.length,
        });
        onVideosChanged([...baseList, created], true);
        setStatusMessage(`Video "${created.title}" added.`);
      } else {
        const updated = await updateVideoInFirestore({
          ...editingVideo,
          youtubeUrl: ytUrl,
          youtubeId: ytId,
        });
        onVideosChanged(
          baseList.map((v) => (v.id === updated.id ? updated : v)),
          true
        );
        setStatusMessage(`Video "${updated.title}" updated.`);
      }
      setEditingVideo(null);
      setIsCreatingVideo(false);
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to save video.'));
    } finally {
      setSavingVideo(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    setSavingVideo(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = await ensureVideosSeeded();
      await deleteVideoInFirestore(videoId);
      const filtered = baseList.filter((v) => v.id !== videoId);
      onVideosChanged(filtered, true);
      setConfirmDeleteVideoId(null);
      setStatusMessage('Video deleted.');
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to delete video.'));
    } finally {
      setSavingVideo(false);
    }
  };

  const handleMoveVideo = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= videos.length) return;
    setSavingVideo(true);
    setStatusMessage('');
    setStatusError('');
    try {
      const baseList = [...(await ensureVideosSeeded())];
      const temp = baseList[index];
      baseList[index] = baseList[targetIndex];
      baseList[targetIndex] = temp;
      const reindexed = baseList.map((v, idx) => ({ ...v, order: idx }));
      await Promise.all([
        updateVideoInFirestore(reindexed[index]),
        updateVideoInFirestore(reindexed[targetIndex]),
      ]);
      onVideosChanged(reindexed, true);
      setStatusMessage('Video order updated.');
    } catch (err) {
      setStatusError(formatCmsError(err, 'Failed to reorder videos.'));
    } finally {
      setSavingVideo(false);
    }
  };

  const renderInlineFeedback = () => {
    if (statusError) {
      return (
        <span className="text-sm text-red-400" role="alert">
          {statusError}
        </span>
      );
    }
    if (statusMessage) {
      return (
        <span className="text-sm text-[#f4f1ea]" role="status">
          {statusMessage}
        </span>
      );
    }
    return null;
  };

  const editingYtPreviewId = editingVideo ? extractYouTubeId(editingVideo.youtubeUrl) : '';

  return (
    <section id="cms">
      <div className="wrap">
        <div className="cms-header">
          <div>
            <h2>Portfolio CMS</h2>
            <p className="sub cms-sub">
              Edit copy, manage case studies, update YouTube videos, and upload photos from here.
            </p>
          </div>
          <div className="cms-header-actions">
            <button type="button" className="btn ghost" onClick={() => onNavigate('home')}>
              View site
            </button>
            {user ? (
              <button type="button" className="btn ghost" onClick={handleLogout}>
                <LogOut className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                Sign out
              </button>
            ) : null}
          </div>
        </div>

        {!authReady ? (
          <div className="cms-panel">
            <p>Checking admin session...</p>
          </div>
        ) : !user ? (
          <div className="cms-panel cms-auth-box">
            <h3>Admin Sign In</h3>
            <p>
              To keep site editing private, sign in with the verified admin Google account (
              {ADMIN_EMAIL}) to edit content and browse your Google Drive photos, videos, and files.
            </p>
            {typeof window !== 'undefined' &&
            window.location.hostname.endsWith('.aldo-portf.pages.dev') ? (
              <div className="cms-banner cms-banner-err">
                <p>
                  Kamu sedang membuka link preview sementara (
                  <strong>{window.location.hostname}</strong>). Login Google hanya diizinkan di
                  domain utama.
                </p>
                <div className="row">
                  <a
                    className="btn"
                    href="https://aldo-portf.pages.dev/#cms"
                  >
                    Buka aldo-portf.pages.dev/#cms
                  </a>
                </div>
              </div>
            ) : null}
            {authError ? <p className="text-sm text-red-400">{authError}</p> : null}
            <div className="row">
              <GoogleSignInButton
                label="Sign in with Google"
                loading={signingIn}
                onClick={handleLogin}
              />
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="cms-panel cms-auth-box">
            <h3>No admin access</h3>
            <p>
              You are signed in as <strong>{user.email}</strong>. CMS access is restricted to{' '}
              <strong>{ADMIN_EMAIL}</strong>.
            </p>
            <div className="row">
              <button type="button" className="btn ghost" onClick={handleLogout}>
                Switch Google account
              </button>
            </div>
          </div>
        ) : (
          <div className="cms-shell">
            <div className="filters cms-tabs" role="tablist" aria-label="CMS sections">
              {(
                [
                  ['home', 'Identity & Home'],
                  ['works', 'Works & Photos'],
                  ['videos', 'Video Gallery'],
                  ['drive', 'Drive Files'],
                  ['services', 'Services'],
                  ['studio', 'Studio & Profile'],
                  ['contact', 'Contact & Social'],
                ] as [CmsTab, string][]
              ).map(([tabId, label]) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  className="chip"
                  aria-selected={activeTab === tabId}
                  aria-pressed={activeTab === tabId}
                  onClick={() => {
                    setActiveTab(tabId);
                    setStatusMessage('');
                    setStatusError('');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {statusMessage ? (
              <div className="cms-banner cms-banner-ok" role="status">
                {statusMessage}
              </div>
            ) : null}
            {statusError ? (
              <div className="cms-banner cms-banner-err" role="alert">
                {statusError}
              </div>
            ) : null}

            {activeTab === 'home' ? (
              <div className="cms-panel">
                <div className="cms-grid">
                  <div className="cms-field">
                    <FontControl
                      label="Brand / Designer Name"
                      htmlFor="cms-brand"
                      value={draftConfig.fontSizes.brand}
                      min={14}
                      max={40}
                      onChange={(nextVal) => updateFontSize('brand', nextVal)}
                    />
                    <input
                      id="cms-brand"
                      className="cms-input"
                      value={draftConfig.brandName}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, brandName: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Footer Text"
                      htmlFor="cms-footer"
                      value={draftConfig.fontSizes.footerText}
                      min={11}
                      max={24}
                      onChange={(nextVal) => updateFontSize('footerText', nextVal)}
                    />
                    <input
                      id="cms-footer"
                      className="cms-input"
                      value={draftConfig.footerText}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, footerText: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Hero Title (Line 1)"
                      htmlFor="cms-h1"
                      value={draftConfig.fontSizes.heroTitle}
                      min={48}
                      max={240}
                      onChange={(nextVal) => updateFontSize('heroTitle', nextVal)}
                    />
                    <input
                      id="cms-h1"
                      className="cms-input"
                      value={draftConfig.heroLine1}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, heroLine1: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <label className="cms-label" htmlFor="cms-h2">
                      Hero Display Title (Line 2)
                    </label>
                    <input
                      id="cms-h2"
                      className="cms-input"
                      value={draftConfig.heroLine2}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, heroLine2: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-field">
                  <FontControl
                    label="Hero Intro Tagline"
                    htmlFor="cms-tagline"
                    value={draftConfig.fontSizes.heroTagline}
                    min={14}
                    max={42}
                    onChange={(nextVal) => updateFontSize('heroTagline', nextVal)}
                  />
                  <textarea
                    id="cms-tagline"
                    className="cms-textarea"
                    rows={2}
                    value={draftConfig.heroTagline}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, heroTagline: e.target.value })
                    }
                  />
                </div>

                <ImageField
                  label="Hero Portrait Photo (Home)"
                  imageUrl={draftConfig.heroImageUrl}
                  onPickFromDrive={openDrivePicker}
                  onChange={(nextUrl) =>
                    setDraftConfig({ ...draftConfig, heroImageUrl: nextUrl })
                  }
                />

                <PhotoLayoutStage
                  label="Hero Photo Size, Frame & Position"
                  imageUrl={draftConfig.heroImageUrl}
                  placeholderTitle={`${draftConfig.heroLine1} ${draftConfig.heroLine2}`.trim()}
                  placeholderSubtitle="Drag inside photo to pan, zoom scale inside frame, or drag corner to resize."
                  align={draftConfig.heroImageAlign}
                  size={draftConfig.heroImageSize}
                  minSize={140}
                  maxSize={560}
                  frame={draftConfig.heroFrame}
                  onAlignChange={(nextAlign) =>
                    setDraftConfig({ ...draftConfig, heroImageAlign: nextAlign })
                  }
                  onSizeChange={(nextSize) =>
                    setDraftConfig({ ...draftConfig, heroImageSize: nextSize })
                  }
                  onFrameChange={(nextFrame) =>
                    setDraftConfig({
                      ...draftConfig,
                      heroFrame: nextFrame,
                      heroImageAspect: nextFrame.aspect,
                    })
                  }
                />

                <div className="cms-grid">
                  <div className="cms-field">
                    <FontControl
                      label="Availability Status Text"
                      htmlFor="cms-status"
                      value={draftConfig.fontSizes.statusText}
                      min={11}
                      max={24}
                      onChange={(nextVal) => updateFontSize('statusText', nextVal)}
                    />
                    <input
                      id="cms-status"
                      className="cms-input"
                      value={draftConfig.statusText}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, statusText: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field cms-checkbox-wrap">
                    <label className="cms-checkbox-label">
                      <input
                        type="checkbox"
                        checked={draftConfig.showStatus}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, showStatus: e.target.checked })
                        }
                      />
                      <span>Show availability indicator on Home</span>
                    </label>
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Primary Button Label"
                      htmlFor="cms-cta1"
                      value={draftConfig.fontSizes.ctaText}
                      min={12}
                      max={24}
                      onChange={(nextVal) => updateFontSize('ctaText', nextVal)}
                    />
                    <input
                      id="cms-cta1"
                      className="cms-input"
                      value={draftConfig.primaryCta}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, primaryCta: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <label className="cms-label" htmlFor="cms-cta2">
                      Secondary Button Label
                    </label>
                    <input
                      id="cms-cta2"
                      className="cms-input"
                      value={draftConfig.secondaryCta}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, secondaryCta: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-actions items-center">
                  <button
                    type="button"
                    className="btn"
                    disabled={savingSite}
                    onClick={handleSaveSite}
                  >
                    <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                    {savingSite ? 'Saving...' : 'Save changes'}
                  </button>
                  <button type="button" className="btn ghost" onClick={handleResetDefaults}>
                    <RotateCcw className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                    Reset to defaults
                  </button>
                  {renderInlineFeedback()}
                </div>
              </div>
            ) : null}

            {activeTab === 'works' ? (
              <div className="cms-stack">
                <div className="cms-panel">
                  <div className="cms-grid">
                    <div className="cms-field">
                      <FontControl
                        label="Works Section Heading"
                        htmlFor="cms-works-h"
                        value={draftConfig.fontSizes.worksHeading}
                        min={24}
                        max={120}
                        onChange={(nextVal) => updateFontSize('worksHeading', nextVal)}
                      />
                      <input
                        id="cms-works-h"
                        className="cms-input"
                        value={draftConfig.worksHeading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, worksHeading: e.target.value })
                        }
                      />
                    </div>
                    <div className="cms-field">
                      <FontControl
                        label="Works Section Subheading"
                        htmlFor="cms-works-sub"
                        value={draftConfig.fontSizes.worksSubheading}
                        min={12}
                        max={36}
                        onChange={(nextVal) => updateFontSize('worksSubheading', nextVal)}
                      />
                      <input
                        id="cms-works-sub"
                        className="cms-input"
                        value={draftConfig.worksSubheading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, worksSubheading: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="cms-grid mt-4">
                    <div className="cms-field">
                      <label className="cms-label">Portfolio Display Layout</label>
                      <div className="cms-btn-row">
                        {(
                          [
                            ['showcase', 'Showcase (Left / Right)'],
                            ['grid', 'Gallery Grid'],
                            ['list', 'Minimal List'],
                          ] as [WorksLayout, string][]
                        ).map(([layoutKey, label]) => (
                          <button
                            key={layoutKey}
                            type="button"
                            className="chip cms-chip-sm"
                            aria-pressed={draftConfig.worksLayout === layoutKey}
                            onClick={() =>
                              setDraftConfig({ ...draftConfig, worksLayout: layoutKey })
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="cms-field">
                      <label className="cms-label">Portfolio Card / Photo Scale</label>
                      <div className="cms-btn-row">
                        {(
                          [
                            ['sm', 'Small'],
                            ['md', 'Medium'],
                            ['lg', 'Large'],
                          ] as [SizePreset, string][]
                        ).map(([sizeKey, label]) => (
                          <button
                            key={sizeKey}
                            type="button"
                            className="chip cms-chip-sm"
                            aria-pressed={draftConfig.worksCardSize === sizeKey}
                            onClick={() =>
                              setDraftConfig({ ...draftConfig, worksCardSize: sizeKey })
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="cms-actions items-center">
                    <button
                      type="button"
                      className="btn"
                      disabled={savingSite}
                      onClick={handleSaveSite}
                    >
                      <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                      {savingSite ? 'Saving...' : 'Save works layout & heading'}
                    </button>
                    {renderInlineFeedback()}
                  </div>
                </div>

                <div className="cms-panel">
                  <div className="cms-section-bar">
                    <h3>Projects ({works.length})</h3>
                    <button type="button" className="btn" onClick={openNewWorkEditor}>
                      <Plus className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                      Add project
                    </button>
                  </div>

                  {editingWork ? (
                    <form className="cms-work-form" onSubmit={handleSaveWork}>
                      <h4>{isCreatingWork ? 'Add New Project' : `Edit: ${editingWork.title}`}</h4>
                      <div className="cms-grid">
                        <div className="cms-field">
                          <FontControl
                            label="Project Title"
                            value={editingWork.titleSize}
                            min={18}
                            max={84}
                            onChange={(nextVal) =>
                              setEditingWork({ ...editingWork, titleSize: nextVal })
                            }
                          />
                          <input
                            required
                            className="cms-input"
                            value={editingWork.title}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, title: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">
                            Category (e.g. Poster, Cover, Merch, Identity, Zine)
                          </label>
                          <input
                            required
                            className="cms-input"
                            value={editingWork.category}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, category: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Year</label>
                          <input
                            required
                            className="cms-input"
                            value={editingWork.year}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, year: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Client</label>
                          <input
                            required
                            className="cms-input"
                            value={editingWork.client}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, client: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Role</label>
                          <input
                            required
                            className="cms-input"
                            value={editingWork.role}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, role: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Outcome</label>
                          <input
                            required
                            className="cms-input"
                            value={editingWork.result}
                            onChange={(e) =>
                              setEditingWork({ ...editingWork, result: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div className="cms-field">
                        <FontControl
                          label="Case Study Story / Description"
                          value={editingWork.descSize}
                          min={12}
                          max={32}
                          onChange={(nextVal) =>
                            setEditingWork({ ...editingWork, descSize: nextVal })
                          }
                        />
                        <textarea
                          required
                          rows={3}
                          className="cms-textarea"
                          value={editingWork.description}
                          onChange={(e) =>
                            setEditingWork({ ...editingWork, description: e.target.value })
                          }
                        />
                      </div>

                      <ImageField
                        label="Project Artwork Image"
                        imageUrl={editingWork.imageUrl}
                        fallbackArtClass={editingWork.artClass}
                        onPickFromDrive={openDrivePicker}
                        onChange={(nextUrl) =>
                          setEditingWork({ ...editingWork, imageUrl: nextUrl })
                        }
                        onArtClassChange={(nextArt) =>
                          setEditingWork({ ...editingWork, artClass: nextArt })
                        }
                      />

                      <div className="cms-layout-stage mt-4">
                        <div className="cms-grid">
                          <div className="cms-field">
                            <label className="cms-label">Artwork Side (Showcase Mode)</label>
                            <div className="cms-btn-row">
                              <button
                                type="button"
                                className="chip cms-chip-sm"
                                aria-pressed={editingWork.displayAlign === 'left'}
                                onClick={() =>
                                  setEditingWork({ ...editingWork, displayAlign: 'left' })
                                }
                              >
                                <AlignLeft className="w-3.5 h-3.5 inline-block mr-1 align-text-bottom" />
                                Left side
                              </button>
                              <button
                                type="button"
                                className="chip cms-chip-sm"
                                aria-pressed={editingWork.displayAlign === 'right'}
                                onClick={() =>
                                  setEditingWork({ ...editingWork, displayAlign: 'right' })
                                }
                              >
                                <AlignRight className="w-3.5 h-3.5 inline-block mr-1 align-text-bottom" />
                                Right side
                              </button>
                            </div>
                          </div>

                          <div className="cms-field">
                            <label className="cms-label">Card & Photo Size</label>
                            <div className="cms-btn-row">
                              {(
                                [
                                  ['sm', 'Small'],
                                  ['md', 'Medium'],
                                  ['lg', 'Large'],
                                ] as [SizePreset, string][]
                              ).map(([sizeKey, label]) => (
                                <button
                                  key={sizeKey}
                                  type="button"
                                  className="chip cms-chip-sm"
                                  aria-pressed={editingWork.displaySize === sizeKey}
                                  onClick={() =>
                                    setEditingWork({ ...editingWork, displaySize: sizeKey })
                                  }
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <MediaFrameEditor
                          imageUrl={editingWork.imageUrl}
                          artClass={editingWork.artClass}
                          frame={editingWork.mediaFrame}
                          onFrameChange={(nextFrame) =>
                            setEditingWork({ ...editingWork, mediaFrame: nextFrame })
                          }
                        />
                      </div>

                      <div className="cms-actions">
                        <button type="submit" className="btn" disabled={savingWork}>
                          {savingWork ? 'Saving...' : 'Save project'}
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => {
                            setEditingWork(null);
                            setIsCreatingWork(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : null}

                  <div className="cms-work-list">
                    {works.map((work, idx) => {
                      const safeImg = sanitizeImageUrl(work.imageUrl);
                      return (
                        <div key={work.id} className="cms-work-row">
                          <div className="cms-thumb-sm">
                            {safeImg ? (
                              <img
                                src={safeImg}
                                alt={work.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover block"
                              />
                            ) : (
                              <div className={`art ${work.artClass}`} />
                            )}
                          </div>
                          <div className="cms-work-info">
                            <strong>{work.title}</strong>
                            <span>
                              {work.category} · {work.year} · {work.client} ·{' '}
                              {work.displayAlign === 'left' ? 'Left' : 'Right'} ·{' '}
                              {work.displaySize.toUpperCase()}
                            </span>
                          </div>
                          <div className="cms-work-btns">
                            <button
                              type="button"
                              className="chip cms-chip-sm"
                              title="Place artwork on left"
                              disabled={savingWork}
                              aria-pressed={work.displayAlign === 'left'}
                              onClick={() =>
                                handleQuickWorkLayout(work, { displayAlign: 'left' })
                              }
                            >
                              L
                            </button>
                            <button
                              type="button"
                              className="chip cms-chip-sm"
                              title="Place artwork on right"
                              disabled={savingWork}
                              aria-pressed={work.displayAlign === 'right'}
                              onClick={() =>
                                handleQuickWorkLayout(work, { displayAlign: 'right' })
                              }
                            >
                              R
                            </button>
                            {(['sm', 'md', 'lg'] as SizePreset[]).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                className="chip cms-chip-sm"
                                title={`Resize card to ${sz.toUpperCase()}`}
                                disabled={savingWork}
                                aria-pressed={work.displaySize === sz}
                                onClick={() =>
                                  handleQuickWorkLayout(work, { displaySize: sz })
                                }
                              >
                                {sz.toUpperCase()}
                              </button>
                            ))}
                            <button
                              type="button"
                              className="btn ghost cms-icon-btn"
                              aria-label="Move up"
                              disabled={idx === 0 || savingWork}
                              onClick={() => handleMoveWork(idx, -1)}
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              className="btn ghost cms-icon-btn"
                              aria-label="Move down"
                              disabled={idx === works.length - 1 || savingWork}
                              onClick={() => handleMoveWork(idx, 1)}
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              className="btn ghost"
                              onClick={() => {
                                setIsCreatingWork(false);
                                setEditingWork(work);
                                setConfirmDeleteId(null);
                              }}
                            >
                              Edit
                            </button>
                            {confirmDeleteId === work.id ? (
                              <button
                                type="button"
                                className="btn cms-danger-btn"
                                disabled={savingWork}
                                onClick={() => handleDeleteWork(work.id)}
                              >
                                Confirm delete
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn ghost cms-icon-btn"
                                aria-label="Delete project"
                                onClick={() => setConfirmDeleteId(work.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'videos' ? (
              <div className="cms-stack">
                <div className="cms-panel">
                  <div className="cms-grid">
                    <div className="cms-field">
                      <FontControl
                        label="Video Gallery Heading"
                        htmlFor="cms-videos-h"
                        value={draftConfig.fontSizes.videosHeading}
                        min={24}
                        max={120}
                        onChange={(nextVal) => updateFontSize('videosHeading', nextVal)}
                      />
                      <input
                        id="cms-videos-h"
                        className="cms-input"
                        value={draftConfig.videosHeading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, videosHeading: e.target.value })
                        }
                      />
                    </div>
                    <div className="cms-field">
                      <FontControl
                        label="Video Gallery Subheading"
                        htmlFor="cms-videos-sub"
                        value={draftConfig.fontSizes.videosSubheading}
                        min={12}
                        max={36}
                        onChange={(nextVal) => updateFontSize('videosSubheading', nextVal)}
                      />
                      <input
                        id="cms-videos-sub"
                        className="cms-input"
                        value={draftConfig.videosSubheading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, videosSubheading: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="cms-actions items-center">
                    <button
                      type="button"
                      className="btn"
                      disabled={savingSite}
                      onClick={handleSaveSite}
                    >
                      <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                      {savingSite ? 'Saving...' : 'Save gallery heading'}
                    </button>
                    {renderInlineFeedback()}
                  </div>
                </div>

                <div className="cms-panel">
                  <div className="cms-section-bar">
                    <h3>YouTube Videos ({videos.length})</h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => {
                          setDriveInitialFilter('video');
                          setActiveTab('drive');
                        }}
                      >
                        <FolderOpen className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                        Browse Drive videos
                      </button>
                      <button type="button" className="btn" onClick={openNewVideoEditor}>
                        <Plus className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                        Add YouTube video
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#8c8c8c] mb-4">
                    YouTube powers the public hover-preview video gallery. Use &ldquo;Browse Drive
                    videos&rdquo; to preview raw video files stored in Google Drive.
                  </p>

                  {editingVideo ? (
                    <form className="cms-work-form" onSubmit={handleSaveVideo}>
                      <h4>{isCreatingVideo ? 'Add YouTube Video' : `Edit: ${editingVideo.title}`}</h4>

                      <div className="cms-field">
                        <label className="cms-label">
                          YouTube URL (youtube.com/watch?v=..., youtu.be/..., or Shorts)
                        </label>
                        <input
                          required
                          className="cms-input"
                          placeholder="https://www.youtube.com/watch?v=..."
                          value={editingVideo.youtubeUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingVideo({
                              ...editingVideo,
                              youtubeUrl: val,
                              youtubeId: extractYouTubeId(val),
                            });
                          }}
                        />
                      </div>

                      <div className="cms-yt-preview-box">
                        {editingYtPreviewId ? (
                          <div className="cms-yt-thumb-wrap">
                            <img
                              src={getYouTubeThumbnailUrl(editingYtPreviewId, 'hqdefault')}
                              alt="YouTube thumbnail preview"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover block"
                            />
                            <span className="cms-yt-id-tag">YouTube ID: {editingYtPreviewId}</span>
                          </div>
                        ) : (
                          <div className="cms-yt-placeholder">
                            <Video className="w-5 h-5" />
                            <span>Paste a valid YouTube link to preview thumbnail</span>
                          </div>
                        )}
                      </div>

                      <div className="cms-grid mt-4">
                        <div className="cms-field">
                          <FontControl
                            label="Video Title"
                            value={editingVideo.titleSize}
                            min={16}
                            max={64}
                            onChange={(nextVal) =>
                              setEditingVideo({ ...editingVideo, titleSize: nextVal })
                            }
                          />
                          <input
                            required
                            className="cms-input"
                            value={editingVideo.title}
                            onChange={(e) =>
                              setEditingVideo({ ...editingVideo, title: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">
                            Category (e.g. Showreel, Music Video, Visuals)
                          </label>
                          <input
                            required
                            className="cms-input"
                            value={editingVideo.category}
                            onChange={(e) =>
                              setEditingVideo({ ...editingVideo, category: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Year</label>
                          <input
                            required
                            className="cms-input"
                            value={editingVideo.year}
                            onChange={(e) =>
                              setEditingVideo({ ...editingVideo, year: e.target.value })
                            }
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Client / Project</label>
                          <input
                            required
                            className="cms-input"
                            value={editingVideo.client}
                            onChange={(e) =>
                              setEditingVideo({ ...editingVideo, client: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div className="cms-field">
                        <FontControl
                          label="Description"
                          value={editingVideo.descSize}
                          min={12}
                          max={32}
                          onChange={(nextVal) =>
                            setEditingVideo({ ...editingVideo, descSize: nextVal })
                          }
                        />
                        <textarea
                          required
                          rows={3}
                          className="cms-textarea"
                          value={editingVideo.description}
                          onChange={(e) =>
                            setEditingVideo({ ...editingVideo, description: e.target.value })
                          }
                        />
                      </div>

                      <div className="cms-actions items-center">
                        <button type="submit" className="btn" disabled={savingVideo}>
                          {savingVideo ? 'Saving...' : 'Save video'}
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => {
                            setEditingVideo(null);
                            setIsCreatingVideo(false);
                          }}
                        >
                          Cancel
                        </button>
                        {renderInlineFeedback()}
                      </div>
                    </form>
                  ) : null}

                  <div className="cms-work-list">
                    {videos.map((video, idx) => {
                      const thumb = getYouTubeThumbnailUrl(video.youtubeId, 'hqdefault');
                      return (
                        <div key={video.id} className="cms-work-row">
                          <div className="cms-thumb-video">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={video.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover block"
                              />
                            ) : (
                              <div className="art a0" />
                            )}
                          </div>
                          <div className="cms-work-info">
                            <strong>{video.title}</strong>
                            <span>
                              {video.category} · {video.year} · {video.client}
                            </span>
                          </div>
                          <div className="cms-work-btns">
                            <button
                              type="button"
                              className="btn ghost cms-icon-btn"
                              aria-label="Move video up"
                              disabled={idx === 0 || savingVideo}
                              onClick={() => handleMoveVideo(idx, -1)}
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              className="btn ghost cms-icon-btn"
                              aria-label="Move video down"
                              disabled={idx === videos.length - 1 || savingVideo}
                              onClick={() => handleMoveVideo(idx, 1)}
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              className="btn ghost"
                              onClick={() => {
                                setIsCreatingVideo(false);
                                setEditingVideo(video);
                                setConfirmDeleteVideoId(null);
                              }}
                            >
                              Edit
                            </button>
                            {confirmDeleteVideoId === video.id ? (
                              <button
                                type="button"
                                className="btn cms-danger-btn"
                                disabled={savingVideo}
                                onClick={() => handleDeleteVideo(video.id)}
                              >
                                Confirm delete
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn ghost cms-icon-btn"
                                aria-label="Delete video"
                                onClick={() => setConfirmDeleteVideoId(video.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'services' ? (
              <div className="cms-panel">
                <div className="cms-grid">
                  <div className="cms-field">
                    <FontControl
                      label="Services Section Heading"
                      htmlFor="cms-svc-h"
                      value={draftConfig.fontSizes.servicesHeading}
                      min={24}
                      max={120}
                      onChange={(nextVal) => updateFontSize('servicesHeading', nextVal)}
                    />
                    <input
                      id="cms-svc-h"
                      className="cms-input"
                      value={draftConfig.servicesHeading}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, servicesHeading: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Services Section Subheading"
                      htmlFor="cms-svc-sub"
                      value={draftConfig.fontSizes.servicesSubheading}
                      min={12}
                      max={36}
                      onChange={(nextVal) => updateFontSize('servicesSubheading', nextVal)}
                    />
                    <input
                      id="cms-svc-sub"
                      className="cms-input"
                      value={draftConfig.servicesSubheading}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, servicesSubheading: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-section-bar mt-6">
                  <h3>Service Cards ({draftConfig.services.length})</h3>
                  {draftConfig.services.length < 12 ? (
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() =>
                        setDraftConfig({
                          ...draftConfig,
                          services: [
                            ...draftConfig.services,
                            {
                              title: 'New service',
                              description: 'Short service description.',
                              titleSize: 30,
                              descSize: 15,
                            },
                          ],
                        })
                      }
                    >
                      <Plus className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                      Add service
                    </button>
                  ) : null}
                </div>

                <div className="cms-stack mt-4">
                  {draftConfig.services.map((svc, idx) => (
                    <div key={idx} className="cms-subcard">
                      <div className="cms-grid">
                        <div className="cms-field">
                          <FontControl
                            label="Service Title"
                            value={svc.titleSize ?? 30}
                            min={16}
                            max={56}
                            onChange={(nextVal) => {
                              const next = [...draftConfig.services];
                              next[idx] = { ...next[idx], titleSize: nextVal };
                              setDraftConfig({ ...draftConfig, services: next });
                            }}
                          />
                          <input
                            className="cms-input"
                            value={svc.title}
                            onChange={(e) => {
                              const next = [...draftConfig.services];
                              next[idx] = { ...next[idx], title: e.target.value };
                              setDraftConfig({ ...draftConfig, services: next });
                            }}
                          />
                        </div>
                        <div className="cms-field">
                          <FontControl
                            label="Description"
                            value={svc.descSize ?? 15}
                            min={12}
                            max={28}
                            onChange={(nextVal) => {
                              const next = [...draftConfig.services];
                              next[idx] = { ...next[idx], descSize: nextVal };
                              setDraftConfig({ ...draftConfig, services: next });
                            }}
                          />
                          <input
                            className="cms-input"
                            value={svc.description}
                            onChange={(e) => {
                              const next = [...draftConfig.services];
                              next[idx] = { ...next[idx], description: e.target.value };
                              setDraftConfig({ ...draftConfig, services: next });
                            }}
                          />
                        </div>
                      </div>
                      {draftConfig.services.length > 1 ? (
                        <button
                          type="button"
                          className="btn ghost mt-2"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              services: draftConfig.services.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          Remove service
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="cms-actions items-center">
                  <button
                    type="button"
                    className="btn"
                    disabled={savingSite}
                    onClick={handleSaveSite}
                  >
                    <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                    {savingSite ? 'Saving...' : 'Save changes'}
                  </button>
                  {renderInlineFeedback()}
                </div>
              </div>
            ) : null}

            {activeTab === 'studio' ? (
              <div className="cms-stack">
                <div className="cms-panel">
                  <h3>About & Profile Photo</h3>
                  <div className="cms-field mt-4">
                    <FontControl
                      label="About Heading"
                      htmlFor="cms-about-h"
                      value={draftConfig.fontSizes.aboutHeading}
                      min={24}
                      max={120}
                      onChange={(nextVal) => updateFontSize('aboutHeading', nextVal)}
                    />
                    <input
                      id="cms-about-h"
                      className="cms-input"
                      value={draftConfig.aboutHeading}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, aboutHeading: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Bio Paragraph 1 (Applies to Bio 1 & 2)"
                      htmlFor="cms-about-p1"
                      value={draftConfig.fontSizes.aboutBody}
                      min={12}
                      max={36}
                      onChange={(nextVal) => updateFontSize('aboutBody', nextVal)}
                    />
                    <textarea
                      id="cms-about-p1"
                      rows={3}
                      className="cms-textarea"
                      value={draftConfig.aboutParagraph1}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, aboutParagraph1: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <label className="cms-label" htmlFor="cms-about-p2">
                      Bio Paragraph 2
                    </label>
                    <textarea
                      id="cms-about-p2"
                      rows={3}
                      className="cms-textarea"
                      value={draftConfig.aboutParagraph2}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, aboutParagraph2: e.target.value })
                      }
                    />
                  </div>

                  <ImageField
                    label="Profile Photo (Studio page)"
                    imageUrl={draftConfig.profileImageUrl}
                    onPickFromDrive={openDrivePicker}
                    onChange={(nextUrl) =>
                      setDraftConfig({ ...draftConfig, profileImageUrl: nextUrl })
                    }
                  />

                  <PhotoLayoutStage
                    label="Profile Photo Size, Frame & Position"
                    imageUrl={draftConfig.profileImageUrl}
                    placeholderTitle={draftConfig.aboutHeading || 'Studio Profile'}
                    placeholderSubtitle="Drag inside photo to pan, scale photo inside frame, or drag corner to resize."
                    align={draftConfig.profileImageAlign}
                    size={draftConfig.profileImageSize}
                    minSize={160}
                    maxSize={560}
                    frame={draftConfig.profileFrame}
                    onAlignChange={(nextAlign) =>
                      setDraftConfig({ ...draftConfig, profileImageAlign: nextAlign })
                    }
                    onSizeChange={(nextSize) =>
                      setDraftConfig({ ...draftConfig, profileImageSize: nextSize })
                    }
                    onFrameChange={(nextFrame) =>
                      setDraftConfig({ ...draftConfig, profileFrame: nextFrame })
                    }
                  />

                  <h4 className="mt-6 mb-3 font-bold">Key Metrics</h4>
                  <div className="cms-grid">
                    {draftConfig.stats.map((st, idx) => (
                      <div key={idx} className="cms-subcard">
                        <div className="cms-field">
                          <label className="cms-label">Number</label>
                          <input
                            type="number"
                            min={0}
                            className="cms-input"
                            value={st.target}
                            onChange={(e) => {
                              const next = [...draftConfig.stats];
                              next[idx] = { ...next[idx], target: Number(e.target.value) || 0 };
                              setDraftConfig({ ...draftConfig, stats: next });
                            }}
                          />
                        </div>
                        <div className="cms-field">
                          <label className="cms-label">Label</label>
                          <input
                            className="cms-input"
                            value={st.label}
                            onChange={(e) => {
                              const next = [...draftConfig.stats];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setDraftConfig({ ...draftConfig, stats: next });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="cms-panel">
                  <h3>Band & Music</h3>
                  <div className="cms-grid mt-4">
                    <div className="cms-field">
                      <FontControl
                        label="Band Box Heading"
                        value={draftConfig.fontSizes.bandHeading}
                        min={20}
                        max={84}
                        onChange={(nextVal) => updateFontSize('bandHeading', nextVal)}
                      />
                      <input
                        className="cms-input"
                        value={draftConfig.bandHeading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, bandHeading: e.target.value })
                        }
                      />
                    </div>
                    <div className="cms-field">
                      <label className="cms-label">SoundCloud / Spotify Link (https://...)</label>
                      <input
                        className="cms-input"
                        placeholder="https://soundcloud.com/your-band/your-track"
                        value={draftConfig.spotifyUrl}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, spotifyUrl: e.target.value })
                        }
                      />
                      <span className="text-xs text-[#8c8c8c]">
                        Link SoundCloud otomatis tampil sebagai pemutar musik di piringan hitam halaman Studio.
                      </span>
                    </div>
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Band Description"
                      value={draftConfig.fontSizes.bandBody}
                      min={12}
                      max={32}
                      onChange={(nextVal) => updateFontSize('bandBody', nextVal)}
                    />
                    <textarea
                      rows={2}
                      className="cms-textarea"
                      value={draftConfig.bandDescription}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, bandDescription: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-panel">
                  <div className="cms-section-bar">
                    <h3>Workbench Cards ({draftConfig.moodCards.length})</h3>
                    {draftConfig.moodCards.length < 12 ? (
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() =>
                          setDraftConfig({
                            ...draftConfig,
                            moodCards: [
                              ...draftConfig.moodCards,
                              { label: 'New Card', artClass: 'a0', imageUrl: '', labelSize: 15 },
                            ],
                          })
                        }
                      >
                        <Plus className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                        Add card
                      </button>
                    ) : null}
                  </div>
                  <div className="cms-grid mt-4">
                    <div className="cms-field">
                      <FontControl
                        label="Workbench Heading"
                        value={draftConfig.fontSizes.benchHeading}
                        min={24}
                        max={120}
                        onChange={(nextVal) => updateFontSize('benchHeading', nextVal)}
                      />
                      <input
                        className="cms-input"
                        value={draftConfig.benchHeading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, benchHeading: e.target.value })
                        }
                      />
                    </div>
                    <div className="cms-field">
                      <FontControl
                        label="Workbench Subheading"
                        value={draftConfig.fontSizes.benchSubheading}
                        min={12}
                        max={36}
                        onChange={(nextVal) => updateFontSize('benchSubheading', nextVal)}
                      />
                      <input
                        className="cms-input"
                        value={draftConfig.benchSubheading}
                        onChange={(e) =>
                          setDraftConfig({ ...draftConfig, benchSubheading: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="cms-stack mt-4">
                    {draftConfig.moodCards.map((card, idx) => (
                      <div key={idx} className="cms-subcard">
                        <div className="cms-field">
                          <FontControl
                            label={`Card Label #${idx + 1}`}
                            value={card.labelSize ?? 15}
                            min={10}
                            max={28}
                            onChange={(nextVal) => {
                              const next = [...draftConfig.moodCards];
                              next[idx] = { ...next[idx], labelSize: nextVal };
                              setDraftConfig({ ...draftConfig, moodCards: next });
                            }}
                          />
                          <input
                            className="cms-input"
                            value={card.label}
                            onChange={(e) => {
                              const next = [...draftConfig.moodCards];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setDraftConfig({ ...draftConfig, moodCards: next });
                            }}
                          />
                        </div>
                        <ImageField
                          label={`Photo for "${card.label}"`}
                          imageUrl={card.imageUrl}
                          fallbackArtClass={card.artClass}
                          onPickFromDrive={openDrivePicker}
                          onChange={(nextUrl) => {
                            const next = [...draftConfig.moodCards];
                            next[idx] = { ...next[idx], imageUrl: nextUrl };
                            setDraftConfig({ ...draftConfig, moodCards: next });
                          }}
                          onArtClassChange={(nextArt) => {
                            const next = [...draftConfig.moodCards];
                            next[idx] = { ...next[idx], artClass: nextArt };
                            setDraftConfig({ ...draftConfig, moodCards: next });
                          }}
                        />
                        {draftConfig.moodCards.length > 1 ? (
                          <button
                            type="button"
                            className="btn ghost mt-2"
                            onClick={() =>
                              setDraftConfig({
                                ...draftConfig,
                                moodCards: draftConfig.moodCards.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            Remove card
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  <div className="cms-actions items-center">
                    <button
                      type="button"
                      className="btn"
                      disabled={savingSite}
                      onClick={handleSaveSite}
                    >
                      <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                      {savingSite ? 'Saving...' : 'Save Studio changes'}
                    </button>
                    {renderInlineFeedback()}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'contact' ? (
              <div className="cms-panel">
                <div className="cms-grid">
                  <div className="cms-field">
                    <FontControl
                      label="Contact Heading"
                      htmlFor="cms-ct-h"
                      value={draftConfig.fontSizes.contactHeading}
                      min={24}
                      max={120}
                      onChange={(nextVal) => updateFontSize('contactHeading', nextVal)}
                    />
                    <input
                      id="cms-ct-h"
                      className="cms-input"
                      value={draftConfig.contactHeading}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, contactHeading: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <FontControl
                      label="Public Email"
                      htmlFor="cms-ct-mail"
                      value={draftConfig.fontSizes.contactEmail}
                      min={20}
                      max={120}
                      onChange={(nextVal) => updateFontSize('contactEmail', nextVal)}
                    />
                    <input
                      id="cms-ct-mail"
                      type="email"
                      className="cms-input"
                      value={draftConfig.contactEmail}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, contactEmail: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-field">
                  <FontControl
                    label="Contact Subheading"
                    htmlFor="cms-ct-sub"
                    value={draftConfig.fontSizes.contactSubheading}
                    min={12}
                    max={36}
                    onChange={(nextVal) => updateFontSize('contactSubheading', nextVal)}
                  />
                  <input
                    id="cms-ct-sub"
                    className="cms-input"
                    value={draftConfig.contactSubheading}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, contactSubheading: e.target.value })
                    }
                  />
                </div>

                <div className="cms-grid">
                  <div className="cms-field">
                    <label className="cms-label" htmlFor="cms-ig">
                      Instagram URL (https://...)
                    </label>
                    <input
                      id="cms-ig"
                      className="cms-input"
                      placeholder="https://instagram.com/username"
                      value={draftConfig.instagramUrl}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, instagramUrl: e.target.value })
                      }
                    />
                  </div>
                  <div className="cms-field">
                    <label className="cms-label" htmlFor="cms-be">
                      Behance URL (https://...)
                    </label>
                    <input
                      id="cms-be"
                      className="cms-input"
                      placeholder="https://behance.net/username"
                      value={draftConfig.behanceUrl}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, behanceUrl: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="cms-field mt-4">
                  <label className="cms-label">Selectable Project Scopes on Contact Page</label>
                  <div className="filters mb-3">
                    {draftConfig.projectNeeds.map((need, idx) => (
                      <button
                        key={`${need}-${idx}`}
                        type="button"
                        className="chip"
                        onClick={() =>
                          setDraftConfig({
                            ...draftConfig,
                            projectNeeds: draftConfig.projectNeeds.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        {need} ×
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <input
                      type="text"
                      className="cms-input max-w-xs"
                      placeholder="Add project scope..."
                      value={newNeedInput}
                      onChange={(e) => setNewNeedInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => {
                        const clean = newNeedInput.trim();
                        if (!clean || draftConfig.projectNeeds.length >= 12) return;
                        setDraftConfig({
                          ...draftConfig,
                          projectNeeds: [...draftConfig.projectNeeds, clean],
                        });
                        setNewNeedInput('');
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="cms-actions items-center">
                  <button
                    type="button"
                    className="btn"
                    disabled={savingSite}
                    onClick={handleSaveSite}
                  >
                    <Save className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                    {savingSite ? 'Saving...' : 'Save changes'}
                  </button>
                  {renderInlineFeedback()}
                </div>
              </div>
            ) : null}

            {activeTab === 'drive' ? (
              <div className="cms-panel">
                <GoogleDriveBrowser
                  accessToken={driveToken}
                  connecting={signingIn}
                  initialFilter={driveInitialFilter}
                  onConnect={handleConnectDrive}
                  onTokenExpired={handleDriveTokenExpired}
                  onSetHeroImage={(url, file) => {
                    setDraftConfig((prev) => ({ ...prev, heroImageUrl: url }));
                    setActiveTab('home');
                    setStatusError('');
                    setStatusMessage(
                      `Selected "${file.name}" as Hero photo. Click "Save changes" to publish it.`
                    );
                  }}
                  onSetProfileImage={(url, file) => {
                    setDraftConfig((prev) => ({ ...prev, profileImageUrl: url }));
                    setActiveTab('studio');
                    setStatusError('');
                    setStatusMessage(
                      `Selected "${file.name}" as Profile photo. Click "Save changes" to publish it.`
                    );
                  }}
                />
              </div>
            ) : null}

            <DrivePickerModal
              open={drivePickerState.open}
              accessToken={driveToken}
              connecting={signingIn}
              initialFilter="image"
              title={drivePickerState.title}
              onConnect={handleConnectDrive}
              onTokenExpired={handleDriveTokenExpired}
              onSelectImage={(url, file) => {
                if (drivePickerState.onSelect) {
                  drivePickerState.onSelect(url);
                  setStatusError('');
                  setStatusMessage(
                    `Loaded "${file.name}" from Google Drive. Remember to save your changes.`
                  );
                }
              }}
              onClose={() => setDrivePickerState((prev) => ({ ...prev, open: false }))}
            />
          </div>
        )}
      </div>
    </section>
  );
}
