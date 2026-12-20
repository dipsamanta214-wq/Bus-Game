import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import {
  POND_DEF,
  RIVER_BANK_HALF,
  RIVER_HALF_WIDTH,
  ROUNDABOUT_DEF,
  riverCenterX,
  type BridgeDef,
  type BusStopDef,
  type HouseDef,
  type PondDef,
  type RockDef,
  type TowerDef,
  type TreeDef,
} from './town';
import type { BusModelId, LiveryDef } from './types';
import { createWaterShaderMaterial, type WaterShaderUniforms } from './water';

export interface BusRig {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Object3D[];
  tailLightMat: THREE.MeshStandardMaterial;
  steeringWheelPivot: THREE.Group;
  headlightMat: THREE.MeshStandardMaterial;
  updateLivery: (livery: LiveryDef) => void;
  setBrakeGlow: (braking: boolean) => void;
  setInteriorMode: (inCab: boolean) => void;
  setModel: (modelId: BusModelId) => void;
}

export function createCoachBus(
  textures: ProceduralTextures,
  initialLivery: LiveryDef,
  initialModel: BusModelId = 'city'
): BusRig {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Dimensions: 2.55m wide, ~8.8m long, ~3.2m tall — sleek modern city/tourist coach!
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: initialLivery.bodyHex,
    roughness: 0.2,
    metalness: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: initialLivery.stripeHex,
    roughness: 0.24,
    metalness: 0.38,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: '#20262e',
    roughness: 0.68,
    metalness: 0.55,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e6edf4',
    roughness: 0.12,
    metalness: 0.96,
    envMapIntensity: 1.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#16283a',
    roughness: 0.04,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });
  const roofUnitMat = new THREE.MeshStandardMaterial({
    color: '#e5ebf2',
    roughness: 0.45,
    metalness: 0.12,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#181c21',
    roughness: 0.92,
    metalness: 0.05,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff8de',
    emissive: '#ffdc8a',
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: '#ff9d2e',
    emissive: '#ff8a14',
    emissiveIntensity: 1.3,
    roughness: 0.25,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: '#a82222',
    emissive: '#ff2e22',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Soft ground contact shadow beneath bus (polygonOffset prevents flicker on asphalt/bridges)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 10.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.048;
  shadow.renderOrder = 1;
  root.add(shadow);

  // Lower chassis underbody & bumpers
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.36, 8.65), chassisMat);
  chassis.position.set(0, 0.52, 0);
  chassis.castShadow = true;
  bodyTilt.add(chassis);

  // Lower painted body skirt (visible from outside AND below windshield in Cab)
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.04, 8.85), bodyMat);
  lowerHull.position.set(0, 1.15, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  bodyTilt.add(lowerHull);

  // Sleek painted wrap-around accent stripe along sides & rear
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.24, 8.9), stripeMat);
  stripe.position.set(0, 1.24, 0);
  bodyTilt.add(stripe);

  // Upper body greenhouse (hidden when camera is inside Cab!)
  const outerBodyGroup = new THREE.Group();

  // Rear solid coach body & engine louver bay
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.48, 0.9), bodyMat);
  rearWall.position.set(0, 2.38, -3.96);
  rearWall.castShadow = true;
  outerBodyGroup.add(rearWall);

  // Dark panoramic side window band
  const windowBand = new THREE.Mesh(new THREE.BoxGeometry(2.46, 1.08, 7.6), glassMat);
  windowBand.position.set(0, 2.26, 0.22);
  outerBodyGroup.add(windowBand);

  // Crisp window vertical mullions along both sides
  const pillarGeo = new THREE.BoxGeometry(2.54, 1.1, 0.14);
  for (let z = -3.0; z <= 3.6; z += 1.32) {
    const mullion = new THREE.Mesh(pillarGeo, chassisMat);
    mullion.position.set(0, 2.26, z);
    outerBodyGroup.add(mullion);
  }

  // Front panoramic curved windshield glass
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.22, 0.14), glassMat);
  frontGlass.position.set(0, 2.28, 4.38);
  frontGlass.rotation.x = -0.06;
  outerBodyGroup.add(frontGlass);

  // Rounded roofline & sleek coach roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 8.8), bodyMat);
  roof.position.set(0, 2.96, -0.02);
  roof.castShadow = true;
  outerBodyGroup.add(roof);

  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 8.5), roofUnitMat);
  roofCrown.position.set(0, 3.16, -0.02);
  outerBodyGroup.add(roofCrown);

  // Dual rooftop AC pods
  for (const rz of [-1.2, 1.6]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.26, 1.68), roofUnitMat);
    ac.position.set(0, 3.31, rz);
    ac.castShadow = true;
    outerBodyGroup.add(ac);
  }

  // Glowing front destination LED strip sign above windshield
  const destBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.2, 0.1),
    new THREE.MeshStandardMaterial({
      color: '#ffce54',
      emissive: '#ffa62b',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  destBar.position.set(0, 2.92, 4.38);
  outerBodyGroup.add(destBar);

  // Front & rear amber roof marker lights
  for (const sx of [-1.05, 1.05]) {
    const fm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), amberMat);
    fm.position.set(sx, 3.04, 4.38);
    outerBodyGroup.add(fm);
    const rm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), tailLightMat);
    rm.position.set(sx, 3.04, -4.4);
    outerBodyGroup.add(rm);
  }

  // Passenger folding door trim on right side (+X front)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.08, 1.05), chassisMat);
  doorFrame.position.set(1.26, 1.72, 3.22);
  outerBodyGroup.add(doorFrame);

  // --- Model-Specific Add-Ons (Double-Decker Upper Deck / Luxury Aero Spoiler & Chrome) ---
  const doubleDeckGroup = new THREE.Group();
  const upperHull = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.18, 8.65), bodyMat);
  upperHull.position.set(0, 3.72, -0.05);
  upperHull.castShadow = true;
  const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.72, 7.65), glassMat);
  upperWin.position.set(0, 3.84, 0.08);
  const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.24, 8.55), roofUnitMat);
  upperRoof.position.set(0, 4.42, -0.05);
  upperRoof.castShadow = true;
  const upperStripe = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 8.7), stripeMat);
  upperStripe.position.set(0, 3.3, -0.05);
  doubleDeckGroup.add(upperHull, upperWin, upperRoof, upperStripe);
  outerBodyGroup.add(doubleDeckGroup);

  const luxuryTrimGroup = new THREE.Group();
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.18, 0.75), bodyMat);
  spoiler.position.set(0, 3.24, -4.15);
  spoiler.rotation.x = 0.25;
  const chromeRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 8.2), chromeMat);
  chromeRailL.position.set(-1.29, 0.72, 0);
  const chromeRailR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 8.2), chromeMat);
  chromeRailR.position.set(1.29, 0.72, 0);
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.58, 0.08, 8.6),
    new THREE.MeshStandardMaterial({ color: '#c4f2ff', emissive: '#6ad2ff', emissiveIntensity: 1.5 })
  );
  ledStrip.position.set(0, 2.86, 0);
  luxuryTrimGroup.add(spoiler, chromeRailL, chromeRailR, ledStrip);
  outerBodyGroup.add(luxuryTrimGroup);

  bodyTilt.add(outerBodyGroup);

  // Tall coach side-view mirrors (visible in BOTH Chase and Cockpit Cab views!)
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.07), chassisMat);
    arm.position.set(s * 1.4, 2.24, 4.1);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.2), chassisMat);
    housing.position.set(s * 1.54, 2.02, 4.15);
    const mirrorFace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.04), chromeMat);
    mirrorFace.position.set(s * 1.54, 2.02, 4.05);
    bodyTilt.add(arm, housing, mirrorFace);
  }

  // Front Chrome Grille, Headlights, Fog Lights & License Plate
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.3, 0.22), chassisMat);
  frontBumper.position.set(0, 0.62, 4.44);
  bodyTilt.add(frontBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.08), chromeMat);
  grille.position.set(0, 0.92, 4.44);
  bodyTilt.add(grille);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.1), headlightMat);
    hl.position.set(s * 0.92, 0.98, 4.44);
    bodyTilt.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.1), tailLightMat);
    tl.position.set(s * 1.04, 1.08, -4.44);
    bodyTilt.add(tl);
  }

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.14, 0.05),
    new THREE.MeshStandardMaterial({ color: '#f4f6f9', roughness: 0.4 })
  );
  plate.position.set(0, 0.64, 4.56);
  bodyTilt.add(plate);

  // Rear engine vent louvers
  const louver = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.54, 0.08), chassisMat);
  louver.position.set(0, 0.98, -4.44);
  bodyTilt.add(louver);

  // --- First-Person Bus Driver Cab Interior (shown in Cockpit 'Cab' camera!) ---
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;

  const dashMat = new THREE.MeshStandardMaterial({ color: '#1f2630', roughness: 0.78, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#141920', roughness: 0.62, metalness: 0.28 });
  const dialGlowMat = new THREE.MeshStandardMaterial({
    color: '#dff6ff',
    emissive: '#6ad2ff',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const warmBtnMat = new THREE.MeshStandardMaterial({
    color: '#ffd670',
    emissive: '#ffaa2b',
    emissiveIntensity: 1.3,
  });

  // Wide sweeping panoramic bus dashboard
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.44, 0.85), dashMat);
  dash.position.set(0, 1.56, 3.88);
  interiorGroup.add(dash);

  // Instrument cluster hood + glowing speed & RPM dials
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.28), trimMat);
  binnacle.position.set(-0.56, 1.84, 3.74);
  binnacle.rotation.x = -0.35;
  interiorGroup.add(binnacle);

  for (const dx of [-0.72, -0.4]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 16), dialGlowMat);
    dial.rotation.x = Math.PI / 2 - 0.35;
    dial.position.set(dx, 1.84, 3.6);
    interiorGroup.add(dial);
  }
  // Tiny dashboard air-horn & door switch indicator lights
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.03), i === 1 ? amberMat : warmBtnMat);
    btn.position.set(0.18 + i * 0.12, 1.79, 3.55);
    interiorGroup.add(btn);
  }

  // Wide A-pillars & upper windshield visor frame
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.14), trimMat);
    pillar.position.set(s * 1.21, 2.38, 4.22);
    pillar.rotation.x = -0.05;
    interiorGroup.add(pillar);
  }
  const topBrow = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.2, 0.22), trimMat);
  topBrow.position.set(0, 3.04, 4.18);
  interiorGroup.add(topBrow);

  // Hanging wide cabin mirror
  const mirrorRod = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.03), trimMat);
  mirrorRod.position.set(0, 2.86, 4.02);
  const mirrorBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.035), chromeMat);
  mirrorBody.position.set(0, 2.75, 4.0);
  interiorGroup.add(mirrorRod, mirrorBody);

  // Large iconic flat-angled Coach Bus Steering Wheel!
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.42, 10), trimMat);
  steerCol.rotation.x = Math.PI / 2 - 0.56;
  steerCol.position.set(-0.56, 1.66, 3.45);
  interiorGroup.add(steerCol);

  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(-0.56, 1.82, 3.24);
  steeringWheelPivot.rotation.x = -0.56;

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 10, 26), trimMat);
  steeringWheelPivot.add(wheelRim);

  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 14), dashMat);
  wheelHub.rotation.x = Math.PI / 2;
  steeringWheelPivot.add(wheelHub);

  // Bright top center stripe on steering wheel so turns read clearly!
  const wheelStripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.068, 0.07), stripeMat);
  wheelStripe.position.set(0, 0.28, 0);
  steeringWheelPivot.add(wheelStripe);

  const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.035, 0.026), chromeMat);
  const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.026), chromeMat);
  spoke2.position.set(0, -0.14, 0);
  steeringWheelPivot.add(spoke1, spoke2);

  interiorGroup.add(steeringWheelPivot);
  bodyTilt.add(interiorGroup);

  // 6 Realistic Coach Wheels (2 steerable front + 4 dual rear drive axle tires)
  const tireGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.36, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.39, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.41, 0.09, 0.09);

  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Object3D[] = [];

  const wheelSpots: [number, number, boolean][] = [
    [-1.16, 2.75, true],
    [1.16, 2.75, true],
    [-1.16, -2.05, false],
    [1.16, -2.05, false],
    [-1.16, -3.22, false],
    [1.16, -3.22, false],
  ];

  for (const [wx, wz, isFront] of wheelSpots) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.54, wz);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    const lug = new THREE.Mesh(lugGeo, chassisMat);
    spin.add(tire, rim, lug);
    pivot.add(spin);
    root.add(pivot);
    wheelMeshes.push(spin);
    if (isFront) frontWheelPivots.push(pivot);
  }

  const applyModel = (modelId: BusModelId) => {
    doubleDeckGroup.visible = modelId === 'double';
    luxuryTrimGroup.visible = modelId === 'luxury';
    if (modelId === 'mini') {
      root.scale.set(0.92, 0.88, 0.74);
    } else if (modelId === 'luxury') {
      root.scale.set(1.04, 1.0, 1.12);
    } else {
      root.scale.set(1.0, 1.0, 1.0);
    }
  };
  applyModel(initialModel);

  return {
    root,
    bodyTilt,
    frontWheelPivots,
    wheelMeshes,
    tailLightMat,
    steeringWheelPivot,
    headlightMat,
    updateLivery: (livery: LiveryDef) => {
      bodyMat.color.set(livery.bodyHex);
      stripeMat.color.set(livery.stripeHex);
    },
    setBrakeGlow: (braking: boolean) => {
      tailLightMat.emissiveIntensity = braking ? 2.8 : 0.85;
    },
    setInteriorMode: (inCab: boolean) => {
      outerBodyGroup.visible = !inCab;
      interiorGroup.visible = inCab;
    },
    setModel: applyModel,
  };
}

