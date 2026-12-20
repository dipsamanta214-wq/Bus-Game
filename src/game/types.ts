export type GameMode = 'title' | 'playing' | 'paused' | 'garage' | 'settings' | 'layout';

export type PlayStyle = 'free' | 'career' | 'rush';

export type CameraView = 'chase' | 'cockpit' | 'hood' | 'side' | 'front' | 'far' | 'overview';

export type LiveryId = 'sunset' | 'emerald' | 'crimson' | 'royal' | 'amber' | 'silver';

export type SkyPreset = 'morning' | 'golden' | 'bluehour';

export type BusModelId = 'city' | 'mini' | 'double' | 'luxury';

export type UpgradeKey = 'engine' | 'brakes' | 'handling';

export type HudControlId = 'steering' | 'horn' | 'gas' | 'reverse' | 'minimap' | 'gear';

export type DriveGear = 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6' | '7';

export interface PlayStyleDef {
  id: PlayStyle;
  label: string;
  desc: string;
}

export const PLAY_STYLES: PlayStyleDef[] = [
  { id: 'free', label: 'Free Drive', desc: 'Open map, no timer' },
  { id: 'career', label: 'Passenger Job', desc: 'Pickup, drop & earn $' },
  { id: 'rush', label: 'Express Rush', desc: 'Beat timer for bonus $' },
];

export interface BusModelDef {
  id: BusModelId;
  name: string;
  price: number;
  speedMult: number;
  accelMult: number;
  turnMult: number;
  payoutMult: number;
  seats: number;
}

export const BUS_MODELS: BusModelDef[] = [
  {
    id: 'city',
    name: 'Metro Coach',
    price: 0,
    speedMult: 1.0,
    accelMult: 1.0,
    turnMult: 1.0,
    payoutMult: 1.0,
    seats: 36,
  },
  {
    id: 'mini',
    name: 'Valley Shuttle',
    price: 600,
    speedMult: 1.06,
    accelMult: 1.24,
    turnMult: 1.22,
    payoutMult: 1.15,
    seats: 22,
  },
  {
    id: 'double',
    name: 'Skyline Double',
    price: 1600,
    speedMult: 0.98,
    accelMult: 0.95,
    turnMult: 0.92,
    payoutMult: 1.55,
    seats: 68,
  },
  {
    id: 'luxury',
    name: 'Royal Express',
    price: 3200,
    speedMult: 1.18,
    accelMult: 1.28,
    turnMult: 1.12,
    payoutMult: 1.85,
    seats: 48,
  },
];

export interface UpgradeDef {
  key: UpgradeKey;
  label: string;
  desc: string;
  costs: [number, number, number];
}

export const UPGRADES: UpgradeDef[] = [
  { key: 'engine', label: 'Engine Power', desc: '+Top speed & accel', costs: [250, 550, 1000] },
  { key: 'brakes', label: 'Brakes & Susp.', desc: '+Stopping & stability', costs: [200, 450, 850] },
  { key: 'handling', label: 'Steering & Grip', desc: '+Turn speed & off-road', costs: [200, 450, 850] },
];

export interface GearSpec {
  id: DriveGear;
  label: string;
  maxSpeedMs: number;
  accel: number;
}

export const DRIVE_GEARS: GearSpec[] = [
  { id: 'R', label: 'R', maxSpeedMs: 7.8, accel: 9.5 },
  { id: 'N', label: 'N', maxSpeedMs: 0, accel: 0 },
  { id: '1', label: '1', maxSpeedMs: 6.2, accel: 15.5 },
  { id: '2', label: '2', maxSpeedMs: 11.7, accel: 13.8 },
  { id: '3', label: '3', maxSpeedMs: 18.1, accel: 12.2 },
  { id: '4', label: '4', maxSpeedMs: 25.6, accel: 10.6 },
  { id: '5', label: '5', maxSpeedMs: 34.7, accel: 9.2 },
  { id: '6', label: '6', maxSpeedMs: 45.8, accel: 8.6 },
  { id: '7', label: '7', maxSpeedMs: 58.3, accel: 8.2 },
];

