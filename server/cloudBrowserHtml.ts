import { C_OFFLINE_ENGINE_JS } from './cEngine.ts';
import { renderExtraAppsWindowsHtml, WIN11_EXTRA_SCRIPT_JS } from './win11AppsHtml.ts';
import {
  WIN11_SVG_ICONS,
  WIN11_WALLPAPER_BLOOM_SVG,
  WIN11_WALLPAPER_CAPTURED_MOTION_SVG,
  WIN11_WALLPAPER_GLOW_SVG,
  WIN11_WALLPAPER_LIGHT_BLOOM_SVG,
} from './win11Icons.ts';

export interface CloudBrowserHtmlOptions {
  defaultMode?: 'pc' | 'browser';
  serverOrigin?: string;
  isLocalOfflineFile?: boolean;
}

function sizedIcon(key: string, px = 22): string {
  const svg = WIN11_SVG_ICONS[key] || WIN11_SVG_ICONS.appsStore;
  return svg
    .replace(/width="\d+"/g, `width="${px}"`)
    .replace(/height="\d+"/g, `height="${px}"`);
}

export function renderCloudBrowserHtml(opts: CloudBrowserHtmlOptions = {}): string {
  const defaultMode = opts.defaultMode === 'browser' ? 'browser' : 'pc';
  const serverOrigin = (opts.serverOrigin || '').replace(/"/g, '');
  const isLocalFile = Boolean(opts.isLocalOfflineFile);

  const cloudAppsPayload = [
    { name: 'Gmail', url: 'https://mail.google.com/', iconKey: 'gmail', icon: sizedIcon('gmail', 38) },
    { name: 'Google Drive', url: 'https://drive.google.com/', iconKey: 'drive', icon: sizedIcon('drive', 38) },
    { name: 'Google Docs', url: 'https://docs.google.com/', iconKey: 'docs', icon: sizedIcon('docs', 38) },
    { name: 'Google Photos', url: 'https://photos.google.com/', iconKey: 'photos', icon: sizedIcon('photos', 38) },
    { name: 'Google Maps', url: 'https://maps.google.com/', iconKey: 'maps', icon: sizedIcon('maps', 38) },
    { name: 'WhatsApp', url: 'https://web.whatsapp.com/', iconKey: 'whatsapp', icon: sizedIcon('whatsapp', 38) },
    { name: 'Spotify', url: 'https://open.spotify.com/', iconKey: 'spotify', icon: sizedIcon('spotify', 38) },
    { name: 'Google Meet', url: 'https://meet.google.com/', iconKey: 'meet', icon: sizedIcon('meet', 38) },
    { name: 'Google Keep', url: 'https://keep.google.com/', iconKey: 'keep', icon: sizedIcon('keep', 38) },
    { name: 'Play Store', url: 'https://play.google.com/store/apps', iconKey: 'playStore', icon: sizedIcon('playStore', 38) },
    { name: 'Calendar', url: 'https://calendar.google.com/', iconKey: 'calendar', icon: sizedIcon('calendar', 38) },
    { name: 'Google Flow', url: 'https://labs.google/fx', iconKey: 'sparkles', icon: sizedIcon('sparkles', 38) },
  ];

  const iconChoices = [
    { key: 'globe', label: 'Web', svg: sizedIcon('globe', 34) },
    { key: 'sparkles', label: 'AI / App', svg: sizedIcon('sparkles', 34) },
    { key: 'videoApp', label: 'Video', svg: sizedIcon('videoApp', 34) },
    { key: 'codeApp', label: 'Code', svg: sizedIcon('codeApp', 34) },
    { key: 'musicApp', label: 'Music', svg: sizedIcon('musicApp', 34) },
    { key: 'gamepadApp', label: 'Games', svg: sizedIcon('gamepadApp', 34) },
    { key: 'starApp', label: 'Star', svg: sizedIcon('starApp', 34) },
    { key: 'gmail', label: 'Mail', svg: sizedIcon('gmail', 34) },
    { key: 'drive', label: 'Drive', svg: sizedIcon('drive', 34) },
    { key: 'whatsapp', label: 'Chat', svg: sizedIcon('whatsapp', 34) },
    { key: 'photos', label: 'Photos', svg: sizedIcon('photos', 34) },
    { key: 'appsStore', label: 'Store', svg: sizedIcon('appsStore', 34) },
  ];

  const desktopIconMap: Record<string, string> = {};
  for (const c of iconChoices) {
    desktopIconMap[c.key] = sizedIcon(c.key, 42);
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
  <meta name="theme-color" content="#06142e" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Win11 PC" />
  ${
    isLocalFile
      ? ''
      : `<link rel="manifest" href="/manifest-pc.json" />
  <link rel="apple-touch-icon" href="/win11-apple-180.png" />
  <link rel="icon" type="image/png" href="/win11-192.png" />`
  }
  <title>Windows 11</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #020712;
      color: #ffffff;
      font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
    }

    .app-root {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* Authentic Windows 11 High-Res SVG & Mica Wallpapers */
    .wp-bloom {
      background-color: #040a18;
      background-image: url("${WIN11_WALLPAPER_BLOOM_SVG}");
      background-size: cover;
      background-position: center;
    }
    .wp-bloom-light {
      background-color: #bfdbfe;
      background-image: url("${WIN11_WALLPAPER_LIGHT_BLOOM_SVG}");
      background-size: cover;
      background-position: center;
    }
    .wp-captured {
      background-color: #140c2b;
      background-image: url("${WIN11_WALLPAPER_CAPTURED_MOTION_SVG}");
      background-size: cover;
      background-position: center;
    }
    .wp-glow {
      background-color: #0a1929;
      background-image: url("${WIN11_WALLPAPER_GLOW_SVG}");
      background-size: cover;
      background-position: center;
    }
    .wp-mica {
      background:
        radial-gradient(circle at 72% 28%, rgba(56, 189, 248, 0.28) 0%, transparent 48%),
        radial-gradient(circle at 28% 74%, rgba(37, 99, 235, 0.32) 0%, transparent 52%),
        linear-gradient(135deg, #060d20 0%, #0d1f47 100%);
    }
    .wp-sunset {
      background:
        radial-gradient(circle at 58% 36%, rgba(244, 63, 94, 0.25) 0%, transparent 48%),
        radial-gradient(circle at 30% 68%, rgba(245, 158, 11, 0.2) 0%, transparent 52%),
        linear-gradient(145deg, #130b1c 0%, #1c1642 55%, #070a14 100%);
    }
    .wp-dark {
      background: linear-gradient(160deg, #080c15 0%, #111827 65%, #030712 100%);
    }

    /* Screen Brightness & Night Light Overlays */
    .screen-brightness-veil {
      position: fixed;
      top: 0; right: 0; bottom: 0; left: 0;
      background: #000000;
      opacity: 0;
      pointer-events: none;
      z-index: 900;
    }
    .screen-nightlight-veil {
      position: fixed;
      top: 0; right: 0; bottom: 0; left: 0;
      background: rgba(255, 155, 60, 0.19);
      display: none;
      pointer-events: none;
      z-index: 899;
    }
    .screen-nightlight-veil.active { display: block; }

    /* ======================================================================
       FULL CLOUD CHROME TOP BAR
       ====================================================================== */
    .browser-topbar-group {
      flex-shrink: 0;
      background: #1c2230;
      border-bottom: 1px solid #2d3748;
      z-index: 30;
    }
    .app-root.pc-mode .browser-topbar-group { display: none; }
    .app-root.max-view .browser-topbar-group { display: none; }
    .app-root.max-view.peek-open .browser-topbar-group {
      display: block;
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      z-index: 90;
      box-shadow: 0 12px 32px rgba(0,0,0,0.8);
    }

    .max-handle {
      display: none;
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      z-index: 95;
      background: rgba(28, 34, 48, 0.9);
      border: 1px solid rgba(255,255,255,0.16);
      border-top: none;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 16px;
      border-radius: 0 0 8px 8px;
      cursor: pointer;
      opacity: 0.55;
    }
    .max-handle:hover { opacity: 1; color: #fff; }
    .app-root.max-view .max-handle { display: block; }
    .app-root.max-view.peek-open .max-handle { display: none; }

    .tab-strip {
      display: flex;
      align-items: center;
      background: #141822;
      border-bottom: 1px solid #262e40;
      padding: 5px 8px 0 8px;
      height: 36px;
      overflow-x: auto;
    }
    .tabs-wrap { display: flex; align-items: center; flex: 1; min-width: 0; overflow-x: auto; }
    .tab-item {
      display: flex;
      align-items: center;
      max-width: 195px;
      min-width: 100px;
      height: 30px;
      padding: 0 10px;
      margin-right: 4px;
      border-radius: 7px 7px 0 0;
      background: #1c2333;
      color: #94a3b8;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      border: 1px solid transparent;
      border-bottom: none;
      flex-shrink: 0;
    }
    .tab-item.active {
      background: #273043;
      color: #ffffff;
      border-color: #3a455e;
      font-weight: 600;
    }
    .tab-title { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: 6px; }
    .tab-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 14px;
      cursor: pointer;
      padding: 2px 5px;
      line-height: 1;
      border-radius: 4px;
    }
    .tab-close:hover { background: rgba(255,255,255,0.14); color: #fff; }
    .new-tab-btn {
      width: 26px;
      height: 26px;
      border-radius: 6px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #e2e8f0;
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      flex-shrink: 0;
      margin-right: 8px;
    }
    .top-actions { display: flex; align-items: center; flex-shrink: 0; }
    .pill-btn {
      padding: 4px 10px;
      margin-left: 5px;
      border-radius: 5px;
      background: rgba(255,255,255,0.07);
      border: 1px solid rgba(255,255,255,0.12);
      color: #f1f5f9;
      text-decoration: none;
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
    }
    .pill-btn:hover { background: rgba(255,255,255,0.14); color: #fff; }
    .pill-btn.win { background: #0067c0; border-color: #60cdff; color: #fff; }
    .pill-btn.win:hover { background: #0078d4; }
    .pill-btn.autosave-on { background: rgba(16, 185, 129, 0.16); border-color: rgba(52, 211, 153, 0.45); color: #a7f3d0; }
    .pill-btn.offline { background: rgba(239, 68, 68, 0.18); border-color: rgba(248, 113, 113, 0.5); color: #fecaca; }

    .nav-bar {
      display: flex;
      align-items: center;
      background: #273043;
      border-bottom: 1px solid #354159;
      padding: 5px 8px;
      height: 40px;
    }
    .nav-btn {
      min-width: 28px;
      height: 28px;
      margin-right: 4px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.1);
      background: rgba(15, 23, 42, 0.55);
      color: #e2e8f0;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      padding: 0 8px;
      flex-shrink: 0;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .nav-btn:hover { background: rgba(255,255,255,0.14); color: #fff; }
    .nav-btn.active { background: #0067c0; border-color: #60cdff; color: #fff; }
    .url-form { display: flex; flex: 1; min-width: 0; margin-right: 5px; }
    .url-inp {
      flex: 1;
      min-width: 0;
      height: 28px;
      padding: 0 11px;
      border-radius: 999px 0 0 999px;
      border: 1px solid rgba(255,255,255,0.14);
      background: #141923;
      color: #f8fafc;
      font-size: 12px;
      outline: none;
    }
    .url-inp:focus { border-color: #60cdff; }
    .go-btn {
      height: 28px;
      padding: 0 12px;
      border-radius: 0 999px 999px 0;
      border: 1px solid #0078d4;
      background: #0067c0;
      color: #fff;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
    }
    .sel-sm {
      height: 28px;
      margin-right: 4px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.12);
      background: #141923;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 600;
      padding: 0 6px;
      outline: none;
      flex-shrink: 0;
    }
    .bookmarks-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #1d2433;
      padding: 4px 8px;
      height: 31px;
      overflow-x: auto;
    }
    .bm-list { display: flex; align-items: center; overflow-x: auto; min-width: 0; }
    .bm-btn {
      padding: 4px 10px;
      margin-right: 5px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.11);
      background: rgba(255,255,255,0.06);
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
    }
    .bm-btn:hover { background: rgba(255,255,255,0.14); color: #fff; }
    .bm-btn.active { background: #0067c0; border-color: #60cdff; color: #fff; }
    .paste-box { display: flex; align-items: center; flex-shrink: 0; margin-left: 6px; }
    .paste-inp {
      width: 148px;
      height: 23px;
      padding: 0 8px;
      border-radius: 4px 0 0 4px;
      border: 1px solid rgba(255,255,255,0.14);
      background: #111622;
      color: #f1f5f9;
      font-size: 11px;
      outline: none;
    }
    .paste-btn {
      height: 23px;
      padding: 0 8px;
      border-radius: 0 4px 4px 0;
      border: 1px solid rgba(255,255,255,0.14);
      background: #334155;
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .browser-stage-host {
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      height: 100%;
      background: #050914;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    #remoteScreen {
      display: block;
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      background: #ffffff;
      cursor: default;
      outline: none;
      user-select: none;
    }
    .loading-banner {
      position: absolute;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(20, 26, 39, 0.94);
      border: 1px solid rgba(96, 205, 255, 0.4);
      color: #e2e8f0;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      z-index: 20;
      pointer-events: none;
    }
    .download-toast {
      position: absolute;
      bottom: 14px;
      right: 14px;
      background: #1c2230;
      border: 1px solid #60cdff;
      color: #f8fafc;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 12px;
      z-index: 30;
      display: none;
      box-shadow: 0 12px 30px rgba(0,0,0,0.6);
    }
    .download-toast a { color: #60cdff; font-weight: 600; margin-left: 8px; }

    /* ======================================================================
       AUTHENTIC WINDOWS 11 DESKTOP, BIGGER NORMAL ICONS & MICA WINDOWS
       ====================================================================== */
    .win-desktop {
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      height: 100%;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .app-root.pc-mode .win-desktop { display: flex; }

    .win-workspace {
      position: relative;
      flex: 1;
      min-height: 0;
      width: 100%;
      overflow: hidden;
      z-index: 2;
    }

    #wpLiveCanvas, #wpVideoLoop {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      z-index: 0;
      display: none;
    }

    /* Stylish Windows 11 Desktop Icons (42px Normal Default + Compact/Large) */
    .win-icons-grid {
      position: absolute;
      top: 12px;
      left: 12px;
      bottom: 12px;
      display: grid;
      grid-template-rows: repeat(6, 86px);
      grid-auto-flow: column;
      grid-auto-columns: 86px;
      grid-gap: 6px 8px;
      z-index: 5;
    }
    .win-icons-grid.icons-sm {
      grid-template-rows: repeat(7, 74px);
      grid-auto-columns: 76px;
      grid-gap: 4px 6px;
    }
    .win-icons-grid.icons-lg {
      grid-template-rows: repeat(5, 104px);
      grid-auto-columns: 102px;
      grid-gap: 8px 10px;
    }
    .w-icon {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      padding: 6px 4px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: #ffffff;
      cursor: pointer;
      text-align: center;
      text-decoration: none;
      transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
    }
    .w-icon:hover {
      background: rgba(255, 255, 255, 0.13);
      border-color: rgba(255, 255, 255, 0.22);
      transform: translateY(-1px);
    }
    .w-icon:active { background: rgba(255, 255, 255, 0.2); transform: translateY(0); }
    .w-ico-svg {
      width: 42px;
      height: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 5px;
      filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.65));
    }
    .w-ico-svg svg { width: 42px; height: 42px; }
    .w-ico-svg img { width: 38px; height: 38px; border-radius: 8px; object-fit: contain; background: rgba(15,23,42,0.45); padding: 2px; }
    .win-icons-grid.icons-sm .w-ico-svg { width: 34px; height: 34px; }
    .win-icons-grid.icons-sm .w-ico-svg svg { width: 34px; height: 34px; }
    .win-icons-grid.icons-sm .w-ico-svg img { width: 32px; height: 32px; }
    .win-icons-grid.icons-lg .w-ico-svg { width: 52px; height: 52px; }
    .win-icons-grid.icons-lg .w-ico-svg svg { width: 52px; height: 52px; }
    .win-icons-grid.icons-lg .w-ico-svg img { width: 48px; height: 48px; }
    .w-lbl {
      font-size: 11.5px;
      font-weight: 400;
      color: #ffffff;
      text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 9px rgba(0,0,0,0.9);
      line-height: 1.2;
      max-width: 82px;
      word-break: break-word;
    }

    /* Authentic Windows 11 Rounded Mica Windows */
    .pc-win {
      position: absolute;
      background: #202020;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      box-shadow: 0 22px 60px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(0,0,0,0.4);
      display: none;
      flex-direction: column;
      overflow: hidden;
      min-width: 320px;
      min-height: 220px;
    }
    .pc-win.open { display: flex; }
    .pc-win.maximized {
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      border-radius: 0;
      border: none;
    }
    #win-chrome.chrome-hide-bar .tab-strip,
    #win-chrome.chrome-hide-bar .nav-bar { display: none !important; }
    .win-showbar-pill {
      display: none;
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      z-index: 40;
      background: rgba(20, 26, 38, 0.88);
      border: 1px solid rgba(96, 205, 255, 0.45);
      border-top: none;
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 14px;
      border-radius: 0 0 8px 8px;
      cursor: pointer;
      opacity: 0.48;
    }
    .win-showbar-pill:hover { opacity: 1; color: #ffffff; background: #1e293b; }
    #win-chrome.chrome-hide-bar .win-showbar-pill { display: block; }
    .win-titlebar {
      height: 34px;
      background: #1f2430;
      border-bottom: 1px solid rgba(255,255,255,0.07);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0 0 12px;
      cursor: move;
      flex-shrink: 0;
      user-select: none;
    }
    .pc-win.focused .win-titlebar { background: #252b3b; }
    .win-title-left { display: flex; align-items: center; min-width: 0; flex: 1; }
    .win-title-ico { display: inline-flex; align-items: center; margin-right: 8px; flex-shrink: 0; }
    .win-title {
      font-size: 12px;
      font-weight: 500;
      color: #f3f4f6;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .win-ctrls { display: flex; align-items: stretch; height: 100%; flex-shrink: 0; }
    .win-btn {
      width: 44px;
      height: 100%;
      border: none;
      background: transparent;
      color: #e5e7eb;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .win-btn:hover { background: rgba(255,255,255,0.09); color: #fff; }
    .win-btn.cls:hover { background: #c42b1c; color: #fff; }
    .win-content {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #191d26;
    }

    /* Authentic Windows 11 Taskbar (50px Centered Glass) */
    .win-taskbar {
      position: relative;
      height: 50px;
      background: rgba(22, 27, 38, 0.86);
      backdrop-filter: blur(28px);
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0 0 10px;
      flex-shrink: 0;
      z-index: 70;
      user-select: none;
    }
    .app-root.max-view.pc-mode .win-taskbar { display: none; }
    .app-root.max-view.pc-mode.peek-open .win-taskbar {
      display: flex;
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
    }
    .tb-left { display: flex; align-items: center; min-width: 0; }
    .tb-center {
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 1;
      min-width: 0;
      overflow-x: auto;
      padding: 0 8px;
    }
    .tb-right { display: flex; align-items: center; flex-shrink: 0; }
    .tb-app-btn {
      position: relative;
      width: 42px;
      height: 42px;
      margin: 0 3px;
      border-radius: 5px;
      border: 1px solid transparent;
      background: transparent;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      flex-shrink: 0;
    }
    .tb-app-btn img {
      width: 22px;
      height: 22px;
      border-radius: 5px;
      object-fit: contain;
    }
    .tb-app-btn:hover {
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(255, 255, 255, 0.07);
    }
    .tb-app-btn.running::after {
      content: "";
      position: absolute;
      bottom: 2px;
      left: 50%;
      transform: translateX(-50%);
      width: 6px;
      height: 3px;
      border-radius: 2px;
      background: #94a3b8;
    }
    .tb-app-btn.focused {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.09);
    }
    .tb-app-btn.focused::after {
      content: "";
      position: absolute;
      bottom: 2px;
      left: 50%;
      transform: translateX(-50%);
      width: 16px;
      height: 3px;
      border-radius: 2px;
      background: #60cdff;
    }
    .tb-search-pill {
      display: flex;
      align-items: center;
      width: 195px;
      height: 33px;
      padding: 0 12px;
      margin: 0 5px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.13);
      background: rgba(255,255,255,0.08);
    }
    .tb-search-pill input {
      flex: 1;
      min-width: 0;
      background: transparent;
      border: none;
      color: #f8fafc;
      font-size: 12px;
      outline: none;
      margin-left: 7px;
    }
    .tb-search-pill input::placeholder { color: #cbd5e1; }
    .tb-tray-group {
      display: inline-flex;
      align-items: center;
      padding: 6px 9px;
      border-radius: 5px;
      margin-left: 4px;
      border: 1px solid transparent;
      background: transparent;
      color: #f8fafc;
      cursor: pointer;
    }
    .tb-tray-group:hover, .tb-tray-group.active {
      background: rgba(255,255,255,0.09);
      border-color: rgba(255,255,255,0.08);
    }
    .tb-tray-ico { display: inline-flex; align-items: center; margin: 0 4px; }
    .tb-bat-pct { font-size: 11px; font-weight: 600; color: #e2e8f0; margin-left: 3px; font-variant-numeric: tabular-nums; }
    .tb-clock {
      text-align: right;
      font-size: 11px;
      line-height: 1.28;
      padding: 5px 9px;
      border-radius: 5px;
      color: #f8fafc;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      cursor: pointer;
      border: 1px solid transparent;
      background: transparent;
    }
    .tb-clock:hover, .tb-clock.active { background: rgba(255,255,255,0.09); }
    .show-desktop-sliver {
      width: 9px;
      height: 50px;
      border-left: 1px solid rgba(255,255,255,0.12);
      background: transparent;
      border-top: none;
      border-right: none;
      border-bottom: none;
      cursor: pointer;
    }
    .show-desktop-sliver:hover { background: rgba(255,255,255,0.16); }

    /* Quick Settings Flyout (Wi-Fi, Bluetooth, Night Light, Brightness, Volume, Battery) */
    .win-flyout {
      position: absolute;
      bottom: 58px;
      right: 12px;
      width: 348px;
      max-width: 94vw;
      background: rgba(28, 34, 48, 0.96);
      backdrop-filter: blur(32px);
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 8px;
      box-shadow: 0 22px 60px rgba(0,0,0,0.85);
      z-index: 99;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .win-flyout.open { display: flex; }
    .qs-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      grid-gap: 8px;
      padding: 14px;
    }
    .qs-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 64px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.1);
      background: rgba(255,255,255,0.06);
      color: #e2e8f0;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      padding: 6px;
    }
    .qs-tile:hover { background: rgba(255,255,255,0.11); }
    .qs-tile.on { background: #4cc2ff; border-color: #60cdff; color: #041020; font-weight: 600; }
    .qs-tile.on svg { stroke: #041020; }
    .qs-sliders { padding: 4px 16px 14px 16px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .qs-slider-row { display: flex; align-items: center; margin-top: 10px; }
    .qs-slider-row input[type="range"] { flex: 1; margin-left: 10px; accent-color: #60cdff; cursor: pointer; }
    .qs-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background: rgba(17, 21, 31, 0.85);
      font-size: 12px;
      color: #cbd5e1;
    }

    /* Calendar Flyout */
    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      grid-gap: 4px;
      padding: 10px 14px 14px 14px;
      text-align: center;
      font-size: 12px;
    }
    .cal-dow { color: #94a3b8; font-size: 11px; font-weight: 600; padding-bottom: 4px; }
    .cal-day { padding: 6px 0; border-radius: 50%; color: #e2e8f0; }
    .cal-day.today { background: #60cdff; color: #051020; font-weight: 700; }
    .cal-day.muted { color: #475569; }

    /* Desktop Right-Click Context Menu */
    .ctx-menu {
      position: fixed;
      width: 225px;
      background: rgba(30, 35, 48, 0.97);
      backdrop-filter: blur(24px);
      border: 1px solid rgba(255,255,255,0.15);
      border-radius: 7px;
      box-shadow: 0 16px 40px rgba(0,0,0,0.8);
      padding: 5px;
      z-index: 180;
      display: none;
      flex-direction: column;
    }
    .ctx-menu.open { display: flex; }
    .ctx-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 7px 11px;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: #f1f5f9;
      font-size: 12px;
      text-align: left;
      cursor: pointer;
    }
    .ctx-item:hover { background: rgba(255,255,255,0.1); color: #fff; }
    .ctx-sep { height: 1px; background: rgba(255,255,255,0.09); margin: 4px 6px; }

    /* Add Desktop Icon Modal */
    .win-modal-backdrop {
      position: fixed;
      top: 0; right: 0; bottom: 0; left: 0;
      background: rgba(0, 0, 0, 0.65);
      z-index: 190;
      display: none;
      align-items: center;
      justify-content: center;
    }
    .win-modal-backdrop.open { display: flex; }
    .win-modal-card {
      width: 450px;
      max-width: 94vw;
      background: #202532;
      border: 1px solid rgba(255,255,255,0.16);
      border-radius: 8px;
      box-shadow: 0 24px 64px rgba(0,0,0,0.85);
      overflow: hidden;
    }
    .ico-pick-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      grid-gap: 6px;
      margin-top: 6px;
    }
    .ico-pick-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 7px 4px;
      border-radius: 6px;
      border: 1px solid rgba(255,255,255,0.1);
      background: #161a24;
      color: #cbd5e1;
      font-size: 10px;
      cursor: pointer;
    }
    .ico-pick-btn.selected { border-color: #60cdff; background: rgba(96,205,255,0.16); color: #fff; }

    /* Authentic Windows 11 Start Menu */
    .start-menu {
      position: absolute;
      bottom: 58px;
      left: 50%;
      transform: translateX(-50%);
      width: 620px;
      max-width: 96vw;
      max-height: 78vh;
      background: rgba(28, 34, 48, 0.95);
      backdrop-filter: blur(32px);
      border: 1px solid rgba(255, 255, 255, 0.13);
      border-radius: 8px;
      box-shadow: 0 24px 72px rgba(0, 0, 0, 0.85);
      z-index: 98;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .start-menu.open { display: flex; }
    .start-head { padding: 20px 26px 12px 26px; }
    .start-search-wrap {
      display: flex;
      align-items: center;
      height: 36px;
      padding: 0 14px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.14);
      border-bottom: 2px solid #60cdff;
      background: #141822;
    }
    .start-search-wrap input {
      flex: 1;
      background: transparent;
      border: none;
      color: #fff;
      font-size: 13px;
      outline: none;
      margin-left: 9px;
    }
    .start-body { flex: 1; overflow-y: auto; padding: 6px 26px 18px 26px; }
    .start-sec-lbl {
      font-size: 13px;
      font-weight: 600;
      color: #ffffff;
      margin: 8px 0 12px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .start-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      grid-gap: 6px;
    }
    @media (max-width: 580px) { .start-grid { grid-template-columns: repeat(4, 1fr); } }
    .start-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 10px 4px;
      border-radius: 5px;
      border: none;
      background: transparent;
      color: #f8fafc;
      cursor: pointer;
      text-decoration: none;
      text-align: center;
    }
    .start-tile:hover { background: rgba(255,255,255,0.08); }
    .start-tile-ico {
      width: 38px;
      height: 38px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 6px;
    }
    .start-tile-lbl { font-size: 11px; color: #f1f5f9; line-height: 1.2; }
    .start-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 26px;
      background: rgba(18, 22, 32, 0.85);
      border-top: 1px solid rgba(255,255,255,0.08);
      font-size: 12px;
    }
    .user-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #60cdff, #0078d4);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-right: 10px;
    }

    /* Windows 11 Explorer Drives & Settings Sidebar */
    .win-split {
      flex: 1;
      min-height: 0;
      display: flex;
      overflow: hidden;
    }
    .win-sidebar {
      width: 192px;
      flex-shrink: 0;
      background: #161922;
      border-right: 1px solid rgba(255,255,255,0.07);
      padding: 10px 8px;
      overflow-y: auto;
    }
    .win-side-btn {
      display: flex;
      align-items: center;
      width: 100%;
      padding: 8px 10px;
      margin-bottom: 3px;
      border-radius: 5px;
      border: none;
      background: transparent;
      color: #cbd5e1;
      font-size: 12px;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
    }
    .win-side-btn:hover { background: rgba(255,255,255,0.07); color: #fff; }
    .win-side-btn.active { background: rgba(96, 205, 255, 0.14); color: #60cdff; font-weight: 600; }
    .set-tab-pane { display: none; }
    .set-tab-pane.active { display: block; }

    .drive-cards {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-gap: 10px;
      margin-bottom: 14px;
    }
    .drive-card {
      background: #222836;
      border: 1px solid rgba(255,255,255,0.09);
      border-radius: 6px;
      padding: 10px 12px;
      cursor: pointer;
    }
    .drive-card:hover { border-color: #60cdff; }
    .drive-bar-bg {
      height: 6px;
      background: #111622;
      border-radius: 3px;
      overflow: hidden;
      margin: 6px 0 4px 0;
    }
    .drive-bar-fill { height: 100%; background: #0078d4; }

    /* Shared App Panes */
    .pc-toolbar {
      display: flex;
      align-items: center;
      padding: 6px 10px;
      background: #202532;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      flex-shrink: 0;
      overflow-x: auto;
    }
    .pc-scroll { flex: 1; overflow-y: auto; padding: 14px; }
    .file-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 10px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.06);
      background: #202532;
      margin-bottom: 4px;
      font-size: 12px;
    }
    .file-row:hover { border-color: #60cdff; background: #272e3e; }
    .code-area {
      flex: 1;
      width: 100%;
      background: #12151e;
      color: #f1f5f9;
      border: none;
      padding: 12px 14px;
      font-family: Consolas, "JetBrains Mono", monospace;
      font-size: 13px;
      line-height: 1.5;
      resize: none;
      outline: none;
    }
    .term-out {
      flex: 1;
      padding: 10px 14px;
      background: #0c0f16;
      color: #e2e8f0;
      font-family: Consolas, monospace;
      font-size: 12px;
      line-height: 1.45;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .term-inp-row {
      display: flex;
      align-items: center;
      padding: 8px 12px;
      background: #141822;
      border-top: 1px solid rgba(255,255,255,0.08);
      flex-shrink: 0;
    }
    .term-prompt { color: #60cdff; font-family: monospace; font-size: 12px; font-weight: 700; margin-right: 8px; white-space: nowrap; }
    .term-inp { flex: 1; background: transparent; border: none; color: #4ade80; font-family: monospace; font-size: 13px; outline: none; }

    .cb-apps-grid { display: grid; grid-template-columns: repeat(4, 1fr); grid-gap: 10px; }
    @media (max-width: 560px) { .cb-apps-grid { grid-template-columns: repeat(3, 1fr); } }
    .cb-app-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 12px 6px;
      border-radius: 6px;
      background: #222836;
      border: 1px solid rgba(255,255,255,0.08);
      color: #f8fafc;
      text-decoration: none;
      cursor: pointer;
      text-align: center;
    }
    .cb-app-card:hover { background: #2b3245; border-color: #60cdff; }

    .calc-grid { display: grid; grid-template-columns: repeat(4, 1fr); grid-gap: 4px; padding: 8px; background: #191d26; }
    .calc-key {
      height: 46px;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.07);
      background: #272c38;
      color: #f8fafc;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
    }
    .calc-key:hover { background: #32394a; }
    .calc-key.eq { background: #4cc2ff; color: #050b18; border-color: #60cdff; font-weight: 700; }

    .hub-drawer {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 365px;
      max-width: 94vw;
      background: #1c2230;
      border-left: 1px solid rgba(255,255,255,0.14);
      z-index: 120;
      display: none;
      flex-direction: column;
      box-shadow: -16px 0 48px rgba(0,0,0,0.75);
    }
    .hub-drawer.open { display: flex; }
    .hub-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: #242b3d;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .hub-body { flex: 1; overflow-y: auto; padding: 12px 14px; }
    .hub-card {
      background: #222938;
      border: 1px solid rgba(255,255,255,0.09);
      border-radius: 7px;
      padding: 12px;
      margin-bottom: 12px;
    }
    .hub-sec-title { font-size: 13px; font-weight: 600; color: #60cdff; margin-bottom: 8px; }
    .hist-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      border-radius: 5px;
      background: #161b26;
      border: 1px solid rgba(255,255,255,0.07);
      margin-bottom: 5px;
      cursor: pointer;
    }
    .hist-item:hover { border-color: #60cdff; }
    .hist-meta { min-width: 0; flex: 1; margin-right: 8px; }
    .hist-title { font-size: 12px; font-weight: 500; color: #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hist-url { font-size: 10px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .about-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      font-size: 12px;
    }
    .about-lbl { color: #94a3b8; }
    .about-val { color: #f8fafc; font-weight: 500; }

    /* Authentic Windows 11 Lock Screen with Password Support */
    .win-lock {
      position: fixed;
      top: 0; right: 0; bottom: 0; left: 0;
      z-index: 200;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background-color: #040a18;
      background-image: url("${WIN11_WALLPAPER_BLOOM_SVG}");
      background-size: cover;
      background-position: center;
      color: #fff;
      text-align: center;
    }
    .win-lock.open { display: flex; }
    .lock-backdrop-blur {
      position: absolute;
      top: 0; right: 0; bottom: 0; left: 0;
      background: rgba(4, 10, 24, 0.42);
      backdrop-filter: blur(20px);
    }
    .lock-inner { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; }
    .win-toast {
      position: fixed;
      bottom: 62px;
      right: 16px;
      background: rgba(24, 30, 44, 0.96);
      border: 1px solid #60cdff;
      color: #f8fafc;
      padding: 9px 14px;
      border-radius: 7px;
      font-size: 12px;
      z-index: 250;
      display: none;
      box-shadow: 0 12px 30px rgba(0,0,0,0.65);
    }
  </style>
</head>
<body>
  <div class="screen-nightlight-veil" id="nightLightVeil"></div>
  <div class="screen-brightness-veil" id="brightnessVeil"></div>
  <div class="win-toast" id="winToast"></div>

  <div class="app-root ${defaultMode === 'pc' ? 'pc-mode' : ''}" id="appRoot">
    <button class="max-handle" id="btnShowPeek" type="button">Show Search Bar</button>

    <!-- FULL CLOUD CHROME TOP BAR -->
    <div class="browser-topbar-group" id="browserTopChrome">
      <div class="tab-strip">
        <div class="tabs-wrap" id="tabsWrap"></div>
        <button class="new-tab-btn" id="btnNewTab" title="New Tab" type="button">+</button>
        <div class="top-actions">
          <button class="pill-btn autosave-on" id="btnAutoSave" type="button">Auto-Save: ON</button>
          <button class="pill-btn" id="btnHub" type="button">Hub &amp; History</button>
          <button class="pill-btn win" id="btnEnterPc" type="button">Windows 11 Desktop</button>
          <button class="pill-btn normal-url-launch" data-normal-key="youtube" data-normal-name="YouTube" data-normal-url="https://www.youtube.com/" type="button" style="background:#dc2626;border-color:#ef4444;color:#fff;">YouTube (Chromebook)</button>
        </div>
      </div>

      <div class="nav-bar">
        <button class="nav-btn" id="btnBack" title="Back" type="button">&lt;</button>
        <button class="nav-btn" id="btnFwd" title="Forward" type="button">&gt;</button>
        <button class="nav-btn" id="btnReload" title="Reload" type="button">Reload</button>
        <form class="url-form" id="urlForm">
          <input class="url-inp" id="urlInput" type="text" placeholder="Type URL (google.com, labs.google/fx, meta.ai) or Google Search..." />
          <button class="go-btn" type="submit">Go</button>
        </form>
        <button class="nav-btn" id="btnPinCurrent" title="Pin to Bookmarks" type="button">Pin</button>
        <select class="sel-sm" id="selQuality" title="Stream FPS vs Quality">
          <option value="fast">Fast FPS</option>
          <option value="balanced" selected>Balanced</option>
          <option value="hd">HD Crisp</option>
        </select>
        <button class="nav-btn" id="btnMaxView" title="Hide Search Bar (Full View, F9)" type="button">Hide Search Bar</button>
        <button class="nav-btn" id="btnFullscreen" title="Fullscreen" type="button">Fullscreen</button>
      </div>

      <div class="bookmarks-bar">
        <div class="bm-list" id="bmList"></div>
        <div class="paste-box">
          <input class="paste-inp" id="pasteInput" type="text" placeholder="Type text into page..." />
          <button class="paste-btn" id="btnSendText" type="button">Send</button>
        </div>
      </div>
    </div>

    <!-- BROWSER LIVE CANVAS HOST -->
    <div id="browserFullSlot" style="flex:1;min-height:0;display:flex;flex-direction:column;">
      <div class="browser-stage-host" id="browserStageHost">
        <div class="loading-banner" id="connBanner">Cloud Chrome Ready</div>
        <canvas id="remoteScreen" width="1280" height="720" tabindex="0"></canvas>
        <div class="download-toast" id="dlToast">
          <span id="dlName">Downloaded</span>
          <a id="dlLink" href="#" download>Save to Chromebook</a>
        </div>
      </div>
    </div>

    <!-- ==================================================================
         WINDOWS 11 DESKTOP ENVIRONMENT (DIRECT DESKTOP BOOT, 42PX ICONS)
         ================================================================== -->
    <div class="win-desktop wp-bloom" id="winDesktop">
      <canvas id="wpLiveCanvas"></canvas>
      <video id="wpVideoLoop" autoplay loop muted playsinline></video>
      <div class="win-workspace" id="winWorkspace">
        <!-- Stylish Authentic Desktop Icons (42px Normal Windows 11 Size) -->
        <div class="win-icons-grid" id="winIconsGrid">
          <button class="w-icon" data-open-win="win-files" type="button">
            <div class="w-ico-svg">${sizedIcon('thisPc', 42)}</div>
            <span class="w-lbl">This PC</span>
          </button>

          <button class="w-icon" data-open-win="win-recycle" type="button">
            <div class="w-ico-svg">${sizedIcon('recycleBin', 42)}</div>
            <span class="w-lbl">Recycle Bin</span>
          </button>

          <button class="w-icon" data-open-win="win-chrome" type="button">
            <div class="w-ico-svg">${sizedIcon('cloudChrome', 42)}</div>
            <span class="w-lbl">Cloud Chrome</span>
          </button>

          <!-- ONLY YouTube Opens in Normal Original Chromebook Browser (Single Tab Reuse) -->
          <button class="w-icon normal-url-launch" data-normal-key="youtube" data-normal-name="YouTube" data-normal-url="https://www.youtube.com/" type="button" title="YouTube opens directly in your normal Chromebook browser">
            <div class="w-ico-svg">${sizedIcon('youtube', 42)}</div>
            <span class="w-lbl">YouTube</span>
          </button>

          <button class="w-icon" data-open-win="win-c-ide" type="button" title="Turbo C++ 3.0 IDE (Offline &amp; Online C/C++)">
            <div class="w-ico-svg">${sizedIcon('turboC', 42)}</div>
            <span class="w-lbl">Turbo C++</span>
          </button>

          <button class="w-icon" data-open-win="win-apps" type="button">
            <div class="w-ico-svg">${sizedIcon('appsStore', 42)}</div>
            <span class="w-lbl">Cloud Apps</span>
          </button>

          <button class="w-icon" data-open-win="win-editor" type="button">
            <div class="w-ico-svg">${sizedIcon('notepad', 42)}</div>
            <span class="w-lbl">Notepad</span>
          </button>

          <button class="w-icon" data-open-win="win-notes" type="button">
            <div class="w-ico-svg">${sizedIcon('stickyNotes', 42)}</div>
            <span class="w-lbl">Sticky Notes</span>
          </button>

          <button class="w-icon" data-open-win="win-term" type="button">
            <div class="w-ico-svg">${sizedIcon('terminal', 42)}</div>
            <span class="w-lbl">Terminal</span>
          </button>

          <button class="w-icon" data-open-win="win-calc" type="button">
            <div class="w-ico-svg">${sizedIcon('calculator', 42)}</div>
            <span class="w-lbl">Calculator</span>
          </button>

          <button class="w-icon" data-open-win="win-paint" type="button">
            <div class="w-ico-svg">${sizedIcon('paint', 42)}</div>
            <span class="w-lbl">Paint</span>
          </button>

          <button class="w-icon" data-open-win="win-clock" type="button">
            <div class="w-ico-svg">${sizedIcon('winClockApp', 42)}</div>
            <span class="w-lbl">Clock &amp; Timer</span>
          </button>

          <button class="w-icon" data-open-win="win-taskmgr" type="button">
            <div class="w-ico-svg">${sizedIcon('taskMgr', 42)}</div>
            <span class="w-lbl">Task Manager</span>
          </button>

          <button class="w-icon cloud-url-launch" data-cloud-url="https://mail.google.com/" type="button">
            <div class="w-ico-svg">${sizedIcon('gmail', 42)}</div>
            <span class="w-lbl">Gmail</span>
          </button>

          <button class="w-icon cloud-url-launch" data-cloud-url="https://web.whatsapp.com/" type="button">
            <div class="w-ico-svg">${sizedIcon('whatsapp', 42)}</div>
            <span class="w-lbl">WhatsApp</span>
          </button>

          <button class="w-icon" data-open-win="win-settings" type="button">
            <div class="w-ico-svg">${sizedIcon('settings', 42)}</div>
            <span class="w-lbl">Settings</span>
          </button>

          <button class="w-icon" id="btnDesktopAddIcon" type="button">
            <div class="w-ico-svg">${sizedIcon('addShortcut', 42)}</div>
            <span class="w-lbl">New Icon</span>
          </button>
        </div>

        <!-- WINDOW 1: CLOUD CHROME (Starts Closed on Direct Desktop Boot!) -->
        <div class="pc-win" id="win-chrome" data-title="Cloud Chrome" style="top:18px;left:160px;width:82%;height:87%;z-index:22;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('cloudChrome', 16)}</span>
              <span class="win-title" id="winChromeTitle">Google Chrome (Cloud Server)</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn" id="btnExpandBrowser" title="Full Browser Mode" type="button">⤢</button>
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="tab-strip" style="height:32px;padding:3px 6px 0 6px;">
              <div class="tabs-wrap" id="winTabsWrap"></div>
              <button class="new-tab-btn" id="winNewTab" type="button" style="width:24px;height:24px;font-size:15px;">+</button>
            </div>
            <div class="nav-bar" style="height:38px;padding:4px 6px;">
              <button class="nav-btn" id="wBtnBack" type="button">&lt;</button>
              <button class="nav-btn" id="wBtnFwd" type="button">&gt;</button>
              <button class="nav-btn" id="wBtnReload" type="button">↻</button>
              <form class="url-form" id="wUrlForm">
                <input class="url-inp" id="wUrlInput" type="text" placeholder="Search Google or type a URL..." />
                <button class="go-btn" type="submit">Go</button>
              </form>
              <button class="nav-btn" id="wBtnPin" title="Pin Bookmark" type="button">Pin</button>
              <button class="nav-btn" id="btnPinTabToDesktop" title="Install Page as Desktop App" type="button">+ App</button>
              <button class="nav-btn" id="wBtnHideBar" title="Hide Search Bar &amp; Tabs (Full View)" type="button">Hide Bar</button>
              <button class="nav-btn" id="wBtnMaxScreen" title="Full View Up To Top Edge (F9)" type="button">Full View</button>
            </div>
            <div id="winBrowserSlot" style="position:relative;flex:1;min-height:0;display:flex;flex-direction:column;">
              <button class="win-showbar-pill" id="wBtnShowBar" type="button">Show Search Bar</button>
            </div>
          </div>
        </div>

        <!-- WINDOW 2: CLOUD APPS STORE & CUSTOM SHORTCUTS -->
        <div class="pc-win" id="win-apps" data-title="Cloud Apps" style="top:46px;left:180px;width:680px;max-width:94vw;height:500px;max-height:84vh;z-index:20;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('appsStore', 16)}</span>
              <span class="win-title">Apps Store (Opens in Cloud Chrome)</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar" style="justify-content:space-between;">
              <span style="font-size:12px;color:#cbd5e1;">Only YouTube opens in normal browser — all other apps run in Cloud Chrome.</span>
              <div style="display:flex;align-items:center;">
                <button class="bm-btn active" id="btnAppsAddDesktop" type="button">+ Add Desktop Icon</button>
                <label class="bm-btn" style="cursor:pointer;margin-right:0;">
                  Open File <input id="cbLocalFileInp" type="file" style="display:none;" />
                </label>
              </div>
            </div>
            <div class="pc-scroll">
              <div class="cb-apps-grid" id="cbAppsGrid"></div>
              <div id="cbLocalPreview" style="font-size:12px;color:#94a3b8;margin-top:10px;"></div>
            </div>
          </div>
        </div>

        <!-- WINDOW 3: FILE EXPLORER (THIS PC) -->
        <div class="pc-win" id="win-files" data-title="File Explorer" style="top:54px;left:150px;width:740px;max-width:94vw;height:470px;max-height:82vh;z-index:19;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('explorer', 16)}</span>
              <span class="win-title">File Explorer — This PC</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar">
              <button class="bm-btn" id="fmUpBtn" type="button">Up</button>
              <button class="bm-btn fm-jump" data-dir="/app/applet" type="button">Local Disk (C:)</button>
              <button class="bm-btn fm-jump" data-dir="/app/applet/.work/.virtual_phone/files" type="button">Downloads</button>
              <button class="bm-btn fm-jump" data-dir="/app/applet/outputs" type="button">Videos</button>
              <span id="fmCwdLbl" style="font-size:11px;color:#94a3b8;font-family:monospace;margin-left:8px;">This PC</span>
            </div>
            <div class="win-split">
              <div class="win-sidebar">
                <button class="win-side-btn active fm-jump" data-dir="/app/applet" type="button">This PC (C:)</button>
                <button class="win-side-btn fm-jump" data-dir="/app/applet/.work/.virtual_phone/files" type="button">Downloads</button>
                <button class="win-side-btn fm-jump" data-dir="/app/applet/outputs" type="button">Videos</button>
                <button class="win-side-btn fm-jump" data-dir="/tmp" type="button">Temp Folder</button>
              </div>
              <div class="pc-scroll">
                <div class="drive-cards">
                  <div class="drive-card fm-jump" data-dir="/app/applet">
                    <div style="font-size:12px;font-weight:600;">Local Disk (C:)</div>
                    <div class="drive-bar-bg"><div class="drive-bar-fill" style="width:24%;"></div></div>
                    <div style="font-size:10px;color:#94a3b8;">Cloud Workstation Root</div>
                  </div>
                  <div class="drive-card fm-jump" data-dir="/app/applet/.work/.virtual_phone/files">
                    <div style="font-size:12px;font-weight:600;">Downloads (D:)</div>
                    <div class="drive-bar-bg"><div class="drive-bar-fill" style="width:14%;background:#38bdf8;"></div></div>
                    <div style="font-size:10px;color:#94a3b8;">Saved Browser Downloads</div>
                  </div>
                </div>
                <div id="fmList"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- WINDOW 4: RECYCLE BIN -->
        <div class="pc-win" id="win-recycle" data-title="Recycle Bin" style="top:84px;left:220px;width:540px;max-width:92vw;height:380px;max-height:78vh;z-index:18;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('recycleBin', 16)}</span>
              <span class="win-title">Recycle Bin</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar" style="justify-content:space-between;">
              <span style="font-size:12px;color:#cbd5e1;">Deleted custom shortcuts</span>
              <button class="bm-btn" id="btnEmptyRecycle" type="button" style="margin-right:0;">Empty Recycle Bin</button>
            </div>
            <div class="pc-scroll" id="recycleList"></div>
          </div>
        </div>

        <!-- WINDOW 5: NOTEPAD -->
        <div class="pc-win" id="win-editor" data-title="Notepad" style="top:72px;left:195px;width:680px;max-width:92vw;height:440px;max-height:80vh;z-index:17;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('notepad', 16)}</span>
              <span class="win-title">Notepad</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar">
              <input class="url-inp" id="edPathInp" type="text" value="/app/applet/.work/notes.txt" style="border-radius:5px;margin-right:6px;" />
              <button class="bm-btn" id="edLoadBtn" type="button">Open</button>
              <button class="bm-btn active" id="edSaveBtn" type="button">Save</button>
              <button class="bm-btn" id="edRunBtn" type="button" style="background:#16a34a;color:#fff;border-color:#22c55e;">Run Script</button>
            </div>
            <textarea class="code-area" id="edText" placeholder="Write notes here — saved offline automatically on Chromebook &amp; server."></textarea>
            <div id="edOutput" style="height:76px;background:#0c0f16;border-top:1px solid rgba(255,255,255,0.08);padding:7px 10px;font-family:monospace;font-size:11px;color:#4ade80;overflow-y:auto;white-space:pre-wrap;"></div>
          </div>
        </div>

        <!-- WINDOW 6: WINDOWS TERMINAL -->
        <div class="pc-win" id="win-term" data-title="Terminal" style="top:84px;left:140px;width:700px;max-width:92vw;height:440px;max-height:80vh;z-index:16;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('terminal', 16)}</span>
              <span class="win-title">Windows Terminal</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar">
              <button class="bm-btn k-chip" data-cmd="ls -la" type="button">dir / ls</button>
              <button class="bm-btn k-chip" data-cmd="free -h && df -h ." type="button">System RAM</button>
              <button class="bm-btn k-chip" data-cmd="python3 --version && node -v" type="button">Runtimes</button>
              <button class="bm-btn" id="kTermClear" type="button">cls</button>
            </div>
            <div class="term-out" id="kTermOut">Windows PowerShell / Cloud Shell
Type commands below.
</div>
            <form class="term-inp-row" id="kTermForm">
              <span class="term-prompt" id="kTermPrompt">PS C:\\Users\\Meerz&gt;</span>
              <input class="term-inp" id="kTermInp" type="text" placeholder="Enter command..." autocomplete="off" />
              <button class="go-btn" type="submit" style="border-radius:5px;height:26px;">Run</button>
            </form>
          </div>
        </div>

        <!-- WINDOW 7: CALCULATOR -->
        <div class="pc-win" id="win-calc" data-title="Calculator" style="top:92px;left:280px;width:320px;height:420px;z-index:15;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('calculator', 16)}</span>
              <span class="win-title">Calculator</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content" style="justify-content:flex-end;">
            <div style="padding:14px 16px;text-align:right;background:#141822;border-bottom:1px solid rgba(255,255,255,0.08);">
              <div id="calcExpr" style="font-size:12px;color:#94a3b8;min-height:18px;"></div>
              <div id="calcDisp" style="font-size:34px;font-weight:700;font-variant-numeric:tabular-nums;word-break:break-all;">0</div>
              <div id="calcProg" style="font-size:11px;color:#60cdff;font-family:monospace;margin-top:4px;min-height:15px;">HEX 0 | BIN 0</div>
            </div>
            <div class="calc-grid" id="calcPad"></div>
          </div>
        </div>

        <!-- WINDOW 8: PAINT -->
        <div class="pc-win" id="win-paint" data-title="Paint" style="top:68px;left:200px;width:680px;max-width:92vw;height:460px;max-height:82vh;z-index:14;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('paint', 16)}</span>
              <span class="win-title">Paint</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar">
              <input type="color" id="paintColor" value="#38bdf8" style="width:32px;height:24px;border:none;background:none;margin-right:8px;" />
              <select class="sel-sm" id="paintSize">
                <option value="3">Thin</option>
                <option value="7" selected>Medium</option>
                <option value="14">Brush</option>
              </select>
              <button class="bm-btn" id="paintClear" type="button">Clear</button>
              <a class="bm-btn active" id="paintSave" download="paint.png" href="#">Save PNG</a>
            </div>
            <div style="flex:1;background:#ffffff;position:relative;overflow:hidden;">
              <canvas id="paintCanvas" width="900" height="540" style="width:100%;height:100%;cursor:crosshair;display:block;"></canvas>
            </div>
          </div>
        </div>

        <!-- WINDOW 9: FULL WINDOWS 11 SETTINGS (System/About, Wi-Fi, Personalization, Password, Icons, Offline) -->
        <div class="pc-win" id="win-settings" data-title="Settings" style="top:40px;left:155px;width:760px;max-width:95vw;height:520px;max-height:86vh;z-index:21;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('settings', 16)}</span>
              <span class="win-title">Settings</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="win-split">
              <div class="win-sidebar" id="settingsNav">
                <div style="display:flex;align-items:center;padding:6px 8px 14px 8px;border-bottom:1px solid rgba(255,255,255,0.07);margin-bottom:8px;">
                  <span class="user-avatar" id="setSideAvatar">M</span>
                  <div style="min-width:0;">
                    <div id="setSideName" style="font-size:12px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Mr Meerz</div>
                    <div style="font-size:10px;color:#94a3b8;">Windows 11 Pro</div>
                  </div>
                </div>
                <button class="win-side-btn active" data-set-tab="tab-system" type="button">System &amp; About</button>
                <button class="win-side-btn" data-set-tab="tab-wifi" type="button">Network &amp; Wi-Fi</button>
                <button class="win-side-btn" data-set-tab="tab-person" type="button">Personalization</button>
                <button class="win-side-btn" data-set-tab="tab-account" type="button">Password &amp; Account</button>
                <button class="win-side-btn" data-set-tab="tab-icons" type="button">Desktop Icons</button>
                <button class="win-side-btn" data-set-tab="tab-offline" type="button">Offline &amp; Startup</button>
              </div>

              <div class="pc-scroll">
                <!-- TAB 1: SYSTEM & ABOUT -->
                <div class="set-tab-pane active" id="tab-system">
                  <div class="hub-card">
                    <div class="hub-sec-title">About This PC</div>
                    <div style="display:flex;align-items:center;margin-bottom:10px;">
                      <input class="url-inp" id="pcNameInput" value="MEERZ-WIN11-PC" style="border-radius:5px;max-width:210px;margin-right:8px;" />
                      <button class="bm-btn active" id="btnSavePcName" type="button">Rename PC</button>
                    </div>
                    <div class="about-row"><span class="about-lbl">Device name</span><span class="about-val" id="abDeviceName">MEERZ-WIN11-PC</span></div>
                    <div class="about-row"><span class="about-lbl">Edition</span><span class="about-val">Windows 11 Pro Cloud Edition</span></div>
                    <div class="about-row"><span class="about-lbl">Version / OS build</span><span class="about-val">24H2 (26100.2033)</span></div>
                    <div class="about-row"><span class="about-lbl">System type</span><span class="about-val">64-bit operating system, x64-based</span></div>
                    <div class="about-row"><span class="about-lbl">Battery Status</span><span class="about-val" id="abBattery">Checking...</span></div>
                    <div class="about-row"><span class="about-lbl">Cloud Server Specs</span><span class="about-val" id="abServerHost">Loading...</span></div>
                  </div>
                  <div class="hub-card">
                    <div class="hub-sec-title">Display &amp; Power Controls</div>
                    <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">Brightness: <span id="setBrightLbl">100%</span></div>
                    <input type="range" id="setBrightRange" min="35" max="100" value="100" style="width:100%;accent-color:#60cdff;margin-bottom:10px;" />
                    <button class="bm-btn" id="setNightLightBtn" type="button">Toggle Night Light</button>
                  </div>
                </div>

                <!-- TAB 2: NETWORK & WI-FI -->
                <div class="set-tab-pane" id="tab-wifi">
                  <div class="hub-card">
                    <div class="hub-sec-title">Wi-Fi Control</div>
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                      <div>
                        <div style="font-size:13px;font-weight:600;" id="setWifiTitle">Wi-Fi: ON (Meerz-Cloud-5G)</div>
                        <div style="font-size:11px;color:#94a3b8;" id="setWifiSub">Connected to live cloud server &amp; Chromium</div>
                      </div>
                      <button class="pill-btn win" id="setToggleWifiBtn" type="button">Turn Wi-Fi OFF</button>
                    </div>
                    <button class="bm-btn" id="btnTestPing" type="button">Run Ping Test</button>
                    <span id="pingResultLbl" style="font-size:11px;color:#a7f3d0;margin-left:8px;"></span>
                  </div>
                </div>

                <!-- TAB 3: PERSONALIZATION & WALLPAPERS -->
                <div class="set-tab-pane" id="tab-person">
                  <div class="hub-card">
                    <div class="hub-sec-title">Windows 11 Wallpapers</div>
                    <div style="display:flex;flex-wrap:wrap;">
                      <button class="bm-btn wp-pick" data-wp="wp-bloom" type="button" style="margin-bottom:6px;">Bloom Dark</button>
                      <button class="bm-btn wp-pick" data-wp="wp-bloom-light" type="button" style="margin-bottom:6px;">Bloom Light</button>
                      <button class="bm-btn wp-pick" data-wp="wp-captured" type="button" style="margin-bottom:6px;">Captured Motion</button>
                      <button class="bm-btn wp-pick" data-wp="wp-glow" type="button" style="margin-bottom:6px;">Sunrise Glow</button>
                      <button class="bm-btn wp-pick" data-wp="wp-mica" type="button" style="margin-bottom:6px;">Mica Blue</button>
                      <button class="bm-btn wp-pick" data-wp="wp-sunset" type="button" style="margin-bottom:6px;">Sunset Aura</button>
                      <button class="bm-btn wp-pick" data-wp="wp-dark" type="button" style="margin-bottom:6px;">Obsidian</button>
                    </div>
                    <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
                      <div style="font-size:12px;color:#cbd5e1;margin-bottom:6px;">Set Custom Photo Wallpaper from Chromebook:</div>
                      <label class="pill-btn win" style="cursor:pointer;margin-left:0;">
                        Upload Wallpaper Image <input id="customWpFile" type="file" accept="image/*" style="display:none;" />
                      </label>
                      <button class="bm-btn" id="btnResetWp" type="button" style="margin-left:6px;">Reset Default</button>
                    </div>
                  </div>

                  <div class="hub-card">
                    <div class="hub-sec-title">Live Loop Video Wallpapers (Offline + Custom MP4)</div>
                    <div style="display:flex;flex-wrap:wrap;">
                      <button class="bm-btn live-wp-pick" data-live-wp="anime-red-eye" type="button" style="margin-bottom:6px;background:#7f1d1d;border-color:#ef4444;color:#ffffff;">Anime Red Eye (4K Loop)</button>
                      <button class="bm-btn live-wp-pick" data-live-wp="live-aurora" type="button" style="margin-bottom:6px;">Live Aurora Loop</button>
                      <button class="bm-btn live-wp-pick" data-live-wp="live-waves" type="button" style="margin-bottom:6px;">Live Liquid Waves</button>
                      <button class="bm-btn live-wp-pick" data-live-wp="live-matrix" type="button" style="margin-bottom:6px;">Cyber Matrix Loop</button>
                      <button class="bm-btn live-wp-pick" data-live-wp="live-particles" type="button" style="margin-bottom:6px;">Cosmic Particles</button>
                    </div>
                    <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
                      <label class="pill-btn win" style="cursor:pointer;margin-left:0;">
                        Upload Loop Video (.mp4 / .webm) <input id="customVideoWpFile" type="file" accept="video/*" style="display:none;" />
                      </label>
                    </div>
                  </div>

                  <div class="hub-card">
                    <div class="hub-sec-title">Desktop Icon Size</div>
                    <div style="display:flex;">
                      <button class="bm-btn" id="btnIconSm" type="button">Compact (34px)</button>
                      <button class="bm-btn active" id="btnIconMed" type="button">Normal (42px)</button>
                      <button class="bm-btn" id="btnIconLg" type="button">Large (52px)</button>
                    </div>
                  </div>
                </div>

                <!-- TAB 4: ACCOUNTS & PASSWORD -->
                <div class="set-tab-pane" id="tab-account">
                  <div class="hub-card">
                    <div class="hub-sec-title">User Profile</div>
                    <div style="display:flex;align-items:center;">
                      <input class="url-inp" id="accNameInp" value="Mr Meerz" placeholder="Your Name" style="border-radius:5px;max-width:210px;margin-right:8px;" />
                      <button class="bm-btn active" id="btnSaveAccName" type="button">Save Name</button>
                    </div>
                  </div>
                  <div class="hub-card">
                    <div class="hub-sec-title">Windows Sign-in Password / PIN</div>
                    <div style="font-size:12px;color:#cbd5e1;margin-bottom:8px;" id="pinStatusText">No password set yet.</div>
                    <div style="display:flex;align-items:center;margin-bottom:10px;">
                      <input class="url-inp" id="newPinInp" type="password" placeholder="Enter new password or PIN..." style="border-radius:5px;max-width:220px;margin-right:8px;" />
                      <button class="bm-btn active" id="btnSavePin" type="button">Save Password</button>
                      <button class="bm-btn" id="btnRemovePin" type="button" style="margin-left:6px;">Remove</button>
                    </div>
                    <label style="display:flex;align-items:center;font-size:12px;color:#cbd5e1;cursor:pointer;margin-bottom:10px;">
                      <input type="checkbox" id="chkBootLock" style="margin-right:8px;" /> Require Password when Windows starts
                    </label>
                    <button class="pill-btn win" id="btnSettingsLockNow" type="button" style="margin-left:0;">Lock Windows Now</button>
                  </div>
                </div>

                <!-- TAB 5: DESKTOP ICONS & CUSTOM SHORTCUTS -->
                <div class="set-tab-pane" id="tab-icons">
                  <div class="hub-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                      <div class="hub-sec-title" style="margin-bottom:0;">Custom Desktop Icons</div>
                      <button class="pill-btn win" id="btnSetAddIcon" type="button">+ Add New Icon</button>
                    </div>
                    <div style="font-size:11px;color:#94a3b8;margin-bottom:10px;">
                      All added shortcuts open inside Cloud Chrome. Only YouTube opens in your normal Chromebook browser.
                    </div>
                    <div id="setCustomIconsList"></div>
                  </div>
                </div>

                <!-- TAB 6: OFFLINE & STARTUP -->
                <div class="set-tab-pane" id="tab-offline">
                  <div class="hub-card">
                    <div class="hub-sec-title">Save Offline Launcher on Chromebook</div>
                    <div style="font-size:12px;color:#cbd5e1;line-height:1.5;margin-bottom:10px;">
                      Download <strong>Meerz-Win11-PC.html</strong> onto your Chromebook. Bina internet ke yeh local Windows 11 PC kholegi, aur Wi-Fi aate hi automatically live server par shift ho jayegi.
                    </div>
                    <div style="display:flex;flex-wrap:wrap;">
                      <a class="pill-btn win" id="btnDlOfflineHtml" href="${serverOrigin}/api/pc/download-local" download="Meerz-Win11-PC.html" style="margin-left:0;margin-right:8px;margin-bottom:6px;padding:7px 12px;">Download Offline PC HTML</a>
                      <button class="pill-btn" id="btnInstallPwaSettings" type="button" style="margin-left:0;margin-bottom:6px;padding:7px 12px;background:#059669;border-color:#10b981;">Install Standalone App</button>
                    </div>
                    <div style="font-size:11px;color:#94a3b8;margin-top:6px;">
                      Startup Default: Chromebook Chrome Settings → On startup → Open a specific page → add this page URL or local file.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
${renderExtraAppsWindowsHtml(sizedIcon)}
      </div>

      <!-- DESKTOP RIGHT-CLICK CONTEXT MENU -->
      <div class="ctx-menu" id="desktopCtxMenu">
        <button class="ctx-item" id="ctxOpenChrome" type="button"><span>Open Cloud Chrome</span></button>
        <button class="ctx-item" id="ctxNewIcon" type="button"><span>New Desktop Icon...</span></button>
        <div class="ctx-sep"></div>
        <button class="ctx-item" id="ctxToggleIconSize" type="button"><span>Toggle Icon Size</span></button>
        <button class="ctx-item" id="ctxRefresh" type="button"><span>Refresh Desktop</span></button>
        <div class="ctx-sep"></div>
        <button class="ctx-item" id="ctxPersonalize" type="button"><span>Personalize Wallpaper</span></button>
        <button class="ctx-item" id="ctxAnimeWp" type="button"><span>Live Wallpaper: Anime Red Eye</span></button>
        <button class="ctx-item" id="ctxAbout" type="button"><span>System &amp; About PC</span></button>
        <button class="ctx-item" id="ctxLock" type="button"><span>Lock Windows</span></button>
      </div>

      <!-- ADD NEW DESKTOP ICON MODAL -->
      <div class="win-modal-backdrop" id="modalAddIcon">
        <div class="win-modal-card">
          <div class="win-titlebar" style="cursor:default;">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIcon('addShortcut', 16)}</span>
              <span class="win-title">Create New Desktop Icon</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn cls" id="btnCloseAddModal" type="button">×</button>
            </div>
          </div>
          <div style="padding:16px;">
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;">Icon Name</div>
            <input class="url-inp" id="newIconName" placeholder="e.g. Google Flow, Meta AI, Canva..." style="width:100%;border-radius:5px;margin-bottom:10px;height:32px;" />
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;">Website URL</div>
            <input class="url-inp" id="newIconUrl" placeholder="https://labs.google/fx" style="width:100%;border-radius:5px;margin-bottom:10px;height:32px;" />
            <div style="display:flex;align-items:center;margin-bottom:10px;padding:7px 10px;background:#161a24;border:1px solid rgba(255,255,255,0.09);border-radius:6px;">
              <img id="newIconLogoPreview" alt="" style="width:30px;height:30px;border-radius:6px;margin-right:10px;display:none;object-fit:contain;background:#0f172a;" />
              <label style="display:flex;align-items:center;font-size:12px;color:#cbd5e1;cursor:pointer;">
                <input type="checkbox" id="chkAutoLogo" checked style="margin-right:8px;" /> Auto-fetch original site logo from URL
              </label>
            </div>
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:4px;">Open Mode</div>
            <select class="sel-sm" id="newIconOpenMode" style="width:100%;height:32px;margin-bottom:10px;margin-right:0;">
              <option value="cloud" selected>Cloud Chrome App (Full Cloud Browser)</option>
              <option value="normal">Normal Browser App (Chromebook Browser)</option>
            </select>
            <div style="font-size:12px;color:#cbd5e1;">Fallback / Custom Fluent Icon</div>
            <div class="ico-pick-grid" id="icoPickGrid"></div>
            <div style="display:flex;justify-content:flex-end;margin-top:16px;">
              <button class="bm-btn" id="btnCancelAddIcon" type="button">Cancel</button>
              <button class="pill-btn win" id="btnConfirmAddIcon" type="button" style="padding:6px 16px;">Add to Desktop</button>
            </div>
          </div>
        </div>
      </div>

      <!-- QUICK SETTINGS FLYOUT (WI-FI, BRIGHTNESS, VOLUME, NIGHT LIGHT, BATTERY) -->
      <div class="win-flyout" id="quickSettingsFlyout">
        <div class="qs-grid">
          <button class="qs-tile on" id="qsWifiBtn" type="button">
            <span id="qsWifiIco">${WIN11_SVG_ICONS.wifi}</span>
            <span id="qsWifiLbl" style="margin-top:5px;">Wi-Fi: ON</span>
          </button>
          <button class="qs-tile" id="qsAirplaneBtn" type="button">
            <span>${WIN11_SVG_ICONS.wifiOff}</span>
            <span style="margin-top:5px;">Airplane</span>
          </button>
          <button class="qs-tile" id="qsNightBtn" type="button">
            <span>${WIN11_SVG_ICONS.moon}</span>
            <span style="margin-top:5px;">Night Light</span>
          </button>
          <button class="qs-tile" id="qsLockBtn" type="button">
            <span>${WIN11_SVG_ICONS.lock}</span>
            <span style="margin-top:5px;">Lock PC</span>
          </button>
          <button class="qs-tile" id="qsFullBtn" type="button">
            <span>${sizedIcon('winStart', 15)}</span>
            <span style="margin-top:5px;">Fullscreen</span>
          </button>
          <button class="qs-tile" id="qsAddIconBtn" type="button">
            <span>${sizedIcon('addShortcut', 15)}</span>
            <span style="margin-top:5px;">+ New Icon</span>
          </button>
        </div>
        <div class="qs-sliders">
          <div class="qs-slider-row">
            ${WIN11_SVG_ICONS.brightness}
            <input type="range" id="qsBrightRange" min="35" max="100" value="100" />
          </div>
          <div class="qs-slider-row">
            ${WIN11_SVG_ICONS.volume}
            <input type="range" id="qsVolRange" min="0" max="100" value="75" />
          </div>
        </div>
        <div class="qs-foot">
          <span id="qsBatText">Battery: 94%</span>
          <button class="bm-btn" id="qsOpenSettings" type="button" style="margin-right:0;">All Settings</button>
        </div>
      </div>

      <!-- TASKBAR CALENDAR & NOTIFICATIONS FLYOUT -->
      <div class="win-flyout" id="calFlyout" style="width:316px;">
        <div style="padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;">
          <strong id="calMonthTitle" style="font-size:13px;">November 2026</strong>
          <span style="font-size:11px;color:#60cdff;" id="calFullDateLbl">Today</span>
        </div>
        <div class="cal-grid" id="calGrid"></div>
      </div>

      <!-- AUTHENTIC WINDOWS 11 START MENU -->
      <div class="start-menu" id="startMenu">
        <div class="start-head">
          <div class="start-search-wrap">
            ${WIN11_SVG_ICONS.search}
            <input id="startSearchInp" type="text" placeholder="Type here to search apps or search Google..." />
          </div>
        </div>
        <div class="start-body">
          <div class="start-sec-lbl">
            <span>Pinned</span>
            <div>
              <button class="bm-btn" id="btnStartAddIcon" type="button">+ New Icon</button>
              <button class="bm-btn" id="btnStartHub" type="button" style="margin-right:0;">Session Hub</button>
            </div>
          </div>
          <div class="start-grid" id="startPinnedGrid">
            <button class="start-tile" data-open-win="win-chrome" type="button">
              <div class="start-tile-ico">${sizedIcon('cloudChrome', 38)}</div>
              <span class="start-tile-lbl">Cloud Chrome</span>
            </button>
            <button class="start-tile normal-url-launch" data-normal-key="youtube" data-normal-name="YouTube" data-normal-url="https://www.youtube.com/" type="button">
              <div class="start-tile-ico">${sizedIcon('youtube', 38)}</div>
              <span class="start-tile-lbl">YouTube</span>
            </button>
            <button class="start-tile" data-open-win="win-apps" type="button">
              <div class="start-tile-ico">${sizedIcon('appsStore', 38)}</div>
              <span class="start-tile-lbl">Cloud Apps</span>
            </button>
            <button class="start-tile" data-open-win="win-files" type="button">
              <div class="start-tile-ico">${sizedIcon('explorer', 38)}</div>
              <span class="start-tile-lbl">File Explorer</span>
            </button>
            <button class="start-tile" data-open-win="win-editor" type="button">
              <div class="start-tile-ico">${sizedIcon('notepad', 38)}</div>
              <span class="start-tile-lbl">Notepad</span>
            </button>
            <button class="start-tile" data-open-win="win-term" type="button">
              <div class="start-tile-ico">${sizedIcon('terminal', 38)}</div>
              <span class="start-tile-lbl">Terminal</span>
            </button>
            <button class="start-tile" data-open-win="win-calc" type="button">
              <div class="start-tile-ico">${sizedIcon('calculator', 38)}</div>
              <span class="start-tile-lbl">Calculator</span>
            </button>
            <button class="start-tile" data-open-win="win-paint" type="button">
              <div class="start-tile-ico">${sizedIcon('paint', 38)}</div>
              <span class="start-tile-lbl">Paint</span>
            </button>
            <button class="start-tile" data-open-win="win-settings" type="button">
              <div class="start-tile-ico">${sizedIcon('settings', 38)}</div>
              <span class="start-tile-lbl">Settings</span>
            </button>
            <button class="start-tile cloud-url-launch" data-cloud-url="https://mail.google.com/" type="button">
              <div class="start-tile-ico">${sizedIcon('gmail', 38)}</div>
              <span class="start-tile-lbl">Gmail</span>
            </button>
            <button class="start-tile cloud-url-launch" data-cloud-url="https://web.whatsapp.com/" type="button">
              <div class="start-tile-ico">${sizedIcon('whatsapp', 38)}</div>
              <span class="start-tile-lbl">WhatsApp</span>
            </button>
            <button class="start-tile" data-open-win="win-c-ide" type="button">
              <div class="start-tile-ico">${sizedIcon('turboC', 36)}</div>
              <span class="start-tile-lbl">Turbo C++</span>
            </button>
            <button class="start-tile" data-open-win="win-notes" type="button">
              <div class="start-tile-ico">${sizedIcon('stickyNotes', 36)}</div>
              <span class="start-tile-lbl">Sticky Notes</span>
            </button>
            <button class="start-tile" data-open-win="win-clock" type="button">
              <div class="start-tile-ico">${sizedIcon('winClockApp', 36)}</div>
              <span class="start-tile-lbl">Clock &amp; Timer</span>
            </button>
            <button class="start-tile" data-open-win="win-taskmgr" type="button">
              <div class="start-tile-ico">${sizedIcon('taskMgr', 36)}</div>
              <span class="start-tile-lbl">Task Manager</span>
            </button>
            <button class="start-tile" data-open-win="win-recycle" type="button">
              <div class="start-tile-ico">${sizedIcon('recycleBin', 36)}</div>
              <span class="start-tile-lbl">Recycle Bin</span>
            </button>
          </div>
          <div class="start-sec-lbl" style="margin-top:14px;"><span>Cloud Apps (Opens in Cloud Chrome)</span></div>
          <div class="start-grid" id="startCbGrid"></div>
        </div>
        <div class="start-foot">
          <div style="display:flex;align-items:center;">
            <span class="user-avatar" id="startUserAvatar">M</span>
            <span id="startUserName" style="font-weight:600;color:#f8fafc;">Mr Meerz</span>
          </div>
          <div>
            <button class="bm-btn" id="btnLockPc" type="button">Lock</button>
            <button class="bm-btn active" id="btnStartFull" type="button" style="margin-right:0;">Fullscreen</button>
          </div>
        </div>
      </div>

      <!-- AUTHENTIC WINDOWS 11 CENTERED TASKBAR -->
      <div class="win-taskbar">
        <div class="tb-left">
          <span class="pill-btn autosave-on" id="netStatusPill" style="margin-left:0;cursor:default;">Cloud Online</span>
        </div>

        <div class="tb-center">
          <button class="tb-app-btn" id="btnWinStart" title="Start" type="button">
            ${sizedIcon('winStart', 22)}
          </button>
          <div class="tb-search-pill">
            ${WIN11_SVG_ICONS.search}
            <input id="tbSearchInp" type="text" placeholder="Search" />
          </div>
          <button class="tb-app-btn" id="tb-win-chrome" data-open-win="win-chrome" title="Cloud Chrome" type="button">
            ${sizedIcon('cloudChrome', 24)}
          </button>
          <button class="tb-app-btn normal-url-launch" id="tb-youtube" data-normal-key="youtube" data-normal-name="YouTube" data-normal-url="https://www.youtube.com/" type="button" title="YouTube (Original Chromebook Browser)">
            ${sizedIcon('youtube', 24)}
          </button>
          <button class="tb-app-btn" id="tb-win-c-ide" data-open-win="win-c-ide" title="Turbo C++ IDE (Offline &amp; Online)" type="button">
            ${sizedIcon('turboC', 24)}
          </button>
          <button class="tb-app-btn" id="tb-win-files" data-open-win="win-files" title="File Explorer" type="button">
            ${sizedIcon('explorer', 24)}
          </button>
          <button class="tb-app-btn" id="tb-win-apps" data-open-win="win-apps" title="Cloud Apps" type="button">
            ${sizedIcon('appsStore', 24)}
          </button>
          <button class="tb-app-btn" id="tb-win-settings" data-open-win="win-settings" title="Settings" type="button">
            ${sizedIcon('settings', 24)}
          </button>
          <div id="winTaskbarWindows" style="display:flex;align-items:center;"></div>
        </div>

        <div class="tb-right">
          <button class="pill-btn autosave-on" id="btnWinAutoSave" type="button">Auto-Save</button>
          <button class="pill-btn" id="btnWinHub" type="button">Hub</button>
          <button class="pill-btn" id="btnWinInstall" type="button" style="display:none;background:#059669;border-color:#10b981;">Install PC</button>
          <button class="pill-btn" id="btnWinFull" type="button">Full</button>
          <button class="tb-tray-group" id="btnTrayQuickSettings" type="button" title="Quick Settings: Wi-Fi, Volume, Battery">
            <span class="tb-tray-ico" id="trayWifiIco">${WIN11_SVG_ICONS.wifi}</span>
            <span class="tb-tray-ico">${WIN11_SVG_ICONS.volume}</span>
            <span class="tb-tray-ico" id="trayBatIco">${WIN11_SVG_ICONS.battery}</span>
            <span class="tb-bat-pct" id="trayBatPct">94%</span>
          </button>
          <button class="tb-clock" id="winClock" type="button" title="Calendar &amp; Date">12:00 PM<br/>11/20/2026</button>
          <button class="show-desktop-sliver" id="btnShowDesktop" title="Show Desktop" type="button"></button>
        </div>
      </div>
    </div>

    <!-- WINDOWS 11 LOCK SCREEN WITH REAL PASSWORD / PIN CHECK -->
    <div class="win-lock" id="winLockScreen">
      <div class="lock-backdrop-blur"></div>
      <div class="lock-inner">
        <div id="lockTime" style="font-size:78px;font-weight:600;letter-spacing:-0.03em;line-height:1;">12:00</div>
        <div id="lockDate" style="font-size:19px;color:#e2e8f0;margin-top:8px;margin-bottom:34px;">Friday, November 20</div>
        <div class="user-avatar" id="lockAvatar" style="width:72px;height:72px;font-size:28px;margin:0 0 12px 0;">M</div>
        <div id="lockUserName" style="font-size:18px;font-weight:600;margin-bottom:16px;">Mr Meerz</div>
        <form id="lockPinForm" style="display:none;flex-direction:column;align-items:center;">
          <div style="display:flex;align-items:center;margin-bottom:8px;">
            <input id="lockPinInput" type="password" placeholder="Password / PIN" style="height:36px;width:220px;padding:0 12px;border-radius:5px 0 0 5px;border:1px solid rgba(255,255,255,0.35);background:rgba(15,23,42,0.85);color:#fff;font-size:13px;outline:none;" />
            <button type="submit" style="height:36px;padding:0 14px;border-radius:0 5px 5px 0;border:1px solid #60cdff;background:#0067c0;color:#fff;font-weight:600;cursor:pointer;">&rarr;</button>
          </div>
          <div id="lockPinErr" style="font-size:12px;color:#fca5a5;min-height:18px;"></div>
        </form>
        <button class="pill-btn win" id="btnUnlockPc" type="button" style="padding:9px 32px;font-size:13px;">Sign in</button>
      </div>
    </div>

    <!-- AUTO-SAVE SESSION HUB DRAWER -->
    <div class="hub-drawer" id="hubDrawer">
      <div class="hub-head">
        <div>
          <strong style="font-size:14px;">Auto-Save Session Hub</strong>
          <div id="hubSavedLbl" style="font-size:11px;color:#94a3b8;">Saved on server</div>
        </div>
        <button class="nav-btn" id="btnCloseHub" type="button">Close</button>
      </div>
      <div class="hub-body">
        <div class="hub-card">
          <div class="hub-sec-title">Session Persistence</div>
          <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;line-height:1.45;">
            Logins, open tabs, and browsing history stay saved on server even after Chromebook restart.
          </div>
          <div style="display:flex;">
            <button class="pill-btn autosave-on" id="hubToggleAutoSave" type="button" style="margin-left:0;margin-right:6px;">Auto-Save: ON</button>
            <button class="pill-btn win" id="hubSaveNow" type="button" style="margin-left:0;">Save Now</button>
          </div>
        </div>

        <div class="hub-card">
          <div class="hub-sec-title">Pinned Bookmarks</div>
          <div id="hubBookmarksList"></div>
        </div>

        <div class="hub-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div class="hub-sec-title" style="margin-bottom:0;">Cloud History</div>
            <button class="bm-btn" id="hubClearHist" type="button" style="margin-right:0;">Clear</button>
          </div>
          <div id="hubHistoryList"></div>
        </div>

        <div class="hub-card">
          <div class="hub-sec-title">Hub Cloud Notes (Auto-Saved)</div>
          <textarea id="hubNotesArea" rows="4" style="width:100%;background:#111622;color:#f1f5f9;border:1px solid rgba(255,255,255,0.14);border-radius:6px;padding:8px;font-size:12px;outline:none;resize:vertical;"></textarea>
          <button class="pill-btn win" id="hubSaveNotes" type="button" style="margin-left:0;margin-top:6px;">Save Notes</button>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function() {
      var SERVER_ORIGIN = "${serverOrigin}";
      var IS_LOCAL_FILE = ${isLocalFile ? 'true' : 'false'};
      var CLOUD_APPS_LIST = ${JSON.stringify(cloudAppsPayload)};
      var ICON_CHOICES = ${JSON.stringify(iconChoices)};
      var DESKTOP_ICON_SVGS = ${JSON.stringify(desktopIconMap)};
      var WIFI_ON_SVG = ${JSON.stringify(WIN11_SVG_ICONS.wifi)};
      var WIFI_OFF_SVG = ${JSON.stringify(WIN11_SVG_ICONS.wifiOff)};
      var APP_MINI_ICONS = {
        'win-chrome': ${JSON.stringify(sizedIcon('cloudChrome', 22))},
        'win-files': ${JSON.stringify(sizedIcon('explorer', 22))},
        'win-recycle': ${JSON.stringify(sizedIcon('recycleBin', 22))},
        'win-apps': ${JSON.stringify(sizedIcon('appsStore', 22))},
        'win-c-ide': ${JSON.stringify(sizedIcon('turboC', 22))},
        'win-editor': ${JSON.stringify(sizedIcon('notepad', 22))},
        'win-notes': ${JSON.stringify(sizedIcon('stickyNotes', 22))},
        'win-clock': ${JSON.stringify(sizedIcon('winClockApp', 22))},
        'win-taskmgr': ${JSON.stringify(sizedIcon('taskMgr', 22))},
        'win-term': ${JSON.stringify(sizedIcon('terminal', 22))},
        'win-calc': ${JSON.stringify(sizedIcon('calculator', 22))},
        'win-paint': ${JSON.stringify(sizedIcon('paint', 22))},
        'win-settings': ${JSON.stringify(sizedIcon('settings', 22))}
      };
      var APP_WEB_ICONS = {
        gmail: ${JSON.stringify(sizedIcon('gmail', 22))},
        whatsapp: ${JSON.stringify(sizedIcon('whatsapp', 22))},
        youtube: ${JSON.stringify(sizedIcon('youtube', 22))},
        globe: ${JSON.stringify(sizedIcon('globe', 22))}
      };

      var appRoot = document.getElementById('appRoot');
      var canvas = document.getElementById('remoteScreen');
      var ctx = canvas.getContext('2d');
      var urlInput = document.getElementById('urlInput');
      var wUrlInput = document.getElementById('wUrlInput');
      var tabsWrap = document.getElementById('tabsWrap');
      var winTabsWrap = document.getElementById('winTabsWrap');
      var connBanner = document.getElementById('connBanner');
      var selQuality = document.getElementById('selQuality');
      var pasteInput = document.getElementById('pasteInput');
      var bmList = document.getElementById('bmList');
      var hubDrawer = document.getElementById('hubDrawer');
      var browserStageHost = document.getElementById('browserStageHost');
      var browserFullSlot = document.getElementById('browserFullSlot');
      var winBrowserSlot = document.getElementById('winBrowserSlot');
      var winDesktop = document.getElementById('winDesktop');
      var winIconsGrid = document.getElementById('winIconsGrid');
      var startMenu = document.getElementById('startMenu');
      var qsFlyout = document.getElementById('quickSettingsFlyout');
      var calFlyout = document.getElementById('calFlyout');
      var ctxMenu = document.getElementById('desktopCtxMenu');
      var modalAddIcon = document.getElementById('modalAddIcon');

      var ws = null;
      var wsInitialized = false;
      var pendingCloudUrl = '';
      var normalWinMap = {};
      var runningCloudTabList = [];
      var activeCloudTabId = '';
      var remoteW = 1280;
      var remoteH = 720;
      var isFocusedOnScreen = false;
      var moveThrottle = 0;
      var isPcMode = appRoot.className.indexOf('pc-mode') !== -1;
      var isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      var wifiEnabled = true;
      try { if (localStorage.getItem('meerz_win11_wifi') === '0') wifiEnabled = false; } catch(e){}
      var soundVolume = 75;
      try { var sv = localStorage.getItem('meerz_win11_vol'); if (sv !== null) soundVolume = Number(sv); } catch(e){}

      function showToast(msg) {
        var t = document.getElementById('winToast');
        t.textContent = msg;
        t.style.display = 'block';
        setTimeout(function() { t.style.display = 'none'; }, 3500);
      }
      window.SERVER_ORIGIN_URL = SERVER_ORIGIN;
      window.IS_LOCAL_FILE_MODE = IS_LOCAL_FILE;
      window.showWinToast = showToast;

      if (!IS_LOCAL_FILE && 'serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw-pc.js', { scope: '/' }).catch(function() {});
      }

      var deferredInstallPrompt = null;
      window.addEventListener('beforeinstallprompt', function(e) {
        e.preventDefault();
        deferredInstallPrompt = e;
        var b = document.getElementById('btnWinInstall');
        if (b) b.style.display = 'inline-flex';
      });
      function triggerPwaInstall() {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          deferredInstallPrompt.userChoice.then(function() {
            deferredInstallPrompt = null;
            document.getElementById('btnWinInstall').style.display = 'none';
          });
        } else {
          openPcWindow('win-settings');
          switchSettingsTab('tab-offline');
        }
      }
      document.getElementById('btnWinInstall').addEventListener('click', triggerPwaInstall);
      document.getElementById('btnInstallPwaSettings').addEventListener('click', triggerPwaInstall);

      function apiBase() { return SERVER_ORIGIN || ''; }

      function updateWifiAndNetUi() {
        var pill = document.getElementById('netStatusPill');
        var trayWifi = document.getElementById('trayWifiIco');
        var qsWifiBtn = document.getElementById('qsWifiBtn');
        var qsWifiIco = document.getElementById('qsWifiIco');
        var qsWifiLbl = document.getElementById('qsWifiLbl');
        var setWifiTitle = document.getElementById('setWifiTitle');
        var setWifiSub = document.getElementById('setWifiSub');
        var setToggleWifiBtn = document.getElementById('setToggleWifiBtn');

        if (!wifiEnabled) {
          pill.textContent = 'Wi-Fi OFF';
          pill.className = 'pill-btn offline';
          trayWifi.innerHTML = WIFI_OFF_SVG;
          qsWifiBtn.classList.remove('on');
          qsWifiIco.innerHTML = WIFI_OFF_SVG;
          qsWifiLbl.textContent = 'Wi-Fi: OFF';
          setWifiTitle.textContent = 'Wi-Fi: OFF (Disconnected)';
          setWifiSub.textContent = 'Turn Wi-Fi ON to connect Cloud Chrome & server apps';
          setToggleWifiBtn.textContent = 'Turn Wi-Fi ON';
          connBanner.style.display = 'block';
          connBanner.textContent = 'Wi-Fi is Turned OFF — Turn Wi-Fi ON from Taskbar Tray';
        } else if (IS_LOCAL_FILE) {
          pill.textContent = 'Offline Local PC';
          pill.className = 'pill-btn offline';
          trayWifi.innerHTML = WIFI_ON_SVG;
          qsWifiBtn.classList.add('on');
          qsWifiIco.innerHTML = WIFI_ON_SVG;
          qsWifiLbl.textContent = 'Wi-Fi: Local';
          setWifiTitle.textContent = 'Offline Local File Mode';
          setWifiSub.textContent = 'Waiting for Internet to connect live Cloud Server';
          setToggleWifiBtn.textContent = 'Turn Wi-Fi OFF';
        } else if (!isOnline) {
          pill.textContent = 'No Internet';
          pill.className = 'pill-btn offline';
          trayWifi.innerHTML = WIFI_OFF_SVG;
          qsWifiBtn.classList.remove('on');
          qsWifiIco.innerHTML = WIFI_OFF_SVG;
          qsWifiLbl.textContent = 'No Internet';
          setWifiTitle.textContent = 'No Internet Connection';
          setWifiSub.textContent = 'Local Windows 11 apps stay active offline';
          setToggleWifiBtn.textContent = 'Turn Wi-Fi OFF';
        } else {
          pill.textContent = 'Cloud Online';
          pill.className = 'pill-btn autosave-on';
          trayWifi.innerHTML = WIFI_ON_SVG;
          qsWifiBtn.classList.add('on');
          qsWifiIco.innerHTML = WIFI_ON_SVG;
          qsWifiLbl.textContent = 'Wi-Fi: ON';
          setWifiTitle.textContent = 'Wi-Fi: ON (Meerz-Cloud-5G)';
          setWifiSub.textContent = 'Connected to live cloud server & Chromium';
          setToggleWifiBtn.textContent = 'Turn Wi-Fi OFF';
        }
      }

      function toggleWifiState() {
        wifiEnabled = !wifiEnabled;
        try { localStorage.setItem('meerz_win11_wifi', wifiEnabled ? '1' : '0'); } catch(e){}
        updateWifiAndNetUi();
        if (!wifiEnabled && ws) {
          try { ws.close(); } catch(e){}
          ws = null;
          wsInitialized = false;
        } else if (wifiEnabled && isOnline && !IS_LOCAL_FILE && (!ws || ws.readyState !== 1)) {
          connectWs();
        }
        showToast(wifiEnabled ? 'Wi-Fi turned ON' : 'Wi-Fi turned OFF');
      }
      updateWifiAndNetUi();

      if (IS_LOCAL_FILE && SERVER_ORIGIN) {
        function checkServerSwitch() {
          if (!wifiEnabled) return;
          fetch(SERVER_ORIGIN + '/api/pc/ping')
            .then(function(r) { return r.json(); })
            .then(function(d) {
              if (d && d.ok) {
                document.getElementById('netStatusPill').textContent = 'Connecting Server...';
                window.location.replace(SERVER_ORIGIN + '/pc');
              }
            })
            .catch(function() {});
        }
        checkServerSwitch();
        setInterval(checkServerSwitch, 4000);
      }

      window.addEventListener('online', function() {
        isOnline = true;
        updateWifiAndNetUi();
        if (wifiEnabled && !IS_LOCAL_FILE && (!ws || ws.readyState !== 1)) connectWs();
      });
      window.addEventListener('offline', function() {
        isOnline = false;
        updateWifiAndNetUi();
      });

      // Battery Percentage Detection (Real Chromebook Battery API + Live Tray Updates)
      function updateBatteryUi(levelPct, isCharging) {
        var pct = Math.max(1, Math.min(100, Math.round(levelPct)));
        var txt = pct + '%' + (isCharging ? ' (Charging)' : '');
        document.getElementById('trayBatPct').textContent = pct + '%';
        document.getElementById('qsBatText').textContent = 'Battery: ' + txt;
        document.getElementById('abBattery').textContent = txt;
        var fillW = Math.max(2, Math.round((pct / 100) * 12));
        var col = pct <= 20 ? '#ef4444' : (isCharging ? '#38bdf8' : '#4ade80');
        document.getElementById('trayBatIco').innerHTML =
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#f1f5f9" stroke-width="1.8">' +
          '<rect x="2" y="7" width="17" height="10" rx="2"/>' +
          '<rect x="4" y="9" width="' + fillW + '" height="6" rx="1" fill="' + col + '" stroke="none"/>' +
          '<line x1="21" y1="10" x2="21" y2="14" stroke-width="2" stroke-linecap="round"/></svg>';
      }
      if (navigator.getBattery) {
        navigator.getBattery().then(function(bat) {
          function refreshBat() { updateBatteryUi(bat.level * 100, bat.charging); }
          refreshBat();
          bat.addEventListener('levelchange', refreshBat);
          bat.addEventListener('chargingchange', refreshBat);
        }).catch(function() { updateBatteryUi(94, true); });
      } else {
        updateBatteryUi(94, true);
      }

      // ======================================================================
      // BINARY WEBSOCKET CLOUD CHROME ENGINE
      // ======================================================================
      var latestBinaryFrame = null;
      var drawingFrame = false;
      var decoderImg = new Image();
      var activeObjectUrl = null;

      decoderImg.onload = function() {
        if (decoderImg.naturalWidth > 0 && decoderImg.naturalHeight > 0) {
          if (canvas.width !== decoderImg.naturalWidth || canvas.height !== decoderImg.naturalHeight) {
            canvas.width = decoderImg.naturalWidth;
            canvas.height = decoderImg.naturalHeight;
          }
          remoteW = decoderImg.naturalWidth;
          remoteH = decoderImg.naturalHeight;
          ctx.drawImage(decoderImg, 0, 0);
        }
        if (activeObjectUrl) { URL.revokeObjectURL(activeObjectUrl); activeObjectUrl = null; }
        drawingFrame = false;
        connBanner.style.display = 'none';
        if (latestBinaryFrame) {
          var next = latestBinaryFrame;
          latestBinaryFrame = null;
          paintBinaryFrame(next);
        }
      };
      decoderImg.onerror = function() {
        if (activeObjectUrl) { URL.revokeObjectURL(activeObjectUrl); activeObjectUrl = null; }
        drawingFrame = false;
      };

      function paintBinaryFrame(arrayBuf) {
        if (drawingFrame) { latestBinaryFrame = arrayBuf; return; }
        drawingFrame = true;
        var blob = new Blob([arrayBuf], { type: 'image/jpeg' });
        activeObjectUrl = URL.createObjectURL(blob);
        decoderImg.src = activeObjectUrl;
      }

      function sendMsg(obj) {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
      }

      function launchNormalApp(key, url, title, logoUrl, iconKey) {
        var safeKey = String(key || 'app').replace(/[^a-zA-Z0-9_]/g, '_');
        var targetName = 'meerz_norm_' + safeKey;
        var entry = normalWinMap[safeKey];
        if (entry && entry.win && !entry.win.closed) {
          try {
            window.open('', targetName);
            entry.win.focus();
          } catch (e) {}
          showToast('Switched to running ' + (title || key) + ' tab');
          renderWinTaskbar();
          return;
        }
        var w = window.open(url, targetName);
        if (w) {
          normalWinMap[safeKey] = {
            key: safeKey,
            name: title || 'App',
            url: url,
            logoUrl: logoUrl || '',
            iconKey: iconKey || 'globe',
            win: w
          };
          try { w.focus(); } catch (e) {}
          renderWinTaskbar();
        }
      }

      setInterval(function() {
        var changed = false;
        for (var k in normalWinMap) {
          if (Object.prototype.hasOwnProperty.call(normalWinMap, k)) {
            if (!normalWinMap[k].win || normalWinMap[k].win.closed) {
              delete normalWinMap[k];
              changed = true;
            }
          }
        }
        if (changed) renderWinTaskbar();
      }, 1500);

      function openUrlInCloudChrome(url, forceNew) {
        if (!url) return;
        if (!wifiEnabled || IS_LOCAL_FILE || !isOnline) {
          showToast('Turn Wi-Fi ON (Internet required) to open in Cloud Chrome.');
          return;
        }
        openPcWindow('win-chrome');
        if (ws && ws.readyState === 1) {
          sendMsg({ type: 'openOrFocusTab', url: url, forceNew: !!forceNew });
        } else {
          pendingCloudUrl = url;
          connectWs();
        }
      }

      function syncBrowserHostSlot() {
        if (isPcMode) {
          if (browserStageHost.parentNode !== winBrowserSlot) winBrowserSlot.appendChild(browserStageHost);
          browserFullSlot.style.display = 'none';
        } else {
          if (browserStageHost.parentNode !== browserFullSlot) browserFullSlot.appendChild(browserStageHost);
          browserFullSlot.style.display = 'flex';
        }
      }
      syncBrowserHostSlot();

      function renderTabsInto(container, tabs, activeId) {
        container.innerHTML = '';
        if (!tabs || !tabs.length) return;
        for (var i = 0; i < tabs.length; i++) {
          (function(t) {
            var div = document.createElement('div');
            div.className = 'tab-item' + (t.id === activeId ? ' active' : '');
            var title = document.createElement('span');
            title.className = 'tab-title';
            title.textContent = (t.loading ? '... ' : '') + (t.title || t.url || 'New Tab');
            div.appendChild(title);
            div.addEventListener('click', function() { sendMsg({ type: 'switchTab', tabId: t.id }); });
            if (tabs.length > 1) {
              var cls = document.createElement('button');
              cls.className = 'tab-close';
              cls.type = 'button';
              cls.textContent = '×';
              cls.addEventListener('click', function(ev) { ev.stopPropagation(); sendMsg({ type: 'closeTab', tabId: t.id }); });
              div.appendChild(cls);
            }
            container.appendChild(div);
          })(tabs[i]);
        }
      }

      function renderBookmarksAndHub(hubData) {
        if (!hubData) return;
        var on = !!hubData.autoSave;
        var label = on ? 'Auto-Save: ON' : 'Auto-Save: OFF';
        var cls = on ? 'pill-btn autosave-on' : 'pill-btn';
        document.getElementById('btnAutoSave').textContent = label;
        document.getElementById('btnAutoSave').className = cls;
        document.getElementById('hubToggleAutoSave').textContent = label;
        document.getElementById('hubToggleAutoSave').className = cls;
        document.getElementById('btnWinAutoSave').textContent = on ? 'Auto-Save' : 'Save OFF';
        document.getElementById('btnWinAutoSave').className = cls;

        if (hubData.lastSavedAt) {
          document.getElementById('hubSavedLbl').textContent = 'Saved: ' + new Date(hubData.lastSavedAt).toLocaleTimeString();
        }

        bmList.innerHTML = '';
        var bms = hubData.bookmarks || [];
        for (var i = 0; i < bms.length; i++) {
          (function(bm) {
            if (bm.url && bm.url.indexOf('youtube.com') !== -1) {
              var ya = document.createElement('button');
              ya.type = 'button';
              ya.className = 'bm-btn';
              ya.textContent = bm.title + ' (Browser)';
              ya.addEventListener('click', function() { launchNormalApp('youtube', bm.url, bm.title, '', 'youtube'); });
              bmList.appendChild(ya);
              return;
            }
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'bm-btn';
            b.textContent = bm.title;
            b.addEventListener('click', function() {
              canvas.focus(); isFocusedOnScreen = true;
              sendMsg({ type: 'navigate', url: bm.url });
            });
            bmList.appendChild(b);
          })(bms[i]);
        }

        var hb = document.getElementById('hubBookmarksList');
        hb.innerHTML = '';
        for (var j = 0; j < bms.length; j++) {
          (function(bm) {
            var row = document.createElement('div');
            row.className = 'hist-item';
            row.innerHTML = '<div class="hist-meta"><div class="hist-title"></div><div class="hist-url"></div></div><button class="tab-close" type="button">×</button>';
            row.querySelector('.hist-title').textContent = bm.title;
            row.querySelector('.hist-url').textContent = bm.url;
            row.addEventListener('click', function() { sendMsg({ type: 'navigate', url: bm.url }); hubDrawer.classList.remove('open'); });
            row.querySelector('.tab-close').addEventListener('click', function(ev) { ev.stopPropagation(); sendMsg({ type: 'removeBookmark', url: bm.url }); });
            hb.appendChild(row);
          })(bms[j]);
        }

        var hh = document.getElementById('hubHistoryList');
        hh.innerHTML = '';
        var hist = hubData.history || [];
        if (hist.length === 0) {
          hh.innerHTML = '<div style="font-size:12px;color:#94a3b8;">No history recorded yet.</div>';
        } else {
          for (var k = 0; k < hist.length; k++) {
            (function(item) {
              var row = document.createElement('div');
              row.className = 'hist-item';
              row.innerHTML = '<div class="hist-meta"><div class="hist-title"></div><div class="hist-url"></div></div>';
              row.querySelector('.hist-title').textContent = item.title || item.url;
              row.querySelector('.hist-url').textContent = item.url;
              row.addEventListener('click', function() { openUrlInCloudChrome(item.url); hubDrawer.classList.remove('open'); });
              hh.appendChild(row);
            })(hist[k]);
          }
        }

        var notesEl = document.getElementById('hubNotesArea');
        if (typeof hubData.notes === 'string' && document.activeElement !== notesEl) notesEl.value = hubData.notes;
      }

      function connectWs() {
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) return;
        if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
        var proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        var wsUrl = proto + '//' + window.location.host + '/ws/browser';
        connBanner.style.display = 'block';
        connBanner.textContent = 'Connecting to Cloud Chrome...';

        ws = new WebSocket(wsUrl);
        ws.binaryType = 'arraybuffer';

        ws.onopen = function() {
          connBanner.textContent = 'Restoring saved tabs & session...';
          var queuedUrl = pendingCloudUrl || '';
          pendingCloudUrl = '';
          var initialUrl = '';
          var m = window.location.search.match(/[?&]url=([^&]+)/);
          if (m) initialUrl = decodeURIComponent(m[1]);
          sendMsg({ type: 'init', url: initialUrl });
          if (queuedUrl) sendMsg({ type: 'openOrFocusTab', url: queuedUrl });
          wsInitialized = true;
        };

        ws.onmessage = function(ev) {
          if (ev.data instanceof ArrayBuffer) {
            paintBinaryFrame(ev.data);
            return;
          }
          try {
            var msg = JSON.parse(ev.data);
            if (msg.type === 'state') {
              if (msg.frameW) remoteW = msg.frameW;
              if (msg.frameH) remoteH = msg.frameH;
              if (msg.url) {
                if (document.activeElement !== urlInput) urlInput.value = msg.url;
                if (document.activeElement !== wUrlInput) wUrlInput.value = msg.url;
              }
              if (msg.title) {
                document.getElementById('winChromeTitle').textContent = 'Google Chrome — ' + msg.title;
              }
              if (msg.qualityMode) selQuality.value = msg.qualityMode;
              if (msg.tabs) {
                runningCloudTabList = msg.tabs;
                activeCloudTabId = msg.activeTabId || '';
                renderTabsInto(tabsWrap, msg.tabs, msg.activeTabId);
                renderTabsInto(winTabsWrap, msg.tabs, msg.activeTabId);
                renderWinTaskbar();
              }
              if (msg.hub) renderBookmarksAndHub(msg.hub);
            } else if (msg.type === 'download') {
              var toast = document.getElementById('dlToast');
              document.getElementById('dlName').textContent = 'Saved: ' + msg.filename;
              document.getElementById('dlLink').href = msg.url;
              toast.style.display = 'block';
              setTimeout(function() { toast.style.display = 'none'; }, 15000);
            } else if (msg.type === 'error') {
              connBanner.style.display = 'block';
              connBanner.textContent = msg.message || 'Browser error';
            }
          } catch (e) {}
        };

        ws.onclose = function() {
          wsInitialized = false;
          if (isOnline && wifiEnabled && !IS_LOCAL_FILE && (!isPcMode || document.getElementById('win-chrome').classList.contains('open'))) {
            connBanner.style.display = 'block';
            connBanner.textContent = 'Reconnecting Cloud Chrome...';
            setTimeout(connectWs, 1500);
          }
        };
      }

      function mapCoords(clientX, clientY) {
        var rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return { x: 0, y: 0 };
        var x = Math.round(((clientX - rect.left) / rect.width) * remoteW);
        var y = Math.round(((clientY - rect.top) / rect.height) * remoteH);
        return { x: Math.max(0, Math.min(remoteW - 1, x)), y: Math.max(0, Math.min(remoteH - 1, y)) };
      }

      canvas.addEventListener('mousedown', function(e) {
        isFocusedOnScreen = true;
        canvas.focus();
        appRoot.classList.remove('peek-open');
        var pt = mapCoords(e.clientX, e.clientY);
        var btn = e.button === 2 ? 'right' : (e.button === 1 ? 'middle' : 'left');
        sendMsg({ type: 'mousedown', x: pt.x, y: pt.y, button: btn });
      });
      canvas.addEventListener('mouseup', function(e) {
        var pt = mapCoords(e.clientX, e.clientY);
        var btn = e.button === 2 ? 'right' : (e.button === 1 ? 'middle' : 'left');
        sendMsg({ type: 'mouseup', x: pt.x, y: pt.y, button: btn });
      });
      canvas.addEventListener('mousemove', function(e) {
        var now = Date.now();
        if (now - moveThrottle < 35) return;
        moveThrottle = now;
        var pt = mapCoords(e.clientX, e.clientY);
        sendMsg({ type: 'mousemove', x: pt.x, y: pt.y });
      });
      canvas.addEventListener('contextmenu', function(e) { e.preventDefault(); });
      canvas.addEventListener('wheel', function(e) {
        e.preventDefault();
        sendMsg({ type: 'wheel', deltaX: Math.round(e.deltaX), deltaY: Math.round(e.deltaY) });
      });

      window.addEventListener('keydown', function(e) {
        if (e.key === 'F9') { e.preventDefault(); toggleMaxView(); return; }
        var active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
        if (!isFocusedOnScreen && active !== canvas && active !== document.body) return;
        if (e.ctrlKey || e.metaKey) {
          var k = e.key.toLowerCase();
          if (k === 'a' || k === 'c' || k === 'x' || k === 'z') { e.preventDefault(); sendMsg({ type: 'shortcut', key: k }); return; }
          if (k === 'r') { e.preventDefault(); sendMsg({ type: 'reload' }); return; }
          return;
        }
        e.preventDefault();
        sendMsg({ type: 'keydown', key: e.key });
      });
      document.addEventListener('mousedown', function(e) { if (e.target !== canvas) isFocusedOnScreen = false; });

      function toggleMaxView() {
        var isMax = appRoot.classList.toggle('max-view');
        appRoot.classList.remove('peek-open');
        var b = document.getElementById('btnMaxView');
        b.classList.toggle('active', isMax);
        b.textContent = isMax ? 'Show Search Bar' : 'Hide Search Bar';
      }
      function toggleFullscreen() {
        var el = document.documentElement;
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          if (el.requestFullscreen) el.requestFullscreen();
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        }
      }

      document.getElementById('btnShowPeek').addEventListener('click', function() { appRoot.classList.toggle('peek-open'); });
      document.getElementById('btnMaxView').addEventListener('click', toggleMaxView);
      document.getElementById('btnFullscreen').addEventListener('click', toggleFullscreen);
      document.getElementById('btnWinFull').addEventListener('click', toggleFullscreen);
      document.getElementById('btnStartFull').addEventListener('click', function() { startMenu.classList.remove('open'); toggleFullscreen(); });
      document.getElementById('wBtnHideBar').addEventListener('click', function() {
        var wc = document.getElementById('win-chrome');
        if (wc) wc.classList.add('chrome-hide-bar');
        showToast('Search bar hidden — click "Show Search Bar" at top anytime');
      });
      document.getElementById('wBtnShowBar').addEventListener('click', function() {
        var wc = document.getElementById('win-chrome');
        if (wc) wc.classList.remove('chrome-hide-bar');
      });
      document.getElementById('wBtnMaxScreen').addEventListener('click', function() {
        isPcMode = false;
        appRoot.classList.remove('pc-mode');
        syncBrowserHostSlot();
        if (!appRoot.classList.contains('max-view')) toggleMaxView();
      });

      document.getElementById('btnExpandBrowser').addEventListener('click', function() {
        isPcMode = false;
        appRoot.classList.remove('pc-mode');
        syncBrowserHostSlot();
        if (!ws || ws.readyState !== 1) connectWs();
      });
      document.getElementById('btnEnterPc').addEventListener('click', function() {
        isPcMode = true;
        appRoot.classList.add('pc-mode');
        appRoot.classList.remove('max-view');
        appRoot.classList.remove('peek-open');
        syncBrowserHostSlot();
      });

      document.getElementById('urlForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var v = urlInput.value.trim();
        if (!v) return;
        canvas.focus(); isFocusedOnScreen = true;
        appRoot.classList.remove('peek-open');
        sendMsg({ type: 'navigate', url: v });
      });
      document.getElementById('wUrlForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var v = wUrlInput.value.trim();
        if (!v) return;
        canvas.focus(); isFocusedOnScreen = true;
        sendMsg({ type: 'navigate', url: v });
      });

      document.getElementById('btnBack').addEventListener('click', function() { sendMsg({ type: 'back' }); });
      document.getElementById('btnFwd').addEventListener('click', function() { sendMsg({ type: 'forward' }); });
      document.getElementById('btnReload').addEventListener('click', function() { sendMsg({ type: 'reload' }); });
      document.getElementById('btnNewTab').addEventListener('click', function() { sendMsg({ type: 'newTab' }); });
      document.getElementById('wBtnBack').addEventListener('click', function() { sendMsg({ type: 'back' }); });
      document.getElementById('wBtnFwd').addEventListener('click', function() { sendMsg({ type: 'forward' }); });
      document.getElementById('wBtnReload').addEventListener('click', function() { sendMsg({ type: 'reload' }); });
      document.getElementById('winNewTab').addEventListener('click', function() { sendMsg({ type: 'newTab' }); });

      selQuality.addEventListener('change', function() { sendMsg({ type: 'setQuality', quality: selQuality.value }); });
      document.getElementById('btnPinCurrent').addEventListener('click', function() { sendMsg({ type: 'pinBookmark' }); });
      document.getElementById('wBtnPin').addEventListener('click', function() { sendMsg({ type: 'pinBookmark' }); });

      document.getElementById('btnSendText').addEventListener('click', function() {
        var t = pasteInput.value;
        if (!t) return;
        sendMsg({ type: 'insertText', text: t });
        pasteInput.value = '';
        canvas.focus(); isFocusedOnScreen = true;
      });
      pasteInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('btnSendText').click(); } });

      document.getElementById('btnAutoSave').addEventListener('click', function() { sendMsg({ type: 'toggleAutoSave' }); });
      document.getElementById('btnWinAutoSave').addEventListener('click', function() { sendMsg({ type: 'toggleAutoSave' }); });
      document.getElementById('hubToggleAutoSave').addEventListener('click', function() { sendMsg({ type: 'toggleAutoSave' }); });
      document.getElementById('hubSaveNow').addEventListener('click', function() { sendMsg({ type: 'saveSessionNow' }); });
      document.getElementById('hubClearHist').addEventListener('click', function() { sendMsg({ type: 'clearHistory' }); });
      document.getElementById('hubSaveNotes').addEventListener('click', function() { sendMsg({ type: 'saveNotes', notes: document.getElementById('hubNotesArea').value }); });
      document.getElementById('btnHub').addEventListener('click', function() { hubDrawer.classList.toggle('open'); });
      document.getElementById('btnWinHub').addEventListener('click', function() { hubDrawer.classList.toggle('open'); });
      document.getElementById('btnStartHub').addEventListener('click', function() { startMenu.classList.remove('open'); hubDrawer.classList.toggle('open'); });
      document.getElementById('btnCloseHub').addEventListener('click', function() { hubDrawer.classList.remove('open'); });

      // ====================================================================
      // WINDOWS 11 WINDOW MANAGER & TASKBAR SYNC (DIRECT DESKTOP BOOT)
      // ====================================================================
      var topZ = 25;
      var pinnedWinIds = ['win-chrome', 'win-files', 'win-c-ide', 'win-apps', 'win-settings'];

      function syncPinnedTaskbarStates() {
        for (var i = 0; i < pinnedWinIds.length; i++) {
          var id = pinnedWinIds[i];
          var w = document.getElementById(id);
          var tb = document.getElementById('tb-' + id);
          if (!w || !tb) continue;
          var isRun = w.getAttribute('data-running') === '1' || w.classList.contains('open');
          tb.classList.toggle('running', isRun);
          tb.classList.toggle('focused', w.classList.contains('open') && w.classList.contains('focused'));
        }
        var tbYt = document.getElementById('tb-youtube');
        if (tbYt) {
          var ytRun = !!(normalWinMap.youtube && normalWinMap.youtube.win && !normalWinMap.youtube.win.closed);
          tbYt.classList.toggle('running', ytRun);
        }
      }

      function focusPcWindow(winEl) {
        topZ++;
        winEl.style.zIndex = String(topZ);
        var all = document.querySelectorAll('.pc-win');
        for (var i = 0; i < all.length; i++) all[i].classList.remove('focused');
        winEl.classList.add('focused');
        renderWinTaskbar();
      }
      function openPcWindow(id) {
        var winEl = document.getElementById(id);
        if (!winEl) return;
        var wasOpen = winEl.classList.contains('open');
        winEl.classList.add('open');
        winEl.setAttribute('data-running', '1');
        if (!wasOpen && winEl.getAttribute('data-user-unmax') !== '1') {
          winEl.classList.add('maximized');
        }
        focusPcWindow(winEl);
        startMenu.classList.remove('open');
        qsFlyout.classList.remove('open');
        calFlyout.classList.remove('open');
        if (id === 'win-chrome' && wifiEnabled && isOnline && !IS_LOCAL_FILE && (!ws || ws.readyState !== 1)) {
          connectWs();
        }
        if (id === 'win-files') loadFilesDir(fmCwd);
        if (id === 'win-settings') refreshSettingsSys();
        if (id === 'win-recycle') renderRecycleBin();
        if (id === 'win-taskmgr' && window.refreshTaskManagerGlobal) window.refreshTaskManagerGlobal();
      }
      function resolveWebTabIconHtml(tabUrl) {
        var low = String(tabUrl || '').toLowerCase();
        var customs = getCustomIcons();
        for (var ci = 0; ci < customs.length; ci++) {
          var cUrl = String(customs[ci].url || '').toLowerCase().replace('https://', '').replace('http://', '').replace('www.', '').split('/')[0];
          if (cUrl && low.indexOf(cUrl) !== -1) {
            if (customs[ci].logoUrl) {
              return '<img src="' + customs[ci].logoUrl.replace(/"/g, '&quot;') + '" alt="" onerror="this.outerHTML=window.__TB_GLOBE_SVG" />';
            }
            if (DESKTOP_ICON_SVGS[customs[ci].iconKey]) return DESKTOP_ICON_SVGS[customs[ci].iconKey];
          }
        }
        if (low.indexOf('mail.google.com') !== -1) return APP_WEB_ICONS.gmail;
        if (low.indexOf('web.whatsapp.com') !== -1 || low.indexOf('whatsapp.com') !== -1) return APP_WEB_ICONS.whatsapp;
        if (low.indexOf('youtube.com') !== -1) return APP_WEB_ICONS.youtube;
        var fav = window.getSiteFaviconUrl ? window.getSiteFaviconUrl(tabUrl) : '';
        if (fav) {
          return '<img src="' + fav.replace(/"/g, '&quot;') + '" alt="" onerror="this.outerHTML=window.__TB_GLOBE_SVG" />';
        }
        return APP_WEB_ICONS.globe;
      }
      window.__TB_GLOBE_SVG = APP_WEB_ICONS.globe;

      function renderWinTaskbar() {
        syncPinnedTaskbarStates();
        var bar = document.getElementById('winTaskbarWindows');
        bar.innerHTML = '';
        var wins = document.querySelectorAll('.pc-win');
        for (var i = 0; i < wins.length; i++) {
          (function(w) {
            var isRun = w.getAttribute('data-running') === '1' || w.classList.contains('open');
            if (!isRun) return;
            if (pinnedWinIds.indexOf(w.id) !== -1) return;
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tb-app-btn running' + (w.classList.contains('open') && w.classList.contains('focused') ? ' focused' : '');
            btn.title = w.getAttribute('data-title') || 'App';
            btn.innerHTML = APP_MINI_ICONS[w.id] || APP_MINI_ICONS['win-apps'];
            btn.addEventListener('click', function() { openPcWindow(w.id); });
            bar.appendChild(btn);
          })(wins[i]);
        }

        // Running custom Normal Browser apps (besides pinned YouTube)
        for (var nk in normalWinMap) {
          if (!Object.prototype.hasOwnProperty.call(normalWinMap, nk)) continue;
          if (nk === 'youtube') continue;
          (function(entry) {
            if (!entry.win || entry.win.closed) return;
            var nb = document.createElement('button');
            nb.type = 'button';
            nb.className = 'tb-app-btn running';
            nb.title = entry.name + ' (Running Browser Tab)';
            nb.innerHTML = entry.logoUrl ? ('<img src="' + entry.logoUrl.replace(/"/g, '&quot;') + '" alt="" />') : (APP_WEB_ICONS.globe);
            nb.addEventListener('click', function() { launchNormalApp(entry.key, entry.url, entry.name, entry.logoUrl, entry.iconKey); });
            bar.appendChild(nb);
          })(normalWinMap[nk]);
        }

        // Running Cloud Chrome open web app tabs (visible until closed)
        var chromeWin = document.getElementById('win-chrome');
        var chromeActive = chromeWin && chromeWin.classList.contains('open') && chromeWin.classList.contains('focused');
        for (var ti = 0; ti < runningCloudTabList.length; ti++) {
          (function(tab) {
            var u = String(tab.url || '');
            var isDefaultBlank = (u === 'https://www.google.com/' || u === 'https://www.google.com' || u === 'about:blank');
            if (isDefaultBlank && runningCloudTabList.length === 1) return;
            var tbTab = document.createElement('button');
            tbTab.type = 'button';
            tbTab.className = 'tb-app-btn running' + (chromeActive && tab.id === activeCloudTabId ? ' focused' : '');
            tbTab.title = (tab.title || tab.url || 'Cloud Tab') + ' (Click to Switch)';
            tbTab.innerHTML = resolveWebTabIconHtml(u);
            tbTab.addEventListener('click', function() {
              openPcWindow('win-chrome');
              sendMsg({ type: 'switchTab', tabId: tab.id });
            });
            bar.appendChild(tbTab);
          })(runningCloudTabList[ti]);
        }
      }

      var launchers = document.querySelectorAll('[data-open-win]');
      for (var li = 0; li < launchers.length; li++) {
        (function(el) {
          el.addEventListener('click', function() { openPcWindow(el.getAttribute('data-open-win')); });
        })(launchers[li]);
      }

      var normalLaunchers = document.querySelectorAll('.normal-url-launch');
      for (var nl = 0; nl < normalLaunchers.length; nl++) {
        (function(el) {
          el.addEventListener('click', function() {
            startMenu.classList.remove('open');
            launchNormalApp(
              el.getAttribute('data-normal-key') || 'youtube',
              el.getAttribute('data-normal-url') || 'https://www.youtube.com/',
              el.getAttribute('data-normal-name') || 'YouTube',
              '',
              'youtube'
            );
          });
        })(normalLaunchers[nl]);
      }

      var cloudLaunchers = document.querySelectorAll('.cloud-url-launch');
      for (var cl = 0; cl < cloudLaunchers.length; cl++) {
        (function(el) {
          el.addEventListener('click', function() {
            startMenu.classList.remove('open');
            openUrlInCloudChrome(el.getAttribute('data-cloud-url'));
          });
        })(cloudLaunchers[cl]);
      }

      document.getElementById('btnWinStart').addEventListener('click', function(ev) {
        ev.stopPropagation();
        qsFlyout.classList.remove('open');
        calFlyout.classList.remove('open');
        startMenu.classList.toggle('open');
      });
      document.getElementById('tbSearchInp').addEventListener('focus', function() {
        qsFlyout.classList.remove('open');
        calFlyout.classList.remove('open');
        startMenu.classList.add('open');
        setTimeout(function() { document.getElementById('startSearchInp').focus(); }, 40);
      });

      document.getElementById('btnTrayQuickSettings').addEventListener('click', function(ev) {
        ev.stopPropagation();
        startMenu.classList.remove('open');
        calFlyout.classList.remove('open');
        qsFlyout.classList.toggle('open');
      });
      document.getElementById('winClock').addEventListener('click', function(ev) {
        ev.stopPropagation();
        startMenu.classList.remove('open');
        qsFlyout.classList.remove('open');
        renderCalendarFlyout();
        calFlyout.classList.toggle('open');
      });

      document.addEventListener('click', function(e) {
        if (!startMenu.contains(e.target) && e.target !== document.getElementById('btnWinStart') && e.target !== document.getElementById('tbSearchInp')) {
          startMenu.classList.remove('open');
        }
        if (!qsFlyout.contains(e.target) && !document.getElementById('btnTrayQuickSettings').contains(e.target)) {
          qsFlyout.classList.remove('open');
        }
        if (!calFlyout.contains(e.target) && !document.getElementById('winClock').contains(e.target)) {
          calFlyout.classList.remove('open');
        }
        if (!ctxMenu.contains(e.target)) {
          ctxMenu.classList.remove('open');
        }
      });

      document.getElementById('startSearchInp').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          var q = this.value.trim();
          if (!q) return;
          startMenu.classList.remove('open');
          openUrlInCloudChrome('https://www.google.com/search?q=' + encodeURIComponent(q), true);
        }
      });
      document.getElementById('btnShowDesktop').addEventListener('click', function() {
        var all = document.querySelectorAll('.pc-win');
        for (var i = 0; i < all.length; i++) {
          all[i].classList.remove('open');
          all[i].classList.remove('focused');
        }
        renderWinTaskbar();
      });

      var allWins = document.querySelectorAll('.pc-win');
      for (var wi = 0; wi < allWins.length; wi++) {
        (function(winEl) {
          winEl.addEventListener('mousedown', function() { focusPcWindow(winEl); });
          var tb = winEl.querySelector('.win-titlebar');
          var minBtn = winEl.querySelector('.win-min');
          var maxBtn = winEl.querySelector('.win-max');
          var clsBtn = winEl.querySelector('.win-cls');
          if (minBtn) minBtn.addEventListener('click', function(e) { e.stopPropagation(); winEl.classList.remove('open'); winEl.classList.remove('focused'); renderWinTaskbar(); });
          if (clsBtn) clsBtn.addEventListener('click', function(e) { e.stopPropagation(); winEl.classList.remove('open'); winEl.classList.remove('focused'); winEl.removeAttribute('data-running'); winEl.removeAttribute('data-user-unmax'); renderWinTaskbar(); });
          if (maxBtn) maxBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            winEl.classList.toggle('maximized');
            if (winEl.classList.contains('maximized')) winEl.removeAttribute('data-user-unmax');
            else winEl.setAttribute('data-user-unmax', '1');
          });
          tb.addEventListener('mousedown', function(e) {
            if (e.target.tagName === 'BUTTON' || winEl.classList.contains('maximized')) return;
            var startX = e.clientX - winEl.offsetLeft;
            var startY = e.clientY - winEl.offsetTop;
            function onMove(ev) {
              winEl.style.left = Math.max(0, ev.clientX - startX) + 'px';
              winEl.style.top = Math.max(0, ev.clientY - startY) + 'px';
            }
            function onUp() {
              document.removeEventListener('mousemove', onMove);
              document.removeEventListener('mouseup', onUp);
            }
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
          });
        })(allWins[wi]);
      }

      // ====================================================================
      // CLOUD APPS & CUSTOM DESKTOP ICON BUILDER (ONLY YOUTUBE = NORMAL BROWSER)
      // ====================================================================
      var selectedNewIconKey = 'globe';
      function getCustomIcons() {
        try {
          var arr = JSON.parse(localStorage.getItem('meerz_win11_custom_icons') || '[]');
          return Array.isArray(arr) ? arr : [];
        } catch(e) { return []; }
      }
      function saveCustomIcons(arr) {
        try { localStorage.setItem('meerz_win11_custom_icons', JSON.stringify(arr)); } catch(e){}
      }
      function getRecycleItems() {
        try {
          var arr = JSON.parse(localStorage.getItem('meerz_win11_recycle') || '[]');
          return Array.isArray(arr) ? arr : [];
        } catch(e) { return []; }
      }
      function saveRecycleItems(arr) {
        try { localStorage.setItem('meerz_win11_recycle', JSON.stringify(arr)); } catch(e){}
      }

      window.renderWinTaskbarGlobal = renderWinTaskbar;

      function renderDesktopCustomIcons() {
        var olds = winIconsGrid.querySelectorAll('.custom-desktop-ico');
        for (var oi = 0; oi < olds.length; oi++) olds[oi].parentNode.removeChild(olds[oi]);
        var addTile = document.getElementById('btnDesktopAddIcon');
        var customs = getCustomIcons();
        var setList = document.getElementById('setCustomIconsList');
        setList.innerHTML = '';

        if (customs.length === 0) {
          setList.innerHTML = '<div style="font-size:12px;color:#94a3b8;">No custom desktop icons yet. Click "+ Add New Icon" to create one.</div>';
        }

        for (var i = 0; i < customs.length; i++) {
          (function(item, idx) {
            var isNormal = item.openMode === 'normal';
            var el = document.createElement('button');
            el.type = 'button';
            if (isNormal) {
              el.addEventListener('click', function() { launchNormalApp('custom_' + idx, item.url, item.name, item.logoUrl || '', item.iconKey || 'globe'); });
            } else {
              el.addEventListener('click', function() { openUrlInCloudChrome(item.url); });
            }
            el.className = 'w-icon custom-desktop-ico';
            el.title = item.name + (isNormal ? ' (Normal Browser — Reuses Tab)' : ' (Cloud Chrome)') + ' — Right-click to remove';
            var svg = DESKTOP_ICON_SVGS[item.iconKey] || DESKTOP_ICON_SVGS.globe;
            var icoWrap = document.createElement('div');
            icoWrap.className = 'w-ico-svg';
            if (item.logoUrl) {
              var img = document.createElement('img');
              img.src = item.logoUrl;
              img.alt = '';
              img.onerror = function() { icoWrap.innerHTML = svg; };
              icoWrap.appendChild(img);
            } else {
              icoWrap.innerHTML = svg;
            }
            var lbl = document.createElement('span');
            lbl.className = 'w-lbl';
            lbl.textContent = item.name;
            el.appendChild(icoWrap);
            el.appendChild(lbl);
            el.addEventListener('contextmenu', function(ev) {
              ev.preventDefault();
              ev.stopPropagation();
              deleteCustomIconAt(idx);
            });
            winIconsGrid.insertBefore(el, addTile);

            var row = document.createElement('div');
            row.className = 'file-row';
            row.innerHTML = '<span style="font-weight:500;"></span><div><button class="bm-btn c-open" type="button">Open</button><button class="bm-btn c-del" type="button" style="margin-right:0;">Remove</button></div>';
            row.querySelector('span').textContent = item.name + ' [' + (isNormal ? 'Normal' : 'Cloud') + '] (' + item.url + ')';
            row.querySelector('.c-open').addEventListener('click', function() {
              if (isNormal) launchNormalApp('custom_' + idx, item.url, item.name, item.logoUrl || '', item.iconKey || 'globe');
              else openUrlInCloudChrome(item.url);
            });
            row.querySelector('.c-del').addEventListener('click', function() { deleteCustomIconAt(idx); });
            setList.appendChild(row);
          })(customs[i], i);
        }
      }
      window.renderDesktopCustomIconsGlobal = renderDesktopCustomIcons;
      window.addDesktopShortcutItem = function(item) {
        if (!item || !item.name || !item.url) return;
        var customs = getCustomIcons();
        for (var ci = 0; ci < customs.length; ci++) {
          if (customs[ci].url === item.url && customs[ci].name === item.name) {
            showToast('"' + item.name + '" is already on Desktop');
            return;
          }
        }
        customs.push({
          name: item.name,
          url: item.url,
          iconKey: item.iconKey || 'globe',
          logoUrl: item.logoUrl || '',
          openMode: item.openMode === 'normal' ? 'normal' : 'cloud'
        });
        saveCustomIcons(customs);
        renderDesktopCustomIcons();
        showToast('Added "' + item.name + '" to Desktop!');
      };

      function deleteCustomIconAt(idx) {
        var customs = getCustomIcons();
        if (idx < 0 || idx >= customs.length) return;
        var removed = customs.splice(idx, 1)[0];
        saveCustomIcons(customs);
        var rec = getRecycleItems();
        rec.unshift(removed);
        saveRecycleItems(rec);
        renderDesktopCustomIcons();
        renderRecycleBin();
        showToast('Moved "' + removed.name + '" to Recycle Bin');
      }

      function renderRecycleBin() {
        var box = document.getElementById('recycleList');
        var rec = getRecycleItems();
        box.innerHTML = '';
        if (rec.length === 0) {
          box.innerHTML = '<div style="font-size:12px;color:#94a3b8;padding:12px;">Recycle Bin is empty.</div>';
          return;
        }
        for (var i = 0; i < rec.length; i++) {
          (function(item, idx) {
            var row = document.createElement('div');
            row.className = 'file-row';
            row.innerHTML = '<span></span><button class="bm-btn active" type="button" style="margin-right:0;">Restore</button>';
            row.querySelector('span').textContent = item.name + ' — ' + item.url;
            row.querySelector('button').addEventListener('click', function() {
              var cur = getRecycleItems();
              var rest = cur.splice(idx, 1)[0];
              saveRecycleItems(cur);
              var cIcons = getCustomIcons();
              cIcons.push(rest);
              saveCustomIcons(cIcons);
              renderDesktopCustomIcons();
              renderRecycleBin();
              showToast('Restored "' + rest.name + '" to Desktop');
            });
            box.appendChild(row);
          })(rec[i], i);
        }
      }
      document.getElementById('btnEmptyRecycle').addEventListener('click', function() {
        saveRecycleItems([]);
        renderRecycleBin();
      });

      function renderIconPicker() {
        var grid = document.getElementById('icoPickGrid');
        grid.innerHTML = '';
        for (var i = 0; i < ICON_CHOICES.length; i++) {
          (function(c) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'ico-pick-btn' + (selectedNewIconKey === c.key ? ' selected' : '');
            b.innerHTML = c.svg + '<span style="margin-top:4px;">' + c.label + '</span>';
            b.addEventListener('click', function() {
              selectedNewIconKey = c.key;
              renderIconPicker();
            });
            grid.appendChild(b);
          })(ICON_CHOICES[i]);
        }
      }
      function openAddIconModal() {
        startMenu.classList.remove('open');
        qsFlyout.classList.remove('open');
        ctxMenu.classList.remove('open');
        renderIconPicker();
        modalAddIcon.classList.add('open');
        setTimeout(function() { document.getElementById('newIconName').focus(); }, 40);
      }
      function closeAddIconModal() { modalAddIcon.classList.remove('open'); }
      document.getElementById('btnDesktopAddIcon').addEventListener('click', openAddIconModal);
      document.getElementById('btnAppsAddDesktop').addEventListener('click', openAddIconModal);
      document.getElementById('btnSetAddIcon').addEventListener('click', openAddIconModal);
      document.getElementById('btnStartAddIcon').addEventListener('click', openAddIconModal);
      document.getElementById('qsAddIconBtn').addEventListener('click', openAddIconModal);
      document.getElementById('btnCloseAddModal').addEventListener('click', closeAddIconModal);
      document.getElementById('btnCancelAddIcon').addEventListener('click', closeAddIconModal);

      document.getElementById('btnConfirmAddIcon').addEventListener('click', function() {
        var name = document.getElementById('newIconName').value.trim();
        var url = document.getElementById('newIconUrl').value.trim();
        if (!name || !url) { showToast('Please enter both Name and URL'); return; }
        if (url.indexOf('://') === -1) url = 'https://' + url;
        var autoLogo = document.getElementById('chkAutoLogo') ? document.getElementById('chkAutoLogo').checked : true;
        var openMode = document.getElementById('newIconOpenMode') ? document.getElementById('newIconOpenMode').value : 'cloud';
        var logoUrl = (autoLogo && window.getSiteFaviconUrl) ? window.getSiteFaviconUrl(url) : '';
        window.addDesktopShortcutItem({
          name: name,
          url: url,
          iconKey: selectedNewIconKey,
          logoUrl: logoUrl,
          openMode: openMode
        });
        document.getElementById('newIconName').value = '';
        document.getElementById('newIconUrl').value = '';
        var prevImg = document.getElementById('newIconLogoPreview');
        if (prevImg) prevImg.style.display = 'none';
        closeAddIconModal();
      });

      function renderCloudApps() {
        var grid = document.getElementById('cbAppsGrid');
        var sGrid = document.getElementById('startCbGrid');
        grid.innerHTML = '';
        sGrid.innerHTML = '';

        // Put YouTube FIRST as explicit Original Browser tile (Single Tab Reuse)
        var ytCard = document.createElement('button');
        ytCard.type = 'button';
        ytCard.className = 'cb-app-card';
        ytCard.innerHTML = '<div style="width:38px;height:38px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;">' + ${JSON.stringify(sizedIcon('youtube', 38))} + '</div><span style="font-size:11px;font-weight:600;">YouTube (Normal)</span>';
        ytCard.addEventListener('click', function() { launchNormalApp('youtube', 'https://www.youtube.com/', 'YouTube', '', 'youtube'); });
        grid.appendChild(ytCard);

        for (var i = 0; i < CLOUD_APPS_LIST.length; i++) {
          (function(app) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cb-app-card';
            b.innerHTML = '<div style="width:38px;height:38px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;">' + app.icon + '</div><span style="font-size:11px;font-weight:500;"></span>';
            b.querySelector('span').textContent = app.name;
            b.addEventListener('click', function() { openUrlInCloudChrome(app.url); });
            grid.appendChild(b);

            if (i < 6) {
              var st = document.createElement('button');
              st.type = 'button';
              st.className = 'start-tile';
              st.innerHTML = '<div class="start-tile-ico">' + app.icon + '</div><span class="start-tile-lbl"></span>';
              st.querySelector('.start-tile-lbl').textContent = app.name;
              st.addEventListener('click', function() { startMenu.classList.remove('open'); openUrlInCloudChrome(app.url); });
              sGrid.appendChild(st);
            }
          })(CLOUD_APPS_LIST[i]);
        }
      }
      renderCloudApps();
      renderDesktopCustomIcons();

      document.getElementById('cbLocalFileInp').addEventListener('change', function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        document.getElementById('cbLocalPreview').textContent = 'Selected File: ' + f.name + ' (' + Math.round(f.size/1024) + ' KB)';
      });

      // ====================================================================
      // DESKTOP CONTEXT MENU, QUICK SETTINGS & CALENDAR FLYOUTS
      // ====================================================================
      document.getElementById('winWorkspace').addEventListener('contextmenu', function(e) {
        if (e.target.closest && e.target.closest('.pc-win')) return;
        e.preventDefault();
        ctxMenu.style.left = Math.min(window.innerWidth - 235, e.clientX) + 'px';
        ctxMenu.style.top = Math.min(window.innerHeight - 250, e.clientY) + 'px';
        ctxMenu.classList.add('open');
      });
      document.getElementById('ctxOpenChrome').addEventListener('click', function() { ctxMenu.classList.remove('open'); openPcWindow('win-chrome'); });
      document.getElementById('ctxNewIcon').addEventListener('click', openAddIconModal);
      document.getElementById('ctxRefresh').addEventListener('click', function() { ctxMenu.classList.remove('open'); renderDesktopCustomIcons(); showToast('Desktop refreshed'); });
      document.getElementById('ctxPersonalize').addEventListener('click', function() { ctxMenu.classList.remove('open'); openPcWindow('win-settings'); switchSettingsTab('tab-person'); });
      document.getElementById('ctxAnimeWp').addEventListener('click', function() { ctxMenu.classList.remove('open'); if (window.applyAnimeRedEyeWallpaper) window.applyAnimeRedEyeWallpaper(false); });
      document.getElementById('ctxAbout').addEventListener('click', function() { ctxMenu.classList.remove('open'); openPcWindow('win-settings'); switchSettingsTab('tab-system'); });
      document.getElementById('ctxLock').addEventListener('click', function() { ctxMenu.classList.remove('open'); openLockScreen(); });
      document.getElementById('ctxToggleIconSize').addEventListener('click', function() {
        ctxMenu.classList.remove('open');
        var cur = 'md';
        try { cur = localStorage.getItem('meerz_win11_icosize') || 'md'; } catch(e){}
        var next = cur === 'md' ? 'lg' : (cur === 'lg' ? 'sm' : 'md');
        setIconSize(next);
      });

      // Brightness & Night Light Controls
      function applyBrightness(val) {
        var v = Math.max(35, Math.min(100, Number(val)));
        var opacity = (100 - v) / 115;
        document.getElementById('brightnessVeil').style.opacity = String(opacity);
        document.getElementById('qsBrightRange').value = String(v);
        document.getElementById('setBrightRange').value = String(v);
        document.getElementById('setBrightLbl').textContent = v + '%';
        try { localStorage.setItem('meerz_win11_bright', String(v)); } catch(e){}
      }
      document.getElementById('qsBrightRange').addEventListener('input', function() { applyBrightness(this.value); });
      document.getElementById('setBrightRange').addEventListener('input', function() { applyBrightness(this.value); });
      try { var sb = localStorage.getItem('meerz_win11_bright'); if (sb) applyBrightness(sb); } catch(e){}

      document.getElementById('qsVolRange').value = String(soundVolume);
      document.getElementById('qsVolRange').addEventListener('input', function() {
        soundVolume = Number(this.value);
        try { localStorage.setItem('meerz_win11_vol', String(soundVolume)); } catch(e){}
      });

      function toggleNightLight() {
        var on = document.getElementById('nightLightVeil').classList.toggle('active');
        document.getElementById('qsNightBtn').classList.toggle('on', on);
        try { localStorage.setItem('meerz_win11_night', on ? '1' : '0'); } catch(e){}
      }
      try {
        if (localStorage.getItem('meerz_win11_night') === '1') {
          document.getElementById('nightLightVeil').classList.add('active');
          document.getElementById('qsNightBtn').classList.add('on');
        }
      } catch(e){}
      document.getElementById('qsNightBtn').addEventListener('click', toggleNightLight);
      document.getElementById('setNightLightBtn').addEventListener('click', toggleNightLight);
      document.getElementById('qsWifiBtn').addEventListener('click', toggleWifiState);
      document.getElementById('setToggleWifiBtn').addEventListener('click', toggleWifiState);
      document.getElementById('qsAirplaneBtn').addEventListener('click', function() {
        var on = this.classList.toggle('on');
        if (on && wifiEnabled) toggleWifiState();
        else if (!on && !wifiEnabled) toggleWifiState();
      });
      document.getElementById('qsLockBtn').addEventListener('click', function() { qsFlyout.classList.remove('open'); openLockScreen(); });
      document.getElementById('qsFullBtn').addEventListener('click', function() { qsFlyout.classList.remove('open'); toggleFullscreen(); });
      document.getElementById('qsOpenSettings').addEventListener('click', function() { openPcWindow('win-settings'); });

      function renderCalendarFlyout() {
        var now = new Date();
        var yr = now.getFullYear();
        var mo = now.getMonth();
        var today = now.getDate();
        var months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
        document.getElementById('calMonthTitle').textContent = months[mo] + ' ' + yr;
        document.getElementById('calFullDateLbl').textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        var grid = document.getElementById('calGrid');
        grid.innerHTML = '';
        var dows = ['Su','Mo','Tu','We','Th','Fr','Sa'];
        for (var d = 0; d < 7; d++) {
          var dh = document.createElement('div');
          dh.className = 'cal-dow';
          dh.textContent = dows[d];
          grid.appendChild(dh);
        }
        var firstDay = new Date(yr, mo, 1).getDay();
        var daysInMo = new Date(yr, mo + 1, 0).getDate();
        for (var b = 0; b < firstDay; b++) {
          var em = document.createElement('div');
          em.className = 'cal-day muted';
          grid.appendChild(em);
        }
        for (var dt = 1; dt <= daysInMo; dt++) {
          var cell = document.createElement('div');
          cell.className = 'cal-day' + (dt === today ? ' today' : '');
          cell.textContent = String(dt);
          grid.appendChild(cell);
        }
      }

      // ====================================================================
      // SETTINGS TABS, WALLPAPER, PASSWORD/PIN, SYSTEM SPECS
      // ====================================================================
      function switchSettingsTab(tabId) {
        var btns = document.querySelectorAll('#settingsNav .win-side-btn');
        var panes = document.querySelectorAll('.set-tab-pane');
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-set-tab') === tabId);
        for (var j = 0; j < panes.length; j++) panes[j].classList.toggle('active', panes[j].id === tabId);
      }
      var setBtns = document.querySelectorAll('#settingsNav .win-side-btn');
      for (var si = 0; si < setBtns.length; si++) {
        (function(btn) {
          btn.addEventListener('click', function() { switchSettingsTab(btn.getAttribute('data-set-tab')); });
        })(setBtns[si]);
      }

      function applyWallpaper(cls, customUrl) {
        if (window.stopLiveWallpaper) window.stopLiveWallpaper();
        try { localStorage.removeItem('meerz_win11_livewp'); } catch(e){}
        if (customUrl) {
          winDesktop.className = 'win-desktop';
          winDesktop.style.backgroundImage = 'url("' + customUrl + '")';
          winDesktop.style.backgroundSize = 'cover';
          winDesktop.style.backgroundPosition = 'center';
          document.getElementById('winLockScreen').style.backgroundImage = 'url("' + customUrl + '")';
        } else {
          winDesktop.style.backgroundImage = '';
          winDesktop.className = 'win-desktop ' + (cls || 'wp-bloom');
          document.getElementById('winLockScreen').style.backgroundImage = '';
        }
      }
      var wpBtns = document.querySelectorAll('.wp-pick');
      for (var wpi = 0; wpi < wpBtns.length; wpi++) {
        (function(b) {
          b.addEventListener('click', function() {
            var cls = b.getAttribute('data-wp');
            try { localStorage.removeItem('meerz_win11_custom_wp'); localStorage.setItem('meerz_win11_wp', cls); } catch(e){}
            applyWallpaper(cls, null);
          });
        })(wpBtns[wpi]);
      }
      document.getElementById('customWpFile').addEventListener('change', function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
          var dataUrl = ev.target && ev.target.result;
          if (!dataUrl) return;
          try { localStorage.setItem('meerz_win11_custom_wp', dataUrl); } catch(err){}
          applyWallpaper(null, dataUrl);
          showToast('Wallpaper updated!');
        };
        reader.readAsDataURL(f);
      });
      document.getElementById('btnResetWp').addEventListener('click', function() {
        try { localStorage.removeItem('meerz_win11_custom_wp'); localStorage.setItem('meerz_win11_wp', 'wp-bloom'); } catch(e){}
        applyWallpaper('wp-bloom', null);
      });
      try {
        var hasLiveWp = localStorage.getItem('meerz_win11_livewp');
        var cWp = localStorage.getItem('meerz_win11_custom_wp');
        var sWp = localStorage.getItem('meerz_win11_wp');
        if (!hasLiveWp) {
          if (cWp) applyWallpaper(null, cWp);
          else if (sWp) applyWallpaper(sWp, null);
        }
      } catch(e){}

      // Desktop Icon Size Setting (Compact 34px / Normal 42px / Large 52px)
      function setIconSize(sz) {
        winIconsGrid.classList.remove('icons-sm');
        winIconsGrid.classList.remove('icons-lg');
        if (sz === 'sm') winIconsGrid.classList.add('icons-sm');
        else if (sz === 'lg') winIconsGrid.classList.add('icons-lg');
        document.getElementById('btnIconSm').classList.toggle('active', sz === 'sm');
        document.getElementById('btnIconMed').classList.toggle('active', sz !== 'sm' && sz !== 'lg');
        document.getElementById('btnIconLg').classList.toggle('active', sz === 'lg');
        try { localStorage.setItem('meerz_win11_icosize', sz); } catch(e){}
      }
      document.getElementById('btnIconSm').addEventListener('click', function() { setIconSize('sm'); });
      document.getElementById('btnIconMed').addEventListener('click', function() { setIconSize('md'); });
      document.getElementById('btnIconLg').addEventListener('click', function() { setIconSize('lg'); });
      try {
        var savedIcoSz = localStorage.getItem('meerz_win11_icosize');
        if (savedIcoSz === 'lg' || savedIcoSz === 'sm') setIconSize(savedIcoSz);
      } catch(e){}

      // PC Name & Account Name + Password / PIN Lock Screen
      function applyUserNames() {
        var pcName = 'MEERZ-WIN11-PC';
        var accName = 'Mr Meerz';
        try {
          pcName = localStorage.getItem('meerz_win11_pcname') || pcName;
          accName = localStorage.getItem('meerz_win11_accname') || accName;
        } catch(e){}
        document.getElementById('pcNameInput').value = pcName;
        document.getElementById('abDeviceName').textContent = pcName;
        document.getElementById('accNameInp').value = accName;
        document.getElementById('startUserName').textContent = accName;
        document.getElementById('setSideName').textContent = accName;
        document.getElementById('lockUserName').textContent = accName;
        var initial = accName.charAt(0).toUpperCase() || 'M';
        document.getElementById('startUserAvatar').textContent = initial;
        document.getElementById('setSideAvatar').textContent = initial;
        document.getElementById('lockAvatar').textContent = initial;
      }
      applyUserNames();
      document.getElementById('btnSavePcName').addEventListener('click', function() {
        var v = document.getElementById('pcNameInput').value.trim() || 'MEERZ-WIN11-PC';
        try { localStorage.setItem('meerz_win11_pcname', v); } catch(e){}
        applyUserNames();
        showToast('PC renamed to ' + v);
      });
      document.getElementById('btnSaveAccName').addEventListener('click', function() {
        var v = document.getElementById('accNameInp').value.trim() || 'Mr Meerz';
        try { localStorage.setItem('meerz_win11_accname', v); } catch(e){}
        applyUserNames();
        showToast('Account name saved');
      });

      function refreshPinStatus() {
        var pin = '';
        var bootLock = false;
        try {
          pin = localStorage.getItem('meerz_win11_pin') || '';
          bootLock = localStorage.getItem('meerz_win11_bootlock') === '1';
        } catch(e){}
        document.getElementById('pinStatusText').textContent = pin ? 'Password Protection: ACTIVE' : 'No password set (One-click Sign In)';
        document.getElementById('chkBootLock').checked = bootLock;
        document.getElementById('lockPinForm').style.display = pin ? 'flex' : 'none';
        document.getElementById('btnUnlockPc').style.display = pin ? 'none' : 'inline-flex';
      }
      refreshPinStatus();
      document.getElementById('btnSavePin').addEventListener('click', function() {
        var p = document.getElementById('newPinInp').value;
        if (!p) { showToast('Enter a password or PIN first'); return; }
        try { localStorage.setItem('meerz_win11_pin', p); } catch(e){}
        document.getElementById('newPinInp').value = '';
        refreshPinStatus();
        showToast('Windows Password saved!');
      });
      document.getElementById('btnRemovePin').addEventListener('click', function() {
        try { localStorage.removeItem('meerz_win11_pin'); } catch(e){}
        refreshPinStatus();
        showToast('Password removed');
      });
      document.getElementById('chkBootLock').addEventListener('change', function() {
        try { localStorage.setItem('meerz_win11_bootlock', this.checked ? '1' : '0'); } catch(e){}
      });

      function openLockScreen() {
        refreshPinStatus();
        document.getElementById('lockPinErr').textContent = '';
        document.getElementById('lockPinInput').value = '';
        startMenu.classList.remove('open');
        document.getElementById('winLockScreen').classList.add('open');
        setTimeout(function() {
          var inp = document.getElementById('lockPinInput');
          if (inp && inp.offsetParent !== null) inp.focus();
        }, 50);
      }
      document.getElementById('btnLockPc').addEventListener('click', openLockScreen);
      document.getElementById('btnSettingsLockNow').addEventListener('click', openLockScreen);
      document.getElementById('btnUnlockPc').addEventListener('click', function() {
        document.getElementById('winLockScreen').classList.remove('open');
      });
      document.getElementById('lockPinForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var expected = '';
        try { expected = localStorage.getItem('meerz_win11_pin') || ''; } catch(err){}
        var entered = document.getElementById('lockPinInput').value;
        if (!expected || entered === expected) {
          document.getElementById('winLockScreen').classList.remove('open');
          document.getElementById('lockPinInput').value = '';
          document.getElementById('lockPinErr').textContent = '';
        } else {
          document.getElementById('lockPinErr').textContent = 'Incorrect password. Try again.';
        }
      });
      try {
        if (isPcMode && localStorage.getItem('meerz_win11_bootlock') === '1' && localStorage.getItem('meerz_win11_pin')) {
          openLockScreen();
        }
      } catch(e){}

      document.getElementById('btnTestPing').addEventListener('click', function() {
        var lbl = document.getElementById('pingResultLbl');
        if (!wifiEnabled || !isOnline) { lbl.textContent = 'Wi-Fi is OFF'; return; }
        var t0 = Date.now();
        fetch(apiBase() + '/api/pc/ping').then(function(r) { return r.json(); }).then(function(d) {
          lbl.textContent = d && d.ok ? ('Connected (' + (Date.now() - t0) + ' ms)') : 'No response';
        }).catch(function() { lbl.textContent = 'Ping failed'; });
      });

      function refreshSettingsSys() {
        var out = document.getElementById('abServerHost');
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) {
          out.textContent = 'Offline Local Mode';
          return;
        }
        fetch('/api/pc/sysinfo').then(function(r){ return r.json(); }).then(function(s) {
          out.textContent = s.cpus + ' vCPU | ' + s.freeMemMB + '/' + s.totalMemMB + ' MB Free | Disk Avail ' + (s.disk ? s.disk.avail : '-');
        }).catch(function(){ out.textContent = 'Offline Mode Active'; });
      }

      // ====================================================================
      // OFFLINE & ONLINE FILE EXPLORER, NOTEPAD, TERMINAL, CALCULATOR, PAINT
      // ====================================================================
      var edText = document.getElementById('edText');
      try {
        var savedOffNote = localStorage.getItem('meerz_win11_offline_note');
        if (savedOffNote) edText.value = savedOffNote;
      } catch(e){}
      edText.addEventListener('input', function() {
        try { localStorage.setItem('meerz_win11_offline_note', edText.value); } catch(e){}
      });

      var fmCwd = '/app/applet';
      var fmParent = '/app';
      function loadFilesDir(dir) {
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) {
          document.getElementById('fmCwdLbl').textContent = 'Offline Local Storage';
          document.getElementById('fmList').innerHTML =
            '<div class="file-row"><span>Offline Notepad Draft (Saved on Chromebook)</span><button class="bm-btn" id="offOpenNote" type="button">Open</button></div>' +
            '<div class="file-row"><span>Paint Canvas (Offline Ready)</span><button class="bm-btn" id="offOpenPaint" type="button">Open</button></div>';
          document.getElementById('offOpenNote').addEventListener('click', function() { openPcWindow('win-editor'); });
          document.getElementById('offOpenPaint').addEventListener('click', function() { openPcWindow('win-paint'); });
          return;
        }
        fetch(apiBase() + '/api/pc/files?dir=' + encodeURIComponent(dir))
          .then(function(r) { return r.json(); })
          .then(function(d) {
            if (d.error) return;
            fmCwd = d.cwd; fmParent = d.parent || '/';
            document.getElementById('fmCwdLbl').textContent = fmCwd;
            var list = document.getElementById('fmList');
            list.innerHTML = '';
            var items = d.items || [];
            for (var i = 0; i < items.length; i++) {
              (function(it) {
                var row = document.createElement('div');
                row.className = 'file-row';
                var left = document.createElement('div');
                left.style.cssText = 'display:flex;align-items:center;min-width:0;cursor:pointer;flex:1;';
                left.innerHTML = '<span style="display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:9px;background:' + (it.isDir ? '#fbbf24' : '#38bdf8') + ';"></span><span style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></span>';
                left.querySelectorAll('span')[1].textContent = it.name;
                left.addEventListener('click', function() {
                  if (it.isDir) loadFilesDir(it.path);
                  else openFileInEditor(it.path);
                });
                row.appendChild(left);
                if (!it.isDir) {
                  var dl = document.createElement('a');
                  dl.className = 'bm-btn';
                  dl.style.textDecoration = 'none';
                  dl.href = apiBase() + '/api/pc/file-download?path=' + encodeURIComponent(it.path);
                  dl.textContent = 'Download';
                  row.appendChild(dl);
                }
                list.appendChild(row);
              })(items[i]);
            }
          }).catch(function(){});
      }
      document.getElementById('fmUpBtn').addEventListener('click', function() { loadFilesDir(fmParent); });
      var fmJumps = document.querySelectorAll('.fm-jump');
      for (var fj = 0; fj < fmJumps.length; fj++) {
        (function(btn) { btn.addEventListener('click', function() { loadFilesDir(btn.getAttribute('data-dir')); }); })(fmJumps[fj]);
      }

      function openFileInEditor(filePath) {
        document.getElementById('edPathInp').value = filePath;
        openPcWindow('win-editor');
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) return;
        fetch(apiBase() + '/api/pc/file-read?path=' + encodeURIComponent(filePath))
          .then(function(r) { return r.json(); })
          .then(function(d) {
            if (d.error) document.getElementById('edOutput').textContent = '[Error] ' + d.error;
            else { edText.value = d.content || ''; document.getElementById('edOutput').textContent = 'Opened ' + d.path; }
          });
      }
      document.getElementById('edLoadBtn').addEventListener('click', function() { openFileInEditor(document.getElementById('edPathInp').value.trim()); });
      document.getElementById('edSaveBtn').addEventListener('click', function() {
        try { localStorage.setItem('meerz_win11_offline_note', edText.value); } catch(e){}
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) {
          document.getElementById('edOutput').textContent = 'Saved locally on Chromebook (Offline Ready).';
          return;
        }
        var p = document.getElementById('edPathInp').value.trim();
        fetch('/api/pc/file-write', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: p, content: edText.value })
        }).then(function(r) { return r.json(); }).then(function(d) {
          document.getElementById('edOutput').textContent = d.ok ? ('Saved to ' + d.path) : ('Error: ' + d.error);
        });
      });
      document.getElementById('edRunBtn').addEventListener('click', function() {
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) { document.getElementById('edOutput').textContent = 'Script run requires Wi-Fi connection to Cloud Server.'; return; }
        var p = document.getElementById('edPathInp').value.trim();
        fetch('/api/pc/file-write', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: p, content: edText.value })
        }).then(function() {
          var runner = p.slice(-3) === '.py' ? 'python3' : (p.slice(-3) === '.sh' ? 'bash' : 'node');
          fetch('/api/pc/exec', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: runner + ' "' + p.replace(/"/g, '') + '"' })
          }).then(function(r) { return r.json(); }).then(function(d) {
            document.getElementById('edOutput').textContent = (d.stdout || '') + (d.stderr || '');
          });
        });
      });

      var termCwd = '/app/applet';
      var kTermOut = document.getElementById('kTermOut');
      var kTermInp = document.getElementById('kTermInp');
      function runPowerShell(cmd) {
        if (!cmd) return;
        kTermOut.textContent += 'PS ' + termCwd + '> ' + cmd + '\\n';
        if (cmd.toLowerCase() === 'cls' || cmd.toLowerCase() === 'clear') { kTermOut.textContent = ''; return; }
        if (IS_LOCAL_FILE || !isOnline || !wifiEnabled) { kTermOut.textContent += 'Offline / Wi-Fi OFF — connect Wi-Fi to run cloud commands.\\n'; return; }
        fetch('/api/pc/exec', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: cmd, cwd: termCwd })
        }).then(function(r) { return r.json(); }).then(function(d) {
          if (d.cwd) { termCwd = d.cwd; document.getElementById('kTermPrompt').textContent = 'PS ' + termCwd + '>'; }
          if (d.stdout) kTermOut.textContent += d.stdout + (d.stdout.slice(-1) === '\\n' ? '' : '\\n');
          if (d.stderr) kTermOut.textContent += d.stderr + (d.stderr.slice(-1) === '\\n' ? '' : '\\n');
          kTermOut.scrollTop = kTermOut.scrollHeight;
        });
      }
      document.getElementById('kTermForm').addEventListener('submit', function(e) { e.preventDefault(); var c = kTermInp.value.trim(); kTermInp.value = ''; runPowerShell(c); });
      document.getElementById('kTermClear').addEventListener('click', function() { kTermOut.textContent = ''; });
      var kChips = document.querySelectorAll('.k-chip');
      for (var kci = 0; kci < kChips.length; kci++) { (function(b){ b.addEventListener('click', function(){ runPowerShell(b.getAttribute('data-cmd')); }); })(kChips[kci]); }

      var calcVal = '0'; var calcExpr = '';
      var calcKeys = ['C','(',')','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','<','='];
      var calcPad = document.getElementById('calcPad');
      for (var ci = 0; ci < calcKeys.length; ci++) {
        (function(k) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'calc-key' + (k === '=' ? ' eq' : '');
          b.textContent = k === '<' ? 'Back' : k;
          b.addEventListener('click', function() {
            if (k === 'C') { calcVal = '0'; calcExpr = ''; }
            else if (k === '<') { calcVal = calcVal.length > 1 ? calcVal.slice(0, -1) : '0'; }
            else if (k === '=') {
              try {
                var clean = calcVal.replace(/[^0-9+\\-*/().%]/g, '');
                calcExpr = clean + ' =';
                calcVal = String(Function('"use strict";return (' + clean + ')')());
              } catch(e) { calcVal = 'Error'; }
            } else {
              calcVal = (calcVal === '0' || calcVal === 'Error') ? k : (calcVal + k);
            }
            document.getElementById('calcExpr').textContent = calcExpr;
            document.getElementById('calcDisp').textContent = calcVal;
            var nVal = Number(calcVal);
            var progEl = document.getElementById('calcProg');
            if (progEl) {
              if (!isNaN(nVal) && isFinite(nVal)) {
                var intV = Math.trunc(nVal);
                progEl.textContent = 'HEX ' + (intV >>> 0).toString(16).toUpperCase() + ' | BIN ' + (intV >>> 0).toString(2);
              } else {
                progEl.textContent = 'HEX - | BIN -';
              }
            }
          });
          calcPad.appendChild(b);
        })(calcKeys[ci]);
      }

      var pCanvas = document.getElementById('paintCanvas');
      var pCtx = pCanvas.getContext('2d');
      pCtx.fillStyle = '#ffffff'; pCtx.fillRect(0, 0, pCanvas.width, pCanvas.height);
      var painting = false;
      function pPos(e) {
        var r = pCanvas.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * pCanvas.width, y: ((e.clientY - r.top) / r.height) * pCanvas.height };
      }
      pCanvas.addEventListener('mousedown', function(e) { painting = true; var p = pPos(e); pCtx.beginPath(); pCtx.moveTo(p.x, p.y); });
      pCanvas.addEventListener('mousemove', function(e) {
        if (!painting) return;
        var p = pPos(e);
        pCtx.strokeStyle = document.getElementById('paintColor').value;
        pCtx.lineWidth = Number(document.getElementById('paintSize').value);
        pCtx.lineCap = 'round';
        pCtx.lineTo(p.x, p.y); pCtx.stroke();
      });
      window.addEventListener('mouseup', function() { painting = false; });
      document.getElementById('paintClear').addEventListener('click', function() { pCtx.fillStyle = '#ffffff'; pCtx.fillRect(0, 0, pCanvas.width, pCanvas.height); });
      document.getElementById('paintSave').addEventListener('click', function() { this.href = pCanvas.toDataURL('image/png'); });

      function updateWinClock() {
        var now = new Date();
        var hh = now.getHours();
        var ampm = hh >= 12 ? 'PM' : 'AM';
        var h12 = hh % 12 || 12;
        var mm = String(now.getMinutes()).padStart(2, '0');
        var tStr = h12 + ':' + mm + ' ' + ampm;
        var dStr = (now.getMonth() + 1) + '/' + now.getDate() + '/' + now.getFullYear();
        document.getElementById('winClock').innerHTML = tStr + '<br/>' + dStr;
        document.getElementById('lockTime').textContent = String(hh).padStart(2, '0') + ':' + mm;
        document.getElementById('lockDate').textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      }
      updateWinClock();
      setInterval(updateWinClock, 15000);

      renderWinTaskbar();
      if (!isPcMode) connectWs();
    })();
  </script>
  <script>${C_OFFLINE_ENGINE_JS}</script>
  <script>${WIN11_EXTRA_SCRIPT_JS}</script>
</body>
</html>`;
}
