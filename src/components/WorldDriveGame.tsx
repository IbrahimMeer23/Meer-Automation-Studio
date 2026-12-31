import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  CloudRain,
  Compass,
  Fuel,
  Gauge,
  Headphones,
  Lightbulb,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { WorldDriveEngine, formatTimeLabel } from '../worldDrive/engine';
import type {
  GameSettings,
  HudSnapshot,
  WeatherType,
  WheelStyle,
} from '../worldDrive/types';
import { CATEGORY_LABELS, VEHICLES, WHEEL_STYLE_LABELS, getVehicleById } from '../worldDrive/vehicles';
import { ROADS, WORLD_HALF_SIZE } from '../worldDrive/worldData';
import { WorldMapModal } from './WorldMapModal';

type SettingsTab = 'audio' | 'graphics' | 'controls' | 'world';

const WEATHER_OPTIONS: Array<{ id: WeatherType; label: string }> = [
  { id: 'clear', label: 'Clear' },
  { id: 'cloudy', label: 'Cloudy' },
  { id: 'rain', label: 'Rain' },
  { id: 'heavy_rain', label: 'Heavy Rain' },
  { id: 'fog', label: 'Fog' },
  { id: 'mist', label: 'Mist' },
];

const WHEEL_STYLES: WheelStyle[] = ['sport', 'turbine', 'deepdish', 'offroad', 'classic'];

