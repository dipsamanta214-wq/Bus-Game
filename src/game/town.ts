// Massive Green Valley Open-World Layout (2500x2500m — 5x more area again!)
// Wide expressways, 5 steel-arch river bridges, 5 scenic lakes/ponds (strictly clear of roads),
// multiple downtown districts, suburbs, roundabout plaza, bus stops, and 1,800+ instanced trees.

export const WORLD_SIZE = 2500;
export const WORLD_HALF = WORLD_SIZE / 2;
export const ROAD_TEX_RES = 2048;

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface RectCollider {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface TowerDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  bodyColor: string;
  glassColor: string;
  accentColor: string;
  hasAwning?: boolean;
}

export interface HouseDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  wallColor: string;
  roofColor: string;
  hasGarage?: boolean;
}

export interface BridgeDef {
  z: number;
  centerX: number;
  width: number;
  length: number;
}

export interface PondDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  name: string;
}

export interface TreeDef {
  x: number;
  z: number;
  scale: number;
  rot: number;
  tint: number;
  kind: 'oak' | 'pine';
}

export interface LampDef {
  x: number;
  z: number;
}

export interface RockDef {
  x: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rot: number;
}

export interface BusStopDef {
  x: number;
  z: number;
  rotY: number;
  name: string;
}

export interface ValleyLayout {
  towers: TowerDef[];
  houses: HouseDef[];
  bridges: BridgeDef[];
  trees: TreeDef[];
  lamps: LampDef[];
  rocks: RockDef[];
  busStops: BusStopDef[];
  circleColliders: CircleCollider[];
  rectColliders: RectCollider[];
  ponds: PondDef[];
  roundabout: { x: number; z: number; outerR: number; innerR: number };
  spawn: { x: number; z: number; heading: number };
}

// Graceful winding river flowing North -> South through the East-Central 2.5km valley
export function riverCenterX(z: number): number {
  return 175 + Math.sin(z * 0.0038) * 140;
}

export const RIVER_HALF_WIDTH = 20.0;
export const RIVER_BANK_HALF = 26.5;

// 5 huge highway bridges spanning cleanly across the river
export const BRIDGE_ZS = [-900, -480, 0, 480, 900];
export const BRIDGE_WIDTH = 22.0; // extra-wide 4-lane expressway bridge
export const BRIDGE_HALF_LEN = RIVER_HALF_WIDTH + 22.0; // extends well onto flat solid road

// 5 Scenic Lakes / Ponds — placed strictly clear of ALL highway edges so sand never touches roads!
export const PONDS: PondDef[] = [
  { x: 465, z: -240, rx: 52, rz: 36, name: 'Lily Pond Park' },
  { x: 830, z: 690, rx: 64, rz: 44, name: 'Emerald Lake' },
  { x: -840, z: -690, rx: 54, rz: 38, name: 'West Meadow Pond' },
  { x: 455, z: -700, rx: 48, rz: 34, name: 'North Pines Lake' },
  { x: -835, z: 690, rx: 56, rz: 40, name: 'South Lagoon' },
];
export const POND_DEF = PONDS[0];

// Grand Central Plaza Roundabout
export const ROUNDABOUT_DEF = { x: -260, z: 0, outerR: 32.0, innerR: 13.0 };

function distToRoundedRectStroke(px: number, pz: number, halfW: number, halfD: number, cornerR: number): number {
  const qx = Math.abs(px) - (halfW - cornerR);
  const qz = Math.abs(pz) - (halfD - cornerR);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return Math.abs(outside + inside - cornerR);
}

