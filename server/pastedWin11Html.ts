import fsSync from 'node:fs';
import path from 'node:path';
import { injectKaliOperatorIntoWin11Html } from './kaliWin11Inject.ts';
import { injectTorBrowserIntoWin11Html } from './torWin11Inject.ts';

let cachedTemplateHtml: string | null = null;

function loadRawTemplate(): string {
  if (cachedTemplateHtml) return cachedTemplateHtml;
  const templatePath = path.join(
    process.cwd(),
    'public',
    'assets',
    'aistudio',
    'Paste_November_21__2026_-_1_27PM_37796569'
  );
  cachedTemplateHtml = fsSync.readFileSync(templatePath, 'utf8');
  return cachedTemplateHtml;
}

export function renderPastedWin11Html(opts: {
  isStandalone: boolean;
  liveServerOrigin: string;
  autoOpenApp?: 'cloudchrome' | 'turboc' | 'kali' | 'tor' | '';
}): string {
  let html = loadRawTemplate();

  // Remove hardcoded iframe script hash from static paste
  html = html.replace(/<script\s+src="\/_aistudio-iframe\.js[^"]*"\s*><\/script>/gi, '');

  // Inject real Kali Linux Operator & Tor Browser windows, desktop icons & controllers
  html = injectKaliOperatorIntoWin11Html(html);
  html = injectTorBrowserIntoWin11Html(html);

  if (!opts.isStandalone) {
    const headEnd = html.indexOf('</head>');
    if (headEnd >= 0) {
      html =
        html.slice(0, headEnd) +
        `<link rel="manifest" href="/manifest-pc.json" />\n<link rel="icon" type="image/png" href="/win11-192.png" />\n<link rel="apple-touch-icon" href="/win11-apple-180.png" />\n` +
        html.slice(headEnd);
    }
  }

  html = html.replace(
    /var\s+IS_STANDALONE\s*=\s*(?:true|false)\s*;/,
    `var IS_STANDALONE = ${opts.isStandalone ? 'true' : 'false'};`
  );

  html = html.replace(
    /var\s+LIVE_SERVER_ORIGIN\s*=\s*"[^"]*"\s*;/,
    `var LIVE_SERVER_ORIGIN = ${JSON.stringify(opts.liveServerOrigin)};`
  );

  if (opts.autoOpenApp) {
    const bodyEnd = html.lastIndexOf('</body>');
    if (bodyEnd >= 0) {
      html =
        html.slice(0, bodyEnd) +
        `<script>window.addEventListener('DOMContentLoaded',function(){setTimeout(function(){if(window.WinOS)WinOS.open(${JSON.stringify(
          opts.autoOpenApp
        )});},120);});</script>\n` +
        html.slice(bodyEnd);
    }
  }

  return html;
}
