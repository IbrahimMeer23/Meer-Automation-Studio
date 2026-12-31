import { exec } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Express, Request, Response } from 'express';
import multer from 'multer';
import { renderVirtualPhoneHtml } from './virtualPhoneHtml.ts';

const execAsync = promisify(exec);

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

export interface VirtualNote {
  id: string;
  title: string;
  body: string;
  color: string;
  updatedAt: string;
}

export interface VirtualContact {
  id: string;
  name: string;
  phone: string;
  role: string;
}

export interface VirtualCallLog {
  id: string;
  number: string;
  name: string;
  type: 'outgoing' | 'missed';
  durationSec: number;
  at: string;
}

export interface VirtualBookmark {
  title: string;
  url: string;
}

export interface VirtualPhoneState {
  settings: {
    deviceName: string;
    wallpaper: string;
    darkMode: boolean;
    soundEnabled: boolean;
    wifiConnected: boolean;
    brightness: number;
    volume: number;
  };
  notes: VirtualNote[];
  contacts: VirtualContact[];
  callLogs: VirtualCallLog[];
  bookmarks: VirtualBookmark[];
  browserHistory: Array<{ title: string; url: string; at: string }>;
}

const DEFAULT_STATE: VirtualPhoneState = {
  settings: {
    deviceName: 'Meerz CloudPhone 14',
    wallpaper: 'aurora',
    darkMode: true,
    soundEnabled: true,
    wifiConnected: true,
    brightness: 95,
    volume: 75,
  },
  notes: [
    {
      id: 'n1',
      title: 'Mr Meerz Official — Next Video Hook',
      body: '99% log is haqeeqat se anjaan hain... Is video ko aakhir tak dekhna!',
      color: '#1e293b',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'n2',
      title: 'CloudPhone Server Tip',
      body: 'Terminal app runs live commands on the server. Gallery automatically loads rendered MP4s from Studio.',
      color: '#172554',
      updatedAt: new Date().toISOString(),
    },
  ],
  contacts: [
    { id: 'c1', name: 'Mr Meerz Studio', phone: '+92 300 0001414', role: 'Channel Desk' },
    { id: 'c2', name: 'Server Hotline', phone: '101', role: 'System Echo' },
    { id: 'c3', name: 'Editor Room', phone: '+92 321 5550199', role: 'Post Production' },
  ],
  callLogs: [],
  bookmarks: [
    { title: 'Wikipedia Mobile', url: 'https://en.m.wikipedia.org/wiki/Main_Page' },
    { title: 'DuckDuckGo Search', url: 'https://html.duckduckgo.com/html/?q=amazing+space+facts' },
    { title: 'Hacker News', url: 'https://news.ycombinator.com/' },
    { title: 'Example Domain', url: 'https://example.com/' },
  ],
  browserHistory: [],
};

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local')) {
    return true;
  }
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) {
    return true;
  }
  return false;
}

function normalizeBrowseTarget(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed) {
    return new URL('https://en.m.wikipedia.org/wiki/Main_Page');
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return new URL(trimmed);
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed) && !trimmed.includes(' ')) {
    return new URL(`https://${trimmed}`);
  }
  return new URL(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(trimmed)}`);
}

function escapeHtmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectMobileBridge(html: string, finalUrl: string): string {
  const safeBase = escapeHtmlAttr(finalUrl);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : finalUrl;

  const bridgeScript = `
<base href="${safeBase}" target="_self" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=2.0" />
<style>
  *, *::before, *::after { box-sizing: border-box !important; }
  html, body { width: 100% !important; max-width: 100vw !important; overflow-x: hidden !important; -webkit-tap-highlight-color: rgba(59,130,246,0.25); }
  img, video, iframe, svg, form, input, select, textarea, table, pre { max-width: 100% !important; }
  img, video { height: auto; }