export function createCityTower(
  t: TowerDef,
  textures: ProceduralTextures,
  emissiveCollector?: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(t.x, 0, t.z);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(t.w + 4.5, t.d + 4.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  g.add(shadow);

  const repX = Math.max(1, Math.round(t.w / 6));
  const repY = Math.max(1, Math.round(t.h / 10));
  const facadeTex = textures.towerFacade.clone();
  facadeTex.needsUpdate = true;
  facadeTex.repeat.set(repX, repY);

  const emTex = textures.towerEmissive.clone();
  emTex.needsUpdate = true;
  emTex.repeat.set(repX, repY);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    emissive: '#ffd588',
    emissiveMap: emTex,
    emissiveIntensity: 0.0,
    color: t.bodyColor,
    roughness: 0.28,
    metalness: 0.48,
    envMapIntensity: 1.15,
  });
  if (emissiveCollector) emissiveCollector.push(bodyMat);
  const baseMat = new THREE.MeshStandardMaterial({ color: t.accentColor, roughness: 0.56, metalness: 0.16 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#5c6672', roughness: 0.78 });

  // Ground floor lobby plinth
  const baseH = 3.2;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.3, baseH, t.d + 0.3), baseMat);
  plinth.position.y = baseH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main glass tower shaft
  const shaftH = t.h - baseH;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(t.w, shaftH, t.d), bodyMat);
  shaft.position.y = baseH + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Rooftop parapet & mechanical penthouse
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.4, 0.55, t.d + 0.4), roofMat);
  parapet.position.y = t.h + 0.25;
  g.add(parapet);

  const mech = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.42, 1.8, t.d * 0.4), roofMat);
  mech.position.set(0, t.h + 1.15, 0);
  mech.castShadow = true;
  g.add(mech);

  if (t.hasAwning) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(t.w * 0.55, 0.18, 1.4), new THREE.MeshStandardMaterial({ color: t.accentColor, roughness: 0.6 }));
    awning.position.set(0, baseH + 0.1, t.d / 2 + 0.7);
    awning.rotation.x = 0.16;
    g.add(awning);
  }

  return g;
}

