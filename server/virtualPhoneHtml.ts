export function renderVirtualPhoneHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <title>Meerz CloudPhone 14 — Live Server Virtual Device</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-outer: #070b12;
      --panel-outer: #0f172a;
      --border-outer: rgba(255,255,255,0.09);
      --os-bg: #0b1120;
      --os-surface: #131c31;
      --os-surface-2: #1c2842;
      --os-text: #f8fafc;
      --os-muted: #94a3b8;
      --os-border: rgba(255,255,255,0.1);
      --accent: #ef4444;
      --accent-blue: #3b82f6;
      --phone-w: 410px;
      --phone-h: 850px;
    }
    body.light-os {
      --os-bg: #f1f5f9;
      --os-surface: #ffffff;
      --os-surface-2: #e2e8f0;
      --os-text: #0f172a;
      --os-muted: #475569;
      --os-border: rgba(15,23,42,0.1);
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0; padding: 0; min-height: 100vh;
      background: radial-gradient(circle at 50% 0%, #162033 0%, #070b12 65%);
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
    }
    .page-shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 14px 14px 24px;
      gap: 14px;
    }
    .top-toolbar {
      width: 100%;
      max-width: 980px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid var(--border-outer);
      backdrop-filter: blur(12px);
      border-radius: 14px;
      padding: 10px 16px;
    }
    .brand-title {
      font-weight: 700;
      font-size: 15px;
      letter-spacing: -0.01em;
      display: flex;
      align-items: center;
      gap: 10px;
      white-space: nowrap;
    }
    .brand-sub {
      font-size: 12px;
      color: #94a3b8;
      font-weight: 500;
    }
    .toolbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .tool-btn {
      min-height: 36px;
      padding: 7px 13px;
      border-radius: 9px;
      border: 1px solid rgba(255,255,255,0.12);
      background: #1e293b;
      color: #f1f5f9;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s ease, transform 0.1s ease;
      white-space: nowrap;
    }
    .tool-btn:hover { background: #334155; }
    .tool-btn:active { transform: scale(0.97); }
    .tool-btn.primary { background: #dc2626; border-color: #ef4444; }
    .tool-btn.primary:hover { background: #b91c1c; }

    /* Phone Hardware Chassis */
    .stage {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
    }
    .phone-wrap {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .phone-chassis {
      position: relative;
      width: var(--phone-w);
      height: min(var(--phone-h), calc(100vh - 96px));
      max-width: calc(100vw - 24px);
      background: linear-gradient(145deg, #2b3344 0%, #111622 45%, #1f2737 100%);
      border-radius: 46px;
      padding: 10px;
      box-shadow:
        0 30px 80px rgba(0, 0, 0, 0.72),
        0 0 0 1px rgba(255, 255, 255, 0.14),
        inset 0 0 2px 1px rgba(255, 255, 255, 0.18);
      display: flex;
      flex-direction: column;
      user-select: none;
      transition: width 0.2s ease, height 0.2s ease, border-radius 0.2s ease;
    }
    .phone-chassis.landscape {
      width: min(860px, calc(100vw - 32px));
      height: min(460px, calc(100vh - 96px));
      border-radius: 34px;
    }
    .phone-chassis.fullframe {
      width: min(1160px, calc(100vw - 28px));
      height: calc(100vh - 96px);
      max-width: none;
      border-radius: 26px;
      padding: 8px;
    }
    .phone-chassis.fullframe .hw-btn { display: none; }
    .phone-chassis.fullframe .phone-screen { border-radius: 19px; }
    /* Physical Side Hardware Buttons */
    .hw-btn {
      position: absolute;
      right: -5px;
      width: 5px;
      background: #475569;
      border-radius: 0 4px 4px 0;
      cursor: pointer;
      border: none;
      padding: 0;
      transition: background 0.15s;
    }
    .hw-btn:hover { background: #94a3b8; }
    .hw-vol-up { top: 155px; height: 48px; }
    .hw-vol-dn { top: 212px; height: 48px; }
    .hw-power { top: 282px; height: 64px; background: #64748b; }

    /* Inner Screen */
    .phone-screen {
      position: relative;
      flex: 1 1 0%;
      min-height: 0;
      width: 100%;
      border-radius: 38px;
      overflow: hidden;
      background: var(--os-bg);
      color: var(--os-text);
      display: flex;
      flex-direction: column;
      box-shadow: inset 0 0 0 1px rgba(0,0,0,0.6);
    }
    .phone-chassis.landscape .phone-screen { border-radius: 27px; }

    .screen-brightness {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      background: #000;
      opacity: 0;
      pointer-events: none;
      z-index: 90;
      transition: opacity 0.15s;
    }
    .flashlight-overlay {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      background: #ffffff;
      z-index: 95;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #0f172a;
      gap: 12px;
    }
    .flashlight-overlay.open { display: flex; }

    /* Wallpapers */
    .wp-aurora { background: radial-gradient(circle at 20% 20%, #1d4ed8 0%, #0f172a 48%, #3b0764 100%); }
    .wp-crimson { background: radial-gradient(circle at 80% 15%, #b91c1c 0%, #111827 55%, #090d16 100%); }
    .wp-emerald { background: radial-gradient(circle at 30% 80%, #047857 0%, #0b1120 60%, #0f172a 100%); }
    .wp-gold { background: radial-gradient(circle at 50% 25%, #b45309 0%, #18181b 60%, #09090b 100%); }
    .wp-slate { background: linear-gradient(160deg, #1e293b 0%, #090d16 100%); }

    /* Punch-hole camera & Status Bar */
    .status-bar {
      position: relative;
      z-index: 40;
      height: 36px;
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
      background: rgba(0,0,0,0.22);
      color: #f8fafc;
    }
    .camera-hole {
      position: absolute;
      left: 50%;
      top: 9px;
      transform: translateX(-50%);
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #020617;
      border: 2px solid #1e293b;
      box-shadow: inset 0 0 4px #1d4ed8;
    }
    .status-icons {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
    }

    /* Quick Settings Shade */
    .shade {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 60;
      background: rgba(2, 6, 23, 0.92);
      backdrop-filter: blur(18px);
      padding: 46px 16px 20px;
      color: #f8fafc;
      transform: translateY(-102%);
      transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .shade.open { transform: translateY(0); }
    .qs-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .qs-tile {
      min-height: 52px;
      border-radius: 16px;
      border: 1px solid rgba(255,255,255,0.1);
      background: #1e293b;
      color: #e2e8f0;
      padding: 10px 12px;
      text-align: left;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 2px;
    }
    .qs-tile.active { background: #2563eb; color: #fff; border-color: #60a5fa; }
    .qs-sub { font-size: 10px; opacity: 0.8; font-weight: 500; }

    /* Lock Screen */
    .lock-screen {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 50;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 68px 22px 42px;
      color: #ffffff;
      transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s;
    }
    .lock-screen.unlocked {
      transform: translateY(-100%);
      opacity: 0;
      pointer-events: none;
    }
    .lock-clock {
      font-size: 64px;
      font-weight: 800;
      letter-spacing: -0.04em;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 8px 30px rgba(0,0,0,0.45);
    }
    .lock-date {
      font-size: 15px;
      font-weight: 500;
      color: rgba(255,255,255,0.86);
      margin-top: 8px;
      text-align: center;
    }
    .lock-notif {
      width: 100%;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255,255,255,0.14);
      backdrop-filter: blur(12px);
      border-radius: 16px;
      padding: 12px 14px;
      font-size: 12px;
    }
    .unlock-btn {
      width: 100%;
      min-height: 48px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.25);
      background: rgba(255,255,255,0.14);
      backdrop-filter: blur(10px);
      color: #fff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .unlock-btn:hover { background: rgba(255,255,255,0.22); }

    /* Main Viewport Area */
    .viewport {
      position: relative;
      flex: 1 1 0%;
      min-height: 0;
      width: 100%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    /* Home Screen */
    .home-screen {
      flex: 1 1 0%;
      min-height: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 14px 16px 10px;
      overflow-y: auto;
    }
    .search-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(255,255,255,0.16);
      backdrop-filter: blur(12px);
      border-radius: 999px;
      padding: 4px 12px;
      min-height: 44px;
    }
    .search-pill input {
      flex: 1;
      background: transparent;
      border: none;
      color: #fff;
      font-size: 13px;
      outline: none;
    }
    .search-pill input::placeholder { color: rgba(255,255,255,0.65); }
    .widget-card {
      margin-top: 12px;
      background: rgba(15, 23, 42, 0.58);
      border: 1px solid rgba(255,255,255,0.14);
      backdrop-filter: blur(12px);
      border-radius: 20px;
      padding: 14px 16px;
      color: #fff;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .app-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px 8px;
      margin-top: 16px;
    }
    .app-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      background: transparent;
      border: none;
      color: #fff;
      cursor: pointer;
      padding: 4px;
      min-height: 44px;
    }
    .app-tile:active .app-icon { transform: scale(0.92); }
    .app-icon {
      width: 54px;
      height: 54px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      font-weight: 700;
      box-shadow: 0 8px 18px rgba(0,0,0,0.35);
      transition: transform 0.12s ease;
    }
    .app-label {
      font-size: 11px;
      font-weight: 500;
      text-shadow: 0 1px 4px rgba(0,0,0,0.8);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 72px;
    }
    .dock {
      margin-top: 14px;
      background: rgba(15, 23, 42, 0.68);
      border: 1px solid rgba(255,255,255,0.14);
      backdrop-filter: blur(14px);
      border-radius: 24px;
      padding: 10px 8px;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
    }

    /* Active App Container */
    .app-window {
      flex: 1 1 0%;
      min-height: 0;
      width: 100%;
      height: 100%;
      z-index: 25;
      background: var(--os-bg);
      color: var(--os-text);
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .app-window.open { display: flex; }
    .app-header {
      height: 50px;
      padding: 0 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--os-border);
      background: var(--os-surface);
      flex-shrink: 0;
    }
    .app-title {
      font-size: 15px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .app-body {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .btn-sm {
      min-height: 36px;
      padding: 6px 12px;
      border-radius: 10px;
      border: 1px solid var(--os-border);
      background: var(--os-surface-2);
      color: var(--os-text);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-sm.primary { background: #2563eb; border-color: #3b82f6; color: #fff; }
    .btn-sm.danger { background: #dc2626; border-color: #ef4444; color: #fff; }

    .card-box {
      background: var(--os-surface);
      border: 1px solid var(--os-border);
      border-radius: 14px;
      padding: 12px;
    }
    .inp {
      width: 100%;
      min-height: 40px;
      padding: 8px 12px;
      border-radius: 10px;
      border: 1px solid var(--os-border);
      background: var(--os-surface-2);
      color: var(--os-text);
      font-size: 13px;
      outline: none;
      font-family: inherit;
    }

    /* Browser Specific */
    .browser-bar {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 7px 8px;
      background: var(--os-surface);
      border-bottom: 1px solid var(--os-border);
      width: 100%;
      min-width: 0;
      flex-shrink: 0;
    }
    .browser-bar form {
      flex: 1 1 0%;
      min-width: 0;
      display: flex;
      gap: 5px;
    }
    .browser-bar .inp {
      flex: 1 1 0%;
      min-width: 0;
      width: auto;
    }
    .browser-bar .btn-sm {
      flex-shrink: 0;
      padding: 6px 9px;
      min-width: 32px;
    }
    .browser-frame {
      flex: 1 1 0%;
      min-height: 0;
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #ffffff;
    }

    /* Terminal Specific */
    .term-body {
      flex: 1;
      background: #04070d;
      color: #e2e8f0;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      padding: 12px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
      line-height: 1.45;
    }
    .term-input-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      background: #0f172a;
      border-top: 1px solid rgba(255,255,255,0.12);
    }
    .term-input-row input {
      flex: 1;
      background: transparent;
      border: none;
      color: #4ade80;
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      outline: none;
    }

    /* Keypad & Calculator */
    .pad-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .pad-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .pad-key {
      min-height: 54px;
      border-radius: 16px;
      border: 1px solid var(--os-border);
      background: var(--os-surface);
      color: var(--os-text);
      font-size: 20px;
      font-weight: 700;
      cursor: pointer;
      font-variant-numeric: tabular-nums;
    }
    .pad-key:active { transform: scale(0.95); background: var(--os-surface-2); }
    .pad-key.accent { background: #2563eb; color: #fff; border-color: #3b82f6; }
    .pad-key.call { background: #16a34a; color: #fff; border-color: #22c55e; }

    /* Recents Switcher */
    .recents-overlay {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 45;
      background: rgba(2, 6, 23, 0.88);
      backdrop-filter: blur(14px);
      display: none;
      flex-direction: column;
      padding: 16px;
      gap: 12px;
      overflow-y: auto;
    }
    .recents-overlay.open { display: flex; }

    /* Volume HUD */
    .volume-hud {
      position: absolute;
      right: 12px;
      top: 130px;
      z-index: 80;
      width: 44px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(255,255,255,0.16);
      border-radius: 22px;
      padding: 10px 6px;
      display: none;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
    }
    .volume-hud.show { display: flex; }

    /* Android Nav Bar */
    .nav-bar {
      height: 44px;
      background: rgba(0, 0, 0, 0.88);
      display: flex;
      align-items: center;
      justify-content: space-around;
      flex-shrink: 0;
      border-top: 1px solid rgba(255,255,255,0.08);
      z-index: 55;
    }
    .nav-btn {
      min-width: 64px;
      min-height: 40px;
      background: transparent;
      border: none;
      color: #cbd5e1;
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
    }
    .nav-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }
    .nav-btn:active { transform: scale(0.9); }

    @media (max-width: 480px) {
      .page-shell { padding: 6px; gap: 8px; }
      .phone-chassis {
        width: 100%;
        height: calc(100vh - 82px);
        max-height: none;
        border-radius: 32px;
        padding: 8px;
      }
      .phone-screen { border-radius: 25px; }
    }
  </style>
</head>
<body>
  <div class="page-shell">
    <div class="top-toolbar">
      <div class="brand-title">
        <span id="hdrDeviceName">Meerz CloudPhone 14</span>
        <span aria-hidden="true" style="color:#475569;">·</span>
        <span class="brand-sub" id="hdrServerSpec">Server-Backed Virtual Mobile</span>
      </div>
      <div class="toolbar-actions">
        <a class="tool-btn primary" href="/browser">Cloud Chrome</a>
        <a class="tool-btn" href="/pc">Kali PC</a>
        <button class="tool-btn" id="btnFullFrame" type="button">Full Frame</button>
        <button class="tool-btn" id="btnRotate" type="button">Rotate Screen</button>
        <button class="tool-btn" id="btnTheme" type="button">Light / Dark OS</button>
        <button class="tool-btn" id="btnLockNow" type="button">Lock / Wake</button>
        <a class="tool-btn" href="/">Back to Studio</a>
      </div>
    </div>

    <div class="stage">
      <div class="phone-wrap">
        <div class="phone-chassis" id="phoneChassis">
          <button class="hw-btn hw-vol-up" id="hwVolUp" title="Volume Up" type="button"></button>
          <button class="hw-btn hw-vol-dn" id="hwVolDn" title="Volume Down" type="button"></button>
          <button class="hw-btn hw-power" id="hwPower" title="Power / Lock" type="button"></button>

          <div class="phone-screen wp-aurora" id="phoneScreen">
            <div class="screen-brightness" id="brightnessLayer"></div>
            <div class="flashlight-overlay" id="flashlightLayer">
              <div style="font-size:32px;font-weight:800;">Flashlight On</div>
              <button class="btn-sm primary" id="btnCloseFlash" type="button">Turn Off</button>
            </div>

            <!-- Status Bar -->
            <div class="status-bar" id="statusBar" title="Tap to open Quick Settings">
              <span id="statusClock">12:00</span>
              <div class="camera-hole"></div>
              <div class="status-icons">
                <span id="statusWifi">5G</span>
                <span id="statusBatt">96%</span>
              </div>
            </div>

            <!-- Pull-Down Quick Settings Shade -->
            <div class="shade" id="quickShade">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:15px;">Quick Settings</strong>
                <button class="btn-sm" id="btnCloseShade" type="button">Close</button>
              </div>
              <div class="qs-grid">
                <button class="qs-tile active" id="qsWifi" type="button">
                  <span>Server Wi-Fi</span><span class="qs-sub" id="qsWifiSub">Connected</span>
                </button>
                <button class="qs-tile active" id="qsDark" type="button">
                  <span>Dark Theme</span><span class="qs-sub" id="qsDarkSub">On</span>
                </button>
                <button class="qs-tile active" id="qsSound" type="button">
                  <span>System Sound</span><span class="qs-sub" id="qsSoundSub">On</span>
                </button>
                <button class="qs-tile" id="qsFlash" type="button">
                  <span>Flashlight</span><span class="qs-sub">Off</span>
                </button>
              </div>
              <div class="card-box" style="background:#1e293b;border-color:rgba(255,255,255,0.1);color:#fff;">
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
                  <span>Brightness</span><span id="qsBrightVal">95%</span>
                </div>
                <input id="qsBrightRange" type="range" min="25" max="100" value="95" style="width:100%;" />
              </div>
              <div class="card-box" style="background:#1e293b;border-color:rgba(255,255,255,0.1);color:#cbd5e1;font-size:12px;" id="qsServerInfo">
                Connected to server host.
              </div>
            </div>

            <!-- Volume HUD -->
            <div class="volume-hud" id="volumeHud">
              <span>VOL</span>
              <span id="volPct">75%</span>
            </div>

            <!-- Lock Screen -->
            <div class="lock-screen wp-aurora" id="lockScreen">
              <div style="text-align:center;">
                <div class="lock-clock" id="lockClock">12:00</div>
                <div class="lock-date" id="lockDate">Thursday, Nov 19</div>
              </div>
              <div class="lock-notif">
                <div style="font-weight:700;font-size:12px;color:#93c5fd;">Server CloudPhone Active</div>
                <div style="font-size:12px;color:#cbd5e1;margin-top:4px;" id="lockNotifBody">
                  Live Browser, Terminal, Camera, Files & Studio Videos ready.
                </div>
              </div>
              <button class="unlock-btn" id="btnUnlock" type="button">Tap to Unlock Phone</button>
            </div>

            <!-- Main App / Launcher Viewport -->
            <div class="viewport">
              <div class="home-screen" id="homeScreen">
                <div>
                  <form class="search-pill" id="homeSearchForm">
                    <span style="font-size:13px;font-weight:800;color:#60a5fa;">G</span>
                    <input id="homeSearchInput" type="text" placeholder="Search web or enter URL..." />
                    <button class="btn-sm primary" type="submit" style="min-height:32px;border-radius:999px;">Go</button>
                  </form>

                  <div class="widget-card">
                    <div>
                      <div style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;" id="widgetClock">12:00</div>
                      <div style="font-size:12px;color:#cbd5e1;" id="widgetDate">Thu, Nov 19</div>
                    </div>
                    <div style="text-align:right;font-size:11px;color:#cbd5e1;">
                      <div style="font-weight:700;color:#fff;" id="widgetHost">Cloud Linux</div>
                      <div id="widgetStats">Loading server...</div>
                    </div>
                  </div>

                  <div class="app-grid">
                    <button class="app-tile" data-app="browser" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#2563eb,#0ea5e9);">W</div>
                      <span class="app-label">Chrome</span>
                    </button>
                    <button class="app-tile" data-app="videos" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#dc2626,#f97316);">▶</div>
                      <span class="app-label">MeerzPlay</span>
                    </button>
                    <button class="app-tile" data-app="camera" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#334155,#0f172a);border:1px solid rgba(255,255,255,0.2);">◉</div>
                      <span class="app-label">Camera</span>
                    </button>
                    <button class="app-tile" data-app="gallery" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#ec4899,#8b5cf6);">▣</div>
                      <span class="app-label">Gallery</span>
                    </button>
                    <button class="app-tile" data-app="terminal" type="button">
                      <div class="app-icon" style="background:#020617;border:1px solid #22c55e;color:#4ade80;font-family:'JetBrains Mono',monospace;">&gt;_</div>
                      <span class="app-label">Terminal</span>
                    </button>
                    <button class="app-tile" data-app="files" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#eab308,#ca8a04);">▤</div>
                      <span class="app-label">Files</span>
                    </button>
                    <button class="app-tile" data-app="phone" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#16a34a,#15803d);">☎</div>
                      <span class="app-label">Phone</span>
                    </button>
                    <button class="app-tile" data-app="notes" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#f59e0b,#d97706);">✎</div>
                      <span class="app-label">Notes</span>
                    </button>
                    <button class="app-tile" data-app="calc" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#475569,#1e293b);">=</div>
                      <span class="app-label">Calculator</span>
                    </button>
                    <button class="app-tile" data-app="clock" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#6366f1,#4338ca);">◔</div>
                      <span class="app-label">Clock</span>
                    </button>
                    <button class="app-tile" data-app="settings" type="button">
                      <div class="app-icon" style="background:linear-gradient(135deg,#64748b,#334155);">⚙</div>
                      <span class="app-label">Settings</span>
                    </button>
                  </div>
                </div>

                <div class="dock">
                  <button class="app-tile" data-app="phone" type="button">
                    <div class="app-icon" style="width:46px;height:46px;font-size:18px;background:linear-gradient(135deg,#16a34a,#15803d);">☎</div>
                  </button>
                  <button class="app-tile" data-app="browser" type="button">
                    <div class="app-icon" style="width:46px;height:46px;font-size:18px;background:linear-gradient(135deg,#2563eb,#0ea5e9);">W</div>
                  </button>
                  <button class="app-tile" data-app="camera" type="button">
                    <div class="app-icon" style="width:46px;height:46px;font-size:18px;background:linear-gradient(135deg,#334155,#0f172a);">◉</div>
                  </button>
                  <button class="app-tile" data-app="terminal" type="button">
                    <div class="app-icon" style="width:46px;height:46px;font-size:16px;background:#020617;border:1px solid #22c55e;color:#4ade80;font-family:'JetBrains Mono',monospace;">&gt;_</div>
                  </button>
                </div>
              </div>

              <!-- APP: CHROME BROWSER -->
              <div class="app-window" id="app-browser">
                <div class="browser-bar">
                  <button class="btn-sm" id="brBack" type="button">◀</button>
                  <button class="btn-sm" id="brFwd" type="button">▶</button>
                  <form id="brForm">
                    <input class="inp" id="brUrlInput" type="text" placeholder="URL or search query..." style="min-height:34px;padding:4px 8px;" />
                    <button class="btn-sm primary" type="submit">Go</button>
                  </form>
                  <button class="btn-sm" id="brReload" type="button">↻</button>
                  <a class="btn-sm primary" href="/browser" style="text-decoration:none;display:inline-flex;align-items:center;" title="Open Full Real-Time Cloud Chromium">Live Chrome ↗</a>
                </div>
                <div style="display:flex;gap:6px;padding:6px 10px;overflow-x:auto;flex-shrink:0;background:var(--os-surface);border-bottom:1px solid var(--os-border);" id="brBookmarksBar"></div>
                <iframe class="browser-frame" id="brFrame" sandbox="allow-scripts allow-forms allow-popups"></iframe>
              </div>

              <!-- APP: MEERZPLAY VIDEOS -->
              <div class="app-window" id="app-videos">
                <div class="app-header">
                  <span class="app-title">MeerzPlay Studio Videos</span>
                  <button class="btn-sm" id="vidRefresh" type="button">Refresh</button>
                </div>
                <div class="app-body" id="vidBody"></div>
              </div>

              <!-- APP: CAMERA -->
              <div class="app-window" id="app-camera">
                <div class="app-header">
                  <span class="app-title">Camera</span>
                  <select class="inp" id="camFilter" style="width:auto;min-height:34px;padding:4px 8px;">
                    <option value="none">Normal</option>
                    <option value="contrast(1.3) saturate(1.4)">Vivid</option>
                    <option value="grayscale(1) contrast(1.2)">Noir</option>
                    <option value="sepia(0.8)">Retro</option>
                  </select>
                </div>
                <div style="flex:1;position:relative;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;">
                  <video id="camVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;display:none;"></video>
                  <canvas id="camCanvas" width="480" height="640" style="width:100%;height:100%;object-fit:cover;"></canvas>
                  <div id="camFlash" style="position:absolute;top:0;right:0;bottom:0;left:0;background:#fff;opacity:0;pointer-events:none;transition:opacity 0.15s;"></div>
                </div>
                <div style="padding:14px;background:#020617;display:flex;align-items:center;justify-content:space-around;">
                  <button class="btn-sm" id="camEnableReal" type="button">Webcam</button>
                  <button id="camShutter" type="button" style="width:62px;height:62px;border-radius:50%;border:4px solid #fff;background:#ef4444;cursor:pointer;"></button>
                  <button class="btn-sm" id="camToGallery" type="button">Gallery</button>
                </div>
              </div>

              <!-- APP: GALLERY -->
              <div class="app-window" id="app-gallery">
                <div class="app-header">
                  <span class="app-title">Server Gallery</span>
                  <button class="btn-sm" id="galRefresh" type="button">Refresh</button>
                </div>
                <div class="app-body" id="galBody"></div>
              </div>

              <!-- APP: TERMINAL -->
              <div class="app-window" id="app-terminal">
                <div class="app-header">
                  <span class="app-title">Linux Server Shell</span>
                  <button class="btn-sm" id="termClear" type="button">Clear</button>
                </div>
                <div style="display:flex;gap:6px;padding:6px 10px;overflow-x:auto;background:#0f172a;border-bottom:1px solid rgba(255,255,255,0.1);">
                  <button class="btn-sm term-chip" data-cmd="uname -a" type="button">uname</button>
                  <button class="btn-sm term-chip" data-cmd="ls -la" type="button">ls -la</button>
                  <button class="btn-sm term-chip" data-cmd="free -h" type="button">free -h</button>
                  <button class="btn-sm term-chip" data-cmd="node -v && python3 --version" type="button">runtimes</button>
                  <button class="btn-sm term-chip" data-cmd="date" type="button">date</button>
                </div>
                <div class="term-body" id="termOut"></div>
                <form class="term-input-row" id="termForm">
                  <span style="color:#4ade80;font-family:'JetBrains Mono',monospace;font-weight:700;">$</span>
                  <input id="termCmd" type="text" placeholder="Type bash command..." autocomplete="off" />
                  <button class="btn-sm primary" type="submit">Run</button>
                </form>
              </div>

              <!-- APP: FILES -->
              <div class="app-window" id="app-files">
                <div class="app-header">
                  <span class="app-title">Server Files</span>
                  <label class="btn-sm primary" style="display:inline-flex;align-items:center;cursor:pointer;">
                    Upload <input id="fileUploadInp" type="file" style="display:none;" />
                  </label>
                </div>
                <div class="app-body">
                  <div class="card-box" style="display:flex;flex-direction:column;gap:8px;">
                    <div style="font-size:12px;font-weight:700;">Create Text File on Server</div>
                    <input class="inp" id="newFileName" placeholder="filename.txt" />
                    <textarea class="inp" id="newFileContent" rows="2" placeholder="File contents..." style="height:auto;"></textarea>
                    <button class="btn-sm primary" id="btnCreateFile" type="button">Save File</button>
                  </div>
                  <div id="filesList" style="display:flex;flex-direction:column;gap:8px;"></div>
                </div>
              </div>

              <!-- APP: PHONE & CONTACTS -->
              <div class="app-window" id="app-phone">
                <div class="app-header">
                  <span class="app-title">Phone & Contacts</span>
                  <div style="display:flex;gap:6px;">
                    <button class="btn-sm primary" id="phTabDial" type="button">Keypad</button>
                    <button class="btn-sm" id="phTabContacts" type="button">Contacts</button>
                  </div>
                </div>
                <div class="app-body" id="phBody"></div>
              </div>

              <!-- APP: NOTES -->
              <div class="app-window" id="app-notes">
                <div class="app-header">
                  <span class="app-title">Notes</span>
                  <button class="btn-sm primary" id="noteAddBtn" type="button">+ New Note</button>
                </div>
                <div class="app-body" id="notesBody"></div>
              </div>

              <!-- APP: CALCULATOR -->
              <div class="app-window" id="app-calc">
                <div class="app-header">
                  <span class="app-title">Calculator</span>
                </div>
                <div class="app-body" style="justify-content:flex-end;">
                  <div style="text-align:right;padding:12px 6px;">
                    <div id="calcExpr" style="font-size:14px;color:var(--os-muted);min-height:20px;"></div>
                    <div id="calcDisplay" style="font-size:40px;font-weight:800;font-variant-numeric:tabular-nums;word-break:break-all;">0</div>
                  </div>
                  <div class="pad-grid-4" id="calcPad"></div>
                </div>
              </div>

              <!-- APP: CLOCK -->
              <div class="app-window" id="app-clock">
                <div class="app-header">
                  <span class="app-title">Clock & Timer</span>
                </div>
                <div class="app-body" id="clockBody"></div>
              </div>

              <!-- APP: SETTINGS -->
              <div class="app-window" id="app-settings">
                <div class="app-header">
                  <span class="app-title">Device Settings</span>
                </div>
                <div class="app-body" id="settingsBody"></div>
              </div>

              <!-- RECENTS SWITCHER -->
              <div class="recents-overlay" id="recentsOverlay">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:15px;">Running Apps</strong>
                  <button class="btn-sm danger" id="btnClearRecents" type="button">Clear All</button>
                </div>
                <div id="recentsList" style="display:flex;flex-direction:column;gap:10px;"></div>
              </div>
            </div>

            <!-- Android Bottom Nav Bar -->
            <div class="nav-bar">
              <button class="nav-btn" id="navBack" title="Back" type="button">◁</button>
              <button class="nav-btn" id="navHome" title="Home" type="button">○</button>
              <button class="nav-btn" id="navRecents" title="Recent Apps" type="button">□</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function() {
      var APP_LABELS = {
        browser: 'Chrome Browser',
        videos: 'MeerzPlay Videos',
        camera: 'Camera',
        gallery: 'Server Gallery',
        terminal: 'Linux Terminal',
        files: 'Server Files',
        phone: 'Phone & Contacts',
        notes: 'Notes',
        calc: 'Calculator',
        clock: 'Clock & Stopwatch',
        settings: 'Settings'
      };

      var state = null;
      var serverData = { files: [], photos: [], videos: [], serverStats: {} };
      var activeApp = null;
      var recentApps = [];
      var locked = true;
      var landscape = false;
      var brHist = [];
      var brIdx = -1;
      var phoneTab = 'dial';
      var dialed = '';
      var activeCallTimer = null;
      var calcVal = '0';
      var calcPrev = '';
      var swMs = 0;
      var swRunning = false;
      var swInterval = null;
      var swLaps = [];
      var camStream = null;
      var camAnim = null;
      var audioCtx = null;

      function playTone(freq, ms) {
        if (!state || !state.settings.soundEnabled) return;
        try {
          if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          var osc = audioCtx.createOscillator();
          var gain = audioCtx.createGain();
          osc.frequency.value = freq;
          gain.gain.value = 0.04 * ((state.settings.volume || 75) / 100);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + (ms / 1000));
        } catch(e) {}
      }

      function qs(id) { return document.getElementById(id); }

      function updateClocks() {
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        var timeStr = hh + ':' + mm;
        var dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        var fullDate = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
        qs('statusClock').textContent = timeStr;
        qs('lockClock').textContent = timeStr;
        qs('widgetClock').textContent = timeStr;
        qs('lockDate').textContent = fullDate;
        qs('widgetDate').textContent = dateStr;
      }
      updateClocks();
      setInterval(updateClocks, 15000);

      if (navigator.getBattery) {
        navigator.getBattery().then(function(b) {
          var upd = function() { qs('statusBatt').textContent = Math.round(b.level * 100) + '%'; };
          upd();
          b.addEventListener('levelchange', upd);
        }).catch(function(){});
      }

      function applySettingsToUi() {
        if (!state) return;
        var s = state.settings;
        qs('hdrDeviceName').textContent = s.deviceName || 'Meerz CloudPhone 14';
        document.body.classList.toggle('light-os', !s.darkMode);
        var wpClass = 'wp-' + (s.wallpaper || 'aurora');
        var scr = qs('phoneScreen');
        var lock = qs('lockScreen');
        ['wp-aurora','wp-crimson','wp-emerald','wp-gold','wp-slate'].forEach(function(c) {
          scr.classList.remove(c);
          lock.classList.remove(c);
        });
        scr.classList.add(wpClass);
        lock.classList.add(wpClass);

        var b = Number(s.brightness || 95);
        qs('brightnessLayer').style.opacity = String(Math.max(0, (100 - b) / 130));
        qs('qsBrightRange').value = String(b);
        qs('qsBrightVal').textContent = b + '%';

        qs('qsDark').classList.toggle('active', !!s.darkMode);
        qs('qsDarkSub').textContent = s.darkMode ? 'On' : 'Off';
        qs('qsWifi').classList.toggle('active', !!s.wifiConnected);
        qs('qsWifiSub').textContent = s.wifiConnected ? 'Connected' : 'Offline';
        qs('statusWifi').textContent = s.wifiConnected ? '5G' : 'No Net';
        qs('qsSound').classList.toggle('active', !!s.soundEnabled);
        qs('qsSoundSub').textContent = s.soundEnabled ? 'On' : 'Muted';
      }

      async function saveState() {
        if (!state) return;
        try {
          await fetch('/api/mobile/state', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(state)
          });
        } catch(e) {}
      }

      async function loadState() {
        try {
          var res = await fetch('/api/mobile/state');
          var data = await res.json();
          state = data.state;
          serverData.files = data.files || [];
          serverData.photos = data.photos || [];
          serverData.videos = data.videos || [];
          serverData.serverStats = data.serverStats || {};
          applySettingsToUi();
          var st = serverData.serverStats;
          qs('hdrServerSpec').textContent = (st.platform || 'Linux') + ' · ' + (st.freeMemMB || 0) + ' MB Free RAM';
          qs('widgetHost').textContent = st.hostname || 'Server Host';
          qs('widgetStats').textContent = (serverData.videos.length) + ' Videos · ' + (serverData.photos.length) + ' Photos';
          qs('qsServerInfo').textContent = 'Host: ' + (st.hostname || 'server') + ' · Node ' + (st.nodeVersion || '') + ' · ' + (st.freeMemMB || 0) + '/' + (st.totalMemMB || 0) + ' MB RAM';
        } catch(e) {}
      }

      function openApp(appId) {
        if (locked) return;
        playTone(580, 30);
        qs('recentsOverlay').classList.remove('open');
        qs('quickShade').classList.remove('open');
        qs('homeScreen').style.display = 'none';
        document.querySelectorAll('.app-window').forEach(function(el) { el.classList.remove('open'); });
        var win = qs('app-' + appId);
        if (!win) { qs('homeScreen').style.display = 'flex'; return; }
        win.classList.add('open');
        activeApp = appId;
        recentApps = [appId].concat(recentApps.filter(function(x) { return x !== appId; })).slice(0, 8);

        if (appId === 'browser' && brHist.length === 0) {
          navigateBrowser(state && state.bookmarks[0] ? state.bookmarks[0].url : 'https://en.m.wikipedia.org/wiki/Main_Page');
        }
        if (appId === 'videos') renderVideos();
        if (appId === 'camera') startVirtualCamera();
        else stopCamera();
        if (appId === 'gallery') renderGallery();
        if (appId === 'files') renderFiles();
        if (appId === 'phone') renderPhone();
        if (appId === 'notes') renderNotes();
        if (appId === 'calc') renderCalc();
        if (appId === 'clock') renderClockApp();
        if (appId === 'settings') renderSettings();
        if (appId === 'terminal' && !qs('termOut').textContent) {
          qs('termOut').textContent = 'Meerz CloudPhone Linux Shell ready.\\nWorking dir: virtual_phone/files\\nType any command below or tap a quick command.\\n\\n';
        }
      }

      function goHome() {
        playTone(420, 25);
        stopCamera();
        qs('recentsOverlay').classList.remove('open');
        qs('quickShade').classList.remove('open');
        document.querySelectorAll('.app-window').forEach(function(el) { el.classList.remove('open'); });
        qs('homeScreen').style.display = 'flex';
        activeApp = null;
      }

      // Lock & Hardware Buttons
      function toggleLock(forceLock) {
        locked = typeof forceLock === 'boolean' ? forceLock : !locked;
        qs('lockScreen').classList.toggle('unlocked', !locked);
        qs('quickShade').classList.remove('open');
        qs('recentsOverlay').classList.remove('open');
        if (locked) stopCamera();
        playTone(locked ? 300 : 720, 40);
      }

      qs('btnUnlock').addEventListener('click', function() { toggleLock(false); });
      qs('hwPower').addEventListener('click', function() { toggleLock(); });
      qs('btnLockNow').addEventListener('click', function() { toggleLock(); });
      var fullFrame = false;
      qs('btnFullFrame').addEventListener('click', function() {
        fullFrame = !fullFrame;
        if (fullFrame) {
          landscape = false;
          qs('phoneChassis').classList.remove('landscape');
        }
        qs('phoneChassis').classList.toggle('fullframe', fullFrame);
        qs('btnFullFrame').textContent = fullFrame ? 'Phone Frame' : 'Full Frame';
      });
      qs('btnRotate').addEventListener('click', function() {
        fullFrame = false;
        qs('phoneChassis').classList.remove('fullframe');
        qs('btnFullFrame').textContent = 'Full Frame';
        landscape = !landscape;
        qs('phoneChassis').classList.toggle('landscape', landscape);
      });
      qs('btnTheme').addEventListener('click', function() {
        if (!state) return;
        state.settings.darkMode = !state.settings.darkMode;
        applySettingsToUi();
        saveState();
      });

      var volTimer = null;
      function adjustVol(delta) {
        if (!state) return;
        state.settings.volume = Math.max(0, Math.min(100, (state.settings.volume || 75) + delta));
        qs('volPct').textContent = state.settings.volume + '%';
        qs('volumeHud').classList.add('show');
        playTone(620, 35);
        clearTimeout(volTimer);
        volTimer = setTimeout(function() { qs('volumeHud').classList.remove('show'); }, 1500);
        saveState();
      }
      qs('hwVolUp').addEventListener('click', function() { adjustVol(10); });
      qs('hwVolDn').addEventListener('click', function() { adjustVol(-10); });

      // Status Bar & Quick Settings
      qs('statusBar').addEventListener('click', function() {
        qs('quickShade').classList.toggle('open');
      });
      qs('btnCloseShade').addEventListener('click', function() {
        qs('quickShade').classList.remove('open');
      });
      qs('qsWifi').addEventListener('click', function() {
        if (!state) return;
        state.settings.wifiConnected = !state.settings.wifiConnected;
        applySettingsToUi();
        saveState();
      });
      qs('qsDark').addEventListener('click', function() {
        if (!state) return;
        state.settings.darkMode = !state.settings.darkMode;
        applySettingsToUi();
        saveState();
      });
      qs('qsSound').addEventListener('click', function() {
        if (!state) return;
        state.settings.soundEnabled = !state.settings.soundEnabled;
        applySettingsToUi();
        saveState();
      });
      qs('qsFlash').addEventListener('click', function() {
        qs('flashlightLayer').classList.add('open');
        qs('quickShade').classList.remove('open');
      });
      qs('btnCloseFlash').addEventListener('click', function() {
        qs('flashlightLayer').classList.remove('open');
      });
      qs('qsBrightRange').addEventListener('input', function(e) {
        if (!state) return;
        state.settings.brightness = Number(e.target.value);
        applySettingsToUi();
      });
      qs('qsBrightRange').addEventListener('change', function() { saveState(); });

      // Launcher clicks
      document.querySelectorAll('.app-tile[data-app]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          openApp(btn.getAttribute('data-app'));
        });
      });

      qs('homeSearchForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var q = qs('homeSearchInput').value.trim();
        if (!q) return;
        openApp('browser');
        navigateBrowser(q);
      });

      // Nav Bar
      qs('navHome').addEventListener('click', goHome);
      qs('navBack').addEventListener('click', function() {
        if (qs('quickShade').classList.contains('open')) { qs('quickShade').classList.remove('open'); return; }
        if (qs('recentsOverlay').classList.contains('open')) { qs('recentsOverlay').classList.remove('open'); return; }
        if (activeApp === 'browser' && brIdx > 0) {
          brIdx--;
          loadBrowserUrl(brHist[brIdx], false);
          return;
        }
        if (activeApp) goHome();
      });
      qs('navRecents').addEventListener('click', function() {
        if (locked) return;
        var ov = qs('recentsOverlay');
        if (ov.classList.contains('open')) { ov.classList.remove('open'); return; }
        var list = qs('recentsList');
        list.innerHTML = '';
        if (recentApps.length === 0) {
          list.innerHTML = '<div style="color:#94a3b8;font-size:13px;text-align:center;margin-top:30px;">No recent apps running.</div>';
        } else {
          recentApps.forEach(function(id) {
            var row = document.createElement('div');
            row.className = 'card-box';
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;background:#1e293b;color:#fff;';
            row.innerHTML = '<div><strong>' + (APP_LABELS[id] || id) + '</strong><div style="font-size:11px;color:#94a3b8;">Active in memory</div></div>' +
              '<div style="display:flex;gap:8px;"><button class="btn-sm primary open-rec" type="button">Switch</button><button class="btn-sm close-rec" type="button">×</button></div>';
            row.querySelector('.open-rec').addEventListener('click', function() { openApp(id); });
            row.querySelector('.close-rec').addEventListener('click', function() {
              recentApps = recentApps.filter(function(x) { return x !== id; });
              if (activeApp === id) goHome();
              qs('navRecents').click();
              qs('navRecents').click();
            });
            list.appendChild(row);
          });
        }
        ov.classList.add('open');
      });
      qs('btnClearRecents').addEventListener('click', function() {
        recentApps = [];
        goHome();
      });

      // CHROME BROWSER
      function renderBookmarks() {
        var bar = qs('brBookmarksBar');
        bar.innerHTML = '';
        (state && state.bookmarks ? state.bookmarks : []).forEach(function(bm) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-sm';
          b.style.cssText = 'min-height:28px;padding:3px 10px;white-space:nowrap;';
          b.textContent = bm.title;
          b.addEventListener('click', function() { navigateBrowser(bm.url); });
          bar.appendChild(b);
        });
      }

      function loadBrowserUrl(target, pushHist) {
        if (!state || !state.settings.wifiConnected) {
          qs('brFrame').srcdoc = '<html><body style="font-family:system-ui;padding:24px;background:#0f172a;color:#f8fafc;"><h3>Offline</h3><p>Enable Server Wi-Fi in Quick Settings to browse.</p></body></html>';
          return;
        }
        qs('brUrlInput').value = target;
        if (pushHist) {
          brHist = brHist.slice(0, brIdx + 1);
          brHist.push(target);
          brIdx = brHist.length - 1;
        }
        qs('brFrame').src = '/api/mobile/browse?url=' + encodeURIComponent(target);
      }

      function navigateBrowser(raw) {
        renderBookmarks();
        loadBrowserUrl(raw, true);
      }

      window.addEventListener('message', function(ev) {
        var d = ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.type === 'vp-browser-nav' && d.url) {
          loadBrowserUrl(d.url, true);
        } else if (d.type === 'vp-browser-loaded' && d.url) {
          qs('brUrlInput').value = d.url;
        }
      });

      qs('brForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var v = qs('brUrlInput').value.trim();
        if (v) navigateBrowser(v);
      });
      qs('brBack').addEventListener('click', function() {
        if (brIdx > 0) { brIdx--; loadBrowserUrl(brHist[brIdx], false); }
      });
      qs('brFwd').addEventListener('click', function() {
        if (brIdx < brHist.length - 1) { brIdx++; loadBrowserUrl(brHist[brIdx], false); }
      });
      qs('brReload').addEventListener('click', function() {
        if (brIdx >= 0) loadBrowserUrl(brHist[brIdx], false);
      });

      // MEERZPLAY VIDEOS
      async function renderVideos() {
        await loadState();
        var body = qs('vidBody');
        body.innerHTML = '';
        if (!serverData.videos.length) {
          body.innerHTML = '<div class="card-box">No MP4 videos found on server yet. Render a video in Studio and it will appear here.</div>';
          return;
        }
        serverData.videos.forEach(function(v) {
          var card = document.createElement('div');
          card.className = 'card-box';
          card.innerHTML = '<div style="font-size:13px;font-weight:700;margin-bottom:6px;word-break:break-all;">' + v.name + '</div>' +
            '<video controls playsinline style="width:100%;max-height:360px;border-radius:10px;background:#000;" src="' + v.videoUrl + '"></video>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:11px;color:var(--os-muted);">' +
            '<span>' + (v.size / (1024*1024)).toFixed(2) + ' MB</span>' +
            '<a class="btn-sm primary" href="' + v.videoUrl + '?download=1" download style="text-decoration:none;">Download MP4</a></div>';
          body.appendChild(card);
        });
      }
      qs('vidRefresh').addEventListener('click', renderVideos);

      // CAMERA & GALLERY
      function stopCamera() {
        if (camAnim) { cancelAnimationFrame(camAnim); camAnim = null; }
        if (camStream) {
          camStream.getTracks().forEach(function(t) { t.stop(); });
          camStream = null;
        }
        qs('camVideo').style.display = 'none';
      }

      function startVirtualCamera() {
        stopCamera();
        var canvas = qs('camCanvas');
        var ctx = canvas.getContext('2d');
        var t = 0;
        function draw() {
          t += 0.03;
          var g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
          g.addColorStop(0, '#0f172a');
          g.addColorStop(0.5, '#1e3a8a');
          g.addColorStop(1, '#7c2d12');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          for (var i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.arc(
              canvas.width * (0.5 + 0.32 * Math.sin(t + i * 1.1)),
              canvas.height * (0.45 + 0.25 * Math.cos(t * 0.8 + i)),
              40 + i * 18, 0, Math.PI * 2
            );
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText('MEERZ STUDIO VIRTUAL LENS', 24, 42);
          ctx.font = '13px monospace';
          ctx.fillText(new Date().toLocaleTimeString(), 24, 66);
          canvas.style.filter = qs('camFilter').value;
          camAnim = requestAnimationFrame(draw);
        }
        draw();
      }

      qs('camEnableReal').addEventListener('click', async function() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
        try {
          stopCamera();
          camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
          var vid = qs('camVideo');
          vid.srcObject = camStream;
          vid.style.display = 'block';
          vid.style.filter = qs('camFilter').value;
        } catch(e) {
          startVirtualCamera();
        }
      });

      qs('camFilter').addEventListener('change', function() {
        qs('camVideo').style.filter = qs('camFilter').value;
        qs('camCanvas').style.filter = qs('camFilter').value;
      });

      qs('camShutter').addEventListener('click', async function() {
        playTone(920, 60);
        qs('camFlash').style.opacity = '0.85';
        setTimeout(function() { qs('camFlash').style.opacity = '0'; }, 140);

        var canvas = qs('camCanvas');
        var ctx = canvas.getContext('2d');
        if (camStream) {
          var vid = qs('camVideo');
          canvas.width = vid.videoWidth || 480;
          canvas.height = vid.videoHeight || 640;
          ctx.filter = qs('camFilter').value || 'none';
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        }
        var dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        try {
          await fetch('/api/mobile/photos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl: dataUrl })
          });
        } catch(e) {}
      });
      qs('camToGallery').addEventListener('click', function() { openApp('gallery'); });

      async function renderGallery() {
        await loadState();
        var body = qs('galBody');
        body.innerHTML = '';
        if (!serverData.photos.length) {
          body.innerHTML = '<div class="card-box">No photos saved yet. Open Camera and press shutter to save photos to the server!</div>';
          return;
        }
        var grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:10px;';
        serverData.photos.forEach(function(p) {
          var card = document.createElement('div');
          card.className = 'card-box';
          card.style.padding = '8px';
          card.innerHTML = '<img src="' + p.url + '" style="width:100%;height:140px;object-fit:cover;border-radius:8px;" />' +
            '<div style="display:flex;justify-content:space-between;margin-top:6px;gap:4px;">' +
            '<a class="btn-sm" href="' + p.url + '?download=1" download style="text-decoration:none;flex:1;text-align:center;">Save</a>' +
            '<button class="btn-sm danger del-photo" type="button">Del</button></div>';
          card.querySelector('.del-photo').addEventListener('click', async function() {
            await fetch('/api/mobile/photos/' + encodeURIComponent(p.name), { method: 'DELETE' });
            renderGallery();
          });
          grid.appendChild(card);
        });
        body.appendChild(grid);
      }
      qs('galRefresh').addEventListener('click', renderGallery);

      // TERMINAL
      async function runTermCmd(cmd) {
        var out = qs('termOut');
        out.textContent += '$ ' + cmd + '\\n';
        out.scrollTop = out.scrollHeight;
        try {
          var r = await fetch('/api/mobile/exec', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command: cmd })
          });
          var d = await r.json();
          if (d.stdout) out.textContent += d.stdout + (d.stdout.endsWith('\\n') ? '' : '\\n');
          if (d.stderr) out.textContent += '[stderr] ' + d.stderr + '\\n';
          if (d.error) out.textContent += '[error] ' + d.error + '\\n';
        } catch(e) {
          out.textContent += '[network error]\\n';
        }
        out.scrollTop = out.scrollHeight;
      }
      qs('termForm').addEventListener('submit', function(e) {
        e.preventDefault();
        var cmd = qs('termCmd').value.trim();
        if (!cmd) return;
        qs('termCmd').value = '';
        runTermCmd(cmd);
      });
      document.querySelectorAll('.term-chip').forEach(function(b) {
        b.addEventListener('click', function() { runTermCmd(b.getAttribute('data-cmd')); });
      });
      qs('termClear').addEventListener('click', function() { qs('termOut').textContent = ''; });

      // FILES
      async function renderFiles() {
        await loadState();
        var list = qs('filesList');
        list.innerHTML = '';
        serverData.files.forEach(function(f) {
          var row = document.createElement('div');
          row.className = 'card-box';
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;';
          row.innerHTML = '<div style="min-width:0;"><div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;">' + f.name + '</div>' +
            '<div style="font-size:11px;color:var(--os-muted);">' + f.size + ' bytes</div></div>' +
            '<div style="display:flex;gap:6px;"><a class="btn-sm" href="' + f.url + '?download=1" download style="text-decoration:none;">Get</a>' +
            '<button class="btn-sm danger del-file" type="button">Del</button></div>';
          row.querySelector('.del-file').addEventListener('click', async function() {
            await fetch('/api/mobile/files/' + encodeURIComponent(f.name), { method: 'DELETE' });
            renderFiles();
          });
          list.appendChild(row);
        });
      }
      qs('btnCreateFile').addEventListener('click', async function() {
        var name = qs('newFileName').value.trim();
        var content = qs('newFileContent').value;
        if (!name) return;
        await fetch('/api/mobile/files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name, content: content })
        });
        qs('newFileName').value = '';
        qs('newFileContent').value = '';
        renderFiles();
      });
      qs('fileUploadInp').addEventListener('change', async function(e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var fd = new FormData();
        fd.append('file', f);
        await fetch('/api/mobile/files', { method: 'POST', body: fd });
        e.target.value = '';
        renderFiles();
      });

      // PHONE & CONTACTS
      function renderPhone() {
        var body = qs('phBody');
        body.innerHTML = '';
        if (phoneTab === 'dial') {
          var disp = document.createElement('div');
          disp.className = 'card-box';
          disp.style.cssText = 'text-align:center;font-size:24px;font-weight:800;min-height:54px;letter-spacing:0.06em;';
          disp.textContent = dialed || 'Enter number';
          body.appendChild(disp);

          var grid = document.createElement('div');
          grid.className = 'pad-grid-3';
          ['1','2','3','4','5','6','7','8','9','*','0','#'].forEach(function(k, idx) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pad-key';
            btn.textContent = k;
            btn.addEventListener('click', function() {
              playTone(440 + idx * 45, 70);
              dialed += k;
              disp.textContent = dialed;
            });
            grid.appendChild(btn);
          });
          body.appendChild(grid);

          var act = document.createElement('div');
          act.style.cssText = 'display:grid;grid-template-columns:1fr 2fr;gap:10px;';
          var bk = document.createElement('button');
          bk.type = 'button'; bk.className = 'pad-key'; bk.textContent = '⌫';
          bk.addEventListener('click', function() { dialed = dialed.slice(0, -1); disp.textContent = dialed || 'Enter number'; });
          var callBtn = document.createElement('button');
          callBtn.type = 'button'; callBtn.className = 'pad-key call'; callBtn.textContent = 'Call';
          callBtn.addEventListener('click', function() {
            if (!dialed) return;
            startCall(dialed, dialed);
          });
          act.appendChild(bk); act.appendChild(callBtn);
          body.appendChild(act);
        } else {
          var addBox = document.createElement('div');
          addBox.className = 'card-box';
          addBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
          addBox.innerHTML = '<input class="inp" id="cName" placeholder="Contact name" /><input class="inp" id="cNum" placeholder="Phone number" /><button class="btn-sm primary" id="cAdd" type="button">Add Contact</button>';
          body.appendChild(addBox);
          addBox.querySelector('#cAdd').addEventListener('click', function() {
            var n = addBox.querySelector('#cName').value.trim();
            var p = addBox.querySelector('#cNum').value.trim();
            if (!n || !p) return;
            state.contacts.unshift({ id: 'c' + Date.now(), name: n, phone: p, role: 'Saved' });
            saveState();
            renderPhone();
          });
          (state.contacts || []).forEach(function(c) {
            var row = document.createElement('div');
            row.className = 'card-box';
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
            row.innerHTML = '<div><strong>' + c.name + '</strong><div style="font-size:12px;color:var(--os-muted);">' + c.phone + '</div></div>' +
              '<button class="btn-sm primary call-c" type="button">Call</button>';
            row.querySelector('.call-c').addEventListener('click', function() { startCall(c.name, c.phone); });
            body.appendChild(row);
          });
        }
      }
      function startCall(name, number) {
        var body = qs('phBody');
        var sec = 0;
        clearInterval(activeCallTimer);
        body.innerHTML = '<div class="card-box" style="text-align:center;padding:30px 16px;">' +
          '<div style="font-size:20px;font-weight:800;">' + name + '</div>' +
          '<div style="font-size:13px;color:var(--os-muted);margin-top:4px;">' + number + '</div>' +
          '<div id="callElapsed" style="font-size:22px;font-weight:700;color:#4ade80;margin:22px 0;">Connecting...</div>' +
          '<button class="pad-key danger" id="endCallBtn" type="button" style="width:100%;background:#dc2626;color:#fff;">End Call</button></div>';
        playTone(440, 180);
        activeCallTimer = setInterval(function() {
          sec++;
          var el = qs('callElapsed');
          if (el) el.textContent = String(Math.floor(sec/60)).padStart(2,'0') + ':' + String(sec%60).padStart(2,'0');
        }, 1000);
        body.querySelector('#endCallBtn').addEventListener('click', function() {
          clearInterval(activeCallTimer);
          state.callLogs.unshift({ id: 'l' + Date.now(), name: name, number: number, type: 'outgoing', durationSec: sec, at: new Date().toISOString() });
          saveState();
          renderPhone();
        });
      }
      qs('phTabDial').addEventListener('click', function() { phoneTab = 'dial'; renderPhone(); });
      qs('phTabContacts').addEventListener('click', function() { phoneTab = 'contacts'; renderPhone(); });

      // NOTES
      function renderNotes() {
        var body = qs('notesBody');
        body.innerHTML = '';
        (state.notes || []).forEach(function(n) {
          var card = document.createElement('div');
          card.className = 'card-box';
          card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
            '<input class="inp n-title" value="' + n.title.replace(/"/g, '&quot;') + '" style="font-weight:700;" />' +
            '<button class="btn-sm danger n-del" type="button">Del</button></div>' +
            '<textarea class="inp n-body" rows="3" style="margin-top:8px;height:auto;">' + n.body + '</textarea>';
          card.querySelector('.n-title').addEventListener('change', function(e) { n.title = e.target.value; saveState(); });
          card.querySelector('.n-body').addEventListener('change', function(e) { n.body = e.target.value; saveState(); });
          card.querySelector('.n-del').addEventListener('click', function() {
            state.notes = state.notes.filter(function(x) { return x.id !== n.id; });
            saveState();
            renderNotes();
          });
          body.appendChild(card);
        });
      }
      qs('noteAddBtn').addEventListener('click', function() {
        state.notes.unshift({ id: 'n' + Date.now(), title: 'New Note', body: 'Write here...', color: '#1e293b', updatedAt: new Date().toISOString() });
        saveState();
        renderNotes();
      });

      // CALCULATOR
      function renderCalc() {
        var pad = qs('calcPad');
        if (pad.children.length > 0) return;
        var keys = ['C','(',')','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','⌫','='];
        keys.forEach(function(k) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'pad-key' + (k === '=' ? ' accent' : '');
          b.textContent = k;
          b.addEventListener('click', function() {
            playTone(500, 20);
            if (k === 'C') { calcVal = '0'; calcPrev = ''; }
            else if (k === '⌫') { calcVal = calcVal.length > 1 ? calcVal.slice(0, -1) : '0'; }
            else if (k === '=') {
              try {
                var clean = calcVal.replace(/[^0-9+\\-*/().%]/g, '');
                calcPrev = clean + ' =';
                calcVal = String(Function('"use strict";return (' + clean + ')')());
              } catch(e) { calcVal = 'Error'; }
            } else {
              calcVal = (calcVal === '0' || calcVal === 'Error') ? k : (calcVal + k);
            }
            qs('calcExpr').textContent = calcPrev;
            qs('calcDisplay').textContent = calcVal;
          });
          pad.appendChild(b);
        });
      }

      // CLOCK & STOPWATCH
      function renderClockApp() {
        var body = qs('clockBody');
        function fmtSw(ms) {
          var s = Math.floor(ms / 1000);
          var m = Math.floor(s / 60);
          var cs = Math.floor((ms % 1000) / 10);
          return String(m).padStart(2,'0') + ':' + String(s % 60).padStart(2,'0') + '.' + String(cs).padStart(2,'0');
        }
        var pkt = new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        var utc = new Date().toLocaleTimeString('en-US', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        body.innerHTML =
          '<div class="card-box"><div style="font-size:12px;color:var(--os-muted);">Pakistan Standard Time (PKT)</div>' +
          '<div style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;">' + pkt + '</div>' +
          '<div style="font-size:12px;color:var(--os-muted);margin-top:6px;">UTC: ' + utc + '</div></div>' +
          '<div class="card-box" style="text-align:center;">' +
          '<div style="font-size:12px;color:var(--os-muted);">Stopwatch</div>' +
          '<div id="swDisp" style="font-size:36px;font-weight:800;margin:10px 0;font-variant-numeric:tabular-nums;">' + fmtSw(swMs) + '</div>' +
          '<div style="display:flex;justify-content:center;gap:8px;">' +
          '<button class="btn-sm primary" id="swToggle" type="button">' + (swRunning ? 'Pause' : 'Start') + '</button>' +
          '<button class="btn-sm" id="swLap" type="button">Lap</button>' +
          '<button class="btn-sm danger" id="swReset" type="button">Reset</button></div>' +
          '<div id="swLaps" style="margin-top:10px;text-align:left;font-size:12px;color:var(--os-muted);">' + swLaps.map(function(l,i){return 'Lap '+(i+1)+': '+l;}).join('<br/>') + '</div></div>';
        body.querySelector('#swToggle').addEventListener('click', function() {
          if (swRunning) { clearInterval(swInterval); swRunning = false; renderClockApp(); }
          else {
            swRunning = true;
            var last = Date.now();
            swInterval = setInterval(function() {
              swMs += Date.now() - last; last = Date.now();
              var d = qs('swDisp'); if (d) d.textContent = fmtSw(swMs);
            }, 50);
            renderClockApp();
          }
        });
        body.querySelector('#swLap').addEventListener('click', function() { swLaps.unshift(fmtSw(swMs)); renderClockApp(); });
        body.querySelector('#swReset').addEventListener('click', function() { clearInterval(swInterval); swRunning = false; swMs = 0; swLaps = []; renderClockApp(); });
      }

      // SETTINGS
      function renderSettings() {
        var body = qs('settingsBody');
        var st = serverData.serverStats || {};
        body.innerHTML =
          '<div class="card-box" style="display:flex;flex-direction:column;gap:8px;">' +
          '<label style="font-size:12px;font-weight:700;">Device Name</label>' +
          '<input class="inp" id="setDevName" value="' + (state.settings.deviceName || '').replace(/"/g,'&quot;') + '" />' +
          '<label style="font-size:12px;font-weight:700;margin-top:6px;">Wallpaper</label>' +
          '<select class="inp" id="setWp">' +
          '<option value="aurora">Aurora Cosmic</option><option value="crimson">Studio Crimson</option>' +
          '<option value="emerald">Deep Emerald</option><option value="gold">Solar Gold</option><option value="slate">Minimal Slate</option></select>' +
          '<button class="btn-sm primary" id="setSaveBtn" type="button" style="margin-top:6px;">Apply Settings</button></div>' +
          '<div class="card-box" style="font-size:12px;line-height:1.6;">' +
          '<strong>Live Server Hardware</strong><br/>' +
          'Hostname: ' + (st.hostname || '-') + '<br/>' +
          'OS: ' + (st.platform || '-') + ' · CPUs: ' + (st.cpus || '-') + '<br/>' +
          'RAM: ' + (st.freeMemMB || 0) + ' MB free / ' + (st.totalMemMB || 0) + ' MB total<br/>' +
          'Node Runtime: ' + (st.nodeVersion || '-') + '</div>';
        body.querySelector('#setWp').value = state.settings.wallpaper || 'aurora';
        body.querySelector('#setSaveBtn').addEventListener('click', function() {
          state.settings.deviceName = body.querySelector('#setDevName').value.trim() || 'Meerz CloudPhone 14';
          state.settings.wallpaper = body.querySelector('#setWp').value;
          applySettingsToUi();
          saveState();
        });
      }

      loadState();
    })();
  </script>
</body>
</html>`;
}
