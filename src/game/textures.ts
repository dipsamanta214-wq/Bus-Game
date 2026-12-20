import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function configureTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sandBank: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  foliageBump: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  towerFacade: THREE.CanvasTexture;
  towerEmissive: THREE.CanvasTexture;
  houseWindow: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  woodDeck: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skyDay: THREE.CanvasTexture;
  skySunset: THREE.CanvasTexture;
  skyEvening: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextures {
  // 1. Lush sunlit meadow grass with layered tone patches, blade strokes & wildflowers
  const [grC, grCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#538a3e';
  grCtx.fillRect(0, 0, 512, 512);

  // Soft large-scale sunlit/shaded clover patches
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 24 + Math.random() * 54;
    const g = grCtx.createRadialGradient(x, y, 2, x, y, r);
    if (Math.random() > 0.45) {
      g.addColorStop(0, 'rgba(118, 168, 72, 0.22)');
      g.addColorStop(1, 'rgba(118, 168, 72, 0)');
    } else {
      g.addColorStop(0, 'rgba(54, 98, 42, 0.24)');
      g.addColorStop(1, 'rgba(54, 98, 42, 0)');
    }
    grCtx.fillStyle = g;
    grCtx.beginPath();
    grCtx.arc(x, y, r, 0, Math.PI * 2);
    grCtx.fill();
  }

  // Fine organic grass blade strokes & tufts (much crisper than flat dots!)
  const [gbC, gbCtx] = makeCanvas(512, 512);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 3.5 + Math.random() * 6.5;
    const lean = (Math.random() - 0.5) * 3.0;
    const pick = Math.random();
    grCtx.strokeStyle =
      pick > 0.68
        ? 'rgba(130, 182, 80, 0.36)'
        : pick > 0.34
          ? 'rgba(56, 108, 40, 0.34)'
          : 'rgba(164, 202, 98, 0.28)';
    grCtx.lineWidth = 1.0 + Math.random() * 0.9;
    grCtx.beginPath();
    grCtx.moveTo(x, y);
    grCtx.lineTo(x + lean, y - len);
    grCtx.stroke();

    const bv = Math.floor(82 + Math.random() * 124);
    gbCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    gbCtx.lineWidth = 1.3;
    gbCtx.beginPath();
    gbCtx.moveTo(x, y);
    gbCtx.lineTo(x + lean, y - len);
    gbCtx.stroke();
  }
  // Delicate tiny daisy / buttercup meadow specks
  for (let i = 0; i < 220; i++) {
    grCtx.fillStyle = Math.random() > 0.45 ? 'rgba(255,244,185,0.58)' : 'rgba(255,255,255,0.54)';
    grCtx.fillRect(Math.random() * 512, Math.random() * 512, 2.2, 2.2);
  }
  const grass = configureTex(grC, maxAniso, 260, 260);
  const grassBump = configureTex(gbC, maxAniso, 260, 260, false);

  // 2. Micro-grain asphalt bump map for realistic highway surface sheen
  const [abC, abCtx] = makeCanvas(256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) {
    const v = 90 + Math.floor(Math.random() * 88);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  const asphaltBump = configureTex(abC, maxAniso, 160, 160, false);

  // 3. Textured river pebble & wet-shore sandbank (u=0..1 across river/bank)
  const [sbC, sbCtx] = makeCanvas(256, 256);
  const sbGrad = sbCtx.createLinearGradient(0, 0, 256, 0);
  sbGrad.addColorStop(0.0, '#c6b084');
  sbGrad.addColorStop(0.14, '#a68f67');
  sbGrad.addColorStop(0.32, '#69725f');
  sbGrad.addColorStop(0.5, '#3b5759');
  sbGrad.addColorStop(0.68, '#69725f');
  sbGrad.addColorStop(0.86, '#a68f67');
  sbGrad.addColorStop(1.0, '#c6b084');
  sbCtx.fillStyle = sbGrad;
  sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 0.8 + Math.random() * 2.8;
    sbCtx.fillStyle =
      Math.random() > 0.48
        ? 'rgba(224, 210, 178, 0.28)'
        : 'rgba(54, 48, 36, 0.26)';
    sbCtx.beginPath();
    sbCtx.arc(x, y, r, 0, Math.PI * 2);
    sbCtx.fill();
  }
  const sandBank = configureTex(sbC, maxAniso, 1, 70);

  // 3b. Furrowed organic tree bark color & bump relief
  const [bkC, bkCtx] = makeCanvas(256, 256);
  const [bbC, bbCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#5e432c';
  bkCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 1.5 + Math.random() * 5.0;
    const h = 24 + Math.random() * 72;
    const dark = Math.random() > 0.45;
    bkCtx.fillStyle = dark ? 'rgba(42, 26, 14, 0.55)' : 'rgba(128, 96, 68, 0.36)';
    bkCtx.fillRect(x, y, w, h);
    bbCtx.fillStyle = dark ? 'rgba(30, 30, 30, 0.6)' : 'rgba(220, 220, 220, 0.48)';
    bbCtx.fillRect(x, y, w, h);
  }
  const bark = configureTex(bkC, maxAniso, 2, 2);
  const barkBump = configureTex(bbC, maxAniso, 2, 2, false);

  // 3c. Dappled leafy tree canopy texture + bump map (tints cleanly with instanceColor!)
  const [flC, flCtx] = makeCanvas(256, 256);
  const [fbC, fbCtx] = makeCanvas(256, 256);
  flCtx.fillStyle = '#c8cec4';
  flCtx.fillRect(0, 0, 256, 256);
  fbCtx.fillStyle = '#7c7c7c';
  fbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const rx = 3 + Math.random() * 6.5;
    const ry = 2 + Math.random() * 4.5;
    const ang = Math.random() * Math.PI;
    const shade = Math.random();
    const gVal = shade > 0.65 ? 242 : shade > 0.32 ? 196 : 134;
    flCtx.fillStyle = `rgba(${gVal - 10}, ${gVal}, ${gVal - 18}, 0.72)`;
    flCtx.beginPath();
    flCtx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    flCtx.fill();

    const bv = shade > 0.65 ? 235 : shade > 0.32 ? 148 : 48;
    fbCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.7)`;
    fbCtx.beginPath();
    fbCtx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    fbCtx.fill();
  }
  const foliage = configureTex(flC, maxAniso, 2, 2);
  const foliageBump = configureTex(fbC, maxAniso, 2, 2, false);

  // 4. Shimmering river/pond fallback texture (kept for compatibility)
  const [wtC, wtCtx] = makeCanvas(256, 256);
  wtCtx.fillStyle = '#2486ab';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 16 + Math.random() * 34;
    const h = 3 + Math.random() * 5;
    wtCtx.fillStyle = Math.random() > 0.4 ? 'rgba(130, 215, 240, 0.25)' : 'rgba(22, 102, 138, 0.25)';
    wtCtx.beginPath();
    wtCtx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    wtCtx.fill();
  }
  const waterRipple = configureTex(wtC, maxAniso, 1, 1);

  // 5. Crisp modern glass-and-concrete city tower facade + evening emissive window glow
  const [twC, twCtx] = makeCanvas(256, 512);
  const [teC, teCtx] = makeCanvas(256, 512);
  twCtx.fillStyle = '#dfe6ed';
  twCtx.fillRect(0, 0, 256, 512);
  teCtx.fillStyle = '#000000';
  teCtx.fillRect(0, 0, 256, 512);
  const cols = 4;
  const rows = 8;
  const padX = 11;
  const padY = 13;
  const cellW = 256 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    // Subtle concrete spandrel band
    twCtx.fillStyle = 'rgba(110, 126, 142, 0.28)';
    twCtx.fillRect(0, r * cellH, 256, 5);
    for (let c = 0; c < cols; c++) {
      const gx = c * cellW + padX;
      const gy = r * cellH + padY;
      const gw = cellW - padX * 2;
      const gh = cellH - padY * 2;
      const g = twCtx.createLinearGradient(gx, gy, gx + gw, gy + gh);
      const bright = (r + c) % 3 === 0;
      g.addColorStop(0, bright ? '#82b6de' : '#4f82a8');
      g.addColorStop(0.5, bright ? '#4e83ab' : '#355c7d');
      g.addColorStop(1, '#26445f');
      twCtx.fillStyle = g;
      twCtx.fillRect(gx, gy, gw, gh);

      // Subtle diagonal sky sheen
      twCtx.fillStyle = 'rgba(255,255,255,0.22)';
      twCtx.fillRect(gx + 3, gy + 3, gw * 0.28, gh - 6);
      twCtx.strokeStyle = 'rgba(28,42,56,0.5)';
      twCtx.lineWidth = 2;
      twCtx.strokeRect(gx, gy, gw, gh);

      // Select windows glow warmly during sunset/evening
      if ((r * 7 + c * 13) % 5 === 0 || (r * 3 + c * 5) % 4 === 0) {
        teCtx.fillStyle = (r + c) % 2 === 0 ? '#ffd78c' : '#ffe9b8';
        teCtx.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);
      }
    }
  }
  const towerFacade = configureTex(twC, maxAniso, 1, 1);
  const towerEmissive = configureTex(teC, maxAniso, 1, 1);

  // 6. Cozy residential house window with curtains & sky reflection
  const [hwC, hwCtx] = makeCanvas(128, 128);
  const hGrad = hwCtx.createLinearGradient(0, 0, 0, 128);
  hGrad.addColorStop(0, '#9bd0f2');
  hGrad.addColorStop(0.55, '#4b86b4');
  hGrad.addColorStop(1, '#2d4f6e');
  hwCtx.fillStyle = hGrad;
  hwCtx.fillRect(0, 0, 128, 128);
  hwCtx.fillStyle = 'rgba(255,244,204,0.34)';
  hwCtx.fillRect(10, 10, 28, 108);
  hwCtx.strokeStyle = '#f7f3ec';
  hwCtx.lineWidth = 10;
  hwCtx.strokeRect(5, 5, 118, 118);
  hwCtx.lineWidth = 7;
  hwCtx.beginPath();
  hwCtx.moveTo(64, 0);
  hwCtx.lineTo(64, 128);
  hwCtx.moveTo(0, 64);
  hwCtx.lineTo(128, 64);
  hwCtx.stroke();
  const houseWindow = new THREE.CanvasTexture(hwC);
  houseWindow.colorSpace = THREE.SRGBColorSpace;
  houseWindow.anisotropy = Math.min(16, maxAniso);

  // 7. Terracotta / slate roof tile texture
  const [rtC, rtCtx] = makeCanvas(256, 256);
  rtCtx.fillStyle = '#cfcfcf';
  rtCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const y = row * 22;
    const off = row % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 272; x += 32) {
      rtCtx.fillStyle = (row + x) % 3 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.14)';
      rtCtx.fillRect(x + off + 1, y + 1, 30, 19);
      rtCtx.strokeStyle = 'rgba(0,0,0,0.28)';
      rtCtx.lineWidth = 2;
      rtCtx.strokeRect(x + off, y, 32, 22);
    }
  }
  const roofTile = configureTex(rtC, maxAniso, 2, 2);

  // 8. Wooden pier deck planks with wood grain lines
  const [wdC, wdCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#a87c51';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 28) {
    wdCtx.fillStyle = y % 56 === 0 ? 'rgba(70,42,20,0.18)' : 'rgba(255,232,200,0.12)';
    wdCtx.fillRect(0, y, 256, 25);
    for (let g = 0; g < 4; g++) {
      wdCtx.fillStyle = 'rgba(65,38,16,0.12)';
      wdCtx.fillRect(0, y + 4 + g * 5, 256, 1.2);
    }
    wdCtx.fillStyle = 'rgba(54,32,14,0.5)';
    wdCtx.fillRect(0, y + 25, 256, 3);
  }
  const woodDeck = configureTex(wdC, maxAniso, 1, 2);

  // 9. Bridge / foundation stone concrete
  const [stC, stCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#b4bcc4';
  stCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    stCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(64,72,82,0.18)';
    stCtx.fillRect(Math.random() * 256, Math.random() * 256, 2.5, 2.5);
  }
  const stoneWall = configureTex(stC, maxAniso, 2, 1);

  // 10. Soft contact shadow decal
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(10, 20, 30, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(10, 20, 30, 0.24)');
  shGrad.addColorStop(1, 'rgba(10, 20, 30, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const makeSky = (stops: [number, string][]): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(32, 256);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([pos, col]) => g.addColorStop(pos, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const skyDay = makeSky([
    [0, '#276ec4'],
    [0.42, '#73b5ed'],
    [0.78, '#cbe4f8'],
    [1, '#e8f2fa'],
  ]);

  const skySunset = makeSky([
    [0, '#37497e'],
    [0.38, '#b47d96'],
    [0.72, '#e89970'],
    [1, '#f8cc8e'],
  ]);

  const skyEvening = makeSky([
    [0, '#0c1930'],
    [0.42, '#26436b'],
    [0.78, '#5a789e'],
    [1, '#9ab2cf'],
  ]);

  const all = [
    grass,
    grassBump,
    asphaltBump,
    sandBank,
    bark,
    barkBump,
    foliage,
    foliageBump,
    waterRipple,
    towerFacade,
    towerEmissive,
    houseWindow,
    roofTile,
    woodDeck,
    stoneWall,
    contactShadow,
    skyDay,
    skySunset,
    skyEvening,
  ];

  return {
    grass,
    grassBump,
    asphaltBump,
    sandBank,
    bark,
    barkBump,
    foliage,
    foliageBump,
    waterRipple,
    towerFacade,
    towerEmissive,
    houseWindow,
    roofTile,
    woodDeck,
    stoneWall,
    contactShadow,
    skyDay,
    skySunset,
    skyEvening,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
