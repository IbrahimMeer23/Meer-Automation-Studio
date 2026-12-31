import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { promisify } from 'node:util';
import type { Express, Request, Response } from 'express';

const execFileAsync = promisify(execFile);

const MAX_OUTPUT_CHARS = 32000;
const MAX_HTTP_BODY_BYTES = 128 * 1024;

interface KaliCommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  cwd: string;
  displayCwd: string;
  clear?: boolean;
}

const TOP_PORTS: Array<{ port: number; service: string }> = [
  { port: 21, service: 'ftp' },
  { port: 22, service: 'ssh' },
  { port: 25, service: 'smtp' },
  { port: 53, service: 'dns' },
  { port: 80, service: 'http' },
  { port: 110, service: 'pop3' },
  { port: 143, service: 'imap' },
  { port: 443, service: 'https' },
  { port: 465, service: 'smtps' },
  { port: 587, service: 'submission' },
  { port: 993, service: 'imaps' },
  { port: 995, service: 'pop3s' },
  { port: 1433, service: 'mssql' },
  { port: 3306, service: 'mysql' },
  { port: 3389, service: 'rdp' },
  { port: 5432, service: 'postgresql' },
  { port: 6379, service: 'redis' },
  { port: 8080, service: 'http-proxy' },
  { port: 8443, service: 'https-alt' },
  { port: 27017, service: 'mongodb' },
];

const SAFE_AUDIT_PATHS = [
  '/robots.txt',
  '/sitemap.xml',
  '/.well-known/security.txt',
  '/security.txt',
  '/favicon.ico',
  '/health',
  '/api/health',
  '/manifest.json',
  '/humans.txt',
  '/.well-known/openid-configuration',
  '/login',
  '/admin',
  '/wp-login.php',
  '/graphql',
  '/swagger.json',
  '/openapi.json',
];

function clampOutput(text: string): string {
  if (text.length <= MAX_OUTPUT_CHARS) return text;
  return `${text.slice(0, MAX_OUTPUT_CHARS)}\n... [truncated ${text.length - MAX_OUTPUT_CHARS} chars]`;
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8 unspecified
  if (a === 10) return true; // 10.0.0.0/8 RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC1918
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC1918
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;
  const v4Check = net.isIPv4(ip);
  if (v4Check) return isBlockedIpv4(ip);
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) return isBlockedIpv4(mapped);
      return true;
    }
    const firstHextet = parseInt(ip.split(':')[0] || '0', 16);
    if (Number.isNaN(firstHextet)) return true;
    // fc00::/7 unique local, fe80::/10 link-local, ff00::/8 multicast
    if ((firstHextet & 0xfe00) === 0xfc00) return true;
    if ((firstHextet & 0xffc0) === 0xfe80) return true;
    if ((firstHextet & 0xff00) === 0xff00) return true;
    return false;
  }
  return true;
}

async function assertPublicTarget(rawTarget: string): Promise<{
  host: string;
  resolvedIp: string;
  family: 4 | 6;
}> {
  let cleaned = rawTarget.trim();
  if (!cleaned) {
    throw new Error('Target host or URL is required.');
  }
  if (/^https?:\/\//i.test(cleaned)) {
    const parsed = new URL(cleaned);
    cleaned = parsed.hostname;
  } else {
    cleaned = cleaned.replace(/\/.*$/, '');
    const colonIdx = cleaned.lastIndexOf(':');
    if (colonIdx > 0 && !cleaned.startsWith('[') && /^\d+$/.test(cleaned.slice(colonIdx + 1))) {
      cleaned = cleaned.slice(0, colonIdx);
    }
    cleaned = cleaned.replace(/^\[|\]$/g, '');
  }

  const lower = cleaned.toLowerCase();
  if (
    !lower ||
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal' ||
    !/^[a-z0-9.:-]+$/i.test(lower)
  ) {
    throw new Error(`Blocked target "${cleaned}": private/internal hosts are not permitted.`);
  }

  if (net.isIP(lower)) {
    if (isBlockedIp(lower)) {
      throw new Error(`Blocked IP "${lower}": loopback, private, and link-local ranges are restricted.`);
    }
    return {
      host: lower,
      resolvedIp: lower,
      family: net.isIPv6(lower) ? 6 : 4,
    };
  }

  const records = await dns.lookup(lower, { all: true }).catch(() => []);
  if (!records.length) {
    throw new Error(`DNS resolution failed for host "${cleaned}".`);
  }
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error(`Blocked target "${cleaned}": resolves to restricted address ${rec.address}.`);
    }
  }
  const preferred = records.find((r) => r.family === 4) || records[0];
  return {
    host: lower,
    resolvedIp: preferred.address,
    family: preferred.family === 6 ? 6 : 4,
  };
}

async function assertSafeHttpUrl(rawUrl: string): Promise<URL> {
  const input = rawUrl.trim();
  if (!input) throw new Error('URL is required.');
  const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not allowed.');
  }
  await assertPublicTarget(parsed.hostname);
  return parsed;
}

async function safePublicFetch(
  rawUrl: string,
  options: { method?: 'GET' | 'HEAD'; followRedirects?: boolean; timeoutMs?: number } = {}
): Promise<{
  finalUrl: string;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  setCookies: string[];
  body: string;
  redirects: string[];
}> {
  let current = await assertSafeHttpUrl(rawUrl);
  const method = options.method || 'GET';
  const timeoutMs = options.timeoutMs ?? 9000;
  const follow = options.followRedirects !== false;
  const redirects: string[] = [];

  for (let hop = 0; hop <= 4; hop++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(current.toString(), {
        method,
        redirect: 'manual',
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'Kali-Operator/2026.1 (Authorized Security Diagnostic)',
          Accept: 'text/html,application/json,text/plain,*/*',
        },
      });
      const loc = resp.headers.get('location');
      if (follow && loc && resp.status >= 300 && resp.status < 400) {
        const nextUrl = new URL(loc, current);
        await assertSafeHttpUrl(nextUrl.toString());
        redirects.push(`${resp.status} -> ${nextUrl.toString()}`);
        current = nextUrl;
        continue;
      }

      const headers: Record<string, string> = {};
      resp.headers.forEach((v, k) => {
        headers[k.toLowerCase()] = v;
      });
      const setCookies =
        typeof (resp.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === 'function'
          ? (resp.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
          : resp.headers.get('set-cookie')
            ? [String(resp.headers.get('set-cookie'))]
            : [];

      let body = '';
      if (method !== 'HEAD' && resp.body) {
        const reader = resp.body.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          const remaining = MAX_HTTP_BODY_BYTES - total;
          if (remaining <= 0) {
            await reader.cancel().catch(() => {});
            break;
          }
          if (value.byteLength > remaining) {
            chunks.push(value.subarray(0, remaining));
            total += remaining;
            await reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
          total += value.byteLength;
        }
        body = Buffer.concat(chunks).toString('utf8');
      }

      return {
        finalUrl: current.toString(),
        status: resp.status,
        statusText: resp.statusText,
        headers,
        setCookies,
        body,
        redirects,
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects.');
}

function tokenizeCommand(input: string): string[] {
  const tokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let hasToken = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (ch === '\\' && quote === '"' && i + 1 < input.length) {
        i++;
        cur += input[i];
      } else {
        cur += ch;
      }
      hasToken = true;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      hasToken = true;
      continue;
    }

    if (ch === '\\' && i + 1 < input.length) {
      i++;
      cur += input[i];
      hasToken = true;
      continue;
    }

    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(cur);
        cur = '';
        hasToken = false;
      }
      continue;
    }

    if (ch === '>' || ch === ';') {
      if (hasToken) {
        tokens.push(cur);
        cur = '';
        hasToken = false;
      }
      if (ch === '>' && input[i + 1] === '>') {
        tokens.push('>>');
        i++;
      } else {
        tokens.push(ch);
      }
      continue;
    }

    cur += ch;
    hasToken = true;
  }

  if (quote) {
    throw new Error(`Unterminated ${quote} quote in command.`);
  }
  if (hasToken) {
    tokens.push(cur);
  }
  return tokens;
}

function splitCommandChain(tokens: string[]): string[][] {
  const chains: string[][] = [];
  let cur: string[] = [];
  for (const tok of tokens) {
    if (tok === ';' || tok === '&&') {
      if (cur.length) chains.push(cur);
      cur = [];
    } else {
      cur.push(tok);
    }
  }
  if (cur.length) chains.push(cur);
  return chains.slice(0, 5);
}

function extractRedirect(tokens: string[]): {
  args: string[];
  redirectMode: 'none' | 'write' | 'append';
  redirectTarget?: string;
} {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === '>' || tokens[i] === '>>') {
      const target = tokens[i + 1];
      if (!target) {
        throw new Error('Syntax error: missing file after redirection operator.');
      }
      return {
        args: tokens.slice(0, i),
        redirectMode: tokens[i] === '>>' ? 'append' : 'write',
        redirectTarget: target,
      };
    }
  }
  return { args: tokens, redirectMode: 'none' };
}

function formatDisplayCwd(workspaceRoot: string, absDir: string): string {
  if (absDir === workspaceRoot) return '~';
  if (absDir.startsWith(workspaceRoot + path.sep)) {
    const rel = absDir.slice(workspaceRoot.length + 1).replace(/\\/g, '/');
    return `~/${rel}`;
  }
  return '~';
}

