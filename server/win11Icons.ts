// Hyper-Authentic Windows 11 Fluent Design SVG Icon & Wallpaper Library (Zero Emojis)

export const WIN11_WALLPAPER_BLOOM_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="bg" cx="50%" cy="48%" r="75%">
      <stop offset="0%" stop-color="#0d2a5c"/>
      <stop offset="55%" stop-color="#06142e"/>
      <stop offset="100%" stop-color="#020712"/>
    </radialGradient>
    <linearGradient id="p1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60cdff" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#0078d4" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#003b8e" stop-opacity="0.72"/>
    </linearGradient>
    <linearGradient id="p2" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.9"/>
      <stop offset="50%" stop-color="#2563eb" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#1e1b4b" stop-opacity="0.75"/>
    </linearGradient>
    <linearGradient id="p3" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#0f3478" stop-opacity="0.65"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#bg)"/>
  <circle cx="960" cy="520" r="520" fill="url(#glow)"/>
  <g transform="translate(960 540)">
    <path d="M-20,-330 C160,-340 310,-210 260,-30 C210,140 -10,190 -130,80 C-240,-20 -180,-320 -20,-330 Z" fill="url(#p2)"/>
    <path d="M40,-250 C260,-280 410,-120 350,80 C290,260 60,290 -80,150 C-210,20 -150,-220 40,-250 Z" fill="url(#p1)" opacity="0.92"/>
    <path d="M-250,-170 C-80,-290 150,-210 190,-20 C230,170 40,320 -170,260 C-360,200 -400,-60 -250,-170 Z" fill="url(#p2)" opacity="0.82"/>
    <path d="M-10,-140 C160,-180 280,-30 220,130 C160,290 -40,310 -150,170 C-250,40 -160,-100 -10,-140 Z" fill="url(#p3)" opacity="0.75"/>
    <path d="M-340,30 C-200,-120 40,-100 130,50 C210,190 90,340 -110,330 C-300,320 -440,140 -340,30 Z" fill="url(#p1)" opacity="0.68"/>
  </g>
