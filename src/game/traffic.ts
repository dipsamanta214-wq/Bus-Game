import * as THREE from 'three';
import {
  BRIDGE_HALF_LEN,
  BRIDGE_WIDTH,
  BRIDGE_ZS,
  PONDS,
  ROUNDABOUT_DEF,
  riverCenterX,
  type BusStopDef,
} from './town';

export type SignalLightState = 'green' | 'yellow' | 'red';

export interface SignalIntersection {
  x: number;
  z: number;
  phaseOffset: number;
  nsState: SignalLightState;
  ewState: SignalLightState;
  nsRedMats: THREE.MeshStandardMaterial[];
  nsYellowMats: THREE.MeshStandardMaterial[];
  nsGreenMats: THREE.MeshStandardMaterial[];
  ewRedMats: THREE.MeshStandardMaterial[];
  ewYellowMats: THREE.MeshStandardMaterial[];
  ewGreenMats: THREE.MeshStandardMaterial[];
}

interface TrafficCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  brakeMat: THREE.MeshStandardMaterial;
  axis: 'x' | 'z';
  lineCoord: number; // fixed road centerline (z for 'x'-axis road, x for 'z'-axis road)
  dir: 1 | -1; // +1 or -1 travel direction
  pos: number; // progress along travel axis (-1020..1020)
  minPos: number;
  maxPos: number;
  laneOffset: number; // right-hand lane offset from centerline
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  maxSpeed: number;
  halfLen: number;
  halfWidth: number;
  braking: boolean;
}

interface PedestrianNpc {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  mode: 'line' | 'circle';
  axis: 'x' | 'z';
  lineCoord: number;
  pos: number;
  minPos: number;
  maxPos: number;
  dir: 1 | -1;
  cx: number;
  cz: number;
  radius: number;
  angle: number;
  speed: number;
  walkPhase: number;
  x: number;
  z: number;
}

const SIGNAL_COORDS: [number, number][] = [
  [-680, -480],
  [-680, 0],
  [-680, 480],
  [-260, -480],
  [-260, 480],
  [640, -480],
  [640, 0],
  [640, 480],
];

const CYCLE_DURATION = 24.0; // seconds per full NS/EW cycle
const GREEN_END = 9.5;
const YELLOW_END = 12.0;

const CAR_COLORS = [
  '#e63946',
  '#f4f6f9',
  '#2a6fdb',
  '#f5b700',
  '#2a9d8f',
  '#6c757d',
  '#ff6b35',
  '#457b9d',
  '#1d3557',
  '#e9c46a',
  '#38b000',
  '#d8e2dc',
];

const SHIRT_COLORS = [
  '#e35d28',
  '#2563eb',
  '#16a34a',
  '#eab308',
  '#9333ea',
  '#ec4899',
  '#0891b2',
  '#f8fafc',
  '#dc2626',
  '#0d9488',
];

const PANTS_COLORS = ['#1e293b', '#334155', '#3b5270', '#4a3c31', '#27272a'];
const SKIN_TONES = ['#f3cfb3', '#e0ac80', '#c68652', '#8d5524', '#f7dcc6'];
const HAIR_COLORS = ['#1f1a17', '#4a3222', '#8b5e34', '#c9a66b', '#52525b'];

function getBridgeY(x: number, z: number): number {
  for (const bz of BRIDGE_ZS) {
    if (Math.abs(z - bz) > BRIDGE_WIDTH * 0.5 + 1.5) continue;
    const cx = riverCenterX(bz);
    const dx = Math.abs(x - cx);
    if (dx <= BRIDGE_HALF_LEN) {
      const ramp = 6.5;
      if (dx <= BRIDGE_HALF_LEN - ramp) return 0.4;
      return 0.4 * Math.max(0, (BRIDGE_HALF_LEN - dx) / ramp);
    }
  }
  return 0;
}

function makeLightMat(offHex: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: offHex,
    emissive: offHex,
    emissiveIntensity: 0.08,
    roughness: 0.25,
    metalness: 0.1,
  });
}