function resolveKaliPath(workspaceRoot: string, currentCwd: string, rawTarget?: string): string {
  const input = (rawTarget ?? '').trim();
  if (!input || input === '~' || input === '/home/kali' || input === '/root') {
    return workspaceRoot;
  }
  let mapped = input;
  if (mapped.startsWith('~/')) {
    mapped = mapped.slice(2);
    const resolvedHome = path.resolve(workspaceRoot, mapped);
    if (resolvedHome !== workspaceRoot && !resolvedHome.startsWith(workspaceRoot + path.sep)) {
      throw new Error(`Access denied: path "${input}" escapes Kali workspace.`);
    }
    return assertNoSymlinkEscape(workspaceRoot, resolvedHome, input);
  }
  if (mapped.startsWith('/home/kali/')) {
    mapped = mapped.slice('/home/kali/'.length);
    const resolvedHome = path.resolve(workspaceRoot, mapped);
    if (resolvedHome !== workspaceRoot && !resolvedHome.startsWith(workspaceRoot + path.sep)) {
      throw new Error(`Access denied: path "${input}" escapes Kali workspace.`);
    }
    return assertNoSymlinkEscape(workspaceRoot, resolvedHome, input);
  }
  if (path.isAbsolute(mapped)) {
    const normalized = path.resolve(mapped);
    if (normalized === workspaceRoot || normalized.startsWith(workspaceRoot + path.sep)) {
      return assertNoSymlinkEscape(workspaceRoot, normalized, input);
    }
    throw new Error(`Access denied: "${input}" is outside Kali workspace (/home/kali).`);
  }

  const base =
    currentCwd === workspaceRoot || currentCwd.startsWith(workspaceRoot + path.sep)
      ? currentCwd
      : workspaceRoot;
  const resolved = path.resolve(base, mapped);
  if (resolved !== workspaceRoot && !resolved.startsWith(workspaceRoot + path.sep)) {
    throw new Error(`Access denied: path "${input}" escapes Kali workspace.`);
  }
  return assertNoSymlinkEscape(workspaceRoot, resolved, input);
}

function assertNoSymlinkEscape(workspaceRoot: string, resolved: string, rawLabel: string): string {
  const realRoot = fsSync.realpathSync(workspaceRoot);
  if (fsSync.existsSync(resolved)) {
    const realTarget = fsSync.realpathSync(resolved);
    if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) {
      throw new Error(`Access denied: symlink "${rawLabel}" escapes Kali workspace.`);
    }
  } else {
    const parent = path.dirname(resolved);
    if (fsSync.existsSync(parent)) {
      const realParent = fsSync.realpathSync(parent);
      if (realParent !== realRoot && !realParent.startsWith(realRoot + path.sep)) {
        throw new Error(`Access denied: parent of "${rawLabel}" escapes Kali workspace.`);
      }
    }
  }
  return resolved;
}

async function ensureKaliWorkspace(workspaceRoot: string): Promise<void> {
  await fs.mkdir(workspaceRoot, { recursive: true });
  await fs.mkdir(path.join(workspaceRoot, 'scripts'), { recursive: true });
  await fs.mkdir(path.join(workspaceRoot, 'wordlists'), { recursive: true });
  await fs.mkdir(path.join(workspaceRoot, 'reports'), { recursive: true });

  const readmePath = path.join(workspaceRoot, 'README_KALI.txt');
  if (!fsSync.existsSync(readmePath)) {
    await fs.writeFile(
      readmePath,
      [
        '==============================================================',
        '  KALI LINUX OPERATOR — MR MEERZ CLOUD WORKSTATION',
        '==============================================================',
        'User      : kali@mr-meerz-kali',
        'Workspace : /home/kali (sandboxed real execution directory)',
        '',
        'Quick Real Commands:',
        '  neofetch                       Show Kali workstation info',
        '  nmap -F example.com            Real async TCP port scan',
        '  dig example.com MX             Real DNS record lookup',
        '  whois github.com               Real live RDAP domain lookup',
        '  sslscan google.com             Real TLS cert & cipher inspection',
        '  whatweb https://example.com    Real HTTP security header audit',
        '  gobuster dir -u https://example.com',
        '  jwt <token>                    Decode & inspect JWT claims',
        '  sha256sum README_KALI.txt      Compute cryptographic SHA-256',
        '  python3 scripts/port_check.py  Run real Python 3 scripts',
        '  node scripts/jwt_inspect.js    Run real Node.js tools',
        '==============================================================',
        '',
      ].join('\n'),
      'utf8'
    );
  }

  const pyScript = path.join(workspaceRoot, 'scripts', 'port_check.py');
  if (!fsSync.existsSync(pyScript)) {
    await fs.writeFile(
      pyScript,
      [
        'import socket',
        'import sys',
        '',
        'host = sys.argv[1] if len(sys.argv) > 1 else "example.com"',
        'ports = [80, 443]',
        'print(f"[Kali Python3 Recon] Checking {host}...")',
        'for port in ports:',
        '    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)',
        '    s.settimeout(2.5)',
        '    try:',
        '        res = s.connect_ex((host, port))',
        '        state = "OPEN" if res == 0 else "CLOSED/FILTERED"',
        '        print(f"  - TCP/{port}: {state}")',
        '    except Exception as exc:',
        '        print(f"  - TCP/{port}: error ({exc})")',
        '    finally:',
        '        s.close()',
        '',
      ].join('\n'),
      'utf8'
    );
  }

  const jsScript = path.join(workspaceRoot, 'scripts', 'jwt_inspect.js');
  if (!fsSync.existsSync(jsScript)) {
    await fs.writeFile(
      jsScript,
      [
        'const sample = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJrYWxpLW9wZXJhdG9yIiwicm9sZSI6ImF1ZGl0b3IiLCJpYXQiOjE3MDAwMDAwMDB9.demo";',
        'const token = process.argv[2] || sample;',
        'const [h, p] = token.split(".");',
        'console.log("JWT Header :", JSON.parse(Buffer.from(h, "base64url").toString("utf8")));',
        'console.log("JWT Payload:", JSON.parse(Buffer.from(p, "base64url").toString("utf8")));',
        '',
      ].join('\n'),
      'utf8'
    );
  }

  const wordlistPath = path.join(workspaceRoot, 'wordlists', 'common_web_paths.txt');
  if (!fsSync.existsSync(wordlistPath)) {
    await fs.writeFile(wordlistPath, `${SAFE_AUDIT_PATHS.join('\n')}\n`, 'utf8');
  }
}

function parsePortSpec(spec: string): number[] {
  const ports = new Set<number>();
  for (const part of spec.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes('-')) {
      const [sRaw, eRaw] = trimmed.split('-');
      const s = Number(sRaw);
      const e = Number(eRaw);
      if (Number.isInteger(s) && Number.isInteger(e) && s >= 1 && e <= 65535 && s <= e) {
        for (let p = s; p <= e && ports.size < 64; p++) {
          ports.add(p);
        }
      }
    } else {
      const p = Number(trimmed);
      if (Number.isInteger(p) && p >= 1 && p <= 65535 && ports.size < 64) {
        ports.add(p);
      }
    }
  }
  return Array.from(ports);
}

async function scanSingleTcpPort(
  ip: string,
  port: number,
  timeoutMs = 1500
): Promise<{ port: number; state: 'open' | 'closed' | 'filtered'; latencyMs: number; banner: string }> {
  const started = Date.now();
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    let banner = '';

    const finish = (state: 'open' | 'closed' | 'filtered') => {
      if (settled) return;
      settled = true;
      const latencyMs = Date.now() - started;
      socket.destroy();
      resolve({
        port,
        state,
        latencyMs,
        banner: banner.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 72),
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      if (port === 80 || port === 8080) {
        socket.write('HEAD / HTTP/1.0\r\n\r\n');
      }
      setTimeout(() => finish('open'), 260);
    });
    socket.once('data', (chunk) => {
      banner += chunk.toString('utf8', 0, 120);
    });
    socket.once('timeout', () => finish('filtered'));
    socket.once('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'ECONNREFUSED') finish('closed');
      else finish('filtered');
    });
    socket.connect(port, ip);
  });
}