</svg>`);

export const WIN11_SVG_ICONS: Record<string, string> = {
  // Windows 11 Taskbar Start Flag
  winStart: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><defs><linearGradient id="ws" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#70d6ff"/><stop offset="50%" stop-color="#1993e8"/><stop offset="100%" stop-color="#005fb8"/></linearGradient></defs><rect x="2" y="2" width="9.3" height="9.3" rx="1" fill="url(#ws)"/><rect x="12.7" y="2" width="9.3" height="9.3" rx="1" fill="url(#ws)"/><rect x="2" y="12.7" width="9.3" height="9.3" rx="1" fill="url(#ws)"/><rect x="12.7" y="12.7" width="9.3" height="9.3" rx="1" fill="url(#ws)"/></svg>`,

  search: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>`,

  wifi: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#f1f5f9" stroke-width="2" stroke-linecap="round"><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5.5 12.6a10 10 0 0 1 13 0"/><path d="M9 16.4a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r="1.2" fill="#f1f5f9" stroke="none"/></svg>`,

  wifiOff: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round"><path d="M2 8.82a15 15 0 0 1 20 0" opacity="0.35"/><path d="M5.5 12.6a10 10 0 0 1 13 0" opacity="0.35"/><line x1="3" y1="3" x2="21" y2="21" stroke="#f87171" stroke-width="2.2"/></svg>`,

  volume: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#f1f5f9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#f1f5f9"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,

  battery: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#f1f5f9" stroke-width="1.8"><rect x="2" y="7" width="17" height="10" rx="2"/><rect x="4" y="9" width="12" height="6" rx="1" fill="#4ade80" stroke="none"/><line x1="21" y1="10" x2="21" y2="14" stroke-width="2" stroke-linecap="round"/></svg>`,

  lock: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,

  brightness: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.34" y2="17.66"/><line x1="17.66" y1="6.34" x2="19.07" y2="4.93"/></svg>`,

  moon: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,

  // Authentic Windows 11 "This PC" 3D Monitor with Metallic Stand
  thisPc: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="tpcScreen" x1="6" y1="7" x2="42" y2="33" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#60cdff"/><stop offset="55%" stop-color="#0078d4"/><stop offset="100%" stop-color="#004578"/></linearGradient><linearGradient id="tpcStand" x1="18" y1="35" x2="30" y2="43" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></linearGradient></defs><rect x="3" y="6" width="42" height="29" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="1.2"/><rect x="5.5" y="8.5" width="37" height="24" rx="1.5" fill="url(#tpcScreen)"/><path d="M16 14c7-4 15-1 18 5c-4 6-14 8-20 4c-3-2-2-7 2-9z" fill="#93c5fd" opacity="0.45"/><path d="M20 35h8l2 5H18l2-5z" fill="url(#tpcStand)"/><rect x="13" y="40" width="22" height="2.6" rx="1.3" fill="#e2e8f0"/></svg>`,

  // Authentic Windows 11 Frosted Glass Recycle Bin with Papers
  recycleBin: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="rbBody" x1="11" y1="12" x2="37" y2="43" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#e2e8f0" stop-opacity="0.65"/><stop offset="100%" stop-color="#64748b" stop-opacity="0.72"/></linearGradient><linearGradient id="rbRim" x1="9" y1="9" x2="39" y2="14" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient></defs><polygon points="15,14 23,9 29,14" fill="#ffffff" opacity="0.88"/><polygon points="24,14 31,10 34,15" fill="#bae6fd" opacity="0.9"/><path d="M11 13h26l-2.6 27a3.2 3.2 0 0 1-3.2 2.9H16.8a3.2 3.2 0 0 1-3.2-2.9L11 13z" fill="url(#rbBody)" stroke="#e2e8f0" stroke-width="1.4"/><ellipse cx="24" cy="13" rx="13.5" ry="3.2" fill="url(#rbRim)" stroke="#cbd5e1" stroke-width="1"/><path d="M16 20l1 17M24 20v18M32 20l-1 17" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/></svg>`,

  // Authentic Windows 11 File Explorer Folder + Blue Clasp Ribbon
  explorer: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="feBack" x1="4" y1="8" x2="28" y2="20" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient><linearGradient id="feFront" x1="4" y1="15" x2="44" y2="41" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fde047"/><stop offset="65%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient><linearGradient id="feClip" x1="17" y1="24" x2="31" y2="41" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#005fb8"/></linearGradient></defs><path d="M4 11.5A3.5 3.5 0 0 1 7.5 8h10.8a3 3 0 0 1 2.2 1l2.8 3H40.5A3.5 3.5 0 0 1 44 15.5V37a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V11.5z" fill="url(#feBack)"/><rect x="4" y="15" width="40" height="26" rx="3.5" fill="url(#feFront)"/><rect x="17" y="25" width="14" height="16" rx="1.5" fill="url(#feClip)"/><rect x="19" y="25" width="10" height="6" fill="#60cdff"/></svg>`,

  cloudChrome: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><circle cx="24" cy="24" r="20" fill="#fff"/><path d="M24 4a20 20 0 0 1 17.32 10H24a10 10 0 0 0-8.66 5L6.68 14A20 20 0 0 1 24 4z" fill="#EA4335"/><path d="M6.68 14l8.66 5a10 10 0 0 0 8.66 15l-4.5 9.4A20 20 0 0 1 6.68 14z" fill="#34A853"/><path d="M24 14h17.32a20 20 0 0 1-21.82 29.4L24 34a10 10 0 0 0 0-20z" fill="#FBBC05"/><circle cx="24" cy="24" r="9.2" fill="#fff"/><circle cx="24" cy="24" r="7.2" fill="#1A73E8"/></svg>`,

  youtube: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="3" y="10" width="42" height="28" rx="9" fill="#FF0000"/><polygon points="20,17 33,24 20,31" fill="#FFFFFF"/></svg>`,

  // Authentic Windows 11 Microsoft Store Shopping Bag
  appsStore: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="msBag" x1="8" y1="13" x2="40" y2="43" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#cbd5e1"/></linearGradient></defs><path d="M16 14V10a8 8 0 0 1 16 0v4" stroke="#64748b" stroke-width="3.2" stroke-linecap="round"/><rect x="7" y="13" width="34" height="30" rx="4.5" fill="url(#msBag)" stroke="#94a3b8" stroke-width="1.2"/><rect x="16" y="21" width="7.2" height="7.2" rx="1" fill="#f25022"/><rect x="24.8" y="21" width="7.2" height="7.2" rx="1" fill="#7fba00"/><rect x="16" y="29.8" width="7.2" height="7.2" rx="1" fill="#00a4ef"/><rect x="24.8" y="29.8" width="7.2" height="7.2" rx="1" fill="#ffb900"/></svg>`,

  // Authentic Classic Turbo C++ Blue/Yellow DOS IDE Icon
  turboC: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="4" y="6" width="40" height="36" rx="4" fill="#0000aa" stroke="#c0c0c0" stroke-width="2"/><rect x="4" y="6" width="40" height="8" rx="3" fill="#c0c0c0"/><rect x="8" y="8.5" width="6" height="3" fill="#008080"/><rect x="8" y="17" width="32" height="21" fill="#000080" stroke="#55ffff" stroke-width="1.2"/><text x="24" y="32" text-anchor="middle" fill="#ffff55" font-family="Consolas, monospace" font-size="14" font-weight="800">TC++</text></svg>`,

  // Authentic Windows 11 C Studio / VS Code Fluent Ribbon
  cStudio: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="vsc1" x1="28" y1="5" x2="42" y2="43" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><path d="M33.5 5.2L41.5 9v30l-8 3.8-18-16.5-8.2 6.2-3.3-1.8V17.3l3.3-1.8 8.2 6.2L33.5 5.2z" fill="#0078d4"/><path d="M33.5 5.2L41.5 9v30l-8 3.8V5.2z" fill="url(#vsc1)"/><path d="M19 24l14.5-10.5v21L19 24z" fill="#0369a1"/></svg>`,

  // Authentic Windows 11 Notepad Spiral Blue-Top Book
  notepad: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="9" y="8" width="30" height="35" rx="3.5" fill="#e0f2fe"/><rect x="9" y="8" width="30" height="9.5" rx="3.5" fill="#0284c7"/><rect x="15" y="5" width="3" height="6.5" rx="1.5" fill="#38bdf8"/><rect x="22.5" y="5" width="3" height="6.5" rx="1.5" fill="#38bdf8"/><rect x="30" y="5" width="3" height="6.5" rx="1.5" fill="#38bdf8"/><line x1="14" y1="23" x2="34" y2="23" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/><line x1="14" y1="29" x2="34" y2="29" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/><line x1="14" y1="35" x2="26" y2="35" stroke="#0284c7" stroke-width="2.2" stroke-linecap="round"/></svg>`,

  // Authentic Windows 11 Terminal
  terminal: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="5" y="8" width="38" height="32" rx="4.5" fill="#18181b" stroke="#52525b" stroke-width="1.6"/><rect x="5" y="8" width="38" height="8.5" rx="4" fill="#3f3f46"/><rect x="9" y="10.5" width="12" height="4" rx="1.5" fill="#18181b"/><polyline points="12,23 18.5,27.5 12,32" stroke="#60cdff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><line x1="21" y1="32" x2="30" y2="32" stroke="#f4f4f5" stroke-width="2.8" stroke-linecap="round"/></svg>`,

  // Authentic Windows 11 Calculator
  calculator: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="9" y="5" width="30" height="38" rx="4" fill="#334155" stroke="#64748b" stroke-width="1.5"/><rect x="13" y="9" width="22" height="8.5" rx="2" fill="#0ea5e9"/><rect x="13" y="21" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="21" y="21" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="29" y="21" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="13" y="28" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="21" y="28" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="29" y="28" width="6" height="11.5" rx="1.5" fill="#38bdf8"/><rect x="13" y="34.7" width="6" height="4.8" rx="1" fill="#cbd5e1"/><rect x="21" y="34.7" width="6" height="4.8" rx="1" fill="#cbd5e1"/></svg>`,

  // Authentic Windows 11 Paint Palette + Brush
  paint: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><path d="M24 6C13.5 6 5 14 5 24c0 8 6.5 13 13 13 2.5 0 4 1.5 4 3.5 0 1.4 1 2.5 2.5 2.5 9.5 0 18.5-7.5 18.5-19C43 13.5 34.5 6 24 6z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.2"/><circle cx="15" cy="19" r="3.2" fill="#ef4444"/><circle cx="23" cy="13.5" r="3.2" fill="#f59e0b"/><circle cx="32" cy="17.5" r="3.2" fill="#22c55e"/><circle cx="33" cy="26.5" r="3.2" fill="#3b82f6"/><circle cx="15" cy="29" r="2.8" fill="#8b5cf6"/></svg>`,

  // Authentic Windows 11 Settings Brushed Gear
  settings: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><defs><linearGradient id="sgGear" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/></linearGradient></defs><path d="M21 6h6l1.3 4.2a14 14 0 0 1 3.7 1.5l3.8-2.2 4.2 4.2-2.2 3.8a14 14 0 0 1 1.5 3.7L43 22.5v6l-4.2 1.3a14 14 0 0 1-1.5 3.7l2.2 3.8-4.2 4.2-3.8-2.2a14 14 0 0 1-3.7 1.5L26.5 44h-6l-1.3-4.2a14 14 0 0 1-3.7-1.5l-3.8 2.2-4.2-4.2 2.2-3.8a14 14 0 0 1-1.5-3.7L4 27.5v-6l4.2-1.3a14 14 0 0 1 1.5-3.7L7.5 12.7l4.2-4.2 3.8 2.2a14 14 0 0 1 3.7-1.5L21 6z" fill="url(#sgGear)" stroke="#e2e8f0" stroke-width="1"/><circle cx="24" cy="25" r="7.5" fill="#0f172a" stroke="#60cdff" stroke-width="2.8"/></svg>`,

  // Authentic Windows 11 Sticky Notes
  stickyNotes: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="7" y="7" width="34" height="34" rx="4" fill="#fde047"/><rect x="7" y="7" width="34" height="8" rx="3" fill="#eab308"/><polygon points="31,41 41,31 31,31" fill="#ca8a04"/><line x1="13" y1="22" x2="34" y2="22" stroke="#854d0e" stroke-width="2.2" stroke-linecap="round"/><line x1="13" y1="29" x2="28" y2="29" stroke="#854d0e" stroke-width="2.2" stroke-linecap="round"/></svg>`,

  // Authentic Windows 11 Clock & Timer
  winClockApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><circle cx="24" cy="24" r="19" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/><circle cx="24" cy="24" r="2.5" fill="#60cdff"/><line x1="24" y1="24" x2="24" y2="13" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/><line x1="24" y1="24" x2="32" y2="28" stroke="#60cdff" stroke-width="2.6" stroke-linecap="round"/></svg>`,

  // Authentic Windows 11 Task Manager
  taskMgr: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="9" width="36" height="30" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><polyline points="10,27 17,27 21,16 26,33 30,22 34,27 38,27" stroke="#22c55e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  gmail: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="11" width="36" height="26" rx="4" fill="#ffffff"/><path d="M6 15l18 12L42 15" stroke="#EA4335" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 14v22" stroke="#4285F4" stroke-width="5"/><path d="M42 14v22" stroke="#34A853" stroke-width="5"/></svg>`,

  drive: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><polygon points="18,8 30,8 42,29 30,29" fill="#FBBC05"/><polygon points="6,29 18,8 24,18.5 12,39" fill="#0F9D58"/><polygon points="12,39 18,29 42,29 36,39" fill="#4285F4"/></svg>`,

  docs: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="10" y="6" width="28" height="36" rx="4" fill="#2563eb"/><line x1="16" y1="18" x2="32" y2="18" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><line x1="16" y1="24" x2="32" y2="24" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><line x1="16" y1="30" x2="26" y2="30" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>`,

  photos: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><path d="M24 24H12a6 6 0 0 1 6-12c3.3 0 6 2.7 6 6v6z" fill="#EA4335"/><path d="M24 24V12a6 6 0 0 1 12 6c0 3.3-2.7 6-6 6h-6z" fill="#FBBC05"/><path d="M24 24h12a6 6 0 0 1-6 12c-3.3 0-6-2.7-6-6v-6z" fill="#34A853"/><path d="M24 24v12a6 6 0 0 1-12-6c0-3.3 2.7-6 6-6h6z" fill="#4285F4"/></svg>`,

  maps: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><path d="M24 6c-7.7 0-14 6.1-14 13.7C10 29.8 24 42 24 42s14-12.2 14-22.3C38 12.1 31.7 6 24 6z" fill="#EA4335"/><circle cx="24" cy="20" r="5.5" fill="#ffffff"/></svg>`,

  whatsapp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><path d="M24 6C14.1 6 6 13.8 6 23.5c0 3.4 1 6.7 2.8 9.4L6.5 41.5l8.9-2.3c2.6 1.4 5.5 2.2 8.6 2.2 9.9 0 18-7.8 18-17.5S33.9 6 24 6z" fill="#22C55E"/><path d="M18.5 16.5c-.5-1.1-1-.9-1.5-.9h-1.2c-.5 0-1.2.2-1.8.9-.6.7-2.2 2.1-2.2 5.2s2.3 6 2.6 6.4c.3.4 4.4 7 10.9 9.5 5.4 2.1 6.5 1.7 7.6 1.6 1.1-.1 3.7-1.5 4.2-3 .5-1.5.5-2.7.4-3-.1-.3-.5-.4-1.2-.8-.7-.4-3.7-1.8-4.2-2-.5-.2-.9-.3-1.3.3-.4.6-1.5 1.9-1.8 2.3-.3.4-.7.4-1.3.1-.6-.3-2.6-.9-4.9-3-1.8-1.6-3-3.6-3.4-4.2-.3-.6 0-.9.3-1.2.3-.3.6-.7.9-1.1.3-.4.4-.6.6-1 .2-.4.1-.8 0-1.1-.2-.3-1.3-3.1-1.8-4.2z" fill="#fff"/></svg>`,

  spotify: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><circle cx="24" cy="24" r="19" fill="#1DB954"/><path d="M14 19c7-2 15-1.5 21 1.8" stroke="#0b1120" stroke-width="3" stroke-linecap="round"/><path d="M15.5 25c5.5-1.5 12-1 17 1.6" stroke="#0b1120" stroke-width="2.6" stroke-linecap="round"/><path d="M17 30.5c4.5-1 9.5-.6 13.5 1.3" stroke="#0b1120" stroke-width="2.2" stroke-linecap="round"/></svg>`,

  meet: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="13" width="25" height="22" rx="4" fill="#0F9D58"/><polygon points="31,20 42,13 42,35 31,28" fill="#4285F4"/></svg>`,

  keep: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="9" y="7" width="30" height="34" rx="4" fill="#FBBC05"/><circle cx="24" cy="21" r="6" fill="#fff"/><rect x="20" y="29" width="8" height="3.5" rx="1.5" fill="#fff"/></svg>`,

  playStore: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><polygon points="10,7 39,24 10,41" fill="#38bdf8"/><polygon points="10,7 29,24 10,24" fill="#34A853"/><polygon points="10,24 29,24 10,41" fill="#4285F4"/><polygon points="29,24 39,24 22,14" fill="#FBBC05"/><polygon points="29,24 39,24 22,34" fill="#EA4335"/></svg>`,

  calendar: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="7" y="9" width="34" height="32" rx="4" fill="#ffffff"/><rect x="7" y="9" width="34" height="9" rx="4" fill="#2563eb"/><text x="24" y="34" text-anchor="middle" fill="#1e293b" font-family="Segoe UI, sans-serif" font-size="16" font-weight="800">20</text></svg>`,

  addShortcut: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="7" y="7" width="34" height="34" rx="8" fill="#1e293b" stroke="#60cdff" stroke-width="2.2" stroke-dasharray="4 3"/><circle cx="24" cy="24" r="11" fill="#0078d4"/><line x1="24" y1="18" x2="24" y2="30" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/><line x1="18" y1="24" x2="30" y2="24" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/></svg>`,

  globe: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><circle cx="24" cy="24" r="19" fill="#0284c7" stroke="#7dd3fc" stroke-width="2"/><ellipse cx="24" cy="24" rx="9" ry="19" stroke="#e0f2fe" stroke-width="2"/><line x1="5" y1="24" x2="43" y2="24" stroke="#e0f2fe" stroke-width="2"/><line x1="8" y1="15" x2="40" y2="15" stroke="#bae6fd" stroke-width="1.6"/><line x1="8" y1="33" x2="40" y2="33" stroke="#bae6fd" stroke-width="1.6"/></svg>`,

  sparkles: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="6" width="36" height="36" rx="10" fill="#4f46e5"/><path d="M24 11l3 9 9 3-9 3-3 9-3-9-9-3 9-3 3-9z" fill="#ffffff"/><circle cx="35" cy="14" r="2.2" fill="#a5f3fc"/></svg>`,

  videoApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="5" y="10" width="38" height="28" rx="6" fill="#7c3aed"/><polygon points="20,17 32,24 20,31" fill="#ffffff"/></svg>`,

  codeApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="8" width="36" height="32" rx="6" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><polyline points="18,18 12,24 18,30" stroke="#38bdf8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><polyline points="30,18 36,24 30,30" stroke="#60cdff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><line x1="26" y1="16" x2="22" y2="32" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/></svg>`,

  musicApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="6" width="36" height="36" rx="10" fill="#db2777"/><path d="M20 31V16l14-3v15" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17" cy="31" r="4" fill="#fff"/><circle cx="31" cy="28" r="4" fill="#fff"/></svg>`,

  gamepadApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="13" width="36" height="22" rx="11" fill="#10b981"/><line x1="16" y1="20" x2="16" y2="28" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><line x1="12" y1="24" x2="20" y2="24" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="31" cy="21" r="2.2" fill="#fff"/><circle cx="35" cy="26" r="2.2" fill="#fff"/></svg>`,

  starApp: `<svg viewBox="0 0 48 48" width="42" height="42" fill="none"><rect x="6" y="6" width="36" height="36" rx="10" fill="#0078d4"/><polygon points="24,11 27.9,19 36.7,20.3 30.3,26.5 31.8,35.3 24,31.1 16.2,35.3 17.7,26.5 11.3,20.3 20.1,19" fill="#fde047"/></svg>`,
};

export const WIN11_WALLPAPER_LIGHT_BLOOM_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="lbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#dbeafe"/>
      <stop offset="50%" stop-color="#bfdbfe"/>
      <stop offset="100%" stop-color="#93c5fd"/>
    </linearGradient>
    <linearGradient id="lp1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0.88"/>
    </linearGradient>
    <linearGradient id="lp2" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#93c5fd" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#2563eb" stop-opacity="0.82"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#lbg)"/>
  <g transform="translate(960 540)">
    <path d="M-20,-330 C160,-340 310,-210 260,-30 C210,140 -10,190 -130,80 C-240,-20 -180,-320 -20,-330 Z" fill="url(#lp2)"/>
    <path d="M40,-250 C260,-280 410,-120 350,80 C290,260 60,290 -80,150 C-210,20 -150,-220 40,-250 Z" fill="url(#lp1)" opacity="0.9"/>
    <path d="M-250,-170 C-80,-290 150,-210 190,-20 C230,170 40,320 -170,260 C-360,200 -400,-60 -250,-170 Z" fill="url(#lp2)" opacity="0.82"/>
  </g>
</svg>`);