export function createHouse(h: HouseDef, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.rotY;

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(h.w + 3.0, h.d + 3.0),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.016;
  g.add(shadow);

  const foundMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.88 });
  const wallMat = new THREE.MeshStandardMaterial({ color: h.wallColor, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofTile, color: h.roofColor, roughness: 0.78 });
  const winMat = new THREE.MeshStandardMaterial({ map: textures.houseWindow, roughness: 0.2, metalness: 0.2 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#6b3a29', roughness: 0.72 });

  const foundH = 0.45;
  const found = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.2, foundH, h.d + 0.2), foundMat);
  found.position.y = foundH / 2;
  found.castShadow = true;
  found.receiveShadow = true;
  g.add(found);

  const wallH = h.h - foundH;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(h.w, wallH, h.d), wallMat);
  walls.position.y = foundH + wallH / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Steep pitched gable roof
  const peak = 2.4;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(h.w / 2 + 0.6), 0);
  roofShape.lineTo(0, peak);
  roofShape.lineTo(h.w / 2 + 0.6, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: h.d + 1.0, bevelEnabled: false });
  roofGeo.translate(0, 0, -(h.d / 2 + 0.5));
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = h.h - 0.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Door & windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.9, 0.14), doorMat);
  door.position.set(0, foundH + 0.95, h.d / 2 + 0.04);
  g.add(door);

  const winGeo = new THREE.BoxGeometry(1.15, 1.15, 0.12);
  for (const sx of [-1, 1]) {
    const wf = new THREE.Mesh(winGeo, winMat);
    wf.position.set(sx * (h.w * 0.3), foundH + 1.75, h.d / 2 + 0.04);
    g.add(wf);
    const wb = new THREE.Mesh(winGeo, winMat);
    wb.position.set(sx * (h.w * 0.28), foundH + 1.75, -(h.d / 2 + 0.04));
    g.add(wb);
    const ws = new THREE.Mesh(winGeo, winMat);
    ws.rotation.y = Math.PI / 2;
    ws.position.set(sx * (h.w / 2 + 0.04), foundH + 1.75, 0);
    g.add(ws);
  }

  // Garden hedge bushes beside porch
  const hedgeMat = new THREE.MeshStandardMaterial({ color: '#3f7c3c', roughness: 0.9 });
  for (const sx of [-1, 1]) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 7), hedgeMat);
    bush.scale.set(1.25, 0.72, 0.85);
    bush.position.set(sx * 1.45, 0.42, h.d / 2 + 0.6);
    bush.castShadow = true;
    g.add(bush);
  }

  return g;
}

