import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  createBridge,
  createBusStop,
  createCityTower,
  createCoachBus,
  createHorizonHills,
  createHouse,
  createInstancedRocks,
  createInstancedTrees,
  createMeadowGrassTufts,
  createRiverBanks,
  createRiverMesh,
  createRoundaboutFountain,
  createScenicPond,
  createSkyClouds,
  createStopBeacon,
  createStreetLamp,
  type BusRig,
  type StopBeaconRig,
} from './models';
import { loadSave, persistSave } from './storage';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import {
  BRIDGE_HALF_LEN,
  BRIDGE_WIDTH,
  BRIDGE_ZS,
  PONDS,
  RIVER_HALF_WIDTH,
  ROAD_TEX_RES,
  ROUNDABOUT_DEF,
  WORLD_HALF,
  WORLD_SIZE,
  createValleyLayout,
  getAreaName,
  isInRiverWater,
  isOnBridge,
  isRoadSurface,
  riverCenterX,
  type PondDef,
  type ValleyLayout,
} from './town';
import {
  BUS_MODELS,
  DRIVE_GEARS,
  LIVERIES,
  UPGRADES,
  type BusModelId,
  type CameraView,
  type DriveGear,
  type GameMode,
  type HudSnapshot,
  type LiveryId,
  type MissionSnapshot,
  type PlayStyle,
  type SaveData,
  type SkyPreset,
  type UpgradeKey,
} from './types';
import {
  applySkyToWaterUniforms,
  createSkyDome,
  type WaterShaderUniforms,
} from './water';
import { TrafficSystem } from './traffic';