export interface ControlPlacement {
  x: number;
  y: number;
  scale: number;
}

export type HudLayoutConfig = Record<HudControlId, ControlPlacement>;

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  steering: 'Steering Wheel',
  horn: 'Air Horn',
  gas: 'Gas Pedal',
  reverse: 'Brake / Rev',
  minimap: 'Map & Speed',
  gear: 'Gear Shifter',
};

export const DEFAULT_HUD_LAYOUT: HudLayoutConfig = {
  minimap: { x: 0.17, y: 0.16, scale: 1.0 },
  steering: { x: 0.13, y: 0.74, scale: 1.0 },
  gear: { x: 0.59, y: 0.79, scale: 1.0 },
  horn: { x: 0.68, y: 0.80, scale: 0.95 },
  reverse: { x: 0.79, y: 0.77, scale: 0.95 },
  gas: { x: 0.91, y: 0.74, scale: 1.0 },
};

export interface LiveryDef {
  id: LiveryId;
  label: string;
  bodyHex: string;
  stripeHex: string;
}

export const CAMERA_VIEWS: { id: CameraView; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'cockpit', label: 'Cab' },
  { id: 'hood', label: 'Hood' },
  { id: 'side', label: 'Side' },
  { id: 'front', label: 'Front' },
  { id: 'far', label: 'Wide' },
  { id: 'overview', label: 'Sky' },
];

export const SKY_PRESETS: { id: SkyPreset; label: string }[] = [
  { id: 'morning', label: 'Day' },
  { id: 'golden', label: 'Sunset' },
  { id: 'bluehour', label: 'Evening' },
];

export const LIVERIES: LiveryDef[] = [
  { id: 'sunset', label: 'Express Orange', bodyHex: '#e35d28', stripeHex: '#f8cb5e' },
  { id: 'royal', label: 'Metro Blue', bodyHex: '#2563a8', stripeHex: '#eef4fa' },
  { id: 'emerald', label: 'Valley Green', bodyHex: '#277352', stripeHex: '#f3d06b' },
  { id: 'crimson', label: 'City Red', bodyHex: '#b92e36', stripeHex: '#f5ede0' },
  { id: 'amber', label: 'School Gold', bodyHex: '#e0a224', stripeHex: '#242d38' },
  { id: 'silver', label: 'Coach Silver', bodyHex: '#cbd5e0', stripeHex: '#1f4f85' },
];

export interface UpgradeLevels {
  engine: number;
  brakes: number;
  handling: number;
}

export interface SaveData {
  livery: LiveryId;
  cameraView: CameraView;
  skyPreset: SkyPreset;
  playStyle: PlayStyle;
  muted: boolean;
  distanceKm: number;
  cash: number;
  selectedBus: BusModelId;
  ownedBuses: BusModelId[];
  upgrades: UpgradeLevels;
  tripsCompleted: number;
}

export interface MissionSnapshot {
  stage: 'pickup' | 'dropoff';
  targetName: string;
  distanceM: number;
  bearingDeg: number; // angle relative to bus forward (-180..180)
  passengers: number;
  fare: number;
  progress: number; // 0..1 boarding/dropoff bar
  timeLeftSec: number | null; // non-null in Express Rush mode
  streak: number;
}

export interface HudSnapshot {
  mode: GameMode;
  playStyle: PlayStyle;
  speedKmh: number;
  gear: DriveGear;
  distanceKm: number;
  areaName: string;
  cameraView: CameraView;
  skyPreset: SkyPreset;
  livery: LiveryId;
  muted: boolean;
  hornActive: boolean;
  hasMovedOnce: boolean;
  cash: number;
  selectedBus: BusModelId;
  ownedBuses: BusModelId[];
  upgrades: UpgradeLevels;
  tripsCompleted: number;
  mission: MissionSnapshot | null;
  toastText: string | null;
  webglError: string | null;
}