export function createRiverMesh(): { mesh: THREE.Mesh; uniforms: WaterShaderUniforms } {
  const zSegs = 280;
  const xSegs = 6; // subdivides width so water waves roll smoothly across river
  const zMin = -2100;
  const zMax = 2100;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= zSegs; i++) {
    const t = i / zSegs;
    const z = zMin + (zMax - zMin) * t;
    const cx = riverCenterX(z);
    for (let j = 0; j <= xSegs; j++) {
      const u = j / xSegs;
      const x = cx + (u * 2 - 1) * RIVER_HALF_WIDTH;
      positions.push(x, 0.055, z);
      uvs.push(u, t * 96);
    }
    if (i < zSegs) {
      const row = i * (xSegs + 1);
      const next = (i + 1) * (xSegs + 1);
      for (let j = 0; j < xSegs; j++) {
        indices.push(row + j, next + j, row + j + 1);
        indices.push(row + j + 1, next + j, next + j + 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const { material, uniforms } = createWaterShaderMaterial({
    mode: 'river',
    waveScale: 1.05,
    waveHeight: 0.1,
    flowSpeed: 1.2,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

export function createRiverBanks(textures: ProceduralTextures): THREE.Mesh {
  const segs = 240;
  const zMin = -2100;
  const zMax = 2100;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = zMin + (zMax - zMin) * t;
    const cx = riverCenterX(z);
    positions.push(cx - RIVER_BANK_HALF, 0.008, z);
    positions.push(cx + RIVER_BANK_HALF, 0.008, z);
    uvs.push(0, t);
    uvs.push(1, t);
    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.sandBank,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function createBridge(b: BridgeDef, textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.centerX, 0, b.z);

  const concreteMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, color: '#bcc4cc', roughness: 0.8 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#3b424c', roughness: 0.72 });
  const railMat = new THREE.MeshStandardMaterial({ color: '#e5ebf0', roughness: 0.35, metalness: 0.65 });
  const lineMat = new THREE.MeshBasicMaterial({ color: '#f5cb5c' });

  // Flat main asphalt deck + smooth angled concrete/asphalt approach ramps matching physics!
  const rampLen = 6.5;
  const flatLen = Math.max(10, b.length - rampLen * 2);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(flatLen, 0.36, b.width), deckMat);
  deck.position.y = 0.22;
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Sloped approach wedges at East & West bridge ends so tires never clip vertical edges
  const rampSlope = Math.atan2(0.38, rampLen);
  const rampHyp = Math.hypot(rampLen, 0.38);
  for (const sx of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.14, b.width), deckMat);
    ramp.position.set(sx * (flatLen / 2 + rampLen / 2 - 0.1), 0.16, 0);
    ramp.rotation.z = sx > 0 ? -rampSlope : rampSlope;
    ramp.receiveShadow = true;
    g.add(ramp);
  }

  // Dashed center line across bridge
  for (let x = -flatLen / 2 + 1.5; x < flatLen / 2 - 1.5; x += 4.2) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.04, 0.22), lineMat);
    dash.position.set(x, 0.415, 0);
    g.add(dash);
  }

  // Side concrete curbs, steel safety guardrails & graceful bridge arch posts
  for (const sz of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(b.length + 0.6, 0.56, 0.9), concreteMat);
    curb.position.set(0, 0.36, sz * (b.width / 2 - 0.15));
    curb.castShadow = true;
    g.add(curb);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(b.length, 0.16, 0.16), railMat);
    rail.position.set(0, 1.32, sz * (b.width / 2 - 0.15));
    g.add(rail);

    for (let x = -b.length / 2 + 1.5; x <= b.length / 2 - 1.5; x += 4.5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.28), concreteMat);
      post.position.set(x, 0.92, sz * (b.width / 2 - 0.15));
      post.castShadow = true;
      g.add(post);
    }

    // Subtle steel arch ribbon spanning over the water
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-b.length / 2 + 2, 0.6, sz * (b.width / 2 - 0.15)),
      new THREE.Vector3(-b.length * 0.22, 3.8, sz * (b.width / 2 - 0.15)),
      new THREE.Vector3(0, 4.9, sz * (b.width / 2 - 0.15)),
      new THREE.Vector3(b.length * 0.22, 3.8, sz * (b.width / 2 - 0.15)),
      new THREE.Vector3(b.length / 2 - 2, 0.6, sz * (b.width / 2 - 0.15)),
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 24, 0.24, 8, false), railMat);
    arch.castShadow = true;
    g.add(arch);
  }

  return g;
}

