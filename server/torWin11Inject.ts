const TOR_ICON_SVG =
  `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="torBg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3B0764"/><stop offset="55%" stop-color="#6B21A8"/><stop offset="100%" stop-color="#9333EA"/></linearGradient></defs><circle cx="24" cy="24" r="20" fill="url(#torBg)" stroke="#D8B4FE" stroke-width="1.6"/><path d="M24 10a14 14 0 1 1 0 28V10z" fill="#E9D5FF" fill-opacity="0.22"/><circle cx="24" cy="24" r="10.5" stroke="#F3E8FF" stroke-width="2.1" stroke-dasharray="18 6"/><circle cx="24" cy="24" r="6" stroke="#D8B4FE" stroke-width="2.1"/><circle cx="24" cy="24" r="2.6" fill="#FFFFFF"/><path d="M24 6v4" stroke="#E9D5FF" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const TOR_STYLE = `<style id="tor-browser-styles">
  #win-tor {
    background: #0e0816;
    color: #f3e8ff;
  }
  #win-tor.tor-fs-expanded {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    max-width: none !important;
    max-height: none !important;
    z-index: 99999 !important;
    border-radius: 0 !important;
  }
  #win-tor .win-titlebar {
    background: linear-gradient(90deg, #1b0b2e 0%, #2d124c 100%);
    border-bottom: 1px solid rgba(192, 132, 252, 0.3);
  }
  .tor-pill {
    font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 12px;
    background: rgba(147, 51, 234, 0.28); color: #e9d5ff;
    border: 1px solid rgba(192, 132, 252, 0.45);
    display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  }
  .tor-pill.connected {
    background: rgba(21, 128, 61, 0.25); color: #86efac;
    border-color: rgba(74, 222, 128, 0.45);
  }
  .tor-pill.booting {
    background: rgba(180, 83, 9, 0.25); color: #fcd34d;
    border-color: rgba(251, 191, 36, 0.45);
  }
  .tor-top {
    background: #170d26; border-bottom: 1px solid rgba(192, 132, 252, 0.22);
    display: flex; flex-direction: column;
  }
  .tor-tabs-row {
    display: flex; align-items: center; gap: 6px; padding: 6px 8px 3px; overflow-x: auto;
  }
  .tor-tabs {
    display: flex; align-items: center; gap: 4px; overflow-x: auto; flex: 1;
  }
  .tor-tab {
    display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px;
    border-radius: 6px 6px 0 0; background: rgba(255, 255, 255, 0.06);
    color: #d8b4fe; font-size: 12px; cursor: pointer; max-width: 185px; white-space: nowrap;
  }
  .tor-tab.active {
    background: #271342; color: #ffffff; border-top: 2px solid #c084fc;
  }
  .tor-tab-lbl { overflow: hidden; text-overflow: ellipsis; }
  .tor-tab-x {
    border: 0; background: transparent; color: #c084fc; cursor: pointer; padding: 0 2px; font-size: 13px;
  }
  .tor-tab-x:hover { color: #fda4af; }
  .tor-nav-row {
    display: flex; align-items: center; gap: 6px; padding: 6px 8px; flex-wrap: wrap;
  }
  .tor-url-input {
    flex: 1; min-width: 220px; padding: 6px 11px; border-radius: 7px;
    border: 1px solid rgba(192, 132, 252, 0.35); background: #0c0614;
    color: #f8fafc; font-size: 12.5px; outline: none;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  }
  .tor-url-input:focus { border-color: #c084fc; }
  .tor-btn {
    padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(192, 132, 252, 0.42);
    background: #7e22ce; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .tor-btn:hover { background: #9333ea; }
  .tor-btn.sec {
    background: rgba(255, 255, 255, 0.07); border-color: rgba(192, 132, 252, 0.25); color: #e9d5ff;
  }
  .tor-btn.sec:hover { background: rgba(192, 132, 252, 0.18); }
  .tor-bookmarks {
    display: flex; align-items: center; gap: 6px; padding: 4px 8px 6px;
    border-top: 1px solid rgba(192, 132, 252, 0.12); overflow-x: auto;
  }
  .tor-bm {
    padding: 3px 9px; border-radius: 5px; border: 1px solid rgba(192, 132, 252, 0.24);
    background: rgba(88, 28, 135, 0.25); color: #e9d5ff; font-size: 11px; cursor: pointer; white-space: nowrap;
  }
  .tor-bm:hover { background: rgba(147, 51, 234, 0.38); color: #fff; }
  .tor-circuit-drawer {
    background: #12091f; border-bottom: 1px solid rgba(192, 132, 252, 0.24);
    padding: 10px 14px; font-size: 12px; display: none;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    white-space: pre-wrap; color: #e9d5ff; max-height: 170px; overflow-y: auto;
  }
  .tor-stage {
    flex: 1; position: relative; background: #07030c; overflow: hidden;
    display: flex; align-items: center; justify-content: center;
  }
  #tor-canvas {
    max-width: 100%; max-height: 100%; background: #07030c; outline: none; cursor: default;
  }
  .tor-overlay {
    position: absolute; top: 0; right: 0; bottom: 0; left: 0;
    background: rgba(9, 4, 16, 0.9); display: flex; align-items: center; justify-content: center;
    padding: 20px; z-index: 12;
  }
  .tor-card {
    max-width: 480px; width: 100%; background: #1a0e2c;
    border: 1px solid rgba(192, 132, 252, 0.38); border-radius: 12px; padding: 22px;
    text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.7);
  }
  .tor-progress-bar {
    width: 100%; height: 8px; border-radius: 99px; background: #0c0614;
    overflow: hidden; margin: 12px 0 8px; border: 1px solid rgba(192, 132, 252, 0.25);
  }
  .tor-progress-fill {
    height: 100%; width: 10%; background: linear-gradient(90deg, #9333ea, #c084fc);
    transition: width 0.25s ease;
  }
</style>`;

const TOR_WINDOW_HTML = `
<!-- TOR BROWSER (REAL TOR NETWORK + PLAYWRIGHT SOCKS5 STREAM) -->
<div class="win-window" id="win-tor" data-title="Tor Browser" data-icon="torBrowser" style="display:none">
  <div class="win-titlebar">
    <div class="win-title-left">
      <span class="win-ticon" data-svg="torBrowser"></span>
      <span>Tor Browser (Real Onion Network)</span>
      <span class="tor-pill booting" id="tor-status-pill">TOR IDLE</span>
    </div>
    <div class="win-controls">
      <button class="win-btn min" onclick="WinOS.minimize('tor')" title="Minimize">&#8211;</button>
      <button class="win-btn max" onclick="WinOS.toggleMax('tor')" title="Restore/Maximize">&#9633;</button>
      <button class="win-btn close" onclick="WinOS.close('tor')" title="Close">&#215;</button>
    </div>
  </div>
  <div class="cc-shell" style="background:#0e0816">
    <div class="tor-top">
      <div class="tor-tabs-row">
        <div class="tor-tabs" id="tor-tabs"></div>
        <button class="tor-btn sec" onclick="TorBrowserUI.newTab()">+ Tab</button>
        <button class="tor-btn" onclick="TorBrowserUI.newIdentity()" title="Request fresh 3-hop Tor exit circuit & clear cookies">New Identity</button>
        <button class="tor-btn sec" onclick="TorBrowserUI.toggleCircuit()">Circuit Info</button>
        <button class="tor-btn sec" id="tor-fs-btn" onclick="TorBrowserUI.toggleFullscreen()" title="Toggle Fullscreen">Fullscreen</button>
        <select id="tor-quality" class="w-input-xs" onchange="TorBrowserUI.setQuality(this.value)">
          <option value="45">Fast FPS</option>
          <option value="68" selected>Balanced</option>
          <option value="86">HD Crisp</option>
        </select>
      </div>
      <div class="tor-nav-row">
        <button class="tor-btn sec" onclick="TorBrowserUI.send({type:'back'})">&#9664;</button>
        <button class="tor-btn sec" onclick="TorBrowserUI.send({type:'forward'})">&#9654;</button>
        <button class="tor-btn sec" onclick="TorBrowserUI.send({type:'reload'})">&#8635;</button>
        <input id="tor-url" class="tor-url-input" type="text" placeholder="Enter .onion link, https:// URL, or search privately on DuckDuckGo..."
          onkeydown="if(event.key==='Enter')TorBrowserUI.navigate(this.value)" />
        <button class="tor-btn" onclick="TorBrowserUI.navigate(document.getElementById('tor-url').value)">Go</button>
        <input id="tor-type-text" class="tor-url-input" style="flex:0 0 155px;min-width:130px" type="text" placeholder="Type text..."
          onkeydown="if(event.key==='Enter'){TorBrowserUI.typeText(this.value);this.value='';}" />
        <button class="tor-btn sec" onclick="var el=document.getElementById('tor-type-text');TorBrowserUI.typeText(el.value);el.value='';">Type</button>
      </div>
      <div class="tor-bookmarks">
        <span style="font-size:11px;color:#c084fc;margin-right:4px">Tor Quick Links:</span>
        <button class="tor-bm" onclick="TorBrowserUI.navigate('https://check.torproject.org/')">Tor Check (Verify IP)</button>
        <button class="tor-bm" onclick="TorBrowserUI.navigate('https://html.duckduckgo.com/html/')">DuckDuckGo Search</button>
        <button class="tor-bm" onclick="TorBrowserUI.navigate('https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/')">DuckDuckGo (.onion)</button>
        <button class="tor-bm" onclick="TorBrowserUI.navigate('https://www.wikipedia.org/')">Wikipedia</button>
        <button class="tor-bm" onclick="TorBrowserUI.navigate('https://httpbin.org/ip')">Verify Exit IP JSON</button>
      </div>
    </div>
    <div id="tor-circuit-drawer" class="tor-circuit-drawer">Checking Tor relay circuit...</div>
    <div class="tor-stage">
      <canvas id="tor-canvas" tabindex="0"></canvas>
      <div id="tor-loading-overlay" class="tor-overlay" style="display:flex">
        <div class="tor-card">
          <h3 style="margin:0 0 6px;color:#f3e8ff">Connecting to Real Tor Network...</h3>
          <div id="tor-boot-msg" style="font-size:12.5px;color:#d8b4fe">Bootstrapping 3-hop encrypted onion circuit (Guard -> Middle -> Exit)...</div>
          <div class="tor-progress-bar"><div id="tor-boot-fill" class="tor-progress-fill"></div></div>
          <div id="tor-boot-pct" style="font-size:11.5px;color:#c084fc;font-family:monospace">5%</div>
        </div>
      </div>
    </div>
  </div>
</div>`;

const TOR_SCRIPT = `<script id="tor-browser-script">
(function () {
  var torWs = null;
  var torFirstFrame = false;
  var torBusyDraw = false;
  var torTabs = [];
  var torLastMove = 0;
  var torCircuitVisible = false;

  function renderTorTabs() {
    var box = document.getElementById('tor-tabs');
    if (!box) return;
    box.textContent = '';
    torTabs.forEach(function (t) {
      var tabDiv = document.createElement('div');
      tabDiv.className = 'tor-tab' + (t.active ? ' active' : '');
      tabDiv.onclick = function () { TorBrowserUI.send({ type: 'switchTab', id: t.id }); };

      var lbl = document.createElement('span');
      lbl.className = 'tor-tab-lbl';
      lbl.textContent = t.title || 'Tor Tab';
      tabDiv.appendChild(lbl);

      var closeBtn = document.createElement('button');
      closeBtn.className = 'tor-tab-x';
      closeBtn.textContent = '×';
      closeBtn.onclick = function (ev) {
        ev.stopPropagation();
        TorBrowserUI.send({ type: 'closeTab', id: t.id });
      };
      tabDiv.appendChild(closeBtn);
      box.appendChild(tabDiv);
    });
  }

  function updateTorTelemetry(msg) {
    var pill = document.getElementById('tor-status-pill');
    var bootMsg = document.getElementById('tor-boot-msg');
    var bootFill = document.getElementById('tor-boot-fill');
    var bootPct = document.getElementById('tor-boot-pct');
    var drawer = document.getElementById('tor-circuit-drawer');

    if (bootMsg && msg.torStatusMsg) bootMsg.textContent = msg.torStatusMsg;
    if (bootFill && typeof msg.bootstrapPct === 'number') {
      bootFill.style.width = Math.max(5, Math.min(100, msg.bootstrapPct)) + '%';
    }
    if (bootPct && typeof msg.bootstrapPct === 'number') {
      bootPct.textContent = msg.bootstrapPct + '%';
    }
    if (pill) {
      if (msg.torState === 'connected') {
        pill.className = 'tor-pill connected';
        pill.textContent = msg.exitIp ? ('TOR ON · EXIT: ' + msg.exitIp) : 'TOR CONNECTED';
      } else if (msg.torState === 'error') {
        pill.className = 'tor-pill booting';
        pill.textContent = 'TOR ERROR';
      } else {
        pill.className = 'tor-pill booting';
        pill.textContent = 'TOR BOOT ' + (msg.bootstrapPct || 0) + '%';
      }
    }
    if (drawer) {
      var lines = [];
      lines.push('Tor State    : ' + (msg.torState || 'unknown') + ' (' + (msg.bootstrapPct || 0) + '%)');
      lines.push('Exit IP      : ' + (msg.exitIp || 'Resolving via check.torproject.org...'));
      lines.push('Tor Verified : ' + (msg.isTorVerified ? 'YES (Traffic routed over Tor)' : 'Pending'));
      if (Array.isArray(msg.circuits) && msg.circuits.length) {
        lines.push('Active 3-Hop Circuits:');
        msg.circuits.forEach(function (c) {
          lines.push('  Circuit #' + c.id + ': This Browser -> ' + (c.hops || []).join(' -> ') + ' -> Internet');
        });
      }
      if (Array.isArray(msg.logs) && msg.logs.length) {
        lines.push('Recent Tor Daemon Logs:');
        msg.logs.slice(-5).forEach(function (l) { lines.push('  ' + l); });
      }
      drawer.textContent = lines.join('\\n');
    }
  }

  function wireCanvas() {
    var canvas = document.getElementById('tor-canvas');
    if (!canvas || canvas.dataset.wired) return;
    canvas.dataset.wired = '1';

    function coords(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: Math.round(((e.clientX - r.left) / (r.width || 1)) * (canvas.width || 1280)),
        y: Math.round(((e.clientY - r.top) / (r.height || 1)) * (canvas.height || 720))
      };
    }

    canvas.addEventListener('mousemove', function (e) {
      var now = Date.now();
      if (now - torLastMove < 35) return;
      torLastMove = now;
      var c = coords(e);
      TorBrowserUI.send({ type: 'mousemove', x: c.x, y: c.y });
    });
    canvas.addEventListener('mousedown', function (e) {
      canvas.focus();
      var c = coords(e);
      TorBrowserUI.send({ type: 'mousedown', x: c.x, y: c.y, button: e.button });
    });
    canvas.addEventListener('mouseup', function (e) {
      var c = coords(e);
      TorBrowserUI.send({ type: 'mouseup', x: c.x, y: c.y, button: e.button });
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      TorBrowserUI.send({ type: 'wheel', dx: e.deltaX, dy: e.deltaY });
    });
    canvas.addEventListener('keydown', function (e) {
      e.preventDefault();
      if (e.repeat) return;
      TorBrowserUI.send({ type: 'keydown', key: e.key });
    });
  }

  window.TorBrowserUI = {
    onOpen: function () {
      wireCanvas();
      if (!torFirstFrame) {
        var ld = document.getElementById('tor-loading-overlay');
        if (ld) ld.style.display = 'flex';
      }
      if (!torWs || torWs.readyState > 1) TorBrowserUI.connect();
    },
    connect: function () {
      var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
      var host = location.host;
      if (typeof IS_STANDALONE !== 'undefined' && IS_STANDALONE && typeof LIVE_SERVER_ORIGIN !== 'undefined' && LIVE_SERVER_ORIGIN) {
        var u = new URL(LIVE_SERVER_ORIGIN);
        proto = u.protocol === 'https:' ? 'wss://' : 'ws://';
        host = u.host;
      }
      torWs = new WebSocket(proto + host + '/ws/tor');
      torWs.binaryType = 'arraybuffer';
      var canvas = document.getElementById('tor-canvas');
      var ctx = canvas ? canvas.getContext('2d') : null;

      torWs.onmessage = function (ev) {
        if (typeof ev.data === 'string') {
          try {
            var msg = JSON.parse(ev.data);
            if (msg.type === 'state') {
              torTabs = msg.tabs || [];
              var urlInp = document.getElementById('tor-url');
              if (urlInp && document.activeElement !== urlInp && msg.url) {
                urlInp.value = msg.url;
              }
              renderTorTabs();
              updateTorTelemetry(msg);
            } else if (msg.type === 'error') {
              var bootMsg = document.getElementById('tor-boot-msg');
              if (bootMsg) bootMsg.textContent = msg.message || 'Tor connection error';
            }
          } catch (e) {}
          return;
        }
        if (!canvas || !ctx || torBusyDraw) return;
        torBusyDraw = true;
        var blob = new Blob([ev.data], { type: 'image/jpeg' });
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          if (canvas.width !== img.width || canvas.height !== img.height) {
            canvas.width = img.width;
            canvas.height = img.height;
          }
          ctx.drawImage(img, 0, 0);
          torFirstFrame = true;
          var ld = document.getElementById('tor-loading-overlay');
          if (ld) ld.style.display = 'none';
          URL.revokeObjectURL(url);
          torBusyDraw = false;
        };
        img.onerror = function () { URL.revokeObjectURL(url); torBusyDraw = false; };
        img.src = url;
      };
      torWs.onclose = function () { torWs = null; torFirstFrame = false; };
    },
    send: function (obj) {
      if (torWs && torWs.readyState === 1) torWs.send(JSON.stringify(obj));
    },
    navigate: function (url) {
      TorBrowserUI.send({ type: 'navigate', url: url });
    },
    newTab: function () {
      TorBrowserUI.send({ type: 'newTab', url: 'https://html.duckduckgo.com/html/' });
    },
    typeText: function (txt) {
      TorBrowserUI.send({ type: 'typeText', text: txt });
    },
    setQuality: function (q) {
      TorBrowserUI.send({ type: 'quality', quality: Number(q) });
    },
    toggleFullscreen: function () {
      var win = document.getElementById('win-tor');
      var btn = document.getElementById('tor-fs-btn');
      if (!win) return;
      var isCssFs = win.classList.contains('tor-fs-expanded');
      if (document.fullscreenElement || isCssFs) {
        win.classList.remove('tor-fs-expanded');
        if (btn) btn.textContent = 'Fullscreen';
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        }
      } else {
        win.classList.remove('restored');
        win.classList.add('tor-fs-expanded');
        if (btn) btn.textContent = 'Exit Fullscreen';
        if (win.requestFullscreen) {
          win.requestFullscreen().catch(function () {});
        }
      }
    },
    newIdentity: function () {
      var pill = document.getElementById('tor-status-pill');
      if (pill) {
        pill.className = 'tor-pill booting';
        pill.textContent = 'ROTATING CIRCUIT...';
      }
      TorBrowserUI.send({ type: 'newIdentity' });
    },
    toggleCircuit: function () {
      torCircuitVisible = !torCircuitVisible;
      var drawer = document.getElementById('tor-circuit-drawer');
      if (drawer) drawer.style.display = torCircuitVisible ? 'block' : 'none';
      if (torCircuitVisible) TorBrowserUI.send({ type: 'checkExitIp' });
    }
  };

  if (window.WinOS && typeof window.WinOS.open === 'function') {
    var prevOpen = window.WinOS.open;
    window.WinOS.open = function (id) {
      prevOpen(id);
      if (id === 'tor' && window.TorBrowserUI) {
        window.TorBrowserUI.onOpen();
      }
    };
    var prevFocus = window.WinOS.focusOrToggle;
    if (typeof prevFocus === 'function') {
      window.WinOS.focusOrToggle = function (id) {
        prevFocus(id);
        if (id === 'tor' && window.TorBrowserUI) {
          var el = document.getElementById('win-tor');
          if (el && el.style.display !== 'none') window.TorBrowserUI.onOpen();
        }
      };
    }
  }
  if (window.WIN11_ICONS) {
    var nodes = document.querySelectorAll('#win-tor [data-svg="torBrowser"]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].innerHTML = window.WIN11_ICONS.torBrowser || '';
    }
  }
})();
</script>`;

export function injectTorBrowserIntoWin11Html(html: string): string {
  let out = html;

  // 1. Register Tor Browser icon SVG in WIN11_ICONS
  out = out.replace(
    'window.WIN11_ICONS = {',
    `window.WIN11_ICONS = { "torBrowser": ${JSON.stringify(TOR_ICON_SVG)},`
  );

  // 2. Register Tor Browser desktop + taskbar + Start Menu item in DEFAULT_DESKTOP_ITEMS
  out = out.replace(
    "{ id: 'kali', name: 'Kali Linux', kind: 'app', appId: 'kali', icon: 'kaliLinux', pinned: true },",
    "{ id: 'kali', name: 'Kali Linux', kind: 'app', appId: 'kali', icon: 'kaliLinux', pinned: true },\n    { id: 'tor', name: 'Tor Browser', kind: 'app', appId: 'tor', icon: 'torBrowser', pinned: true },"
  );

  // 3. Add Launch Tor Browser shortcut button inside Kali sidebar for instant access
  out = out.replace(
    '<div class="kali-sys-box" id="kali-sys-box">Loading Kali node...</div>',
    '<button class="kali-nav-btn" style="border-color:rgba(192,132,252,0.4);color:#e9d5ff;background:rgba(107,33,168,0.22)" onclick="WinOS.open(\'tor\')"><span>Launch Tor Browser</span><span>ONION</span></button>\n      <div class="kali-sys-box" id="kali-sys-box">Loading Kali node...</div>'
  );

  // 4. Inject Tor styles before </head>
  const headIdx = out.indexOf('</head>');
  if (headIdx >= 0) {
    out = out.slice(0, headIdx) + `${TOR_STYLE}\n` + out.slice(headIdx);
  }

  // 5. Inject Tor Browser window before <!-- Start Menu -->
  const smIdx = out.indexOf('<!-- Start Menu -->');
  if (smIdx >= 0) {
    out = out.slice(0, smIdx) + `${TOR_WINDOW_HTML}\n\n` + out.slice(smIdx);
  }

  // 6. Inject Tor Browser controller before </body>
  const bodyIdx = out.lastIndexOf('</body>');
  if (bodyIdx >= 0) {
    out = out.slice(0, bodyIdx) + `${TOR_SCRIPT}\n` + out.slice(bodyIdx);
  }

  return out;
}
