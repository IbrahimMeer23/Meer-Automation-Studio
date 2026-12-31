import { exec, execFile } from 'node:child_process';
import dns from 'node:dns/promises';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import type http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { ThinkingLevel } from '@google/genai';
import type { Express, Request, Response } from 'express';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { WebSocket, WebSocketServer } from 'ws';
import { getGeminiClient } from './gemini.ts';
import { renderPastedWin11Html } from './pastedWin11Html.ts';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

interface TabRecord {
  id: string;
  page: Page;
  title: string;
  url: string;
  loading: boolean;
}

interface SavedBookmark {
  title: string;
  url: string;
}

interface HistoryEntry {
  title: string;
  url: string;
  visitedAt: string;
}

interface BrowserSessionHub {
  autoSave: boolean;
  qualityMode: 'fast' | 'balanced' | 'hd';
  activeTabIndex: number;
  tabs: Array<{ url: string; title: string }>;
  bookmarks: SavedBookmark[];
  history: HistoryEntry[];
  notes: string;
  lastSavedAt: string;
}

const DESKTOP_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const DEFAULT_BOOKMARKS: SavedBookmark[] = [
  { title: 'Google', url: 'https://www.google.com/' },
  { title: 'YouTube', url: 'https://www.youtube.com/' },
  { title: 'Google Flow', url: 'https://labs.google/fx' },
  { title: 'Meta AI', url: 'https://www.meta.ai/' },
  { title: 'Wikipedia', url: 'https://en.wikipedia.org/' },
  { title: 'GitHub', url: 'https://github.com/' },
];

const DEFAULT_HUB: BrowserSessionHub = {
  autoSave: true,
  qualityMode: 'balanced',
  activeTabIndex: 0,
  tabs: [{ url: 'https://www.google.com/', title: 'Google' }],
  bookmarks: DEFAULT_BOOKMARKS,
  history: [],
  notes: 'Mr Meerz Windows 11 Cloud PC Notes — Auto-saved on server!',
  lastSavedAt: new Date().toISOString(),
};