export function createScenicPond(
  textures: ProceduralTextures,
  pondDef: PondDef = POND_DEF
): { group: THREE.Group; ducks: THREE.Group[]; uniforms: WaterShaderUniforms } {
  const group = new THREE.Group();
  group.position.set(pondDef.x, 0, pondDef.z);

  // Warm pebbled shoreline ring strictly under roads
  const bank = new THREE.Mesh(
    new THREE.CircleGeometry(1, 56),
    new THREE.MeshStandardMaterial({
      color: '#bfa97e',
      map: textures.stoneWall,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  bank.rotation.x = -Math.PI / 2;
  bank.scale.set(pondDef.rx + 3.4, pondDef.rz + 3.4, 1);
  bank.position.y = 0.012;
  bank.receiveShadow = true;
  group.add(bank);

  // Darker submerged pebble bed for natural depth beneath translucent shore water
  const bed = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshStandardMaterial({ color: '#315457', roughness: 0.98 })
  );
  bed.rotation.x = -Math.PI / 2;
  bed.scale.set(pondDef.rx * 0.98, pondDef.rz * 0.98, 1);
  bed.position.y = 0.02;
  group.add(bed);

  // High-fidelity GLSL water shader with Fresnel sky reflection, shore foam & sun sparkles
  const { material: pondMat, uniforms } = createWaterShaderMaterial({
    mode: 'pond',
    waveScale: 0.9,
    waveHeight: 0.025,
    flowSpeed: 0.55,
  });
  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(1, 56), pondMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(pondDef.rx, pondDef.rz, 1);
  pondWater.position.y = 0.06;
  pondWater.renderOrder = 2;
  group.add(pondWater);

  // Wooden pier jutting over the pond
  const pierMat = new THREE.MeshStandardMaterial({ map: textures.woodDeck, roughness: 0.8 });
  const postMat = new THREE.MeshStandardMaterial({ color: '#5c3f26', roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 7.6), pierMat);
  deck.position.set(0, 0.34, pondDef.rz - 2.0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-2.4, 0.6, 3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.95, 6), postMat);
      post.position.set(sx, 0.3, pondDef.rz - 2.0 + sz);
      group.add(post);
    }
  }

  // Lily pads with occasional pink lotus blooms (always cleanly above calm pond ripples!)
  const padGeo = new THREE.CircleGeometry(0.8, 12, 0.25, Math.PI * 1.8);
  const padMat = new THREE.MeshStandardMaterial({ color: '#3f8c39', roughness: 0.72 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: '#f7a8c4', roughness: 0.55 });
  for (let i = 0; i < 18; i++) {
    const ang = i * 1.7 + 0.4;
    const rr = 0.38 + (i % 4) * 0.14;
    const px = Math.cos(ang) * pondDef.rx * rr;
    const pz = Math.sin(ang) * pondDef.rz * rr;
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = ang;
    pad.position.set(px, 0.115, pz);
    pad.renderOrder = 3;
    group.add(pad);
    if (i % 4 === 0) {
      const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.26, 6), lotusMat);
      bloom.rotation.x = Math.PI;
      bloom.position.set(px, 0.21, pz);
      bloom.renderOrder = 3;
      group.add(bloom);
    }
  }

  // Animated swimming ducks with subtle white water ripple rings!
  const ducks: THREE.Group[] = [];
  const duckBodyMat = new THREE.MeshStandardMaterial({ color: '#f8f5ec', roughness: 0.62 });
  const duckHeadMat = new THREE.MeshStandardMaterial({ color: '#276e49', roughness: 0.5 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f09f24', roughness: 0.45 });
  const wakeMat = new THREE.MeshBasicMaterial({
    color: '#e8f8ff',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Group();
    const wake = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 16), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.125, -0.2);
    wake.renderOrder = 3;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), duckBodyMat);
    body.scale.set(0.95, 0.68, 1.35);
    body.position.y = 0.26;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), i === 0 ? duckHeadMat : duckBodyMat);
    head.position.set(0, 0.54, 0.34);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.22), beakMat);
    beak.position.set(0, 0.5, 0.56);
    d.add(wake, body, head, beak);
    group.add(d);
    ducks.push(d);
  }

  return { group, ducks, uniforms };
}

