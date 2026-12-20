import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  MapPin,
  Maximize2,
  Move,
  Palette,
  Pause,
  RotateCcw,
  Settings,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SteeringWheelControl } from './SteeringWheelControl';
import {
  CAMERA_VIEWS,
  DRIVE_GEARS,
  HUD_CONTROL_LABELS,
  type HudControlId,
  type HudLayoutConfig,
  type HudSnapshot,
} from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  layout: HudLayoutConfig;
  editMode: boolean;
  onAttachMinimap: (canvas: HTMLCanvasElement | null) => void;
  onSteerAxis: (axis: number) => void;
  onPedal: (dir: 'up' | 'down', active: boolean) => void;
  onShiftGear: (delta: 1 | -1) => void;
  onHorn: (active: boolean) => void;
  onCycleCamera: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onFullscreen: () => void;
  onResetBus: () => void;
  onSaveLayout: (next: HudLayoutConfig) => void;
  onCancelLayout: () => void;
  onResetLayoutDefaults: () => HudLayoutConfig;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function GameHud({
  hud,
  layout,
  editMode,
  onAttachMinimap,
  onSteerAxis,
  onPedal,
  onShiftGear,
  onHorn,
  onCycleCamera,
  onOpenGarage,
  onOpenSettings,
  onPause,
  onToggleMute,
  onFullscreen,
  onResetBus,
  onSaveLayout,
  onCancelLayout,
  onResetLayoutDefaults,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const [gasActive, setGasActive] = useState(false);
  const [revActive, setRevActive] = useState(false);

  // Draft layout state for interactive drag-and-drop & resize mode
  const [draftLayout, setDraftLayout] = useState<HudLayoutConfig>(layout);
  const [selectedId, setSelectedId] = useState<HudControlId>('steering');
  const dragRef = useRef<{
    id: HudControlId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    setDraftLayout(layout);
  }, [layout, editMode]);

  useEffect(() => {
    onAttachMinimap(minimapRef.current);
    return () => onAttachMinimap(null);
  }, [onAttachMinimap]);

  const activeLayout = editMode ? draftLayout : layout;

  const startDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    const root = rootRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    const curX = activeLayout[id].x * rect.width;
    const curY = activeLayout[id].y * rect.height;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left - curX,
      offsetY: e.clientY - rect.top - curY,
    };
  };

  const moveDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (!editMode) return;
    const d = dragRef.current;
    if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
    const root = rootRef.current;
    if (!root) return;
    e.preventDefault();
    const rect = root.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left - d.offsetX) / Math.max(1, rect.width), 0.05, 0.95);
    const ny = clamp((e.clientY - rect.top - d.offsetY) / Math.max(1, rect.height), 0.07, 0.93);
    setDraftLayout((prev) => ({
      ...prev,
      [id]: { ...prev[id], x: nx, y: ny },
    }));
  };

  const endDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current && dragRef.current.id === id && dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const wrapStyle = (id: HudControlId): React.CSSProperties => {
    const p = activeLayout[id];
    return {
      left: `${(p.x * 100).toFixed(2)}%`,
      top: `${(p.y * 100).toFixed(2)}%`,
      transform: `translate(-50%, -50%) scale(${p.scale.toFixed(2)})`,
    };
  };

  const editRingClass = (id: HudControlId) =>
    editMode
      ? selectedId === id
        ? 'cursor-move rounded-2xl border-2 border-dashed border-[#f8cb5e] bg-[#f8cb5e]/15 p-1.5 shadow-2xl ring-2 ring-[#101c28]/80'
        : 'cursor-move rounded-2xl border-2 border-dashed border-white/60 bg-[#101c28]/25 p-1.5'
      : '';

  const camLabel = CAMERA_VIEWS.find((v) => v.id === hud.cameraView)?.label ?? 'Chase';
  const gearColor =
    hud.gear === 'R' ? 'text-rose-300' : hud.gear === 'N' ? 'text-slate-300' : 'text-emerald-300';

  const activeGearSpec = DRIVE_GEARS.find((g) => g.id === hud.gear) ?? DRIVE_GEARS[4];
  const gearMaxKmh = Math.round(activeGearSpec.maxSpeedMs * 3.6);

  const selectedScalePct = Math.round(draftLayout[selectedId].scale * 100);

  const mission = hud.mission;
  const isPickup = mission?.stage === 'pickup';
  const lowTime = mission?.timeLeftSec != null && mission.timeLeftSec <= 15;
  const formatTimeLeft = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}:${rem.toString().padStart(2, '0')}` : `${rem}s`;
  };

  return (
    <div
      ref={rootRef}
      className={`pointer-events-none absolute inset-0 select-none overflow-hidden ${
        editMode ? 'z-30 bg-[#0b1622]/45' : 'z-10'
      }`}
    >
      {/* Subtle alignment crosshair guides visible only in Edit Layout Mode */}
      {editMode && (
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.28) 1px, transparent 1px)',
            backgroundSize: '10% 10%',
          }}
        />
      )}

      {/* TOP-CENTER LAYOUT EDITOR TOOLBAR */}
      {editMode && (
        <div className="pointer-events-auto absolute left-1/2 top-2.5 z-40 flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#f8cb5e]/55 bg-[#101c28] px-3 py-2 text-white shadow-2xl sm:top-4 sm:gap-3 sm:px-4">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#f8cb5e]">
            <Move className="h-3.5 w-3.5" />
            <span>{HUD_CONTROL_LABELS[selectedId]}</span>
          </div>

          <div className="flex items-center gap-1.5 border-l border-white/15 pl-2">
            <span className="text-[10px] font-bold uppercase text-white/65">Size</span>
            <input
              type="range"
              min={65}
              max={145}
              step={5}
              value={selectedScalePct}
              onChange={(e) => {
                const scale = Number(e.target.value) / 100;
                setDraftLayout((prev) => ({
                  ...prev,
                  [selectedId]: { ...prev[selectedId], scale },
                }));
              }}
              className="h-1.5 w-20 cursor-pointer accent-[#f8cb5e] sm:w-24"
              aria-label="Control Size"
            />
            <span className="w-8 font-mono text-[11px] font-bold text-white">{selectedScalePct}%</span>
          </div>

          <div className="flex items-center gap-1.5 border-l border-white/15 pl-2">
            <button
              type="button"
              onClick={() => setDraftLayout(onResetLayoutDefaults())}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 active:scale-95"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
            <button
              type="button"
              onClick={onCancelLayout}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/90 hover:bg-white/20 active:scale-95"
            >
              <X className="h-3 w-3" />
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSaveLayout(draftLayout)}
              className="flex items-center gap-1 rounded-lg bg-[#e35d28] px-3 py-1.5 text-[11px] font-extrabold text-white shadow hover:bg-[#f06932] active:scale-95"
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
              Save
            </button>
          </div>
        </div>
      )}

      {/* TOP-RIGHT UTILITY BAR (hidden during layout drag so screen stays spacious) */}
      {!editMode && (
        <div className="pointer-events-auto absolute right-2.5 top-2.5 flex items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
          <button
            type="button"
            onClick={onCycleCamera}
            className="flex items-center gap-1.5 rounded-xl bg-[#2563a8] px-2.5 py-2 text-xs font-bold text-white shadow-lg ring-1 ring-white/25 active:scale-95 sm:px-3"
            title="Change Camera View (C)"
          >
            <Camera className="h-4 w-4" />
            <span>{camLabel}</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center gap-1.5 rounded-xl bg-[#101c28]/88 px-2.5 py-2 text-xs font-bold text-white shadow-lg ring-1 ring-white/20 active:scale-95 sm:px-3"
            title="Bus Garage & Shop (B)"
          >
            <Palette className="h-4 w-4 text-[#f8cb5e]" />
            <span className="hidden sm:inline">Garage</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl bg-[#101c28]/88 p-2 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
            title="Settings & Control Positions"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4 text-sky-200" />
          </button>
          <button
            type="button"
            onClick={onResetBus}
            className="rounded-xl bg-[#101c28]/88 p-2 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
            title="Reset Bus to Road (R)"
            aria-label="Reset Bus"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onFullscreen}
            className="hidden rounded-xl bg-[#101c28]/88 p-2 text-white shadow-lg ring-1 ring-white/20 active:scale-95 sm:flex"
            title="Fullscreen Landscape"
            aria-label="Fullscreen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="rounded-xl bg-[#101c28]/88 p-2 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
            title="Toggle Sound (M)"
            aria-label="Toggle Mute"
          >
            {hud.muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            className="rounded-xl bg-[#101c28]/88 p-2 text-white shadow-lg ring-1 ring-white/20 active:scale-95"
            title="Pause (P / Esc)"
            aria-label="Pause"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TOP-CENTER MISSION COMPASS PILL & TOAST */}
      {!editMode && (mission || hud.toastText) && (
        <div className="pointer-events-none absolute left-1/2 top-[54px] z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 lg:top-3">
          {mission && (
            <div className="overflow-hidden rounded-2xl border border-white/20 bg-[#101c28]/92 px-2.5 py-1.5 text-white shadow-xl sm:px-3">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                    isPickup
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                      : 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                  }`}
                >
                  <ArrowUp
                    className="h-4 w-4 stroke-[2.75]"
                    style={{ transform: `rotate(${Math.round(mission.bearingDeg)}deg)` }}
                  />
                </div>

                <div className="flex min-w-0 flex-col leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-1 py-px text-[9px] font-black tracking-wider ${
                        isPickup
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : 'bg-amber-500/25 text-amber-300'
                      }`}
                    >
                      {isPickup ? 'PICKUP' : 'DROP'}
                    </span>
                    <span className="max-w-[110px] truncate text-xs font-extrabold text-white sm:max-w-[155px]">
                      {mission.targetName}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[10px] font-bold text-slate-200 sm:text-[11px]">
                    <span className="font-mono text-white">{mission.distanceM}m</span>
                    <span className="flex items-center gap-0.5 text-sky-200">
                      <Users className="h-3 w-3" />
                      {mission.passengers}
                    </span>
                    <span className="font-mono text-emerald-300">${mission.fare}</span>
                    {mission.timeLeftSec !== null && (
                      <span
                        className={`flex items-center gap-0.5 font-mono font-black ${
                          lowTime ? 'text-rose-400' : 'text-amber-200'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {formatTimeLeft(mission.timeLeftSec)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {mission.progress > 0 && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full transition-all duration-75 ${
                      isPickup ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.round(mission.progress * 100))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {hud.toastText && (
            <div className="rounded-xl border border-[#f8cb5e]/50 bg-[#101c28]/95 px-3 py-1 text-center text-[11px] font-extrabold text-[#f8cb5e] shadow-xl sm:text-xs">
              {hud.toastText}
            </div>
          )}
        </div>
      )}

      {/* 1. MOVABLE: Minimap + Area / Speed / Gear */}
      <div
        style={wrapStyle('minimap')}
        onPointerDown={(e) => startDrag('minimap', e)}
        onPointerMove={(e) => moveDrag('minimap', e)}
        onPointerUp={(e) => endDrag('minimap', e)}
        onPointerCancel={(e) => endDrag('minimap', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('minimap')}`}
      >
        <div className={`flex items-start gap-2 ${editMode ? 'pointer-events-none' : ''}`}>
          <div className="overflow-hidden rounded-xl border-2 border-white/30 bg-[#101c28] shadow-xl">
            <canvas
              ref={minimapRef}
              width={116}
              height={116}
              className="block h-[76px] w-[76px] sm:h-[104px] sm:w-[104px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 rounded-xl bg-[#101c28]/88 px-2 py-1 text-[11px] font-bold text-white shadow-lg ring-1 ring-white/15 sm:px-2.5 sm:text-xs">
              <MapPin className="h-3 w-3 shrink-0 text-[#f8cb5e]" />
              <span className="max-w-[110px] truncate sm:max-w-[145px]">{hud.areaName}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-[#101c28]/84 px-2 py-1 text-[11px] font-semibold text-sky-100 ring-1 ring-white/15">
              <span className={`font-black ${gearColor}`}>G:{hud.gear}</span>
              <span className="font-mono text-sm font-black text-white">{hud.speedKmh}</span>
              <span className="text-[9px] text-white/70">km/h</span>
              <span className="mx-0.5 h-3 w-px bg-white/25" />
              <span className="font-mono text-[10px] text-amber-200">{hud.distanceKm.toFixed(1)}</span>
            </div>
            <div className="flex w-fit items-center gap-1 rounded-xl bg-[#101c28]/88 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300 shadow-lg ring-1 ring-emerald-400/30 sm:text-xs">
              <DollarSign className="h-3 w-3 stroke-[2.75]" />
              <span className="font-mono">{hud.cash.toLocaleString()}</span>
            </div>
          </div>
        </div>
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Map & Speed
          </span>
        )}
      </div>

      {/* 2. MOVABLE: Rotatable 3-Spoke Steering Wheel */}
      <div
        style={wrapStyle('steering')}
        onPointerDown={(e) => startDrag('steering', e)}
        onPointerMove={(e) => moveDrag('steering', e)}
        onPointerUp={(e) => endDrag('steering', e)}
        onPointerCancel={(e) => endDrag('steering', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('steering')}`}
      >
        <SteeringWheelControl onSteerAxis={onSteerAxis} disabled={editMode} />
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Steering
          </span>
        )}
      </div>

      {/* 3. MOVABLE: Compact Mini Gear Shifter (+ / Gear / -) */}
      <div
        style={wrapStyle('gear')}
        onPointerDown={(e) => startDrag('gear', e)}
        onPointerMove={(e) => moveDrag('gear', e)}
        onPointerUp={(e) => endDrag('gear', e)}
        onPointerCancel={(e) => endDrag('gear', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('gear')}`}
      >
        <div
          className={`flex flex-col items-center gap-0.5 rounded-xl border border-white/25 bg-[#101c28]/88 p-1 shadow-xl ${
            editMode ? 'pointer-events-none' : ''
          }`}
          title={`Gear ${hud.gear} (${hud.gear === 'N' ? 'Coast' : `${gearMaxKmh} km/h max`}) · Q/E`}
        >
          <button
            type="button"
            onClick={() => onShiftGear(1)}
            className="flex h-6 w-8 items-center justify-center rounded-lg bg-white/12 text-white hover:bg-white/20 active:scale-90"
            aria-label="Shift Gear Up"
          >
            <ChevronUp className="h-3.5 w-3.5 stroke-[3]" />
          </button>

          <span className={`font-mono text-sm font-black leading-tight ${gearColor}`}>
            {hud.gear}
          </span>

          <button
            type="button"
            onClick={() => onShiftGear(-1)}
            className="flex h-6 w-8 items-center justify-center rounded-lg bg-white/12 text-white hover:bg-white/20 active:scale-90"
            aria-label="Shift Gear Down"
          >
            <ChevronDown className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        </div>
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Gear
          </span>
        )}
      </div>

      {/* 4. MOVABLE: Dual-Tone Air Horn Button */}
      <div
        style={wrapStyle('horn')}
        onPointerDown={(e) => startDrag('horn', e)}
        onPointerMove={(e) => moveDrag('horn', e)}
        onPointerUp={(e) => endDrag('horn', e)}
        onPointerCancel={(e) => endDrag('horn', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('horn')}`}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            onHorn(true);
          }}
          onPointerUp={() => {
            if (!editMode) onHorn(false);
          }}
          onPointerCancel={() => {
            if (!editMode) onHorn(false);
          }}
          onPointerLeave={() => {
            if (!editMode) onHorn(false);
          }}
          onLostPointerCapture={() => {
            if (!editMode) onHorn(false);
          }}
          className={`flex h-16 w-16 touch-none flex-col items-center justify-center gap-0.5 rounded-full border-2 font-black shadow-xl transition-transform sm:h-[74px] sm:w-[74px] ${
            editMode ? 'pointer-events-none' : ''
          } ${
            hud.hornActive
              ? 'scale-95 border-amber-200 bg-[#f59e0b] text-[#101c28]'
              : 'border-amber-300/70 bg-[#e0a224] text-[#101c28]'
          }`}
          title="Air Horn (Hold or press H)"
          aria-label="Air Horn"
        >
          <Volume2 className="h-6 w-6 stroke-[2.5]" />
          <span className="text-[10px] tracking-wider">HORN</span>
        </button>
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Horn
          </span>
        )}
      </div>

      {/* 4. MOVABLE: Brake / Reverse Pedal */}
      <div
        style={wrapStyle('reverse')}
        onPointerDown={(e) => startDrag('reverse', e)}
        onPointerMove={(e) => moveDrag('reverse', e)}
        onPointerUp={(e) => endDrag('reverse', e)}
        onPointerCancel={(e) => endDrag('reverse', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('reverse')}`}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setRevActive(true);
            onPedal('down', true);
          }}
          onPointerUp={() => {
            if (editMode) return;
            setRevActive(false);
            onPedal('down', false);
          }}
          onPointerCancel={() => {
            if (editMode) return;
            setRevActive(false);
            onPedal('down', false);
          }}
          onLostPointerCapture={() => {
            if (editMode) return;
            setRevActive(false);
            onPedal('down', false);
          }}
          className={`flex h-[84px] w-[62px] touch-none flex-col items-center justify-center gap-1 rounded-2xl border-2 font-black shadow-xl transition-transform sm:h-[98px] sm:w-[72px] ${
            editMode ? 'pointer-events-none' : ''
          } ${
            revActive
              ? 'scale-95 border-rose-200 bg-[#c9343b] text-white'
              : 'border-white/30 bg-[#1e293b]/90 text-rose-200'
          }`}
          aria-label="Brake or Reverse"
        >
          <div className="flex w-7 flex-col gap-1">
            <span className="h-1 rounded bg-current opacity-80" />
            <span className="h-1 rounded bg-current opacity-80" />
            <span className="h-1 rounded bg-current opacity-80" />
          </div>
          <span className="mt-1 text-[10px] tracking-wider">REV</span>
        </button>
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Rev
          </span>
        )}
      </div>

      {/* 5. MOVABLE: Gas / Drive Pedal */}
      <div
        style={wrapStyle('gas')}
        onPointerDown={(e) => startDrag('gas', e)}
        onPointerMove={(e) => moveDrag('gas', e)}
        onPointerUp={(e) => endDrag('gas', e)}
        onPointerCancel={(e) => endDrag('gas', e)}
        className={`pointer-events-auto absolute touch-none ${editRingClass('gas')}`}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setGasActive(true);
            onPedal('up', true);
          }}
          onPointerUp={() => {
            if (editMode) return;
            setGasActive(false);
            onPedal('up', false);
          }}
          onPointerCancel={() => {
            if (editMode) return;
            setGasActive(false);
            onPedal('up', false);
          }}
          onLostPointerCapture={() => {
            if (editMode) return;
            setGasActive(false);
            onPedal('up', false);
          }}
          className={`flex h-[104px] w-[70px] touch-none flex-col items-center justify-center gap-1.5 rounded-2xl border-2 font-black shadow-xl transition-transform sm:h-[120px] sm:w-[82px] ${
            editMode ? 'pointer-events-none' : ''
          } ${
            gasActive
              ? 'scale-95 border-emerald-200 bg-[#24915d] text-white'
              : 'border-emerald-300/60 bg-[#1c6b48]/92 text-emerald-50'
          }`}
          aria-label="Accelerate"
        >
          <div className="flex w-8 flex-col gap-1.5">
            <span className="h-1.5 rounded bg-current opacity-85" />
            <span className="h-1.5 rounded bg-current opacity-85" />
            <span className="h-1.5 rounded bg-current opacity-85" />
            <span className="h-1.5 rounded bg-current opacity-85" />
          </div>
          <span className="text-xs tracking-wider">GAS</span>
        </button>
        {editMode && (
          <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#101c28] px-1.5 py-0.5 text-[10px] font-bold text-[#f8cb5e]">
            Gas
          </span>
        )}
      </div>
    </div>
  );
}
