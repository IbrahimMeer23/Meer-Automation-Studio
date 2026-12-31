import { execFile, spawn, type ChildProcess } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import type http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import type { Express, Request, Response } from 'express';
import { chromium, type BrowserContext, type CDPSession, type Page } from 'playwright';
import { WebSocket, WebSocketServer } from 'ws';

const execFileAsync = promisify(execFile);

const TOR_SOCKS_PORT = 9055;
const TOR_CONTROL_PORT = 9056;

interface TorTabRecord {
  id: string;
  page: Page;
  title: string;
  url: string;
  loading: boolean;
}

interface TorCircuitSummary {
  id: string;
  status: string;
  hops: string[];
}

function resolveChromiumExecutable(): string | undefined {
  try {
    const def = chromium.executablePath();
    if (def && fsSync.existsSync(def)) return def;
  } catch {
    // ignore
  }
  const candidates = [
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

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedHost(hostnameRaw: string): boolean {
  const h = hostnameRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === 'metadata.google.internal'
  ) {
    return true;
  }
  if (net.isIPv4(h)) return isBlockedIpv4(h);
  if (net.isIPv6(h)) {
    if (h === '::' || h === '::1') return true;
    if (h.startsWith('::ffff:')) {
      const v4 = h.slice('::ffff:'.length);
      return net.isIPv4(v4) ? isBlockedIpv4(v4) : true;
    }
    const first = parseInt(h.split(':')[0] || '0', 16);
    if (Number.isNaN(first)) return true;
    if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00) {
      return true;
    }
  }
  return false;
}

function normalizeTorUrlInput(raw: string): string {
  const s = raw.trim();
  if (!s) return 'https://check.torproject.org/';
  let candidate = s;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.(?:onion|[a-z]{2,})(?::\d+)?(?:\/.*|\?.*)?$/i.test(candidate) && !candidate.includes(' ')) {
      const isOnion = /\.onion(?:$|[:/?])/i.test(candidate);
      candidate = `${isOnion ? 'http' : 'https'}://${candidate}`;
    } else {
      return `https://html.duckduckgo.com/html/?q=${encodeURIComponent(s)}`;
    }
  }
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted in Tor Browser.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not allowed.');
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error(`Blocked local/private destination "${parsed.hostname}".`);
  }
  return parsed.toString();
}

