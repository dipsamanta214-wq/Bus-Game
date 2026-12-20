import { Compass, Maximize2, Play, Timer, Users } from 'lucide-react';
import { PLAY_STYLES, type PlayStyle } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  playStyle: PlayStyle;
  onSelectPlayStyle: (style: PlayStyle) => void;
  onStart: () => void;
  onFullscreen: () => void;
}

export function TitleOverlay({
  playStyle,
  onSelectPlayStyle,
  onStart,
  onFullscreen,
}: TitleOverlayProps) {
  const modeIcon = (id: PlayStyle) =>
    id === 'free' ? (
      <Compass className="h-4 w-4 shrink-0" />
    ) : id === 'career' ? (
      <Users className="h-4 w-4 shrink-0" />
    ) : (
      <Timer className="h-4 w-4 shrink-0" />
    );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-6">
      <div className="flex justify-end gap-2">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onFullscreen}
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-[#101c28]/85 px-3 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-white/20 active:scale-95"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Landscape Full</span>
        </button>
      </div>

      {/* Bottom centered lockup, 3 game mode cards & Start CTA */}
      <div className="mx-auto mb-1 flex flex-col items-center gap-2.5 text-center sm:mb-4 sm:gap-3">
        <div className="flex items-center gap-3 rounded-2xl bg-[#101c28]/88 px-4 py-2.5 shadow-2xl ring-1 ring-white/20 sm:px-5 sm:py-3">
          <svg
            viewBox="0 0 64 44"
            className="h-8 w-11 shrink-0 sm:h-11 sm:w-14"
            aria-hidden="true"
          >
            <rect x="4" y="6" width="56" height="28" rx="6" fill="#2563a8" stroke="#eef4fa" strokeWidth="2.5" />
            <rect x="9" y="11" width="12" height="10" rx="2" fill="#9bd2f5" />
            <rect x="24" y="11" width="12" height="10" rx="2" fill="#9bd2f5" />
            <rect x="39" y="11" width="16" height="10" rx="2" fill="#c7e8ff" />
            <rect x="4" y="24" width="56" height="4" fill="#f8cb5e" />
            <circle cx="17" cy="35" r="5.5" fill="#18222e" stroke="#e2e8f0" strokeWidth="2" />
            <circle cx="47" cy="35" r="5.5" fill="#18222e" stroke="#e2e8f0" strokeWidth="2" />
          </svg>
          <div className="text-left">
            <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-3xl">
              Green Valley Coach
            </h1>
            <p className="text-[11px] font-medium text-sky-200/90 sm:text-xs">
              2.5km Open-World Bus Simulator
            </p>
          </div>
        </div>

        {/* 3 Game Mode Selector */}
        <div className="pointer-events-auto grid grid-cols-3 gap-2">
          {PLAY_STYLES.map((m) => {
            const active = playStyle === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectPlayStyle(m.id)}
                className={`flex flex-col items-center gap-0.5 rounded-xl border px-3 py-2 text-center shadow-lg transition-colors active:scale-95 sm:px-4 sm:py-2.5 ${
                  active
                    ? 'border-[#f8cb5e] bg-[#2563a8] text-white'
                    : 'border-white/20 bg-[#101c28]/86 text-white/85 hover:bg-[#192b3d]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  {modeIcon(m.id)}
                  <span>{m.label}</span>
                </div>
                <span className="hidden text-[10px] text-sky-100/80 sm:block">
                  {m.desc}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onStart}
          className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-[#e35d28] px-8 py-3 text-base font-extrabold tracking-wide text-white shadow-xl ring-2 ring-[#ffd3a8]/60 transition-transform hover:bg-[#f06932] active:scale-95 sm:px-10 sm:py-3.5 sm:text-lg"
        >
          <Play className="h-5 w-5 fill-current" />
          Start Driving
        </button>

        <p className="rounded-lg bg-[#0d1822]/75 px-3 py-1 text-[10px] font-medium text-white/90 sm:text-xs">
          Steering or WASD · Q/E Gears · H Horn · C Camera (7 Views)
        </p>
      </div>
    </div>
  );
}