export function createRoundaboutFountain(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  g.position.set(ROUNDABOUT_DEF.x, 0, ROUNDABOUT_DEF.z);

  const grassMat = new THREE.MeshStandardMaterial({ color: '#5b9444', roughness: 0.92 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, color: '#ccd3da', roughness: 0.78 });
  const waterMat = new THREE.MeshPhysicalMaterial({ color: '#39b2d9', roughness: 0.1, metalness: 0.15, clearcoat: 1.0 });

  const curb = new THREE.Mesh(new THREE.CylinderGeometry(ROUNDABOUT_DEF.innerR, ROUNDABOUT_DEF.innerR + 0.3, 0.45, 28), stoneMat);
  curb.position.y = 0.22;
  curb.receiveShadow = true;
  g.add(curb);

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(ROUNDABOUT_DEF.innerR - 0.5, ROUNDABOUT_DEF.innerR - 0.5, 0.5, 28), grassMat);
  lawn.position.y = 0.24;
  lawn.receiveShadow = true;
  g.add(lawn);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.75, 16), stoneMat);
  basin.position.y = 0.65;
  basin.castShadow = true;
  g.add(basin);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 0.12, 16), waterMat);
  water.position.y = 1.0;
  g.add(water);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 2.8, 10), stoneMat);
  spire.position.y = 2.05;
  spire.castShadow = true;
  g.add(spire);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.55, 0.5, 12), stoneMat);
  bowl.position.y = 2.5;
  g.add(bowl);

  const spray = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.45, 10),
    new THREE.MeshBasicMaterial({ color: '#c4f1ff', transparent: true, opacity: 0.75 })
  );
  spray.position.y = 3.55;
  g.add(spray);

  return g;
}

export function createBusStop(bs: BusStopDef): THREE.Group {
  const g = new THREE.Group();
  g.position.set(bs.x, 0, bs.z);
  g.rotation.y = bs.rotY;

  const metalMat = new THREE.MeshStandardMaterial({ color: '#2b3948', roughness: 0.45, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#a8d4f0', roughness: 0.12, transparent: true, opacity: 0.48 });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#9e6c3d', roughness: 0.82 });
  const signMat = new THREE.MeshStandardMaterial({ color: '#e05d28', roughness: 0.4 });

  for (const sx of [-1.7, 1.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), metalMat);
    post.position.set(sx, 1.3, -0.5);
    post.castShadow = true;
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 1.9), metalMat);
  roof.position.set(0, 2.64, 0.0);
  roof.castShadow = true;
  g.add(roof);

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.95, 0.08), glassMat);
  backGlass.position.set(0, 1.45, -0.5);
  g.add(backGlass);

  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.55), benchMat);
  bench.position.set(0, 0.56, -0.1);
  g.add(bench);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.0, 6), metalMat);
  pole.position.set(2.35, 1.5, 0.2);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.1), signMat);
  badge.position.set(2.35, 2.85, 0.2);
  g.add(pole, badge);

  return g;
}

export function createStreetLamp(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#333f4d', roughness: 0.5, metalness: 0.72 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff5d1', emissive: '#ffcf73', emissiveIntensity: 0.85, roughness: 0.2 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 6), poleMat);
  pole.position.y = 2.6;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), poleMat);
  arm.position.set(0.45, 5.15, 0);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.28), bulbMat);
  lamp.position.set(0.85, 5.08, 0);
  g.add(pole, arm, lamp);
  return g;
}

function ruffleCanopy(geo: THREE.BufferGeometry, amp: number, freq: number, seed: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + seed) *
      Math.cos(z * freq - seed * 0.6) *
      Math.sin(y * freq * 0.8 + seed * 1.3);
    const scale = 1 + n * amp;
    pos.setXYZ(i, x * scale, y * (1 + n * amp * 0.55), z * scale);
  }
  geo.computeVertexNormals();
}

