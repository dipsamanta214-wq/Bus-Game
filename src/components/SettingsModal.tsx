import { Camera, Moon, Move, RotateCcw, Sun, Sunset, Volume2, VolumeX, X } from 'lucide-react';
import { CAMERA_VIEWS, SKY_PRESETS, type CameraView, type SkyPreset } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  cameraView: CameraView;
  skyPreset: SkyPreset;
  muted: boolean;
  onSelectCamera: (view: CameraView) => void;
  onSelectSky: (preset: SkyPreset) => void;
  onToggleMute: () => void;
  onOpenLayoutEditor: () => void;
  onResetLayout: () => void;
  onClose: () => void;
}

export function SettingsModal({
  cameraView,
  skyPreset,
  muted,
  onSelectCamera,
  onSelectSky,
  onToggleMute,
  onOpenLayoutEditor,
  onResetLayout,
  onClose,
}: SettingsModalProps) {
  const skyIcon = (id: SkyPreset) =>
    id === 'morning' ? (
      <Sun className="h-3.5 w-3.5 text-amber-300" />
    ) : id === 'golden' ? (
      <Sunset className="h-3.5 w-3.5 text-orange-300" />
    ) : (
      <Moon className="h-3.5 w-3.5 text-sky-300" />
    );

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#09121b]/68 p-3 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/20 bg-[#101c28] p-4 text-white shadow-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Settings</h2>
            <p className="text-xs text-sky-200/80">Controls, camera, sound & button layout</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20 active:scale-95"
            aria-label="Close Settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Highlighted option: Adjust Control Positions */}
        <div className="mb-4 rounded-xl border border-[#f8cb5e]/45 bg-[#17283b] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">Control Layout</h3>
              <p className="text-[11px] text-sky-100/75">
                Drag steering, pedals, horn & map anywhere and resize them.
              </p>
            </div>
            <Move className="h-5 w-5 shrink-0 text-[#f8cb5e]" />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onOpenLayoutEditor}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#e35d28] py-2.5 text-xs font-extrabold text-white shadow-md hover:bg-[#f06932] active:scale-95 sm:text-sm"
            >
              <Move className="h-4 w-4" />
              Adjust Control Positions
            </button>
            <button
              type="button"
              onClick={onResetLayout}
              className="flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 active:scale-95"
              title="Reset all controls to default positions"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Camera View */}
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

        {/* Time of Day */}
        <div className="mb-3">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
            Time of Day
          </p>
          <div className="grid grid-cols-3 gap-2">
            {SKY_PRESETS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectSky(s.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold active:scale-95 ${
                  skyPreset === s.id
                    ? 'border-[#f8cb5e] bg-white/20 text-white'
                    : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                }`}
              >
                {skyIcon(s.id)}
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Audio toggle + Done */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleMute}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold hover:bg-white/15 active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
            <span>{muted ? 'Sound Off' : 'Sound On'}</span>
          </button>
          <PWAInstallButton compact className="py-2.5" />
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-[#2563a8] py-2.5 text-xs font-extrabold text-white hover:bg-[#2f74c2] active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