export function registerTorBrowserRoutes(
  app: Express,
  server: http.Server,
  paths: { workRoot: string }
): void {
  const torRuntimeBin = path.resolve(paths.workRoot, 'tor_runtime', 'usr', 'bin', 'tor');
  const torDataDir = path.resolve(paths.workRoot, 'tor_data');
  const torProfileDir = path.resolve(paths.workRoot, 'tor_browser_profile');
  const torrcPath = path.join(torDataDir, 'torrc');
  const torCookiePath = path.join(torDataDir, 'control_auth_cookie');

  let torProc: ChildProcess | null = null;
  let torBootPromise: Promise<void> | null = null;
  let torState: 'stopped' | 'bootstrapping' | 'connected' | 'error' = 'stopped';
  let bootstrapPct = 0;
  let torStatusMsg = 'Tor idle — open Tor Browser to connect.';
  let exitIp = '';
  let isTorVerified = false;
  let circuits: TorCircuitSummary[] = [];
  const torLogs: string[] = [];

  let torCtx: BrowserContext | null = null;
  let browserLaunching: Promise<BrowserContext> | null = null;
  let activeCdp: CDPSession | null = null;
  let tabs: TorTabRecord[] = [];
  let activeTabId = '';
  let tabSeq = 1;
  let jpegQuality = 68;
  let lastFrameBuf: Buffer | null = null;
  let lastFrameW = 1280;
  let lastFrameH = 720;
  let isShuttingDown = false;

  const clients = new Set<WebSocket>();

  function pushTorLog(line: string) {
    const clean = line.trim();
    if (!clean) return;
    torLogs.push(clean);
    if (torLogs.length > 40) torLogs.shift();
  }

  function broadcastJson(payload: unknown) {
    const str = JSON.stringify(payload);
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(str);
        } catch {
          // ignore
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
        // ignore
      }
    }
  }

  function serializeTabs() {
    return tabs.map((t) => ({
      id: t.id,
      title: t.title || t.url || 'Tor Tab',
      url: t.url || 'about:blank',
      loading: t.loading,
      active: t.id === activeTabId,
    }));
  }

  function buildTorPayload() {
    const cur = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
    return {
      type: 'state',
      torState,
      bootstrapPct,
      torStatusMsg,
      exitIp,
      isTorVerified,
      circuits: circuits.slice(0, 4),
      logs: torLogs.slice(-12),
      url: cur?.url || 'https://check.torproject.org/',
      title: cur?.title || 'Tor Browser',
      frameW: lastFrameW,
      frameH: lastFrameH,
      activeTabId: cur?.id || '',
      tabs: serializeTabs(),
    };
  }

  function broadcastTorState() {
    broadcastJson(buildTorPayload());
  }

  async function sendControlCommand(commands: string[]): Promise<string> {
    const cookie = await fs.readFile(torCookiePath);
    const cookieHex = cookie.toString('hex');

    return new Promise((resolve, reject) => {
      const sock = net.connect(TOR_CONTROL_PORT, '127.0.0.1');
      let buf = '';
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error('Tor ControlPort timeout'));
      }, 5000);

      sock.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      sock.once('connect', () => {
        const payload = [`AUTHENTICATE ${cookieHex}`, ...commands, 'QUIT'].join('\r\n') + '\r\n';
        sock.write(payload);
      });

      sock.on('data', (chunk) => {
        buf += chunk.toString('utf8');
      });

      sock.once('close', () => {
        clearTimeout(timer);
        resolve(buf);
      });
    });
  }

  async function refreshCircuitStatus(): Promise<TorCircuitSummary[]> {
    try {
      const raw = await sendControlCommand(['GETINFO circuit-status']);
      const built: TorCircuitSummary[] = [];
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^(\d+)\s+BUILT\s+([^\s]+)/);
        if (m) {
          const hops = m[2]
            .split(',')
            .map((h) => h.replace(/^\$[^~]+~/, '').replace(/^\$/, '').slice(0, 18))
            .filter(Boolean);
          if (hops.length >= 2) {
            built.push({ id: m[1], status: 'BUILT', hops });
          }
        }
      }
      if (built.length > 0) {
        circuits = built;
      }
    } catch {
      // ignore if control cookie not ready yet
    }
    return circuits;
  }

  async function refreshTorExitIp(): Promise<{ isTor: boolean; ip: string }> {
    try {
      const { stdout } = await execFileAsync(
        'curl',
        ['-sS', '--socks5-hostname', `127.0.0.1:${TOR_SOCKS_PORT}`, '--max-time', '15', 'https://check.torproject.org/api/ip'],
        { timeout: 17000 }
      );
      const parsed = JSON.parse(stdout) as { IsTor?: boolean; IP?: string };
      isTorVerified = Boolean(parsed.IsTor);
      exitIp = String(parsed.IP || '');
      return { isTor: isTorVerified, ip: exitIp };
    } catch {
      return { isTor: isTorVerified, ip: exitIp };
    }
  }

  async function ensureTorDaemon(): Promise<void> {
    if (torProc && torState === 'connected') return;
    if (torBootPromise) return torBootPromise;

    torBootPromise = (async () => {
      if (!fsSync.existsSync(torRuntimeBin)) {
        torState = 'error';
        torStatusMsg = 'Tor binary missing in .work/tor_runtime.';
        broadcastTorState();
        throw new Error(torStatusMsg);
      }

      await fs.mkdir(torDataDir, { recursive: true, mode: 0o700 });
      await fs.chmod(torDataDir, 0o700).catch(() => {});

      const torrcBody = [
        `SocksPort 127.0.0.1:${TOR_SOCKS_PORT}`,
        `ControlPort 127.0.0.1:${TOR_CONTROL_PORT}`,
        `CookieAuthentication 1`,
        `DataDirectory ${torDataDir}`,
        `Log notice stdout`,
        `AvoidDiskWrites 1`,
      ].join('\n');
      await fs.writeFile(torrcPath, `${torrcBody}\n`, 'utf8');

      torState = 'bootstrapping';
      bootstrapPct = 5;
      torStatusMsg = 'Connecting to Tor directory authorities...';
      torLogs.length = 0;
      broadcastTorState();

      await fs.chmod(torRuntimeBin, 0o755).catch(() => {});
      const torLibPath = [
        path.resolve(paths.workRoot, 'tor_runtime', 'usr', 'lib', 'x86_64-linux-gnu'),
        path.resolve(paths.workRoot, 'tor_runtime', 'lib', 'x86_64-linux-gnu'),
        process.env.LD_LIBRARY_PATH || '',
      ]
        .filter(Boolean)
        .join(':');

      await new Promise<void>((resolve, reject) => {
        const proc = spawn(torRuntimeBin, ['-f', torrcPath], {
          stdio: ['ignore', 'pipe', 'pipe'],
          env: {
            ...process.env,
            LD_LIBRARY_PATH: torLibPath,
          },
        });
        torProc = proc;
        let settled = false;

        const bootTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            torState = 'error';
            torStatusMsg = 'Tor bootstrap timed out after 45s.';
            broadcastTorState();
            reject(new Error(torStatusMsg));
          }
        }, 45000);

        const handleData = (chunk: Buffer) => {
          const text = chunk.toString('utf8');
          for (const line of text.split(/\r?\n/)) {
            if (!line.trim()) continue;
            pushTorLog(line);
            const bm = line.match(/Bootstrapped\s+(\d+)%\s*\(([^)]+)\):\s*(.+)$/);
            if (bm) {
              bootstrapPct = Number(bm[1]);
              torStatusMsg = `${bootstrapPct}% — ${bm[3].trim()}`;
              if (bootstrapPct >= 100 && !settled) {
                settled = true;
                clearTimeout(bootTimer);
                torState = 'connected';
                torStatusMsg = 'Connected to encrypted Tor network';
                broadcastTorState();
                resolve();
                return;
              }
              broadcastTorState();
            }
          }
        };

        proc.stdout?.on('data', handleData);
        proc.stderr?.on('data', handleData);
        proc.once('error', (err) => {
          torProc = null;
          if (!settled) {
            settled = true;
            clearTimeout(bootTimer);
            torState = 'error';
            torStatusMsg = `Tor spawn error: ${err.message}`;
            broadcastTorState();
            reject(new Error(torStatusMsg));
          }
        });
        proc.once('exit', (code) => {
          torProc = null;
          if (!settled) {
            settled = true;
            clearTimeout(bootTimer);
            torState = 'error';
            torStatusMsg = `Tor process exited unexpectedly (code ${code ?? -1})`;
            broadcastTorState();
            reject(new Error(torStatusMsg));
          } else if (!isShuttingDown) {
            torState = 'stopped';
            bootstrapPct = 0;
            broadcastTorState();
          }
        });
      });

      await Promise.all([refreshTorExitIp(), refreshCircuitStatus()]);
      broadcastTorState();
    })().finally(() => {
      torBootPromise = null;
    });

    return torBootPromise;
  }

  async function pushOneScreenshot(page: Page) {
    try {
      if (page.isClosed()) return;
      const buf = await page.screenshot({ type: 'jpeg', quality: jpegQuality });
      lastFrameBuf = buf;
      lastFrameW = 1280;
      lastFrameH = 720;
      broadcastBinaryFrame(buf);
    } catch {
      // ignore
    }
  }

  async function attachScreencast(tab: TorTabRecord) {
    if (activeCdp) {
      try {
        await activeCdp.send('Page.stopScreencast');
        await activeCdp.detach();
      } catch {
        // ignore
      }
      activeCdp = null;
    }
    if (!torCtx || tab.page.isClosed()) return;
    try {
      await tab.page.setViewportSize({ width: 1280, height: 720 }).catch(() => {});
      const cdp = await torCtx.newCDPSession(tab.page);
      activeCdp = cdp;
      cdp.on('Page.screencastFrame', (ev) => {
        cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
        if (tab.id !== activeTabId) return;
        const buf = Buffer.from(ev.data, 'base64');
        lastFrameBuf = buf;
        broadcastBinaryFrame(buf);
      });
      await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: jpegQuality,
        maxWidth: 1280,
        maxHeight: 720,
        everyNthFrame: 1,
      });
      broadcastTorState();
      await pushOneScreenshot(tab.page);
    } catch {
      // ignore transient cdp error
    }
  }

  function wirePageEvents(tab: TorTabRecord) {
    const p = tab.page;
    p.on('framenavigated', (frame) => {
      if (frame === p.mainFrame()) {
        tab.url = frame.url();
        broadcastTorState();
      }
    });
    p.on('domcontentloaded', async () => {
      tab.loading = false;
      tab.title = (await p.title().catch(() => '')) || tab.url;
      broadcastTorState();
    });
    p.on('load', async () => {
      tab.loading = false;
      tab.title = (await p.title().catch(() => '')) || tab.url;
      broadcastTorState();
    });
    p.on('close', () => {
      if (isShuttingDown) return;
      tabs = tabs.filter((t) => t.id !== tab.id);
      if (tab.id === activeTabId && tabs.length > 0) {
        activeTabId = tabs[tabs.length - 1].id;
        void attachScreencast(tabs[tabs.length - 1]);
      }
      broadcastTorState();
    });
  }

  async function ensureTorBrowser(): Promise<BrowserContext> {
    await ensureTorDaemon();
    if (torCtx) return torCtx;
    if (browserLaunching) return browserLaunching;

    browserLaunching = (async () => {
      await fs.rm(torProfileDir, { recursive: true, force: true }).catch(() => {});
      await fs.mkdir(torProfileDir, { recursive: true });

      const executablePath = resolveChromiumExecutable();
      const ctx = await chromium.launchPersistentContext(torProfileDir, {
        executablePath,
        headless: true,
        viewport: { width: 1280, height: 720 },
        proxy: {
          server: `socks5://127.0.0.1:${TOR_SOCKS_PORT}`,
        },
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; rv:128.0) Gecko/20100101 Firefox/128.0',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
          '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
          '--disable-background-networking',
        ],
      });

      // Block local/private IP navigation inside Playwright requests as extra SSRF layer
      await ctx.route('**/*', async (route) => {
        try {
          const u = new URL(route.request().url());
          if (u.protocol === 'http:' || u.protocol === 'https:') {
            if (isBlockedHost(u.hostname)) {
              await route.abort('blockedbyclient');
              return;
            }
          } else if (u.protocol !== 'about:' && u.protocol !== 'data:' && u.protocol !== 'blob:') {
            await route.abort('blockedbyclient');
            return;
          }
          await route.continue();
        } catch {
          await route.continue();
        }
      });

      ctx.on('page', async (newPage) => {
        if (tabs.some((t) => t.page === newPage)) return;
        const id = `tor_${tabSeq++}`;
        const rec: TorTabRecord = {
          id,
          page: newPage,
          title: 'New Tor Tab',
          url: newPage.url() || 'about:blank',
          loading: true,
        };
        tabs.push(rec);
        wirePageEvents(rec);
        activeTabId = id;
        await attachScreencast(rec);
        broadcastTorState();
      });

      const firstPage = ctx.pages()[0] ?? (await ctx.newPage());
      const startUrl = 'https://check.torproject.org/';
      const firstRec: TorTabRecord = {
        id: `tor_${tabSeq++}`,
        page: firstPage,
        title: 'Tor Check',
        url: startUrl,
        loading: true,
      };
      tabs = [firstRec];
      activeTabId = firstRec.id;
      wirePageEvents(firstRec);
      torCtx = ctx;

      await attachScreencast(firstRec);
      await firstPage.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      firstRec.loading = false;
      firstRec.url = firstPage.url();
      firstRec.title = (await firstPage.title().catch(() => '')) || 'Tor Check';
      await refreshCircuitStatus();
      broadcastTorState();
      await pushOneScreenshot(firstPage);
      return ctx;
    })().finally(() => {
      browserLaunching = null;
    });

    return browserLaunching;
  }

  async function requestNewTorIdentity() {
    await ensureTorDaemon();
    await sendControlCommand(['SIGNAL NEWNYM']);
    if (torCtx) {
      await torCtx.clearCookies().catch(() => {});
    }
    await new Promise((r) => setTimeout(r, 1200));
    await Promise.all([refreshTorExitIp(), refreshCircuitStatus()]);
    const cur = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
    if (cur) {
      cur.loading = true;
      broadcastTorState();
      await cur.page.reload({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
      cur.loading = false;
      await pushOneScreenshot(cur.page);
    }
    broadcastTorState();
  }

  const cleanup = () => {
    isShuttingDown = true;
    if (torProc) {
      torProc.kill('SIGTERM');
      torProc = null;
    }
  };
  process.once('SIGTERM', cleanup);
  process.once('SIGINT', cleanup);

  // REST Endpoints
  app.get('/api/tor/status', async (_req: Request, res: Response) => {
    if (torState === 'connected') {
      await refreshCircuitStatus();
    }
    res.json({ ok: true, ...buildTorPayload() });
  });

  app.post('/api/tor/start', async (_req: Request, res: Response) => {
    try {
      await ensureTorDaemon();
      res.json({ ok: true, ...buildTorPayload() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to start Tor',
      });
    }
  });

  app.post('/api/tor/new-identity', async (_req: Request, res: Response) => {
    try {
      await requestNewTorIdentity();
      res.json({ ok: true, ...buildTorPayload() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'New Identity failed',
      });
    }
  });

  // Dedicated Tor Browser WebSocket stream (/ws/tor)
  const torWss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    if (req.url && req.url.startsWith('/ws/tor')) {
      torWss.handleUpgrade(req, socket, head, (ws) => {
        torWss.emit('connection', ws, req);
      });
    }
  });

  torWss.on('connection', (ws) => {
    clients.add(ws);
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(buildTorPayload()));
    }

    void ensureTorBrowser()
      .then(async () => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(buildTorPayload()));
          if (lastFrameBuf) {
            ws.send(lastFrameBuf, { binary: true });
          } else {
            const cur = tabs.find((t) => t.id === activeTabId);
            if (cur) await pushOneScreenshot(cur.page);
          }
        }
      })
      .catch((err) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: err instanceof Error ? err.message : 'Tor Browser init failed',
            })
          );
        }
      });

    let pendingMove: { x: number; y: number } | null = null;
    let moveInFlight = false;

    async function flushMove(page: Page) {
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
        const ctx = await ensureTorBrowser();
        const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
        if (!tab) return;
        const page = tab.page;

        switch (msg.type) {
          case 'navigate': {
            const dest = normalizeTorUrlInput(String(msg.url || ''));
            tab.loading = true;
            tab.url = dest;
            broadcastTorState();
            await page.goto(dest, { waitUntil: 'domcontentloaded', timeout: 35000 }).catch(() => {});
            tab.loading = false;
            tab.url = page.url();
            tab.title = (await page.title().catch(() => '')) || tab.url;
            await refreshCircuitStatus();
            broadcastTorState();
            await pushOneScreenshot(page);
            break;
          }
          case 'back': {
            await page.goBack({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
            broadcastTorState();
            await pushOneScreenshot(page);
            break;
          }
          case 'forward': {
            await page.goForward({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
            broadcastTorState();
            await pushOneScreenshot(page);
            break;
          }
          case 'reload': {
            tab.loading = true;
            broadcastTorState();
            await page.reload({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
            tab.loading = false;
            broadcastTorState();
            await pushOneScreenshot(page);
            break;
          }
          case 'newTab': {
            const dest = msg.url ? normalizeTorUrlInput(String(msg.url)) : 'https://html.duckduckgo.com/html/';
            const np = await ctx.newPage();
            const rec: TorTabRecord = {
              id: `tor_${tabSeq++}`,
              page: np,
              title: 'New Tor Tab',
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
            await np.goto(dest, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
            added.loading = false;
            added.url = np.url();
            added.title = (await np.title().catch(() => '')) || added.url;
            broadcastTorState();
            await pushOneScreenshot(np);
            break;
          }
          case 'switchTab': {
            const target = tabs.find((t) => t.id === String(msg.id || ''));
            if (target) {
              activeTabId = target.id;
              await attachScreencast(target);
              broadcastTorState();
            }
            break;
          }
          case 'closeTab': {
            if (tabs.length <= 1) break;
            const target = tabs.find((t) => t.id === String(msg.id || ''));
            if (target) await target.page.close().catch(() => {});
            break;
          }
          case 'newIdentity': {
            await requestNewTorIdentity();
            break;
          }
          case 'checkExitIp': {
            await Promise.all([refreshTorExitIp(), refreshCircuitStatus()]);
            broadcastTorState();
            break;
          }
          case 'quality': {
            const q = Number(msg.quality);
            if (Number.isFinite(q) && q >= 25 && q <= 90) {
              jpegQuality = Math.round(q);
              await attachScreencast(tab);
            }
            break;
          }
          case 'mousemove': {
            pendingMove = { x: Number(msg.x || 0), y: Number(msg.y || 0) };
            void flushMove(page);
            break;
          }
          case 'mousedown': {
            const x = Number(msg.x || 0);
            const y = Number(msg.y || 0);
            const button = msg.button === 2 ? 'right' : msg.button === 1 ? 'middle' : 'left';
            await page.mouse.move(x, y).catch(() => {});
            await page.mouse.down({ button }).catch(() => {});
            break;
          }
          case 'mouseup': {
            const x = Number(msg.x || 0);
            const y = Number(msg.y || 0);
            const button = msg.button === 2 ? 'right' : msg.button === 1 ? 'middle' : 'left';
            await page.mouse.move(x, y).catch(() => {});
            await page.mouse.up({ button }).catch(() => {});
            break;
          }
          case 'wheel': {
            await page.mouse.wheel(Number(msg.dx || 0), Number(msg.dy || 0)).catch(() => {});
            break;
          }
          case 'keydown': {
            const k = String(msg.key || '');
            if (!k || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(k)) break;
            if (k.length === 1) await page.keyboard.insertText(k).catch(() => {});
            else await page.keyboard.press(k).catch(() => {});
            break;
          }
          case 'typeText': {
            const txt = String(msg.text || '');
            if (txt) await page.keyboard.insertText(txt).catch(() => {});
            break;
          }
        }
      } catch (err) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'error',
              message: err instanceof Error ? err.message : 'Tor Browser action failed',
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
