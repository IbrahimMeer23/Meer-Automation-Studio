// Modular HTML & Chrome-75-safe Client JS for Classic Borland Turbo C++ DOS IDE,
// Sticky Notes, Clock & Timer, Task Manager, Live Anime Red Eye Video & Canvas Loop Wallpapers,
// Auto-Logo Fetch, Normal vs Cloud App Mode, and Cloud Chrome Extension Sync.

export function renderExtraAppsWindowsHtml(sizedIconFn: (key: string, px?: number) => string): string {
  return `
        <!-- WINDOW 10: CLASSIC TURBO C++ IDE (EXACT DOS UI/UX, 100% OFFLINE + ONLINE GCC) -->
        <div class="pc-win" id="win-c-ide" data-title="Turbo C++ IDE" style="top:16px;left:110px;width:850px;max-width:97vw;height:560px;max-height:89vh;z-index:24;">
          <div class="win-titlebar" style="background:#0f172a;border-bottom:1px solid #334155;">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIconFn('turboC', 16)}</span>
              <span class="win-title">Turbo C++ IDE (Full Offline + Online C / C++ Compiler)</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>

          <div class="win-content" id="tcIdeRoot" style="position:relative;background:#0000aa;font-family:Consolas,'Lucida Console','Courier New',monospace;user-select:none;">
            <!-- CLASSIC BORLAND TOP MENU BAR (#c0c0c0) -->
            <div id="tcMenuBar" style="height:26px;background:#c0c0c0;color:#000000;display:flex;align-items:center;justify-content:space-between;padding:0 6px;border-bottom:1px solid #000000;font-size:13px;font-weight:700;position:relative;z-index:15;">
              <div style="display:flex;align-items:center;">
                <button class="tc-top-menu" data-tc-menu="file" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">F</span>ile</button>
                <button class="tc-top-menu" data-tc-menu="edit" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">E</span>dit</button>
                <button class="tc-top-menu" data-tc-menu="search" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">S</span>earch</button>
                <button class="tc-top-menu" data-tc-menu="run" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">R</span>un</button>
                <button class="tc-top-menu" data-tc-menu="compile" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">C</span>ompile</button>
                <button class="tc-top-menu" data-tc-menu="templates" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">P</span>rograms</button>
                <button class="tc-top-menu" data-tc-menu="options" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">O</span>ptions</button>
                <button class="tc-top-menu" data-tc-menu="help" type="button" style="background:transparent;border:none;color:#000;padding:2px 8px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;"><span style="color:#aa0000;">H</span>elp</button>
              </div>
              <div style="display:flex;align-items:center;">
                <select id="cTemplateSel" title="Classroom C & Turbo C Programs" style="height:20px;background:#ffffff;color:#000000;border:1px solid #000000;font-family:inherit;font-size:11px;font-weight:700;margin-right:6px;">
                  <option value="">Load Program...</option>
                  <option value="hello">1. Hello World (stdio.h)</option>
                  <option value="conio">2. Turbo C Colors &amp; gotoxy</option>
                  <option value="calc">3. Switch Calculator (scanf)</option>
                  <option value="loop">4. Star Pyramid Pattern</option>
                  <option value="prime">5. Prime Number Check</option>
                  <option value="fact">6. Recursion Factorial</option>
                  <option value="arr">7. Array Sum, Max &amp; Sort</option>
                  <option value="matrix">8. 2D Matrix Addition</option>
                  <option value="ptr">9. Pointers Swap &amp; malloc</option>
                  <option value="strpal">10. String Palindrome (strrev)</option>
                  <option value="struct">11. Struct Student Records</option>
                  <option value="fileio">12. File Handling (fopen)</option>
                  <option value="enumstatic">13. Enum, Typedef &amp; Static</option>
                  <option value="cppio">14. C++ cout &amp; cin</option>
                </select>
                <button id="btnTCRunNow" type="button" style="height:20px;padding:0 10px;background:#008000;color:#ffffff;border:1px solid #000000;font-family:inherit;font-size:11px;font-weight:700;cursor:pointer;">Run (Ctrl+F9)</button>
              </div>
            </div>

            <!-- DROPDOWN DOS MENU POPUP -->
            <div id="tcDropdownMenu" style="display:none;position:absolute;top:26px;left:6px;min-width:230px;background:#c0c0c0;color:#000000;border:2px solid #000000;box-shadow:6px 6px 0 rgba(0,0,0,0.85);padding:4px 0;z-index:30;font-size:12px;font-weight:700;"></div>

            <!-- ROYAL BLUE CLASSIC TURBO C EDITOR BODY -->
            <div style="flex:1;min-height:0;display:flex;flex-direction:column;background:#0000aa;padding:6px 8px 4px 8px;position:relative;">
              <!-- DOUBLE WHITE/CYAN CLASSIC EDITOR FRAME -->
              <div style="flex:1;min-height:0;display:flex;flex-direction:column;border:2px solid #ffffff;box-shadow:inset 0 0 0 1px #55ffff;background:#0000aa;position:relative;">
                <!-- TOP DOUBLE LINE FRAME TITLE -->
                <div style="height:20px;background:#0000aa;color:#ffffff;display:flex;align-items:center;justify-content:space-between;padding:0 8px;border-bottom:1px solid #55ffff;font-size:12px;font-weight:700;">
                  <span style="color:#55ff55;">[<span id="tcCloseMsgDummy" style="color:#55ff55;">■</span>]</span>
                  <div style="display:flex;align-items:center;">
                    <span style="color:#ffffff;">════ </span>
                    <input id="cFileNameInp" value="MAIN.C" style="width:96px;background:#000080;color:#ffff55;border:1px solid #55ffff;text-align:center;font-family:inherit;font-size:12px;font-weight:700;padding:0 4px;outline:none;" />
                    <span style="color:#ffffff;"> ════</span>
                  </div>
                  <span id="tcEngineBadge" style="color:#55ffff;font-size:11px;">1 [ALL LIBS]</span>
                </div>

                <!-- CODE TEXTAREA + OPTIONAL SAVED FILES SIDEBAR -->
                <div style="flex:1;min-height:0;display:flex;position:relative;">
                  <div id="tcOpenDrawer" style="display:none;width:190px;background:#008080;border-right:2px solid #ffffff;padding:6px;flex-direction:column;overflow-y:auto;color:#ffffff;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;border-bottom:1px solid #ffffff;padding-bottom:4px;">
                      <span style="font-size:12px;font-weight:700;">Saved Files (F3)</span>
                      <button id="btnTcCloseDrawer" type="button" style="background:#000;color:#fff;border:1px solid #fff;font-size:11px;cursor:pointer;padding:0 5px;">X</button>
                    </div>
                    <div id="cSavedFilesList"></div>
                  </div>
                  <textarea id="cCodeEditor" spellcheck="false" style="flex:1;width:100%;height:100%;background:#0000aa;color:#ffff55;caret-color:#ffffff;border:none;padding:10px 14px;font-family:Consolas,'Lucida Console','Courier New',monospace;font-size:14px;font-weight:600;line-height:1.45;resize:none;outline:none;user-select:text;">#include &lt;stdio.h&gt;
#include &lt;conio.h&gt;

void main() {
    int i;
    clrscr();
    textcolor(YELLOW);
    cprintf("=== TURBO C++ IDE (OFFLINE + ONLINE READY) ===\\n\\n");
    textcolor(LIGHTCYAN);
    for (i = 1; i &lt;= 5; i++) {
        printf("Square of %d = %d\\n", i, i * i);
    }
    getch();
}</textarea>
                </div>

                <!-- BOTTOM FRAME CURSOR ROW:COL + STDIN INPUT STRIP -->
                <div style="height:24px;background:#0000aa;border-top:1px solid #55ffff;display:flex;align-items:center;justify-content:space-between;padding:0 8px;font-size:11px;color:#ffffff;">
                  <span id="tcCursorPos" style="color:#55ffff;font-weight:700;">1:1</span>
                  <div style="display:flex;align-items:center;flex:1;margin:0 10px;">
                    <span style="color:#c0c0c0;margin-right:6px;white-space:nowrap;">Input (scanf/cin):</span>
                    <input id="cStdinInp" placeholder="e.g. 10 20 hello" style="flex:1;height:18px;background:#000000;color:#55ff55;border:1px solid #55ffff;padding:0 6px;font-family:inherit;font-size:11px;outline:none;" />
                  </div>
                  <span id="tcRunModeLbl" style="color:#ffff55;font-weight:700;">Auto (Offline+GCC)</span>
                </div>
              </div>

              <!-- BOTTOM TURBO C MESSAGE WINDOW (#000080 / #008080) -->
              <div style="height:92px;margin-top:5px;border:2px solid #c0c0c0;background:#000080;display:flex;flex-direction:column;">
                <div style="height:18px;background:#008080;color:#ffffff;display:flex;align-items:center;justify-content:space-between;padding:0 8px;font-size:11px;font-weight:700;">
                  <span>Message</span>
                  <div style="display:flex;align-items:center;">
                    <button id="btnTcViewOutput" type="button" style="background:#000000;color:#55ff55;border:1px solid #ffffff;font-family:inherit;font-size:10px;font-weight:700;cursor:pointer;padding:0 7px;margin-right:5px;">User Screen (Alt+F5)</button>
                    <button id="btnCClearOut" type="button" style="background:#000000;color:#c0c0c0;border:1px solid #c0c0c0;font-family:inherit;font-size:10px;cursor:pointer;padding:0 6px;">Clear</button>
                  </div>
                </div>
                <pre id="cConsoleOut" style="flex:1;margin:0;padding:5px 8px;background:#000080;color:#ffffff;font-family:inherit;font-size:12px;overflow-y:auto;white-space:pre-wrap;user-select:text;">Ready. Press Ctrl+F9 (or click Run) — works 100% Offline &amp; Online.</pre>
              </div>
            </div>

            <!-- AUTHENTIC BLACK DOS USER SCREEN OVERLAY (Alt+F5 / Ctrl+F9 OUTPUT) -->
            <div id="tcUserScreen" style="display:none;position:absolute;top:26px;right:0;bottom:26px;left:0;background:#000000;z-index:25;flex-direction:column;border-top:2px solid #55ffff;">
              <div style="height:24px;background:#008080;color:#ffffff;display:flex;align-items:center;justify-content:space-between;padding:0 10px;font-size:12px;font-weight:700;">
                <span>TC++ DOS Output — User Screen</span>
                <div>
                  <button id="btnTcRerunInScreen" type="button" style="background:#008000;color:#ffffff;border:1px solid #ffffff;font-family:inherit;font-size:11px;font-weight:700;padding:1px 8px;cursor:pointer;margin-right:6px;">Re-Run</button>
                  <button id="btnTcBackEditor" type="button" style="background:#aa0000;color:#ffffff;border:1px solid #ffffff;font-family:inherit;font-size:11px;font-weight:700;padding:1px 9px;cursor:pointer;">Back to Editor (Alt+F5)</button>
                </div>
              </div>
              <div id="tcDosScreenBody" style="flex:1;padding:12px 14px;background:#000000;color:#c0c0c0;font-family:Consolas,'Lucida Console','Courier New',monospace;font-size:14px;line-height:1.35;overflow:auto;white-space:pre;user-select:text;"></div>
              <div style="height:26px;background:#111111;border-top:1px solid #333333;padding:0 12px;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#55ff55;">
                <span id="tcDosFooterStatus">Program terminated normally (Exit 0).</span>
                <span style="color:#ffff55;">Click "Back to Editor" or press Alt+F5 / Esc to continue editing...</span>
              </div>
            </div>

            <!-- TURBO C HELP MODAL -->
            <div id="tcHelpBox" style="display:none;position:absolute;top:46px;left:50%;transform:translateX(-50%);width:540px;max-width:92%;background:#008080;color:#ffffff;border:2px solid #ffffff;box-shadow:8px 8px 0 rgba(0,0,0,0.85);z-index:35;padding:12px;font-size:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ffffff;padding-bottom:6px;margin-bottom:8px;">
                <strong style="color:#ffff55;">Turbo C++ Offline &amp; Online Library Support</strong>
                <button id="btnTcCloseHelp" type="button" style="background:#aa0000;color:#fff;border:1px solid #fff;cursor:pointer;padding:1px 7px;">Close</button>
              </div>
              <div style="line-height:1.5;">
                <div><strong>Headers Supported 100% Offline &amp; Online:</strong></div>
                <div>• &lt;stdio.h&gt;: printf, scanf, sprintf, puts, gets, fgets, fopen, fclose, fprintf, fscanf</div>
                <div>• &lt;conio.h&gt;: clrscr(), gotoxy(x,y), textcolor(), textbackground(), cprintf(), getch(), getche(), kbhit()</div>
                <div>• &lt;stdlib.h&gt;: malloc, calloc, realloc, free, atoi, atof, rand, srand, exit, system("cls")</div>
                <div>• &lt;string.h&gt;: strlen, strcpy, strncpy, strcat, strcmp, strrev, strupr, strlwr, strchr, strstr</div>
                <div>• &lt;math.h&gt; &amp; &lt;ctype.h&gt;: sqrt, pow, abs, sin, cos, log, isalpha, isdigit, toupper, tolower</div>
                <div>• C Features: void/int main, pointers &amp; arithmetic, 2D arrays, struct/union, typedef, enum, static, goto, cout/cin</div>
              </div>
            </div>

            <!-- BOTTOM CLASSIC DOS FUNCTION-KEY BAR (#c0c0c0) -->
            <div style="height:26px;background:#c0c0c0;color:#000000;border-top:1px solid #000000;display:flex;align-items:center;justify-content:space-between;padding:0 6px;font-size:12px;font-weight:700;overflow-x:auto;">
              <div style="display:flex;align-items:center;white-space:nowrap;">
                <button id="tcKeyF1" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">F1</span> Help</button>
                <button id="btnCSaveLocal" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">F2</span> Save</button>
                <button id="tcKeyF3" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">F3</span> Open</button>
                <button id="tcKeyAltF9" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">Alt+F9</span> Compile</button>
                <button id="tcKeyCtrlF9" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">Ctrl+F9</span> Run</button>
                <button id="tcKeyAltF5" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">Alt+F5</span> Output</button>
                <button id="btnCDownload" type="button" style="background:transparent;border:none;color:#000;padding:2px 6px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;"><span style="color:#aa0000;">DL</span> .C File</button>
              </div>
              <span style="color:#000080;font-size:11px;white-space:nowrap;">Turbo C++ 3.0</span>
            </div>
          </div>
        </div>

        <!-- WINDOW 11: STICKY NOTES (OFFLINE + ONLINE) -->
        <div class="pc-win" id="win-notes" data-title="Sticky Notes" style="top:66px;left:240px;width:540px;max-width:92vw;height:430px;max-height:80vh;z-index:18;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIconFn('stickyNotes', 16)}</span>
              <span class="win-title">Sticky Notes (Offline Saved)</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-toolbar" style="justify-content:space-between;">
              <div style="display:flex;align-items:center;">
                <button class="bm-btn active" id="btnAddYellowNote" type="button">+ Yellow Note</button>
                <button class="bm-btn" id="btnAddBlueNote" type="button">+ Blue Note</button>
                <button class="bm-btn" id="btnAddGreenNote" type="button">+ Green Note</button>
              </div>
              <span style="font-size:11px;color:#94a3b8;">Auto-saved offline</span>
            </div>
            <div class="pc-scroll" id="stickyNotesGrid" style="display:grid;grid-template-columns:repeat(2,1fr);grid-gap:10px;align-content:start;"></div>
          </div>
        </div>

        <!-- WINDOW 12: CLOCK, STOPWATCH & STUDY TIMER (OFFLINE) -->
        <div class="pc-win" id="win-clock" data-title="Clock & Timer" style="top:78px;left:280px;width:460px;max-width:92vw;height:400px;max-height:80vh;z-index:18;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIconFn('winClockApp', 16)}</span>
              <span class="win-title">Clock, Stopwatch &amp; Study Timer</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-scroll" style="text-align:center;">
              <div class="hub-card">
                <div class="hub-sec-title">Stopwatch</div>
                <div id="swDisplay" style="font-size:36px;font-weight:700;font-variant-numeric:tabular-nums;margin:6px 0;">00:00.0</div>
                <div style="display:flex;justify-content:center;margin-top:8px;">
                  <button class="pill-btn win" id="swStartBtn" type="button" style="margin-left:0;margin-right:6px;">Start</button>
                  <button class="pill-btn" id="swLapBtn" type="button" style="margin-left:0;margin-right:6px;">Lap</button>
                  <button class="pill-btn" id="swResetBtn" type="button" style="margin-left:0;">Reset</button>
                </div>
                <div id="swLaps" style="font-size:11px;color:#94a3b8;margin-top:8px;max-height:70px;overflow-y:auto;"></div>
              </div>
              <div class="hub-card" style="margin-bottom:0;">
                <div class="hub-sec-title">Study Timer (Minutes)</div>
                <div style="display:flex;justify-content:center;align-items:center;margin-bottom:8px;">
                  <input class="url-inp" id="tmMinsInp" type="number" min="1" max="180" value="25" style="width:70px;border-radius:5px;text-align:center;margin-right:8px;" />
                  <button class="pill-btn win" id="tmStartBtn" type="button" style="margin-left:0;margin-right:6px;">Start Timer</button>
                  <button class="pill-btn" id="tmStopBtn" type="button" style="margin-left:0;">Stop</button>
                </div>
                <div id="tmDisplay" style="font-size:28px;font-weight:700;color:#60cdff;font-variant-numeric:tabular-nums;">25:00</div>
              </div>
            </div>
          </div>
        </div>

        <!-- WINDOW 13: TASK MANAGER -->
        <div class="pc-win" id="win-taskmgr" data-title="Task Manager" style="top:58px;left:210px;width:580px;max-width:94vw;height:450px;max-height:82vh;z-index:19;">
          <div class="win-titlebar">
            <div class="win-title-left">
              <span class="win-title-ico">${sizedIconFn('taskMgr', 16)}</span>
              <span class="win-title">Task Manager</span>
            </div>
            <div class="win-ctrls">
              <button class="win-btn win-min" type="button">─</button>
              <button class="win-btn win-max" type="button">▢</button>
              <button class="win-btn win-cls cls" type="button">×</button>
            </div>
          </div>
          <div class="win-content">
            <div class="pc-scroll">
              <div class="hub-card">
                <div class="hub-sec-title">Live Performance Monitor</div>
                <canvas id="tmPerfCanvas" width="520" height="90" style="width:100%;height:90px;background:#0b101b;border-radius:5px;border:1px solid rgba(255,255,255,0.08);"></canvas>
                <div id="tmHostSummary" style="font-size:11px;color:#94a3b8;margin-top:6px;">Active Local Runtime</div>
              </div>
              <div class="hub-card" style="margin-bottom:0;">
                <div class="hub-sec-title">Running Windows &amp; Apps</div>
                <div id="tmAppsList"></div>
              </div>
            </div>
          </div>
        </div>`;
}