</style>
<script>
(function(){
  var CURRENT_URL = ${JSON.stringify(finalUrl)};
  var PAGE_TITLE = ${JSON.stringify(pageTitle)};
  try { window.parent.postMessage({ type: 'vp-browser-loaded', url: CURRENT_URL, title: PAGE_TITLE }, '*'); } catch(e){}
  document.addEventListener('click', function(ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var rawHref = a.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return;
    try {
      var resolved = new URL(rawHref, CURRENT_URL).href;
      if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
        ev.preventDefault();
        window.parent.postMessage({ type: 'vp-browser-nav', url: resolved }, '*');
      }
    } catch(e){}
  }, true);
  document.addEventListener('submit', function(ev) {
    var form = ev.target;
    if (!form || !form.tagName || form.tagName.toLowerCase() !== 'form') return;
    var method = (form.getAttribute('method') || 'get').toLowerCase();
    if (method !== 'get') return;
    try {
      var action = form.getAttribute('action') || CURRENT_URL;
      var target = new URL(action, CURRENT_URL);
      var fd = new FormData(form);
      fd.forEach(function(v, k) {
        if (typeof v === 'string') target.searchParams.set(k, v);
      });
      ev.preventDefault();
      window.parent.postMessage({ type: 'vp-browser-nav', url: target.href }, '*');
    } catch(e){}
  }, true);
})();
</script>`;

  // Strip frame-busting meta CSP tags
  let cleaned = html.replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');
  if (/<head[^>]*>/i.test(cleaned)) {
    return cleaned.replace(/<head[^>]*>/i, (m) => `${m}\n${bridgeScript}`);
  }
  return `${bridgeScript}\n${cleaned}`;
}

export function registerVirtualPhoneRoutes(
  app: Express,
  paths: { outputDir: string; workRoot: string; uploadDir: string }
): void {
  const vpRoot = path.join(paths.workRoot, '.virtual_phone');
  const filesDir = path.join(vpRoot, 'files');
  const photosDir = path.join(vpRoot, 'photos');
  const stateFile = path.join(vpRoot, 'state.json');

  const readyPromise = (async () => {
    await fs.mkdir(filesDir, { recursive: true });
    await fs.mkdir(photosDir, { recursive: true });
    try {
      await fs.access(stateFile);
    } catch {
      await fs.writeFile(stateFile, JSON.stringify(DEFAULT_STATE, null, 2), 'utf8');
    }
    const readmePath = path.join(filesDir, 'welcome.txt');
    try {
      await fs.access(readmePath);
    } catch {
      await fs.writeFile(
        readmePath,
        'Welcome to Meerz CloudPhone 14!\nYour files, notes, contacts, and photos are stored directly on the server.\n',
        'utf8'
      );
    }
  })();

  const vpUpload = multer({
    dest: paths.uploadDir,
    limits: { fileSize: 25 * 1024 * 1024 },
  });

  async function readState(): Promise<VirtualPhoneState> {
    await readyPromise;
    try {
      const raw = await fs.readFile(stateFile, 'utf8');
      const parsed = JSON.parse(raw) as Partial<VirtualPhoneState>;
      return {
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
        notes: Array.isArray(parsed.notes) ? parsed.notes : DEFAULT_STATE.notes,
        contacts: Array.isArray(parsed.contacts) ? parsed.contacts : DEFAULT_STATE.contacts,
        callLogs: Array.isArray(parsed.callLogs) ? parsed.callLogs : [],
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : DEFAULT_STATE.bookmarks,
        browserHistory: Array.isArray(parsed.browserHistory) ? parsed.browserHistory : [],
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  async function writeState(next: VirtualPhoneState): Promise<void> {
    await readyPromise;
    await fs.writeFile(stateFile, JSON.stringify(next, null, 2), 'utf8');
  }

  async function listVirtualFiles() {
    await readyPromise;
    const names = await fs.readdir(filesDir);
    const items = await Promise.all(
      names.map(async (name) => {
        const st = await fs.stat(path.join(filesDir, name));
        return {
          name,
          size: st.size,
          modifiedAt: st.mtime.toISOString(),
          url: `/api/mobile/files/${encodeURIComponent(name)}`,
        };
      })
    );
    return items.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  }

  async function listPhotos() {
    await readyPromise;
    const names = await fs.readdir(photosDir);
    const items = await Promise.all(
      names
        .filter((n) => /\.(png|jpe?g|webp)$/i.test(n))
        .map(async (name) => {
          const st = await fs.stat(path.join(photosDir, name));
          return {
            name,
            size: st.size,
            createdAt: st.mtime.toISOString(),
            url: `/api/mobile/photos/${encodeURIComponent(name)}`,
          };
        })
    );
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async function listStudioOutputs() {
    try {
      const names = await fs.readdir(paths.outputDir);
      const mp4s = names.filter((n) => n.endsWith('.mp4'));
      const items = await Promise.all(
        mp4s.map(async (name) => {
          const st = await fs.stat(path.join(paths.outputDir, name));
          const thumbName = name.replace(/\.mp4$/i, '-thumb.jpg');
          const hasThumb = names.includes(thumbName);
          return {
            name,
            size: st.size,
            createdAt: st.mtime.toISOString(),
            videoUrl: `/outputs/${encodeURIComponent(name)}`,
            thumbnailUrl: hasThumb ? `/outputs/${encodeURIComponent(thumbName)}` : null,
          };
        })
      );
      return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  // Standalone Virtual Mobile Device HTML Page
  app.get(['/mobile', '/device', '/virtual-phone'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderVirtualPhoneHtml());
  });

  app.get('/api/mobile/state', async (_req, res) => {
    try {
      const [state, files, photos, videos] = await Promise.all([
        readState(),
        listVirtualFiles(),
        listPhotos(),
        listStudioOutputs(),
      ]);
      res.json({
        state,
        files,
        photos,
        videos,
        serverStats: {
          hostname: os.hostname(),
          platform: `${os.type()} ${os.arch()}`,
          cpus: os.cpus().length,
          totalMemMB: Math.round(os.totalmem() / (1024 * 1024)),
          freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
          uptimeSec: Math.round(os.uptime()),
          nodeVersion: process.version,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load device state.' });
    }
  });

  app.post('/api/mobile/state', async (req, res) => {
    try {
      const current = await readState();
      const body = req.body as Partial<VirtualPhoneState>;
      const updated: VirtualPhoneState = {
        settings: body.settings ? { ...current.settings, ...body.settings } : current.settings,
        notes: Array.isArray(body.notes) ? body.notes.slice(0, 60) : current.notes,
        contacts: Array.isArray(body.contacts) ? body.contacts.slice(0, 100) : current.contacts,
        callLogs: Array.isArray(body.callLogs) ? body.callLogs.slice(0, 50) : current.callLogs,
        bookmarks: Array.isArray(body.bookmarks) ? body.bookmarks.slice(0, 30) : current.bookmarks,
        browserHistory: Array.isArray(body.browserHistory)
          ? body.browserHistory.slice(0, 40)
          : current.browserHistory,
      };
      await writeState(updated);
      res.json({ state: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save state.' });
    }
  });

  // Real server terminal command execution (scoped to Virtual Phone home directory)
  app.post('/api/mobile/exec', async (req, res) => {
    await readyPromise;
    const rawCmd = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    if (!rawCmd) {
      res.status(400).json({ error: 'Command is required.' });
      return;
    }
    if (/(rm\s+-rf\s+\/|mkfs|shutdown|reboot|:(){|dd\s+if=)/i.test(rawCmd)) {
      res.status(400).json({ error: 'Destructive system command blocked for safety.' });
      return;
    }
    try {
      const { stdout, stderr } = await execAsync(rawCmd, {
        cwd: filesDir,
        timeout: 10000,
        maxBuffer: 256 * 1024,
        env: { ...process.env, HOME: filesDir, TERM: 'xterm-256color' },
      });
      res.json({ stdout: stdout || '', stderr: stderr || '', exitCode: 0 });
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string; code?: number };
      res.json({
        stdout: e.stdout || '',
        stderr: e.stderr || e.message || 'Command failed',
        exitCode: typeof e.code === 'number' ? e.code : 1,
      });
    }
  });

  // Virtual Phone Camera photo upload
  app.post('/api/mobile/photos', async (req, res) => {
    await readyPromise;
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
      if (!match) {
        res.status(400).json({ error: 'Valid base64 image dataUrl is required.' });
        return;
      }
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const buf = Buffer.from(match[2], 'base64');
      if (buf.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'Photo exceeds 8 MB limit.' });
        return;
      }
      const filename = `IMG_${Date.now()}_${crypto.randomBytes(2).toString('hex')}.${ext}`;
      await fs.writeFile(path.join(photosDir, filename), buf);
      res.json({
        photo: {
          name: filename,
          size: buf.length,
          createdAt: new Date().toISOString(),
          url: `/api/mobile/photos/${encodeURIComponent(filename)}`,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save photo.' });
    }
  });

  app.get('/api/mobile/photos/:name', async (req, res) => {
    await readyPromise;
    const safe = path.basename(req.params.name);
    const full = path.join(photosDir, safe);
    try {
      await fs.access(full);
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${safe}"`);
      }
      res.sendFile(full);
    } catch {
      res.status(404).json({ error: 'Photo not found.' });
    }
  });

  app.delete('/api/mobile/photos/:name', async (req, res) => {
    await readyPromise;
    const safe = path.basename(req.params.name);
    try {
      await fs.unlink(path.join(photosDir, safe));
      res.json({ ok: true });
    } catch {
      res.status(404).json({ error: 'Photo not found.' });
    }
  });

  // Virtual Phone File Manager (upload, create text file, read, download, delete)
  app.post('/api/mobile/files', vpUpload.single('file'), async (req, res) => {
    await readyPromise;
    try {
      if (req.file) {
        const cleanName = path.basename(req.file.originalname || `upload_${Date.now()}`).replace(/[^\w.\-() ]+/g, '_');
        const dest = path.join(filesDir, cleanName);
        await fs.rename(req.file.path, dest);
        const st = await fs.stat(dest);
        res.json({
          file: {
            name: cleanName,
            size: st.size,
            modifiedAt: st.mtime.toISOString(),
            url: `/api/mobile/files/${encodeURIComponent(cleanName)}`,
          },
        });
        return;
      }

      const name = typeof req.body?.name === 'string' ? path.basename(req.body.name.trim()) : '';
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      if (!name) {
        res.status(400).json({ error: 'File name or multipart upload is required.' });
        return;
      }
      const cleanName = name.replace(/[^\w.\-() ]+/g, '_');
      const dest = path.join(filesDir, cleanName);
      await fs.writeFile(dest, content, 'utf8');
      const st = await fs.stat(dest);
      res.json({
        file: {
          name: cleanName,
          size: st.size,
          modifiedAt: st.mtime.toISOString(),
          url: `/api/mobile/files/${encodeURIComponent(cleanName)}`,
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'File save failed.' });
    }
  });

  app.get('/api/mobile/files/:name', async (req, res) => {
    await readyPromise;
    const safe = path.basename(req.params.name);
    const full = path.join(filesDir, safe);
    try {
      await fs.access(full);
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${safe}"`);
      }
      res.sendFile(full);
    } catch {
      res.status(404).json({ error: 'File not found.' });
    }
  });

  app.delete('/api/mobile/files/:name', async (req, res) => {
    await readyPromise;
    const safe = path.basename(req.params.name);
    try {
      await fs.unlink(path.join(filesDir, safe));
      res.json({ ok: true });
    } catch {
      res.status(404).json({ error: 'File not found.' });
    }
  });

  // Real Server-Side Mobile Web Proxy (bypasses X-Frame-Options with Android Pixel UA)
  app.get('/api/mobile/browse', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    let target: URL;
    try {
      target = normalizeBrowseTarget(rawUrl);
    } catch {
      res.status(400).send('<h3>Invalid URL or search query.</h3>');
      return;
    }

    if ((target.protocol !== 'http:' && target.protocol !== 'https:') || isPrivateOrBlockedHost(target.hostname)) {
      res.status(403).send('<h3>Blocked local or unsupported protocol URL.</h3>');
      return;
    }

    try {
      const upstream = await fetch(target.href, {
        headers: {
          'User-Agent': MOBILE_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(12000),
      });

      const finalUrl = upstream.url || target.href;
      const finalParsed = new URL(finalUrl);
      if (isPrivateOrBlockedHost(finalParsed.hostname)) {
        res.status(403).send('<h3>Redirect to private host blocked.</h3>');
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'text/html';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length > 8 * 1024 * 1024) {
          res.status(413).send('Asset too large.');
          return;
        }
        res.setHeader('Content-Type', contentType);
        res.send(buf);
        return;
      }

      const html = await upstream.text();
      const proxiedHtml = injectMobileBridge(html.slice(0, 2_500_000), finalUrl);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Virtual-Final-Url', finalUrl);
      res.send(proxiedHtml);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach website';
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(`
        <!doctype html><html><body style="font-family:system-ui;background:#0f172a;color:#e2e8f0;padding:24px;">
          <h2 style="margin-top:0;font-size:18px;">Page Load Failed</h2>
          <p style="color:#94a3b8;font-size:14px;">${escapeHtmlAttr(msg)}</p>
          <p style="color:#64748b;font-size:12px;word-break:break-all;">URL: ${escapeHtmlAttr(target.href)}</p>
          <script>try{window.parent.postMessage({type:'vp-browser-loaded',url:${JSON.stringify(target.href)},title:'Error'},'*');}catch(e){}</script>
        </body></html>
      `);
    }
  });
}