function createTrafficSignalIntersection(
  ix: number,
  iz: number,
  phaseOffset: number,
  poleMat: THREE.MeshStandardMaterial,
  boxMat: THREE.MeshStandardMaterial,
  stripeMat: THREE.MeshBasicMaterial
): { group: THREE.Group; data: SignalIntersection } {
  const group = new THREE.Group();
  const data: SignalIntersection = {
    x: ix,
    z: iz,
    phaseOffset,
    nsState: 'green',
    ewState: 'red',
    nsRedMats: [],
    nsYellowMats: [],
    nsGreenMats: [],
    ewRedMats: [],
    ewYellowMats: [],
    ewGreenMats: [],
  };

  // Subtle zebra crosswalk stripes marking the 4 approaches cleanly on asphalt
  const makeCrosswalk = (cx: number, cz: number, alongX: boolean) => {
    const cw = new THREE.Group();
    cw.position.set(cx, 0.036, cz);
    for (let i = -3; i <= 3; i++) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(alongX ? 1.15 : 2.8, alongX ? 2.8 : 1.15),
        stripeMat
      );
      dash.rotation.x = -Math.PI / 2;
      if (alongX) dash.position.x = i * 2.3;
      else dash.position.z = i * 2.3;
      cw.add(dash);
    }
    group.add(cw);
  };
  makeCrosswalk(ix, iz - 12.6, true);
  makeCrosswalk(ix, iz + 12.6, true);
  makeCrosswalk(ix - 12.6, iz, false);
  makeCrosswalk(ix + 12.6, iz, false);

  // 4 Overhead Cantilever Signal Poles seated at outer sidewalk corners
  const corners: { sx: number; sz: number; facesNS: boolean; armDirX: number; armDirZ: number; rotY: number }[] = [
    // Pole at (-11.6, +11.6) governs Northbound traffic facing South (+Z) or Eastbound facing West (-X)
    { sx: -11.4, sz: 11.4, facesNS: true, armDirX: 1, armDirZ: 0, rotY: 0 },
    { sx: 11.4, sz: -11.4, facesNS: true, armDirX: -1, armDirZ: 0, rotY: Math.PI },
    { sx: -11.4, sz: -11.4, facesNS: false, armDirX: 0, armDirZ: 1, rotY: -Math.PI / 2 },
    { sx: 11.4, sz: 11.4, facesNS: false, armDirX: 0, armDirZ: -1, rotY: Math.PI / 2 },
  ];

  const lensGeo = new THREE.CircleGeometry(0.24, 12);

  for (const c of corners) {
    const pg = new THREE.Group();
    pg.position.set(ix + c.sx, 0, iz + c.sz);

    // Upright mast pole + base flange
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 8), poleMat);
    base.position.y = 0.22;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.4, 8), poleMat);
    mast.position.y = 3.2;
    mast.castShadow = true;
    pg.add(base, mast);

    // Horizontal cantilever arm reaching cleanly above driving lane
    const armLen = 6.2;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(c.armDirX !== 0 ? armLen : 0.16, 0.16, c.armDirZ !== 0 ? armLen : 0.16),
      poleMat
    );
    arm.position.set(c.armDirX * (armLen / 2), 6.15, c.armDirZ * (armLen / 2));
    pg.add(arm);

    // Dark signal head housing hanging from arm tip
    const head = new THREE.Group();
    head.position.set(c.armDirX * (armLen - 0.5), 5.6, c.armDirZ * (armLen - 0.5));
    head.rotation.y = c.rotY;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.86, 0.48), boxMat);
    head.add(housing);

    const redMat = makeLightMat('#ff2b2b');
    const yellowMat = makeLightMat('#ffbe1f');
    const greenMat = makeLightMat('#1fe868');

    const redLens = new THREE.Mesh(lensGeo, redMat);
    redLens.position.set(0, 0.56, 0.25);
    const yelLens = new THREE.Mesh(lensGeo, yellowMat);
    yelLens.position.set(0, 0, 0.25);
    const grnLens = new THREE.Mesh(lensGeo, greenMat);
    grnLens.position.set(0, -0.56, 0.25);
    head.add(redLens, yelLens, grnLens);

    // Secondary back-side face so signal reads from both approaches
    const redLensB = new THREE.Mesh(lensGeo, redMat);
    redLensB.rotation.y = Math.PI;
    redLensB.position.set(0, 0.56, -0.25);
    const yelLensB = new THREE.Mesh(lensGeo, yellowMat);
    yelLensB.rotation.y = Math.PI;
    yelLensB.position.set(0, 0, -0.25);
    const grnLensB = new THREE.Mesh(lensGeo, greenMat);
    grnLensB.rotation.y = Math.PI;
    grnLensB.position.set(0, -0.56, -0.25);
    head.add(redLensB, yelLensB, grnLensB);

    pg.add(head);
    group.add(pg);

    if (c.facesNS) {
      data.nsRedMats.push(redMat);
      data.nsYellowMats.push(yellowMat);
      data.nsGreenMats.push(greenMat);
    } else {
      data.ewRedMats.push(redMat);
      data.ewYellowMats.push(yellowMat);
      data.ewGreenMats.push(greenMat);
    }
  }

  return { group, data };
}

