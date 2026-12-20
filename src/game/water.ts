import * as THREE from 'three';
import type { SkyPreset } from './types';

export interface WaterShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uShallowColor: THREE.IUniform<THREE.Color>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uSkyHorizon: THREE.IUniform<THREE.Color>;
  uSkyZenith: THREE.IUniform<THREE.Color>;
  uFoamColor: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogNear: THREE.IUniform<number>;
  uFogFar: THREE.IUniform<number>;
  uFlowSpeed: THREE.IUniform<number>;
  uWaveScale: THREE.IUniform<number>;
  uWaveHeight: THREE.IUniform<number>;
  uMode: THREE.IUniform<number>; // 0 = river strip (uv.x = bank->bank), 1 = radial pond/fountain (uv centered)
}

const WATER_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uWaveScale;
  uniform float uWaveHeight;
  uniform float uMode;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vFogDepth;
  varying float vWaveCrest;

  void main() {
    vUv = uv;
    vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
    vec3 wp = worldPos4.xyz;

    float flow = uTime * uFlowSpeed;
    float edgeMask = 1.0;
    if (uMode < 0.5) {
      // River: calm right at sandy banks, rolling gently in center
      edgeMask = smoothstep(0.0, 0.22, uv.x) * smoothstep(1.0, 0.78, uv.x);
    } else {
      // Pond: distance from center (0..0.5)
      float r = length(uv - vec2(0.5)) * 2.0;
      edgeMask = smoothstep(1.0, 0.72, r);
    }

    float w1 = sin(wp.x * 0.19 * uWaveScale + wp.z * 0.11 * uWaveScale + flow * 2.1);
    float w2 = cos(wp.z * 0.27 * uWaveScale - wp.x * 0.08 * uWaveScale + flow * 1.65);
    float wave = (w1 * 0.6 + w2 * 0.4) * uWaveHeight * edgeMask;

    wp.y += wave;
    vWorldPos = wp;
    vWaveCrest = (w1 * 0.5 + 0.5) * edgeMask;

    vec4 mvPos = viewMatrix * vec4(wp, 1.0);
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform vec3 uFoamColor;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uFlowSpeed;
  uniform float uWaveScale;
  uniform float uMode;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vFogDepth;
  varying float vWaveCrest;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float waveHeight(vec2 p, float t) {
    // Dual counter-drifting layers create crisp organic ripples with zero tiling repeat
    vec2 flowA = vec2(t * 0.55, -t * 1.45);
    vec2 flowB = vec2(-t * 0.42, -t * 0.92);
    float n1 = vnoise(p * 0.14 * uWaveScale + flowA);
    float n2 = vnoise(p * 0.29 * uWaveScale + flowB + vec2(17.3, 9.2));
    float n3 = vnoise(p * 0.62 * uWaveScale + vec2(t * 0.9, -t * 2.15) + vec2(4.7, 31.1));
    return n1 * 0.52 + n2 * 0.31 + n3 * 0.17;
  }

  void main() {
    vec2 xz = vWorldPos.xz;
    float t = uTime * uFlowSpeed;

    // Distance factor from shore (0.0 at shore -> 1.0 in deep center)
    float shoreFactor = 1.0;
    if (uMode < 0.5) {
      float edgeDist = min(vUv.x, 1.0 - vUv.x) * 2.0; // 0 at banks, 1 in center
      shoreFactor = edgeDist;
    } else {
      float r = length(vUv - vec2(0.5)) * 2.0; // 0 center, 1 shore
      shoreFactor = clamp(1.0 - r, 0.0, 1.0);
    }

    // Finite-difference ripple normal for sparkling dynamic water surface
    float eps = 0.55;
    float hC = waveHeight(xz, t);
    float hX = waveHeight(xz + vec2(eps, 0.0), t);
    float hZ = waveHeight(xz + vec2(0.0, eps), t);
    float bumpStr = 1.65;
    vec3 N = normalize(vec3((hC - hX) * bumpStr, 1.0, (hC - hZ) * bumpStr));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Schlick Fresnel reflection
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.06 + 0.94 * pow(1.0 - NdotV, 3.6);

    // Sky reflection gradient along reflected ray direction
    vec3 R = reflect(-V, N);
    float skyGrad = clamp(R.y * 1.45, 0.0, 1.0);
    vec3 envColor = mix(uSkyHorizon, uSkyZenith, skyGrad);

    // Subtle sunlit underwater caustics near shallow banks & center current
    float c1 = vnoise(xz * 0.24 + vec2(t * 0.8, -t * 1.1));
    float c2 = vnoise(xz * 0.31 - vec2(t * 0.6, t * 0.9) + 12.4);
    float caustics = pow(clamp(1.0 - abs(c1 - c2) * 3.1, 0.0, 1.0), 2.5);

    // Depth-based shallow turquoise -> deep sapphire tint
    float depthT = smoothstep(0.04, 0.62, shoreFactor);
    vec3 baseWater = mix(uShallowColor, uDeepColor, depthT);
    baseWater += uShallowColor * caustics * mix(0.42, 0.14, depthT);

    // Combine water refraction/tint with Fresnel sky reflection
    vec3 color = mix(baseWater, envColor, clamp(fresnel * 0.86, 0.1, 0.82));

    // Crisp sun specular highlight + sparkling micro-glints on wave crests
    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0);
    float specBroad = pow(NdotH, 48.0) * 0.52;
    float specSharp = pow(NdotH, 240.0) * 1.45;
    float sparkle = pow(vnoise(xz * 0.95 + vec2(t * 1.2, -t * 2.4)), 7.0) * pow(NdotH, 16.0) * 1.65;
    color += uSunColor * (specBroad + specSharp + sparkle);

    // Animated shoreline lapping foam + subtle mid-river current streaks
    float foamNoise = vnoise(xz * 0.42 + vec2(t * 0.35, -t * 1.2));
    float shoreWave = sin((shoreFactor * 28.0) - t * 2.6 + foamNoise * 4.5) * 0.5 + 0.5;
    float shoreFoam = (1.0 - smoothstep(0.0, 0.19, shoreFactor)) * smoothstep(0.42, 0.82, shoreWave * 0.65 + foamNoise * 0.58);
    float riverEdge = (1.0 - smoothstep(0.0, 0.055, shoreFactor)) * 0.85;

    // Subtle flowing white current ribbons down the middle of the river
    float streakMask = 0.0;
    if (uMode < 0.5) {
      float sNoise = vnoise(vec2(vUv.x * 7.5 + sin(vWorldPos.z * 0.03) * 0.8, vWorldPos.z * 0.055 - t * 1.35));
      streakMask = smoothstep(0.76, 0.92, sNoise) * smoothstep(0.12, 0.45, shoreFactor) * 0.28;
    }

    float crestFoam = smoothstep(0.74, 0.96, hC + vWaveCrest * 0.12) * 0.14 * depthT;
    float totalFoam = clamp(max(max(shoreFoam, riverEdge), streakMask + crestFoam), 0.0, 1.0);
    color = mix(color, uFoamColor, totalFoam * 0.82);

    // Soft shoreline alpha feathering so water melts seamlessly over pebble/sand banks
    float alpha = mix(0.62, 0.96, smoothstep(0.0, 0.16, shoreFactor));
    alpha = max(alpha, totalFoam * 0.88);

    // Match scene distance fog identically so distant river blends into horizon haze
    float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
    color = mix(color, uFogColor, fogFactor);

    gl_FragColor = vec4(color, alpha);
  }
