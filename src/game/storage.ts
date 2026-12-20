import {
  DEFAULT_HUD_LAYOUT,
  type BusModelId,
  type CameraView,
  type HudControlId,
  type HudLayoutConfig,
  type LiveryId,
  type PlayStyle,
  type SaveData,
  type SkyPreset,
  type UpgradeLevels,
} from './types';

const STORAGE_KEY = 'green_valley_bus_v1';
const HUD_LAYOUT_KEY = 'green_valley_bus_layout_v1';

const VALID_LIVERIES = new Set<LiveryId>(['sunset', 'emerald', 'crimson', 'royal', 'amber', 'silver']);
const VALID_CAMERAS = new Set<CameraView>(['chase', 'cockpit', 'hood', 'side', 'front', 'far', 'overview']);
const VALID_SKIES = new Set<SkyPreset>(['morning', 'golden', 'bluehour']);
const VALID_STYLES = new Set<PlayStyle>(['free', 'career', 'rush']);
const VALID_BUSES = new Set<BusModelId>(['city', 'mini', 'double', 'luxury']);

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createDefaultSave(): SaveData {
  return {
    livery: 'royal',
    cameraView: 'chase',
    skyPreset: 'morning',
    playStyle: 'career',
    muted: false,
    distanceKm: 0,
    cash: 250,
    selectedBus: 'city',
    ownedBuses: ['city'],
    upgrades: { engine: 0, brakes: 0, handling: 0 },
    tripsCompleted: 0,
  };
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const ownedRaw = Array.isArray(parsed.ownedBuses) ? parsed.ownedBuses : [];
    const ownedSet = new Set<BusModelId>(['city']);
    for (const id of ownedRaw) {
      if (VALID_BUSES.has(id as BusModelId)) ownedSet.add(id as BusModelId);
    }
    const ownedBuses = Array.from(ownedSet);
    const selectedBus =
      VALID_BUSES.has(parsed.selectedBus as BusModelId) && ownedSet.has(parsed.selectedBus as BusModelId)
        ? (parsed.selectedBus as BusModelId)
        : 'city';

    const up = parsed.upgrades as Partial<UpgradeLevels> | undefined;
    const upgrades: UpgradeLevels = {
      engine: typeof up?.engine === 'number' ? clamp(Math.floor(up.engine), 0, 3) : 0,
      brakes: typeof up?.brakes === 'number' ? clamp(Math.floor(up.brakes), 0, 3) : 0,
      handling: typeof up?.handling === 'number' ? clamp(Math.floor(up.handling), 0, 3) : 0,
    };

    return {
      livery: VALID_LIVERIES.has(parsed.livery as LiveryId) ? (parsed.livery as LiveryId) : fallback.livery,
      cameraView: VALID_CAMERAS.has(parsed.cameraView as CameraView) ? (parsed.cameraView as CameraView) : fallback.cameraView,
      skyPreset: VALID_SKIES.has(parsed.skyPreset as SkyPreset) ? (parsed.skyPreset as SkyPreset) : fallback.skyPreset,
      playStyle: VALID_STYLES.has(parsed.playStyle as PlayStyle) ? (parsed.playStyle as PlayStyle) : fallback.playStyle,
      muted: Boolean(parsed.muted),
      distanceKm: typeof parsed.distanceKm === 'number' && Number.isFinite(parsed.distanceKm) ? Math.max(0, parsed.distanceKm) : 0,
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? Math.max(0, Math.floor(parsed.cash)) : fallback.cash,
      selectedBus,
      ownedBuses,
      upgrades,
      tripsCompleted: typeof parsed.tripsCompleted === 'number' && Number.isFinite(parsed.tripsCompleted)
        ? Math.max(0, Math.floor(parsed.tripsCompleted))
        : 0,
    };
  } catch {
    return fallback;
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore sandbox storage errors
  }
}

export function cloneDefaultHudLayout(): HudLayoutConfig {
  return {
    minimap: { ...DEFAULT_HUD_LAYOUT.minimap },
    steering: { ...DEFAULT_HUD_LAYOUT.steering },
    gear: { ...DEFAULT_HUD_LAYOUT.gear },
    horn: { ...DEFAULT_HUD_LAYOUT.horn },
    reverse: { ...DEFAULT_HUD_LAYOUT.reverse },
    gas: { ...DEFAULT_HUD_LAYOUT.gas },
  };
}

export function loadHudLayout(): HudLayoutConfig {
  const fallback = cloneDefaultHudLayout();
  try {
    const raw = window.localStorage.getItem(HUD_LAYOUT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Record<HudControlId, { x?: number; y?: number; scale?: number }>>;
    const ids: HudControlId[] = ['minimap', 'steering', 'gear', 'horn', 'reverse', 'gas'];
    for (const id of ids) {
      const entry = parsed[id];
      if (!entry) continue;
      if (typeof entry.x === 'number' && Number.isFinite(entry.x)) {
        fallback[id].x = clamp(entry.x, 0.05, 0.95);
      }
      if (typeof entry.y === 'number' && Number.isFinite(entry.y)) {
        fallback[id].y = clamp(entry.y, 0.06, 0.94);
      }
      if (typeof entry.scale === 'number' && Number.isFinite(entry.scale)) {
        fallback[id].scale = clamp(entry.scale, 0.65, 1.45);
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function persistHudLayout(layout: HudLayoutConfig): void {
  try {
    window.localStorage.setItem(HUD_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // Ignore sandbox storage errors
  }
}