function resolveChromiumExecutable(): string | undefined {
  try {
    const def = chromium.executablePath();
    if (def && fsSync.existsSync(def)) return def;
  } catch {
    // ignore
  }
  const candidates = [
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const c of candidates) {
    if (fsSync.existsSync(c)) return c;
  }
  try {
    const dirs = fsSync.readdirSync('/ms-playwright');
    for (const d of dirs) {
      if (d.startsWith('chromium')) {
        const shellExe = path.join('/ms-playwright', d, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
        if (fsSync.existsSync(shellExe)) return shellExe;
        const fullExe = path.join('/ms-playwright', d, 'chrome-linux', 'chrome');
        if (fsSync.existsSync(fullExe)) return fullExe;
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

function normalizeUrlInput(raw: string): string {
  const s = raw.trim();
  if (!s) return 'https://www.google.com/';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*|\?.*)?$/i.test(s) && !s.includes(' ')) {
    return `https://${s}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(s)}`;
}

function getQualityValue(mode: 'fast' | 'balanced' | 'hd'): number {
  if (mode === 'fast') return 50;
  if (mode === 'hd') return 82;
  return 65;
}

export function registerCloudBrowserRoutes(
  app: Express,
  server: http.Server,
  paths: { workRoot: string }
): void {
  const appRoot = process.cwd();
  const publicDir = path.join(appRoot, 'public');
  const profileDir = path.join(paths.workRoot, '.cloud_browser_profile');
  const sessionPath = path.join(paths.workRoot, '.cloud_browser_session.json');
  const downloadsDir = path.join(paths.workRoot, '.virtual_phone', 'files');
  const cloudDriveDir = path.join(paths.workRoot, 'cloud_drive');

  let context: BrowserContext | null = null;
  let launching: Promise<BrowserContext> | null = null;
  let activeCdp: CDPSession | null = null;
  let tabs: TabRecord[] = [];
  let activeTabId = '';
  let tabSeq = 1;
  let qualityMode: 'fast' | 'balanced' | 'hd' = 'balanced';
  let customJpegQuality: number | null = null;
  let viewportMode: 'desktop' | 'mobile' = 'desktop';
  let lastFrameBuf: Buffer | null = null;
  let lastFrameW = 1280;
  let lastFrameH = 720;
  let hub: BrowserSessionHub = {
    ...DEFAULT_HUB,
    bookmarks: [...DEFAULT_BOOKMARKS],
    tabs: [...DEFAULT_HUB.tabs],
    history: [],
  };
  let saveTimer: NodeJS.Timeout | null = null;
  let flushTimer: NodeJS.Timeout | null = null;
  let isClosing = false;
  const clients = new Set<WebSocket>();

  function getSize() {
    return viewportMode === 'mobile' ? { width: 412, height: 732 } : { width: 1280, height: 720 };
  }

  function getEffectiveQuality(): number {
    return customJpegQuality ?? getQualityValue(qualityMode);
  }

  function getActiveTab(): TabRecord | undefined {
    return tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  }

  function serializeTabs() {
    return tabs.map((t) => ({
      id: t.id,
      title: t.title || t.url || 'New Tab',
      url: t.url || 'about:blank',
      loading: t.loading,
      active: t.id === activeTabId,
    }));
  }

  async function loadSessionHubFromDisk(): Promise<BrowserSessionHub> {
    try {
      const raw = await fs.readFile(sessionPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<BrowserSessionHub>;
      hub = {
        autoSave: typeof parsed.autoSave === 'boolean' ? parsed.autoSave : true,
        qualityMode:
          parsed.qualityMode === 'fast' || parsed.qualityMode === 'hd'
            ? parsed.qualityMode
            : 'balanced',
        activeTabIndex: Number.isFinite(parsed.activeTabIndex)
          ? Math.max(0, Number(parsed.activeTabIndex))
          : 0,
        tabs:
          Array.isArray(parsed.tabs) && parsed.tabs.length > 0
            ? parsed.tabs
                .filter((t) => t && typeof t.url === 'string' && /^https?:\/\//i.test(t.url))
                .slice(0, 10)
            : [{ url: 'https://www.google.com/', title: 'Google' }],
        bookmarks:
          Array.isArray(parsed.bookmarks) && parsed.bookmarks.length > 0
            ? parsed.bookmarks.slice(0, 20)
            : [...DEFAULT_BOOKMARKS],
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 150) : [],
        notes: typeof parsed.notes === 'string' ? parsed.notes : DEFAULT_HUB.notes,
        lastSavedAt: parsed.lastSavedAt || new Date().toISOString(),
      };
      if (hub.tabs.length === 0) {
        hub.tabs = [{ url: 'https://www.google.com/', title: 'Google' }];
      }
      qualityMode = hub.qualityMode;
    } catch {
      hub = {
        ...DEFAULT_HUB,
        bookmarks: [...DEFAULT_BOOKMARKS],
        tabs: [...DEFAULT_HUB.tabs],
        history: [],
      };
    }
    return hub;
  }

  async function writeSessionHubNow(): Promise<void> {
    try {
      if (tabs.length > 0) {
        const cleanTabs = tabs
          .map((t) => ({
            url: t.url && t.url !== 'about:blank' ? t.url : 'https://www.google.com/',
            title: t.title || t.url || 'New Tab',
          }))
          .slice(0, 10);
        const activeIdx = Math.max(
          0,
          tabs.findIndex((t) => t.id === activeTabId)
        );
        hub.tabs = cleanTabs;
        hub.activeTabIndex = activeIdx;
      }
      hub.qualityMode = qualityMode;
      hub.lastSavedAt = new Date().toISOString();
      await fs.mkdir(paths.workRoot, { recursive: true });
      await fs.writeFile(sessionPath, JSON.stringify(hub, null, 2), 'utf8');
    } catch {
      // ignore disk write errors
    }
  }

  function scheduleSessionSave(force = false): void {
    if (!hub.autoSave && !force) return;
    if (force) {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      void writeSessionHubNow().then(() => broadcastState());
      return;
    }
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void writeSessionHubNow();
    }, 800);
  }

  function recordHistory(url: string, title: string): void {
    if (!hub.autoSave) return;
    if (!url || !/^https?:\/\//i.test(url)) return;
    const prev = hub.history[0];
    if (prev && prev.url === url) {
      if (title && title !== prev.title) {
        prev.title = title;
        scheduleSessionSave(false);
      }
      return;
    }
    hub.history.unshift({
      title: title || url,
      url,
      visitedAt: new Date().toISOString(),
    });
    if (hub.history.length > 150) {
      hub.history.length = 150;
    }
    scheduleSessionSave(false);
  }

  function broadcastJson(payload: unknown) {
    const str = JSON.stringify(payload);
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(str);
        } catch {
          // ignore closed socket
        }
      }
    }
  }

  function broadcastBinaryFrame(buf: Buffer) {
    for (const ws of clients) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (ws.bufferedAmount > 96 * 1024) continue;
      try {
        ws.send(buf, { binary: true });
      } catch {
        // ignore closed socket
      }
    }
  }

  function buildStatePayload() {
    const cur = getActiveTab();
    return {
      type: 'state',
      url: cur?.url || 'about:blank',
      title: cur?.title || 'Cloud Chrome',
      qualityMode,
      viewportMode,
      viewport: getSize(),
      frameW: lastFrameW,
      frameH: lastFrameH,
      activeTabId: cur?.id || '',
      tabs: serializeTabs(),
      hub: {
        autoSave: hub.autoSave,
        bookmarks: hub.bookmarks,
        history: hub.history.slice(0, 60),
        notes: hub.notes,
        lastSavedAt: hub.lastSavedAt,
      },
    };
  }

  function broadcastState() {
    broadcastJson(buildStatePayload());
  }

  async function pushOneScreenshot(page: Page) {
    try {
      if (page.isClosed()) return;
      const buf = await page.screenshot({
        type: 'jpeg',
        quality: getEffectiveQuality(),
      });
      const sz = getSize();
      const dimChanged = sz.width !== lastFrameW || sz.height !== lastFrameH;
      lastFrameBuf = buf;
      lastFrameW = sz.width;
      lastFrameH = sz.height;
      if (dimChanged) {
        broadcastState();
      }
      broadcastBinaryFrame(buf);
    } catch {
      // ignore transient navigation screenshot failures
    }
  }

  async function attachScreencast(tab: TabRecord) {
    if (activeCdp) {
      try {
        await activeCdp.send('Page.stopScreencast');
        await activeCdp.detach();
      } catch {
        // ignore
      }
      activeCdp = null;
    }
    if (!context || tab.page.isClosed()) return;
    try {
      const sz = getSize();
      lastFrameW = sz.width;
      lastFrameH = sz.height;
      await tab.page.setViewportSize(sz).catch(() => {});
      const cdp = await context.newCDPSession(tab.page);
      activeCdp = cdp;
      cdp.on('Page.screencastFrame', (ev) => {
        cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
        if (tab.id !== activeTabId) return;
        const w = ev.metadata?.deviceWidth || sz.width;
        const h = ev.metadata?.deviceHeight || sz.height;
        const dimChanged = w !== lastFrameW || h !== lastFrameH;
        lastFrameW = w;
        lastFrameH = h;
        const buf = Buffer.from(ev.data, 'base64');
        lastFrameBuf = buf;
        if (dimChanged) {
          broadcastState();
        }
        broadcastBinaryFrame(buf);
      });
      await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: getEffectiveQuality(),
        maxWidth: sz.width,
        maxHeight: sz.height,
        everyNthFrame: 1,
      });
      broadcastState();
      await pushOneScreenshot(tab.page);
    } catch (err) {
      broadcastJson({
        type: 'error',
        message: err instanceof Error ? err.message : 'Screencast init error',
      });
    }
  }

  function wirePageEvents(tab: TabRecord) {
    const p = tab.page;
    p.on('framenavigated', (frame) => {
      if (frame === p.mainFrame()) {
        tab.url = frame.url();
        recordHistory(tab.url, tab.title);
        scheduleSessionSave(false);
        broadcastState();
      }
    });
    p.on('domcontentloaded', async () => {
      tab.loading = false;
      try {
        tab.title = (await p.title()) || tab.url;
      } catch {
        // ignore
      }
      recordHistory(tab.url, tab.title);
      scheduleSessionSave(false);
      broadcastState();
    });
    p.on('load', async () => {
      tab.loading = false;
      try {
        tab.title = (await p.title()) || tab.url;
      } catch {
        // ignore
      }
      recordHistory(tab.url, tab.title);
      scheduleSessionSave(false);
      broadcastState();
    });
    p.on('download', async (download) => {
      try {
        await fs.mkdir(downloadsDir, { recursive: true });
        const safeName = path
          .basename(download.suggestedFilename() || `download_${Date.now()}`)
          .replace(/[^\w.\-() ]+/g, '_');
        const dest = path.join(downloadsDir, safeName);
        await download.saveAs(dest);
        broadcastJson({
          type: 'download',
          filename: safeName,
          url: `/api/pc/file-download?path=${encodeURIComponent(dest)}`,
        });
      } catch {
        // ignore download save errors
      }
    });
    p.on('close', () => {
      if (isClosing) return;
      tabs = tabs.filter((t) => t.id !== tab.id);
      if (tab.id === activeTabId && tabs.length > 0) {
        activeTabId = tabs[tabs.length - 1].id;
        void attachScreencast(tabs[tabs.length - 1]);
      }
      scheduleSessionSave(false);
      broadcastState();
    });
  }

  async function ensureBrowser(): Promise<BrowserContext> {
    if (context) return context;
    if (launching) return launching;

    launching = (async () => {
      await loadSessionHubFromDisk();
      await fs.mkdir(profileDir, { recursive: true });
      await fs.mkdir(downloadsDir, { recursive: true });
      for (const lockName of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
        await fs.unlink(path.join(profileDir, lockName)).catch(() => {});
      }

      const executablePath = resolveChromiumExecutable();
      const ctx = await chromium.launchPersistentContext(profileDir, {
        executablePath,
        headless: true,
        acceptDownloads: true,
        userAgent: DESKTOP_UA,
        viewport: getSize(),
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-blink-features=AutomationControlled',
          '--disable-features=IsolateOrigins,site-per-process',
        ],
      });

      ctx.on('page', async (newPage) => {
        const existing = tabs.find((t) => t.page === newPage);
        if (existing) return;
        const id = `t${tabSeq++}`;
        const rec: TabRecord = {
          id,
          page: newPage,
          title: 'New Tab',
          url: newPage.url() || 'about:blank',
          loading: true,
        };
        tabs.push(rec);
        wirePageEvents(rec);
        activeTabId = id;
        await attachScreencast(rec);
        scheduleSessionSave(false);
        broadcastState();
      });

      const pages = ctx.pages();
      const firstPage = pages.length > 0 ? pages[0] : await ctx.newPage();
      const savedTabs =
        hub.autoSave && hub.tabs.length > 0
          ? hub.tabs
          : [{ url: 'https://www.google.com/', title: 'Google' }];

      const firstSaved = savedTabs[0];
      const firstRec: TabRecord = {
        id: `t${tabSeq++}`,
        page: firstPage,
        title: firstSaved.title || 'Google',
        url: firstSaved.url || 'https://www.google.com/',
        loading: true,
      };
      tabs = [firstRec];
      wirePageEvents(firstRec);

      for (let i = 1; i < savedTabs.length; i++) {
        const st = savedTabs[i];
        const p = await ctx.newPage();
        const rec: TabRecord = {
          id: `t${tabSeq++}`,
          page: p,
          title: st.title || st.url,
          url: st.url,
          loading: true,
        };
        tabs.push(rec);
        wirePageEvents(rec);
      }

      const targetIdx = Math.min(Math.max(0, hub.activeTabIndex || 0), tabs.length - 1);
      activeTabId = tabs[targetIdx].id;

      context = ctx;
      launching = null;

      await attachScreencast(tabs[targetIdx]);

      void Promise.all(
        tabs.map(async (rec, idx) => {
          const targetUrl = savedTabs[idx]?.url || 'https://www.google.com/';
          await rec.page
            .goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 22000 })
            .catch(() => {});
          rec.loading = false;
          try {
            rec.title = (await rec.page.title()) || rec.url;
          } catch {
            // ignore
          }
        })
      ).then(() => {
        broadcastState();
        const cur = getActiveTab();
        if (cur) void pushOneScreenshot(cur.page);
      });

      if (!flushTimer) {
        flushTimer = setInterval(() => {
          if (hub.autoSave && context) {
            void writeSessionHubNow();
          }
        }, 12000);
      }

      broadcastState();
      return ctx;
    })();

    return launching;
  }

  const handleSignal = () => {
    isClosing = true;
    void writeSessionHubNow();
  };
  process.once('SIGTERM', handleSignal);
  process.once('SIGINT', handleSignal);

  // PWA Manifest, Service Worker, and PNG Icons
  app.get('/manifest-pc.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.sendFile(path.join(publicDir, 'manifest-pc.json'));
  });

  app.get('/sw-pc.js', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Service-Worker-Allowed', '/');
    res.sendFile(path.join(publicDir, 'sw-pc.js'));
  });

  for (const iconFile of [
    'win11-192.png',
    'win11-512.png',
    'win11-maskable-512.png',
    'win11-apple-180.png',
    'win11-icon.svg',
  ]) {
    app.get(`/${iconFile}`, (_req: Request, res: Response) => {
      res.sendFile(path.join(publicDir, iconFile));
    });
  }

  function resolveRequestOrigin(req: Request): string {
    const protoRaw = req.get('x-forwarded-proto') || req.protocol || 'https';
    const proto = protoRaw.split(',')[0].trim();
    const host = req.get('host') || 'localhost:3000';
    if (host.startsWith('127.0.0.1') || host.startsWith('localhost')) {
      return `${req.protocol || 'http'}://${host}`;
    }
    return `${proto}://${host}`;
  }

  // Windows 11 Cloud & Offline PC (Pasted UI)
  app.get(['/pc', '/windows', '/win11'], (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderPastedWin11Html({
        isStandalone: false,
        liveServerOrigin: resolveRequestOrigin(req),
      })
    );
  });

  app.get('/kali', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderPastedWin11Html({
        isStandalone: false,
        liveServerOrigin: resolveRequestOrigin(req),
        autoOpenApp: 'kali',
      })
    );
  });

  app.get('/tor', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderPastedWin11Html({
        isStandalone: false,
        liveServerOrigin: resolveRequestOrigin(req),
        autoOpenApp: 'tor',
      })
    );
  });

  app.get(['/browser', '/chrome'], (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(
      renderPastedWin11Html({
        isStandalone: false,
        liveServerOrigin: resolveRequestOrigin(req),
        autoOpenApp: 'cloudchrome',
      })
    );
  });

  // Self-contained Local Offline Launcher HTML for saving directly onto Chromebook
  app.get('/api/pc/download-local', (req: Request, res: Response) => {
    const html = renderPastedWin11Html({
      isStandalone: true,
      liveServerOrigin: resolveRequestOrigin(req),
    });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Meerz-Win11-PC.html"');
    res.send(html);
  });

  // Health & ping endpoints (open CORS for standalone file:// live check)
  app.get(['/api/health', '/api/pc/ping'], (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      geminiAvailable: Boolean(process.env.GEMINI_API_KEY),
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/browser/state', async (_req: Request, res: Response) => {
    try {
      await ensureBrowser();
      const cur = getActiveTab();
      res.json({
        url: cur?.url || 'about:blank',
        title: cur?.title || '',
        qualityMode,
        frameW: lastFrameW,
        frameH: lastFrameH,
        activeTabId,
        tabs: serializeTabs(),
        hub,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Browser init failed' });
    }
  });

  app.get('/api/browser/frame', async (_req: Request, res: Response) => {
    if (!lastFrameBuf) {
      res.status(204).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.send(lastFrameBuf);
  });

  // =========================================================================
  // WINDOWS 11 CLOUD PC BACKEND APIs (System, Shell, Files, Net)
  // =========================================================================

  app.get('/api/pc/sysinfo', async (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const [diskRes, psRes] = await Promise.all([
        execAsync('df -h . | tail -n 1', { timeout: 4000 }).catch(() => ({ stdout: '' })),
        execAsync('ps -eo pid,comm,%cpu,%mem --sort=-%cpu | head -n 14', { timeout: 4000 }).catch(
          () => ({ stdout: '' })
        ),
      ]);
      const diskParts = diskRes.stdout.trim().split(/\s+/);
      res.json({
        hostname: os.hostname(),
        distro: 'Windows 11 Cloud Workstation (Mr Meerz Host)',
        platform: `${os.type()} ${os.release()} ${os.arch()}`,
        cpus: os.cpus().length,
        loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
        totalMemMB: Math.round(os.totalmem() / (1024 * 1024)),
        freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
        uptimeSec: Math.round(os.uptime()),
        disk: {
          size: diskParts[1] || '-',
          used: diskParts[2] || '-',
          avail: diskParts[3] || '-',
          usePct: diskParts[4] || '-',
        },
        processes: psRes.stdout.trim(),
        appRoot,
        downloadsDir,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'sysinfo failed' });
    }
  });

  app.post('/api/pc/exec', async (req: Request, res: Response) => {
    try {
      const command = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
      let cwd = typeof req.body?.cwd === 'string' && req.body.cwd.trim() ? req.body.cwd.trim() : appRoot;
      if (!command) {
        res.status(400).json({ error: 'Command required' });
        return;
      }

      try {
        const st = await fs.stat(cwd);
        if (!st.isDirectory()) cwd = appRoot;
      } catch {
        cwd = appRoot;
      }

      const cdMatch = command.match(/^cd(?:\s+(.+))?$/);
      if (cdMatch) {
        const targetRaw = (cdMatch[1] || appRoot).trim().replace(/^["']|["']$/g, '');
        const resolved = targetRaw === '~' ? appRoot : path.resolve(cwd, targetRaw);
        try {
          const st = await fs.stat(resolved);
          if (!st.isDirectory()) {
            res.json({ stdout: '', stderr: `cd: not a directory: ${resolved}\n`, exitCode: 1, cwd });
            return;
          }
          res.json({ stdout: '', stderr: '', exitCode: 0, cwd: resolved });
          return;
        } catch {
          res.json({ stdout: '', stderr: `cd: no such file or directory: ${resolved}\n`, exitCode: 1, cwd });
          return;
        }
      }

      const { stdout, stderr } = await execAsync(command, {
        cwd,
        timeout: 15000,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, TERM: 'xterm-256color' },
      });
      res.json({ stdout, stderr, exitCode: 0, cwd });
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string; code?: number };
      res.json({
        stdout: e.stdout || '',
        stderr: e.stderr || e.message || 'Command failed',
        exitCode: typeof e.code === 'number' ? e.code : 1,
        cwd: typeof req.body?.cwd === 'string' ? req.body.cwd : appRoot,
      });
    }
  });

  app.get('/api/pc/files', async (req: Request, res: Response) => {
    try {
      const dirParam = typeof req.query.dir === 'string' && req.query.dir.trim() ? req.query.dir.trim() : appRoot;
      const targetDir = path.resolve(dirParam);
      const entries = await fs.readdir(targetDir, { withFileTypes: true });
      const items = await Promise.all(
        entries
          .filter((e) => e.name !== 'node_modules')
          .slice(0, 200)
          .map(async (e) => {
            const fullPath = path.join(targetDir, e.name);
            let size = 0;
            let mtime = '';
            try {
              const st = await fs.stat(fullPath);
              size = st.size;
              mtime = st.mtime.toISOString();
            } catch {
              // ignore
            }
            return {
              name: e.name,
              path: fullPath,
              isDir: e.isDirectory(),
              size,
              mtime,
            };
          })
      );
      items.sort((a, b) => {
        if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      res.json({
        cwd: targetDir,
        parent: path.dirname(targetDir),
        items,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot list directory' });
    }
  });

  app.get('/api/pc/file-read', async (req: Request, res: Response) => {
    try {
      const target = typeof req.query.path === 'string' ? path.resolve(req.query.path) : '';
      if (!target) {
        res.status(400).json({ error: 'Path required' });
        return;
      }
      const st = await fs.stat(target);
      if (st.isDirectory()) {
        res.status(400).json({ error: 'Target is a directory' });
        return;
      }
      if (st.size > 512 * 1024) {
        res.status(400).json({ error: 'File larger than 512 KB (use Download instead).' });
        return;
      }
      const content = await fs.readFile(target, 'utf8');
      res.json({ path: target, name: path.basename(target), content });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Read failed' });
    }
  });

  app.get('/api/pc/file-download', async (req: Request, res: Response) => {
    try {
      const target = typeof req.query.path === 'string' ? path.resolve(req.query.path) : '';
      if (!target) {
        res.status(400).send('Path required');
        return;
      }
      await fs.access(target);
      res.download(target, path.basename(target));
    } catch {
      res.status(404).send('File not found');
    }
  });

  app.post('/api/pc/file-write', async (req: Request, res: Response) => {
    try {
      const target = typeof req.body?.path === 'string' ? path.resolve(req.body.path) : '';
      const isDir = Boolean(req.body?.isDir);
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      if (!target) {
        res.status(400).json({ error: 'Path required' });
        return;
      }
      if (isDir) {
        await fs.mkdir(target, { recursive: true });
      } else {
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, 'utf8');
      }
      res.json({ ok: true, path: target });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Write failed' });
    }
  });

  app.post('/api/pc/net-tool', async (req: Request, res: Response) => {
    try {
      const action = String(req.body?.action || 'headers');
      const targetRaw = String(req.body?.target || '').trim();
      if (!targetRaw) {
        res.status(400).json({ error: 'Target host or URL required' });
        return;
      }
      if (action === 'dns') {
        const host = targetRaw.replace(/^https?:\/\//i, '').split('/')[0];
        const [aRecs, mxRecs] = await Promise.all([
          dns.resolve4(host).catch(() => []),
          dns.resolveMx(host).catch(() => []),
        ]);
        res.json({
          output: `DNS Lookup for ${host}\nA Records: ${aRecs.join(', ') || 'none'}\nMX Records: ${
            mxRecs.map((m) => `${m.exchange} (prio ${m.priority})`).join(', ') || 'none'
          }`,
        });
        return;
      }
      if (action === 'headers') {
        const url = /^https?:\/\//i.test(targetRaw) ? targetRaw : `https://${targetRaw}`;
        const t0 = Date.now();
        const r = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch(() =>
          fetch(url, { method: 'GET', redirect: 'follow' })
        );
        const ms = Date.now() - t0;
        const lines: string[] = [
          `HTTP Probe: ${r.url}`,
          `Status: ${r.status} ${r.statusText} (${ms} ms)`,
          '--- Response Headers ---',
        ];
        r.headers.forEach((v, k) => lines.push(`${k}: ${v}`));
        res.json({ output: lines.join('\n') });
        return;
      }
      res.status(400).json({ error: 'Unknown net tool action' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Net error' });
    }
  });

  app.get('/wallpapers/anime-red-eye.mp4', async (_req: Request, res: Response) => {
    const filePath = path.join(
      appRoot,
      'public',
      'assets',
      'aistudio',
      'Anime_Red_Eye___4K_Wallpaper__Intense_Gaze_For_PC__eye__animeeyes__redeye_-_Jinx_Live__1080p__h264__c9dabed6.mp4'
    );
    try {
      await fs.access(filePath);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.sendFile(filePath);
    } catch {
      res.status(404).send('Wallpaper video not found');
    }
  });

  async function compileAndRunC(code: string, stdinText: string, forceCpp?: boolean) {
    const t0 = Date.now();
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const isCpp =
      Boolean(forceCpp) ||
      /#include\s*<iostream(?:\.h)?>|std::cout|\bcout\s*<<|\busing\s+namespace\s+std\b/.test(code);
    const incDir = path.join('/tmp', `meerz_inc_${id}`);
    const srcPath = path.join('/tmp', `meerz_${id}.${isCpp ? 'cpp' : 'c'}`);
    const outPath = path.join('/tmp', `meerz_${id}.out`);
    const inPath = path.join('/tmp', `meerz_${id}.in`);
    const conioHeader = `#ifndef _MEERZ_CONIO_H
#define _MEERZ_CONIO_H
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include <string.h>
#include <unistd.h>
enum { BLACK=0, BLUE=1, GREEN=2, CYAN=3, RED=4, MAGENTA=5, BROWN=6, LIGHTGRAY=7, DARKGRAY=8, LIGHTBLUE=9, LIGHTGREEN=10, LIGHTCYAN=11, LIGHTRED=12, LIGHTMAGENTA=13, YELLOW=14, WHITE=15 };
static inline void clrscr(void) { printf("\\033[2J\\033[H"); fflush(stdout); }
static inline void gotoxy(int x, int y) { printf("\\033[%d;%dH", y > 0 ? y : 1, x > 0 ? x : 1); fflush(stdout); }
static inline void textcolor(int c) { (void)c; }
static inline void textbackground(int c) { (void)c; }
static inline void delay(int ms) { if (ms > 0 && ms <= 500) usleep((unsigned)(ms * 1000)); }
static inline int getch(void) { return '\\n'; }
static inline int getche(void) { return '\\n'; }
static inline int kbhit(void) { return 0; }
static inline int putch(int ch) { return putchar(ch); }
static inline int cputs(const char *s) { return fputs(s, stdout); }
static inline int cprintf(const char *fmt, ...) { va_list ap; va_start(ap, fmt); int r = vprintf(fmt, ap); va_end(ap); return r; }
static inline char* strrev(char *s) { size_t n = strlen(s); for (size_t i=0; i<n/2; i++) { char t=s[i]; s[i]=s[n-1-i]; s[n-1-i]=t; } return s; }
#endif
`;
    const normalizedCode = code.replace(/#include\s*<iostream\.h>/gi, '#include <iostream>\nusing namespace std;');
    try {
      await fs.mkdir(incDir, { recursive: true });
      await fs.writeFile(path.join(incDir, 'conio.h'), conioHeader, 'utf8');
      await fs.writeFile(srcPath, normalizedCode, 'utf8');
      await fs.writeFile(inPath, stdinText, 'utf8');
      const compiler = isCpp ? 'g++' : 'gcc';
      const args = [
        '-O2',
        ...(isCpp ? ['-std=c++17'] : ['-Wno-main', '-Wno-implicit-function-declaration']),
        '-I',
        incDir,
        srcPath,
        '-o',
        outPath,
        '-lm',
      ];
      try {
        await execFileAsync(compiler, args, { timeout: 10000 });
      } catch (compErr: unknown) {
        const ce = compErr as { stderr?: string; message?: string };
        return {
          compiled: false,
          compilerOutput: ce.stderr || ce.message || 'GCC compile error',
          stdout: '',
          stderr: '',
          exitCode: 1,
          durationMs: Date.now() - t0,
        };
      }
      try {
        const runRes = await execAsync(`"${outPath}" < "${inPath}"`, {
          timeout: 5000,
          maxBuffer: 512 * 1024,
        });
        return {
          compiled: true,
          compilerOutput: `${compiler.toUpperCase()} Compiled Successfully (0 Errors).`,
          stdout: runRes.stdout || '',
          stderr: runRes.stderr || '',
          exitCode: 0,
          durationMs: Date.now() - t0,
        };
      } catch (runErr: unknown) {
        const re = runErr as { stdout?: string; stderr?: string; message?: string; code?: number };
        return {
          compiled: true,
          compilerOutput: `${compiler.toUpperCase()} Compiled Successfully.`,
          stdout: re.stdout || '',
          stderr: re.stderr || re.message || '',
          exitCode: typeof re.code === 'number' ? re.code : 1,
          durationMs: Date.now() - t0,
        };
      }
    } finally {
      await fs.unlink(srcPath).catch(() => {});
      await fs.unlink(outPath).catch(() => {});
      await fs.unlink(inPath).catch(() => {});
      await fs.rm(incDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  app.post('/api/c/run', async (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const stdinText = typeof req.body?.stdinText === 'string' ? req.body.stdinText : '';
    const isCpp = Boolean(req.body?.isCpp);
    if (!code.trim()) {
      res.status(400).json({ compiled: false, compilerOutput: 'Source code required', stdout: '', stderr: 'Source code required', durationMs: 0 });
      return;
    }
    try {
      const result = await compileAndRunC(code, stdinText, isCpp);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        compiled: false,
        compilerOutput: err instanceof Error ? err.message : 'Compile failed',
        stdout: '',
        stderr: '',
        durationMs: 0,
      });
    }
  });

  app.post('/api/pc/compile-c', async (req: Request, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const stdin = typeof req.body?.stdin === 'string' ? req.body.stdin : '';
    if (!code.trim()) {
      res.status(400).json({ error: 'C source code required' });
      return;
    }
    try {
      const r = await compileAndRunC(code, stdin);
      res.json({
        compileOk: r.compiled,
        compileErr: r.compiled ? '' : r.compilerOutput,
        stdout: r.stdout,
        stderr: r.stderr,
        exitCode: r.exitCode,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Compile failed' });
    }
  });

  // =========================================================================
  // NEW WINDOWS 11 PC ROUTES: AI ASSIST, IN-FRAME PROXY, FAVICON, FILES, STATS, TERMINAL
  // =========================================================================

  function isPrivateIp(ip: string): boolean {
    if (net.isIPv4(ip)) {
      const parts = ip.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
      if (a >= 224) return true;
      return false;
    }
    if (net.isIPv6(ip)) {
      const lower = ip.toLowerCase();
      if (lower === '::1' || lower === '::') return true;
      if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
      if (lower.startsWith('::ffff:')) {
        return isPrivateIp(lower.slice(7));
      }
      return false;
    }
    return true;
  }

  async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Only HTTP and HTTPS URLs are allowed.');
    }
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host === 'metadata.google.internal') {
      throw new Error('Restricted host.');
    }
    if (net.isIP(host)) {
      if (isPrivateIp(host)) throw new Error('Restricted IP address.');
      return parsed;
    }
    const resolved = await dns.lookup(host, { all: true }).catch(() => []);
    if (!resolved.length) throw new Error('Unable to resolve target host.');
    for (const rec of resolved) {
      if (isPrivateIp(rec.address)) {
        throw new Error('Target resolves to a restricted network address.');
      }
    }
    return parsed;
  }

  async function safeFetchExternal(rawUrl: string): Promise<{ res: globalThis.Response; finalUrl: string }> {
    let curUrl = rawUrl;
    for (let hop = 0; hop < 5; hop++) {
      const parsed = await validateSafeExternalUrl(curUrl);
      const r = await fetch(parsed.toString(), {
        redirect: 'manual',
        signal: AbortSignal.timeout(12000),
        headers: {
          'User-Agent': DESKTOP_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/*,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (r.status >= 300 && r.status < 400) {
        const loc = r.headers.get('location');
        if (!loc) return { res: r, finalUrl: parsed.toString() };
        curUrl = new URL(loc, parsed.toString()).toString();
        continue;
      }
      return { res: r, finalUrl: parsed.toString() };
    }
    throw new Error('Too many redirects.');
  }

  app.get('/api/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).send('Missing url parameter');
      return;
    }
    try {
      const { res: upstream, finalUrl } = await safeFetchExternal(rawUrl);
      const ct = upstream.headers.get('content-type') || 'text/html; charset=utf-8';
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');

      if (!ct.toLowerCase().includes('text/html')) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        res.setHeader('Content-Type', ct);
        res.status(upstream.status).send(buf);
        return;
      }

      let html = await upstream.text();
      html = html.replace(/<meta[^>]+http-equiv=["']?(?:Content-Security-Policy|X-Frame-Options)[^>]*>/gi, '');
      const baseTag = `<base href="${finalUrl.replace(/"/g, '&quot;')}" />`;
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
      } else {
        html = `${baseTag}${html}`;
      }

      const bridgeScript = `<script>
(function(){
  function unwrap(u){
    try{
      var p=new URL(u,document.baseURI);
      if(p.hostname.indexOf('duckduckgo.com')>=0&&p.pathname==='/l/'&&p.searchParams.get('uddg')){
        return p.searchParams.get('uddg');
      }
      return p.toString();
    }catch(e){return '';}
  }
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;
    if(!a)return;
    var href=a.getAttribute('href')||'';
    if(!href||href.charAt(0)==='#'||href.indexOf('javascript:')===0)return;
    var abs=unwrap(href);
    if(abs&&/^https?:\\/\\//i.test(abs)){
      e.preventDefault();
      window.parent.postMessage({type:'inframe-nav',url:abs},'*');
    }
  },true);
  document.addEventListener('submit',function(e){
    var f=e.target;
    if(!f||f.tagName!=='FORM')return;
    var act=f.getAttribute('action')||document.baseURI;
    try{
      var tgt=new URL(act,document.baseURI);
      var fd=new FormData(f);
      fd.forEach(function(v,k){if(typeof v==='string')tgt.searchParams.set(k,v);});
      e.preventDefault();
      window.parent.postMessage({type:'inframe-nav',url:tgt.toString()},'*');
    }catch(err){}
  },true);
})();
</script>`;
      if (/<\/body>/i.test(html)) {
        html = html.replace(/<\/body>/i, `${bridgeScript}</body>`);
      } else {
        html += bridgeScript;
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(upstream.status).send(html);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load URL';
      res.status(502).setHeader('Content-Type', 'text/html; charset=utf-8').send(
        `<body style="background:#0b1220;color:#e2e8f0;font-family:system-ui;padding:28px;">
          <h3 style="margin:0 0 8px;color:#7dd3fc;">In-Frame Browser Notice</h3>
          <p style="color:#94a3b8;font-size:14px;">Could not load this page directly (${msg.replace(/</g, '&lt;')}). Click <b>Cloud Chrome</b> in the top bar for full Chromium rendering.</p>
        </body>`
      );
    }
  });

  app.get('/api/browser/favicon', async (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.json({ ok: false });
      return;
    }
    try {
      const parsed = await validateSafeExternalUrl(rawUrl);
      const favUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=64`;
      const r = await fetch(favUrl, { signal: AbortSignal.timeout(6000) });
      if (!r.ok) {
        res.json({ ok: false });
        return;
      }
      const ct = r.headers.get('content-type') || 'image/png';
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 32) {
        res.json({ ok: false });
        return;
      }
      res.json({ ok: true, dataUrl: `data:${ct};base64,${buf.toString('base64')}` });
    } catch {
      res.json({ ok: false });
    }
  });

  app.post('/api/ai/assist', async (req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ ok: false, error: 'GEMINI_API_KEY not set' });
      return;
    }
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 4000) : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.slice(0, 12000) : '';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 40) : 'auto';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.slice(0, 20) : 'chat';
    if (!prompt && !code) {
      res.status(400).json({ ok: false, error: 'Prompt or code required' });
      return;
    }

    const ai = getGeminiClient();
    const systemInstruction = `You are "Meerz AI Coding Agent" inside a Pakistani student's Windows 11 Workstation (Turbo C++ 3.0 + Python/AI course).
Reply clearly in friendly Pakistani Roman Urdu + clean code blocks (using triple backticks \`\`\`c or \`\`\`python etc. so the user can auto-insert into Turbo C++ or Scratchpad).
Be concise, accurate, and beginner-friendly.`;

    const fullPrompt = [
      `Mode: ${mode} | Target Language: ${language}`,
      prompt ? `User Question: ${prompt}` : '',
      code ? `Student Code:\n\`\`\`\n${code}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const models = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
    let lastErr = '';
    for (const modelName of models) {
      try {
        const resp = await ai.models.generateContent({
          model: modelName,
          contents: fullPrompt,
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: modelName === 'gemini-3.1-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
            },
          },
        });
        const text = (resp.text ?? '').trim();
        if (text) {
          res.json({ ok: true, reply: text, model: modelName });
          return;
        }
      } catch (err) {
        lastErr = err instanceof Error ? err.message : String(err);
      }
    }
    res.status(502).json({ ok: false, error: lastErr || 'AI request failed' });
  });

  async function resolveFilesArea(areaRaw: string): Promise<string> {
    if (areaRaw === 'downloads') {
      await fs.mkdir(downloadsDir, { recursive: true });
      return path.resolve(downloadsDir);
    }
    await fs.mkdir(cloudDriveDir, { recursive: true });
    const existing = await fs.readdir(cloudDriveDir).catch(() => []);
    if (existing.length === 0) {
      await fs.writeFile(
        path.join(cloudDriveDir, 'hello_institute.c'),
        '#include <stdio.h>\nint main() {\n    printf("Welcome to Meerz Win11 Cloud Drive!\\n");\n    return 0;\n}\n',
        'utf8'
      );
      await fs.writeFile(
        path.join(cloudDriveDir, 'README.txt'),
        'Meerz Windows 11 Cloud Drive (D:)\nSave C/C++ practice files and downloads here.\n',
        'utf8'
      );
    }
    return path.resolve(cloudDriveDir);
  }

  app.get('/api/files/list', async (req: Request, res: Response) => {
    const area = typeof req.query.area === 'string' ? req.query.area : 'cloud';
    try {
      const baseDir = await resolveFilesArea(area);
      const entries = await fs.readdir(baseDir, { withFileTypes: true });
      const files = await Promise.all(
        entries
          .filter((e) => e.isFile())
          .slice(0, 100)
          .map(async (e) => {
            const st = await fs.stat(path.join(baseDir, e.name)).catch(() => null);
            return { name: e.name, size: st ? st.size : 0 };
          })
      );
      res.json({ ok: true, files });
    } catch (err) {
      res.status(500).json({ ok: false, files: [], error: err instanceof Error ? err.message : 'List failed' });
    }
  });

  app.get('/api/files/download', async (req: Request, res: Response) => {
    const area = typeof req.query.area === 'string' ? req.query.area : 'cloud';
    const rawName = typeof req.query.name === 'string' ? path.basename(req.query.name) : '';
    if (!rawName) {
      res.status(400).send('Filename required');
      return;
    }
    try {
      const baseDir = await resolveFilesArea(area);
      const resolved = path.resolve(baseDir, rawName);
      if (!resolved.startsWith(baseDir + path.sep)) {
        res.status(403).send('Forbidden');
        return;
      }
      await fs.access(resolved);
      res.download(resolved, rawName);
    } catch {
      res.status(404).send('File not found');
    }
  });

  app.post('/api/terminal/exec', async (req: Request, res: Response) => {
    const rawCmd = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    if (!rawCmd) {
      res.status(400).json({ error: 'Command required' });
      return;
    }
    const matched: string[] = rawCmd.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
    const parts = matched.map((s: string) => s.replace(/^['"]|['"]$/g, ''));
    const bin = parts[0] || '';
    const args = parts.slice(1);
    const allowedBins = new Set([
      'ls', 'pwd', 'uname', 'whoami', 'date', 'uptime', 'df', 'free', 'ps',
      'gcc', 'g++', 'python3', 'node', 'npm', 'echo', 'which', 'cat', 'head', 'tail',
    ]);
    if (!allowedBins.has(bin)) {
      res.json({
        output: `Supported cloud commands: ${Array.from(allowedBins).join(', ')}`,
      });
      return;
    }
    try {
      await fs.mkdir(cloudDriveDir, { recursive: true });
      if (bin === 'pwd') {
        res.json({ output: cloudDriveDir });
        return;
      }
      if ((bin === 'cat' || bin === 'head' || bin === 'tail') && args.length > 0) {
        const target = path.resolve(cloudDriveDir, path.basename(args[args.length - 1]));
        if (!target.startsWith(cloudDriveDir + path.sep)) {
          res.json({ error: 'Access restricted to Cloud Drive workspace.' });
          return;
        }
        const safeArgs = args.slice(0, -1).concat(target);
        const r = await execFileAsync(bin, safeArgs, { cwd: cloudDriveDir, timeout: 5000 });
        res.json({ output: r.stdout || r.stderr || '' });
        return;
      }
      const r = await execFileAsync(bin, args, { cwd: cloudDriveDir, timeout: 6000, maxBuffer: 512 * 1024 });
      res.json({ output: (r.stdout || r.stderr || '(ok)').trim() });
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      res.json({ output: e.stdout || '', error: e.stderr || e.message || 'Command failed' });
    }
  });

  app.get('/api/system/stats', (_req: Request, res: Response) => {
    const totalMb = Math.round(os.totalmem() / (1024 * 1024));
    const freeMb = Math.round(os.freemem() / (1024 * 1024));
    res.json({
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      memUsedMb: Math.max(0, totalMb - freeMb),
      memTotalMb: totalMb,
      uptimeSec: Math.round(os.uptime()),
    });
  });

  app.get('/api/browser/installed-items', async (_req: Request, res: Response) => {
    try {
      const extDir = path.join(profileDir, 'Default', 'Extensions');
      const items: Array<{ id: string; name: string; url: string; source: 'extension' | 'bookmark' }> = [];
      try {
        const extIds = await fs.readdir(extDir);
        for (const extId of extIds) {
          if (extId === 'Temp') continue;
          const verDirs = await fs.readdir(path.join(extDir, extId)).catch(() => []);
          for (const ver of verDirs) {
            const mPath = path.join(extDir, extId, ver, 'manifest.json');
            try {
              const raw = await fs.readFile(mPath, 'utf8');
              const man = JSON.parse(raw) as { name?: string; homepage_url?: string };
              const cleanName =
                man.name && !man.name.startsWith('__MSG_') ? man.name : `Extension ${extId.slice(0, 6)}`;
              items.push({
                id: `ext_${extId}`,
                name: cleanName.slice(0, 24),
                url: man.homepage_url || `https://chromewebstore.google.com/detail/${extId}`,
                source: 'extension',
              });
              break;
            } catch {
              // ignore unreadable manifest
            }
          }
        }
      } catch {
        // Extensions folder not created yet
      }
      res.json({ items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Scan failed' });
    }
  });

  // =========================================================================
  // REAL-TIME WEBSOCKET STREAMING + COALESCED INPUT
  // =========================================================================

  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    if (req.url && req.url.startsWith('/ws/browser')) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws) => {
    clients.add(ws);

    void ensureBrowser()
      .then(async () => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(buildStatePayload()));
          if (lastFrameBuf) {
            ws.send(lastFrameBuf, { binary: true });
          } else {
            const cur = getActiveTab();
            if (cur) await pushOneScreenshot(cur.page);
          }
        }
      })
      .catch((err) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: err instanceof Error ? err.message : 'Browser init error',
            })
          );
        }
      });

    let pendingMove: { x: number; y: number } | null = null;
    let moveInFlight = false;

    async function flushMouseMove(page: Page) {
      if (moveInFlight) return;
      moveInFlight = true;
      try {
        while (pendingMove && !page.isClosed()) {
          const next = pendingMove;
          pendingMove = null;
          await page.mouse.move(next.x, next.y).catch(() => {});
        }
      } finally {
        moveInFlight = false;
      }
    }

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      try {
        const ctx = await ensureBrowser();
        const tab = getActiveTab();
        if (!tab) return;
        const page = tab.page;

        switch (msg.type) {
          case 'init': {
            const targetUrl =
              typeof msg.url === 'string' && msg.url.trim() ? normalizeUrlInput(msg.url) : '';
            if (targetUrl) {
              tab.loading = true;
              broadcastState();
              await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
              tab.loading = false;
            }
            broadcastState();
            if (lastFrameBuf && ws.readyState === WebSocket.OPEN) {
              ws.send(lastFrameBuf, { binary: true });
            } else {
              await pushOneScreenshot(page);
            }
            break;
          }
          case 'navigate': {
            const dest = normalizeUrlInput(String(msg.url || ''));
            tab.loading = true;
            tab.url = dest;
            broadcastState();
            await page.goto(dest, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
            tab.loading = false;
            tab.url = page.url();
            tab.title = (await page.title().catch(() => '')) || tab.url;
            recordHistory(tab.url, tab.title);
            scheduleSessionSave(false);
            broadcastState();
            await pushOneScreenshot(page);
            break;
          }
          case 'back': {
            await page.goBack({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => {});
            broadcastState();
            await pushOneScreenshot(page);
            break;
          }
          case 'forward': {
            await page.goForward({ waitUntil: 'domcontentloaded', timeout: 12000 }).catch(() => {});
            broadcastState();
            await pushOneScreenshot(page);
            break;
          }
          case 'reload': {
            tab.loading = true;
            broadcastState();
            await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
            tab.loading = false;
            broadcastState();
            await pushOneScreenshot(page);
            break;
          }
          case 'newTab': {
            const np = await ctx.newPage();
            const startUrl =
              typeof msg.url === 'string' && msg.url.trim()
                ? normalizeUrlInput(msg.url)
                : 'https://www.google.com/';
            const rec: TabRecord = {
              id: `t${tabSeq++}`,
              page: np,
              title: 'New Tab',
              url: startUrl,
              loading: true,
            };
            if (!tabs.some((t) => t.page === np)) {
              tabs.push(rec);
              wirePageEvents(rec);
            }
            const added = tabs.find((t) => t.page === np) ?? rec;
            activeTabId = added.id;
            await attachScreencast(added);
            await np.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
            added.loading = false;
            added.url = np.url();
            added.title = (await np.title().catch(() => '')) || added.url;
            scheduleSessionSave(false);
            broadcastState();
            await pushOneScreenshot(np);
            break;
          }
          case 'switchOrOpen':
          case 'openOrFocusTab': {
            const dest = normalizeUrlInput(String(msg.url || ''));
            let targetHost = '';
            try {
              targetHost = new URL(dest).hostname.replace(/^www\./, '').toLowerCase();
            } catch {}
            const allowMulti = Boolean(msg.forceNew) || dest.indexOf('/search?') !== -1;
            const existing = allowMulti
              ? undefined
              : tabs.find((t) => {
                  if (!t.url) return false;
                  if (t.url === dest) return true;
                  try {
                    const h = new URL(t.url).hostname.replace(/^www\./, '').toLowerCase();
                    return Boolean(targetHost) && h === targetHost;
                  } catch {
                    return false;
                  }
                });
            if (existing) {
              activeTabId = existing.id;
              await attachScreencast(existing);
              scheduleSessionSave(false);
              broadcastState();
              await pushOneScreenshot(existing.page);
              break;
            }
            const np = await ctx.newPage();
            const rec: TabRecord = {
              id: `t${tabSeq++}`,
              page: np,
              title: 'Loading...',
              url: dest,
              loading: true,
            };
            if (!tabs.some((t) => t.page === np)) {
              tabs.push(rec);
              wirePageEvents(rec);
            }
            const added = tabs.find((t) => t.page === np) ?? rec;
            activeTabId = added.id;
            await attachScreencast(added);
            await np.goto(dest, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
            added.loading = false;
            added.url = np.url();
            added.title = (await np.title().catch(() => '')) || added.url;
            scheduleSessionSave(false);
            broadcastState();
            await pushOneScreenshot(np);
            break;
          }
          case 'switchTab': {
            const targetId = String(msg.id ?? msg.tabId ?? '');
            const target = tabs.find((t) => t.id === targetId);
            if (target) {
              activeTabId = target.id;
              await attachScreencast(target);
              scheduleSessionSave(false);
              broadcastState();
            }
            break;
          }
          case 'closeTab': {
            if (tabs.length <= 1) break;
            const targetId = String(msg.id ?? msg.tabId ?? '');
            const target = tabs.find((t) => t.id === targetId);
            if (target) {
              await target.page.close().catch(() => {});
            }
            break;
          }
          case 'viewport': {
            viewportMode = msg.mode === 'mobile' ? 'mobile' : 'desktop';
            await attachScreencast(tab);
            broadcastState();
            await pushOneScreenshot(page);
            break;
          }
          case 'quality': {
            const qNum = Number(msg.quality);
            if (Number.isFinite(qNum) && qNum >= 20 && qNum <= 95) {
              customJpegQuality = Math.round(qNum);
              qualityMode = qNum <= 52 ? 'fast' : qNum >= 80 ? 'hd' : 'balanced';
            }
            await attachScreencast(tab);
            scheduleSessionSave(false);
            broadcastState();
            break;
          }
          case 'setQuality': {
            const q = msg.quality;
            customJpegQuality = null;
            qualityMode = q === 'fast' || q === 'hd' ? q : 'balanced';
            await attachScreencast(tab);
            scheduleSessionSave(false);
            broadcastState();
            break;
          }
          case 'toggleAutoSave': {
            hub.autoSave = typeof msg.enabled === 'boolean' ? msg.enabled : !hub.autoSave;
            scheduleSessionSave(true);
            break;
          }
          case 'saveSessionNow': {
            await writeSessionHubNow();
            broadcastState();
            break;
          }
          case 'pinBookmark': {
            const bUrl = normalizeUrlInput(String(msg.url || tab.url || ''));
            const bTitle = String(msg.title || tab.title || bUrl).slice(0, 28);
            if (!hub.bookmarks.some((b) => b.url === bUrl)) {
              hub.bookmarks.push({ title: bTitle, url: bUrl });
              scheduleSessionSave(true);
            }
            break;
          }
          case 'removeBookmark': {
            const bUrl = String(msg.url || '');
            hub.bookmarks = hub.bookmarks.filter((b) => b.url !== bUrl);
            scheduleSessionSave(true);
            break;
          }
          case 'clearHistory': {
            hub.history = [];
            scheduleSessionSave(true);
            break;
          }
          case 'saveNotes': {
            hub.notes = String(msg.notes || '');
            scheduleSessionSave(true);
            break;
          }
          case 'mousemove': {
            pendingMove = { x: Number(msg.x || 0), y: Number(msg.y || 0) };
            void flushMouseMove(page);
            break;
          }
          case 'mousedown': {
            const x = Number(msg.x || 0);
            const y = Number(msg.y || 0);
            const button =
              msg.button === 'right' || msg.button === 2
                ? 'right'
                : msg.button === 'middle' || msg.button === 1
                  ? 'middle'
                  : 'left';
            await page.mouse.move(x, y).catch(() => {});
            await page.mouse.down({ button }).catch(() => {});
            break;
          }
          case 'mouseup': {
            const x = Number(msg.x || 0);
            const y = Number(msg.y || 0);
            const button =
              msg.button === 'right' || msg.button === 2
                ? 'right'
                : msg.button === 'middle' || msg.button === 1
                  ? 'middle'
                  : 'left';
            await page.mouse.move(x, y).catch(() => {});
            await page.mouse.up({ button }).catch(() => {});
            break;
          }
          case 'wheel': {
            const dx = Number(msg.dx ?? msg.deltaX ?? 0);
            const dy = Number(msg.dy ?? msg.deltaY ?? 0);
            await page.mouse.wheel(dx, dy).catch(() => {});
            break;
          }
          case 'keydown': {
            const key = String(msg.key || '');
            if (!key) break;
            if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'NumLock', 'ScrollLock'].includes(key)) {
              break;
            }
            if (key.length === 1) {
              await page.keyboard.insertText(key).catch(() => {});
            } else {
              await page.keyboard.press(key).catch(() => {});
            }
            break;
          }
          case 'keyup': {
            break;
          }
          case 'typeText':
          case 'insertText': {
            const txt = String(msg.text || '');
            if (txt) {
              await page.keyboard.insertText(txt).catch(() => {});
            }
            break;
          }
          case 'shortcut': {
            const k = String(msg.key || '').toLowerCase();
            if (k) {
              await page.keyboard.press(`Control+${k}`).catch(() => {});
            }
            break;
          }
        }
      } catch (err) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: err instanceof Error ? err.message : 'Browser action error',
            })
          );
        }
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
    });
  });
}