`;

export function createWaterShaderMaterial(options: {
  mode: 'river' | 'pond';
  waveScale?: number;
  waveHeight?: number;
  flowSpeed?: number;
}): { material: THREE.ShaderMaterial; uniforms: WaterShaderUniforms } {
  const uniforms: WaterShaderUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    uSunColor: { value: new THREE.Color('#fff5dc') },
    uShallowColor: { value: new THREE.Color('#2fb5b8') },
    uDeepColor: { value: new THREE.Color('#0c547d') },
    uSkyHorizon: { value: new THREE.Color('#cbe4f8') },
    uSkyZenith: { value: new THREE.Color('#3c85d6') },
    uFoamColor: { value: new THREE.Color('#eef9ff') },
    uFogColor: { value: new THREE.Color('#cbe4f8') },
    uFogNear: { value: 580 },
    uFogFar: { value: 2350 },
    uFlowSpeed: { value: options.flowSpeed ?? (options.mode === 'river' ? 1.15 : 0.48) },
    uWaveScale: { value: options.waveScale ?? (options.mode === 'river' ? 1.0 : 0.85) },
    uWaveHeight: { value: options.waveHeight ?? (options.mode === 'river' ? 0.16 : 0.08) },
    uMode: { value: options.mode === 'river' ? 0.0 : 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });

  return { material, uniforms };
}

export function applySkyToWaterUniforms(
  uniforms: WaterShaderUniforms,
  preset: SkyPreset,
  fogNear: number,
  fogFar: number
): void {
  uniforms.uFogNear.value = fogNear;
  uniforms.uFogFar.value = fogFar;

  if (preset === 'morning') {
    uniforms.uSunDir.value.set(0.56, 0.74, 0.38).normalize();
    uniforms.uSunColor.value.set('#fff6de');
    uniforms.uShallowColor.value.set('#31b8b8');
    uniforms.uDeepColor.value.set('#0b557f');
    uniforms.uSkyHorizon.value.set('#cde6fa');
    uniforms.uSkyZenith.value.set('#347dd1');
    uniforms.uFoamColor.value.set('#f0fbff');
    uniforms.uFogColor.value.set('#cbe4f8');
  } else if (preset === 'golden') {
    uniforms.uSunDir.value.set(0.76, 0.28, 0.58).normalize();
    uniforms.uSunColor.value.set('#ffc57a');
    uniforms.uShallowColor.value.set('#2c9494');
    uniforms.uDeepColor.value.set('#143c5c');
    uniforms.uSkyHorizon.value.set('#f2b687');
    uniforms.uSkyZenith.value.set('#4c5f94');
    uniforms.uFoamColor.value.set('#ffeede');
    uniforms.uFogColor.value.set('#e6a982');
  } else {
    uniforms.uSunDir.value.set(0.32, 0.36, -0.87).normalize();
    uniforms.uSunColor.value.set('#b7cff7');
    uniforms.uShallowColor.value.set('#1b5b70');
    uniforms.uDeepColor.value.set('#081e36');
    uniforms.uSkyHorizon.value.set('#58769e');
    uniforms.uSkyZenith.value.set('#13223d');
    uniforms.uFoamColor.value.set('#a8c4e0');
    uniforms.uFogColor.value.set('#496488');
  }
}

export function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: THREE.IUniform<THREE.Color>;
    uMidColor: THREE.IUniform<THREE.Color>;
    uHorizonColor: THREE.IUniform<THREE.Color>;
    uSunDir: THREE.IUniform<THREE.Vector3>;
    uSunColor: THREE.IUniform<THREE.Color>;
  };
  applyPreset: (preset: SkyPreset) => void;
} {
  const uniforms = {
    uTopColor: { value: new THREE.Color('#276ec4') },
    uMidColor: { value: new THREE.Color('#70b4ee') },
    uHorizonColor: { value: new THREE.Color('#d8ecfa') },
    uSunDir: { value: new THREE.Vector3(0.56, 0.74, 0.38).normalize() },
    uSunColor: { value: new THREE.Color('#fff4d2') },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uTopColor, smoothstep(0.24, 0.92, h));

        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunAmt, 14.0) * 0.38;
        float glow = pow(sunAmt, 96.0) * 0.55;
        float disk = smoothstep(0.9965, 0.9992, sunAmt) * 1.45;
        sky += uSunColor * (halo + glow + disk);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3300, 32, 20), mat);
  mesh.frustumCulled = false;

  const applyPreset = (preset: SkyPreset) => {
    if (preset === 'morning') {
      uniforms.uTopColor.value.set('#276ec4');
      uniforms.uMidColor.value.set('#73b5ed');
      uniforms.uHorizonColor.value.set('#d2e8fa');
      uniforms.uSunDir.value.set(0.56, 0.74, 0.38).normalize();
      uniforms.uSunColor.value.set('#fff6dc');
    } else if (preset === 'golden') {
      uniforms.uTopColor.value.set('#37497e');
      uniforms.uMidColor.value.set('#b47d96');
      uniforms.uHorizonColor.value.set('#f6bf86');
      uniforms.uSunDir.value.set(0.76, 0.28, 0.58).normalize();
      uniforms.uSunColor.value.set('#ffd08a');
    } else {
      uniforms.uTopColor.value.set('#0c1930');
      uniforms.uMidColor.value.set('#26436b');
      uniforms.uHorizonColor.value.set('#5a789e');
      uniforms.uSunDir.value.set(0.32, 0.36, -0.87).normalize();
      uniforms.uSunColor.value.set('#d2e3ff');
    }
  };

  return { mesh, uniforms, applyPreset };
}
