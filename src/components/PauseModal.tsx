import { Camera, Palette, Play, RotateCcw, Settings, Volume2, VolumeX } from 'lucide-react';
import {
  CAMERA_VIEWS,
  PLAY_STYLES,
  SKY_PRESETS,
  type CameraView,
  type PlayStyle,
  type SkyPreset,
} from '../game/types';

interface PauseModalProps {
  playStyle: PlayStyle;
  cameraView: CameraView;
  skyPreset: SkyPreset;
  muted: boolean;
  onResume: () => void;
  onSelectPlayStyle: (style: PlayStyle) => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onSelectCamera: (view: CameraView) => void;
  onSelectSky: (preset: SkyPreset) => void;
  onResetBus: () => void;
  onToggleMute: () => void;
}

export function PauseModal({
  playStyle,
  cameraView,
  skyPreset,
  muted,
  onResume,
  onSelectPlayStyle,
  onOpenGarage,
  onOpenSettings,
  onSelectCamera,
  onSelectSky,
  onResetBus,
  onToggleMute,
}: PauseModalProps) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#09121b]/65 p-3">
      <div className="w-full max-w-sm rounded-2xl border border-white/20 bg-[#101c28] p-4 text-white shadow-2xl sm:p-5">
        <h2 className="mb-3 text-center text-xl font-extrabold tracking-tight">Paused</h2>

        <button
          type="button"
          onClick={onResume}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#e35d28] py-2.5 text-sm font-extrabold text-white shadow-lg hover:bg-[#f06932] active:scale-95"
        >
          <Play className="h-4 w-4 fill-current" />
          Resume Driving
        </button>

        {/* Game Mode Switcher */}
        <div className="mb-3">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
            Game Mode
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {PLAY_STYLES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectPlayStyle(m.id)}
                className={`rounded-xl border py-1.5 text-[11px] font-bold active:scale-95 ${
                  playStyle === m.id
                    ? 'border-[#f8cb5e] bg-[#2563a8] text-white'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Camera View Switcher */}
        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
            <Camera className="h-3.5 w-3.5" />
            <span>Camera View</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {CAMERA_VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectCamera(v.id)}
                className={`rounded-xl border py-2 text-[11px] font-bold active:scale-95 ${
                  cameraView === v.id
                    ? 'border-[#f8cb5e] bg-[#2563a8] text-white'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sky Time */}
        <div className="mb-3">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
            Lighting
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {SKY_PRESETS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSky(s.id)}
                className={`rounded-xl border py-1.5 text-xs font-bold active:scale-95 ${
                  skyPreset === s.id
                    ? 'border-[#f8cb5e] bg-white/20 text-white'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#f8cb5e]/45 bg-[#1a3048] py-2 text-xs font-bold text-white hover:bg-[#23405f] active:scale-95"
          >
            <Settings className="h-3.5 w-3.5 text-[#f8cb5e]" />
            <span>Settings & Layout</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold hover:bg-white/15 active:scale-95"
          >
            <Palette className="h-3.5 w-3.5 text-[#f8cb5e]" />
            <span>Shop & Garage</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onResetBus();
              onResume();
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold hover:bg-white/15 active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Bus</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold hover:bg-white/15 active:scale-95"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>{muted ? 'Muted' : 'Sound'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
