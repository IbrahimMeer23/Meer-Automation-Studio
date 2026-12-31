import { useState } from 'react';
import { Compass, Fuel, MapPin, Navigation, Wrench, X } from 'lucide-react';
import type { HudSnapshot, MapLocation } from '../worldDrive/types';
import { MAP_LOCATIONS, REGION_COLORS, ROADS, WORLD_HALF_SIZE } from '../worldDrive/worldData';

interface WorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSetWaypoint: (loc: MapLocation | null) => void;
  onFastTravel: (loc: MapLocation) => void;
}

const SIZE = 600;

function toSvg(x: number, z: number): [number, number] {
  const sx = ((x + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * SIZE;
  const sy = ((z + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * SIZE;
  return [sx, sy];
}

export function WorldMapModal({ hud, onClose, onSetWaypoint, onFastTravel }: WorldMapModalProps) {
  const [selected, setSelected] = useState<MapLocation | null>(MAP_LOCATIONS[0]);
  const [px, py] = toSvg(hud.playerX, hud.playerZ);

  const kindColor = (k: MapLocation['kind']) => {
    if (k === 'petrol') return '#f59e0b';
    if (k === 'garage') return '#06b6d4';
    if (k === 'viewpoint') return '#22c55e';
    if (k === 'landmark') return '#a855f7';
    return '#e2e8f0';
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05080f]/90 p-3 sm:p-6">
      <div className="flex h-full max-h-[680px] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1120] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">WORLD MAP &amp; GPS</h2>
              <p className="text-xs text-slate-400">
                <span>{hud.regionName}</span>
                <span className="mx-1.5">·</span>
                <span className="font-mono">{Math.round(hud.playerX)}E, {Math.round(hud.playerZ)}S</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 overflow-hidden lg:grid-cols-3">
          {/* Interactive Map Canvas */}
          <div className="flex min-h-[320px] items-center justify-center overflow-hidden bg-[#070b14] p-3 lg:col-span-2">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              preserveAspectRatio="xMidYMid meet"
              className="aspect-square h-full max-h-[480px] w-auto max-w-full rounded-lg border border-slate-800 bg-[#0d1926]"
            >
              {/* Region Tints */}
              <rect x={0} y={0} width={SIZE} height={toSvg(0, -395)[1]} fill="rgba(226,232,240,0.14)" />
              <rect x={0} y={toSvg(0, -395)[1]} width={toSvg(-215, 0)[0]} height={toSvg(0, 45)[1] - toSvg(0, -395)[1]} fill="rgba(34,197,94,0.12)" />
              <rect x={0} y={toSvg(0, 45)[1]} width={toSvg(-205, 0)[0]} height={toSvg(0, 395)[1] - toSvg(0, 45)[1]} fill="rgba(132,204,22,0.1)" />
              <rect x={toSvg(255, 0)[0]} y={toSvg(0, -395)[1]} width={SIZE} height={toSvg(0, 395)[1] - toSvg(0, -395)[1]} fill="rgba(245,158,11,0.14)" />
              <rect x={0} y={toSvg(0, 395)[1]} width={SIZE} height={SIZE} fill="rgba(6,182,212,0.2)" />
              <rect x={0} y={toSvg(0, 560)[1]} width={SIZE} height={SIZE} fill="rgba(2,132,199,0.45)" />

              {/* Connected Roads */}
              {ROADS.map((road) => {
                const pts = road.points.map((p) => toSvg(p.x, p.z).join(',')).join(' ');
                return (
                  <polyline
                    key={road.id}
                    points={pts}
                    fill="none"
                    stroke={road.surface === 'dirt' ? '#9a7b56' : '#64748b'}
                    strokeWidth={road.width * 0.42}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}

              {/* GPS Line */}
              {hud.waypoint && (
                <line
                  x1={px}
                  y1={py}
                  x2={toSvg(hud.waypoint.x, hud.waypoint.z)[0]}
                  y2={toSvg(hud.waypoint.x, hud.waypoint.z)[1]}
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  strokeDasharray="6 5"
                />
              )}

              {/* Live AI Traffic Dots */}
              {hud.trafficDots.map((t, i) => {
                const [tx, ty] = toSvg(t.x, t.z);
                return <circle key={i} cx={tx} cy={ty} r={2} fill="#cbd5e1" opacity={0.65} />;
              })}

              {/* Location Pins */}
              {MAP_LOCATIONS.map((loc) => {
                const [lx, ly] = toSvg(loc.x, loc.z);
                const isSel = selected?.id === loc.id;
                const isWp = hud.waypoint?.name === loc.name;
                return (
                  <g
                    key={loc.id}
                    transform={`translate(${lx},${ly})`}
                    className="cursor-pointer"
                    onClick={() => setSelected(loc)}
                  >
                    {isSel && <circle r={12} fill="none" stroke="#f8fafc" strokeWidth={1.8} />}
                    {isWp && <circle r={15} fill="none" stroke="#06b6d4" strokeWidth={2} />}
                    <circle
                      r={loc.kind === 'region' ? 6 : 7}
                      fill={kindColor(loc.kind)}
                      stroke="#090d16"
                      strokeWidth={2}
                    />
                    {loc.kind !== 'landmark' && (
                      <text
                        y={-11}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={700}
                        fill={loc.kind === 'region' ? REGION_COLORS[loc.region] : '#f8fafc'}
                      >
                        {loc.kind === 'petrol' ? 'FUEL' : loc.kind === 'garage' ? 'GARAGE' : loc.name.split(' ')[0]}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Player Arrow */}
              <g transform={`translate(${px},${py}) rotate(${(-hud.playerHeading * 180) / Math.PI + 180})`}>
                <polygon points="0,-9 6,7 0,4 -6,7" fill="#ef4444" stroke="#ffffff" strokeWidth={1.5} />
              </g>
            </svg>
          </div>

          {/* Right Inspector & Quick Locations */}
          <div className="flex min-h-0 flex-col overflow-hidden border-t border-slate-800 bg-[#0d1424] lg:border-l lg:border-t-0">
            {selected && (
              <div className="border-b border-slate-800 p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  {selected.kind === 'petrol' ? (
                    <Fuel className="h-3.5 w-3.5" />
                  ) : selected.kind === 'garage' ? (
                    <Wrench className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  <span>{selected.kind}</span>
                  <span>·</span>
                  <span style={{ color: REGION_COLORS[selected.region] }}>{selected.region}</span>
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-white">{selected.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{selected.description}</p>
                {selected.fuelPrice && (
                  <p className="mt-2 font-mono text-xs text-amber-300">
                    Price: ${selected.fuelPrice.toFixed(2)} / Liter
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSetWaypoint(selected)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Set GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFastTravel(selected)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    <span>Fast Travel</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3">
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                All Destinations
              </div>
              <div className="space-y-1">
                {MAP_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelected(loc)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      selected?.id === loc.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="truncate font-medium">{loc.name}</span>
                    <span className="ml-2 shrink-0 font-mono text-[10px] uppercase" style={{ color: kindColor(loc.kind) }}>
                      {loc.kind}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {hud.waypoint && (
              <div className="border-t border-slate-800 p-3">
                <button
                  type="button"
                  onClick={() => onSetWaypoint(null)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Clear GPS Waypoint
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