export const WIN11_EXTRA_SCRIPT_JS = `
(function() {
  function qs(id) { return document.getElementById(id); }

  // =========================================================================
  // 1. LIVE LOOP VIDEO (ANIME RED EYE + CUSTOM MP4) & OFFLINE CANVAS WALLPAPERS
  // =========================================================================
  var wpVideo = qs('wpVideoLoop');
  var wpCanvas = qs('wpLiveCanvas');
  var wpCtx = wpCanvas ? wpCanvas.getContext('2d') : null;
  var activeLiveMode = '';
  var liveAnimId = null;
  var currentVideoObjUrl = null;

  function openMediaDb(cb) {
    if (!window.indexedDB) { cb(null); return; }
    var req = indexedDB.open('MeerzWin11Media', 1);
    req.onupgradeneeded = function(e) {
      var db = e.target.result;
      if (!db.objectStoreNames.contains('wallpapers')) db.createObjectStore('wallpapers');
    };
    req.onsuccess = function(e) { cb(e.target.result); };
    req.onerror = function() { cb(null); };
  }
  function saveVideoBlob(key, blob) {
    openMediaDb(function(db) {
      if (!db) return;
      var tx = db.transaction(['wallpapers'], 'readwrite');
      tx.objectStore('wallpapers').put(blob, key);
    });
  }
  function loadSavedVideoBlob(key, cb) {
    openMediaDb(function(db) {
      if (!db) { cb(null); return; }
      var tx = db.transaction(['wallpapers'], 'readonly');
      var req = tx.objectStore('wallpapers').get(key);
      req.onsuccess = function() { cb(req.result || null); };
      req.onerror = function() { cb(null); };
    });
  }

  function stopLiveWallpaper() {
    activeLiveMode = '';
    if (liveAnimId) { cancelAnimationFrame(liveAnimId); liveAnimId = null; }
    if (wpCanvas) wpCanvas.style.display = 'none';
    if (wpVideo) {
      wpVideo.style.display = 'none';
      try { wpVideo.pause(); } catch(e){}
    }
  }
  window.stopLiveWallpaper = stopLiveWallpaper;

  function resizeWpCanvas() {
    if (!wpCanvas) return;
    wpCanvas.width = window.innerWidth || 1280;
    wpCanvas.height = window.innerHeight || 720;
  }
  window.addEventListener('resize', resizeWpCanvas);

  var stars = [];
  for (var si = 0; si < 95; si++) {
    stars.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.1, vx: (Math.random() - 0.5) * 0.0007, vy: (Math.random() - 0.5) * 0.0007 });
  }
  var matrixDrops = [];
  for (var mi = 0; mi < 80; mi++) matrixDrops.push(Math.floor(Math.random() * 40));

  function startLiveCanvasWallpaper(mode) {
    stopLiveWallpaper();
    activeLiveMode = mode;
    try { localStorage.setItem('meerz_win11_livewp', mode); localStorage.removeItem('meerz_win11_custom_wp'); } catch(e){}
    if (!wpCanvas || !wpCtx) return;
    resizeWpCanvas();
    wpCanvas.style.display = 'block';
    var t = 0;
    function frame() {
      if (activeLiveMode !== mode) return;
      var w = wpCanvas.width, h = wpCanvas.height;
      t += 0.018;
      if (mode === 'live-aurora') {
        var g = wpCtx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#030816'); g.addColorStop(1, '#091a38');
        wpCtx.fillStyle = g; wpCtx.fillRect(0, 0, w, h);
        for (var b = 0; b < 3; b++) {
          wpCtx.beginPath(); wpCtx.moveTo(0, h);
          for (var x = 0; x <= w; x += 32) {
            var y = h * (0.42 + b * 0.12) + Math.sin(x * 0.004 + t + b * 1.7) * 75 + Math.cos(x * 0.009 - t * 0.8) * 35;
            wpCtx.lineTo(x, y);
          }
          wpCtx.lineTo(w, h); wpCtx.closePath();
          wpCtx.fillStyle = b === 0 ? 'rgba(56, 189, 248, 0.18)' : (b === 1 ? 'rgba(37, 99, 235, 0.2)' : 'rgba(16, 185, 129, 0.14)');
          wpCtx.fill();
        }
      } else if (mode === 'live-waves') {
        wpCtx.fillStyle = '#040b1a'; wpCtx.fillRect(0, 0, w, h);
        for (var line = 0; line < 14; line++) {
          wpCtx.beginPath();
          for (var wx = 0; wx <= w; wx += 24) {
            var wy = h * 0.2 + line * (h * 0.055) + Math.sin(wx * 0.005 + t + line * 0.35) * 42;
            if (wx === 0) wpCtx.moveTo(wx, wy); else wpCtx.lineTo(wx, wy);
          }
          wpCtx.strokeStyle = 'rgba(96, 205, 255, ' + (0.08 + (line % 4) * 0.05) + ')';
          wpCtx.lineWidth = 2; wpCtx.stroke();
        }
      } else if (mode === 'live-matrix') {
        wpCtx.fillStyle = 'rgba(4, 10, 18, 0.16)'; wpCtx.fillRect(0, 0, w, h);
        wpCtx.font = '14px monospace';
        var colW = Math.max(16, Math.floor(w / matrixDrops.length));
        for (var ci = 0; ci < matrixDrops.length; ci++) {
          var ch = (ci + matrixDrops[ci]) % 2 === 0 ? '1' : '0';
          wpCtx.fillStyle = matrixDrops[ci] % 5 === 0 ? '#4ade80' : '#0ea5e9';
          wpCtx.fillText(ch, ci * colW, matrixDrops[ci] * 18);
          if (matrixDrops[ci] * 18 > h && Math.random() > 0.96) matrixDrops[ci] = 0;
          matrixDrops[ci]++;
        }
      } else if (mode === 'live-particles') {
        wpCtx.fillStyle = '#050914'; wpCtx.fillRect(0, 0, w, h);
        for (var pi = 0; pi < stars.length; pi++) {
          var st = stars[pi];
          st.x += st.vx; st.y += st.vy;
          if (st.x < 0) st.x = 1; if (st.x > 1) st.x = 0;
          if (st.y < 0) st.y = 1; if (st.y > 1) st.y = 0;
          var sx = st.x * w, sy = st.y * h;
          wpCtx.beginPath(); wpCtx.arc(sx, sy, st.r, 0, Math.PI * 2);
          wpCtx.fillStyle = 'rgba(125, 211, 252, 0.85)'; wpCtx.fill();
          for (var pj = pi + 1; pj < stars.length; pj++) {
            var st2 = stars[pj];
            var dx = (st.x - st2.x) * w, dy = (st.y - st2.y) * h;
            var dist = dx * dx + dy * dy;
            if (dist < 13000) {
              wpCtx.beginPath(); wpCtx.moveTo(sx, sy); wpCtx.lineTo(st2.x * w, st2.y * h);
              wpCtx.strokeStyle = 'rgba(56, 189, 248, ' + (0.22 * (1 - dist / 13000)) + ')';
              wpCtx.lineWidth = 1; wpCtx.stroke();
            }
          }
        }
      }
      liveAnimId = requestAnimationFrame(frame);
    }
    liveAnimId = requestAnimationFrame(frame);
  }

  function applyVideoWallpaperBlob(blob, modeName) {
    if (!wpVideo || !blob) return;
    stopLiveWallpaper();
    if (currentVideoObjUrl) URL.revokeObjectURL(currentVideoObjUrl);
    currentVideoObjUrl = URL.createObjectURL(blob);
    wpVideo.src = currentVideoObjUrl;
    wpVideo.style.display = 'block';
    wpVideo.play().catch(function(){});
    try { localStorage.setItem('meerz_win11_livewp', modeName || 'custom-video'); } catch(e){}
  }

  function applyAnimeRedEyeWallpaper(silent) {
    loadSavedVideoBlob('animeRedEyeVideo', function(cachedBlob) {
      if (cachedBlob) {
        applyVideoWallpaperBlob(cachedBlob, 'anime-red-eye');
        if (!silent && window.showWinToast) window.showWinToast('Anime Red Eye Live Wallpaper active!');
        return;
      }
      if (!wpVideo) return;
      var originPrefix = (typeof window.SERVER_ORIGIN_URL === 'string' && window.SERVER_ORIGIN_URL) ? window.SERVER_ORIGIN_URL : '';
      var mp4Url = originPrefix + '/wallpapers/anime-red-eye.mp4';
      fetch(mp4Url).then(function(r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      }).then(function(blob) {
        saveVideoBlob('animeRedEyeVideo', blob);
        applyVideoWallpaperBlob(blob, 'anime-red-eye');
        if (!silent && window.showWinToast) window.showWinToast('Anime Red Eye Live Wallpaper saved offline!');
      }).catch(function() {
        stopLiveWallpaper();
        wpVideo.src = '/wallpapers/anime-red-eye.mp4';
        wpVideo.style.display = 'block';
        wpVideo.play().catch(function(){});
        try { localStorage.setItem('meerz_win11_livewp', 'anime-red-eye'); } catch(e){}
      });
    });
  }
  window.applyAnimeRedEyeWallpaper = applyAnimeRedEyeWallpaper;

  var liveWpBtns = document.querySelectorAll('.live-wp-pick');
  for (var lwi = 0; lwi < liveWpBtns.length; lwi++) {
    (function(btn) {
      btn.addEventListener('click', function() {
        var mode = btn.getAttribute('data-live-wp');
        if (mode === 'anime-red-eye') applyAnimeRedEyeWallpaper(false);
        else startLiveCanvasWallpaper(mode);
      });
    })(liveWpBtns[lwi]);
  }
  if (qs('customVideoWpFile')) {
    qs('customVideoWpFile').addEventListener('change', function(e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      saveVideoBlob('loopVideo', f);
      applyVideoWallpaperBlob(f, 'custom-video');
      if (window.showWinToast) window.showWinToast('Loop video wallpaper applied & saved!');
    });
  }
  try {
    var savedLive = localStorage.getItem('meerz_win11_livewp');
    if (savedLive === 'anime-red-eye') {
      applyAnimeRedEyeWallpaper(true);
    } else if (savedLive === 'custom-video') {
      loadSavedVideoBlob('loopVideo', function(blob) { if (blob) applyVideoWallpaperBlob(blob, 'custom-video'); });
    } else if (savedLive && savedLive.indexOf('live-') === 0) {
      startLiveCanvasWallpaper(savedLive);
    }
  } catch(e){}

  // Pre-cache anime red eye wallpaper in background when online so it works 100% offline later
  setTimeout(function() {
    if (!window.IS_LOCAL_FILE_MODE && navigator.onLine) {
      loadSavedVideoBlob('animeRedEyeVideo', function(existing) {
        if (!existing) {
          fetch('/wallpapers/anime-red-eye.mp4').then(function(r) { return r.ok ? r.blob() : null; }).then(function(b) {
            if (b) saveVideoBlob('animeRedEyeVideo', b);
          }).catch(function(){});
        }
      });
    }
  }, 2500);

  // =========================================================================
  // 2. AUTO-FETCH SITE LOGO, CLOUD CHROME EXTENSION/APP SYNC & NORMAL/CLOUD MODE
  // =========================================================================
  function getFaviconUrl(rawUrl) {
    try {
      var u = rawUrl.trim();
      if (u.indexOf('://') === -1) u = 'https://' + u;
      var a = document.createElement('a');
      a.href = u;
      if (!a.hostname) return '';
      return 'https://www.google.com/s2/favicons?sz=64&domain=' + encodeURIComponent(a.hostname);
    } catch(e) { return ''; }
  }
  window.getSiteFaviconUrl = getFaviconUrl;

  var urlField = qs('newIconUrl');
  var previewImg = qs('newIconLogoPreview');
  var useAutoLogoChk = qs('chkAutoLogo');
  function updateAutoLogoPreview() {
    if (!urlField || !previewImg) return;
    var fav = getFaviconUrl(urlField.value);
    if (fav && (!useAutoLogoChk || useAutoLogoChk.checked)) {
      previewImg.src = fav;
      previewImg.style.display = 'inline-block';
    } else {
      previewImg.style.display = 'none';
    }
  }
  if (urlField) urlField.addEventListener('input', updateAutoLogoPreview);
  if (useAutoLogoChk) useAutoLogoChk.addEventListener('change', updateAutoLogoPreview);

  if (qs('btnPinTabToDesktop')) {
    qs('btnPinTabToDesktop').addEventListener('click', function() {
      var u = qs('wUrlInput') ? qs('wUrlInput').value.trim() : '';
      var t = qs('winChromeTitle') ? qs('winChromeTitle').textContent.replace('Google Chrome — ', '') : '';
      if (!u || u === 'about:blank') return;
      var name = (t || u.replace(/^https?:\\/\\//i, '').split('/')[0]).slice(0, 18);
      if (window.addDesktopShortcutItem) {
        window.addDesktopShortcutItem({ name: name, url: u, iconKey: 'globe', logoUrl: getFaviconUrl(u), openMode: 'cloud' });
      }
    });
  }

  function syncCloudExtensionsToDesktop() {
    if (window.IS_LOCAL_FILE_MODE || !navigator.onLine) return;
    fetch('/api/browser/installed-items').then(function(r) { return r.json(); }).then(function(d) {
      if (!d || !Array.isArray(d.items) || d.items.length === 0) return;
      var existing = [];
      try { existing = JSON.parse(localStorage.getItem('meerz_win11_custom_icons') || '[]'); } catch(e){}
      var changed = false;
      for (var i = 0; i < d.items.length; i++) {
        var it = d.items[i];
        var found = false;
        for (var j = 0; j < existing.length; j++) {
          if (existing[j].extId === it.id || existing[j].url === it.url) { found = true; break; }
        }
        if (!found) {
          existing.push({ extId: it.id, name: it.name, url: it.url, iconKey: 'appsStore', logoUrl: getFaviconUrl(it.url), openMode: 'cloud' });
          changed = true;
        }
      }
      if (changed) {
        try { localStorage.setItem('meerz_win11_custom_icons', JSON.stringify(existing)); } catch(e){}
        if (window.renderDesktopCustomIconsGlobal) window.renderDesktopCustomIconsGlobal();
      }
    }).catch(function(){});
  }
  syncCloudExtensionsToDesktop();
  setInterval(syncCloudExtensionsToDesktop, 12000);

  // =========================================================================
  // 3. EXACT CLASSIC TURBO C++ DOS IDE (100% OFFLINE + ONLINE GCC/G++)
  // =========================================================================
  var TC_DOS_COLORS = [
    '#000000', '#0000aa', '#00aa00', '#00aaaa',
    '#aa0000', '#aa00aa', '#aa5500', '#c0c0c0',
    '#555555', '#5555ff', '#55ff55', '#55ffff',
    '#ff5555', '#ff55ff', '#ffff55', '#ffffff'
  ];

  var C_TEMPLATES = {
    hello: '#include <stdio.h>\\n#include <conio.h>\\n\\nvoid main() {\\n    int i;\\n    clrscr();\\n    textcolor(YELLOW);\\n    cprintf("=== TURBO C++ IDE (OFFLINE + ONLINE READY) ===\\\\n\\\\n");\\n    textcolor(LIGHTCYAN);\\n    for (i = 1; i <= 5; i++) {\\n        printf("Square of %d = %d\\\\n", i, i * i);\\n    }\\n    getch();\\n}',
    conio: '#include <stdio.h>\\n#include <conio.h>\\n\\nvoid main() {\\n    clrscr();\\n    textcolor(LIGHTGREEN);\\n    gotoxy(22, 4);\\n    cprintf("*** WELCOME TO TURBO C++ IDE ***");\\n    textcolor(YELLOW);\\n    gotoxy(20, 7);\\n    cprintf("Runs 100%% Offline on Chromebook!");\\n    textcolor(LIGHTCYAN);\\n    gotoxy(24, 10);\\n    cprintf("Institute AI & C Programming Lab");\\n    gotoxy(1, 14);\\n    textcolor(WHITE);\\n    printf("Back to normal line printing.\\n");\\n    getch();\\n}',
    calc: '#include <stdio.h>\\n#include <conio.h>\\n\\nint main() {\\n    int a, b;\\n    clrscr();\\n    printf("Enter two numbers (type in Input box if needed):\\\\n");\\n    scanf("%d %d", &a, &b);\\n    printf("%d + %d = %d\\\\n", a, b, a + b);\\n    printf("%d - %d = %d\\\\n", a, b, a - b);\\n    printf("%d * %d = %d\\\\n", a, b, a * b);\\n    if (b != 0) printf("%d / %d = %.2f\\\\n", a, b, (float)a / b);\\n    getch();\\n    return 0;\\n}',
    loop: '#include <stdio.h>\\n#include <conio.h>\\n\\nvoid main() {\\n    int rows = 6, i, j;\\n    clrscr();\\n    textcolor(LIGHTCYAN);\\n    for (i = 1; i <= rows; i++) {\\n        for (j = 1; j <= rows - i; j++) printf(" ");\\n        for (j = 1; j <= 2 * i - 1; j++) printf("*");\\n        printf("\\\\n");\\n    }\\n    getch();\\n}',
    prime: '#include <stdio.h>\\n#include <conio.h>\\n\\nint main() {\\n    int n = 29, i, isPrime = 1;\\n    clrscr();\\n    for (i = 2; i * i <= n; i++) {\\n        if (n % i == 0) { isPrime = 0; break; }\\n    }\\n    if (isPrime && n > 1) printf("%d is a PRIME number.\\\\n", n);\\n    else printf("%d is NOT prime.\\\\n", n);\\n    getch();\\n    return 0;\\n}',
    fact: '#include <stdio.h>\\n#include <conio.h>\\n\\nint factorial(int n) {\\n    if (n <= 1) return 1;\\n    return n * factorial(n - 1);\\n}\\n\\nint main() {\\n    int n = 6;\\n    clrscr();\\n    printf("Factorial of %d = %d\\\\n", n, factorial(n));\\n    getch();\\n    return 0;\\n}',
    arr: '#include <stdio.h>\\n\\nint main() {\\n    int a[6] = {45, 12, 89, 7, 23, 56};\\n    int i, j, tmp, sum = 0;\\n    for (i = 0; i < 6; i++) sum += a[i];\\n    for (i = 0; i < 5; i++) {\\n        for (j = 0; j < 5 - i; j++) {\\n            if (a[j] > a[j + 1]) { tmp = a[j]; a[j] = a[j + 1]; a[j + 1] = tmp; }\\n        }\\n    }\\n    printf("Sum = %d | Avg = %.2f\\\\nSorted: ", sum, sum / 6.0);\\n    for (i = 0; i < 6; i++) printf("%d ", a[i]);\\n    printf("\\\\n");\\n    return 0;\\n}',
    matrix: '#include <stdio.h>\\n\\nint main() {\\n    int a[2][2] = {{1, 2}, {3, 4}};\\n    int b[2][2] = {{5, 6}, {7, 8}};\\n    int c[2][2], i, j;\\n    printf("2x2 Matrix Addition:\\\\n");\\n    for (i = 0; i < 2; i++) {\\n        for (j = 0; j < 2; j++) {\\n            c[i][j] = a[i][j] + b[i][j];\\n            printf("%4d", c[i][j]);\\n        }\\n        printf("\\\\n");\\n    }\\n    return 0;\\n}',
    ptr: '#include <stdio.h>\\n#include <stdlib.h>\\n\\nvoid swap(int *a, int *b) {\\n    int temp = *a;\\n    *a = *b;\\n    *b = temp;\\n}\\n\\nint main() {\\n    int x = 10, y = 99, i;\\n    int *dyn = (int *)malloc(4 * sizeof(int));\\n    printf("Before Swap: x=%d, y=%d\\\\n", x, y);\\n    swap(&x, &y);\\n    printf("After  Swap: x=%d, y=%d\\\\n", x, y);\\n    for (i = 0; i < 4; i++) *(dyn + i) = (i + 1) * 100;\\n    printf("malloc array: ");\\n    for (i = 0; i < 4; i++) printf("%d ", dyn[i]);\\n    free(dyn);\\n    return 0;\\n}',
    strpal: '#include <stdio.h>\\n#include <string.h>\\n#include <ctype.h>\\n\\nint main() {\\n    char s[40] = "MADAM", rev[40];\\n    strcpy(rev, s);\\n    strrev(rev);\\n    printf("Original: %s (len=%d)\\\\nReversed: %s\\\\n", s, (int)strlen(s), rev);\\n    if (strcmp(s, rev) == 0) printf("Result: PALINDROME!\\\\n");\\n    else printf("Result: NOT Palindrome\\\\n");\\n    return 0;\\n}',
    struct: '#include <stdio.h>\\n#include <string.h>\\n\\nstruct Student {\\n    int roll;\\n    char name[30];\\n    float marks;\\n};\\n\\nint main() {\\n    struct Student s[2];\\n    int i;\\n    s[0].roll = 101; strcpy(s[0].name, "Ibrahim"); s[0].marks = 96.5;\\n    s[1].roll = 102; strcpy(s[1].name, "Meerz");   s[1].marks = 94.0;\\n    for (i = 0; i < 2; i++) {\\n        printf("Roll: %d | Name: %-10s | Marks: %.1f\\\\n", s[i].roll, s[i].name, s[i].marks);\\n    }\\n    return 0;\\n}',
    fileio: '#include <stdio.h>\\n\\nint main() {\\n    FILE *fp;\\n    char line[80];\\n    fp = fopen("institute.txt", "w");\\n    fprintf(fp, "AI & C Programming Notes - Roll 101\\n");\\n    fclose(fp);\\n    fp = fopen("institute.txt", "r");\\n    fgets(line, 80, fp);\\n    fclose(fp);\\n    printf("Read from offline virtual file:\\\\n%s\\\\n", line);\\n    return 0;\\n}',
    enumstatic: '#include <stdio.h>\\n\\ntypedef unsigned int uint;\\nenum Grade { A = 90, B = 80, C = 70 };\\n\\nint nextId() {\\n    static int count = 100;\\n    count++;\\n    return count;\\n}\\n\\nint main() {\\n    uint score = A;\\n    printf("Enum Grade A = %u\\\\n", score);\\n    printf("Static IDs: %d, %d, %d\\\\n", nextId(), nextId(), nextId());\\n    return 0;\\n}',
    cppio: '#include <iostream>\\nusing namespace std;\\n\\nint main() {\\n    int a = 15, b = 27;\\n    cout << "=== Turbo C++ iostream ===" << endl;\\n    cout << "Sum of " << a << " + " << b << " = " << (a + b) << endl;\\n    return 0;\\n}'
  };

  var tcEngineMode = 'auto'; // 'auto' | 'offline' | 'gcc'
  var cEditor = qs('cCodeEditor');
  var cOut = qs('cConsoleOut');
  var tcUserScreen = qs('tcUserScreen');
  var tcDosScreenBody = qs('tcDosScreenBody');
  var tcDropdown = qs('tcDropdownMenu');
  var tcOpenDrawer = qs('tcOpenDrawer');
  var tcHelpBox = qs('tcHelpBox');

  function updateCursorPos() {
    if (!cEditor || !qs('tcCursorPos')) return;
    var pos = cEditor.selectionStart || 0;
    var before = cEditor.value.slice(0, pos);
    var lines = before.split('\\n');
    qs('tcCursorPos').textContent = lines.length + ':' + (lines[lines.length - 1].length + 1);
  }
  if (cEditor) {
    cEditor.addEventListener('keyup', updateCursorPos);
    cEditor.addEventListener('click', updateCursorPos);
    cEditor.addEventListener('keydown', function(e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        var s = cEditor.selectionStart, end = cEditor.selectionEnd;
        cEditor.value = cEditor.value.slice(0, s) + '    ' + cEditor.value.slice(end);
        cEditor.selectionStart = cEditor.selectionEnd = s + 4;
        updateCursorPos();
      } else if (e.ctrlKey && e.key === 'F9') {
        e.preventDefault(); runTurboCProgram();
      } else if (e.altKey && e.key === 'F9') {
        e.preventDefault(); compileTurboCProgram();
      } else if (e.altKey && e.key === 'F5') {
        e.preventDefault(); toggleUserScreen();
      } else if (e.key === 'F2') {
        e.preventDefault(); saveCurrentCFile();
      } else if (e.key === 'F3') {
        e.preventDefault(); toggleOpenDrawer();
      } else if (e.key === 'F1') {
        e.preventDefault(); if (tcHelpBox) tcHelpBox.style.display = 'block';
      }
    });
  }

  function getSavedCFiles() {
    try { return JSON.parse(localStorage.getItem('meerz_c_files') || '{}'); } catch(e) { return {}; }
  }
  function renderSavedCFiles() {
    var box = qs('cSavedFilesList');
    if (!box) return;
    var map = getSavedCFiles();
    var keys = Object.keys(map);
    box.innerHTML = '';
    if (keys.length === 0) {
      box.innerHTML = '<div style="font-size:11px;color:#e2e8f0;padding:4px;">No saved files yet.<br/>Press F2 to Save.</div>';
      return;
    }
    for (var i = 0; i < keys.length; i++) {
      (function(fname) {
        var b = document.createElement('button');
        b.type = 'button';
        b.style.cssText = 'display:block;width:100%;text-align:left;background:#000080;color:#ffff55;border:1px solid #55ffff;padding:4px 7px;margin-bottom:4px;font-family:inherit;font-size:12px;cursor:pointer;';
        b.textContent = fname;
        b.addEventListener('click', function() {
          qs('cFileNameInp').value = fname;
          cEditor.value = map[fname];
          updateCursorPos();
          if (tcOpenDrawer) tcOpenDrawer.style.display = 'none';
        });
        box.appendChild(b);
      })(keys[i]);
    }
  }
  renderSavedCFiles();

  function saveCurrentCFile() {
    var name = (qs('cFileNameInp').value.trim() || 'MAIN.C');
    var map = getSavedCFiles();
    map[name] = cEditor.value;
    try { localStorage.setItem('meerz_c_files', JSON.stringify(map)); } catch(e){}
    renderSavedCFiles();
    if (cOut) cOut.textContent = 'Saved ' + name + ' to local storage (Offline Ready).';
    if (window.showWinToast) window.showWinToast('Saved ' + name + ' offline!');
  }
  function downloadCurrentCFile() {
    var name = qs('cFileNameInp').value.trim() || 'MAIN.C';
    var blob = new Blob([cEditor.value], { type: 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
  }
  function toggleOpenDrawer() {
    if (!tcOpenDrawer) return;
    renderSavedCFiles();
    tcOpenDrawer.style.display = tcOpenDrawer.style.display === 'flex' ? 'none' : 'flex';
  }
  function toggleUserScreen(forceShow) {
    if (!tcUserScreen) return;
    var show = typeof forceShow === 'boolean' ? forceShow : (tcUserScreen.style.display !== 'flex');
    tcUserScreen.style.display = show ? 'flex' : 'none';
  }

  function renderDosResultToUserScreen(res, engineLabel, ms) {
    if (!tcDosScreenBody) return;
    tcDosScreenBody.innerHTML = '';
    if (res.usedDosGrid && res.dosGrid) {
      var gridPre = document.createElement('div');
      gridPre.style.cssText = 'line-height:1.25;';
      for (var r = 0; r < res.dosGrid.length; r++) {
        var rowDiv = document.createElement('div');
        var rowCells = res.dosGrid[r];
        var lastNonSpace = -1;
        for (var k = rowCells.length - 1; k >= 0; k--) {
          if (rowCells[k].ch !== ' ' || rowCells[k].bg !== 0) { lastNonSpace = k; break; }
        }
        if (lastNonSpace === -1) {
          rowDiv.textContent = ' ';
        } else {
          for (var c = 0; c <= lastNonSpace; c++) {
            var sp = document.createElement('span');
            sp.textContent = rowCells[c].ch;
            sp.style.color = TC_DOS_COLORS[rowCells[c].fg & 15] || '#c0c0c0';
            if ((rowCells[c].bg & 7) !== 0) sp.style.backgroundColor = TC_DOS_COLORS[rowCells[c].bg & 7];
            rowDiv.appendChild(sp);
          }
        }
        gridPre.appendChild(rowDiv);
      }
      tcDosScreenBody.appendChild(gridPre);
    } else if (res.styledSegments && res.styledSegments.length > 0) {
      for (var si = 0; si < res.styledSegments.length; si++) {
        var seg = res.styledSegments[si];
        var span = document.createElement('span');
        span.textContent = seg.text;
        span.style.color = TC_DOS_COLORS[seg.fg & 15] || '#c0c0c0';
        if ((seg.bg & 7) !== 0) span.style.backgroundColor = TC_DOS_COLORS[seg.bg & 7];
        tcDosScreenBody.appendChild(span);
      }
    } else {
      var plain = document.createElement('span');
      plain.style.color = '#c0c0c0';
      plain.textContent = res.stdout || '(No output printed)';
      tcDosScreenBody.appendChild(plain);
    }
    if (qs('tcDosFooterStatus')) {
      qs('tcDosFooterStatus').textContent = engineLabel + ' | Finished in ' + ms + ' ms | Exit code: ' + (res.exitCode || 0);
    }
    toggleUserScreen(true);
  }

  function compileTurboCProgram() {
    var fname = qs('cFileNameInp').value.trim() || 'MAIN.C';
    var code = cEditor.value;
    try {
      var res = window.compileOfflineC(code);
      if (cOut) {
        cOut.style.color = '#55ff55';
        cOut.textContent = 'Compiling ' + fname + ':\\n• Lines compiled: ' + res.lines + '   • Errors: 0   • Warnings: 0\\n• Success! Press Ctrl+F9 (or click Run) to execute.';
      }
    } catch (err) {
      if (cOut) {
        cOut.style.color = '#ff5555';
        cOut.textContent = 'Compiling ' + fname + ' — ERROR:\\n• ' + (err && err.message ? err.message : String(err));
      }
    }
  }

  function runInOfflineTurboCEngine(code, stdin, fname, t0) {
    try {
      var res = window.runOfflineC(code, stdin);
      var dt = Date.now() - t0;
      if (cOut) {
        cOut.style.color = '#55ff55';
        cOut.textContent = 'Compiling & Linking ' + fname + ': Success (0 Errors)\\nExecuted in ' + dt + ' ms using Turbo C Offline Engine.';
      }
      renderDosResultToUserScreen(res, 'Turbo C++ Offline Engine', dt);
    } catch (err) {
      if (cOut) {
        cOut.style.color = '#ff5555';
        cOut.textContent = 'Error in ' + fname + ':\\n' + (err && err.message ? err.message : String(err));
      }
      toggleUserScreen(false);
    }
  }

  function runTurboCProgram() {
    if (!cEditor) return;
    var fname = qs('cFileNameInp').value.trim() || 'MAIN.C';
    var code = cEditor.value;
    var stdin = qs('cStdinInp') ? qs('cStdinInp').value : '';
    var t0 = Date.now();
    var usesTurboConio = /clrscr\\s*\\(|gotoxy\\s*\\(|textcolor\\s*\\(|textbackground\\s*\\(/i.test(code);
    var canTryGcc = !window.IS_LOCAL_FILE_MODE && navigator.onLine && tcEngineMode !== 'offline' && !usesTurboConio;

    if (!canTryGcc || tcEngineMode === 'offline') {
      runInOfflineTurboCEngine(code, stdin, fname, t0);
      return;
    }

    if (cOut) {
      cOut.style.color = '#ffff55';
      cOut.textContent = 'Compiling & Running ' + fname + '...';
    }
    fetch('/api/pc/compile-c', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code, stdin: stdin })
    }).then(function(r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function(d) {
      var dt = Date.now() - t0;
      if (!d.compileOk) {
        if (cOut) {
          cOut.style.color = '#ff5555';
          cOut.textContent = '[Compiler Error]\\n' + (d.compileErr || d.error || 'Compile failed');
        }
        toggleUserScreen(false);
      } else {
        if (cOut) {
          cOut.style.color = '#55ff55';
          cOut.textContent = 'Compiled & Linked ' + fname + ' (GCC/G++ Online): 0 Errors | ' + dt + ' ms';
        }
        renderDosResultToUserScreen({ stdout: d.stdout + (d.stderr ? ('\\n' + d.stderr) : ''), exitCode: d.exitCode }, 'Online GCC/G++', dt);
      }
    }).catch(function() {
      // Automatic seamless offline fallback when network is unavailable
      runInOfflineTurboCEngine(code, stdin, fname, t0);
    });
  }

  // Turbo C Menu Dropdown Builder
  var TC_MENUS = {
    file: [
      { label: 'New Program (MAIN.C)', fn: function() { qs('cFileNameInp').value = 'MAIN.C'; cEditor.value = '#include <stdio.h>\\n#include <conio.h>\\n\\nvoid main() {\\n    clrscr();\\n    printf("Hello World!\\\\n");\\n    getch();\\n}'; updateCursorPos(); } },
      { label: 'Open Saved File...   (F3)', fn: toggleOpenDrawer },
      { label: 'Save Offline         (F2)', fn: saveCurrentCFile },
      { label: 'Download .C File', fn: downloadCurrentCFile }
    ],
    edit: [
      { label: 'Select All Code', fn: function() { cEditor.focus(); cEditor.select(); } },
      { label: 'Copy Code', fn: function() { cEditor.focus(); cEditor.select(); try { document.execCommand('copy'); } catch(e){} } },
      { label: 'Clear Editor', fn: function() { cEditor.value = ''; updateCursorPos(); } }
    ],
    search: [
      { label: 'Find in Code...', fn: function() {
        var term = window.prompt('Find text in editor:', '');
        if (!term) return;
        var idx = cEditor.value.indexOf(term);
        if (idx !== -1) { cEditor.focus(); cEditor.setSelectionRange(idx, idx + term.length); updateCursorPos(); }
        else if (cOut) cOut.textContent = 'Search text "' + term + '" not found.';
      }}
    ],
    run: [
      { label: 'Run Program     (Ctrl+F9)', fn: runTurboCProgram },
      { label: 'User Output Screen (Alt+F5)', fn: function() { toggleUserScreen(); } }
    ],
    compile: [
      { label: 'Compile Check   (Alt+F9)', fn: compileTurboCProgram }
    ],
    templates: [
      { label: 'Load Conio.h Graphics/Colors Demo', fn: function() { cEditor.value = C_TEMPLATES.conio; qs('cFileNameInp').value = 'CONIO.C'; updateCursorPos(); } },
      { label: 'Load Pointers & malloc() Demo', fn: function() { cEditor.value = C_TEMPLATES.ptr; qs('cFileNameInp').value = 'PTR.C'; updateCursorPos(); } },
      { label: 'Load Struct Student Records', fn: function() { cEditor.value = C_TEMPLATES.struct; qs('cFileNameInp').value = 'STRUCT.C'; updateCursorPos(); } },
      { label: 'Load File Handling (fopen)', fn: function() { cEditor.value = C_TEMPLATES.fileio; qs('cFileNameInp').value = 'FILEIO.C'; updateCursorPos(); } },
      { label: 'Load String Palindrome (strrev)', fn: function() { cEditor.value = C_TEMPLATES.strpal; qs('cFileNameInp').value = 'PAL.C'; updateCursorPos(); } }
    ],
    options: [
      { label: 'Mode: Auto (Offline + GCC)', fn: function() { tcEngineMode = 'auto'; if (qs('tcRunModeLbl')) qs('tcRunModeLbl').textContent = 'Auto (Offline+GCC)'; } },
      { label: 'Mode: Force 100% Offline Engine', fn: function() { tcEngineMode = 'offline'; if (qs('tcRunModeLbl')) qs('tcRunModeLbl').textContent = 'Force Offline Engine'; } }
    ],
    help: [
      { label: 'Library & Header Reference (F1)', fn: function() { if (tcHelpBox) tcHelpBox.style.display = 'block'; } }
    ]
  };

  var topMenuBtns = document.querySelectorAll('.tc-top-menu');
  for (var tmi = 0; tmi < topMenuBtns.length; tmi++) {
    (function(btn) {
      btn.addEventListener('click', function(ev) {
        ev.stopPropagation();
        var key = btn.getAttribute('data-tc-menu');
        var items = TC_MENUS[key] || [];
        if (!tcDropdown) return;
        tcDropdown.innerHTML = '';
        tcDropdown.style.left = btn.offsetLeft + 'px';
        for (var i = 0; i < items.length; i++) {
          (function(it) {
            var mi = document.createElement('button');
            mi.type = 'button';
            mi.style.cssText = 'display:block;width:100%;text-align:left;padding:5px 12px;border:none;background:transparent;color:#000000;font-family:inherit;font-size:12px;font-weight:700;cursor:pointer;';
            mi.textContent = it.label;
            mi.onmouseover = function() { mi.style.background = '#008000'; mi.style.color = '#ffffff'; };
            mi.onmouseout = function() { mi.style.background = 'transparent'; mi.style.color = '#000000'; };
            mi.addEventListener('click', function() { tcDropdown.style.display = 'none'; it.fn(); });
            tcDropdown.appendChild(mi);
          })(items[i]);
        }
        tcDropdown.style.display = 'block';
      });
    })(topMenuBtns[tmi]);
  }
  document.addEventListener('click', function() { if (tcDropdown) tcDropdown.style.display = 'none'; });

  if (qs('cTemplateSel')) {
    qs('cTemplateSel').addEventListener('change', function() {
      var k = this.value;
      if (k && C_TEMPLATES[k]) {
        cEditor.value = C_TEMPLATES[k];
        qs('cFileNameInp').value = k.toUpperCase() + '.C';
        updateCursorPos();
      }
    });
  }
  if (qs('btnCSaveLocal')) qs('btnCSaveLocal').addEventListener('click', saveCurrentCFile);
  if (qs('btnCDownload')) qs('btnCDownload').addEventListener('click', downloadCurrentCFile);
  if (qs('btnTCRunNow')) qs('btnTCRunNow').addEventListener('click', runTurboCProgram);
  if (qs('tcKeyCtrlF9')) qs('tcKeyCtrlF9').addEventListener('click', runTurboCProgram);
  if (qs('tcKeyAltF9')) qs('tcKeyAltF9').addEventListener('click', compileTurboCProgram);
  if (qs('tcKeyAltF5')) qs('tcKeyAltF5').addEventListener('click', function() { toggleUserScreen(); });
  if (qs('btnTcViewOutput')) qs('btnTcViewOutput').addEventListener('click', function() { toggleUserScreen(); });
  if (qs('btnTcBackEditor')) qs('btnTcBackEditor').addEventListener('click', function() { toggleUserScreen(false); });
  if (qs('btnTcRerunInScreen')) qs('btnTcRerunInScreen').addEventListener('click', runTurboCProgram);
  if (qs('tcKeyF3')) qs('tcKeyF3').addEventListener('click', toggleOpenDrawer);
  if (qs('btnTcCloseDrawer')) qs('btnTcCloseDrawer').addEventListener('click', function() { tcOpenDrawer.style.display = 'none'; });
  if (qs('tcKeyF1')) qs('tcKeyF1').addEventListener('click', function() { if (tcHelpBox) tcHelpBox.style.display = 'block'; });
  if (qs('btnTcCloseHelp')) qs('btnTcCloseHelp').addEventListener('click', function() { if (tcHelpBox) tcHelpBox.style.display = 'none'; });
  if (qs('btnCClearOut')) qs('btnCClearOut').addEventListener('click', function() { if (cOut) cOut.textContent = ''; });

  window.addEventListener('keydown', function(e) {
    var ide = qs('win-c-ide');
    if (!ide || !ide.classList.contains('open')) return;
    if (e.key === 'Escape' && tcUserScreen && tcUserScreen.style.display === 'flex') {
      toggleUserScreen(false);
    } else if (e.altKey && e.key === 'F5') {
      e.preventDefault(); toggleUserScreen();
    }
  });

  // =========================================================================
  // 4. STICKY NOTES (OFFLINE PERSISTENT)
  // =========================================================================
  var NOTE_COLORS = {
    yellow: { bg: '#fef08a', bar: '#eab308', fg: '#422006' },
    blue:   { bg: '#bfdbfe', bar: '#3b82f6', fg: '#172554' },
    green:  { bg: '#bbf7d0', bar: '#22c55e', fg: '#052e16' }
  };
  function loadStickyNotes() {
    try {
      var arr = JSON.parse(localStorage.getItem('meerz_sticky_notes') || '[]');
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch(e){}
    return [{ color: 'yellow', text: 'Institute C Programming Notes:\\n1. Loops & Functions\\n2. Pointers & malloc()\\n3. Run offline in Turbo C++!' }];
  }
  function saveStickyNotes(arr) { try { localStorage.setItem('meerz_sticky_notes', JSON.stringify(arr)); } catch(e){} }
  function renderStickyNotes() {
    var grid = qs('stickyNotesGrid');
    if (!grid) return;
    var notes = loadStickyNotes();
    grid.innerHTML = '';
    for (var i = 0; i < notes.length; i++) {
      (function(n, idx) {
        var pal = NOTE_COLORS[n.color] || NOTE_COLORS.yellow;
        var card = document.createElement('div');
        card.style.cssText = 'border-radius:6px;overflow:hidden;border:1px solid rgba(0,0,0,0.2);display:flex;flex-direction:column;height:155px;background:' + pal.bg + ';';
        card.innerHTML = '<div style="height:22px;display:flex;justify-content:flex-end;align-items:center;padding:0 6px;background:' + pal.bar + ';"><button type="button" style="border:none;background:transparent;color:#000;font-weight:700;cursor:pointer;">×</button></div><textarea style="flex:1;border:none;background:transparent;padding:8px;font-size:12px;resize:none;outline:none;font-family:inherit;color:' + pal.fg + ';"></textarea>';
        var ta = card.querySelector('textarea');
        ta.value = n.text || '';
        ta.addEventListener('input', function() {
          var cur = loadStickyNotes();
          if (cur[idx]) { cur[idx].text = ta.value; saveStickyNotes(cur); }
        });
        card.querySelector('button').addEventListener('click', function() {
          var cur = loadStickyNotes(); cur.splice(idx, 1); saveStickyNotes(cur); renderStickyNotes();
        });
        grid.appendChild(card);
      })(notes[i], i);
    }
  }
  renderStickyNotes();
  function addNote(col) { var cur = loadStickyNotes(); cur.unshift({ color: col, text: '' }); saveStickyNotes(cur); renderStickyNotes(); }
  if (qs('btnAddYellowNote')) qs('btnAddYellowNote').addEventListener('click', function() { addNote('yellow'); });
  if (qs('btnAddBlueNote')) qs('btnAddBlueNote').addEventListener('click', function() { addNote('blue'); });
  if (qs('btnAddGreenNote')) qs('btnAddGreenNote').addEventListener('click', function() { addNote('green'); });

  // =========================================================================
  // 5. CLOCK, STOPWATCH & STUDY TIMER (OFFLINE)
  // =========================================================================
  var swRunning = false, swMs = 0, swLast = 0, swTimerId = null;
  function fmtSw(ms) {
    var tenths = Math.floor(ms / 100) % 10;
    var totSec = Math.floor(ms / 1000);
    var m = Math.floor(totSec / 60), s = totSec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + tenths;
  }
  if (qs('swStartBtn')) {
    qs('swStartBtn').addEventListener('click', function() {
      if (swRunning) { swRunning = false; clearInterval(swTimerId); this.textContent = 'Start'; }
      else {
        swRunning = true; swLast = Date.now(); this.textContent = 'Pause';
        swTimerId = setInterval(function() { var now = Date.now(); swMs += (now - swLast); swLast = now; qs('swDisplay').textContent = fmtSw(swMs); }, 80);
      }
    });
    qs('swLapBtn').addEventListener('click', function() { var d = document.createElement('div'); d.textContent = 'Lap: ' + fmtSw(swMs); qs('swLaps').insertBefore(d, qs('swLaps').firstChild); });
    qs('swResetBtn').addEventListener('click', function() { swRunning = false; clearInterval(swTimerId); swMs = 0; qs('swStartBtn').textContent = 'Start'; qs('swDisplay').textContent = '00:00.0'; qs('swLaps').innerHTML = ''; });
  }
  var tmSec = 1500, tmId = null;
  function fmtTm(sec) { var m = Math.floor(sec / 60), s = sec % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  if (qs('tmStartBtn')) {
    qs('tmStartBtn').addEventListener('click', function() {
      clearInterval(tmId); tmSec = Math.max(1, Number(qs('tmMinsInp').value || 25)) * 60; qs('tmDisplay').textContent = fmtTm(tmSec);
      tmId = setInterval(function() { tmSec--; qs('tmDisplay').textContent = fmtTm(Math.max(0, tmSec)); if (tmSec <= 0) { clearInterval(tmId); if (window.showWinToast) window.showWinToast('Study Timer Complete!'); } }, 1000);
    });
    qs('tmStopBtn').addEventListener('click', function() { clearInterval(tmId); });
  }

  // =========================================================================
  // 6. TASK MANAGER LIVE MONITOR & END TASK
  // =========================================================================
  var perfPts = [];
  for (var pi = 0; pi < 36; pi++) perfPts.push(18 + Math.random() * 14);
  function refreshTaskManager() {
    var tmWin = qs('win-taskmgr');
    if (!tmWin || !tmWin.classList.contains('open')) return;
    var list = qs('tmAppsList');
    var wins = document.querySelectorAll('.pc-win.open');
    list.innerHTML = '';
    for (var i = 0; i < wins.length; i++) {
      (function(w) {
        var row = document.createElement('div');
        row.className = 'file-row';
        row.innerHTML = '<span style="font-weight:500;"></span><button class="bm-btn" type="button" style="margin-right:0;background:#7f1d1d;border-color:#ef4444;">End Task</button>';
        row.querySelector('span').textContent = (w.getAttribute('data-title') || w.id) + ' (Active)';
        row.querySelector('button').addEventListener('click', function() {
          w.classList.remove('open');
          if (window.renderWinTaskbarGlobal) window.renderWinTaskbarGlobal();
          refreshTaskManager();
        });
        list.appendChild(row);
      })(wins[i]);
    }
    var cv = qs('tmPerfCanvas');
    if (cv) {
      var c = cv.getContext('2d');
      var load = Math.min(92, 12 + wins.length * 9 + Math.random() * 10);
      perfPts.push(load);
      if (perfPts.length > 36) perfPts.shift();
      c.clearRect(0, 0, cv.width, cv.height);
      c.strokeStyle = '#38bdf8'; c.lineWidth = 2; c.beginPath();
      for (var k = 0; k < perfPts.length; k++) {
        var x = (k / (perfPts.length - 1)) * cv.width;
        var y = cv.height - (perfPts[k] / 100) * (cv.height - 10) - 5;
        if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
      qs('tmHostSummary').textContent = 'Active Windows: ' + wins.length + ' | Estimated Load: ' + Math.round(load) + '%';
    }
  }
  setInterval(refreshTaskManager, 1500);
  window.refreshTaskManagerGlobal = refreshTaskManager;
})();
`;
