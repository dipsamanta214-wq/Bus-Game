/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { TitleOverlay } from './components/TitleOverlay';
import { BusSimEngine } from './game/engine';
import { cloneDefaultHudLayout, loadHudLayout, persistHudLayout } from './game/storage';
import type { HudLayoutConfig, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  playStyle: 'career',
  speedKmh: 0,
  gear: '3',
  distanceKm: 0,
  areaName: 'Green Valley',
  cameraView: 'chase',
  skyPreset: 'morning',
  livery: 'royal',
  muted: false,
  hornActive: false,
  hasMovedOnce: false,
  cash: 250,
  selectedBus: 'city',
  ownedBuses: ['city'],
  upgrades: { engine: 0, brakes: 0, handling: 0 },
  tripsCompleted: 0,
  mission: null,
  toastText: null,
  webglError: null,
};

async function enterLandscapeFullscreen(): Promise<void> {
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
      await docEl.requestFullscreen();
    }
  } catch {
    // Fullscreen may be blocked inside embedded frames
  }
  try {
    const orient = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock is only supported on some mobile browsers
  }
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BusSimEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [hudLayout, setHudLayout] = useState<HudLayoutConfig>(() => loadHudLayout());
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [rotateDismissed, setRotateDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitPhone(portrait);
      if (!portrait) setRotateDismissed(false);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new BusSimEngine(el, setHud);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleAttachMinimap = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.attachMinimap(canvas);
  }, []);

  const handleStart = useCallback(() => {
    void enterLandscapeFullscreen();
    engineRef.current?.startDriving();
  }, []);

  const handleFullscreen = useCallback(() => {
    void enterLandscapeFullscreen();
  }, []);

  const handleSaveLayout = useCallback((next: HudLayoutConfig) => {
    setHudLayout(next);
    persistHudLayout(next);
    engineRef.current?.setMode('playing');
  }, []);

  const handleResetLayoutDefaults = useCallback((): HudLayoutConfig => {
    const defaults = cloneDefaultHudLayout();
    setHudLayout(defaults);
    persistHudLayout(defaults);
    return defaults;
  }, []);

  if (hud.webglError) {
    return (
      <div className="flex h-[100dvh] w-screen items-center justify-center bg-[#101c28] p-6 text-center text-white">
        <div className="max-w-md rounded-2xl border border-white/20 bg-[#172838] p-6 shadow-2xl">
          <h1 className="mb-2 text-xl font-extrabold">3D View Unavailable</h1>
          <p className="text-sm text-sky-100/80">{hud.webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#7bb8ed] select-none touch-none">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <OfflineIndicator />

      {hud.mode === 'title' && (
        <TitleOverlay
          playStyle={hud.playStyle}
          onSelectPlayStyle={(style) => engineRef.current?.setPlayStyle(style)}
          onStart={handleStart}
          onFullscreen={handleFullscreen}
        />
      )}

      {(hud.mode === 'playing' || hud.mode === 'layout') && (
        <GameHud
          hud={hud}
          layout={hudLayout}
          editMode={hud.mode === 'layout'}
          onAttachMinimap={handleAttachMinimap}
          onSteerAxis={(axis) => engineRef.current?.setSteerAxis(axis)}
          onPedal={(dir, active) => engineRef.current?.setPedal(dir, active)}
          onShiftGear={(delta) => engineRef.current?.shiftGear(delta)}
          onHorn={(active) => engineRef.current?.setHorn(active)}
          onCycleCamera={() => engineRef.current?.cycleCameraView()}
          onOpenGarage={() => engineRef.current?.setMode('garage')}
          onOpenSettings={() => engineRef.current?.setMode('settings')}
          onPause={() => engineRef.current?.setMode('paused')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onFullscreen={handleFullscreen}
          onResetBus={() => engineRef.current?.resetBusPosition(true)}
          onSaveLayout={handleSaveLayout}
          onCancelLayout={() => engineRef.current?.setMode('playing')}
          onResetLayoutDefaults={handleResetLayoutDefaults}
        />
      )}

      {hud.mode === 'settings' && (
        <SettingsModal
          cameraView={hud.cameraView}
          skyPreset={hud.skyPreset}
          muted={hud.muted}
          onSelectCamera={(view) => engineRef.current?.setCameraView(view)}
          onSelectSky={(preset) => engineRef.current?.setSkyPreset(preset)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenLayoutEditor={() => engineRef.current?.setMode('layout')}
          onResetLayout={handleResetLayoutDefaults}
          onClose={() => engineRef.current?.setMode('playing')}
        />
      )}

      {hud.mode === 'garage' && (
        <ShopModal
          cash={hud.cash}
          selectedBus={hud.selectedBus}
          ownedBuses={hud.ownedBuses}
          upgrades={hud.upgrades}
          livery={hud.livery}
          skyPreset={hud.skyPreset}
          tripsCompleted={hud.tripsCompleted}
          toastText={hud.toastText}
          onBuyOrSelectBus={(id) => engineRef.current?.buyOrSelectBus(id)}
          onBuyUpgrade={(key) => engineRef.current?.buyUpgrade(key)}
          onSelectLivery={(id) => engineRef.current?.selectLivery(id)}
          onSelectSky={(preset) => engineRef.current?.setSkyPreset(preset)}
          onClose={() => engineRef.current?.setMode('playing')}
        />
      )}

      {hud.mode === 'paused' && (
        <PauseModal
          playStyle={hud.playStyle}
          cameraView={hud.cameraView}
          skyPreset={hud.skyPreset}
          muted={hud.muted}
          onResume={() => engineRef.current?.setMode('playing')}
          onSelectPlayStyle={(style) => engineRef.current?.setPlayStyle(style)}
          onOpenGarage={() => engineRef.current?.setMode('garage')}
          onOpenSettings={() => engineRef.current?.setMode('settings')}
          onSelectCamera={(view) => engineRef.current?.setCameraView(view)}
          onSelectSky={(preset) => engineRef.current?.setSkyPreset(preset)}
          onResetBus={() => engineRef.current?.resetBusPosition(true)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {isPortraitPhone && !rotateDismissed && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#09121b]/88 p-6 text-center text-white">
          <div className="flex max-w-xs flex-col items-center gap-3 rounded-2xl border border-white/20 bg-[#101c28] p-6 shadow-2xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2563a8] text-white shadow-lg">
              <RotateCw className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-extrabold">Rotate Phone to Landscape</h2>
            <p className="text-xs leading-relaxed text-sky-100/80">
              Hold your phone sideways for full bus steering wheel, mirrors, and wide road view.
            </p>
            <button
              type="button"
              onClick={() => {
                void enterLandscapeFullscreen();
                setRotateDismissed(true);
              }}
              className="mt-1 w-full rounded-xl bg-[#e35d28] py-2.5 text-sm font-extrabold text-white active:scale-95"
            >
              Lock Landscape & Play
            </button>
            <button
              type="button"
              onClick={() => setRotateDismissed(true)}
              className="text-xs font-semibold text-white/65 underline"
            >
              Continue anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