function createRoadOverlayTexture(maxAniso: number, maxTexSize = 4096): THREE.CanvasTexture {
  const res = maxTexSize >= 4096 ? 4096 : ROAD_TEX_RES;
  const canvas = document.createElement('canvas');
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext('2d')!;
  const toU = (wx: number) => ((wx + WORLD_HALF) / WORLD_SIZE) * res;
  const toV = (wz: number) => ((wz + WORLD_HALF) / WORLD_SIZE) * res;
  const scale = res / WORLD_SIZE;

  ctx.clearRect(0, 0, res, res);

  const traceRoundedRect = (halfW: number, halfD: number, cornerR: number) => {
    const rx = toU(-halfW);
    const ry = toV(-halfD);
    const rw = halfW * 2 * scale;
    const rh = halfD * 2 * scale;
    const r = cornerR * scale;
    ctx.beginPath();
    ctx.moveTo(rx + r, ry);
    ctx.lineTo(rx + rw - r, ry);
    ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
    ctx.lineTo(rx + rw, ry + rh - r);
    ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
    ctx.lineTo(rx + r, ry + rh);
    ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
    ctx.lineTo(rx, ry + r);
    ctx.quadraticCurveTo(rx, ry, rx + r, ry);
    ctx.closePath();
  };

  const paintAllPaths = (color: string, extraWidth: number) => {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer Grand Expressway Ring (±1020m)
    ctx.lineWidth = (20.4 + extraWidth) * scale;
    traceRoundedRect(1020, 1020, 160);
    ctx.stroke();

    // Middle Valley Loop (±480m)
    ctx.lineWidth = (18.0 + extraWidth) * scale;
    traceRoundedRect(480, 480, 80);
    ctx.stroke();

    // 5 East-West Highway Avenues crossing the 5 river bridges
    ctx.lineWidth = (18.4 + extraWidth) * scale;
    for (const bz of BRIDGE_ZS) {
      ctx.beginPath();
      ctx.moveTo(toU(-1020), toV(bz));
      ctx.lineTo(toU(1020), toV(bz));
      ctx.stroke();
    }

    // Main North-South Downtown Boulevard
    ctx.lineWidth = (19.2 + extraWidth) * scale;
    ctx.beginPath();
    ctx.moveTo(toU(-260), toV(-1020));
    ctx.lineTo(toU(-260), toV(1020));
    ctx.stroke();

    // West Express & East Valley Parkways
    ctx.lineWidth = (17.2 + extraWidth) * scale;
    for (const bx of [-680, 640]) {
      ctx.beginPath();
      ctx.moveTo(toU(bx), toV(-1020));
      ctx.lineTo(toU(bx), toV(1020));
      ctx.stroke();
    }
  };

  // 1. Solid grassy/dirt embankment shoulder blending highway cleanly into meadow (opaque for alphaTest sorting)
  paintAllPaths('#5e644e', 4.6);
  // 2. Crisp light-concrete raised shoulder curb
  paintAllPaths('#aeb6be', 2.0);
  // 3. Deep rich charcoal asphalt base (looks MUCH sharper & higher contrast!)
  paintAllPaths('#2d333b', 0);
  // 4. Slightly lighter center crown ribbon for realistic road camber depth
  paintAllPaths('#353c45', -4.2);

  // 5. Subtle outer painted WHITE edge fog lines along highways
  const paintOuterEdgeLine = (offsetFromEdge: number) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 240, 246, 0.72)';
    ctx.lineWidth = Math.max(1.2, 0.48 * scale);
    ctx.lineCap = 'round';
    // Straight avenues
    for (const bz of BRIDGE_ZS) {
      for (const s of [-1, 1]) {
        const y = toV(bz + s * (9.2 - offsetFromEdge));
        ctx.beginPath();
        ctx.moveTo(toU(-1020), y);
        ctx.lineTo(toU(1020), y);
        ctx.stroke();
      }
    }
    for (const s of [-1, 1]) {
      const xMain = toU(-260 + s * (9.6 - offsetFromEdge));
      ctx.beginPath();
      ctx.moveTo(xMain, toV(-1020));
      ctx.lineTo(xMain, toV(1020));
      ctx.stroke();
      for (const bx of [-680, 640]) {
        const xb = toU(bx + s * (8.6 - offsetFromEdge));
        ctx.beginPath();
        ctx.moveTo(xb, toV(-1020));
        ctx.lineTo(xb, toV(1020));
        ctx.stroke();
      }
    }
    ctx.restore();
  };
  paintOuterEdgeLine(1.0);

  // Subtle dark twin tire wear strips inside each lane
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 22, 26, 0.24)';
  ctx.lineWidth = Math.max(2.0, 2.2 * scale);
  for (const bz of BRIDGE_ZS) {
    for (const lane of [-4.4, 4.4]) {
      ctx.beginPath();
      ctx.moveTo(toU(-1020), toV(bz + lane));
      ctx.lineTo(toU(1020), toV(bz + lane));
      ctx.stroke();
    }
  }
  for (const bx of [-680, -260, 640]) {
    for (const lane of [-4.4, 4.4]) {
      ctx.beginPath();
      ctx.moveTo(toU(bx + lane), toV(-1020));
      ctx.lineTo(toU(bx + lane), toV(1020));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Central Plaza Roundabout asphalt, outer crisp edge line & concrete inner apron
  ctx.fillStyle = '#2f363e';
  ctx.beginPath();
  ctx.arc(toU(ROUNDABOUT_DEF.x), toV(ROUNDABOUT_DEF.z), ROUNDABOUT_DEF.outerR * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 240, 246, 0.72)';
  ctx.lineWidth = Math.max(1.2, 0.52 * scale);
  ctx.beginPath();
  ctx.arc(toU(ROUNDABOUT_DEF.x), toV(ROUNDABOUT_DEF.z), (ROUNDABOUT_DEF.outerR - 0.9) * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c4c9cd';
  ctx.beginPath();
  ctx.arc(toU(ROUNDABOUT_DEF.x), toV(ROUNDABOUT_DEF.z), (ROUNDABOUT_DEF.innerR + 0.6) * scale, 0, Math.PI * 2);
  ctx.fill();

  // Crisp high-visibility dashed amber/gold center lane markings
  ctx.save();
  ctx.strokeStyle = '#f6c94d';
  ctx.lineWidth = Math.max(1.6, 0.62 * scale);
  ctx.setLineDash([7.0 * scale, 6.8 * scale]);

  traceRoundedRect(1020, 1020, 160);
  ctx.stroke();

  traceRoundedRect(480, 480, 80);
  ctx.stroke();

  for (const bz of BRIDGE_ZS) {
    ctx.beginPath();
    ctx.moveTo(toU(-1020), toV(bz));
    ctx.lineTo(toU(1020), toV(bz));
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(toU(-260), toV(-1020));
  ctx.lineTo(toU(-260), toV(1020));
  ctx.stroke();

  ctx.strokeStyle = '#edf2f7';
  for (const bx of [-680, 640]) {
    ctx.beginPath();
    ctx.moveTo(toU(bx), toV(-1020));
    ctx.lineTo(toU(bx), toV(1020));
    ctx.stroke();
  }

  // Roundabout lane guide ring
  ctx.beginPath();
  ctx.arc(toU(ROUNDABOUT_DEF.x), toV(ROUNDABOUT_DEF.z), 22.5 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Cleanly cut out river channel so flowing blue river shows under the 5 steel-arch bridges
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = (RIVER_HALF_WIDTH * 2 + 0.6) * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = -WORLD_HALF; z <= WORLD_HALF; z += 12) {
    const cx = riverCenterX(z);
    if (z === -WORLD_HALF) ctx.moveTo(toU(cx), toV(z));
    else ctx.lineTo(toU(cx), toV(z));
  }
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

interface DuckActor {
  mesh: THREE.Group;
  pond: PondDef;
  index: number;
}

export class BusSimEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextures;
  private roadTex!: THREE.CanvasTexture;
  private layout!: ValleyLayout;
  private bus!: BusRig;
  private sound: SoundEngine;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private ducks: DuckActor[] = [];
  private clouds: THREE.Group[] = [];
  private waterUniformsList: WaterShaderUniforms[] = [];
  private towerMaterials: THREE.MeshStandardMaterial[] = [];
  private skyDome!: ReturnType<typeof createSkyDome>;
  private traffic!: TrafficSystem;
  private clockTime = 0;

  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapBase: HTMLCanvasElement | null = null;
  private minimapDirty = true;

  private save: SaveData;
  private mode: GameMode = 'title';
  private isSoftwareGl = false;

  // Passenger Job / Express Rush Mission State
  private stopBeacon!: StopBeaconRig;
  private activeMission: {
    stage: 'pickup' | 'dropoff';
    pickupIdx: number;
    dropoffIdx: number;
    passengers: number;
    baseFare: number;
    progress: number;
    timeLeftSec: number | null;
  } | null = null;
  private missionStreak = 0;
  private toastText: string | null = null;
  private toastTimer = 0;

  // Bus Physics & Manual 5-Speed Gear Controls
  private tx = 0;
  private ty = 0;
  private tz = 0;
  private heading = Math.PI;
  private speed = 0;
  private selectedGear: DriveGear = '3';
  private steerSmooth = 0;
  private wheelSpin = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private brakeFlash = false;
  private hornActive = false;
  private hasMovedOnce = false;
  private unsavedMeters = 0;

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private _tmpTargetPos = new THREE.Vector3();
  private _tmpTargetLook = new THREE.Vector3();
  private _tmpGaragePos = new THREE.Vector3();
  private camInitDone = false;

  // Inputs
  private keys = new Set<string>();
  private pedalForward = false;
  private pedalReverse = false;
  private joystickAxis = 0; // -1 (left) to +1 (right)
  private hornButtonHeld = false;
  private bumpCooldown = 0;

  private rafId = 0;
  private syncTimerId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudAccum = 0;
  private saveAccum = 0;
  private titleOrbit = 0;
  private webglError: string | null = null;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundBlur: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSave();
    this.sound = new SoundEngine(this.save.muted);

    this.boundKeyDown = (e) => this.handleKey(e, true);
    this.boundKeyUp = (e) => this.handleKey(e, false);
    this.boundResize = () => this.handleResize();
    this.boundBlur = () => {
      this.keys.clear();
      this.pedalForward = false;
      this.pedalReverse = false;
      this.joystickAxis = 0;
      this.hornButtonHeld = false;
      this.syncHornState();
    };

    try {
      this.initScene();
    } catch {
      this.webglError = 'Could not start the 3D view. Please enable WebGL or reload the page.';
      this.emitHud();
      return;
    }

    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    window.addEventListener('blur', this.boundBlur);

    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(raw);
    } catch {
      return false;
    }
  }

  private initScene(): void {
    const probeCanvas = document.createElement('canvas');
    const probeCtx = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeCtx) {
      this.isSoftwareGl = this.detectSoftwareGl(probeCtx);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxTexSize = this.renderer.capabilities.maxTextureSize || 2048;

    this.scene = new THREE.Scene();
    this.textures = createProceduralTextures(maxAniso);
    this.roadTex = createRoadOverlayTexture(maxAniso, maxTexSize);

    // Crisp RoomEnvironment PBR reflections for glossy bus paint, chrome & towers
    try {
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.72;
    } catch {
      // Safe fallback without IBL
    }

    // Procedural atmospheric sky dome with glowing sun disk & horizon halo
    this.skyDome = createSkyDome();
    this.skyDome.mesh.renderOrder = -10;
    this.scene.add(this.skyDome.mesh);

    this.camera = new THREE.PerspectiveCamera(
      46,
      (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight),
      0.2,
      4400
    );

    // Rich warm/cool outdoor lighting rig with softer crisp shadow penumbra
    this.hemiLight = new THREE.HemisphereLight('#d4ebff', '#587846', 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d4', 2.6);
    this.sunLight.position.set(55, 78, 42);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      const d = 74;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 12;
      this.sunLight.shadow.camera.far = 250;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.025;
      this.sunLight.shadow.radius = 2.5;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#8ec3f2', 0.75);
    this.rimLight.position.set(-55, 32, -48);
    this.scene.add(this.rimLight);

    // Massive lush green valley floor with sunlit grass bump relief + seamless macro-biome variation
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.42,
      roughness: 0.94,
      metalness: 0.0,
    });
    groundMat.customProgramCacheKey = () => 'valley-ground-v2';
    groundMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vGroundWP;
float grHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float grNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(grHash(i), grHash(i + vec2(1.0, 0.0)), u.x),
             mix(grHash(i + vec2(0.0, 1.0)), grHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float macroA = grNoise(vGroundWP.xz * 0.0085);
float macroB = grNoise(vGroundWP.xz * 0.026 + vec2(14.3, 9.1));
float microG = grNoise(vGroundWP.xz * 0.42);
vec3 sunlitMeadow = vec3(1.12, 1.15, 0.84);
vec3 deepClover = vec3(0.76, 0.88, 0.72);
vec3 dryGrass = vec3(1.08, 1.02, 0.78);
vec3 biomeTint = mix(deepClover, sunlitMeadow, smoothstep(0.28, 0.74, macroA));
biomeTint = mix(biomeTint, dryGrass, smoothstep(0.62, 0.9, macroB) * 0.42);
diffuseColor.rgb *= biomeTint * (0.9 + microG * 0.2);`
        );
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(5400, 5400), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Textured wet-to-dry pebble riverbanks rendered STRICTLY BELOW roads (y = 0.008)
    this.scene.add(createRiverBanks(this.textures));

    // High-resolution highway asphalt with world-space micro-grain tarmac & sheen variation
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.16,
      transparent: false,
      alphaTest: 0.45,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      roughness: 0.78,
      metalness: 0.05,
    });
    roadMat.customProgramCacheKey = () => 'valley-road-v2';
    roadMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRoadWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vRoadWP;
float rdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float rdNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rdHash(i), rdHash(i + vec2(1.0, 0.0)), u.x),
             mix(rdHash(i + vec2(0.0, 1.0)), rdHash(i + vec2(1.0, 1.0)), u.x), u.y);
}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
float grit = rdHash(floor(vRoadWP.xz * 7.5)) * 0.12 - 0.06;
float patchN = rdNoise(vRoadWP.xz * 0.065) * 0.12 - 0.06;
diffuseColor.rgb *= (1.0 + grit + patchN);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (rdNoise(vRoadWP.xz * 0.18) - 0.5) * 0.24, 0.52, 0.96);`
        );
    };
    const roadPlane = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), roadMat);
    roadPlane.rotation.x = -Math.PI / 2;
    roadPlane.position.y = 0.025;
    roadPlane.receiveShadow = true;
    this.scene.add(roadPlane);

    // Flowing animated GLSL river water ribbon (y = 0.055)
    this.waterUniformsList = [];
    const { mesh: riverMesh, uniforms: riverUniforms } = createRiverMesh();
    this.waterUniformsList.push(riverUniforms);
    this.scene.add(riverMesh);

    // Layout & 3D Props
    this.layout = createValleyLayout();

    for (const b of this.layout.bridges) {
      this.scene.add(createBridge(b, this.textures));
    }

    // All 5 scenic lakes/ponds with GLSL water, lotus pads, piers & duck wake ripples
    this.ducks = [];
    for (const pondDef of this.layout.ponds) {
      const pond = createScenicPond(this.textures, pondDef);
      this.waterUniformsList.push(pond.uniforms);
      this.scene.add(pond.group);
      pond.ducks.forEach((mesh, index) => {
        this.ducks.push({ mesh, pond: pondDef, index });
      });
    }

    this.scene.add(createRoundaboutFountain(this.textures));

    this.towerMaterials = [];
    for (const t of this.layout.towers) {
      this.scene.add(createCityTower(t, this.textures, this.towerMaterials));
    }
    for (const h of this.layout.houses) {
      this.scene.add(createHouse(h, this.textures));
    }
    for (const bs of this.layout.busStops) {
      this.scene.add(createBusStop(bs));
    }
    for (const l of this.layout.lamps) {
      this.scene.add(createStreetLamp(l.x, l.z));
    }

    this.scene.add(createInstancedTrees(this.layout.trees, this.textures));
    this.scene.add(createMeadowGrassTufts(this.layout.trees));
    this.scene.add(createInstancedRocks(this.layout.rocks));
    this.scene.add(createHorizonHills());

    this.clouds = createSkyClouds();
    for (const c of this.clouds) this.scene.add(c);

    // Living city: cycling 4-way traffic signals, AI traffic cars & walking pedestrians
    this.traffic = new TrafficSystem(this.layout.busStops, this.textures.contactShadow);
    this.scene.add(this.traffic.group);

    // Coach Bus (with saved model & livery)
    const liveryDef = LIVERIES.find((l) => l.id === this.save.livery) ?? LIVERIES[0];
    this.bus = createCoachBus(this.textures, liveryDef, this.save.selectedBus);
    this.resetBusPosition(false);
    this.scene.add(this.bus.root);

    // 3D glowing bus stop beacon + waiting passengers for Career / Rush modes
    this.stopBeacon = createStopBeacon();
    this.scene.add(this.stopBeacon.group);
    if (this.save.playStyle !== 'free') {
      this.spawnNextMission(true);
    }

    this.applySkyPreset(this.save.skyPreset);
    this.applyCameraInteriorMode();
  }

  private applySkyPreset(preset: SkyPreset): void {
    this.skyDome?.applyPreset(preset);
    let fogNear = 580;
    let fogFar = 2350;
    let towerGlow = 0.0;

    if (preset === 'morning') {
      this.scene.background = this.textures.skyDay;
      fogNear = 580;
      fogFar = 2350;
      this.scene.fog = new THREE.Fog('#cbe4f8', fogNear, fogFar);
      this.sunLight.color.set('#fff5de');
      this.sunLight.intensity = 2.65;
      this.hemiLight.color.set('#d4ebff');
      this.hemiLight.groundColor.set('#587846');
      this.hemiLight.intensity = 0.96;
      this.rimLight.color.set('#8ec3f2');
      this.rimLight.intensity = 0.72;
      this.bus.headlightMat.emissiveIntensity = 1.25;
      this.renderer.toneMappingExposure = 1.08;
      towerGlow = 0.0;
    } else if (preset === 'golden') {
      this.scene.background = this.textures.skySunset;
      fogNear = 500;
      fogFar = 2000;
      this.scene.fog = new THREE.Fog('#e6a982', fogNear, fogFar);
      this.sunLight.color.set('#ffb46b');
      this.sunLight.intensity = 2.85;
      this.hemiLight.color.set('#ffd2ad');
      this.hemiLight.groundColor.set('#5f5140');
      this.hemiLight.intensity = 0.88;
      this.rimLight.color.set('#937db3');
      this.rimLight.intensity = 0.78;
      this.bus.headlightMat.emissiveIntensity = 2.4;
      this.renderer.toneMappingExposure = 1.04;
      towerGlow = 0.45;
    } else {
      this.scene.background = this.textures.skyEvening;
      fogNear = 430;
      fogFar = 1820;
      this.scene.fog = new THREE.Fog('#496488', fogNear, fogFar);
      this.sunLight.color.set('#9eb8e8');
      this.sunLight.intensity = 1.4;
      this.hemiLight.color.set('#6482ad');
      this.hemiLight.groundColor.set('#2c3a44');
      this.hemiLight.intensity = 0.86;
      this.rimLight.color.set('#4c76b3');
      this.rimLight.intensity = 0.62;
      this.bus.headlightMat.emissiveIntensity = 3.8;
      this.renderer.toneMappingExposure = 1.15;
      towerGlow = 0.95;
    }

    for (const u of this.waterUniformsList) {
      applySkyToWaterUniforms(u, preset, fogNear, fogFar);
    }
    for (const m of this.towerMaterials) {
      m.emissiveIntensity = towerGlow;
    }
  }

  private applyCameraInteriorMode(): void {
    const inCab = this.mode === 'playing' && this.save.cameraView === 'cockpit';
    this.bus.setInteriorMode(inCab);
  }

  private handleResize(): void {
    if (this.disposed || !this.renderer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKey(e: KeyboardEvent, down: boolean): void {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    if (down) {
      this.sound.unlock();
      if (this.keys.has(code)) return;
      this.keys.add(code);

      if (code === 'Escape' || code === 'KeyP') {
        if (this.mode === 'playing') this.setMode('paused');
        else if (
          this.mode === 'paused' ||
          this.mode === 'garage' ||
          this.mode === 'settings' ||
          this.mode === 'layout'
        ) {
          this.setMode('playing');
        }
      } else if (code === 'KeyC' || code === 'KeyV') {
        if (this.mode === 'playing') this.cycleCameraView();
      } else if (code === 'KeyB') {
        if (this.mode === 'playing') this.setMode('garage');
        else if (this.mode === 'garage') this.setMode('playing');
      } else if (code === 'KeyM') {
        this.toggleMute();
      } else if (code === 'KeyR' && this.mode === 'playing') {
        this.resetBusPosition(true);
      } else if (code === 'KeyH') {
        this.syncHornState();
      } else if (this.mode === 'playing') {
        // Manual gear keyboard shortcuts: Q/E shift down/up, 1-7 gears, N neutral
        if (code === 'KeyE') this.shiftGear(1);
        else if (code === 'KeyQ') this.shiftGear(-1);
        else if (code === 'Digit1') this.setGear('1');
        else if (code === 'Digit2') this.setGear('2');
        else if (code === 'Digit3') this.setGear('3');
        else if (code === 'Digit4') this.setGear('4');
        else if (code === 'Digit5') this.setGear('5');
        else if (code === 'Digit6') this.setGear('6');
        else if (code === 'Digit7') this.setGear('7');
        else if (code === 'KeyN' || code === 'Digit0') this.setGear('N');
      }
    } else {
      this.keys.delete(code);
      if (code === 'KeyH') {
        this.syncHornState();
      }
    }
  }

  private syncHornState(): void {
    const active =
      this.mode === 'playing' &&
      (this.hornButtonHeld || this.keys.has('KeyH'));
    if (this.hornActive !== active) {
      this.hornActive = active;
      this.sound.setHorn(active);
      this.emitHud();
    }
  }

  // --- Public UI Controls ---
  public startDriving(): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.mode = 'playing';
    this.applyCameraInteriorMode();
    this.camInitDone = false;
    this.emitHud();
  }

  public setMode(mode: GameMode): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.mode = mode;
    if (mode !== 'playing') {
      this.pedalForward = false;
      this.pedalReverse = false;
      this.joystickAxis = 0;
      this.hornButtonHeld = false;
      this.syncHornState();
      this.sound.updateContinuous(false, 0, false);
    }
    this.applyCameraInteriorMode();
    this.emitHud();
  }

  public setPedal(dir: 'up' | 'down', active: boolean): void {
    if (active) this.sound.unlock();
    if (dir === 'up') this.pedalForward = active;
    else this.pedalReverse = active;
  }

  public setSteerAxis(axis: number): void {
    this.joystickAxis = Math.max(-1, Math.min(1, axis));
  }

  public setGear(gear: DriveGear): void {
    if (this.selectedGear === gear) return;
    this.sound.unlock();
    this.sound.playSoftClick();
    this.selectedGear = gear;
    this.emitHud();
  }

  public shiftGear(delta: 1 | -1): void {
    const idx = DRIVE_GEARS.findIndex((g) => g.id === this.selectedGear);
    const nextIdx = Math.max(0, Math.min(DRIVE_GEARS.length - 1, idx + delta));
    const nextGear = DRIVE_GEARS[nextIdx].id;
    this.setGear(nextGear);
  }

  public setHorn(active: boolean): void {
    if (active) this.sound.unlock();
    this.hornButtonHeld = active;
    this.syncHornState();
  }

  public cycleCameraView(): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    const order: CameraView[] = ['chase', 'cockpit', 'hood', 'side', 'front', 'far', 'overview'];
    const idx = order.indexOf(this.save.cameraView);
    this.save.cameraView = order[(idx + 1) % order.length];
    persistSave(this.save);
    this.applyCameraInteriorMode();
    this.camInitDone = false;
    this.emitHud();
  }

  public setCameraView(view: CameraView): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.save.cameraView = view;
    persistSave(this.save);
    this.applyCameraInteriorMode();
    this.camInitDone = false;
    this.emitHud();
  }

  public setSkyPreset(preset: SkyPreset): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.save.skyPreset = preset;
    this.applySkyPreset(preset);
    persistSave(this.save);
    this.emitHud();
  }

  public selectLivery(livery: LiveryId): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.save.livery = livery;
    const def = LIVERIES.find((l) => l.id === livery) ?? LIVERIES[0];
    this.bus.updateLivery(def);
    persistSave(this.save);
    this.emitHud();
  }

  public setPlayStyle(style: PlayStyle): void {
    this.sound.unlock();
    this.sound.playSoftClick();
    this.save.playStyle = style;
    this.missionStreak = 0;
    if (style === 'free') {
      this.activeMission = null;
      this.stopBeacon.group.visible = false;
      this.showToast('Free Drive — explore freely!');
    } else {
      this.spawnNextMission(true);
      this.showToast(style === 'rush' ? 'Express Rush! Beat the timer!' : 'Passenger Job started!');
    }
    persistSave(this.save);
    this.minimapDirty = true;
    this.emitHud();
  }

  public buyOrSelectBus(modelId: BusModelId): void {
    this.sound.unlock();
    const def = BUS_MODELS.find((b) => b.id === modelId);
    if (!def) return;
    const owned = this.save.ownedBuses.includes(modelId);
    if (!owned) {
      if (this.save.cash < def.price) {
        this.sound.playBump(0.4);
        this.showToast(`Need $${def.price} to buy ${def.name}`);
        this.emitHud();
        return;
      }
      this.save.cash -= def.price;
      this.save.ownedBuses = [...this.save.ownedBuses, modelId];
      this.sound.playPayoutFanfare();
      this.showToast(`Bought ${def.name}!`);
    } else {
      this.sound.playSoftClick();
    }
    this.save.selectedBus = modelId;
    this.bus.setModel(modelId);
    persistSave(this.save);
    this.emitHud();
  }

  public buyUpgrade(key: UpgradeKey): void {
    this.sound.unlock();
    const def = UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const level = this.save.upgrades[key];
    if (level >= 3) return;
    const cost = def.costs[level];
    if (this.save.cash < cost) {
      this.sound.playBump(0.4);
      this.showToast(`Need $${cost} for ${def.label}`);
      this.emitHud();
      return;
    }
    this.save.cash -= cost;
    this.save.upgrades = { ...this.save.upgrades, [key]: level + 1 };
    this.sound.playPayoutFanfare();
    this.showToast(`${def.label} upgraded to Lv ${level + 1}!`);
    persistSave(this.save);
    this.emitHud();
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 2.8;
  }

  private getBusModelDef() {
    return BUS_MODELS.find((b) => b.id === this.save.selectedBus) ?? BUS_MODELS[0];
  }

  private spawnNextMission(preferNearby: boolean): void {
    const stops = this.layout.busStops;
    if (stops.length < 2) return;

    // Pick a convenient pickup stop (closest reasonable stop first!)
    let pickupIdx = 0;
    if (preferNearby) {
      let bestDist = Infinity;
      for (let i = 0; i < stops.length; i++) {
        const d = Math.hypot(stops[i].x - this.tx, stops[i].z - this.tz);
        if (d > 25 && d < bestDist) {
          bestDist = d;
          pickupIdx = i;
        }
      }
    } else {
      pickupIdx = Math.floor(Math.random() * stops.length);
    }

    // Choose a distinct drop-off stop across the valley
    let dropoffIdx = (pickupIdx + 1) % stops.length;
    const candidates = stops
      .map((s, idx) => ({ idx, d: Math.hypot(s.x - stops[pickupIdx].x, s.z - stops[pickupIdx].z) }))
      .filter((c) => c.idx !== pickupIdx && c.d >= 260 && c.d <= 1450);
    if (candidates.length > 0) {
      dropoffIdx = candidates[Math.floor(Math.random() * candidates.length)].idx;
    }

    const tripDist = Math.hypot(
      stops[dropoffIdx].x - stops[pickupIdx].x,
      stops[dropoffIdx].z - stops[pickupIdx].z
    );
    const busDef = this.getBusModelDef();
    const maxCap = Math.max(8, busDef.seats);
    const passengers = Math.max(6, Math.round(maxCap * (0.45 + Math.random() * 0.5)));
    const baseFare = Math.round(140 + tripDist * 0.28 + passengers * 4);
    const rushTime =
      this.save.playStyle === 'rush'
        ? Math.round(Math.max(45, (tripDist + Math.hypot(stops[pickupIdx].x - this.tx, stops[pickupIdx].z - this.tz)) / 13.5 + 32))
        : null;

    this.activeMission = {
      stage: 'pickup',
      pickupIdx,
      dropoffIdx,
      passengers,
      baseFare,
      progress: 0,
      timeLeftSec: rushTime,
    };
    this.syncStopBeacon();
  }

  private syncStopBeacon(): void {
    if (!this.activeMission || this.save.playStyle === 'free') {
      this.stopBeacon.group.visible = false;
      return;
    }
    const stopIdx =
      this.activeMission.stage === 'pickup'
        ? this.activeMission.pickupIdx
        : this.activeMission.dropoffIdx;
    const stop = this.layout.busStops[stopIdx];
    this.stopBeacon.group.visible = true;
    this.stopBeacon.group.position.set(stop.x, 0, stop.z);
    const isPickup = this.activeMission.stage === 'pickup';
    const col = isPickup ? '#22c55e' : '#f59e0b';
    this.stopBeacon.ringMat.color.set(col);
    this.stopBeacon.pillarMat.color.set(col);
    this.stopBeacon.peopleGroup.visible = isPickup;
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
    persistSave(this.save);
    this.emitHud();
  }

  public resetBusPosition(playSound = true): void {
    if (playSound) {
      this.sound.unlock();
      this.sound.playSoftClick();
    }
    this.tx = this.layout.spawn.x;
    this.ty = 0;
    this.tz = this.layout.spawn.z;
    this.heading = this.layout.spawn.heading;
    this.speed = 0;
    this.selectedGear = '3';
    this.steerSmooth = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.bus.root.position.set(this.tx, this.ty, this.tz);
    this.bus.root.rotation.y = this.heading;
    this.camInitDone = false;
    this.emitHud();
  }

  public attachMinimap(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    if (canvas && !this.minimapBase) {
      this.buildMinimapBase();
    }
    this.minimapDirty = true;
  }

  private buildMinimapBase(): void {
    const size = 200;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const toX = (wx: number) => ((wx + WORLD_HALF) / WORLD_SIZE) * size;
    const toY = (wz: number) => ((wz + WORLD_HALF) / WORLD_SIZE) * size;
    const sc = size / WORLD_SIZE;

    // Lush meadow base
    ctx.fillStyle = '#4e7f3c';
    ctx.fillRect(0, 0, size, size);

    // River water band
    ctx.strokeStyle = '#2d9ec9';
    ctx.lineWidth = Math.max(3, RIVER_HALF_WIDTH * 2 * sc);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let z = -WORLD_HALF; z <= WORLD_HALF; z += 12) {
      const rx = riverCenterX(z);
      if (z === -WORLD_HALF) ctx.moveTo(toX(rx), toY(z));
      else ctx.lineTo(toX(rx), toY(z));
    }
    ctx.stroke();

    // All 3 scenic lakes / ponds
    ctx.fillStyle = '#2ca2c9';
    for (const p of PONDS) {
      ctx.beginPath();
      ctx.ellipse(toX(p.x), toY(p.z), p.rx * sc, p.rz * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Roads overlay scaled cleanly
    ctx.drawImage(this.roadTex.image, 0, 0, size, size);

    // 5 highway bridges crossing river
    ctx.fillStyle = '#aeb8c2';
    for (const bz of BRIDGE_ZS) {
      const cx = riverCenterX(bz);
      ctx.fillRect(
        toX(cx - BRIDGE_HALF_LEN),
        toY(bz - BRIDGE_WIDTH * 0.5),
        BRIDGE_HALF_LEN * 2 * sc,
        BRIDGE_WIDTH * sc
      );
    }

    // City towers
    ctx.fillStyle = '#dce4ec';
    for (const t of this.layout.towers) {
      ctx.fillRect(toX(t.x - t.w / 2), toY(t.z - t.d / 2), Math.max(2, t.w * sc), Math.max(2, t.d * sc));
    }

    // Residential houses
    ctx.fillStyle = '#e8ad84';
    for (const h of this.layout.houses) {
      ctx.fillRect(toX(h.x - h.w / 2), toY(h.z - h.d / 2), Math.max(1.5, h.w * sc), Math.max(1.5, h.d * sc));
    }

    this.minimapBase = c;
  }

  private drawMinimap(): void {
    if (!this.minimapCanvas || !this.minimapBase) return;
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.drawImage(this.minimapBase, 0, 0, w, h);

    const bx = ((this.tx + WORLD_HALF) / WORLD_SIZE) * w;
    const by = ((this.tz + WORLD_HALF) / WORLD_SIZE) * h;

    // Draw glowing GPS route line & active Bus Stop pin in Job / Rush mode!
    if (this.activeMission && this.save.playStyle !== 'free') {
      const targetIdx =
        this.activeMission.stage === 'pickup'
          ? this.activeMission.pickupIdx
          : this.activeMission.dropoffIdx;
      const stop = this.layout.busStops[targetIdx];
      const sx = ((stop.x + WORLD_HALF) / WORLD_SIZE) * w;
      const sy = ((stop.z + WORLD_HALF) / WORLD_SIZE) * h;
      const color = this.activeMission.stage === 'pickup' ? '#22c55e' : '#f59e0b';

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Draw crisp bus heading arrow
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-this.heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(-5, -5);
    ctx.lineTo(0, -2.5);
    ctx.lineTo(5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e35d28';
    ctx.beginPath();
    ctx.moveTo(0, 5.2);
    ctx.lineTo(-3.4, -3.4);
    ctx.lineTo(0, -1.5);
    ctx.lineTo(3.4, -3.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    this.minimapDirty = false;
  }

  private getBridgeTargetY(x: number, z: number): number {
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

  private resolveCollisions(dt: number): void {
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const offsets = [2.6, -2.6]; // front & rear capsule points
    const busPtRadius = 1.4;
    let hit = false;

    // If bus center is on or crossing a wide bridge, never trigger phantom river-wall bounces!
    const busSafeOnBridge = isOnBridge(this.tx, this.tz);

    for (const off of offsets) {
      const px = this.tx + fwdX * off;
      const pz = this.tz + fwdZ * off;

      // Valley perimeter boundary (±532m)
      const maxEdge = WORLD_HALF - 18;
      if (px > maxEdge) { this.tx -= px - maxEdge; hit = true; }
      if (px < -maxEdge) { this.tx -= px + maxEdge; hit = true; }
      if (pz > maxEdge) { this.tz -= pz - maxEdge; hit = true; }
      if (pz < -maxEdge) { this.tz -= pz + maxEdge; hit = true; }

      // Allow driving freely over ALL dry sand & shorelines; only DEEP river water stops bus
      if (!busSafeOnBridge && !isOnBridge(px, pz) && isInRiverWater(px, pz)) {
        const rcx = riverCenterX(pz);
        const dxRiver = px - rcx;
        const sign = dxRiver >= 0 ? 1 : -1;
        this.tx += sign * (RIVER_HALF_WIDTH + 0.15 - Math.abs(dxRiver));
        hit = true;
      }

      // Check all 3 scenic lakes/ponds — dry sandy shore is 100% drivable!
      for (const p of PONDS) {
        const dpx = px - p.x;
        const dpz = pz - p.z;
        const rx = p.rx + 0.2;
        const rz = p.rz + 0.2;
        const nx = dpx / rx;
        const nz = dpz / rz;
        const nDist = Math.hypot(nx, nz);
        if (nDist < 1.0) {
          const safeDist = Math.max(0.01, nDist);
          this.tx += (nx / safeDist - nx) * rx;
          this.tz += (nz / safeDist - nz) * rz;
          hit = true;
        }
      }

      // Circle colliders (roundabout fountain, trees, lamps)
      for (const c of this.layout.circleColliders) {
        const dx = px - c.x;
        const dz = pz - c.z;
        const minR = busPtRadius + c.r;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR) {
          const dist = Math.max(0.001, Math.sqrt(dSq));
          const push = minR - dist;
          this.tx += (dx / dist) * push;
          this.tz += (dz / dist) * push;
          hit = true;
        }
      }

      // Rect colliders (towers & houses)
      for (const r of this.layout.rectColliders) {
        const hx = r.w / 2;
        const hz = r.d / 2;
        const cx = Math.max(r.x - hx, Math.min(r.x + hx, px));
        const cz = Math.max(r.z - hz, Math.min(r.z + hz, pz));
        const dx = px - cx;
        const dz = pz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < busPtRadius * busPtRadius) {
          const dist = Math.sqrt(dSq);
          if (dist > 0.001) {
            const push = busPtRadius - dist;
            this.tx += (dx / dist) * push;
            this.tz += (dz / dist) * push;
          } else {
            this.tx += 0.4;
          }
          hit = true;
        }
      }
    }

    if (this.traffic) {
      const res = this.traffic.resolveBusCollision(this.tx, this.tz, this.heading);
      if (res.hit) {
        this.tx = res.tx;
        this.tz = res.tz;
        hit = true;
      }
    }

    if (hit) {
      if (Math.abs(this.speed) > 6 && this.bumpCooldown <= 0) {
        this.sound.playBump(Math.min(1, Math.abs(this.speed) / 22));
        this.bumpCooldown = 0.35;
      }
      this.speed *= 0.68;
    }
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
  }

  private stepSimulation(dt: number): void {
    this.clockTime += dt;

    // Continuously animate custom GLSL river & lake waves, caustics, foam & sparkles
    for (let i = 0; i < this.waterUniformsList.length; i++) {
      this.waterUniformsList[i].uTime.value = this.clockTime;
    }
    this.textures.waterRipple.offset.y -= dt * 0.14;
    this.textures.waterRipple.offset.x = Math.sin(this.clockTime * 0.45) * 0.04;

    // Glide ducks around all 3 scenic lakes
    for (let i = 0; i < this.ducks.length; i++) {
      const { mesh, pond, index } = this.ducks[i];
      const ang = this.clockTime * (0.24 + index * 0.05) + index * 2.1 + pond.x * 0.05;
      const rx = pond.rx * (0.5 - index * 0.11);
      const rz = pond.rz * (0.5 - index * 0.09);
      const dx = Math.cos(ang) * rx;
      const dz = Math.sin(ang) * rz;
      const nextX = Math.cos(ang + 0.08) * rx;
      const nextZ = Math.sin(ang + 0.08) * rz;
      mesh.position.set(dx, 0, dz);
      mesh.rotation.y = Math.atan2(nextX - dx, nextZ - dz);
    }

    // Drift sky clouds peacefully across the giant 2.5km valley sky
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += dt * (2.6 + (i % 3) * 0.9);
      if (c.position.x > 1650) c.position.x = -1650;
    }

    // Step cycling traffic signals, AI cars & walking NPC pedestrians
    if (this.traffic) {
      this.traffic.update(dt, this.tx, this.tz, this.hornActive);
    }

    // Always tick toast banner timer so Garage purchase messages auto-dismiss cleanly
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastText = null;
    }

    // Bus driving physics (only active in 'playing' mode)
    if (this.mode === 'playing') {
      const throttleKey = this.keys.has('KeyW') || this.keys.has('ArrowUp');
      const reverseKey = this.keys.has('KeyS') || this.keys.has('ArrowDown');
      const brakeKey = this.keys.has('Space');
      const leftKey = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
      const rightKey = this.keys.has('KeyD') || this.keys.has('ArrowRight');

      const throttle = throttleKey || this.pedalForward ? 1 : 0;
      const reverse = reverseKey || this.pedalReverse ? 1 : 0;

      // Combine steering wheel touch input with keyboard steering
      let steerTarget = this.joystickAxis;
      if (leftKey && !rightKey) steerTarget = -1;
      else if (rightKey && !leftKey) steerTarget = 1;

      this.steerSmooth = THREE.MathUtils.damp(this.steerSmooth, steerTarget, 10, dt);

      const gearSpec = DRIVE_GEARS.find((g) => g.id === this.selectedGear) ?? DRIVE_GEARS[4];
      const busDef = this.getBusModelDef();
      const speedUpgrade = 1 + this.save.upgrades.engine * 0.1;
      const accelUpgrade = 1 + this.save.upgrades.engine * 0.12;
      const brakeUpgrade = 1 + this.save.upgrades.brakes * 0.18;
      const handleUpgrade = 1 + this.save.upgrades.handling * 0.12;

      const offRoad = isRoadSurface(this.tx, this.tz) === 0 && !isOnBridge(this.tx, this.tz);
      const offRoadFactor = offRoad ? Math.min(1, 0.84 + this.save.upgrades.handling * 0.05) : 1.0;

      let braking = brakeKey;
      if (brakeKey) {
        this.speed = THREE.MathUtils.damp(this.speed, 0, 7.5 * brakeUpgrade, dt);
      } else if (this.selectedGear === 'R') {
        const revMax = gearSpec.maxSpeedMs * busDef.speedMult * offRoadFactor;
        if (throttle && !reverse) {
          if (this.speed > 0.4) braking = true;
          this.speed -= (this.speed > 0 ? 16 * brakeUpgrade : gearSpec.accel * busDef.accelMult * accelUpgrade) * dt;
        } else if (reverse && !throttle) {
          braking = true;
          this.speed = THREE.MathUtils.damp(this.speed, 0, 8.5 * brakeUpgrade, dt);
        } else {
          this.speed = THREE.MathUtils.damp(this.speed, 0, 1.8, dt);
        }
        this.speed = Math.max(-revMax, this.speed);
      } else if (this.selectedGear === 'N') {
        if (reverse) {
          braking = true;
          this.speed = THREE.MathUtils.damp(this.speed, 0, 7.2 * brakeUpgrade, dt);
        } else {
          this.speed = THREE.MathUtils.damp(this.speed, 0, 0.9, dt);
        }
      } else {
        const fwdMax = gearSpec.maxSpeedMs * busDef.speedMult * speedUpgrade * offRoadFactor;
        if (throttle && !reverse) {
          if (this.speed < -0.4) {
            braking = true;
            this.speed += 18 * brakeUpgrade * dt;
          } else if (this.speed > fwdMax) {
            this.speed = THREE.MathUtils.damp(this.speed, fwdMax, 3.2, dt);
          } else {
            this.speed += gearSpec.accel * busDef.accelMult * accelUpgrade * dt;
            if (this.speed > fwdMax) this.speed = fwdMax;
          }
        } else if (reverse && !throttle) {
          if (this.speed > 0.6) {
            braking = true;
            this.speed -= 17 * brakeUpgrade * dt;
          } else {
            this.speed = Math.max(-7.8, this.speed - 8.4 * dt);
          }
        } else {
          this.speed = THREE.MathUtils.damp(this.speed, 0, offRoad ? 2.2 : 1.15, dt);
        }
      }

      if (Math.abs(this.speed) < 0.04 && !throttle && !reverse) this.speed = 0;
      if (Math.abs(this.speed) > 0.8 && !this.hasMovedOnce) {
        this.hasMovedOnce = true;
      }

      // Smooth proportional steering boosted by bus model & handling upgrade
      const speedAbs = Math.abs(this.speed);
      const turnStrength = Math.min(1, speedAbs / 4.2);
      const highSpeedDamp = 1 - Math.min(0.42, Math.max(0, speedAbs - 14) * 0.02);
      const dirSign = this.speed >= -0.05 ? 1 : -1;
      const turnRate = 1.48 * busDef.turnMult * handleUpgrade * turnStrength * highSpeedDamp * dirSign;
      this.heading -= this.steerSmooth * turnRate * dt;

      const fwdX = Math.sin(this.heading);
      const fwdZ = Math.cos(this.heading);
      const prevX = this.tx;
      const prevZ = this.tz;
      this.tx += fwdX * this.speed * dt;
      this.tz += fwdZ * this.speed * dt;

      this.resolveCollisions(dt);

      const movedDist = Math.hypot(this.tx - prevX, this.tz - prevZ);
      this.unsavedMeters += movedDist;
      this.save.distanceKm += movedDist / 1000;

      // Update active Passenger Job / Express Rush mission progress!
      if (this.activeMission && this.save.playStyle !== 'free') {
        const pulse = 1 + Math.sin(this.clockTime * 4.5) * 0.08;
        this.stopBeacon.ring.scale.set(pulse, pulse, 1);

        if (this.activeMission.timeLeftSec !== null) {
          this.activeMission.timeLeftSec = Math.max(0, this.activeMission.timeLeftSec - dt);
          if (this.activeMission.timeLeftSec <= 0) {
            this.missionStreak = 0;
            this.sound.playBump(0.5);
            this.showToast('Time up! Next Express Trip ready.');
            this.spawnNextMission(true);
          }
        }

        if (this.activeMission) {
          const targetIdx =
            this.activeMission.stage === 'pickup'
              ? this.activeMission.pickupIdx
              : this.activeMission.dropoffIdx;
          const stop = this.layout.busStops[targetIdx];
          const distToStop = Math.hypot(stop.x - this.tx, stop.z - this.tz);
          if (distToStop <= 17.5 && speedAbs * 3.6 <= 46) {
            this.activeMission.progress = Math.min(1, this.activeMission.progress + dt * 0.95);
            if (this.activeMission.progress >= 1) {
              if (this.activeMission.stage === 'pickup') {
                this.activeMission.stage = 'dropoff';
                this.activeMission.progress = 0;
                this.syncStopBeacon();
                this.sound.playPickupChime();
                const dropName = this.layout.busStops[this.activeMission.dropoffIdx].name;
                this.showToast(`Boarded ${this.activeMission.passengers} -> ${dropName}`);
              } else {
                const rushMult = this.save.playStyle === 'rush' ? 1.6 : 1.0;
                const streakBonus = Math.min(200, this.missionStreak * 35);
                const earned = Math.round(this.activeMission.baseFare * busDef.payoutMult * rushMult + streakBonus);
                this.save.cash += earned;
                this.save.tripsCompleted += 1;
                this.missionStreak += 1;
                persistSave(this.save);
                this.sound.playPayoutFanfare();
                this.showToast(`+$${earned} Fare Earned!`);
                this.spawnNextMission(false);
              }
            }
          } else {
            this.activeMission.progress = Math.max(0, this.activeMission.progress - dt * 1.4);
          }
        }
      }

      // Smooth vertical elevation over the 5 wide river bridges
      const targetY = this.getBridgeTargetY(this.tx, this.tz);
      this.ty = THREE.MathUtils.damp(this.ty, targetY, 12, dt);

      // Update bus visual transforms & suspension tilt
      this.wheelSpin += this.speed * dt * 1.85;
      for (const w of this.bus.wheelMeshes) w.rotation.x = this.wheelSpin;
      for (const p of this.bus.frontWheelPivots) p.rotation.y = -this.steerSmooth * 0.44;
      this.bus.steeringWheelPivot.rotation.z = this.steerSmooth * 1.55;

      const suspDamp = Math.max(0.55, 1 - this.save.upgrades.brakes * 0.14);
      const targetRoll = THREE.MathUtils.clamp(-this.steerSmooth * (this.speed / 28) * 0.065 * suspDamp, -0.08, 0.08);
      const targetPitch = braking ? 0.032 * suspDamp : throttle ? -0.018 * suspDamp : 0;
      this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 8, dt);
      this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 8, dt);

      this.bus.root.position.set(this.tx, this.ty, this.tz);
      this.bus.root.rotation.y = this.heading;
      this.bus.bodyTilt.rotation.z = this.bodyRoll;
      this.bus.bodyTilt.rotation.x = this.bodyPitch;

      if (braking !== this.brakeFlash) {
        this.brakeFlash = braking;
        this.bus.setBrakeGlow(braking);
      }

      // Authentic diesel pitch scaled inside the active gear range!
      const engineNorm =
        this.selectedGear === 'N'
          ? throttle * 0.55
          : Math.min(1, speedAbs / Math.max(6, gearSpec.maxSpeedMs));
      this.sound.updateContinuous(true, engineNorm, braking);
      this.minimapDirty = true;

      this.saveAccum += dt;
      if (this.saveAccum >= 4.0 && this.unsavedMeters > 5) {
        this.saveAccum = 0;
        this.unsavedMeters = 0;
        persistSave(this.save);
      }
    } else if (this.mode === 'title') {
      this.titleOrbit += dt * 0.14;
      this.sound.updateContinuous(false, 0, false);
    }

    // Keep shadow frustum & sky dome locked smoothly around bus
    this.skyDome.mesh.position.set(this.tx, 0, this.tz);
    this.sunLight.position.set(this.tx + 55, 78, this.tz + 42);
    this.sunLight.target.position.set(this.tx, 0, this.tz);
    this.sunLight.target.updateMatrixWorld();

    this.updateCamera(dt);

    // Emit HUD at ~14Hz & update minimap canvas directly
    this.hudAccum += dt;
    if (this.hudAccum >= 0.07) {
      this.hudAccum = 0;
      if (this.minimapDirty) this.drawMinimap();
      this.emitHud();
    }
  }

  private updateCamera(dt: number): void {
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const setFov = (nextFov: number) => {
      if (Math.abs(this.camera.fov - nextFov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    };

    if (this.mode === 'title') {
      const r = 24;
      const cx = this.tx + Math.cos(this.titleOrbit) * r;
      const cz = this.tz + Math.sin(this.titleOrbit) * r;
      setFov(44);
      this.camera.position.set(cx, 11.2, cz);
      this.camera.lookAt(this.tx + 2, 2.2, this.tz - 2);
      return;
    }

    if (this.mode === 'garage') {
      const gx = this.tx - rightX * 10.5 + fwdX * 9.5;
      const gz = this.tz - rightZ * 10.5 + fwdZ * 9.5;
      setFov(42);
      this._tmpGaragePos.set(gx, 3.6 + this.ty, gz);
      this.camera.position.lerp(this._tmpGaragePos, Math.min(1, dt * 6));
      this.camera.lookAt(this.tx, 1.8 + this.ty, this.tz);
      return;
    }

    const view = this.save.cameraView;
    const targetPos = this._tmpTargetPos;
    const targetLook = this._tmpTargetLook;

    if (view === 'cockpit') {
      const eyeSide = -0.56;
      const eyeUp = 2.3;
      const eyeFwd = 2.52;
      targetPos.set(
        this.tx + rightX * eyeSide + fwdX * eyeFwd,
        this.ty + eyeUp + this.bodyPitch * 0.6,
        this.tz + rightZ * eyeSide + fwdZ * eyeFwd
      );
      const lookSide = eyeSide - this.steerSmooth * 1.9;
      targetLook.set(
        this.tx + rightX * lookSide + fwdX * 26,
        this.ty + 1.68,
        this.tz + rightZ * lookSide + fwdZ * 26
      );
      setFov(62 + Math.min(6, Math.abs(this.speed) * 0.16));
      this.camera.position.copy(targetPos);
      this.camera.lookAt(targetLook);
      return;
    }

    if (view === 'hood') {
      // Low dramatic road-level front dashcam right ahead of windshield
      targetPos.set(
        this.tx + fwdX * 4.68,
        this.ty + 2.02 + this.bodyPitch * 0.5,
        this.tz + fwdZ * 4.68
      );
      targetLook.set(
        this.tx + fwdX * 44 - rightX * this.steerSmooth * 2.5,
        this.ty + 1.55,
        this.tz + fwdZ * 44 - rightZ * this.steerSmooth * 2.5
      );
      setFov(64 + Math.min(9, Math.abs(this.speed) * 0.24));
      this.camera.position.copy(targetPos);
      this.camera.lookAt(targetLook);
      return;
    }

    if (view === 'side') {
      // Low cinematic side tracking shot showing spinning wheels & coach body profile
      targetPos.set(
        this.tx + rightX * 8.6 - fwdX * 1.2,
        this.ty + 2.35,
        this.tz + rightZ * 8.6 - fwdZ * 1.2
      );
      targetLook.set(
        this.tx + fwdX * 1.6,
        this.ty + 1.55,
        this.tz + fwdZ * 1.6
      );
      setFov(48);
    } else if (view === 'front') {
      // Hero front-3/4 angle looking back at oncoming grille & headlights
      targetPos.set(
        this.tx + fwdX * 15.2 - rightX * 5.0,
        this.ty + 4.1,
        this.tz + fwdZ * 15.2 - rightZ * 5.0
      );
      targetLook.set(
        this.tx,
        this.ty + 1.75,
        this.tz
      );
      setFov(46);
    } else if (view === 'far') {
      // Wide scenic vista chase camera ideal for the massive 2.5km highways
      targetPos.set(
        this.tx - fwdX * 28.5,
        this.ty + 13.5,
        this.tz - fwdZ * 28.5
      );
      targetLook.set(
        this.tx + fwdX * 10.0,
        this.ty + 2.0,
        this.tz + fwdZ * 10.0
      );
      setFov(52 + Math.min(8, Math.abs(this.speed) * 0.22));
    } else if (view === 'overview') {
      targetPos.set(this.tx + 72, 112, this.tz + 74);
      targetLook.set(this.tx, 0, this.tz);
      setFov(40);
    } else {
      targetPos.set(
        this.tx - fwdX * 16.5,
        this.ty + 6.9,
        this.tz - fwdZ * 16.5
      );
      targetLook.set(
        this.tx + fwdX * 7.2,
        this.ty + 2.2,
        this.tz + fwdZ * 7.2
      );
      setFov(48 + Math.min(11, Math.abs(this.speed) * 0.34));
    }

    if (!this.camInitDone) {
      this.camPos.copy(targetPos);
      this.camLook.copy(targetLook);
      this.camInitDone = true;
    } else {
      const k = 1 - Math.exp(-(view === 'overview' ? 5.5 : 8.2) * dt);
      this.camPos.lerp(targetPos, k);
      this.camLook.lerp(targetLook, k);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const speedKmh = Math.round(Math.abs(this.speed) * 3.6);
    let mission: MissionSnapshot | null = null;
    if (this.activeMission && this.save.playStyle !== 'free') {
      const targetIdx =
        this.activeMission.stage === 'pickup'
          ? this.activeMission.pickupIdx
          : this.activeMission.dropoffIdx;
      const stop = this.layout.busStops[targetIdx];
      const dx = stop.x - this.tx;
      const dz = stop.z - this.tz;
      const distanceM = Math.round(Math.hypot(dx, dz));
      const worldAngle = Math.atan2(dx, dz);
      // Convert relative angle so 0 = straight ahead, +deg = right, -deg = left
      let rel = ((this.heading - worldAngle) * 180) / Math.PI;
      while (rel > 180) rel -= 360;
      while (rel < -180) rel += 360;
      const busDef = this.getBusModelDef();
      const rushMult = this.save.playStyle === 'rush' ? 1.6 : 1.0;

      mission = {
        stage: this.activeMission.stage,
        targetName: stop.name,
        distanceM,
        bearingDeg: rel,
        passengers: this.activeMission.passengers,
        fare: Math.round(this.activeMission.baseFare * busDef.payoutMult * rushMult),
        progress: this.activeMission.progress,
        timeLeftSec: this.activeMission.timeLeftSec !== null ? Math.ceil(this.activeMission.timeLeftSec) : null,
        streak: this.missionStreak,
      };
    }

    this.onHudUpdate({
      mode: this.mode,
      playStyle: this.save.playStyle,
      speedKmh,
      gear: this.selectedGear,
      distanceKm: this.save.distanceKm,
      areaName: getAreaName(this.tx, this.tz),
      cameraView: this.save.cameraView,
      skyPreset: this.save.skyPreset,
      livery: this.save.livery,
      muted: this.save.muted,
      hornActive: this.hornActive,
      hasMovedOnce: this.hasMovedOnce,
      cash: this.save.cash,
      selectedBus: this.save.selectedBus,
      ownedBuses: this.save.ownedBuses,
      upgrades: this.save.upgrades,
      tripsCompleted: this.save.tripsCompleted,
      mission,
      toastText: this.toastText,
      webglError: this.webglError,
    });
  }

  private tick = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    const gl = this.renderer?.getContext() as WebGL2RenderingContext | undefined;
    if (this.isSoftwareGl && gl && typeof gl.fenceSync === 'function') {
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!fence) {
        this.rafId = requestAnimationFrame(this.tick);
        return;
      }
      const start = performance.now();
      const poll = () => {
        if (this.disposed) return;
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || performance.now() - start > 80) {
          gl.deleteSync(fence);
          this.rafId = requestAnimationFrame(this.tick);
        } else {
          this.syncTimerId = window.setTimeout(poll, 16);
        }
      };
      this.syncTimerId = window.setTimeout(poll, 16);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.syncTimerId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('blur', this.boundBlur);
    this.sound.dispose();
    if (this.scene) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          for (const m of mat) {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        } else if (mat && !disposedMats.has(mat)) {
          disposedMats.add(mat);
          mat.dispose();
        }
      });
    }
    this.textures?.dispose();
    this.roadTex?.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.renderer?.dispose();
  }
}