function distToSegment(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

export function isOnBridge(x: number, z: number): boolean {
  for (const bz of BRIDGE_ZS) {
    const cx = riverCenterX(bz);
    if (Math.abs(z - bz) <= BRIDGE_WIDTH * 0.5 + 4.5 && Math.abs(x - cx) <= BRIDGE_HALF_LEN + 4.0) {
      return true;
    }
  }
  return false;
}

export function isInRiverWater(x: number, z: number): boolean {
  return Math.abs(x - riverCenterX(z)) <= RIVER_HALF_WIDTH;
}

export function isRoadSurface(x: number, z: number): 0 | 1 | 2 {
  const rbDist = Math.hypot(x - ROUNDABOUT_DEF.x, z - ROUNDABOUT_DEF.z);
  if (rbDist < ROUNDABOUT_DEF.innerR) return 2;
  if (rbDist <= ROUNDABOUT_DEF.outerR) return 1;

  // Outer Grand Expressway Ring (±1020m)
  if (distToRoundedRectStroke(x, z, 1020, 1020, 160) <= 10.2) return 1;

  // Middle Valley Loop (±480m)
  if (distToRoundedRectStroke(x, z, 480, 480, 80) <= 9.0) return 1;

  // 5 East-West Highway Avenues crossing the 5 river bridges
  for (const bz of BRIDGE_ZS) {
    if (distToSegment(x, z, -1020, bz, 1020, bz) <= 9.2) return 1;
  }

  // Main North-South Downtown Boulevard passing through Central Roundabout
  if (distToSegment(x, z, -260, -1020, -260, 1020) <= 9.6) return 1;

  // West Express Boulevard
  if (distToSegment(x, z, -680, -1020, -680, 1020) <= 8.6) return 1;

  // East Valley Parkway
  if (distToSegment(x, z, 640, -1020, 640, 1020) <= 8.6) return 1;

  return 0;
}

export function getAreaName(x: number, z: number): string {
  if (isOnBridge(x, z)) return 'River Crossing Bridge';
  for (const p of PONDS) {
    if (Math.hypot(x - p.x, z - p.z) < 120) return p.name;
  }
  if (Math.hypot(x - ROUNDABOUT_DEF.x, z - ROUNDABOUT_DEF.z) < 85) return 'Central Plaza';
  if (x < -480 && z < -450) return 'North West District';
  if (x < -480 && z > 450) return 'South Lagoon Way';
  if (x < -120 && Math.abs(z) < 480) return 'Downtown District';
  if (x > 520 && z > 450) return 'Emerald Lake Estates';
  if (x > 360 && z < -450) return 'North East Highlands';
  if (x > 300 && z >= -450 && z <= 450) return 'Meadow Suburbs';
  if (z < -620) return 'North Grand Expressway';
  if (z > 620) return 'South Valley Highway';
  if (Math.abs(x - riverCenterX(z)) < 110) return 'Riverside Boulevard';
  return 'Green Valley';
}

export function createValleyLayout(): ValleyLayout {
  const bridges: BridgeDef[] = BRIDGE_ZS.map((bz) => ({
    z: bz,
    centerX: riverCenterX(bz),
    width: BRIDGE_WIDTH,
    length: BRIDGE_HALF_LEN * 2,
  }));

  let seed = 93721;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const isNearAnyRoad = (x: number, z: number, pad: number): boolean => {
    if (Math.hypot(x - ROUNDABOUT_DEF.x, z - ROUNDABOUT_DEF.z) < ROUNDABOUT_DEF.outerR + pad) return true;
    if (distToRoundedRectStroke(x, z, 1020, 1020, 160) < 10.6 + pad) return true;
    if (distToRoundedRectStroke(x, z, 480, 480, 80) < 9.4 + pad) return true;
    for (const bz of BRIDGE_ZS) {
      if (distToSegment(x, z, -1020, bz, 1020, bz) < 9.6 + pad) return true;
    }
    if (distToSegment(x, z, -260, -1020, -260, 1020) < 10.0 + pad) return true;
    if (distToSegment(x, z, -680, -1020, -680, 1020) < 9.0 + pad) return true;
    if (distToSegment(x, z, 640, -1020, 640, 1020) < 9.0 + pad) return true;
    return false;
  };

  const isNearWater = (x: number, z: number, pad: number): boolean => {
    if (Math.abs(x - riverCenterX(z)) < RIVER_BANK_HALF + pad) return true;
    for (const p of PONDS) {
      const nx = (x - p.x) / (p.rx + pad + 8);
      const nz = (z - p.z) / (p.rz + pad + 8);
      if (nx * nx + nz * nz < 1.0) return true;
    }
    return false;
  };

  const towers: TowerDef[] = [];
  const houses: HouseDef[] = [];

  const bodyPalette = ['#d9dfe6', '#d8c9b8', '#c9d4e0', '#e6d8c5', '#d1dce6', '#dfd3c3'];
  const glassPalette = ['#3f6e94', '#395a75', '#2d5b82', '#486882', '#365f82', '#3f6278'];
  const accentPalette = ['#e05d28', '#36755a', '#2d6394', '#c94c38', '#d89626', '#2e6f56'];

  // Place Modern City Towers across Downtown, North Metro, West Tech Park, and East Business Center
  const clusters: { cx: number; cz: number; count: number; spreadX: number; spreadZ: number }[] = [
    { cx: -260, cz: 0, count: 16, spreadX: 280, spreadZ: 340 },
    { cx: -500, cz: -690, count: 12, spreadX: 200, spreadZ: 180 },
    { cx: -500, cz: 260, count: 10, spreadX: 190, spreadZ: 220 },
    { cx: 480, cz: 240, count: 10, spreadX: 180, spreadZ: 220 },
    { cx: 820, cz: -240, count: 8, spreadX: 160, spreadZ: 200 },
  ];

  let tIdx = 0;
  for (const cl of clusters) {
    let added = 0;
    let tries = 0;
    while (added < cl.count && tries < 220) {
      tries++;
      const x = cl.cx + (rand() - 0.5) * cl.spreadX * 2;
      const z = cl.cz + (rand() - 0.5) * cl.spreadZ * 2;
      const w = 18 + rand() * 14;
      const d = 18 + rand() * 14;
      const h = 24 + rand() * 34;
      if (isNearAnyRoad(x, z, Math.max(w, d) * 0.5 + 10) || isNearWater(x, z, 18)) continue;
      if (towers.some((t) => Math.hypot(t.x - x, t.z - z) < 42)) continue;
      towers.push({
        id: `t${tIdx++}`,
        x,
        z,
        w,
        d,
        h,
        bodyColor: bodyPalette[tIdx % bodyPalette.length],
        glassColor: glassPalette[tIdx % glassPalette.length],
        accentColor: accentPalette[tIdx % accentPalette.length],
        hasAwning: tIdx % 2 === 0,
      });
      added++;
    }
  }

  // Residential Houses across huge countryside suburbs & lakeside estates
  const wallPalette = ['#f3ebd8', '#dbe6ef', '#f2e0c9', '#e2eadf', '#f4e7d3', '#efe1cf'];
  const roofPalette = ['#b84a39', '#3e5368', '#8d4c32', '#496351', '#a64438', '#6d4b3c'];

  let hIdx = 0;
  let hTries = 0;
  while (houses.length < 120 && hTries < 1600) {
    hTries++;
    const x = (rand() - 0.5) * 2180;
    const z = (rand() - 0.5) * 2180;
    if (Math.hypot(x - ROUNDABOUT_DEF.x, z - ROUNDABOUT_DEF.z) < 160) continue;
    if (isNearAnyRoad(x, z, 18) || isNearWater(x, z, 18)) continue;
    if (towers.some((t) => Math.hypot(t.x - x, t.z - z) < 48)) continue;
    if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < 44)) continue;
    houses.push({
      id: `h${hIdx++}`,
      x,
      z,
      w: 11 + rand() * 3.5,
      d: 9 + rand() * 2.8,
      h: 5.5 + rand() * 1.6,
      rotY: (Math.floor(rand() * 4) * Math.PI) / 2,
      wallColor: wallPalette[hIdx % wallPalette.length],
      roofColor: roofPalette[hIdx % roofPalette.length],
      hasGarage: hIdx % 2 === 0,
    });
  }

  // Bus Stops across the massive 2.5km network
  const busStops: BusStopDef[] = [
    { x: -246, z: 120, rotY: -Math.PI / 2, name: 'South Plaza' },
    { x: -274, z: -140, rotY: Math.PI / 2, name: 'Downtown Hub' },
    { x: -666, z: 0, rotY: -Math.PI / 2, name: 'West Express' },
    { x: -666, z: -480, rotY: -Math.PI / 2, name: 'North West' },
    { x: -666, z: 480, rotY: -Math.PI / 2, name: 'South West' },
    { x: 465, z: -15, rotY: 0, name: 'Lily Pond' },
    { x: 626, z: 240, rotY: -Math.PI / 2, name: 'Meadow Suburb' },
    { x: 626, z: -700, rotY: -Math.PI / 2, name: 'North Highlands' },
    { x: -246, z: -700, rotY: -Math.PI / 2, name: 'North Metro' },
    { x: -246, z: 700, rotY: -Math.PI / 2, name: 'South Valley' },
    { x: 830, z: 495, rotY: Math.PI, name: 'Emerald Lake' },
    { x: -840, z: -495, rotY: 0, name: 'West Pond' },
    { x: 0, z: -915, rotY: Math.PI, name: 'North Bridge' },
    { x: 0, z: 915, rotY: 0, name: 'South Bridge' },
  ];

  // Street lamps framing Central Roundabout & bridge entrances
  const lamps: LampDef[] = [
    { x: ROUNDABOUT_DEF.x - 36, z: -14 }, { x: ROUNDABOUT_DEF.x - 36, z: 14 },
    { x: ROUNDABOUT_DEF.x + 36, z: -14 }, { x: ROUNDABOUT_DEF.x + 36, z: 14 },
    { x: ROUNDABOUT_DEF.x - 14, z: -36 }, { x: ROUNDABOUT_DEF.x + 14, z: -36 },
    { x: ROUNDABOUT_DEF.x - 14, z: 36 }, { x: ROUNDABOUT_DEF.x + 14, z: 36 },
    ...BRIDGE_ZS.flatMap((bz) => {
      const cx = riverCenterX(bz);
      return [
        { x: cx - BRIDGE_HALF_LEN - 4, z: bz - BRIDGE_WIDTH * 0.5 - 3.0 },
        { x: cx + BRIDGE_HALF_LEN + 4, z: bz - BRIDGE_WIDTH * 0.5 - 3.0 },
        { x: cx - BRIDGE_HALF_LEN - 4, z: bz + BRIDGE_WIDTH * 0.5 + 3.0 },
        { x: cx + BRIDGE_HALF_LEN + 4, z: bz + BRIDGE_WIDTH * 0.5 + 3.0 },
      ];
    }),
  ];

  const trees: TreeDef[] = [];
  const rocks: RockDef[] = [];

  const canPlaceTree = (x: number, z: number): boolean => {
    if (isNearAnyRoad(x, z, 9.0)) return false;
    if (isNearWater(x, z, 8.0)) return false;
    for (const t of towers) {
      if (Math.abs(x - t.x) < t.w / 2 + 8 && Math.abs(z - t.z) < t.d / 2 + 8) return false;
    }
    for (const h of houses) {
      if (Math.hypot(x - h.x, z - h.z) < 16) return false;
    }
    return true;
  };

  // Rich instanced forest across the 2.5km valley (~1,300 inner + ~500 hillside border)
  let attempts = 0;
  while (trees.length < 1300 && attempts < 7000) {
    attempts++;
    const x = (rand() - 0.5) * 2380;
    const z = (rand() - 0.5) * 2380;
    if (!canPlaceTree(x, z)) continue;
    trees.push({
      x,
      z,
      scale: 1.25 + rand() * 1.4,
      rot: rand() * Math.PI * 2,
      tint: rand(),
      kind: rand() > 0.36 ? 'oak' : 'pine',
    });
  }

  for (let i = 0; i < 500; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 1230 + Math.pow(rand(), 0.72) * 520;
    trees.push({
      x: Math.cos(ang) * dist,
      z: Math.sin(ang) * dist,
      scale: 2.2 + rand() * 2.1,
      rot: rand() * Math.PI * 2,
      tint: rand(),
      kind: rand() > 0.42 ? 'pine' : 'oak',
    });
  }

  // Shoreline rocks around all 5 lakes & river edges far clear of bridges
  for (const p of PONDS) {
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.18;
      const x = p.x + Math.cos(ang) * (p.rx + 4 + rand() * 4);
      const z = p.z + Math.sin(ang) * (p.rz + 4 + rand() * 4);
      if (isNearAnyRoad(x, z, 8)) continue;
      rocks.push({
        x,
        z,
        scaleX: 1.8 + rand() * 2.2,
        scaleY: 0.9 + rand() * 1.2,
        scaleZ: 1.6 + rand() * 2.0,
        rot: rand() * Math.PI * 2,
      });
    }
  }
  for (let z = -1140; z <= 1140; z += 55) {
    if (BRIDGE_ZS.some((bz) => Math.abs(z - bz) < 55)) continue;
    const rcx = riverCenterX(z);
    for (const side of [-1, 1]) {
      if (rand() > 0.55) continue;
      const x = rcx + side * (RIVER_HALF_WIDTH + 4.5 + rand() * 3.5);
      if (isNearAnyRoad(x, z, 8)) continue;
      rocks.push({
        x,
        z: z + (rand() - 0.5) * 14,
        scaleX: 2.0 + rand() * 2.5,
        scaleY: 1.0 + rand() * 1.2,
        scaleZ: 1.8 + rand() * 2.2,
        rot: rand() * Math.PI * 2,
      });
    }
  }

  const circleColliders: CircleCollider[] = [
    { x: ROUNDABOUT_DEF.x, z: ROUNDABOUT_DEF.z, r: ROUNDABOUT_DEF.innerR - 0.4 },
  ];
  for (const t of trees) {
    if (Math.hypot(t.x, t.z) <= 1220) {
      circleColliders.push({ x: t.x, z: t.z, r: 0.72 * t.scale });
    }
  }
  for (const l of lamps) {
    circleColliders.push({ x: l.x, z: l.z, r: 0.5 });
  }

  const rectColliders: RectCollider[] = [
    ...towers.map((t) => ({ x: t.x, z: t.z, w: t.w, d: t.d })),
    ...houses.map((h) => ({
      x: h.x,
      z: h.z,
      w: Math.abs(Math.sin(h.rotY)) > 0.5 ? h.d : h.w,
      d: Math.abs(Math.sin(h.rotY)) > 0.5 ? h.w : h.d,
    })),
  ];

  return {
    towers,
    houses,
    bridges,
    trees,
    lamps,
    rocks,
    busStops,
    circleColliders,
    rectColliders,
    ponds: PONDS,
    roundabout: ROUNDABOUT_DEF,
    spawn: { x: -260, z: 120, heading: Math.PI },
  };
}