function createTrafficCarMesh(
  kind: 'sedan' | 'hatch' | 'suv',
  colorHex: string,
  shared: {
    glassMat: THREE.MeshPhysicalMaterial;
    rubberMat: THREE.MeshStandardMaterial;
    rimMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshStandardMaterial;
    chassisMat: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
  }
): { group: THREE.Group; wheels: THREE.Object3D[]; brakeMat: THREE.MeshStandardMaterial; halfLen: number; halfWidth: number } {
  const group = new THREE.Group();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.26,
    metalness: 0.34,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#9c1c1c',
    emissive: '#ff2828',
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  const w = kind === 'suv' ? 2.02 : 1.88;
  const l = kind === 'hatch' ? 3.85 : kind === 'suv' ? 4.65 : 4.35;
  const lowerH = kind === 'suv' ? 0.82 : 0.68;
  const cabinH = kind === 'suv' ? 0.82 : 0.64;
  const cabinL = kind === 'hatch' ? 2.55 : kind === 'suv' ? 3.15 : 2.25;
  const cabinZ = kind === 'hatch' ? -0.35 : kind === 'suv' ? -0.25 : -0.18;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, l), paintMat);
  lower.position.y = 0.36 + lowerH / 2;
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  const carShadow = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.0, l + 1.1), shared.shadowMat);
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.y = 0.045;
  carShadow.renderOrder = 1;
  group.add(carShadow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, cabinH, cabinL), paintMat);
  cabin.position.set(0, 0.36 + lowerH + cabinH / 2 - 0.04, cabinZ);
  cabin.castShadow = true;
  group.add(cabin);

  // Dark tinted wrap-around glass band
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, cabinH - 0.18, cabinL - 0.18), shared.glassMat);
  glass.position.set(0, 0.36 + lowerH + cabinH / 2 - 0.05, cabinZ);
  group.add(glass);

  // Front windshield slope strip & rear glass strip
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, cabinH - 0.12, 0.1), shared.glassMat);
  windshield.position.set(0, 0.36 + lowerH + cabinH / 2 - 0.04, cabinZ + cabinL / 2 - 0.02);
  group.add(windshield);

  // Optional yellow taxi roof sign on yellow hatchbacks
  if (kind === 'hatch' && colorHex === '#f5b700') {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.26),
      new THREE.MeshStandardMaterial({ color: '#fff8d4', emissive: '#ffce54', emissiveIntensity: 0.7 })
    );
    sign.position.set(0, 0.36 + lowerH + cabinH + 0.08, cabinZ);
    group.add(sign);
  }

  // Headlights & Taillights
  for (const sx of [-w * 0.34, w * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), shared.headMat);
    hl.position.set(sx, 0.72, l / 2 + 0.01);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), brakeMat);
    tl.position.set(sx, 0.74, -l / 2 - 0.01);
    group.add(tl);
  }

  // Bumpers
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.18, 0.16), shared.chassisMat);
  fBumper.position.set(0, 0.44, l / 2);
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.18, 0.16), shared.chassisMat);
  rBumper.position.set(0, 0.44, -l / 2);
  group.add(fBumper, rBumper);

  // 4 Rotating Wheels
  const wheelR = kind === 'suv' ? 0.42 : 0.36;
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, 0.28, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const zOff = l * 0.31;
  const xOff = w * 0.48;
  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of [
    [-xOff, zOff],
    [xOff, zOff],
    [-xOff, -zOff],
    [xOff, -zOff],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wheelR, wz);
    const tire = new THREE.Mesh(tireGeo, shared.rubberMat);
    const rim = new THREE.Mesh(rimGeo, shared.rimMat);
    pivot.add(tire, rim);
    group.add(pivot);
    wheels.push(pivot);
  }

  return { group, wheels, brakeMat, halfLen: l / 2, halfWidth: w / 2 };
}