export function createInstancedTrees(trees: TreeDef[], textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const oaks = trees.filter((t) => t.kind === 'oak');
  const pines = trees.filter((t) => t.kind === 'pine');

  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);

  // Shared textured bark & dappled foliage PBR materials
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    bumpMap: textures.barkBump,
    bumpScale: 0.16,
    color: '#c9b39c',
    roughness: 0.94,
    metalness: 0.0,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    map: textures.foliage,
    bumpMap: textures.foliageBump,
    bumpScale: 0.24,
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.0,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const shadowGeo = new THREE.PlaneGeometry(6.8, 6.8);
  shadowGeo.rotateX(-Math.PI / 2);
  shadowGeo.translate(0, 0.014, 0);

  // Broadleaf Oaks / Maples with flared bark trunk & 3 organic ruffled leafy clusters
  if (oaks.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.21, 0.48, 3.0, 9);
    trunkGeo.translate(0, 1.5, 0);

    const cMainGeo = new THREE.IcosahedronGeometry(2.05, 2);
    cMainGeo.scale(1.16, 0.78, 1.12);
    ruffleCanopy(cMainGeo, 0.16, 2.3, 1.2);
    cMainGeo.translate(0, 4.05, 0);

    const cSideGeo = new THREE.IcosahedronGeometry(1.42, 1);
    cSideGeo.scale(1.1, 0.78, 1.04);
    ruffleCanopy(cSideGeo, 0.15, 2.6, 3.7);
    cSideGeo.translate(-1.15, 3.85, 0.55);

    const cTopGeo = new THREE.IcosahedronGeometry(1.48, 2);
    cTopGeo.scale(1.04, 0.82, 1.04);
    ruffleCanopy(cTopGeo, 0.16, 2.4, 5.1);
    cTopGeo.translate(0.45, 5.25, -0.2);

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, oaks.length);
    const cMain = new THREE.InstancedMesh(cMainGeo, foliageMat, oaks.length);
    const cSide = new THREE.InstancedMesh(cSideGeo, foliageMat, oaks.length);
    const cTop = new THREE.InstancedMesh(cTopGeo, foliageMat, oaks.length);
    const shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, oaks.length);

    trunks.castShadow = true;
    cMain.castShadow = true;
    cMain.receiveShadow = true;
    cSide.castShadow = true;
    cTop.castShadow = true;

    oaks.forEach((t, i) => {
      pos.set(t.x, 0, t.z);
      quat.setFromAxisAngle(yAxis, t.rot);
      scl.set(t.scale, t.scale * (0.9 + t.tint * 0.22), t.scale);
      mat.compose(pos, quat, scl);
      trunks.setMatrixAt(i, mat);
      cMain.setMatrixAt(i, mat);
      cSide.setMatrixAt(i, mat);
      cTop.setMatrixAt(i, mat);
      shadows.setMatrixAt(i, mat);

      // Rich natural palette: lush emerald, sunlit olive, and hints of warm golden-green
      const hue = t.tint > 0.88 ? 0.14 + (t.tint - 0.88) * 0.45 : 0.25 + (t.tint - 0.45) * 0.11;
      const sat = 0.46 + (t.tint * 0.14);
      const lit = 0.34 + t.tint * 0.12;
      col.setHSL(hue, sat, lit);
      cMain.setColorAt(i, col);
      col.offsetHSL(0.01, -0.02, -0.04);
      cSide.setColorAt(i, col);
      col.offsetHSL(-0.015, 0.05, 0.09);
      cTop.setColorAt(i, col);
    });
    for (const m of [trunks, cMain, cSide, cTop, shadows]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    group.add(shadows, trunks, cMain, cSide, cTop);
  }

  // Tall Lush 4-Tier Fluted Alpine Pines / Spruces
  if (pines.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.38, 2.5, 8);
    trunkGeo.translate(0, 1.25, 0);

    const makePineTier = (r: number, h: number, y: number, seed: number) => {
      const geo = new THREE.ConeGeometry(r, h, 10, 2);
      const gp = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < gp.count; i++) {
        const vx = gp.getX(i);
        const vy = gp.getY(i);
        const vz = gp.getZ(i);
        if (vy < h * 0.42) {
          const ang = Math.atan2(vz, vx);
          const flute = 1 + Math.sin(ang * 5 + seed) * 0.12;
          gp.setXYZ(i, vx * flute, vy - Math.max(0, Math.sin(ang * 5 + seed)) * 0.16, vz * flute);
        }
      }
      geo.computeVertexNormals();
      geo.translate(0, y, 0);
      return geo;
    };

    const p1Geo = makePineTier(2.15, 2.7, 2.85, 0.4);
    const p2Geo = makePineTier(1.72, 2.5, 4.35, 1.9);
    const p3Geo = makePineTier(1.25, 2.25, 5.75, 3.3);
    const p4Geo = makePineTier(0.76, 1.85, 6.95, 4.8);

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, pines.length);
    const p1 = new THREE.InstancedMesh(p1Geo, foliageMat, pines.length);
    const p2 = new THREE.InstancedMesh(p2Geo, foliageMat, pines.length);
    const p3 = new THREE.InstancedMesh(p3Geo, foliageMat, pines.length);
    const p4 = new THREE.InstancedMesh(p4Geo, foliageMat, pines.length);
    const shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, pines.length);

    trunks.castShadow = true;
    p1.castShadow = true;
    p1.receiveShadow = true;
    p2.castShadow = true;
    p3.castShadow = true;
    p4.castShadow = true;

    pines.forEach((t, i) => {
      pos.set(t.x, 0, t.z);
      quat.setFromAxisAngle(yAxis, t.rot);
      scl.set(t.scale, t.scale * (0.92 + t.tint * 0.24), t.scale);
      mat.compose(pos, quat, scl);
      trunks.setMatrixAt(i, mat);
      p1.setMatrixAt(i, mat);
      p2.setMatrixAt(i, mat);
      p3.setMatrixAt(i, mat);
      p4.setMatrixAt(i, mat);
      shadows.setMatrixAt(i, mat);

      col.setHSL(0.37 + (t.tint - 0.5) * 0.05, 0.44, 0.22 + t.tint * 0.08);
      p1.setColorAt(i, col);
      col.offsetHSL(0, 0.02, 0.04);
      p2.setColorAt(i, col);
      col.offsetHSL(-0.01, 0.03, 0.045);
      p3.setColorAt(i, col);
      col.offsetHSL(-0.01, 0.03, 0.05);
      p4.setColorAt(i, col);
    });
    for (const m of [trunks, p1, p2, p3, p4, shadows]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
    group.add(shadows, trunks, p1, p2, p3, p4);
  }

  return group;
}