export const WIN11_WALLPAPER_CAPTURED_MOTION_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="cmbg" cx="45%" cy="45%" r="75%">
      <stop offset="0%" stop-color="#311042"/>
      <stop offset="55%" stop-color="#140c2b"/>
      <stop offset="100%" stop-color="#05060f"/>
    </radialGradient>
    <linearGradient id="cm1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f472b6" stop-opacity="0.85"/>
      <stop offset="50%" stop-color="#8b5cf6" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.75"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#cmbg)"/>
  <path d="M-100,820 C350,350 750,900 1200,450 C1550,100 1850,420 2050,180 L2050,1150 L-100,1150 Z" fill="url(#cm1)" opacity="0.52"/>
  <path d="M-100,640 C420,240 860,720 1320,280 C1620,10 1860,250 2020,80" stroke="#e879f9" stroke-width="90" fill="none" opacity="0.22" stroke-linecap="round"/>
  <path d="M180,980 C620,520 980,760 1480,360 C1720,170 1900,320 2060,240" stroke="#22d3ee" stroke-width="64" fill="none" opacity="0.26" stroke-linecap="round"/>
</svg>`);

export const WIN11_WALLPAPER_GLOW_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="gwbg" cx="52%" cy="52%" r="72%">
      <stop offset="0%" stop-color="#113836"/>
      <stop offset="55%" stop-color="#0a1929"/>
      <stop offset="100%" stop-color="#040812"/>
    </radialGradient>
    <linearGradient id="gw1" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10b981" stop-opacity="0.8"/>
      <stop offset="50%" stop-color="#0ea5e9" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.65"/>
    </linearGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#gwbg)"/>
  <circle cx="960" cy="540" r="370" fill="url(#gw1)" opacity="0.58"/>
  <circle cx="1140" cy="460" r="240" fill="#34d399" opacity="0.25"/>
  <circle cx="780" cy="610" r="220" fill="#fbbf24" opacity="0.22"/>
</svg>`);
