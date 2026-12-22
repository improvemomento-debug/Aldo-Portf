import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  DriveAuthError,
  fetchDriveMediaBlobUrl,
  formatDriveFileSize,
  formatDriveMimeLabel,
  listDriveFiles,
  type DriveFileItem,
  type DriveFilter,
} from '../services/driveService';

interface GoogleSignInButtonProps {
  label?: string;
  loading?: boolean;
  onClick: () => void;
}

export function GoogleSignInButton({
  label = 'Sign in with Google',
  loading = false,
  onClick,
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      className="gsi-material-button"
      disabled={loading}
      onClick={onClick}
    >
      <div className="gsi-material-button-state" />
      <div className="gsi-material-button-content-wrapper">
        <div className="gsi-material-button-icon">
          <svg
            version="1.1"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 48 48"
            className="block"
            aria-hidden="true"
          >
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
            <path fill="none" d="M0 0h48v48H0z" />
          </svg>
        </div>
        <span className="gsi-material-button-contents">
          {loading ? 'Connecting...' : label}
        </span>
      </div>
    </button>
  );
}

function DrivePreviewImage({
  file,
  accessToken,
  className,
}: {
  file: DriveFileItem;
  accessToken: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string>(file.thumbnailLink || '');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(file.thumbnailLink || '');
    setFailed(false);
  }, [file.id, file.thumbnailLink]);

  useEffect(() => {
    if (!failed && src) return;
    if (file.kind !== 'image') return;
    let active = true;
    let objectUrl = '';
    fetchDriveMediaBlobUrl(file.id, accessToken)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setSrc(url);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [failed, src, file.id, file.kind, accessToken]);

  if (!src || failed) {
    return (
      <div className="drive-card-fallback" aria-hidden="true">
        {file.kind === 'video' ? (
          <Film className="w-7 h-7" />
        ) : file.kind === 'image' ? (
          <ImageIcon className="w-7 h-7" />
        ) : (
          <FileText className="w-7 h-7" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={file.name}
      referrerPolicy="no-referrer"
      className={className || 'drive-card-img'}
      onError={() => setFailed(true)}
    />
  );
}

interface GoogleDriveBrowserProps {
  accessToken: string | null;
  connecting: boolean;
  initialFilter?: DriveFilter;
  pickerMode?: boolean;
  pickerLabel?: string;
  onConnect: () => void;
  onTokenExpired: () => void;
  onSelectImage?: (url: string, file: DriveFileItem) => void;
  onSetHeroImage?: (url: string, file: DriveFileItem) => void;
  onSetProfileImage?: (url: string, file: DriveFileItem) => void;
  onClose?: () => void;
}

export function GoogleDriveBrowser({
  accessToken,
  connecting,
  initialFilter = 'all',
  pickerMode = false,
  pickerLabel = 'Choose a photo from Google Drive',
  onConnect,
  onTokenExpired,
  onSelectImage,
  onSetHeroImage,
  onSetProfileImage,
  onClose,
}: GoogleDriveBrowserProps) {
  const [filter, setFilter] = useState<DriveFilter>(initialFilter);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewFile, setPreviewFile] = useState<DriveFileItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const loadFiles = useCallback(
    async (opts?: { append?: boolean; pageToken?: string | null }) => {
      if (!accessToken) return;
      const isAppend = Boolean(opts?.append && opts?.pageToken);
      if (isAppend) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setErrorMsg('');
      }

      try {
        const res = await listDriveFiles(accessToken, {
          filter,
          search: searchQuery,
          pageToken: isAppend ? opts?.pageToken ?? undefined : undefined,
          pageSize: 24,
        });
        setFiles((prev) => (isAppend ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          onTokenExpired();
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load Google Drive files.');
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [accessToken, filter, searchQuery, onTokenExpired]
  );

  useEffect(() => {
    if (!accessToken) {
      setFiles([]);
      setNextPageToken(null);
      return;
    }
    loadFiles();
  }, [accessToken, filter, searchQuery, loadFiles]);

  const handleCopyLink = async (file: DriveFileItem) => {
    const targetUrl = file.kind === 'image' ? file.directImageUrl : file.viewUrl;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedId(file.id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === file.id ? null : curr));
      }, 1800);
    } catch {
      setErrorMsg('Could not copy link automatically. Please copy it from the preview.');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  if (!accessToken) {
    return (
      <div className="drive-connect-box">
        <div className="drive-connect-head">
          <div>
            <h3>Connect Google Drive</h3>
            <p>
              Reconnect with your Google account to browse photos, videos, and files directly from
              Google Drive inside your CMS.
            </p>
          </div>
          {onClose ? (
            <button type="button" className="btn ghost" onClick={onClose} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>
        {errorMsg ? (
          <p className="text-sm text-red-400" role="alert">
            {errorMsg}
          </p>
        ) : null}
        <div className="drive-connect-actions">
          <GoogleSignInButton
            label="Connect Google Drive"
            loading={connecting}
            onClick={onConnect}
          />
          <span className="text-xs text-[#8c8c8c]">
            Read-only access. Your portfolio stays live on GitHub Pages, Cloudflare Pages, or
            Vercel using Google Drive links.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="drive-browser">
      <div className="drive-browser-head">
        <div>
          <h3>{pickerMode ? pickerLabel : 'Google Drive Library'}</h3>
          <p className="text-xs text-[#8c8c8c] mt-1">
            Files shared as &ldquo;Anyone with the link&rdquo; load publicly for visitors on your
            live site.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn ghost drive-icon-btn"
            disabled={loading}
            onClick={() => loadFiles()}
            title="Refresh files"
          >
            <RefreshCw className={`w-4 h-4${loading ? ' animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {onClose ? (
            <button
              type="button"
              className="btn ghost drive-icon-btn"
              onClick={onClose}
              aria-label="Close picker"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="drive-toolbar">
        <div className="filters drive-filters" role="group" aria-label="Filter Google Drive files">
          {(
            [
              ['all', 'All files'],
              ['image', 'Photos'],
              ['video', 'Videos'],
              ['file', 'Documents & Files'],
            ] as [DriveFilter, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="chip cms-chip-sm"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <form className="drive-search-form" onSubmit={handleSearchSubmit}>
          <div className="drive-search-wrap">
            <Search className="w-4 h-4 text-[#8c8c8c]" aria-hidden="true" />
            <input
              type="text"
              className="drive-search-input"
              placeholder="Search Drive filename..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn ghost drive-icon-btn">
            Search
          </button>
          {searchQuery ? (
            <button
              type="button"
              className="btn ghost drive-icon-btn"
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
              }}
            >
              Clear
            </button>
          ) : null}
        </form>
      </div>

      {errorMsg ? (
        <div className="cms-banner cms-banner-err" role="alert">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span>{errorMsg}</span>
            <button type="button" className="btn ghost drive-icon-btn" onClick={() => loadFiles()}>
              Retry
            </button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="drive-grid" aria-busy="true" aria-label="Loading Google Drive files">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="drive-card drive-skeleton">
              <div className="drive-card-media" />
              <div className="drive-skeleton-line" />
              <div className="drive-skeleton-line short" />
            </div>
          ))}
        </div>
      ) : files.length === 0 ? (
        <div className="drive-empty">
          <p>No matching files found in your Google Drive.</p>
          <span className="text-xs text-[#8c8c8c]">
            Upload photos, videos, or PDFs to your Google Drive and press Refresh.
          </span>
        </div>
      ) : (
        <>
          <div className="drive-grid">
            {files.map((file) => {
              const isImage = file.kind === 'image';
              return (
                <article key={file.id} className="drive-card">
                  <button
                    type="button"
                    className="drive-card-media"
                    onClick={() => setPreviewFile(file)}
                    title={`Preview ${file.name}`}
                  >
                    <DrivePreviewImage file={file} accessToken={accessToken} />
                    <span className="drive-badge-type">{formatDriveMimeLabel(file.mimeType)}</span>
                    <span
                      className={`drive-badge-vis${file.isPublicLink ? ' is-public' : ' is-private'}`}
                      title={
                        file.isPublicLink
                          ? 'Anyone with the link can view this file'
                          : 'Private file — share as Anyone with the link in Google Drive for public site display'
                      }
                    >
                      {file.isPublicLink ? (
                        <>
                          <Globe className="w-3 h-3" /> Public
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" /> Private
                        </>
                      )}
                    </span>
                  </button>

                  <div className="drive-card-body">
                    <div className="drive-card-name" title={file.name}>
                      {file.name}
                    </div>
                    <div className="drive-card-meta">
                      <span>{formatDriveFileSize(file.size)}</span>
                      <span>
                        {file.modifiedTime
                          ? new Date(file.modifiedTime).toLocaleDateString()
                          : '—'}
                      </span>
                    </div>

                    <div className="drive-card-actions">
                      {pickerMode && isImage && onSelectImage ? (
                        <button
                          type="button"
                          className="btn drive-btn-sm"
                          onClick={() => onSelectImage(file.directImageUrl, file)}
                        >
                          Use photo
                        </button>
                      ) : null}

                      {!pickerMode && isImage && onSetHeroImage ? (
                        <button
                          type="button"
                          className="btn drive-btn-sm"
                          onClick={() => onSetHeroImage(file.directImageUrl, file)}
                        >
                          Set Hero
                        </button>
                      ) : null}

                      {!pickerMode && isImage && onSetProfileImage ? (
                        <button
                          type="button"
                          className="btn ghost drive-btn-sm"
                          onClick={() => onSetProfileImage(file.directImageUrl, file)}
                        >
                          Set Profile
                        </button>
                      ) : null}

                      <button
                        type="button"
                        className="btn ghost drive-btn-sm"
                        onClick={() => setPreviewFile(file)}
                        title="Preview"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        className="btn ghost drive-btn-sm"
                        onClick={() => handleCopyLink(file)}
                        title={isImage ? 'Copy direct image URL' : 'Copy Drive link'}
                      >
                        {copiedId === file.id ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <a
                        className="btn ghost drive-btn-sm"
                        href={file.viewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in Google Drive"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {nextPageToken ? (
            <div className="drive-load-more">
              <button
                type="button"
                className="btn ghost"
                disabled={loadingMore}
                onClick={() => loadFiles({ append: true, pageToken: nextPageToken })}
              >
                {loadingMore ? 'Loading more...' : 'Load more files'}
              </button>
            </div>
          ) : null}
        </>
      )}

      {previewFile ? (
        <div
          className="drive-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.name}`}
          onClick={() => setPreviewFile(null)}
        >
          <div className="drive-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="drive-modal-head">
              <div>
                <h4>{previewFile.name}</h4>
                <span className="text-xs text-[#8c8c8c]">
                  {formatDriveMimeLabel(previewFile.mimeType)} ·{' '}
                  {formatDriveFileSize(previewFile.size)}
                </span>
              </div>
              <button
                type="button"
                className="btn ghost drive-icon-btn"
                onClick={() => setPreviewFile(null)}
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            {!previewFile.isPublicLink ? (
              <div className="cms-banner cms-banner-err">
                This file is currently <strong>Private</strong>. To show it to public visitors on
                your website, open it in Google Drive and set General access to{' '}
                <strong>Anyone with the link</strong> (Viewer).
              </div>
            ) : null}

            <div className="drive-modal-stage">
              {previewFile.kind === 'image' ? (
                <DrivePreviewImage
                  file={previewFile}
                  accessToken={accessToken}
                  className="drive-modal-img"
                />
              ) : (
                <iframe
                  src={previewFile.previewUrl}
                  title={previewFile.name}
                  className="drive-modal-iframe"
                  allow="autoplay; fullscreen"
                />
              )}
            </div>

            <div className="drive-modal-actions">
              {pickerMode && previewFile.kind === 'image' && onSelectImage ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onSelectImage(previewFile.directImageUrl, previewFile);
                    setPreviewFile(null);
                  }}
                >
                  Use this photo
                </button>
              ) : null}
              {!pickerMode && previewFile.kind === 'image' && onSetHeroImage ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onSetHeroImage(previewFile.directImageUrl, previewFile);
                    setPreviewFile(null);
                  }}
                >
                  Set as Hero photo
                </button>
              ) : null}
              {!pickerMode && previewFile.kind === 'image' && onSetProfileImage ? (
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    onSetProfileImage(previewFile.directImageUrl, previewFile);
                    setPreviewFile(null);
                  }}
                >
                  Set as Profile photo
                </button>
              ) : null}
              <button
                type="button"
                className="btn ghost"
                onClick={() => handleCopyLink(previewFile)}
              >
                {copiedId === previewFile.id ? 'Copied!' : 'Copy link'}
              </button>
              <a
                className="btn ghost"
                href={previewFile.viewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open in Google Drive
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface DrivePickerModalProps {
  open: boolean;
  accessToken: string | null;
  connecting: boolean;
  initialFilter?: DriveFilter;
  title?: string;
  onConnect: () => void;
  onTokenExpired: () => void;
  onSelectImage: (url: string, file: DriveFileItem) => void;
  onClose: () => void;
}

export function DrivePickerModal({
  open,
  accessToken,
  connecting,
  initialFilter = 'image',
  title = 'Pick a photo from Google Drive',
  onConnect,
  onTokenExpired,
  onSelectImage,
  onClose,
}: DrivePickerModalProps) {
  if (!open) return null;
  return (
    <div
      className="drive-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="drive-picker-shell" onClick={(e) => e.stopPropagation()}>
        <GoogleDriveBrowser
          accessToken={accessToken}
          connecting={connecting}
          initialFilter={initialFilter}
          pickerMode
          pickerLabel={title}
          onConnect={onConnect}
          onTokenExpired={onTokenExpired}
          onSelectImage={(url, file) => {
            onSelectImage(url, file);
            onClose();
          }}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
