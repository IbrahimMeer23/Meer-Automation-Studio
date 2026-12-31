const KALI_ICON_SVG =
  `<svg viewBox="0 0 48 48" fill="none"><defs><linearGradient id="klBg" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0B1220"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient><linearGradient id="klAcc" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#2563EB"/></linearGradient></defs><rect x="4" y="4" width="40" height="40" rx="10" fill="url(#klBg)" stroke="#38BDF8" stroke-width="1.6"/><path d="M12 31c5-2 8-6 9-11 1-4 4-8 10-10-2 3-1 6 1 8 3 3 5 1 6 0-1 4-4 7-9 7 3 2 5 4 7 7-5-2-9-3-13-1 2 2 4 4 6 6-5-1-9-3-12-6-2 1-4 1-5 0z" fill="url(#klAcc)"/><path d="M10 14l6 4-6 4" stroke="#22C55E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const KALI_STYLE = `<style id="kali-op-styles">
  #win-kali {
    background: #080c12;
    color: #e2e8f0;
  }
  #win-kali .win-titlebar {
    background: linear-gradient(90deg, #09101b 0%, #0f1c30 100%);
    border-bottom: 1px solid rgba(56, 189, 248, 0.25);
  }
  .kali-badge {
    font-size: 10px; font-weight: 700; letter-spacing: 0.06em;
    padding: 2px 7px; border-radius: 4px;
    background: rgba(38, 139, 238, 0.2); color: #38bdf8;
    border: 1px solid rgba(56, 189, 248, 0.35);
    text-transform: uppercase;
  }
  .kali-shell {
    flex: 1; min-height: 0; display: flex; overflow: hidden;
    background: #080c12;
  }
  .kali-sidebar {
    width: 224px; min-width: 224px;
    background: #0c121b;
    border-right: 1px solid rgba(148, 163, 184, 0.14);
    display: flex; flex-direction: column; padding: 12px 10px; gap: 6px;
    overflow-y: auto;
  }
  .kali-side-hdr {
    padding: 8px 10px 10px; margin-bottom: 4px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.12);
  }
  .kali-side-title {
    font-size: 13px; font-weight: 700; color: #f8fafc;
    display: flex; align-items: center; gap: 7px;
  }
  .kali-side-sub {
    font-size: 11px; color: #64748b; margin-top: 3px;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  }
  .kali-nav-btn {
    width: 100%; text-align: left; padding: 9px 11px; border-radius: 7px;
    border: 1px solid transparent; background: transparent;
    color: #cbd5e1; font-size: 12.5px; font-weight: 500;
    cursor: pointer; display: flex; align-items: center; justify-content: space-between;
    transition: background 0.14s, border-color 0.14s, color 0.14s;
  }
  .kali-nav-btn:hover {
    background: rgba(56, 189, 248, 0.1); color: #f8fafc;
  }
  .kali-nav-btn.active {
    background: rgba(38, 139, 238, 0.2);
    border-color: rgba(56, 189, 248, 0.45);
    color: #7dd3fc; font-weight: 600;
  }
  .kali-sys-box {
    margin-top: auto; padding: 10px; border-radius: 8px;
    background: rgba(15, 23, 42, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.14);
    font-size: 11px; line-height: 1.5; color: #94a3b8;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    white-space: pre-wrap;
  }
  .kali-main {
    flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column;
    overflow: hidden; background: #080c12;
  }
  .kali-panel {
    display: none; flex: 1; min-height: 0; flex-direction: column; overflow: hidden;
  }
  .kali-panel.active {
    display: flex;
  }
  .kali-chips-bar {
    display: flex; align-items: center; gap: 6px; padding: 8px 12px;
    background: #0b111a; border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    overflow-x: auto; flex-shrink: 0;
  }
  .kali-chip {
    padding: 4px 9px; border-radius: 5px;
    border: 1px solid rgba(56, 189, 248, 0.28);
    background: rgba(15, 23, 42, 0.85); color: #bae6fd;
    font-size: 11.5px; cursor: pointer; white-space: nowrap;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  }
  .kali-chip:hover {
    background: rgba(38, 139, 238, 0.24); border-color: #38bdf8; color: #fff;
  }
  .kali-term-log {
    flex: 1; min-height: 0; overflow-y: auto; padding: 12px 14px;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    font-size: 12.5px; line-height: 1.55;
    background: radial-gradient(circle at top right, rgba(38, 139, 238, 0.06), transparent 45%), #070a0f;
    user-select: text;
  }
  .kali-line { white-space: pre-wrap; word-break: break-word; user-select: text; }
  .kali-line.prompt { color: #38bdf8; font-weight: 600; margin-top: 6px; }
  .kali-line.stdout { color: #e2e8f0; }
  .kali-line.stderr { color: #fda4af; }
  .kali-line.meta { color: #4ade80; }
  .kali-input-bar {
    display: flex; align-items: center; gap: 8px; padding: 9px 14px;
    background: #0b111a; border-top: 1px solid rgba(56, 189, 248, 0.22);
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    font-size: 13px; flex-shrink: 0;
  }
  .kali-prompt-lbl {
    color: #22c55e; font-weight: 700; white-space: nowrap;
  }
  .kali-cmd-input {
    flex: 1; min-width: 0; background: transparent; border: 0; outline: none;
    color: #f8fafc; font-size: 13px;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
  }
  .kali-tool-scroll {
    flex: 1; min-height: 0; overflow-y: auto; padding: 16px;
    display: flex; flex-direction: column; gap: 14px;
  }
  .kali-card {
    background: #0d141f; border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 9px; padding: 14px;
  }
  .kali-card h4 {
    margin: 0 0 8px; font-size: 14px; color: #f8fafc;
    display: flex; align-items: center; justify-content: space-between;
  }
  .kali-form-row {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
  }
  .kali-input, .kali-textarea, .kali-select {
    background: #070b11; border: 1px solid rgba(148, 163, 184, 0.28);
    border-radius: 6px; color: #f8fafc; padding: 8px 10px; font-size: 12.5px;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    outline: none;
  }
  .kali-input:focus, .kali-textarea:focus {
    border-color: #38bdf8;
  }
  .kali-btn {
    padding: 8px 13px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.45);
    background: #1d4ed8; color: #fff; font-size: 12.5px; font-weight: 600;
    cursor: pointer; white-space: nowrap;
  }
  .kali-btn:hover { background: #2563eb; }
  .kali-btn.sec {
    background: rgba(15, 23, 42, 0.9); border-color: rgba(148, 163, 184, 0.3);
    color: #e2e8f0;
  }
  .kali-btn.sec:hover { background: rgba(30, 41, 59, 0.95); }
  .kali-btn.danger {
    background: rgba(185, 28, 28, 0.85); border-color: rgba(248, 113, 113, 0.45);
  }
  .kali-output-pre {
    margin: 0; padding: 12px; border-radius: 7px;
    background: #05080c; border: 1px solid rgba(148, 163, 184, 0.16);
    color: #e2e8f0; font-size: 12px; line-height: 1.5;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    white-space: pre-wrap; word-break: break-word;
    min-height: 180px; max-height: 420px; overflow-y: auto;
    user-select: text;
  }
  .kali-ide-grid {
    display: grid; grid-template-columns: 240px 1fr; gap: 12px; flex: 1; min-height: 0;
  }
  .kali-file-list {
    background: #070b11; border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 7px; padding: 8px; overflow-y: auto; max-height: 460px;
  }
  .kali-file-row {
    width: 100%; text-align: left; padding: 6px 8px; border-radius: 5px;
    border: 0; background: transparent; color: #cbd5e1; font-size: 12px;
    font-family: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
    cursor: pointer; display: flex; justify-content: space-between; gap: 6px;
  }
  .kali-file-row:hover { background: rgba(56, 189, 248, 0.14); color: #fff; }
  .kali-file-row.active { background: rgba(38, 139, 238, 0.24); color: #7dd3fc; }
  @media (max-width: 780px) {
    .kali-shell { flex-direction: column; }
    .kali-sidebar { width: 100%; min-width: 0; flex-direction: row; flex-wrap: wrap; border-right: 0; border-bottom: 1px solid rgba(148, 163, 184, 0.14); }
    .kali-sys-box, .kali-side-hdr { display: none; }
    .kali-nav-btn { width: auto; flex: 1 1 auto; }
    .kali-ide-grid { grid-template-columns: 1fr; }
  }
</style>`;

const KALI_WINDOW_HTML = `
<!-- KALI LINUX OPERATOR -->
<div class="win-window" id="win-kali" data-title="Kali Linux" data-icon="kaliLinux" style="display:none">
  <div class="win-titlebar">
    <div class="win-title-left">
      <span class="win-ticon" data-svg="kaliLinux"></span>
      <span>Kali Linux Operator (Real Shell &amp; Security Lab)</span>
      <span class="kali-badge">kali@mr-meerz</span>
    </div>
    <div class="win-controls">
      <button class="win-btn min" onclick="WinOS.minimize('kali')" title="Minimize">&#8211;</button>
      <button class="win-btn max" onclick="WinOS.toggleMax('kali')" title="Restore/Maximize">&#9633;</button>
      <button class="win-btn close" onclick="WinOS.close('kali')" title="Close">&#215;</button>
    </div>
  </div>
  <div class="kali-shell">
    <aside class="kali-sidebar">
      <div class="kali-side-hdr">
        <div class="kali-side-title">KALI OPERATOR</div>
        <div class="kali-side-sub">kali@mr-meerz-kali:~</div>
      </div>
      <button class="kali-nav-btn active" onclick="KaliOperatorUI.switchTab('shell', this)">
        <span>&gt;_ Kali Terminal</span><span>ZSH</span>
      </button>
      <button class="kali-nav-btn" onclick="KaliOperatorUI.switchTab('recon', this)">
        <span>Network Recon</span><span>NMAP</span>
      </button>
      <button class="kali-nav-btn" onclick="KaliOperatorUI.switchTab('audit', this)">
        <span>Web &amp; SSL Audit</span><span>TLS</span>
      </button>
      <button class="kali-nav-btn" onclick="KaliOperatorUI.switchTab('crypto', this)">
        <span>Crypto &amp; JWT Lab</span><span>HASH</span>
      </button>
      <button class="kali-nav-btn" onclick="KaliOperatorUI.switchTab('files', this)">
        <span>Workspace &amp; Scripts</span><span>PY/JS</span>
      </button>
      <div class="kali-sys-box" id="kali-sys-box">Loading Kali node...</div>
    </aside>

    <main class="kali-main">
      <!-- PANEL 1: REAL KALI TERMINAL -->
      <section class="kali-panel active" id="kali-tab-shell">
        <div class="kali-chips-bar">
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('neofetch')">neofetch</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('ls -la')">ls -la</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('nmap -F example.com')">nmap -F example.com</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('dig example.com MX')">dig MX</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('whois github.com')">whois github.com</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('sslscan google.com')">sslscan google.com</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('whatweb https://example.com')">whatweb</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('python3 scripts/port_check.py example.com')">python3 script</button>
          <button class="kali-chip" onclick="KaliOperatorUI.runQuickCmd('help')">help</button>
          <button class="kali-chip" onclick="KaliOperatorUI.clearTerminal()">clear</button>
        </div>
        <div class="kali-term-log" id="kali-term-log" onclick="document.getElementById('kali-cmd-input').focus()"></div>
        <div class="kali-input-bar">
          <span class="kali-prompt-lbl" id="kali-prompt-lbl">kali@mr-meerz:~$</span>
          <input id="kali-cmd-input" class="kali-cmd-input" type="text" autocomplete="off" spellcheck="false"
            placeholder="Type Kali command (help, neofetch, nmap -F example.com, python3 scripts/port_check.py)..."
            onkeydown="KaliOperatorUI.onKeyDown(event)" />
          <button class="kali-btn" onclick="KaliOperatorUI.submitCurrentCmd()">Run</button>
        </div>
      </section>

      <!-- PANEL 2: NETWORK RECON (NMAP / DNS / WHOIS) -->
      <section class="kali-panel" id="kali-tab-recon">
        <div class="kali-tool-scroll">
          <div class="kali-card">
            <h4>Real Network Recon &amp; Port Scanner (Public Targets Only)</h4>
            <div class="kali-form-row">
              <input id="kali-recon-host" class="kali-input" style="flex:2;min-width:190px" type="text" value="example.com" placeholder="Domain or Public IP (e.g. github.com)" />
              <input id="kali-recon-ports" class="kali-input" style="flex:1;min-width:140px" type="text" placeholder="Ports (blank=Top 20, or 22,80,443)" />
              <button class="kali-btn" onclick="KaliOperatorUI.runTool('nmap')">Nmap TCP Scan</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('dns')">DNS (dig)</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('whois')">WHOIS / RDAP</button>
            </div>
          </div>
          <pre class="kali-output-pre" id="kali-recon-out">Enter a public domain/IP and click Nmap TCP Scan, DNS, or WHOIS.</pre>
        </div>
      </section>

      <!-- PANEL 3: WEB & SSL AUDITOR -->
      <section class="kali-panel" id="kali-tab-audit">
        <div class="kali-tool-scroll">
          <div class="kali-card">
            <h4>Web Security Headers, TLS Certificate &amp; Path Auditor</h4>
            <div class="kali-form-row">
              <input id="kali-audit-url" class="kali-input" style="flex:1;min-width:240px" type="text" value="https://example.com" placeholder="https://target-domain.com" />
              <button class="kali-btn" onclick="KaliOperatorUI.runTool('headers')">HTTP Security Headers</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('sslscan')">SSL/TLS Inspector</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('dirprobe')">Common Path Probe</button>
            </div>
          </div>
          <pre class="kali-output-pre" id="kali-audit-out">Enter an https:// URL and run HTTP Security Headers, SSL/TLS Inspector, or Common Path Probe.</pre>
        </div>
      </section>

      <!-- PANEL 4: CRYPTO & JWT LAB -->
      <section class="kali-panel" id="kali-tab-crypto">
        <div class="kali-tool-scroll">
          <div class="kali-card">
            <h4>Cryptography, Hash Identifier &amp; JWT Decoder</h4>
            <textarea id="kali-crypto-in" class="kali-textarea" style="width:100%;min-height:86px;margin-bottom:10px" placeholder="Paste text, hash, or JWT token (eyJ...) here..."></textarea>
            <div class="kali-form-row">
              <button class="kali-btn" onclick="KaliOperatorUI.runTool('hash')">Compute Hashes + Base64</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('hashid')">Identify Hash</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('jwt')">Decode JWT</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.runTool('pwgen')">Generate 256-bit Keys</button>
              <button class="kali-btn sec" onclick="KaliOperatorUI.loadSampleJwt()">Sample JWT</button>
            </div>
          </div>
          <pre class="kali-output-pre" id="kali-crypto-out">Ready. Compute hashes, decode JWT claims, or generate strong cryptographic keys.</pre>
        </div>
      </section>

      <!-- PANEL 5: WORKSPACE FILES & SCRIPT IDE -->
      <section class="kali-panel" id="kali-tab-files">
        <div class="kali-tool-scroll" style="height:100%">
          <div class="kali-card">
            <div class="kali-form-row" style="justify-content:space-between">
              <div style="font-size:13px;font-weight:700;color:#f8fafc">Kali Workspace (/home/kali)</div>
              <div class="kali-form-row">
                <input id="kali-file-path" class="kali-input" style="min-width:210px" type="text" value="scripts/port_check.py" placeholder="scripts/test.py" />
                <button class="kali-btn sec" onclick="KaliOperatorUI.refreshFiles()">Refresh</button>
                <button class="kali-btn" onclick="KaliOperatorUI.saveEditorFile()">Save File</button>
                <button class="kali-btn" style="background:#15803d;border-color:#22c55e" onclick="KaliOperatorUI.runEditorFile()">Run Script</button>
                <button class="kali-btn danger" onclick="KaliOperatorUI.deleteEditorFile()">Delete</button>
              </div>
            </div>
          </div>
          <div class="kali-ide-grid">
            <div class="kali-file-list" id="kali-file-list">Loading files...</div>
            <div style="display:flex;flex-direction:column;gap:10px;min-height:0">
              <textarea id="kali-file-editor" class="kali-textarea" style="flex:1;min-height:200px;resize:vertical" spellcheck="false" placeholder="Select or type a file path (e.g. scripts/my_tool.py) and Save/Run..."></textarea>
              <pre class="kali-output-pre" id="kali-ide-out" style="min-height:130px;max-height:200px">Select a file on the left or click Run Script to execute Python 3 / Node.js in /home/kali.</pre>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</div>`;

const KALI_SCRIPT = `<script id="kali-op-script">
(function () {
  var apiBase = function () {
    if (typeof IS_STANDALONE !== 'undefined' && IS_STANDALONE && typeof LIVE_SERVER_ORIGIN !== 'undefined' && LIVE_SERVER_ORIGIN) {
      return LIVE_SERVER_ORIGIN.replace(/\\/$/, '');
    }
    return '';
  };

  var cwd = '~';
  var displayCwd = '~';
  var cmdHistory = [];
  var historyIdx = -1;
  var currentFileDir = '~';
  var initialized = false;

  var KNOWN_CMDS = [
    'neofetch', 'help', 'clear', 'ls', 'll', 'pwd', 'cd', 'cat', 'head', 'tail', 'wc',
    'tree', 'find', 'grep', 'strings', 'mkdir', 'touch', 'rm', 'cp', 'mv', 'echo',
    'python3', 'node', 'openssl', 'nmap', 'dig', 'nslookup', 'whois', 'sslscan',
    'whatweb', 'nikto', 'gobuster', 'curl', 'ping', 'ip', 'ss', 'ps', 'df', 'free',
    'md5sum', 'sha1sum', 'sha256sum', 'sha512sum', 'hashid', 'base64', 'xxd', 'jwt',
    'whoami', 'id', 'uname', 'hostname', 'date', 'uptime', 'env'
  ];

  function appendLine(cls, text) {
    var log = document.getElementById('kali-term-log');
    if (!log || !text) return;
    var row = document.createElement('div');
    row.className = 'kali-line ' + cls;
    row.textContent = text;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function updatePrompt() {
    var lbl = document.getElementById('kali-prompt-lbl');
    if (lbl) lbl.textContent = 'kali@mr-meerz:' + displayCwd + '$';
  }

  async function apiJson(path, opts) {
    var resp = await fetch(apiBase() + path, opts || {});
    return await resp.json();
  }

  window.KaliOperatorUI = {
    onOpen: function () {
      if (!initialized) {
        initialized = true;
        appendLine('meta', 'Kali GNU/Linux Rolling Operator initialized (sandbox: /home/kali)');
        appendLine('stdout', 'Type "help" or click quick commands above. Real Python3, Node, OpenSSL, Nmap TCP, DNS, RDAP WHOIS, TLS & HTTP tools active.');
        KaliOperatorUI.loadSysinfo();
        KaliOperatorUI.refreshFiles('~');
      }
      setTimeout(function () {
        var inp = document.getElementById('kali-cmd-input');
        if (inp) inp.focus();
      }, 60);
    },
    switchTab: function (tabId, btn) {
      var panels = document.querySelectorAll('#win-kali .kali-panel');
      for (var i = 0; i < panels.length; i++) panels[i].classList.remove('active');
      var navs = document.querySelectorAll('#win-kali .kali-nav-btn');
      for (var j = 0; j < navs.length; j++) navs[j].classList.remove('active');
      var target = document.getElementById('kali-tab-' + tabId);
      if (target) target.classList.add('active');
      if (btn) btn.classList.add('active');
      if (tabId === 'shell') {
        var inp = document.getElementById('kali-cmd-input');
        if (inp) inp.focus();
      } else if (tabId === 'files') {
        KaliOperatorUI.refreshFiles(currentFileDir);
      }
    },
    loadSysinfo: async function () {
      var box = document.getElementById('kali-sys-box');
      if (!box) return;
      try {
        var data = await apiJson('/api/kali/sysinfo');
        box.textContent = [
          'HOST : ' + (data.host || 'mr-meerz-kali'),
          'KERN : ' + (data.kernel || 'Linux'),
          'PY   : ' + (data.pythonVersion || 'Python 3'),
          'NODE : ' + (data.nodeVersion || ''),
          'MEM  : ' + (data.freeMemMB || 0) + '/' + (data.totalMemMB || 0) + ' MB'
        ].join('\\n');
      } catch (e) {
        box.textContent = 'Kali backend offline';
      }
    },
    clearTerminal: function () {
      var log = document.getElementById('kali-term-log');
      if (log) log.textContent = '';
    },
    runQuickCmd: function (cmd) {
      var inp = document.getElementById('kali-cmd-input');
      if (inp) inp.value = cmd;
      KaliOperatorUI.execCommand(cmd);
    },
    submitCurrentCmd: function () {
      var inp = document.getElementById('kali-cmd-input');
      if (!inp) return;
      var cmd = inp.value;
      inp.value = '';
      KaliOperatorUI.execCommand(cmd);
    },
    onKeyDown: function (e) {
      var inp = e.target;
      if (e.key === 'Enter') {
        e.preventDefault();
        var cmd = inp.value;
        inp.value = '';
        KaliOperatorUI.execCommand(cmd);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (cmdHistory.length > 0) {
          historyIdx = historyIdx < 0 ? cmdHistory.length - 1 : Math.max(0, historyIdx - 1);
          inp.value = cmdHistory[historyIdx] || '';
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (historyIdx >= 0) {
          historyIdx++;
          if (historyIdx >= cmdHistory.length) {
            historyIdx = -1;
            inp.value = '';
          } else {
            inp.value = cmdHistory[historyIdx] || '';
          }
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        var cur = (inp.value || '').trim();
        if (cur && cur.indexOf(' ') < 0) {
          var match = KNOWN_CMDS.find(function (c) { return c.indexOf(cur) === 0; });
          if (match) inp.value = match + ' ';
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        KaliOperatorUI.clearTerminal();
      }
    },
    execCommand: async function (rawCmd) {
      var cmd = String(rawCmd || '').trim();
      if (!cmd) return;
      if (cmd === 'll') cmd = 'ls -la';
      cmdHistory.push(cmd);
      if (cmdHistory.length > 80) cmdHistory.shift();
      historyIdx = -1;

      appendLine('prompt', 'kali@mr-meerz:' + displayCwd + '$ ' + cmd);
      try {
        var res = await apiJson('/api/kali/exec', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: cmd, cwd: cwd })
        });
        if (res.clear) KaliOperatorUI.clearTerminal();
        if (res.cwd) cwd = res.cwd;
        if (res.displayCwd) displayCwd = res.displayCwd;
        updatePrompt();
        if (res.stdout) appendLine('stdout', res.stdout.replace(/\\n$/, ''));
        if (res.stderr) appendLine('stderr', res.stderr.replace(/\\n$/, ''));
      } catch (err) {
        appendLine('stderr', 'Error contacting Kali backend: ' + (err && err.message ? err.message : 'network error'));
      }
    },
    runTool: async function (tool) {
      var target = '';
      var extra = '';
      var outEl = null;
      if (tool === 'nmap' || tool === 'dns' || tool === 'whois') {
        target = document.getElementById('kali-recon-host').value.trim();
        extra = tool === 'nmap' ? document.getElementById('kali-recon-ports').value.trim() : 'ALL';
        outEl = document.getElementById('kali-recon-out');
      } else if (tool === 'headers' || tool === 'sslscan' || tool === 'dirprobe') {
        target = document.getElementById('kali-audit-url').value.trim();
        outEl = document.getElementById('kali-audit-out');
      } else {
        target = document.getElementById('kali-crypto-in').value;
        extra = tool === 'pwgen' ? '24' : '';
        outEl = document.getElementById('kali-crypto-out');
      }
      if (!outEl) return;
      outEl.textContent = 'Running ' + tool + ' against target...';
      try {
        var res = await apiJson('/api/kali/tool', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: tool, target: target, extra: extra })
        });
        outEl.textContent = res.ok ? (res.report || JSON.stringify(res, null, 2)) : ('Error: ' + (res.error || 'Failed'));
      } catch (err) {
        outEl.textContent = 'Error: ' + (err && err.message ? err.message : 'Request failed');
      }
    },
    loadSampleJwt: function () {
      var box = document.getElementById('kali-crypto-in');
      if (box) {
        box.value = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJrYWxpLW9wZXJhdG9yIiwibmFtZSI6Ik1yIE1lZXJ6Iiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzAwMDAwMDAwfQ.demo_sig';
      }
    },
    refreshFiles: async function (dirOverride) {
      var listEl = document.getElementById('kali-file-list');
      if (!listEl) return;
      var targetDir = dirOverride || currentFileDir || '~';
      try {
        var res = await apiJson('/api/kali/files?dir=' + encodeURIComponent(targetDir));
        if (!res.ok) {
          listEl.textContent = res.error || 'Unable to list files';
          return;
        }
        currentFileDir = res.cwd || '~';
        listEl.textContent = '';

        if (currentFileDir !== '~') {
          var upBtn = document.createElement('button');
          upBtn.className = 'kali-file-row';
          upBtn.textContent = '.. (Up)';
          upBtn.onclick = function () { KaliOperatorUI.refreshFiles(res.parent || '~'); };
          listEl.appendChild(upBtn);
        }

        (res.items || []).forEach(function (item) {
          var btn = document.createElement('button');
          btn.className = 'kali-file-row';
          var nameSpan = document.createElement('span');
          nameSpan.textContent = (item.isDir ? '[DIR] ' : '      ') + item.name;
          var sizeSpan = document.createElement('span');
          sizeSpan.textContent = item.isDir ? '' : (item.size + 'B');
          btn.appendChild(nameSpan);
          btn.appendChild(sizeSpan);
          btn.onclick = function () {
            if (item.isDir) {
              KaliOperatorUI.refreshFiles(item.displayPath);
            } else {
              KaliOperatorUI.openEditorFile(item.displayPath);
            }
          };
          listEl.appendChild(btn);
        });
      } catch (err) {
        listEl.textContent = 'Error loading /home/kali files.';
      }
    },
    openEditorFile: async function (filePath) {
      var pathInp = document.getElementById('kali-file-path');
      var ed = document.getElementById('kali-file-editor');
      var out = document.getElementById('kali-ide-out');
      try {
        var res = await apiJson('/api/kali/file?path=' + encodeURIComponent(filePath));
        if (!res.ok) {
          if (out) out.textContent = 'Error: ' + (res.error || 'Could not open file');
          return;
        }
        if (pathInp) pathInp.value = String(res.path || filePath).replace(/^~\\//, '');
        if (ed) ed.value = res.content || '';
        if (out) out.textContent = 'Opened ' + res.path + ' (' + (res.content || '').length + ' chars)';
      } catch (err) {
        if (out) out.textContent = 'Error reading file.';
      }
    },
    saveEditorFile: async function () {
      var pathInp = document.getElementById('kali-file-path');
      var ed = document.getElementById('kali-file-editor');
      var out = document.getElementById('kali-ide-out');
      var filePath = pathInp ? pathInp.value.trim() : '';
      if (!filePath) return;
      try {
        var res = await apiJson('/api/kali/file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: filePath, content: ed ? ed.value : '' })
        });
        if (out) out.textContent = res.ok ? ('Saved ' + res.path + ' (' + res.bytes + ' bytes)') : ('Error: ' + res.error);
        KaliOperatorUI.refreshFiles(currentFileDir);
      } catch (err) {
        if (out) out.textContent = 'Save failed.';
      }
    },
    runEditorFile: async function () {
      var pathInp = document.getElementById('kali-file-path');
      var out = document.getElementById('kali-ide-out');
      var filePath = pathInp ? pathInp.value.trim() : '';
      if (!filePath) return;
      await KaliOperatorUI.saveEditorFile();
      var runner = filePath.endsWith('.py') ? 'python3' : filePath.endsWith('.js') ? 'node' : 'cat';
      if (out) out.textContent = '$ ' + runner + ' ' + filePath + '\\nRunning...';
      try {
        var res = await apiJson('/api/kali/exec', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: runner + ' "' + filePath.replace(/"/g, '') + '"', cwd: '~' })
        });
        if (out) {
          out.textContent = '$ ' + runner + ' ' + filePath + '\\n' + (res.stdout || '') + (res.stderr ? ('\\n[STDERR]\\n' + res.stderr) : '');
        }
      } catch (err) {
        if (out) out.textContent = 'Execution failed.';
      }
    },
    deleteEditorFile: async function () {
      var pathInp = document.getElementById('kali-file-path');
      var out = document.getElementById('kali-ide-out');
      var filePath = pathInp ? pathInp.value.trim() : '';
      if (!filePath) return;
      try {
        var res = await apiJson('/api/kali/file?path=' + encodeURIComponent(filePath), { method: 'DELETE' });
        if (out) out.textContent = res.ok ? ('Deleted ' + filePath) : ('Error: ' + res.error);
        KaliOperatorUI.refreshFiles(currentFileDir);
      } catch (err) {
        if (out) out.textContent = 'Delete failed.';
      }
    }
  };

  if (window.WinOS && typeof window.WinOS.open === 'function') {
    var origOpen = window.WinOS.open;
    window.WinOS.open = function (id) {
      origOpen(id);
      if (id === 'kali' && window.KaliOperatorUI) {
        window.KaliOperatorUI.onOpen();
      }
    };
    var origFocus = window.WinOS.focusOrToggle;
    if (typeof origFocus === 'function') {
      window.WinOS.focusOrToggle = function (id) {
        origFocus(id);
        if (id === 'kali' && window.KaliOperatorUI) {
          var el = document.getElementById('win-kali');
          if (el && el.style.display !== 'none') window.KaliOperatorUI.onOpen();
        }
      };
    }
  }
  if (window.WIN11_ICONS) {
    var kaliSvgNodes = document.querySelectorAll('#win-kali [data-svg="kaliLinux"]');
    for (var i = 0; i < kaliSvgNodes.length; i++) {
      kaliSvgNodes[i].innerHTML = window.WIN11_ICONS.kaliLinux || '';
    }
  }
})();
</script>`;

export function injectKaliOperatorIntoWin11Html(html: string): string {
  let out = html;

  // 1. Register Kali Linux icon SVG in WIN11_ICONS
  out = out.replace(
    'window.WIN11_ICONS = {',
    `window.WIN11_ICONS = { "kaliLinux": ${JSON.stringify(KALI_ICON_SVG)},`
  );

  // 2. Register Kali Linux desktop + pinned taskbar + Start Menu entry in DEFAULT_DESKTOP_ITEMS
  out = out.replace(
    "{ id: 'terminal', name: 'Terminal', kind: 'app', appId: 'terminal', icon: 'terminal', pinned: true },",
    "{ id: 'terminal', name: 'Terminal', kind: 'app', appId: 'terminal', icon: 'terminal', pinned: true },\n    { id: 'kali', name: 'Kali Linux', kind: 'app', appId: 'kali', icon: 'kaliLinux', pinned: true },"
  );

  // 3. Inject Kali styles before </head>
  const headIdx = out.indexOf('</head>');
  if (headIdx >= 0) {
    out = out.slice(0, headIdx) + `${KALI_STYLE}\n` + out.slice(headIdx);
  }

  // 4. Inject Kali window DOM before <!-- Start Menu -->
  const smIdx = out.indexOf('<!-- Start Menu -->');
  if (smIdx >= 0) {
    out = out.slice(0, smIdx) + `${KALI_WINDOW_HTML}\n\n` + out.slice(smIdx);
  }

  // 5. Inject Kali UI controller before </body>
  const bodyIdx = out.lastIndexOf('</body>');
  if (bodyIdx >= 0) {
    out = out.slice(0, bodyIdx) + `${KALI_SCRIPT}\n` + out.slice(bodyIdx);
  }

  return out;
}