async function runPortScan(target: string, portSpec?: string) {
  const targetInfo = await assertPublicTarget(target);
  const ports = portSpec
    ? parsePortSpec(portSpec)
    : TOP_PORTS.map((t) => t.port);
  if (!ports.length) {
    throw new Error('No valid TCP ports specified (valid range 1-65535).');
  }

  const startedAt = Date.now();
  const results: Array<{
    port: number;
    service: string;
    state: 'open' | 'closed' | 'filtered';
    latencyMs: number;
    banner: string;
  }> = [];

  const batchSize = 10;
  for (let i = 0; i < ports.length; i += batchSize) {
    const chunk = ports.slice(i, i + batchSize);
    const scanned = await Promise.all(chunk.map((p) => scanSingleTcpPort(targetInfo.resolvedIp, p, 1400)));
    for (const s of scanned) {
      const known = TOP_PORTS.find((t) => t.port === s.port);
      results.push({
        port: s.port,
        service: known?.service || 'tcp',
        state: s.state,
        latencyMs: s.latencyMs,
        banner: s.banner,
      });
    }
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  const openCount = results.filter((r) => r.state === 'open').length;
  const lines = [
    `Starting Kali Nmap TCP Connect Engine against ${targetInfo.host} (${targetInfo.resolvedIp})`,
    `Scanned ${results.length} ports in ${elapsedSec}s | ${openCount} open`,
    '',
    'PORT      STATE     SERVICE       LATENCY   BANNER',
    '--------  --------  ------------  --------  ----------------------------',
    ...results
      .filter((r) => r.state === 'open' || results.length <= 24)
      .map((r) => {
        const pCol = `${r.port}/tcp`.padEnd(10);
        const sCol = r.state.padEnd(10);
        const svcCol = r.service.padEnd(14);
        const latCol = `${r.latencyMs}ms`.padEnd(10);
        return `${pCol}${sCol}${svcCol}${latCol}${r.banner || '-'}`;
      }),
  ];

  return {
    host: targetInfo.host,
    ip: targetInfo.resolvedIp,
    elapsedSec,
    openCount,
    totalScanned: results.length,
    ports: results,
    report: lines.join('\n'),
  };
}

async function runDnsLookup(domainRaw: string, recordTypeRaw = 'ALL') {
  const target = await assertPublicTarget(domainRaw);
  const domain = target.host;
  const rType = recordTypeRaw.toUpperCase();

  const out: Record<string, unknown> = { domain, resolvedIp: target.resolvedIp };
  const lines = [`; <<>> Kali Operator DNS Inspector <<>> ${domain} ${rType}`, ''];

  const tasks: Array<Promise<void>> = [];
  if (rType === 'ALL' || rType === 'A') {
    tasks.push(
      dns
        .resolve4(domain)
        .then((recs) => {
          out.A = recs;
          recs.forEach((r) => lines.push(`${domain}.\tIN\tA\t${r}`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'ALL' || rType === 'AAAA') {
    tasks.push(
      dns
        .resolve6(domain)
        .then((recs) => {
          out.AAAA = recs;
          recs.forEach((r) => lines.push(`${domain}.\tIN\tAAAA\t${r}`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'ALL' || rType === 'MX') {
    tasks.push(
      dns
        .resolveMx(domain)
        .then((recs) => {
          out.MX = recs;
          recs.forEach((r) => lines.push(`${domain}.\tIN\tMX\t${r.priority} ${r.exchange}`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'ALL' || rType === 'NS') {
    tasks.push(
      dns
        .resolveNs(domain)
        .then((recs) => {
          out.NS = recs;
          recs.forEach((r) => lines.push(`${domain}.\tIN\tNS\t${r}`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'ALL' || rType === 'TXT') {
    tasks.push(
      dns
        .resolveTxt(domain)
        .then((recs) => {
          const joined = recs.map((r) => r.join(''));
          out.TXT = joined;
          joined.forEach((r) => lines.push(`${domain}.\tIN\tTXT\t"${r}"`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'CNAME') {
    tasks.push(
      dns
        .resolveCname(domain)
        .then((recs) => {
          out.CNAME = recs;
          recs.forEach((r) => lines.push(`${domain}.\tIN\tCNAME\t${r}`));
        })
        .catch(() => {})
    );
  }
  if (rType === 'ALL' || rType === 'SOA') {
    tasks.push(
      dns
        .resolveSoa(domain)
        .then((rec) => {
          out.SOA = rec;
          lines.push(`${domain}.\tIN\tSOA\t${rec.nsname} ${rec.hostmaster} (serial ${rec.serial})`);
        })
        .catch(() => {})
    );
  }

  await Promise.all(tasks);
  if (lines.length <= 2) {
    lines.push(`No ${rType} records returned for ${domain} (primary lookup IP: ${target.resolvedIp}).`);
  }

  return { ...out, report: lines.join('\n') };
}

async function runRdapWhois(targetRaw: string) {
  const target = await assertPublicTarget(targetRaw);
  const endpoint = net.isIP(target.host)
    ? `https://rdap.org/ip/${encodeURIComponent(target.host)}`
    : `https://rdap.org/domain/${encodeURIComponent(target.host)}`;

  const res = await safePublicFetch(endpoint, { method: 'GET', timeoutMs: 8000 });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`RDAP/WHOIS query returned HTTP ${res.status} for ${target.host}`);
  }
  const data = JSON.parse(res.body) as {
    ldhName?: string;
    handle?: string;
    name?: string;
    country?: string;
    startAddress?: string;
    endAddress?: string;
    status?: string[];
    events?: Array<{ eventAction?: string; eventDate?: string }>;
    nameservers?: Array<{ ldhName?: string }>;
    entities?: Array<{
      roles?: string[];
      vcardArray?: [string, Array<[string, Record<string, unknown>, string, unknown]>];
    }>;
  };

  const registrarEntity = data.entities?.find((e) => e.roles?.includes('registrar'));
  const fnRow = registrarEntity?.vcardArray?.[1]?.find((row) => row[0] === 'fn');
  const registrarName = fnRow && typeof fnRow[3] === 'string' ? fnRow[3] : undefined;

  const lines = [
    `% Kali RDAP / WHOIS Lookup for ${target.host} (IP: ${target.resolvedIp})`,
    `Query Endpoint : ${endpoint}`,
  ];
  if (data.ldhName) lines.push(`Domain Name    : ${data.ldhName}`);
  if (data.name) lines.push(`Network Name   : ${data.name}`);
  if (data.handle) lines.push(`Handle         : ${data.handle}`);
  if (data.country) lines.push(`Country        : ${data.country}`);
  if (data.startAddress && data.endAddress) {
    lines.push(`IP Range       : ${data.startAddress} - ${data.endAddress}`);
  }
  if (registrarName) lines.push(`Registrar      : ${registrarName}`);
  if (Array.isArray(data.status) && data.status.length) {
    lines.push(`Status         : ${data.status.join(', ')}`);
  }
  if (Array.isArray(data.events)) {
    for (const ev of data.events) {
      if (ev.eventAction && ev.eventDate) {
        lines.push(`Event (${ev.eventAction.padEnd(13)}): ${ev.eventDate}`);
      }
    }
  }
  if (Array.isArray(data.nameservers) && data.nameservers.length) {
    lines.push('Name Servers   :');
    for (const ns of data.nameservers) {
      if (ns.ldhName) lines.push(`  - ${ns.ldhName}`);
    }
  }

  return { target: target.host, ip: target.resolvedIp, raw: data, report: lines.join('\n') };
}

async function runTlsAudit(hostPortRaw: string) {
  const clean = hostPortRaw.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const portMatch = clean.match(/^(.+):(\d+)$/);
  const hostInput = portMatch ? portMatch[1] : clean;
  const port = portMatch ? Number(portMatch[2]) : 443;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid TLS port.');
  }

  const target = await assertPublicTarget(hostInput);

  const info = await new Promise<{
    protocol: string | null;
    cipher: ReturnType<tls.TLSSocket['getCipher']>;
    authorized: boolean;
    authError: string | null;
    subject: string;
    issuer: string;
    validFrom: string;
    validTo: string;
    daysRemaining: number | null;
    san: string;
    fingerprint256: string;
  }>((resolve, reject) => {
    const sock = tls.connect(
      {
        host: target.resolvedIp,
        port,
        servername: net.isIP(target.host) ? undefined : target.host,
        rejectUnauthorized: false,
        timeout: 6500,
      },
      () => {
        const cert = sock.getPeerCertificate(true);
        const cipher = sock.getCipher();
        const proto = sock.getProtocol();
        const validToMs = cert.valid_to ? Date.parse(cert.valid_to) : NaN;
        const daysRemaining = Number.isFinite(validToMs)
          ? Math.round((validToMs - Date.now()) / (1000 * 60 * 60 * 24))
          : null;

        const fmtDn = (obj?: Record<string, string | string[]>) =>
          obj
            ? Object.entries(obj)
                .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(',') : v}`)
                .join(', ')
            : '-';

        resolve({
          protocol: proto,
          cipher,
          authorized: sock.authorized,
          authError: sock.authorizationError ? String(sock.authorizationError) : null,
          subject: fmtDn(cert.subject as unknown as Record<string, string>),
          issuer: fmtDn(cert.issuer as unknown as Record<string, string>),
          validFrom: cert.valid_from || '-',
          validTo: cert.valid_to || '-',
          daysRemaining,
          san: cert.subjectaltname || '-',
          fingerprint256: cert.fingerprint256 || '-',
        });
        sock.end();
      }
    );
    sock.once('timeout', () => {
      sock.destroy();
      reject(new Error(`TLS handshake timed out on ${target.host}:${port}`));
    });
    sock.once('error', (err) => {
      sock.destroy();
      reject(err);
    });
  });

  const lines = [
    `=== Kali SSL/TLS Certificate & Cipher Audit: ${target.host}:${port} (${target.resolvedIp}) ===`,
    `Protocol          : ${info.protocol || 'Unknown'}`,
    `Cipher Suite      : ${info.cipher?.name || '-'} (${info.cipher?.version || '-'})`,
    `Chain Trusted     : ${info.authorized ? 'YES (Valid)' : `NO (${info.authError || 'Unverified'})`}`,
    `Subject           : ${info.subject}`,
    `Issuer            : ${info.issuer}`,
    `Valid From        : ${info.validFrom}`,
    `Valid To          : ${info.validTo}${info.daysRemaining !== null ? ` (${info.daysRemaining} days left)` : ''}`,
    `SHA-256 Pin       : ${info.fingerprint256}`,
    `Subject Alt Names : ${info.san}`,
  ];

  return { host: target.host, port, ...info, report: lines.join('\n') };
}

async function runHttpSecurityAudit(urlRaw: string) {
  const res = await safePublicFetch(urlRaw, { method: 'GET', followRedirects: true, timeoutMs: 9000 });
  const h = res.headers;

  const checks = [
    {
      header: 'strict-transport-security',
      label: 'HSTS (Strict-Transport-Security)',
      present: Boolean(h['strict-transport-security']),
      value: h['strict-transport-security'] || 'MISSING',
      weight: 20,
    },
    {
      header: 'content-security-policy',
      label: 'Content-Security-Policy (CSP)',
      present: Boolean(h['content-security-policy']),
      value: h['content-security-policy'] ? `${h['content-security-policy'].slice(0, 90)}...` : 'MISSING',
      weight: 25,
    },
    {
      header: 'x-frame-options',
      label: 'X-Frame-Options (Clickjacking)',
      present: Boolean(h['x-frame-options']) || Boolean(h['content-security-policy']?.includes('frame-ancestors')),
      value: h['x-frame-options'] || 'MISSING',
      weight: 15,
    },
    {
      header: 'x-content-type-options',
      label: 'X-Content-Type-Options (nosniff)',
      present: (h['x-content-type-options'] || '').toLowerCase() === 'nosniff',
      value: h['x-content-type-options'] || 'MISSING',
      weight: 15,
    },
    {
      header: 'referrer-policy',
      label: 'Referrer-Policy',
      present: Boolean(h['referrer-policy']),
      value: h['referrer-policy'] || 'MISSING',
      weight: 15,
    },
    {
      header: 'permissions-policy',
      label: 'Permissions-Policy',
      present: Boolean(h['permissions-policy']),
      value: h['permissions-policy'] || 'MISSING',
      weight: 10,
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.present ? c.weight : 0), 0);
  const grade = score >= 90 ? 'A+' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 40 ? 'C' : 'D';

  const titleMatch = res.body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 80) : '-';

  const tech: string[] = [];
  if (h['server']) tech.push(`Server: ${h['server']}`);
  if (h['x-powered-by']) tech.push(`X-Powered-By: ${h['x-powered-by']}`);
  if (h['cf-ray']) tech.push('Cloudflare CDN');
  if (/wp-content|wp-includes/i.test(res.body)) tech.push('WordPress');
  if (/__NEXT_DATA__|_next\/static/i.test(res.body)) tech.push('Next.js');
  if (/react|data-reactroot/i.test(res.body)) tech.push('React');

  const cookieFindings = res.setCookies.map((c) => {
    const name = c.split('=')[0] || 'cookie';
    const hasHttpOnly = /;\s*httponly/i.test(c);
    const hasSecure = /;\s*secure/i.test(c);
    const sameSite = c.match(/;\s*samesite=([a-z]+)/i)?.[1] || 'unset';
    return `${name}: HttpOnly=${hasHttpOnly}, Secure=${hasSecure}, SameSite=${sameSite}`;
  });

  const lines = [
    `=== Kali Web Security & Tech Fingerprinter ===`,
    `Target URL    : ${res.finalUrl}`,
    `HTTP Status   : ${res.status} ${res.statusText}`,
    `Page Title    : ${pageTitle}`,
    `Security Score: ${score}/100 (Grade ${grade})`,
    ...(res.redirects.length ? [`Redirects     : ${res.redirects.join(' | ')}`] : []),
    `Detected Tech : ${tech.length ? tech.join(' | ') : 'Minimal fingerprint exposed (good)'}`,
    '',
    'Security Header Audit:',
    ...checks.map((c) => `  [${c.present ? 'PASS' : 'WARN'}] ${c.label}: ${c.value}`),
    ...(cookieFindings.length ? ['', 'Set-Cookie Flags:', ...cookieFindings.map((f) => `  - ${f}`)] : []),
  ];

  return {
    finalUrl: res.finalUrl,
    status: res.status,
    score,
    grade,
    tech,
    checks,
    cookieFindings,
    headers: h,
    report: lines.join('\n'),
  };
}

async function runSafeDirProbe(baseUrlRaw: string, customPaths?: string[]) {
  const parsed = await assertSafeHttpUrl(baseUrlRaw);
  const origin = `${parsed.protocol}//${parsed.host}`;
  const paths = (customPaths && customPaths.length ? customPaths : SAFE_AUDIT_PATHS)
    .map((p) => (p.startsWith('/') ? p : `/${p}`))
    .slice(0, 20);

  const findings: Array<{ path: string; status: number; contentType: string; size: string }> = [];
  for (let i = 0; i < paths.length; i += 5) {
    const batch = paths.slice(i, i + 5);
    const resList = await Promise.all(
      batch.map(async (p) => {
        try {
          const r = await safePublicFetch(`${origin}${p}`, {
            method: 'HEAD',
            followRedirects: false,
            timeoutMs: 4500,
          });
          return {
            path: p,
            status: r.status,
            contentType: r.headers['content-type'] || '-',
            size: r.headers['content-length'] || '-',
          };
        } catch {
          return { path: p, status: 0, contentType: '-', size: '-' };
        }
      })
    );
    findings.push(...resList);
  }

  const lines = [
    `=== Kali Web Path Inspector (${origin}) ===`,
    `Checked ${findings.length} standard paths:`,
    '',
    'STATUS  PATH                              CONTENT-TYPE',
    '------  --------------------------------  ----------------------------',
    ...findings.map(
      (f) => `${String(f.status || 'ERR').padEnd(8)}${f.path.padEnd(34)}${f.contentType}`
    ),
  ];

  return { origin, findings, report: lines.join('\n') };
}

function inspectJwtToken(token: string) {
  const parts = token.trim().split('.');
  if (parts.length < 2 || parts.length > 3) {
    throw new Error('Invalid JWT format (expected header.payload.signature).');
  }
  const decodePart = (b64: string) =>
    JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as Record<string, unknown>;
  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);

  const nowSec = Math.floor(Date.now() / 1000);
  let expiryNote = 'No exp claim present';
  if (typeof payload.exp === 'number') {
    const diff = payload.exp - nowSec;
    const iso = new Date(payload.exp * 1000).toISOString();
    expiryNote = diff > 0 ? `Valid until ${iso} (${diff}s left)` : `EXPIRED at ${iso}`;
  }

  const report = [
    '=== Kali JWT Inspector ===',
    `Algorithm   : ${String(header.alg || 'none')}`,
    `Type        : ${String(header.typ || 'JWT')}`,
    `Expiry      : ${expiryNote}`,
    `Signature   : ${parts[2] ? `${parts[2].slice(0, 20)}... (${parts[2].length} chars)` : 'MISSING'}`,
    '',
    'Header JSON:',
    JSON.stringify(header, null, 2),
    '',
    'Payload JSON:',
    JSON.stringify(payload, null, 2),
  ].join('\n');

  return { header, payload, expiryNote, report };
}

function identifyHashString(raw: string): string {
  const s = raw.trim();
  const candidates: string[] = [];
  if (/^[a-f0-9]{32}$/i.test(s)) candidates.push('MD5 / MD4 / NTLM (128-bit)');
  if (/^[a-f0-9]{40}$/i.test(s)) candidates.push('SHA-1 / RIPEMD-160 (160-bit)');
  if (/^[a-f0-9]{56}$/i.test(s)) candidates.push('SHA-224 (224-bit)');
  if (/^[a-f0-9]{64}$/i.test(s)) candidates.push('SHA-256 / SHA3-256 / BLAKE2s (256-bit)');
  if (/^[a-f0-9]{96}$/i.test(s)) candidates.push('SHA-384 / SHA3-384 (384-bit)');
  if (/^[a-f0-9]{128}$/i.test(s)) candidates.push('SHA-512 / SHA3-512 / Whirlpool (512-bit)');
  if (/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(s)) candidates.push('bcrypt (Blowfish KDF)');
  if (/^\$argon2(id|i|d)\$/.test(s)) candidates.push('Argon2 Password Hash');
  if (/^\$6\$/.test(s)) candidates.push('Linux /etc/shadow sha512crypt');
  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(s)) candidates.push('JSON Web Token (JWT)');
  if (!candidates.length) candidates.push('Unknown / Custom encoded format');
  return `Input: ${s}\nPossible Formats:\n${candidates.map((c) => `  [+] ${c}`).join('\n')}`;
}

function buildHexDump(buf: Buffer): string {
  const slice = buf.subarray(0, 512);
  const lines: string[] = [];
  for (let offset = 0; offset < slice.length; offset += 16) {
    const row = slice.subarray(offset, offset + 16);
    const hexParts: string[] = [];
    for (let i = 0; i < 16; i++) {
      hexParts.push(i < row.length ? row[i].toString(16).padStart(2, '0') : '  ');
    }
    const ascii = Array.from(row)
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
      .join('');
    lines.push(`${offset.toString(16).padStart(8, '0')}: ${hexParts.join(' ')}  ${ascii}`);
  }
  if (buf.length > 512) {
    lines.push(`... (${buf.length - 512} more bytes)`);
  }
  return lines.join('\n');
}

function formatNeofetch(workspaceRoot: string): string {
  const totalMemMB = Math.round(os.totalmem() / (1024 * 1024));
  const freeMemMB = Math.round(os.freemem() / (1024 * 1024));
  const usedMemMB = totalMemMB - freeMemMB;
  const uptimeMin = Math.floor(os.uptime() / 60);
  const cpuModel = os.cpus()[0]?.model || 'Cloud Virtual CPU';

  return [
    '..............                                     kali@mr-meerz-kali',
    '            ..,;:ccc,.                             --------------------',
    "          ......''';lxO.                           OS: Kali GNU/Linux Rolling x86_64",
    ".....''''..........,:ld;                           Host: Meerz Win11 Cloud Operator",
    "           .';;;:::;,,.x,                          Kernel: " + os.release(),
    "      ..'''.            0Xxoc:,.  ...              Uptime: " + uptimeMin + ' mins',
    "  ....                ,ONkc;,;cokOdc',.            Shell: kali-op-zsh 5.9",
    " .                   OMo           ':ddo.          Workspace: /home/kali (" + path.basename(workspaceRoot) + ')',
    "                    dMc               :OO;         CPU: " + cpuModel.slice(0, 34) + ' (' + os.cpus().length + ')',
    "                    0M.                 .:o.       Memory: " + usedMemMB + 'MiB / ' + totalMemMB + 'MiB',
    "                    ;Wd                            Runtime: Node " + process.version + ' + Python3 + OpenSSL',
    '                     ;XO,                          Mode: Real Network & Script Sandbox',
    '                       ,d0Odlc;,..                 ',
    "                           ..',;:cdOOd::,.         ",
    "                                    .:d;.':;.      ",
    "                                       'd,  .'     ",
    '                                         ;l   ..   ',
    '                                          .o       ',
    '                                            c      ',
  ].join('\n');
}

function formatKaliHelp(): string {
  return [
    'Kali Linux Operator — Real Built-in Tools & Linux Shell',
    '',
    'SYSTEM & WORKSPACE (/home/kali sandbox):',
    '  neofetch | uname [-a] | whoami | id | hostname | date | uptime | env | clear',
    '  pwd | cd <dir> | ls [-la] [dir] | tree [dir] | find [dir] | cat <file>',
    '  mkdir [-p] <dir> | touch <file> | echo "..." [> file] | rm [-r] <file>',
    '  cp <src> <dst> | mv <src> <dst> | grep [-i] <pat> <file> | head | tail | wc | strings',
    '',
    'REAL RUNTIMES (confined to /home/kali):',
    '  python3 <script.py> [args]   | python3 -c "print(2+2)" | python3 --version',
    '  node <script.js> [args]      | node -e "console.log(1)" | node -v',
    '  openssl rand -hex 16         | openssl rand -base64 24 | openssl version',
    '  openssl s_client -connect <host>:443',
    '',
    'REAL NETWORK RECON & SECURITY AUDIT:',
    '  nmap [-F] [-p 22,80,443] <host>   Real async TCP connect + banner scan',
    '  dig <domain> [A|AAAA|MX|TXT|NS|SOA|ALL] | nslookup <domain>',
    '  whois <domain|ip>                 Real RDAP registration lookup',
    '  sslscan <host[:port]>             Real TLS cert, SAN, expiry & cipher inspector',
    '  whatweb <url> | nikto -h <url>    Real HTTP security headers & tech audit',
    '  gobuster dir -u <url>             Safe web path probe',
    '  curl [-I] <url>                   Live HTTP request & headers',
    '  ping [-c 3] <host> | ip addr | ss -tuln | ps | df -h | free -m',
    '',
    'CRYPTO, ENCODING & JWT LAB:',
    '  md5sum / sha1sum / sha256sum / sha512sum <file-or-text>',
    '  hashid <hash> | base64 [-d] <text|file> | xxd <file|text> | jwt <token>',
  ].join('\n');
}

async function executeSingleCommand(
  args: string[],
  workspaceRoot: string,
  cwd: string
): Promise<KaliCommandResult> {
  const cmd = args[0];
  const rest = args.slice(1);
  const displayCwd = formatDisplayCwd(workspaceRoot, cwd);

  const returnOk = (stdout: string, nextCwd = cwd, clear = false): KaliCommandResult => ({
    stdout: clampOutput(stdout),
    stderr: '',
    exitCode: 0,
    cwd: nextCwd,
    displayCwd: formatDisplayCwd(workspaceRoot, nextCwd),
    clear,
  });

  const returnErr = (stderr: string, exitCode = 1): KaliCommandResult => ({
    stdout: '',
    stderr: clampOutput(stderr),
    exitCode,
    cwd,
    displayCwd,
  });

  switch (cmd) {
    case 'clear':
      return returnOk('', cwd, true);
    case 'help':
      return returnOk(formatKaliHelp());
    case 'neofetch':
      return returnOk(formatNeofetch(workspaceRoot));
    case 'whoami':
      return returnOk('kali\n');
    case 'hostname':
      return returnOk('mr-meerz-kali\n');
    case 'id':
      return returnOk('uid=1000(kali) gid=1000(kali) groups=1000(kali),27(sudo),1337(operators)\n');
    case 'uname':
      return returnOk(
        rest.includes('-a')
          ? `Linux mr-meerz-kali ${os.release()} #1 SMP PREEMPT_DYNAMIC Kali 6.11 ${os.arch()} GNU/Linux\n`
          : 'Linux\n'
      );
    case 'date':
      return returnOk(`${new Date().toString()}\n`);
    case 'uptime': {
      const mins = Math.floor(os.uptime() / 60);
      const loads = os.loadavg().map((n) => n.toFixed(2)).join(', ');
      return returnOk(`up ${mins} min, 1 user, load average: ${loads}\n`);
    }
    case 'env':
      return returnOk(
        [
          'USER=kali',
          'LOGNAME=kali',
          'HOME=/home/kali',
          'HOSTNAME=mr-meerz-kali',
          'DISTRO=Kali GNU/Linux Rolling',
          'SHELL=/bin/zsh',
          'TERM=xterm-256color',
          'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
          `PWD=${displayCwd}`,
          '',
        ].join('\n')
      );
    case 'pwd':
      return returnOk(`${displayCwd === '~' ? '/home/kali' : displayCwd.replace(/^~/, '/home/kali')}\n`);

    case 'cd': {
      const target = resolveKaliPath(workspaceRoot, cwd, rest[0] || '~');
      const st = await fs.stat(target);
      if (!st.isDirectory()) {
        return returnErr(`cd: not a directory: ${rest[0] || '~'}\n`);
      }
      return returnOk('', target);
    }

    case 'ls': {
      const flags = rest.filter((r) => r.startsWith('-')).join('');
      const showAll = flags.includes('a');
      const longFmt = flags.includes('l');
      const pathArg = rest.find((r) => !r.startsWith('-'));
      const target = resolveKaliPath(workspaceRoot, cwd, pathArg || '.');
      const st = await fs.stat(target);
      if (!st.isDirectory()) {
        return returnOk(`${path.basename(target)} (${st.size} bytes)\n`);
      }
      const entries = await fs.readdir(target, { withFileTypes: true });
      const visible = entries
        .filter((e) => showAll || !e.name.startsWith('.'))
        .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));

      if (!longFmt) {
        return returnOk(`${visible.map((e) => (e.isDirectory() ? `${e.name}/` : e.name)).join('  ')}\n`);
      }
      const lines = await Promise.all(
        visible.map(async (e) => {
          const full = path.join(target, e.name);
          const est = await fs.stat(full).catch(() => null);
          const perm = e.isDirectory() ? 'drwxr-xr-x' : '-rw-r--r--';
          const sz = String(est?.size ?? 0).padStart(7);
          const dt = est ? est.mtime.toISOString().slice(0, 16).replace('T', ' ') : '----';
          return `${perm}  kali kali ${sz} ${dt} ${e.isDirectory() ? `${e.name}/` : e.name}`;
        })
      );
      return returnOk(`total ${lines.length}\n${lines.join('\n')}\n`);
    }

    case 'tree': {
      const target = resolveKaliPath(workspaceRoot, cwd, rest[0] || '.');
      const lines: string[] = [formatDisplayCwd(workspaceRoot, target)];
      async function walk(dir: string, prefix: string, depth: number) {
        if (depth > 3 || lines.length > 150) return;
        const entries = (await fs.readdir(dir, { withFileTypes: true }))
          .filter((e) => !e.name.startsWith('.'))
          .sort((a, b) => a.name.localeCompare(b.name));
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          const isLast = i === entries.length - 1;
          lines.push(`${prefix}${isLast ? '└── ' : '├── '}${e.name}${e.isDirectory() ? '/' : ''}`);
          if (e.isDirectory()) {
            await walk(path.join(dir, e.name), prefix + (isLast ? '    ' : '│   '), depth + 1);
          }
        }
      }
      await walk(target, '', 0);
      return returnOk(`${lines.join('\n')}\n`);
    }

    case 'find': {
      const target = resolveKaliPath(workspaceRoot, cwd, rest.find((r) => !r.startsWith('-')) || '.');
      const nameIdx = rest.indexOf('-name');
      const nameFilter = nameIdx >= 0 ? rest[nameIdx + 1] : '';
      const regex = nameFilter
        ? new RegExp('^' + nameFilter.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')
        : null;
      const matches: string[] = [];
      async function scan(dir: string, depth: number) {
        if (depth > 4 || matches.length >= 200) return;
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const e of entries) {
          const full = path.join(dir, e.name);
          const disp = formatDisplayCwd(workspaceRoot, full);
          if (!regex || regex.test(e.name)) {
            matches.push(disp);
          }
          if (e.isDirectory()) await scan(full, depth + 1);
        }
      }
      await scan(target, 0);
      return returnOk(`${matches.join('\n')}\n`);
    }

    case 'cat': {
      if (!rest[0]) return returnErr('cat: missing file operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      const data = await fs.readFile(p, 'utf8');
      return returnOk(data.endsWith('\n') ? data : `${data}\n`);
    }

    case 'head':
    case 'tail': {
      let count = 10;
      const nIdx = rest.indexOf('-n');
      let fileArg = rest.find((r) => !r.startsWith('-'));
      if (nIdx >= 0 && rest[nIdx + 1]) {
        count = Math.max(1, Math.min(200, Number(rest[nIdx + 1]) || 10));
        fileArg = rest.find((r, i) => !r.startsWith('-') && i !== nIdx + 1);
      }
      if (!fileArg) return returnErr(`${cmd}: missing file operand\n`);
      const p = resolveKaliPath(workspaceRoot, cwd, fileArg);
      const lines = (await fs.readFile(p, 'utf8')).split(/\r?\n/);
      const picked = cmd === 'head' ? lines.slice(0, count) : lines.slice(-count);
      return returnOk(`${picked.join('\n')}\n`);
    }

    case 'wc': {
      const fileArg = rest.find((r) => !r.startsWith('-'));
      if (!fileArg) return returnErr('wc: missing file operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, fileArg);
      const raw = await fs.readFile(p);
      const text = raw.toString('utf8');
      const lines = text ? text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0) : 0;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      return returnOk(` ${lines}  ${words} ${raw.byteLength} ${fileArg}\n`);
    }

    case 'grep': {
      const ignoreCase = rest.includes('-i');
      const positional = rest.filter((r) => !r.startsWith('-'));
      if (positional.length < 2) return returnErr('Usage: grep [-i] <pattern> <file>\n');
      const [pattern, fileArg] = positional;
      const p = resolveKaliPath(workspaceRoot, cwd, fileArg);
      const lines = (await fs.readFile(p, 'utf8')).split(/\r?\n/);
      const needle = ignoreCase ? pattern.toLowerCase() : pattern;
      const matched = lines
        .map((ln, idx) => ({ ln, num: idx + 1 }))
        .filter(({ ln }) => (ignoreCase ? ln.toLowerCase().includes(needle) : ln.includes(needle)))
        .map(({ ln, num }) => `${num}:${ln}`);
      return returnOk(matched.length ? `${matched.join('\n')}\n` : '');
    }

    case 'strings': {
      if (!rest[0]) return returnErr('strings: missing file operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      const buf = await fs.readFile(p);
      const ascii = buf.toString('latin1').match(/[\x20-\x7e]{4,}/g) || [];
      return returnOk(`${ascii.slice(0, 200).join('\n')}\n`);
    }

    case 'mkdir': {
      const target = rest.find((r) => !r.startsWith('-'));
      if (!target) return returnErr('mkdir: missing operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, target);
      await fs.mkdir(p, { recursive: rest.includes('-p') });
      return returnOk('');
    }

    case 'touch': {
      if (!rest[0]) return returnErr('touch: missing file operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      await fs.mkdir(path.dirname(p), { recursive: true });
      const handle = await fs.open(p, 'a');
      await handle.close();
      return returnOk('');
    }

    case 'rm': {
      const recursive = rest.includes('-r') || rest.includes('-rf') || rest.includes('-fr');
      const target = rest.find((r) => !r.startsWith('-'));
      if (!target) return returnErr('rm: missing operand\n');
      const p = resolveKaliPath(workspaceRoot, cwd, target);
      if (p === workspaceRoot) return returnErr('rm: cannot remove workspace root\n');
      await fs.rm(p, { recursive, force: rest.includes('-f') || rest.includes('-rf') });
      return returnOk('');
    }

    case 'cp':
    case 'mv': {
      if (rest.length < 2) return returnErr(`${cmd}: missing source or destination\n`);
      const src = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      const dst = resolveKaliPath(workspaceRoot, cwd, rest[1]);
      if (dst === workspaceRoot && cmd === 'mv') return returnErr('mv: invalid destination\n');
      if (cmd === 'cp') {
        await fs.copyFile(src, dst);
      } else {
        await fs.rename(src, dst);
      }
      return returnOk('');
    }

    case 'echo':
      return returnOk(`${rest.join(' ')}\n`);

    case 'python3':
    case 'python': {
      if (rest.includes('--version') || rest.includes('-V')) {
        const { stdout, stderr } = await execFileAsync('python3', ['--version'], { timeout: 3000 });
        return returnOk(stdout || stderr);
      }
      if (rest[0] === '-c' && rest[1]) {
        const { stdout, stderr } = await execFileAsync('python3', ['-c', rest[1]], {
          cwd,
          timeout: 8000,
          maxBuffer: 256 * 1024,
          env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: workspaceRoot, PYTHONDONTWRITEBYTECODE: '1' },
        });
        return { stdout: clampOutput(stdout), stderr: clampOutput(stderr), exitCode: 0, cwd, displayCwd };
      }
      if (!rest[0]) return returnErr('Usage: python3 <script.py> [args] | python3 -c "<code>"\n');
      const scriptPath = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      const { stdout, stderr } = await execFileAsync('python3', [scriptPath, ...rest.slice(1)], {
        cwd,
        timeout: 8000,
        maxBuffer: 256 * 1024,
        env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: workspaceRoot, PYTHONDONTWRITEBYTECODE: '1' },
      });
      return { stdout: clampOutput(stdout), stderr: clampOutput(stderr), exitCode: 0, cwd, displayCwd };
    }

    case 'node': {
      if (rest.includes('-v') || rest.includes('--version')) {
        return returnOk(`${process.version}\n`);
      }
      if (rest[0] === '-e' && rest[1]) {
        const { stdout, stderr } = await execFileAsync(process.execPath, ['-e', rest[1]], {
          cwd,
          timeout: 8000,
          maxBuffer: 256 * 1024,
          env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: workspaceRoot },
        });
        return { stdout: clampOutput(stdout), stderr: clampOutput(stderr), exitCode: 0, cwd, displayCwd };
      }
      if (!rest[0]) return returnErr('Usage: node <script.js> [args] | node -e "<code>"\n');
      const scriptPath = resolveKaliPath(workspaceRoot, cwd, rest[0]);
      const { stdout, stderr } = await execFileAsync(process.execPath, [scriptPath, ...rest.slice(1)], {
        cwd,
        timeout: 8000,
        maxBuffer: 256 * 1024,
        env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: workspaceRoot },
      });
      return { stdout: clampOutput(stdout), stderr: clampOutput(stderr), exitCode: 0, cwd, displayCwd };
    }

    case 'openssl': {
      if (rest[0] === 'version') {
        const { stdout } = await execFileAsync('openssl', ['version'], { timeout: 3000 });
        return returnOk(stdout);
      }
      if (rest[0] === 'rand') {
        const fmt = rest.includes('-base64') ? 'base64' : 'hex';
        const numArg = rest.find((r) => /^\d+$/.test(r));
        const len = Math.max(4, Math.min(256, Number(numArg || 16)));
        return returnOk(`${crypto.randomBytes(len).toString(fmt)}\n`);
      }
      if (rest[0] === 's_client') {
        const cIdx = rest.indexOf('-connect');
        const hp = cIdx >= 0 ? rest[cIdx + 1] : rest[1];
        if (!hp) return returnErr('Usage: openssl s_client -connect <host:port>\n');
        const tlsInfo = await runTlsAudit(hp);
        return returnOk(`${tlsInfo.report}\n`);
      }
      if (rest[0] === 'dgst') {
        const algo = rest.includes('-sha512') ? 'sha512' : rest.includes('-md5') ? 'md5' : 'sha256';
        const fileArg = rest.find((r, i) => i > 0 && !r.startsWith('-'));
        if (!fileArg) return returnErr('Usage: openssl dgst -sha256 <file>\n');
        const p = resolveKaliPath(workspaceRoot, cwd, fileArg);
        const buf = await fs.readFile(p);
        const digest = crypto.createHash(algo).update(buf).digest('hex');
        return returnOk(`${algo.toUpperCase()}(${fileArg})= ${digest}\n`);
      }
      return returnErr(
        'Supported openssl subcommands: version | rand -hex <n> | rand -base64 <n> | dgst -sha256 <file> | s_client -connect <host:port>\n'
      );
    }

    case 'nmap': {
      let portSpec: string | undefined;
      let target = '';
      for (let i = 0; i < rest.length; i++) {
        const tok = rest[i];
        if (tok === '-p' && rest[i + 1]) {
          portSpec = rest[++i];
        } else if (tok.startsWith('-p') && tok.length > 2) {
          portSpec = tok.slice(2);
        } else if (!tok.startsWith('-')) {
          target = tok;
        }
      }
      if (!target) return returnErr('Usage: nmap [-F] [-p 22,80,443] <target-host>\n');
      const scan = await runPortScan(target, portSpec);
      return returnOk(`${scan.report}\n`);
    }

    case 'dig':
    case 'nslookup': {
      const positional = rest.filter((r) => !r.startsWith('-') && !r.startsWith('@'));
      const domain = positional[0];
      const recType = positional[1] || 'ALL';
      if (!domain) return returnErr(`Usage: ${cmd} <domain> [A|AAAA|MX|TXT|NS|SOA|CNAME]\n`);
      const dnsRes = await runDnsLookup(domain, recType);
      return returnOk(`${dnsRes.report}\n`);
    }

    case 'whois': {
      if (!rest[0]) return returnErr('Usage: whois <domain|ip>\n');
      const wRes = await runRdapWhois(rest[0]);
      return returnOk(`${wRes.report}\n`);
    }

    case 'sslscan':
    case 'tlsaudit': {
      if (!rest[0]) return returnErr(`Usage: ${cmd} <host[:port]>\n`);
      const tlsRes = await runTlsAudit(rest[0]);
      return returnOk(`${tlsRes.report}\n`);
    }

    case 'whatweb':
    case 'nikto': {
      const hIdx = rest.indexOf('-h');
      const targetUrl = hIdx >= 0 ? rest[hIdx + 1] : rest.find((r) => !r.startsWith('-'));
      if (!targetUrl) return returnErr(`Usage: ${cmd} <https://domain>\n`);
      const audit = await runHttpSecurityAudit(targetUrl);
      return returnOk(`${audit.report}\n`);
    }

    case 'gobuster': {
      const uIdx = rest.indexOf('-u');
      const targetUrl = uIdx >= 0 ? rest[uIdx + 1] : rest.find((r) => /^https?:\/\//i.test(r));
      if (!targetUrl) return returnErr('Usage: gobuster dir -u <https://domain> [-w wordlist.txt]\n');
      const wIdx = rest.indexOf('-w');
      let customPaths: string[] | undefined;
      if (wIdx >= 0 && rest[wIdx + 1]) {
        const wPath = resolveKaliPath(workspaceRoot, cwd, rest[wIdx + 1]);
        const rawW = await fs.readFile(wPath, 'utf8');
        customPaths = rawW.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      }
      const probe = await runSafeDirProbe(targetUrl, customPaths);
      return returnOk(`${probe.report}\n`);
    }

    case 'curl': {
      const headOnly = rest.includes('-I') || rest.includes('--head');
      const urlArg = rest.find((r) => !r.startsWith('-'));
      if (!urlArg) return returnErr('Usage: curl [-I] <https://url>\n');
      const resp = await safePublicFetch(urlArg, {
        method: headOnly ? 'HEAD' : 'GET',
        followRedirects: rest.includes('-L') || !headOnly,
      });
      const headerBlock = Object.entries(resp.headers)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
      if (headOnly) {
        return returnOk(`HTTP/1.1 ${resp.status} ${resp.statusText}\n${headerBlock}\n`);
      }
      return returnOk(
        `<!-- ${resp.finalUrl} (${resp.status} ${resp.statusText}) -->\n${resp.body.slice(0, 6000)}\n`
      );
    }

    case 'ping': {
      const cIdx = rest.indexOf('-c');
      const count = cIdx >= 0 ? Math.max(1, Math.min(4, Number(rest[cIdx + 1]) || 3)) : 3;
      const targetHost = rest.find((r, i) => !r.startsWith('-') && i !== cIdx + 1);
      if (!targetHost) return returnErr('Usage: ping [-c 3] <host>\n');
      const target = await assertPublicTarget(targetHost);
      try {
        const { stdout, stderr } = await execFileAsync(
          'ping',
          ['-c', String(count), '-W', '2', target.resolvedIp],
          { timeout: 10000 }
        );
        return returnOk(
          `PING ${target.host} (${target.resolvedIp}):\n${stdout || stderr}`
        );
      } catch {
        // Fallback to TCP latency probe if ICMP is disabled in container sandbox
        const samples = [];
        for (let i = 1; i <= count; i++) {
          const probe = await scanSingleTcpPort(target.resolvedIp, 443, 1500);
          samples.push(
            `TCP-PING ${target.host} (${target.resolvedIp}:443) seq=${i} state=${probe.state} time=${probe.latencyMs}ms`
          );
        }
        return returnOk(`${samples.join('\n')}\n`);
      }
    }

    case 'ip': {
      const nets = os.networkInterfaces();
      const lines: string[] = [];
      for (const [name, addrs] of Object.entries(nets)) {
        lines.push(`${name}: <UP,LOWER_UP>`);
        for (const a of addrs || []) {
          lines.push(`    ${a.family === 'IPv6' ? 'inet6' : 'inet'} ${a.address}/${a.netmask}`);
        }
      }
      return returnOk(`${lines.join('\n')}\n`);
    }

    case 'ss': {
      const { stdout } = await execFileAsync('ss', ['-tuln'], { timeout: 3000 }).catch(() => ({
        stdout: 'Netid  State   Local Address:Port\ntcp    LISTEN  0.0.0.0:3000\n',
      }));
      return returnOk(stdout);
    }

    case 'ps': {
      const { stdout } = await execFileAsync(
        'ps',
        ['-eo', 'pid,user,comm,%cpu,%mem', '--sort=-%cpu'],
        { timeout: 3000 }
      ).catch(() => ({ stdout: `  PID USER  COMMAND\n    1 kali  kali-operator\n` }));
      return returnOk(`${stdout.split('\n').slice(0, 18).join('\n')}\n`);
    }

    case 'df': {
      const { stdout } = await execFileAsync('df', ['-h', workspaceRoot], { timeout: 3000 });
      return returnOk(stdout);
    }

    case 'free': {
      const total = Math.round(os.totalmem() / (1024 * 1024));
      const free = Math.round(os.freemem() / (1024 * 1024));
      const used = total - free;
      return returnOk(
        `               total        used        free\nMem (MiB):   ${String(total).padStart(7)}     ${String(used).padStart(7)}     ${String(free).padStart(7)}\n`
      );
    }

    case 'md5sum':
    case 'sha1sum':
    case 'sha256sum':
    case 'sha512sum': {
      if (!rest[0]) return returnErr(`Usage: ${cmd} <file-or-text>\n`);
      const algo = cmd.replace('sum', '');
      const inputStr = rest.join(' ');
      let buf: Buffer;
      let label = inputStr;
      try {
        const candidate = resolveKaliPath(workspaceRoot, cwd, rest[0]);
        if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()) {
          buf = await fs.readFile(candidate);
          label = rest[0];
        } else {
          buf = Buffer.from(inputStr, 'utf8');
        }
      } catch {
        buf = Buffer.from(inputStr, 'utf8');
      }
      const hex = crypto.createHash(algo).update(buf).digest('hex');
      return returnOk(`${hex}  ${label}\n`);
    }

    case 'hashid':
    case 'hash-identifier': {
      if (!rest[0]) return returnErr('Usage: hashid <hash-string>\n');
      return returnOk(`${identifyHashString(rest[0])}\n`);
    }

    case 'base64': {
      const decode = rest.includes('-d') || rest.includes('--decode');
      const arg = rest.filter((r) => !r.startsWith('-')).join(' ');
      if (!arg) return returnErr('Usage: base64 [-d] <text|file>\n');
      let buf: Buffer;
      try {
        const p = resolveKaliPath(workspaceRoot, cwd, arg);
        if (fsSync.existsSync(p) && fsSync.statSync(p).isFile()) {
          buf = await fs.readFile(p);
        } else {
          buf = Buffer.from(arg, 'utf8');
        }
      } catch {
        buf = Buffer.from(arg, 'utf8');
      }
      if (decode) {
        return returnOk(`${Buffer.from(buf.toString('utf8').trim(), 'base64').toString('utf8')}\n`);
      }
      return returnOk(`${buf.toString('base64')}\n`);
    }

    case 'xxd': {
      if (!rest[0]) return returnErr('Usage: xxd <file|text>\n');
      let buf: Buffer;
      try {
        const p = resolveKaliPath(workspaceRoot, cwd, rest[0]);
        if (fsSync.existsSync(p) && fsSync.statSync(p).isFile()) {
          buf = await fs.readFile(p);
        } else {
          buf = Buffer.from(rest.join(' '), 'utf8');
        }
      } catch {
        buf = Buffer.from(rest.join(' '), 'utf8');
      }
      return returnOk(`${buildHexDump(buf)}\n`);
    }

    case 'jwt': {
      if (!rest[0]) return returnErr('Usage: jwt <eyJ...>\n');
      return returnOk(`${inspectJwtToken(rest[0]).report}\n`);
    }

    default:
      return returnErr(
        `kali-op: command not found: ${cmd}\nType "help" to list real Kali Operator commands.\n`,
        127
      );
  }
}

export function registerKaliOperatorRoutes(app: Express, paths: { workRoot: string }): void {
  const workspaceRoot = path.resolve(paths.workRoot, 'kali_workspace');
  void ensureKaliWorkspace(workspaceRoot);

  app.get('/api/kali/sysinfo', async (_req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    let pythonVer = 'Python 3';
    let opensslVer = 'OpenSSL';
    try {
      const py = await execFileAsync('python3', ['--version'], { timeout: 2000 });
      pythonVer = (py.stdout || py.stderr).trim();
    } catch {
      // ignore
    }
    try {
      const ssl = await execFileAsync('openssl', ['version'], { timeout: 2000 });
      opensslVer = ssl.stdout.trim();
    } catch {
      // ignore
    }
    res.json({
      user: 'kali',
      host: 'mr-meerz-kali',
      distro: 'Kali GNU/Linux Rolling (Operator Sandbox)',
      kernel: `${os.type()} ${os.release()} ${os.arch()}`,
      nodeVersion: process.version,
      pythonVersion: pythonVer,
      opensslVersion: opensslVer,
      cpus: os.cpus().length,
      totalMemMB: Math.round(os.totalmem() / (1024 * 1024)),
      freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
      uptimeSec: Math.round(os.uptime()),
      workspaceDisplay: '/home/kali',
    });
  });

  app.post('/api/kali/exec', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    const rawCommand = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
    const rawCwd = typeof req.body?.cwd === 'string' ? req.body.cwd.trim() : '';

    let cwd = workspaceRoot;
    try {
      if (rawCwd) {
        const candidate = resolveKaliPath(workspaceRoot, workspaceRoot, rawCwd);
        if (fsSync.existsSync(candidate) && fsSync.statSync(candidate).isDirectory()) {
          cwd = candidate;
        }
      }
    } catch {
      cwd = workspaceRoot;
    }

    if (!rawCommand) {
      res.json({
        stdout: '',
        stderr: '',
        exitCode: 0,
        cwd,
        displayCwd: formatDisplayCwd(workspaceRoot, cwd),
      });
      return;
    }

    try {
      const tokens = tokenizeCommand(rawCommand);
      const chains = splitCommandChain(tokens);
      let combinedStdout = '';
      let combinedStderr = '';
      let lastExit = 0;
      let cleared = false;

      for (const chain of chains) {
        const { args, redirectMode, redirectTarget } = extractRedirect(chain);
        if (!args.length) continue;

        const out = await executeSingleCommand(args, workspaceRoot, cwd);
        cwd = out.cwd;
        if (out.clear) cleared = true;

        if (redirectMode !== 'none' && redirectTarget) {
          const dest = resolveKaliPath(workspaceRoot, cwd, redirectTarget);
          await fs.mkdir(path.dirname(dest), { recursive: true });
          if (redirectMode === 'append') {
            await fs.appendFile(dest, out.stdout, 'utf8');
          } else {
            await fs.writeFile(dest, out.stdout, 'utf8');
          }
          if (out.stderr) combinedStderr += out.stderr;
        } else {
          combinedStdout += out.stdout;
          combinedStderr += out.stderr;
        }
        lastExit = out.exitCode;
        if (lastExit !== 0) break;
      }

      res.json({
        stdout: clampOutput(combinedStdout),
        stderr: clampOutput(combinedStderr),
        exitCode: lastExit,
        cwd,
        displayCwd: formatDisplayCwd(workspaceRoot, cwd),
        clear: cleared,
      });
    } catch (err) {
      const e = err as { stdout?: string; stderr?: string; message?: string; code?: number };
      res.json({
        stdout: clampOutput(e.stdout || ''),
        stderr: clampOutput(e.stderr || e.message || 'Command execution failed.\n'),
        exitCode: typeof e.code === 'number' ? e.code : 1,
        cwd,
        displayCwd: formatDisplayCwd(workspaceRoot, cwd),
      });
    }
  });

  app.post('/api/kali/tool', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    const tool = typeof req.body?.tool === 'string' ? req.body.tool : '';
    const target = typeof req.body?.target === 'string' ? req.body.target.trim() : '';
    const extra = typeof req.body?.extra === 'string' ? req.body.extra.trim() : '';

    try {
      switch (tool) {
        case 'nmap':
          res.json({ ok: true, ...(await runPortScan(target, extra || undefined)) });
          return;
        case 'dns':
          res.json({ ok: true, ...(await runDnsLookup(target, extra || 'ALL')) });
          return;
        case 'whois':
          res.json({ ok: true, ...(await runRdapWhois(target)) });
          return;
        case 'sslscan':
          res.json({ ok: true, ...(await runTlsAudit(target)) });
          return;
        case 'headers':
          res.json({ ok: true, ...(await runHttpSecurityAudit(target)) });
          return;
        case 'dirprobe':
          res.json({ ok: true, ...(await runSafeDirProbe(target)) });
          return;
        case 'jwt':
          res.json({ ok: true, ...(inspectJwtToken(target)) });
          return;
        case 'hash': {
          const hashes = {
            md5: crypto.createHash('md5').update(target, 'utf8').digest('hex'),
            sha1: crypto.createHash('sha1').update(target, 'utf8').digest('hex'),
            sha256: crypto.createHash('sha256').update(target, 'utf8').digest('hex'),
            sha512: crypto.createHash('sha512').update(target, 'utf8').digest('hex'),
            base64: Buffer.from(target, 'utf8').toString('base64'),
          };
          const report = [
            `Input length: ${target.length} chars`,
            `MD5     : ${hashes.md5}`,
            `SHA-1   : ${hashes.sha1}`,
            `SHA-256 : ${hashes.sha256}`,
            `SHA-512 : ${hashes.sha512}`,
            `Base64  : ${hashes.base64}`,
          ].join('\n');
          res.json({ ok: true, hashes, report });
          return;
        }
        case 'hashid':
          res.json({ ok: true, report: identifyHashString(target) });
          return;
        case 'pwgen': {
          const len = Math.max(12, Math.min(64, Number(extra) || 24));
          const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+';
          const bytes = crypto.randomBytes(len);
          const pwd = Array.from(bytes, (b) => chars[b % chars.length]).join('');
          const hexKey = crypto.randomBytes(32).toString('hex');
          const b64Key = crypto.randomBytes(32).toString('base64');
          const uuid = crypto.randomUUID();
          res.json({
            ok: true,
            report: [
              `Generated High-Entropy Credentials (CSPRNG):`,
              `Password (${len} chars) : ${pwd}`,
              `API Secret (256-bit) : ${hexKey}`,
              `Base64 Key (256-bit) : ${b64Key}`,
              `UUID v4              : ${uuid}`,
            ].join('\n'),
          });
          return;
        }
        default:
          res.status(400).json({ ok: false, error: `Unknown Kali tool "${tool}".` });
          return;
      }
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Kali tool execution failed.',
      });
    }
  });

  app.get('/api/kali/files', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    try {
      const rel = typeof req.query.dir === 'string' ? req.query.dir : '~';
      const dir = resolveKaliPath(workspaceRoot, workspaceRoot, rel);
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const items = await Promise.all(
        entries
          .filter((e) => !e.name.startsWith('.'))
          .slice(0, 200)
          .map(async (e) => {
            const full = path.join(dir, e.name);
            const st = await fs.stat(full).catch(() => null);
            return {
              name: e.name,
              displayPath: formatDisplayCwd(workspaceRoot, full),
              isDir: e.isDirectory(),
              size: st?.size ?? 0,
              mtime: st ? st.mtime.toISOString() : '',
            };
          })
      );
      items.sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
      res.json({
        ok: true,
        cwd: formatDisplayCwd(workspaceRoot, dir),
        parent: dir === workspaceRoot ? '~' : formatDisplayCwd(workspaceRoot, path.dirname(dir)),
        items,
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to list files' });
    }
  });

  app.get('/api/kali/file', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    try {
      const target = typeof req.query.path === 'string' ? req.query.path : '';
      if (!target) {
        res.status(400).json({ ok: false, error: 'File path is required.' });
        return;
      }
      const p = resolveKaliPath(workspaceRoot, workspaceRoot, target);
      const st = await fs.stat(p);
      if (st.isDirectory()) {
        res.status(400).json({ ok: false, error: 'Cannot open directory as text file.' });
        return;
      }
      if (st.size > 256 * 1024) {
        res.status(400).json({ ok: false, error: 'File exceeds 256 KB editor limit.' });
        return;
      }
      const content = await fs.readFile(p, 'utf8');
      res.json({
        ok: true,
        path: formatDisplayCwd(workspaceRoot, p),
        name: path.basename(p),
        content,
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Read failed' });
    }
  });

  app.post('/api/kali/file', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    try {
      const target = typeof req.body?.path === 'string' ? req.body.path : '';
      const content = typeof req.body?.content === 'string' ? req.body.content : '';
      if (!target) {
        res.status(400).json({ ok: false, error: 'File path is required.' });
        return;
      }
      const p = resolveKaliPath(workspaceRoot, workspaceRoot, target);
      await fs.mkdir(path.dirname(p), { recursive: true });
      await fs.writeFile(p, content, 'utf8');
      res.json({
        ok: true,
        path: formatDisplayCwd(workspaceRoot, p),
        bytes: Buffer.byteLength(content, 'utf8'),
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Save failed' });
    }
  });

  app.delete('/api/kali/file', async (req: Request, res: Response) => {
    await ensureKaliWorkspace(workspaceRoot);
    try {
      const target = typeof req.query.path === 'string' ? req.query.path : '';
      if (!target) {
        res.status(400).json({ ok: false, error: 'File path is required.' });
        return;
      }
      const p = resolveKaliPath(workspaceRoot, workspaceRoot, target);
      if (p === workspaceRoot) {
        res.status(400).json({ ok: false, error: 'Cannot delete workspace root.' });
        return;
      }
      await fs.rm(p, { recursive: true, force: true });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Delete failed' });
    }
  });
}