export function createMeadowGrassTufts(trees: TreeDef[]): THREE.InstancedMesh {
  // Scatter soft crossed grass-blade tufts organically near inner trees & meadows
  const inner = trees.filter((t) => Math.hypot(t.x, t.z) < 1180);
  const count = Math.min(950, inner.length);

  // 2 crossed upright curved grass blade planes merged into one compact BufferGeometry
  const positions = new Float32Array([
    // Plane 1 (X)
    -0.45, 0, 0,   0.45, 0, 0,   0.0, 0.72, 0.08,
    // Plane 2 (Z)
     0, 0, -0.45,  0, 0, 0.45,   0.08, 0.78, 0.0,
    // Plane 3 (diagonal)
    -0.34, 0, -0.34, 0.34, 0, 0.34, -0.06, 0.62, 0.06,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.receiveShadow = true;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < count; i++) {
    const t = inner[i];
    const ang = t.rot * 2.7 + i * 0.9;
    const dist = 2.4 + (i % 5) * 0.8;
    pos.set(t.x + Math.cos(ang) * dist, 0, t.z + Math.sin(ang) * dist);
    q.setFromAxisAngle(yAxis, ang);
    const sc = 0.85 + (i % 4) * 0.32;
    s.set(sc, sc * (0.85 + (i % 3) * 0.2), sc);
    m4.compose(pos, q, s);
    mesh.setMatrixAt(i, m4);

    if (i % 11 === 0) {
      col.set('#e5d26a'); // occasional warm dry-gold meadow tuft
    } else {
      col.setHSL(0.26 + ((i % 7) - 3) * 0.015, 0.48, 0.34 + (i % 4) * 0.045);
    }
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createInstancedRocks(rocks: RockDef[]): THREE.InstancedMesh {
  const geo = new THREE.DodecahedronGeometry(0.95, 0);
  geo.translate(0, 0.42, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#8a9198', roughness: 0.9, metalness: 0.04 });
  const mesh = new THREE.InstancedMesh(geo, mat, rocks.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  rocks.forEach((r, i) => {
    pos.set(r.x, -0.05, r.z);
    q.setFromAxisAngle(yAxis, r.rot);
    s.set(r.scaleX, r.scaleY, r.scaleZ);
    m4.compose(pos, q, s);
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createHorizonHills(): THREE.Group {
  const g = new THREE.Group();
  const hillMat = new THREE.MeshStandardMaterial({ color: '#568549', roughness: 0.94, flatShading: true });
  const mtnMat = new THREE.MeshStandardMaterial({ color: '#7893a8', roughness: 0.92, flatShading: true });

  for (let i = 0; i < 30; i++) {
    const ang = (i / 30) * Math.PI * 2 + (i % 2) * 0.06;
    const dist = 1750 + (i % 3) * 240;
    const h = 150 + (i % 4) * 65;
    const r = 380 + (i % 3) * 110;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), hillMat);
    hill.position.set(Math.cos(ang) * dist, h * 0.36, Math.sin(ang) * dist);
    hill.rotation.y = i * 0.7;
    g.add(hill);

    if (i % 2 === 0) {
      const mDist = 2200 + (i % 3) * 260;
      const mH = 340 + ((i * 41) % 160);
      const mR = 460 + ((i * 33) % 130);
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(mR, mH, 6), mtnMat);
      mtn.position.set(Math.cos(ang + 0.08) * mDist, mH * 0.42, Math.sin(ang + 0.08) * mDist);
      mtn.rotation.y = i * 1.1;
      g.add(mtn);
    }
  }
  return g;
}

export function createSkyClouds(): THREE.Group[] {
  const clouds: THREE.Group[] = [];
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.98, metalness: 0.0 });
  const puffs = [
    [0, 0, 0, 32],
    [28, -4.5, 6, 23],
    [-28, -3.5, -5, 25],
    [11, 10, -4.5, 20],
  ];
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    for (const [x, y, z, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), mat);
      m.scale.set(1.25, 0.5, 1.0);
      m.position.set(x, y, z);
      cg.add(m);
    }
    const ang = (i / 24) * Math.PI * 2;
    const dist = 300 + (i % 4) * 320;
    cg.position.set(Math.cos(ang) * dist, 155 + (i % 4) * 28, Math.sin(ang) * dist);
    clouds.push(cg);
  }
  return clouds;
}

export interface StopBeaconRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  pillarMat: THREE.MeshBasicMaterial;
  peopleGroup: THREE.Group;
}

export function createStopBeacon(): StopBeaconRig {
  const group = new THREE.Group();
  group.visible = false;

  // Bright glowing ground halo ring visible from a distance
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#22c55e',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.2, 10.6, 36), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  group.add(ring);

  // Tall translucent sky beacon beam so stops stand out across the giant 2.5km valley!
  const pillarMat = new THREE.MeshBasicMaterial({
    color: '#22c55e',
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 5.2, 65, 16, 1, true), pillarMat);
  pillar.position.y = 32.5;
  group.add(pillar);

  // Cute group of 4 waiting passengers standing near the pickup marker
  const peopleGroup = new THREE.Group();
  const shirtColors = ['#e35d28', '#3b82f6', '#f59e0b', '#a855f7'];
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c29b', roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });

  for (let i = 0; i < 4; i++) {
    const p = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.82, 0.3), pantsMat);
    leg.position.y = 0.41;
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.72, 0.36),
      new THREE.MeshStandardMaterial({ color: shirtColors[i % shirtColors.length], roughness: 0.65 })
    );
    torso.position.y = 1.18;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skinMat);
    head.position.y = 1.76;
    p.add(leg, torso, head);
    p.position.set((i - 1.5) * 1.15, 0, (i % 2) * 0.5);
    peopleGroup.add(p);
  }
  group.add(peopleGroup);

  return { group, ring, ringMat, pillarMat, peopleGroup };
}
