import {
  getGoogleDriveImageUrl,
  getGoogleDrivePreviewUrl,
  getGoogleDriveViewUrl,
} from '../data/portfolio';

export type DriveFilter = 'all' | 'image' | 'video' | 'file';

export interface DrivePermission {
  type?: string;
  role?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webViewLink?: string;
  size?: string;
  modifiedTime?: string;
  shared?: boolean;
  isPublicLink: boolean;
  kind: 'image' | 'video' | 'file';
  directImageUrl: string;
  previewUrl: string;
  viewUrl: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please reconnect your Google account.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

function classifyMimeType(mimeType: string): 'image' | 'video' | 'file' {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'file';
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function formatDriveFileSize(rawBytes?: string): string {
  if (!rawBytes) return '—';
  const bytes = Number(rawBytes);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDriveMimeLabel(mimeType: string): string {
  if (mimeType.startsWith('image/')) return mimeType.replace('image/', '').toUpperCase();
  if (mimeType.startsWith('video/')) return mimeType.replace('video/', '').toUpperCase();
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType === 'application/vnd.google-apps.document') return 'GOOGLE DOC';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'GOOGLE SHEET';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'GOOGLE SLIDE';
  const parts = mimeType.split('/');
  return (parts[1] || 'FILE').toUpperCase().slice(0, 12);
}

interface RawDriveFile {
  id?: string;
  name?: string;
  mimeType?: string;
  thumbnailLink?: string;
  webViewLink?: string;
  size?: string;
  modifiedTime?: string;
  shared?: boolean;
  permissions?: DrivePermission[];
}

interface DriveListResponse {
  nextPageToken?: string;
  files?: RawDriveFile[];
  error?: {
    code?: number;
    message?: string;
  };
}

export async function listDriveFiles(
  accessToken: string,
  options: {
    filter?: DriveFilter;
    search?: string;
    pageToken?: string;
    pageSize?: number;
  } = {}
): Promise<{ files: DriveFileItem[]; nextPageToken: string | null }> {
  const filter = options.filter ?? 'all';
  const pageSize = Math.min(50, Math.max(6, options.pageSize ?? 24));
  const conditions: string[] = [
    'trashed = false',
    "mimeType != 'application/vnd.google-apps.folder'",
  ];

  if (filter === 'image') {
    conditions.push("mimeType contains 'image/'");
  } else if (filter === 'video') {
    conditions.push("mimeType contains 'video/'");
  } else if (filter === 'file') {
    conditions.push("not mimeType contains 'image/'");
    conditions.push("not mimeType contains 'video/'");
  }

  const trimmedSearch = (options.search ?? '').trim();
  if (trimmedSearch) {
    conditions.push(`name contains '${escapeDriveQueryValue(trimmedSearch)}'`);
  }

  const params = new URLSearchParams({
    q: conditions.join(' and '),
    pageSize: String(pageSize),
    orderBy: 'modifiedTime desc',
    includeItemsFromAllDrives: 'true',
    supportsAllDrives: 'true',
    fields:
      'nextPageToken,files(id,name,mimeType,thumbnailLink,webViewLink,size,modifiedTime,shared,permissions(type,role))',
  });

  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new DriveAuthError();
  }

  const json = (await res.json()) as DriveListResponse;
  if (!res.ok) {
    throw new Error(json?.error?.message || `Google Drive request failed (${res.status}).`);
  }

  const files: DriveFileItem[] = (json.files ?? [])
    .filter((f): f is RawDriveFile & { id: string; name: string; mimeType: string } =>
      Boolean(f.id && f.name && f.mimeType)
    )
    .map((f) => {
      const permissions = Array.isArray(f.permissions) ? f.permissions : [];
      const isPublicLink = permissions.some((p) => p?.type === 'anyone');
      return {
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        thumbnailLink: f.thumbnailLink,
        webViewLink: f.webViewLink,
        size: f.size,
        modifiedTime: f.modifiedTime,
        shared: f.shared,
        isPublicLink,
        kind: classifyMimeType(f.mimeType),
        directImageUrl: getGoogleDriveImageUrl(f.id),
        previewUrl: getGoogleDrivePreviewUrl(f.id),
        viewUrl: f.webViewLink || getGoogleDriveViewUrl(f.id),
      };
    });

  return {
    files,
    nextPageToken: json.nextPageToken ?? null,
  };
}

export async function fetchDriveMediaBlobUrl(
  fileId: string,
  accessToken: string
): Promise<string> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    throw new Error('Failed to load Google Drive media preview.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