function createPedestrianMesh(seed: number): {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
} {
  const group = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({
    color: SHIRT_COLORS[seed % SHIRT_COLORS.length],
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: PANTS_COLORS[(seed * 3) % PANTS_COLORS.length],
    roughness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: SKIN_TONES[(seed * 7) % SKIN_TONES.length],
    roughness: 0.74,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: HAIR_COLORS[(seed * 5) % HAIR_COLORS.length],
    roughness: 0.88,
  });

  // Legs pivoted at hip (y = 0.78) so they swing cleanly
  const makeLeg = (sx: number) => {
    const piv = new THREE.Group();
    piv.position.set(sx, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.2), pantsMat);
    leg.position.y = -0.37;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), hairMat);
    shoe.position.set(0, -0.73, 0.04);
    piv.add(leg, shoe);
    return piv;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  group.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), shirtMat);
  torso.position.y = 1.09;
  torso.castShadow = true;
  group.add(torso);

  // Arms pivoted at shoulder (y = 1.36)
  const makeArm = (sx: number) => {
    const piv = new THREE.Group();
    piv.position.set(sx, 1.36, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.15), shirtMat);
    sleeve.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.12), skinMat);
    hand.position.y = -0.48;
    piv.add(sleeve, hand);
    return piv;
  };
  const leftArm = makeArm(-0.31);
  const rightArm = makeArm(0.31);
  group.add(leftArm, rightArm);

  // Head + Hair Cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hair.position.set(0, 1.65, -0.02);
  group.add(head, hair);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private signals: SignalIntersection[] = [];
  private cars: TrafficCar[] = [];
  private npcs: PedestrianNpc[] = [];
  private elapsed = 0;

  constructor(busStops: BusStopDef[], contactShadowTex?: THREE.Texture) {
    this.initSignals();
    this.initCars(contactShadowTex);
    this.initPedestrians(busStops);
  }

  private initSignals(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#394654', roughness: 0.42, metalness: 0.78 });
    const boxMat = new THREE.MeshStandardMaterial({ color: '#1b222a', roughness: 0.55, metalness: 0.45 });
    const stripeMat = new THREE.MeshBasicMaterial({
      color: '#eef2f6',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    SIGNAL_COORDS.forEach(([ix, iz], idx) => {
      const { group, data } = createTrafficSignalIntersection(
        ix,
        iz,
        (idx * 3.7) % CYCLE_DURATION,
        poleMat,
        boxMat,
        stripeMat
      );
      this.group.add(group);
      this.signals.push(data);
    });
  }

  private initCars(contactShadowTex?: THREE.Texture): void {
    const shared = {
      glassMat: new THREE.MeshPhysicalMaterial({
        color: '#1b2f44',
        roughness: 0.06,
        metalness: 0.42,
        clearcoat: 1.0,
      }),
      rubberMat: new THREE.MeshStandardMaterial({ color: '#181c21', roughness: 0.92 }),
      rimMat: new THREE.MeshStandardMaterial({ color: '#dde5ed', roughness: 0.2, metalness: 0.9 }),
      headMat: new THREE.MeshStandardMaterial({
        color: '#fff8de',
        emissive: '#ffdf91',
        emissiveIntensity: 1.4,
      }),
      chassisMat: new THREE.MeshStandardMaterial({ color: '#222830', roughness: 0.72 }),
      shadowMat: new THREE.MeshBasicMaterial({
        map: contactShadowTex ?? null,
        color: contactShadowTex ? '#ffffff' : '#101820',
        transparent: true,
        depthWrite: false,
        opacity: contactShadowTex ? 0.52 : 0.24,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    };

    const kinds: ('sedan' | 'hatch' | 'suv')[] = ['sedan', 'hatch', 'suv'];
    const routes: { axis: 'x' | 'z'; lineCoord: number; count: number; min: number; max: number }[] = [
      // 5 East-West Highway Avenues (crossing all 5 river bridges!)
      { axis: 'x', lineCoord: -900, count: 4, min: -980, max: 980 },
      { axis: 'x', lineCoord: -480, count: 4, min: -980, max: 980 },
      { axis: 'x', lineCoord: 0, count: 5, min: -980, max: 980 },
      { axis: 'x', lineCoord: 480, count: 4, min: -980, max: 980 },
      { axis: 'x', lineCoord: 900, count: 4, min: -980, max: 980 },
      // 5 North-South Expressways & Boulevards
      { axis: 'z', lineCoord: -1020, count: 3, min: -980, max: 980 },
      { axis: 'z', lineCoord: -680, count: 4, min: -980, max: 980 },
      { axis: 'z', lineCoord: -260, count: 5, min: -980, max: 980 },
      { axis: 'z', lineCoord: 640, count: 4, min: -980, max: 980 },
      { axis: 'z', lineCoord: 1020, count: 3, min: -980, max: 980 },
    ];

    let idx = 0;
    for (const r of routes) {
      for (let i = 0; i < r.count; i++) {
        const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
        const laneOffset = dir * 4.4;
        const span = r.max - r.min;
        const pos = r.min + ((i + 0.5) / r.count) * span;
        const kind = kinds[idx % kinds.length];
        const color = CAR_COLORS[(idx * 5) % CAR_COLORS.length];
        const built = createTrafficCarMesh(kind, color, shared);
        const maxSpeed = 10.5 + (idx % 5) * 1.4; // smooth lively ~38–58 km/h city cruising

        const car: TrafficCar = {
          group: built.group,
          wheels: built.wheels,
          brakeMat: built.brakeMat,
          axis: r.axis,
          lineCoord: r.lineCoord,
          dir,
          pos,
          minPos: r.min,
          maxPos: r.max,
          laneOffset,
          x: 0,
          y: 0,
          z: 0,
          heading: 0,
          speed: maxSpeed * 0.7,
          maxSpeed,
          halfLen: built.halfLen,
          halfWidth: built.halfWidth,
          braking: false,
        };
        this.applyCarTransform(car);
        this.group.add(car.group);
        this.cars.push(car);
        idx++;
      }
    }
  }

  private initPedestrians(busStops: BusStopDef[]): void {
    let seed = 1;

    // 1. Walkers strolling along sidewalks beside Downtown, Central Ave & Expressways
    const walks: { axis: 'x' | 'z'; lineCoord: number; count: number; min: number; max: number }[] = [
      { axis: 'z', lineCoord: -260 + 13.5, count: 8, min: -460, max: 460 },
      { axis: 'z', lineCoord: -260 - 13.5, count: 7, min: -460, max: 460 },
      { axis: 'x', lineCoord: 13.0, count: 7, min: -760, max: -305 },
      { axis: 'x', lineCoord: -13.0, count: 6, min: -760, max: -305 },
      { axis: 'z', lineCoord: -680 + 12.8, count: 6, min: -480, max: 480 },
      { axis: 'z', lineCoord: 640 - 12.8, count: 6, min: -460, max: 460 },
      { axis: 'x', lineCoord: 480 + 12.8, count: 5, min: -560, max: -80 },
      { axis: 'x', lineCoord: -480 - 12.8, count: 5, min: -560, max: -80 },
    ];

    for (const w of walks) {
      for (let i = 0; i < w.count; i++) {
        const mesh = createPedestrianMesh(seed++);
        const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
        const pos = w.min + ((i + 0.3) / w.count) * (w.max - w.min);
        const npc: PedestrianNpc = {
          ...mesh,
          mode: 'line',
          axis: w.axis,
          lineCoord: w.lineCoord,
          pos,
          minPos: w.min,
          maxPos: w.max,
          dir,
          cx: 0,
          cz: 0,
          radius: 0,
          angle: 0,
          speed: 1.45 + (seed % 4) * 0.22,
          walkPhase: seed * 1.1,
          x: 0,
          z: 0,
        };
        this.group.add(npc.group);
        this.npcs.push(npc);
      }
    }

    // 2. Strollers looping around Central Plaza Roundabout walkway
    for (let i = 0; i < 6; i++) {
      const mesh = createPedestrianMesh(seed++);
      const npc: PedestrianNpc = {
        ...mesh,
        mode: 'circle',
        axis: 'x',
        lineCoord: 0,
        pos: 0,
        minPos: 0,
        maxPos: 0,
        dir: i % 2 === 0 ? 1 : -1,
        cx: ROUNDABOUT_DEF.x,
        cz: ROUNDABOUT_DEF.z,
        radius: ROUNDABOUT_DEF.outerR + 3.2,
        angle: (i / 6) * Math.PI * 2,
        speed: 1.5,
        walkPhase: seed * 0.9,
        x: 0,
        z: 0,
      };
      this.group.add(npc.group);
      this.npcs.push(npc);
    }

    // 3. Extra commuters strolling gently around Bus Stops & scenic lakesides
    for (let i = 0; i < Math.min(8, busStops.length); i++) {
      const bs = busStops[i];
      const mesh = createPedestrianMesh(seed++);
      const npc: PedestrianNpc = {
        ...mesh,
        mode: 'circle',
        axis: 'x',
        lineCoord: 0,
        pos: 0,
        minPos: 0,
        maxPos: 0,
        dir: i % 2 === 0 ? 1 : -1,
        cx: bs.x + (i % 2 === 0 ? 4.2 : -4.2),
        cz: bs.z,
        radius: 3.4,
        angle: i * 0.8,
        speed: 1.1,
        walkPhase: seed * 0.7,
        x: 0,
        z: 0,
      };
      this.group.add(npc.group);
      this.npcs.push(npc);
    }

    for (const p of PONDS.slice(0, 2)) {
      for (let i = 0; i < 3; i++) {
        const mesh = createPedestrianMesh(seed++);
        const npc: PedestrianNpc = {
          ...mesh,
          mode: 'circle',
          axis: 'x',
          lineCoord: 0,
          pos: 0,
          minPos: 0,
          maxPos: 0,
          dir: i % 2 === 0 ? 1 : -1,
          cx: p.x,
          cz: p.z,
          radius: p.rz + 6.5,
          angle: (i / 3) * Math.PI * 2,
          speed: 1.35,
          walkPhase: seed * 1.4,
          x: 0,
          z: 0,
        };
        this.group.add(npc.group);
        this.npcs.push(npc);
      }
    }
  }

  private computeCarPose(car: TrafficCar, posVal: number): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (car.axis === 'x') {
      x = posVal;
      z = car.lineCoord + car.laneOffset;
      const dxR = x - ROUNDABOUT_DEF.x;
      if (Math.abs(car.lineCoord - ROUNDABOUT_DEF.z) < 20 && Math.abs(dxR) < 34) {
        // Smooth bell curve around the fountain ring (zero discontinuity/snapping!)
        const t = Math.max(0, 1 - Math.abs(dxR) / 34);
        const ease = t * t * (3 - 2 * t);
        const targetZ = ROUNDABOUT_DEF.z + (car.dir > 0 ? 22.8 : -22.8);
        z = z + (targetZ - z) * ease;
      }
    } else {
      z = posVal;
      x = car.lineCoord - car.laneOffset;
      const dzR = z - ROUNDABOUT_DEF.z;
      if (Math.abs(car.lineCoord - ROUNDABOUT_DEF.x) < 20 && Math.abs(dzR) < 34) {
        const t = Math.max(0, 1 - Math.abs(dzR) / 34);
        const ease = t * t * (3 - 2 * t);
        const targetX = ROUNDABOUT_DEF.x + (car.dir > 0 ? -22.8 : 22.8);
        x = x + (targetX - x) * ease;
      }
    }
    return { x, z };
  }

  private applyCarTransform(car: TrafficCar): void {
    const pNow = this.computeCarPose(car, car.pos);
    const pNext = this.computeCarPose(car, car.pos + car.dir * 1.4);
    const heading = Math.atan2(pNext.x - pNow.x, pNext.z - pNow.z);

    car.x = pNow.x;
    car.z = pNow.z;
    car.y = getBridgeY(pNow.x, pNow.z);
    car.heading = heading;
    car.group.position.set(pNow.x, car.y, pNow.z);
    car.group.rotation.y = heading;
  }

  private isRedAhead(car: TrafficCar): boolean {
    for (let i = 0; i < this.signals.length; i++) {
      const s = this.signals[i];
      if (car.axis === 'x') {
        if (Math.abs(s.z - car.lineCoord) > 2) continue;
        const ahead = (s.x - car.pos) * car.dir;
        if (ahead > 13.0 && ahead < 29.0 && s.ewState !== 'green') {
          return true;
        }
      } else {
        if (Math.abs(s.x - car.lineCoord) > 2) continue;
        const ahead = (s.z - car.pos) * car.dir;
        if (ahead > 13.0 && ahead < 29.0 && s.nsState !== 'green') {
          return true;
        }
      }
    }
    return false;
  }

  private updateSignals(): void {
    const applyLensSet = (
      mats: THREE.MeshStandardMaterial[],
      on: boolean,
      intensity: number
    ) => {
      for (let i = 0; i < mats.length; i++) {
        mats[i].emissiveIntensity = on ? intensity : 0.08;
      }
    };

    for (let i = 0; i < this.signals.length; i++) {
      const s = this.signals[i];
      const t = (this.elapsed + s.phaseOffset) % CYCLE_DURATION;

      let ns: SignalLightState = 'red';
      let ew: SignalLightState = 'red';
      if (t < GREEN_END) {
        ns = 'green';
        ew = 'red';
      } else if (t < YELLOW_END) {
        ns = 'yellow';
        ew = 'red';
      } else if (t < YELLOW_END + GREEN_END) {
        ns = 'red';
        ew = 'green';
      } else {
        ns = 'red';
        ew = 'yellow';
      }

      if (ns !== s.nsState || ew !== s.ewState) {
        s.nsState = ns;
        s.ewState = ew;
        applyLensSet(s.nsRedMats, ns === 'red', 3.4);
        applyLensSet(s.nsYellowMats, ns === 'yellow', 3.0);
        applyLensSet(s.nsGreenMats, ns === 'green', 3.2);
        applyLensSet(s.ewRedMats, ew === 'red', 3.4);
        applyLensSet(s.ewYellowMats, ew === 'yellow', 3.0);
        applyLensSet(s.ewGreenMats, ew === 'green', 3.2);
      }
    }
  }

  public update(dt: number, busX: number, busZ: number, hornActive: boolean): void {
    this.elapsed += dt;
    this.updateSignals();

    // Update all AI traffic cars
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      let mustStop = this.isRedAhead(car);

      // Keep safe following gap behind other cars in same lane/direction
      if (!mustStop) {
        for (let j = 0; j < this.cars.length; j++) {
          if (i === j) continue;
          const other = this.cars[j];
          if (other.axis !== car.axis || other.dir !== car.dir || Math.abs(other.lineCoord - car.lineCoord) > 2) continue;
          const ahead = (other.pos - car.pos) * car.dir;
          if (ahead > 0 && ahead < 13.5) {
            mustStop = true;
            break;
          }
        }
      }

      // Respect player bus ahead in the car's lane so traffic waits politely!
      if (!mustStop) {
        const dxB = busX - car.x;
        const dzB = busZ - car.z;
        const fwd = car.axis === 'x' ? dxB * car.dir : dzB * car.dir;
        const lat = car.axis === 'x' ? Math.abs(dzB) : Math.abs(dxB);
        if (fwd > 0 && fwd < 16.5 && lat < 4.2) {
          mustStop = true;
        }
      }

      const targetSpeed = mustStop ? 0 : car.maxSpeed;
      car.braking = targetSpeed < car.speed - 0.5 || mustStop;
      car.speed += (targetSpeed - car.speed) * Math.min(1, dt * (mustStop ? 6.5 : 2.6));
      if (car.speed < 0.08 && mustStop) car.speed = 0;

      car.pos += car.dir * car.speed * dt;
      if (car.pos > car.maxPos) car.pos = car.minPos;
      if (car.pos < car.minPos) car.pos = car.maxPos;

      this.applyCarTransform(car);

      // Spin wheels & brighten brake lights
      const spinDelta = car.speed * dt * 2.5;
      for (let w = 0; w < car.wheels.length; w++) {
        car.wheels[w].rotation.x += spinDelta;
      }
      car.brakeMat.emissiveIntensity = car.braking ? 2.8 : 0.65;
    }

    // Update all walking pedestrians (NPCs)
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      const distToBus = Math.hypot(n.x - busX, n.z - busZ);
      // Playful reaction: nearby NPCs jump slightly when air horn blares!
      const hopY = hornActive && distToBus < 22 ? Math.abs(Math.sin(this.elapsed * 14 + i)) * 0.35 : 0;

      if (n.mode === 'line') {
        n.pos += n.dir * n.speed * dt;
        if (n.pos > n.maxPos) { n.pos = n.maxPos; n.dir = -1; }
        if (n.pos < n.minPos) { n.pos = n.minPos; n.dir = 1; }
        if (n.axis === 'x') {
          n.x = n.pos;
          n.z = n.lineCoord;
          n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          n.x = n.lineCoord;
          n.z = n.pos;
          n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
        }
      } else {
        n.angle += (n.dir * n.speed * dt) / Math.max(1, n.radius);
        n.x = n.cx + Math.cos(n.angle) * n.radius;
        n.z = n.cz + Math.sin(n.angle) * n.radius;
        const tx = -Math.sin(n.angle) * n.dir;
        const tz = Math.cos(n.angle) * n.dir;
        n.group.rotation.y = Math.atan2(tx, tz);
      }

      n.walkPhase += dt * n.speed * 4.4;
      const swing = Math.sin(n.walkPhase) * 0.58;
      const bob = Math.abs(Math.sin(n.walkPhase)) * 0.05;
      n.leftLeg.rotation.x = swing;
      n.rightLeg.rotation.x = -swing;
      n.leftArm.rotation.x = -swing * 0.8;
      n.rightArm.rotation.x = swing * 0.8;
      n.group.position.set(n.x, bob + hopY, n.z);
    }
  }

  public resolveBusCollision(
    tx: number,
    tz: number,
    heading: number
  ): { tx: number; tz: number; hit: boolean } {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const offsets = [2.6, -2.6];
    let hit = false;
    let nx = tx;
    let nz = tz;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      // Fast coarse distance reject
      if (Math.abs(car.x - nx) > 10 || Math.abs(car.z - nz) > 10) continue;
      const carRadius = Math.max(car.halfWidth, car.halfLen * 0.56);
      for (const off of offsets) {
        const px = nx + fwdX * off;
        const pz = nz + fwdZ * off;
        const dx = px - car.x;
        const dz = pz - car.z;
        const minR = 1.4 + carRadius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR) {
          const dist = Math.max(0.01, Math.sqrt(dSq));
          const push = minR - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
          car.speed = 0;
          hit = true;
        }
      }
    }

    return { tx: nx, tz: nz, hit };
  }
}