function Minimap({ hud, onOpenMap }: { hud: HudSnapshot; onOpenMap: () => void }) {
  const viewHalf = 195;
  const size = 148;
  const mapX = (wx: number) => ((wx - hud.playerX + viewHalf) / (viewHalf * 2)) * size;
  const mapY = (wz: number) => ((wz - hud.playerZ + viewHalf) / (viewHalf * 2)) * size;

  return (
    <button
      type="button"
      onClick={onOpenMap}
      title="Open World Map (M)"
      className="group relative h-[148px] w-[148px] overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1322]/92 text-left shadow-xl transition-colors hover:border-amber-400/70"
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full">
        {/* Sea tint south of coast */}
        {hud.playerZ + viewHalf > 540 && (
          <rect
            x={0}
            y={Math.max(0, mapY(560))}
            width={size}
            height={size}
            fill="rgba(2,132,199,0.45)"
          />
        )}
        {/* Roads */}
        {ROADS.map((road) => (
          <polyline
            key={road.id}
            points={road.points.map((p) => `${mapX(p.x)},${mapY(p.z)}`).join(' ')}
            fill="none"
            stroke={road.surface === 'dirt' ? '#9a7b56' : '#64748b'}
            strokeWidth={road.width * 0.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {/* GPS Route Line */}
        {hud.waypoint && (
          <line
            x1={size / 2}
            y1={size / 2}
            x2={mapX(hud.waypoint.x)}
            y2={mapY(hud.waypoint.z)}
            stroke="#06b6d4"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
        )}
        {/* Traffic Dots */}
        {hud.trafficDots.map((d, i) => {
          const tx = mapX(d.x);
          const ty = mapY(d.z);
          if (tx < -4 || tx > size + 4 || ty < -4 || ty > size + 4) return null;
          return <circle key={i} cx={tx} cy={ty} r={2} fill="#cbd5e1" opacity={0.75} />;
        })}
        {/* Player Arrow */}
        <g transform={`translate(${size / 2},${size / 2}) rotate(${(-hud.playerHeading * 180) / Math.PI + 180})`}>
          <polygon points="0,-7 4.8,5.5 0,3 -4.8,5.5" fill="#ef4444" stroke="#ffffff" strokeWidth={1.2} />
        </g>
      </svg>
      <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-300">
        <span className="truncate">{hud.regionName.toUpperCase()}</span>
        <span className="font-mono text-amber-400">M</span>
      </div>
      {hud.waypoint && (
        <div className="absolute left-2 top-1.5 rounded bg-[#070b14]/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
          {hud.waypoint.distanceM}m
        </div>
      )}
    </button>
  );
}

function StatBar({ label, value, compareValue }: { label: string; value: number; compareValue?: number }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
        <span className="uppercase tracking-wider">{label}</span>
        <span className="font-mono text-white">
          {value}
          {compareValue !== undefined && compareValue !== value && (
            <span className={value > compareValue ? 'ml-1.5 text-emerald-400' : 'ml-1.5 text-rose-400'}>
              ({value > compareValue ? '+' : ''}{value - compareValue})
            </span>
          )}
        </span>
      </div>
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        {compareValue !== undefined && (
          <div
            className="absolute inset-y-0 left-0 bg-cyan-500/35"
            style={{ width: `${compareValue}%` }}
          />
        )}
        <div
          className="relative h-full bg-amber-400 transition-all duration-200"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export function WorldDriveGame() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldDriveEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<SettingsTab | null>(null);
  const [settingsState, setSettingsState] = useState<GameSettings | null>(null);
  const [garageFilter, setGarageFilter] = useState<string>('all');
  const [compareVehicleId, setCompareVehicleId] = useState<string | null>(null);
  const [showControlsHint, setShowControlsHint] = useState(true);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new WorldDriveEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    setSettingsState(engine.getSaveState().settings);

    const hideHint = setTimeout(() => setShowControlsHint(false), 12000);
    return () => {
      clearTimeout(hideHint);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const updateSettings = (patch: Partial<GameSettings>) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.updateSettings(patch);
    setSettingsState({ ...eng.getSaveState().settings });
  };

  const openSettings = (tab: SettingsTab) => {
    if (engineRef.current) setSettingsState({ ...engineRef.current.getSaveState().settings });
    setSettingsOpen(tab);
  };

  const selectedVehicle = hud ? getVehicleById(hud.selectedVehicleId) : VEHICLES[0];
  const compareVehicle = compareVehicleId ? getVehicleById(compareVehicleId) : null;
  const speedDisplay = hud
    ? Math.round(hud.speedUnit === 'mph' ? hud.speedKmh * 0.621371 : hud.speedKmh)
    : 0;
  const rpmPct = hud ? Math.min(100, Math.round((hud.rpm / Math.max(1000, hud.redlineRpm)) * 100)) : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#070b12] text-slate-100 select-none">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="fixed inset-0 h-screen w-screen" />

      {/* LOADING OVERLAY */}
      {!hud && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b12] p-6 text-center">
          <div className="font-mono text-xs uppercase tracking-[0.35em] text-amber-400">
            OPEN-WORLD DRIVING SIMULATOR
          </div>
          <h1 className="mt-3 font-display text-5xl font-bold tracking-wider text-white sm:text-6xl">
            WORLD DRIVE
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            Building cities, highways, forests, deserts, mountains, and coastal roads...
          </p>
          <div className="mt-6 h-1 w-56 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-2/3 bg-amber-400" />
          </div>
        </div>
      )}

      {/* MAIN MENU */}
      {hud && hud.mode === 'menu' && !settingsOpen && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#070b12]/72 via-transparent to-[#070b12]/48 p-6 sm:p-10">
          {/* Top bar */}
          <div className="pointer-events-auto flex items-start justify-between">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.28em] text-amber-400">
                6 Regions · 10 Vehicles · Dynamic World
              </div>
              <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-white sm:text-6xl">
                WORLD DRIVE
              </h1>
            </div>
            <div className="hidden text-right sm:block">
              <div className="font-mono text-xs text-slate-300">
                {hud.regionName} · {hud.timeLabel} · {hud.weatherLabel}
              </div>
              <div className="mt-1 font-mono text-xs text-amber-400">
                ${hud.cash.toLocaleString()} · {hud.odometerKm.toFixed(1)} KM
              </div>
            </div>
          </div>

          {/* Left Navigation Column (unobstructed right/center 3D car showcase!) */}
          <div className="pointer-events-auto flex w-full max-w-xs flex-col gap-2.5">
            <button
              type="button"
              onClick={() => engineRef.current?.setMode('playing')}
              className="flex items-center justify-between rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-bold tracking-wide text-slate-950 shadow-lg transition-colors hover:bg-amber-400"
            >
              <span className="flex items-center gap-2.5">
                <Play className="h-4 w-4 fill-current" />
                <span>PLAY · FREE ROAM</span>
              </span>
              <span className="font-mono text-xs opacity-75">ENTER</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setMode('garage')}
              className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-amber-400/60 hover:bg-[#111b30]"
            >
              <span className="flex items-center gap-2.5">
                <Car className="h-4 w-4 text-cyan-400" />
                <span>GARAGE &amp; CUSTOMIZE</span>
              </span>
              <span className="font-mono text-[11px] text-slate-400">10 CARS</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setMode('map')}
              className="flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-amber-400/60 hover:bg-[#111b30]"
            >
              <MapIcon className="h-4 w-4 text-emerald-400" />
              <span>WORLD MAP</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openSettings('graphics')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#111b30]"
              >
                <Settings className="h-3.5 w-3.5 text-amber-400" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                onClick={() => openSettings('audio')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#111b30]"
              >
                <Headphones className="h-3.5 w-3.5 text-cyan-400" />
                <span>Audio</span>
              </button>
              <button
                type="button"
                onClick={() => openSettings('world')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#111b30]"
              >
                <Sun className="h-3.5 w-3.5 text-orange-400" />
                <span>Time / Weather</span>
              </button>
              <button
                type="button"
                onClick={() => openSettings('controls')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#111b30]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-300" />
                <span>Controls</span>
              </button>
            </div>
          </div>

          {/* Bottom compact vehicle badge */}
          <div className="pointer-events-auto flex flex-wrap items-end justify-between gap-4">
            <div className="rounded-xl border border-slate-700/70 bg-[#0b1220]/90 px-4 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                Active Vehicle · {CATEGORY_LABELS[selectedVehicle.category]}
              </div>
              <div className="font-display text-lg font-bold text-white">
                {selectedVehicle.brand} {selectedVehicle.name}
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-400">
              Drag to orbit · Scroll in garage · Zero missions required
            </div>
          </div>
        </div>
      )}

      {/* PROFESSIONAL GARAGE OVERLAY */}
      {hud && hud.mode === 'garage' && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
          {/* Top Bar */}
          <div className="pointer-events-auto flex items-center justify-between gap-3">
            <div className="rounded-xl border border-slate-700/80 bg-[#0b1220]/92 px-4 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-400">
                APEX GARAGE · DRAG TO ROTATE · SCROLL TO ZOOM
              </div>
              <div className="font-display text-xl font-bold text-white">
                {selectedVehicle.brand} {selectedVehicle.name}{' '}
                <span className="font-mono text-sm font-normal text-slate-400">({selectedVehicle.year})</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.previewEngineRev(selectedVehicle.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/20 px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/30"
              >
                <Volume2 className="h-4 w-4" />
                <span>REV ENGINE</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('playing')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>DRIVE THIS CAR</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('menu')}
                className="rounded-xl border border-slate-700 bg-[#0b1220]/92 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Menu
              </button>
            </div>
          </div>

          {/* Left Car Selector + Right Customization & Stats */}
          <div className="pointer-events-none flex flex-1 items-end justify-between gap-4 py-4">
            {/* Vehicle Browser */}
            <div className="pointer-events-auto flex max-h-[68vh] w-64 flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1220]/92">
              <div className="flex flex-wrap gap-1 border-b border-slate-800 p-2">
                {['all', 'sports', 'supercar', 'hypercar', 'suv', 'offroad', 'muscle', 'classic'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGarageFilter(cat)}
                    className={`rounded px-2 py-1 text-[10px] font-semibold uppercase ${
                      garageFilter === cat
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto p-2">
                {VEHICLES.filter((v) => garageFilter === 'all' || v.category === garageFilter).map((v) => {
                  const active = v.id === selectedVehicle.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => engineRef.current?.selectVehicle(v.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-transparent bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{v.name}</div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">
                          {v.brand} · {CATEGORY_LABELS[v.category]}
                        </div>
                      </div>
                      <span className="ml-2 font-mono text-[10px] text-amber-300">
                        {v.topSpeedKmh}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Specs & Paint/Wheels */}
            <div className="pointer-events-auto hidden w-80 flex-col gap-3 rounded-xl border border-slate-700/80 bg-[#0b1220]/92 p-4 md:flex">
              <p className="text-xs leading-relaxed text-slate-300">{selectedVehicle.description}</p>
              <div className="grid grid-cols-3 gap-2 border-y border-slate-800 py-2.5 text-center font-mono">
                <div>
                  <div className="text-[10px] text-slate-400">ENGINE</div>
                  <div className="text-xs font-bold text-white">
                    {selectedVehicle.audio.cylinders}-CYL
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">DRIVE</div>
                  <div className="text-xs font-bold text-white">{selectedVehicle.drivetrain}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">TANK</div>
                  <div className="text-xs font-bold text-amber-300">{selectedVehicle.fuelTankLiters}L</div>
                </div>
              </div>

              <div className="space-y-2">
                <StatBar label="Top Speed" value={selectedVehicle.stats.speed} compareValue={compareVehicle?.stats.speed} />
                <StatBar label="Acceleration" value={selectedVehicle.stats.accel} compareValue={compareVehicle?.stats.accel} />
                <StatBar label="Handling" value={selectedVehicle.stats.handling} compareValue={compareVehicle?.stats.handling} />
                <StatBar label="Braking" value={selectedVehicle.stats.braking} compareValue={compareVehicle?.stats.braking} />
                <StatBar label="Off-Road" value={selectedVehicle.stats.offroad} compareValue={compareVehicle?.stats.offroad} />
              </div>

              {/* Paint Swatches */}
              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Paint Finish
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedVehicle.paintOptions.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => engineRef.current?.setVehicleColor(selectedVehicle.id, c)}
                      className="h-6 w-6 rounded-full border-2 border-slate-600 transition-transform hover:scale-110"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              {/* Wheel Selector */}
              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Wheels
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WHEEL_STYLES.map((ws) => (
                    <button
                      key={ws}
                      type="button"
                      onClick={() => engineRef.current?.setVehicleWheels(selectedVehicle.id, ws)}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400"
                    >
                      {WHEEL_STYLE_LABELS[ws]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Compare */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Compare:
                </span>
                <select
                  value={compareVehicleId ?? ''}
                  onChange={(e) => setCompareVehicleId(e.target.value || null)}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                >
                  <option value="">None</option>
                  {VEHICLES.filter((v) => v.id !== selectedVehicle.id).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.brand} {v.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRIVING HUD */}
      {hud && hud.mode === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
          {/* Top Row: Region/Time/Weather + Minimap/Quick Actions */}
          <div className="flex items-start justify-between gap-3">
            <div className="pointer-events-auto flex flex-col gap-1.5">
              <div className="rounded-xl border border-slate-700/75 bg-[#090f1b]/90 px-3.5 py-2 shadow-lg">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-white">
                  <span>{hud.regionName.toUpperCase()}</span>
                  {hud.inTunnel && <span className="text-[10px] text-cyan-400">· TUNNEL</span>}
                </div>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-300">
                  <span>{hud.timeLabel}</span>
                  <span>·</span>
                  <span>{hud.weatherLabel}</span>
                  <span>·</span>
                  <span className="uppercase text-amber-300">{hud.surface}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.setMode('paused')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#090f1b]/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleCamera()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#090f1b]/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Camera className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="uppercase">{hud.cameraMode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleHeadlights()}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    hud.headlights
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700/80 bg-[#090f1b]/90 text-slate-400'
                  }`}
                  title="Headlights (L)"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openSettings('world')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#090f1b]/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-800"
                  title="Time & Weather"
                >
                  <CloudRain className="h-3.5 w-3.5 text-sky-400" />
                </button>
              </div>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <Minimap hud={hud} onOpenMap={() => engineRef.current?.setMode('map')} />
              <div className="rounded-lg border border-slate-700/75 bg-[#090f1b]/90 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                <span className="text-emerald-400">${hud.cash.toLocaleString()}</span>
                <span className="mx-1.5">·</span>
                <span>{hud.odometerKm.toFixed(1)} KM</span>
              </div>
            </div>
          </div>

          {/* Center Contextual Prompts (Petrol Station, Garage, Out of Fuel, Toast) */}
          <div className="pointer-events-none flex flex-col items-center gap-2">
            {hud.toastMessage && (
              <div className="rounded-lg border border-amber-400/50 bg-[#090f1b]/94 px-4 py-1.5 text-xs font-semibold text-amber-200 shadow-lg">
                {hud.toastMessage}
              </div>
            )}
            {hud.nearbyStation && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-500/70 bg-[#090f1b]/95 px-4 py-2.5 shadow-xl">
                <Fuel className="h-5 w-5 text-amber-400" />
                <div>
                  <div className="text-xs font-bold text-white">{hud.nearbyStation.name}</div>
                  <div className="font-mono text-[11px] text-amber-300">
                    ${hud.nearbyStation.fuelPrice?.toFixed(2)}/L · Tank {hud.fuelPercent}%
                    {hud.isRefueling && ` · Paid $${hud.refuelCostPaid.toFixed(2)}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.startRefuel()}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {hud.isRefueling ? 'REFUELING...' : 'REFUEL (F)'}
                </button>
              </div>
            )}
            {hud.nearbyGarage && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-cyan-500/70 bg-[#090f1b]/95 px-4 py-2 shadow-xl">
                <Wrench className="h-4 w-4 text-cyan-400" />
                <span className="text-xs font-bold text-white">{hud.nearbyGarage.name}</span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setMode('garage')}
                  className="rounded-lg bg-cyan-500 px-3 py-1 text-xs font-bold text-slate-950"
                >
                  ENTER (G)
                </button>
                {hud.damagePercent > 0 && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.repairVehicle()}
                    className="rounded-lg border border-emerald-500/60 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
                  >
                    REPAIR
                  </button>
                )}
              </div>
            )}
            {hud.outOfFuel && !hud.nearbyStation && (
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-rose-500/80 bg-[#1a0b10]/95 px-4 py-2.5 shadow-xl">
                <Fuel className="h-5 w-5 text-rose-400" />
                <div>
                  <div className="text-xs font-bold text-rose-200">OUT OF FUEL</div>
                  <div className="text-[11px] text-rose-300/80">Request emergency delivery or map to a station.</div>
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.emergencyTowRefuel()}
                  className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                >
                  +$40 FUEL
                </button>
              </div>
            )}
          </div>

          {/* Bottom Row: Fuel/Damage/Controls Hint + Tachometer/Speedometer */}
          <div className="flex items-end justify-between gap-3">
            <div className="pointer-events-auto flex flex-col gap-2">
              <div className="w-48 rounded-xl border border-slate-700/80 bg-[#090f1b]/92 p-3 shadow-lg">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className={hud.lowFuel || hud.outOfFuel ? 'text-rose-400' : 'text-slate-300'}>
                    FUEL {hud.lowFuel && 'LOW'}
                  </span>
                  <span className="font-mono text-white">
                    {hud.fuelLiters.toFixed(0)}/{hud.fuelCapacity}L
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all ${
                      hud.outOfFuel || hud.lowFuel ? 'bg-rose-500' : 'bg-amber-400'
                    }`}
                    style={{ width: `${hud.fuelPercent}%` }}
                  />
                </div>
                {hud.damagePercent > 0 && (
                  <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>BODY DAMAGE</span>
                    <span className={hud.damagePercent > 40 ? 'text-rose-400' : 'text-amber-300'}>
                      {hud.damagePercent}%
                    </span>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className={hud.leftIndicator || hud.hazardLights ? 'text-amber-400' : ''}>◀ Z</span>
                  <span className={hud.hazardLights ? 'text-amber-400' : ''}>HAZ B</span>
                  <span className={hud.rightIndicator || hud.hazardLights ? 'text-amber-400' : ''}>X ▶</span>
                </div>
              </div>

              {showControlsHint && (
                <div className="hidden rounded-lg border border-slate-800 bg-[#090f1b]/85 px-3 py-1.5 font-mono text-[10px] text-slate-400 sm:block">
                  WASD Drive · Space Drift · C Camera · L Lights · H Horn · M Map · R Reset
                </div>
              )}
            </div>

            {/* Digital Tachometer / Speedometer */}
            <div className="rounded-xl border border-slate-700/80 bg-[#090f1b]/92 px-4 py-3 text-right shadow-xl">
              <div className="flex items-end justify-end gap-3">
                <div className="text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    GEAR
                  </div>
                  <div className="font-display text-3xl font-bold leading-none text-amber-400">
                    {hud.gearLabel}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] uppercase text-slate-500">
                    {hud.transmission}
                  </div>
                </div>
                <div className="h-10 w-px bg-slate-800" />
                <div>
                  <div className="font-display text-5xl font-bold leading-none tracking-tight text-white tabular-nums">
                    {speedDisplay}
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                    {hud.speedUnit === 'mph' ? 'MPH' : 'KM/H'}
                  </div>
                </div>
              </div>
              {/* RPM Bar */}
              <div className="mt-2.5 h-2 w-44 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    rpmPct > 86 ? 'bg-rose-500' : rpmPct > 65 ? 'bg-amber-400' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${rpmPct}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>{Math.round(hud.rpm)} RPM</span>
                <span>{hud.isSoftwareGl ? 'SW GL' : `${hud.fps} FPS`}</span>
              </div>
            </div>
          </div>

          {/* Mobile Touch Controls (toggleable or on small viewports) */}
          {(settingsState?.controls.showTouchControls ?? false) && (
            <div className="pointer-events-auto fixed bottom-24 left-3 right-3 flex items-end justify-between sm:hidden">
              <div className="flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchInput({ steerLeft: 1 })}
                  onPointerUp={() => engineRef.current?.setTouchInput({ steerLeft: 0 })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ steerLeft: 0 })}
                  className="h-14 w-14 rounded-xl border border-slate-600 bg-[#0b1220]/90 text-lg font-bold text-white"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchInput({ steerRight: 1 })}
                  onPointerUp={() => engineRef.current?.setTouchInput({ steerRight: 0 })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ steerRight: 0 })}
                  className="h-14 w-14 rounded-xl border border-slate-600 bg-[#0b1220]/90 text-lg font-bold text-white"
                >
                  ▶
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchInput({ brake: 1 })}
                  onPointerUp={() => engineRef.current?.setTouchInput({ brake: 0 })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ brake: 0 })}
                  className="h-14 w-14 rounded-xl border border-rose-500/70 bg-rose-950/90 text-xs font-bold text-rose-200"
                >
                  BRK
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchInput({ throttle: 1 })}
                  onPointerUp={() => engineRef.current?.setTouchInput({ throttle: 0 })}
                  onPointerLeave={() => engineRef.current?.setTouchInput({ throttle: 0 })}
                  className="h-16 w-16 rounded-xl border border-amber-400/80 bg-amber-500/90 text-xs font-bold text-slate-950"
                >
                  GAS
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAUSE MENU */}
      {hud && hud.mode === 'paused' && !settingsOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05080f]/82 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#0b1220] p-6 shadow-2xl">
            <div className="font-mono text-[11px] uppercase tracking-widest text-amber-400">
              {hud.regionName} · {hud.timeLabel}
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold text-white">PAUSED</h2>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('playing')}
                className="flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume Driving</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('garage')}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <Car className="h-4 w-4 text-cyan-400" />
                <span>Garage</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('map')}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <Compass className="h-4 w-4 text-emerald-400" />
                <span>World Map</span>
              </button>
              <button
                type="button"
                onClick={() => openSettings('audio')}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <Settings className="h-4 w-4 text-amber-400" />
                <span>Settings &amp; Weather</span>
              </button>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.resetCarToRoad();
                    engineRef.current?.setMode('playing');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Car</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.saveNow()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.setMode('menu')}
                className="mt-2 rounded-xl border border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
              >
                Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORLD MAP MODAL */}
      {hud && hud.mode === 'map' && (
        <WorldMapModal
          hud={hud}
          onClose={() => engineRef.current?.setMode('playing')}
          onSetWaypoint={(loc) => engineRef.current?.setWaypoint(loc)}
          onFastTravel={(loc) => engineRef.current?.fastTravel(loc)}
        />
      )}

      {/* SETTINGS MODAL (Audio, Graphics, Controls, Day/Night & Weather) */}
      {settingsOpen && settingsState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05080f]/88 p-4">
          <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1220] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Gauge className="h-5 w-5 text-amber-400" />
                <h2 className="font-display text-lg font-bold text-white">SETTINGS</h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(null)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-800 px-4 pt-2">
              {([
                { id: 'world', label: 'Time & Weather' },
                { id: 'audio', label: 'Audio' },
                { id: 'graphics', label: 'Graphics' },
                { id: 'controls', label: 'Controls' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSettingsOpen(t.id)}
                  className={`border-b-2 px-3 pb-2.5 text-xs font-semibold transition-colors ${
                    settingsOpen === t.id
                      ? 'border-amber-400 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="space-y-4 p-5 text-xs">
              {settingsOpen === 'world' && (
                <>
                  <div className="space-y-1.5">
                    <div className="flex justify-between font-semibold text-slate-200">
                      <span>Time of Day</span>
                      <span className="font-mono text-amber-400">
                        {formatTimeLabel(settingsState.timeOfDay)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={23.9}
                      step={0.1}
                      value={settingsState.timeOfDay}
                      onChange={(e) => updateSettings({ timeOfDay: Number(e.target.value) })}
                      className="w-full accent-amber-400"
                    />
                    <div className="flex gap-2 pt-1">
                      {[
                        { label: 'Sunrise', h: 6.4 },
                        { label: 'Noon', h: 12.2 },
                        { label: 'Sunset', h: 17.8 },
                        { label: 'Night', h: 22.0 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => updateSettings({ timeOfDay: p.h })}
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between text-slate-200">
                    <span>Auto Day-Night Cycle</span>
                    <input
                      type="checkbox"
                      checked={settingsState.autoTimeCycle}
                      onChange={(e) => updateSettings({ autoTimeCycle: e.target.checked })}
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                  <div className="space-y-2">
                    <div className="font-semibold text-slate-200">Weather</div>
                    <div className="grid grid-cols-3 gap-2">
                      {WEATHER_OPTIONS.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => updateSettings({ weather: w.id })}
                          className={`rounded-lg border px-2 py-2 font-semibold ${
                            settingsState.weather === w.id
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {settingsOpen === 'audio' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({
                        audio: { ...settingsState.audio, muted: !settingsState.audio.muted },
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 py-2 font-semibold text-white"
                  >
                    {settingsState.audio.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
                    <span>{settingsState.audio.muted ? 'Audio Muted (Click to Unmute)' : 'Audio Active'}</span>
                  </button>
                  {([
                    { key: 'masterVolume', label: 'Master Volume' },
                    { key: 'engineVolume', label: 'Engine Volume' },
                    { key: 'sfxVolume', label: 'Tires & SFX Volume' },
                    { key: 'ambientVolume', label: 'Weather & World Ambience' },
                  ] as const).map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex justify-between text-slate-300">
                        <span>{item.label}</span>
                        <span className="font-mono text-amber-300">
                          {Math.round(settingsState.audio[item.key] * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={settingsState.audio[item.key]}
                        onChange={(e) =>
                          updateSettings({
                            audio: { ...settingsState.audio, [item.key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-amber-400"
                      />
                    </div>
                  ))}
                </>
              )}

              {settingsOpen === 'graphics' && (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>AI Traffic Density</span>
                      <span className="font-mono text-amber-300">
                        {Math.round(settingsState.graphics.trafficDensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settingsState.graphics.trafficDensity}
                      onChange={(e) =>
                        updateSettings({
                          graphics: { ...settingsState.graphics, trafficDensity: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Pedestrian Density</span>
                      <span className="font-mono text-amber-300">
                        {Math.round(settingsState.graphics.pedestrianDensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settingsState.graphics.pedestrianDensity}
                      onChange={(e) =>
                        updateSettings({
                          graphics: { ...settingsState.graphics, pedestrianDensity: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <label className="flex items-center justify-between text-slate-200">
                    <span>Real-time Shadows (GPU)</span>
                    <input
                      type="checkbox"
                      checked={settingsState.graphics.shadows}
                      onChange={(e) =>
                        updateSettings({
                          graphics: { ...settingsState.graphics, shadows: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                </>
              )}

              {settingsOpen === 'controls' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200">Transmission</span>
                    <div className="flex gap-1.5">
                      {(['auto', 'manual'] as const).map((tr) => (
                        <button
                          key={tr}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              controls: { ...settingsState.controls, transmission: tr },
                            })
                          }
                          className={`rounded-lg px-3 py-1.5 font-semibold uppercase ${
                            settingsState.controls.transmission === tr
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {tr}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200">Speed Unit</span>
                    <div className="flex gap-1.5">
                      {(['kmh', 'mph'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              controls: { ...settingsState.controls, speedUnit: u },
                            })
                          }
                          className={`rounded-lg px-3 py-1.5 font-semibold uppercase ${
                            settingsState.controls.speedUnit === u
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Steering Sensitivity</span>
                      <span className="font-mono text-amber-300">
                        {settingsState.controls.steeringSensitivity.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.5}
                      step={0.1}
                      value={settingsState.controls.steeringSensitivity}
                      onChange={(e) =>
                        updateSettings({
                          controls: {
                            ...settingsState.controls,
                            steeringSensitivity: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <label className="flex items-center justify-between text-slate-200">
                    <span>Show Mobile Touch Pedals</span>
                    <input
                      type="checkbox"
                      checked={settingsState.controls.showTouchControls}
                      onChange={(e) =>
                        updateSettings({
                          controls: {
                            ...settingsState.controls,
                            showTouchControls: e.target.checked,
                          },
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                    WASD / Arrows: Drive · Space: Handbrake · Q/E: Manual Gears · C: 5 Cameras · L: Headlights · Z/X/B: Indicators · H: Horn · F: Refuel · M: World Map · R: Reset · P/Esc: Pause
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
