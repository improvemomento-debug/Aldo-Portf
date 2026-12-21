import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const DIST_DIR = path.resolve(__dirname, 'dist');
const CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

const ADMIN_EMAIL = 'improvemomento@gmail.com';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function readFirebaseApiKey(): string {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

function detectImageType(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF: GIF87a / GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function verifyAdminToken(authHeader: string | undefined): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { ok: false, status: 401, error: 'Invalid token.' };
  }

  const apiKey = readFirebaseApiKey();
  if (!apiKey) {
    return { ok: false, status: 500, error: 'Firebase configuration not found.' };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) {
      return { ok: false, status: 401, error: 'Session is invalid or expired.' };
    }
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || user.disabled) {
      return { ok: false, status: 403, error: 'Access denied.' };
    }
    if (!user.emailVerified || !user.email || user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      return { ok: false, status: 403, error: 'Only a verified admin account can upload images.' };
    }
    return { ok: true, status: 200 };
  } catch {
    return { ok: false, status: 500, error: 'Failed to verify admin session.' };
  }
}

async function startServer() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Serve uploaded images safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Authenticated CMS image upload endpoint
  app.post('/api/upload', async (req, res) => {
    const authCheck = await verifyAdminToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const body = req.body as { contentType?: unknown; base64Data?: unknown };
    if (typeof body?.contentType !== 'string' || typeof body?.base64Data !== 'string') {
      res.status(400).json({ error: 'Incomplete image payload.' });
      return;
    }

    if (!ALLOWED_MIME_TO_EXT[body.contentType]) {
      res.status(400).json({ error: 'Image format must be JPG, PNG, WebP, or GIF.' });
      return;
    }

    const cleanBase64 = body.base64Data.replace(/^data:[^;]+;base64,/, '').trim();
    if (!cleanBase64 || cleanBase64.length > 7_500_000) {
      res.status(400).json({ error: 'Maximum file size is 5MB.' });
      return;
    }

    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({ error: 'Image size must be under 5MB.' });
      return;
    }

    const detectedType = detectImageType(buffer);
    if (!detectedType || !ALLOWED_MIME_TO_EXT[detectedType]) {
      res.status(400).json({ error: 'Invalid image file (JPG, PNG, WebP, GIF required).' });
      return;
    }

    const ext = ALLOWED_MIME_TO_EXT[detectedType];
    const safeFileName = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, safeFileName);

    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination.' });
      return;
    }

    try {
      await fs.promises.writeFile(targetPath, buffer);
      res.status(201).json({ url: `/uploads/${safeFileName}` });
    } catch {
      res.status(500).json({ error: 'Failed to save image on server.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
