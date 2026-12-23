import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface Hand3DFrameInput {
  width: number;
  height: number;
  dpr: number;
  dt: number;
  elapsed: number;
  pointerX: number;
  pointerY: number;
  vx: number;
  vy: number;
  hoverTarget: "none" | "point" | "danger";
  isLeftDown: boolean;
  isLeftDraggingGlass: boolean;
  leftImpactCount: number;
  isRightDown: boolean;
  isRightActive: boolean;
  rightImpactCount: number;
  inkMode: boolean;
}

const BONE_CHAINS: string[][] = [
  [
    "wrist",
    "thumb-metacarpal",
    "thumb-phalanx-proximal",
    "thumb-phalanx-distal",
    "thumb-tip",
  ],
  [
    "wrist",
    "index-finger-metacarpal",
    "index-finger-phalanx-proximal",
    "index-finger-phalanx-intermediate",
    "index-finger-phalanx-distal",
    "index-finger-tip",
  ],
  [
    "wrist",
    "middle-finger-metacarpal",
    "middle-finger-phalanx-proximal",
    "middle-finger-phalanx-intermediate",
    "middle-finger-phalanx-distal",
    "middle-finger-tip",
  ],
  [
    "wrist",
    "ring-finger-metacarpal",
    "ring-finger-phalanx-proximal",
    "ring-finger-phalanx-intermediate",
    "ring-finger-phalanx-distal",
    "ring-finger-tip",
  ],
  [
    "wrist",
    "pinky-finger-metacarpal",
    "pinky-finger-phalanx-proximal",
    "pinky-finger-phalanx-intermediate",
    "pinky-finger-phalanx-distal",
    "pinky-finger-tip",
  ],
];

type FingerId = "thumb" | "index" | "middle" | "ring" | "pinky";

interface FingerDynamicConfig {
  id: FingerId;
  prefix: string;
  restAdduct: number;
  splayAbduct: number;
  clawAbduct: number;
  stiffness: number;
  damping: number;
  impactKick: number;
  shudderFreq: number;
  shudderAmp: number;
  phase: number;
}

const FINGER_CONFIGS: FingerDynamicConfig[] = [
  {
    id: "thumb",
    prefix: "thumb",
    restAdduct: -0.015,
    splayAbduct: -0.34,
    clawAbduct: -0.15,
    stiffness: 185,
    damping: 16.2,
    impactKick: 16.4,
    shudderFreq: 38.0,
    shudderAmp: 0.085,
    phase: 0.4,
  },
  {
    id: "index",
    prefix: "index-finger",
    restAdduct: -0.022,
    splayAbduct: -0.225,
    clawAbduct: -0.16,
    stiffness: 165,
    damping: 14.0,
    impactKick: 17.2,
    shudderFreq: 46.0,
    shudderAmp: 0.135,
    phase: 1.9,
  },
  {
    id: "middle",
    prefix: "middle-finger",
    restAdduct: -0.004,
    splayAbduct: -0.088,
    clawAbduct: -0.02,
    stiffness: 156,
    damping: 13.8,
    impactKick: 16.2,
    shudderFreq: 43.0,
    shudderAmp: 0.115,
    phase: 3.5,
  },
  {
    id: "ring",
    prefix: "ring-finger",
    restAdduct: 0.02,
    splayAbduct: 0.165,
    clawAbduct: 0.14,
    stiffness: 160,
    damping: 13.9,
    impactKick: 16.8,
    shudderFreq: 47.0,
    shudderAmp: 0.13,
    phase: 5.1,
  },
  {
    id: "pinky",
    prefix: "pinky-finger",
    restAdduct: 0.044,
    splayAbduct: 0.265,
    clawAbduct: 0.27,
    stiffness: 168,
    damping: 14.3,
    impactKick: 17.6,
    shudderFreq: 50.0,
    shudderAmp: 0.145,
    phase: 2.7,
  },
];

// Pass 1 (Native 2x Retina + 4x MSAA): Hardware-skinned 3D hand + receding 3D forearm + 3D skin coordinates
const HAND_DEPTH_VERTEX = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>

  uniform vec2 uArmTrajectory;

  attribute float aWristFade;
  attribute float aArmBlurBoost;
  attribute float aArmProgress;
  attribute vec2 aBindSkin;

  varying float vWristFade;
  varying float vArmBlurBoost;
  varying vec2 vBindSkin;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vWristFade = aWristFade;
    vArmBlurBoost = aArmBlurBoost;
    vBindSkin = aBindSkin;

    vec3 objectNormal = vec3(normal);

    #include <skinbase_vertex>
    #include <skinnormal_vertex>

    vec3 transformed = vec3(position);
    #include <skinning_vertex>

    vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);

    // Dynamic 3D anatomical elbow/shoulder pivot behind the frosted glass pane
    if (aArmProgress > 0.0001) {
      worldPosition.x += uArmTrajectory.x * pow(aArmProgress, 1.12);
      worldPosition.z -= uArmTrajectory.y * pow(aArmProgress, 1.05);
    }

    // Physical frosted glass pane sits at Z = 0: front contact pads flatten onto glass while preserving 3D normals
    if (worldPosition.z > 0.0) {
      worldPosition.z *= 0.02;
    }

    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

// Pass 1 Fragment: True 3D Z-depth + 3D cylindrical muscle/finger shading + 3D bump-mapped tactile human skin
// micro-texture (epidermal pores & dermal friction ridges locked to 3D skin coordinates on hold-left!)
const HAND_DEPTH_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uMaxGlassDepth;
  uniform float uPressContrast;
  uniform vec2 uLightShift;

  varying float vWristFade;
  varying float vArmBlurBoost;
  varying vec2 vBindSkin;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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

  float fineSkinHeight(float ym, float zm) {
    vec2 p = vec2(ym, zm);
    float n1 = vnoise(p * 210.0);
    float n2 = vnoise(p * 560.0 + vec2(n1 * 0.85, -n1 * 0.85));
    float n3 = vnoise(p * 1250.0);

    // Fine polygonal human epidermal pore micro-mesh
    float pores1 = 1.0 - abs(2.0 * vnoise(p * 780.0 + vec2(n1 * 1.15, -n1 * 1.15)) - 1.0);
    float pores2 = 1.0 - abs(2.0 * vnoise(p * 1480.0 + vec2(-n2 * 0.95, n2 * 0.95)) - 1.0);

    // Subtle arched palmar & fingerprint dermal friction ridges
    float warp = (n1 - 0.5) * 3.4 + (n2 - 0.5) * 1.3;
    float ridges = 0.5 + 0.5 * sin(ym * 820.0 + sin(zm * 105.0) * 8.5 + warp);

    return 0.34 * pores1 + 0.26 * pores2 + 0.22 * ridges + 0.18 * (0.55 * n2 + 0.45 * n3);
  }

  void main() {
    if (vWristFade <= 0.002) discard;

    // Real 3D Z-distance behind the Z = 0 frosted glass pane
    float rawDist = max(0.0, -vWorldPos.z) / max(uMaxGlassDepth, 0.0001);

    // True 3D surface normal from skinned 14,100-triangle curved 3D mesh
    vec3 n = normalize(vWorldNormal);
    float facingGlass = clamp(dot(n, vec3(0.0, 0.06, 1.0)), 0.0, 1.0);
    float cylDepth = pow(1.0 - facingGlass, 1.75) * 0.25;

    float distFromGlass = max(rawDist + cylDepth, vArmBlurBoost);
    float blurNorm = clamp(pow(clamp(distFromGlass, 0.0, 1.35), 0.88), 0.0, 1.0);

    float ym = vBindSkin.x;
    float zm = vBindSkin.y;
    float handZone = (1.0 - smoothstep(0.040, 0.066, ym)) * (1.0 - smoothstep(0.05, 0.35, vArmBlurBoost));
    float texStrength = smoothstep(0.12, 0.88, uPressContrast) * handZone;

    // Continuous 3D optical density: 1.00 (#000000) on Z=0 pressed pads/fingertip, ~0.85..0.74 rich dark charcoal when floating
    float depthFalloff = clamp(pow(rawDist, 0.82) * 1.12, 0.0, 1.0);
    float baseDensity = mix(1.0, 0.72, depthFalloff);
    baseDensity = mix(baseDensity, 1.0, uPressContrast * 0.24 * (1.0 - clamp(rawDist * 1.2, 0.0, 1.0)));
    float density = baseDensity;

    if (texStrength > 0.005) {
      float eps = 0.00042;
      float h0 = fineSkinHeight(ym, zm);
      float dhDy = (fineSkinHeight(ym + eps, zm) - h0) / eps;
      float dhDz = (fineSkinHeight(ym, zm + eps) - h0) / eps;

      // Perturb 3D mesh normal in world space with tactile 3D skin micro-bump relief
      vec3 bn = normalize(vec3(n.x - dhDz * 0.00027, n.y + dhDy * 0.00027, n.z));

      vec3 keyDir = normalize(vec3(-0.62 + uLightShift.x, 0.46 + uLightShift.y, 0.63));
      vec3 rimDir = normalize(vec3(0.68 - uLightShift.x * 0.6, -0.30, 0.67));

      float ndotlKey = clamp(dot(bn, keyDir), 0.0, 1.0);
      float baseKey = clamp(dot(n, keyDir), 0.0, 1.0);
      float ndotlRim = clamp(dot(bn, rimDir), 0.0, 1.0);

      // 1. 3D Cylindrical & Muscle Grazing Form (sculpts rounded 3D fingers, thumb muscle & palm volume)
      float grazing = pow(1.0 - facingGlass, 1.22);
      float cyl3DForm = grazing * (0.12 + 0.165 * pow(ndotlKey, 1.35) + 0.065 * pow(ndotlRim, 1.6));

      // 2. Fine 3D Bump-Lit Epidermal Pores & Dermal Friction Ridge Texture
      float bumpDelta = clamp((ndotlKey - baseKey) * 0.82, -0.055, 0.09);
      float skinMicro = ((1.0 - h0) * 0.096 + bumpDelta) * (0.52 + 0.48 * smoothstep(0.15, 0.95, facingGlass));

      // Deep pressed pad coupling (#000000 ridges + dark obsidian pores & 3D cylindrical relief)
      float contactCore = (1.0 - smoothstep(0.0, 0.085, rawDist)) * pow(facingGlass, 1.85);
      float totalRelief = (cyl3DForm + skinMicro * (1.0 - contactCore * 0.24)) * texStrength;

      density = clamp(baseDensity - totalRelief, 0.72, 1.0);
    }

    float alpha = clamp(vWristFade, 0.0, 1.0);
    gl_FragColor = vec4(density * alpha, blurNorm * alpha, 0.0, alpha);
  }
`;

const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Cascaded Energy-Conserving Variable-Depth 3D Frosted Scatter Blur:
// Stage 1 (0.65x) renders crisp frosted idle fingers & pressed contact edges;
// Stage 2 (0.42x) stays 100% pass-through identity on the hand (localBlur <= 0.46) and blooms smoothly to ~46 CSS px down the 3D forearm!
const FROSTED_DIFFUSION_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tInput;
  uniform vec2 uTexelStep;
  uniform vec2 uSigmaRange;
  uniform vec2 uBlurRange;

  varying vec2 vUv;

  float gaussianNormSum(float sigma, float stepScale) {
    float s = 1.0;
    for (int i = 1; i <= 12; i++) {
      float x = float(i) * stepScale;
      s += 2.0 * exp(-0.5 * (x * x) / (sigma * sigma));
    }
    return max(s, 0.0001);
  }

  void main() {
    float maxSig = uSigmaRange.y;
    float stepPx = max(0.95, maxSig * 0.12);

    // Evaluate smooth local 3D depth-blur field so all 25 gather taps share one energy-conserving sigma
    vec4 centerSample = texture2D(tInput, vUv);
    float fieldBlurNum = 0.0;
    float fieldBlurDen = 0.0;
    float wideDenom = max(maxSig * maxSig * 0.85, 1.0);

    for (int j = -12; j <= 12; j += 2) {
      float dj = float(j) * stepPx;
      vec4 sj = texture2D(tInput, vUv + uTexelStep * dj);
      if (sj.a > 0.0004) {
        float sb = clamp(sj.g / sj.a, 0.0, 1.0);
        float fw = sj.a * exp(-0.5 * (dj * dj) / wideDenom);
        fieldBlurNum += sb * fw;
        fieldBlurDen += fw;
      }
    }

    float neighborBlur = fieldBlurDen > 0.0001 ? clamp(fieldBlurNum / fieldBlurDen, 0.0, 1.0) : 0.65;
    float localBlur = centerSample.a > 0.02
      ? mix(neighborBlur, clamp(centerSample.g / centerSample.a, 0.0, 1.0), clamp(centerSample.a, 0.0, 1.0) * 0.78)
      : neighborBlur;

    float tSig = uBlurRange.x > 0.001
      ? smoothstep(uBlurRange.x, uBlurRange.y, localBlur)
      : clamp(localBlur / max(uBlurRange.y, 0.001), 0.0, 1.0);
    float sigma = mix(uSigmaRange.x, maxSig, tSig);

    if (sigma < 0.22) {
      gl_FragColor = centerSample;
      return;
    }

    float normSum = gaussianNormSum(sigma, stepPx);

    float accumDensity = 0.0;
    float accumBlurWeighted = 0.0;
    float accumWeight = 0.0;

    for (int i = -12; i <= 12; i++) {
      float dPx = float(i) * stepPx;
      vec4 s = texture2D(tInput, vUv + uTexelStep * dPx);
      float w = exp(-0.5 * (dPx * dPx) / (sigma * sigma)) / normSum;

      accumDensity += s.r * w;
      if (s.a > 0.0004) {
        float sb = clamp(s.g / s.a, 0.0, 1.0);
        accumBlurWeighted += sb * s.a * w;
        accumWeight += s.a * w;
      }
    }

    float outDensity = clamp(accumDensity, 0.0, 1.0);
    float outBlur = accumWeight > 0.0004 ? clamp(accumBlurWeighted / accumWeight, 0.0, 1.0) : localBlur;
    gl_FragColor = vec4(outDensity, outBlur * outDensity, 0.0, outDensity);
  }
`;

// Final Native 2x Retina Composite: Crisp satin glass contact on Z=0 pads with organic 3D volumetric
// depth-of-field roll-off along rounded 3D finger cylinders, palm thickness & wide smoky 3D forearm mist
const COMPOSITE_HD_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tSharpHD;
  uniform sampler2D tBlurNear;
  uniform sampler2D tBlurFar;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec4 sharp = texture2D(tSharpHD, vUv);
    vec4 nearB = texture2D(tBlurNear, vUv);
    vec4 farB = texture2D(tBlurFar, vUv);

    float farBlurNorm = farB.a > 0.0004
      ? clamp(farB.g / farB.a, 0.0, 1.0)
      : 0.75;
    float stage2Mix = smoothstep(0.46, 0.62, farBlurNorm);
    vec4 blurred = mix(nearB, farB, stage2Mix);

    float localBlur = sharp.a > 0.02
      ? clamp(sharp.g / sharp.a, 0.0, 1.0)
      : (blurred.a > 0.0004 ? clamp(blurred.g / blurred.a, 0.0, 1.0) : 0.0);

    // Preserves crisp 2x Retina 3D tactile skin texture inside pressed contact regions while
    // blending outer silhouette edges & receding 3D cylindrical sides smoothly into frosted diffusion
    float contactSharpness =
      (1.0 - smoothstep(0.02, 0.28, localBlur)) *
      smoothstep(0.15, 0.88, sharp.a) *
      0.92;

    float richBlurred = clamp(pow(max(blurred.r, 0.0), 0.92) * 1.02, 0.0, 1.0);
    float finalAlpha = mix(richBlurred, sharp.r, contactSharpness);

    if (finalAlpha > 0.001 && finalAlpha < 0.999) {
      float dither = (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
      finalAlpha = clamp(finalAlpha + dither, 0.0, 1.0);
    } else {
      finalAlpha = clamp(finalAlpha, 0.0, 1.0);
    }

    gl_FragColor = vec4(vec3(0.949, 0.953, 0.957), finalAlpha);
  }
`;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export class Hand3DGlassRenderer {
  public readonly canvas: HTMLCanvasElement;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private handRoot: THREE.Group;
  private modelOrient: THREE.Group;
  private palmCenterMarker: THREE.Object3D;
  private fistCenterMarker: THREE.Object3D;

  private bones: Map<string, THREE.Object3D> = new Map();
  private restQuats: Map<string, THREE.Quaternion> = new Map();
  private curEuler: Map<string, THREE.Vector3> = new Map();

  private handMaterial: THREE.ShaderMaterial;
  private blurMaterial: THREE.ShaderMaterial;
  private compositeMaterial: THREE.ShaderMaterial;

  private quadSceneBlur: THREE.Scene;
  private quadSceneComposite: THREE.Scene;
  private quadCam: THREE.OrthographicCamera;

  // Full 2x Retina 4x-MSAA target + Two-stage cascaded diffusion pyramid (0.65x hand + 0.42x deep forearm mist)
  private rtHandHD: THREE.WebGLRenderTarget;
  private rtBlurH: THREE.WebGLRenderTarget;
  private rtBlurV: THREE.WebGLRenderTarget;
  private rtDeepH: THREE.WebGLRenderTarget;
  private rtDeepV: THREE.WebGLRenderTarget;

  private isReady = false;
  private disposed = false;

  private hdWidth = 1;
  private hdHeight = 1;
  private blurWidth = 1;
  private blurHeight = 1;
  private deepWidth = 1;
  private deepHeight = 1;

  private wPoint = 0;
  private wFist = 0;
  private wClaw = 0;
  private pressDepth = 0;
  private pitchX = -0.12;
  private yawY = 0;
  private rollZ = 0.125;
  private handZ = -0.025;

  // 3-joint coupled radial splay + glass-touchdown shudder chain (matches reference F07..F18!)
  private splayBase: number[] = [0, 0, 0, 0, 0];
  private splayBaseVel: number[] = [0, 0, 0, 0, 0];
  private splayMid: number[] = [0, 0, 0, 0, 0];
  private splayMidVel: number[] = [0, 0, 0, 0, 0];
  private splayTip: number[] = [0, 0, 0, 0, 0];
  private splayTipVel: number[] = [0, 0, 0, 0, 0];

  private lastImpactCount = 0;
  private lastRightImpactCount = 0;
  private impactAge = 10;
  private pendingGlassKick = false;
  private glassTouchAge = 10;

  private fistPunchVel = 0;
  private fistPunchOffset = 0;
  private wasFistDown = false;
  private slideShear = 0;
  private whipShearMid = 0;
  private whipShearTip = 0;

  private tmpQuat = new THREE.Quaternion();
  private tmpEuler = new THREE.Euler(0, 0, 0, "XYZ");
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpVecC = new THREE.Vector3();

  constructor() {
    this.canvas = document.createElement("canvas");

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 6.0);
    this.camera.position.set(0, 0, 1.2);
    this.camera.lookAt(0, 0, 0);

    this.handRoot = new THREE.Group();
    this.scene.add(this.handRoot);

    this.modelOrient = new THREE.Group();
    const basisMat = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(1, 0, 0)
    );
    this.modelOrient.quaternion.setFromRotationMatrix(basisMat);
    this.handRoot.add(this.modelOrient);

    // Positioned directly on the actual 3D palmar skin surface (model X = -0.004m) so full palm + fingers contact Z=0 evenly
    this.palmCenterMarker = new THREE.Object3D();
    this.palmCenterMarker.position.set(-0.004, 0.012, 0.005);
    this.modelOrient.add(this.palmCenterMarker);

    this.fistCenterMarker = new THREE.Object3D();
    this.fistCenterMarker.position.set(0.016, -0.006, 0.006);
    this.modelOrient.add(this.fistCenterMarker);

    // CRITICAL: NoBlending across all render passes prevents hardware SRC_ALPHA from squaring premultiplied alpha (alpha^16 -> 0 bug!)
    this.handMaterial = new THREE.ShaderMaterial({
      vertexShader: HAND_DEPTH_VERTEX,
      fragmentShader: HAND_DEPTH_FRAGMENT,
      uniforms: {
        uMaxGlassDepth: { value: 0.05 },
        uPressContrast: { value: 0.0 },
        uLightShift: { value: new THREE.Vector2(0, 0) },
        uArmTrajectory: { value: new THREE.Vector2(0, 0) },
      },
      transparent: false,
      blending: THREE.NoBlending,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    this.blurMaterial = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: FROSTED_DIFFUSION_FRAGMENT,
      uniforms: {
        tInput: { value: null },
        uTexelStep: { value: new THREE.Vector2(1 / 512, 0) },
        uSigmaRange: { value: new THREE.Vector2(0.65, 4.2) },
        uBlurRange: { value: new THREE.Vector2(0.0, 0.5) },
      },
      transparent: false,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: COMPOSITE_HD_FRAGMENT,
      uniforms: {
        tSharpHD: { value: null },
        tBlurNear: { value: null },
        tBlurFar: { value: null },
      },
      transparent: false,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });

    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.quadSceneBlur = new THREE.Scene();
    this.quadSceneBlur.add(new THREE.Mesh(quadGeo, this.blurMaterial));

    this.quadSceneComposite = new THREE.Scene();
    this.quadSceneComposite.add(new THREE.Mesh(quadGeo, this.compositeMaterial));

    const supportsHalfFloat =
      this.renderer.capabilities.isWebGL2 &&
      (this.renderer.extensions.has("EXT_color_buffer_half_float") ||
        this.renderer.extensions.has("EXT_color_buffer_float"));
    const rtType = supportsHalfFloat
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType;

    // Native Retina RenderTarget with 4x WebGL2 Hardware MSAA for razor-sharp HD silhouettes!
    this.rtHandHD = new THREE.WebGLRenderTarget(512, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: true,
      stencilBuffer: false,
      samples: 4,
    });

    const blurRtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: rtType,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.rtBlurH = new THREE.WebGLRenderTarget(320, 320, blurRtOpts);
    this.rtBlurV = new THREE.WebGLRenderTarget(320, 320, blurRtOpts);
    this.rtDeepH = new THREE.WebGLRenderTarget(224, 224, blurRtOpts);
    this.rtDeepV = new THREE.WebGLRenderTarget(224, 224, blurRtOpts);

    this.loadModel();
  }

  /**
   * 1. Enlarges all 5 fingers radially around their 3D bone segments for fuller, natural adult proportions.
   * 2. Extrudes a seamless 14-ring 3D anatomical forearm from the wrist cuff boundary loop.
   * 3. Applies 1-level Curved Phong / PN-Triangle Subdivision (~3,500 -> ~14,100 curved triangles)
   *    so finger tips, thumb curves, and knuckles are ultra-smooth Retina HD with zero polygon facets!
   */
  private buildHDSubdividedHandAndForearm(mesh: THREE.SkinnedMesh): void {
    const geo = mesh.geometry;
    const posAttr = geo.attributes.position;
    const skinIdxAttr = geo.attributes.skinIndex;
    const skinWgtAttr = geo.attributes.skinWeight;
    const indexAttr = geo.index;
    const skeleton = mesh.skeleton;

    if (!posAttr || !skinIdxAttr || !skinWgtAttr || !indexAttr || !skeleton) {
      return;
    }

    let wristBoneIdx = 0;
    const boneNameToIdx = new Map<string, number>();
    const boneBindPos: THREE.Vector3[] = new Array(skeleton.bones.length);
    const invMat = new THREE.Matrix4();

    for (let b = 0; b < skeleton.bones.length; b++) {
      const bName = skeleton.bones[b].name;
      boneNameToIdx.set(bName, b);
      if (bName === "wrist") {
        wristBoneIdx = b;
      }
      if (skeleton.boneInverses && skeleton.boneInverses[b]) {
        invMat.copy(skeleton.boneInverses[b]).invert();
        boneBindPos[b] = new THREE.Vector3().setFromMatrixPosition(invMat);
      } else {
        boneBindPos[b] = skeleton.bones[b].position.clone();
      }
    }

    const childBoneMap = new Map<number, number>();
    const parentBoneMap = new Map<number, number>();
    for (const chain of BONE_CHAINS) {
      for (let k = 0; k < chain.length - 1; k++) {
        const pIdx = boneNameToIdx.get(chain[k]);
        const cIdx = boneNameToIdx.get(chain[k + 1]);
        if (pIdx !== undefined && cIdx !== undefined) {
          childBoneMap.set(pIdx, cIdx);
          parentBoneMap.set(cIdx, pIdx);
        }
      }
    }

    const origVertCount = posAttr.count;

    // Measure wrist cuff bounding box so the analytical wrist-to-forearm 3D surface joins seamlessly
    let cuffMinX = Infinity;
    let cuffMaxX = -Infinity;
    let cuffMinZ = Infinity;
    let cuffMaxZ = -Infinity;
    for (let i = 0; i < origVertCount; i++) {
      const py = posAttr.getY(i);
      if (py > 0.06 && py < 0.077) {
        const px = posAttr.getX(i);
        const pz = posAttr.getZ(i);
        if (px < cuffMinX) cuffMinX = px;
        if (px > cuffMaxX) cuffMaxX = px;
        if (pz < cuffMinZ) cuffMinZ = pz;
        if (pz > cuffMaxZ) cuffMaxZ = pz;
      }
    }
    if (!Number.isFinite(cuffMinX)) {
      cuffMinX = -0.0566;
      cuffMaxX = -0.0187;
      cuffMinZ = -0.0171;
      cuffMaxZ = 0.0354;
    }

    const CX_MID = 0.5 * (cuffMinX + cuffMaxX);
    const CZ_MID = 0.5 * (cuffMinZ + cuffMaxZ);
    const RX_ORIG = Math.max(0.012, 0.5 * (cuffMaxX - cuffMinX));
    const RZ_ORIG = Math.max(0.015, 0.5 * (cuffMaxZ - cuffMinZ));

    const Y_WRIST = 0.064;
    const ARM_LEN_Y = 0.24;
    const CX_WRIST = CX_MID - 0.0075;
    const CZ_WRIST = CZ_MID;
    const RX_WRIST = 0.0168;
    const RZ_WRIST = 0.0224;
    const ARM_RECEDE_X = -0.105;

    const evalArmSurface = (yVal: number, ang: number): [number, number] => {
      const s = clamp((yVal - Y_WRIST) / ARM_LEN_Y, 0, 1);
      const swell =
        1.0 +
        0.24 * Math.sin(Math.PI * Math.pow(s, 0.7)) -
        0.1 * Math.pow(s, 1.65);
      const cx = CX_WRIST + ARM_RECEDE_X * Math.pow(s, 1.06);
      const cz = CZ_WRIST - 0.0015 * s;
      return [
        cx + Math.cos(ang) * RX_WRIST * swell,
        cz + Math.sin(ang) * RZ_WRIST * swell,
      ];
    };

    const evalArmFade = (yVal: number): number => {
      if (yVal <= 0.05) return 1.0;
      if (yVal < Y_WRIST) {
        return 1.0 - 0.08 * smoothstep(0.05, Y_WRIST, yVal);
      }
      const s = clamp((yVal - Y_WRIST) / ARM_LEN_Y, 0, 1);
      return 0.92 * Math.pow(1.0 - Math.pow(s, 1.22), 1.75);
    };

    const evalArmBlurBoost = (yVal: number): number => {
      if (yVal <= 0.046) return 0.0;
      if (yVal < Y_WRIST) {
        return 0.48 * smoothstep(0.046, Y_WRIST, yVal);
      }
      const s = clamp((yVal - Y_WRIST) / ARM_LEN_Y, 0, 1);
      return clamp(0.48 + 0.52 * Math.pow(s, 0.65), 0, 1);
    };

    const evalArmProg = (yVal: number): number => {
      if (yVal <= 0.048) return 0.0;
      return clamp((yVal - 0.048) / (Y_WRIST + ARM_LEN_Y - 0.048), 0, 1);
    };

    const positions: number[] = new Array(origVertCount * 3);
    const bindYArr: number[] = new Array(origVertCount);
    const bindZArr: number[] = new Array(origVertCount);
    const skinIndices: number[] = new Array(origVertCount * 4);
    const skinWeights: number[] = new Array(origVertCount * 4);
    const fades: number[] = new Array(origVertCount);
    const blurBoosts: number[] = new Array(origVertCount);
    const armProgs: number[] = new Array(origVertCount);

    for (let i = 0; i < origVertCount; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);

      // Lock 3D skin micro-texture coordinates to static bind-pose skin surface so texture moves with 3D fingers!
      bindYArr[i] = y;
      bindZArr[i] = z;

      const s0 = skinIdxAttr.getX(i);
      const s1 = skinIdxAttr.getY(i);
      const s2 = skinIdxAttr.getZ(i);
      const s3 = skinIdxAttr.getW(i);

      const w0 = skinWgtAttr.getX(i);
      const w1 = skinWgtAttr.getY(i);
      const w2 = skinWgtAttr.getZ(i);
      const w3 = skinWgtAttr.getW(i);

      // Smooth skin-weight-blended 3D radial finger enlargement around each phalanx bone axis
      const bSlots = [s0, s1, s2, s3];
      const wSlots = [w0, w1, w2, w3];
      let dx = 0;
      let dy = 0;
      let dz = 0;

      for (let k = 0; k < 4; k++) {
        const w = wSlots[k];
        if (w <= 0.001) continue;
        const bIdx = bSlots[k];
        const bone = skeleton.bones[bIdx];
        if (!bone) continue;
        const nm = bone.name;

        const isThumbMeta = nm === "thumb-metacarpal";
        const isPhalanxOrTip = nm.includes("phalanx") || nm.includes("tip");
        if (!isThumbMeta && !isPhalanxOrTip) continue;

        const segIdx = nm.includes("tip") ? parentBoneMap.get(bIdx) : bIdx;
        if (segIdx === undefined) continue;
        const childIdx = childBoneMap.get(segIdx);
        if (childIdx === undefined) continue;

        const segName = skeleton.bones[segIdx].name;
        const pA = boneBindPos[segIdx];
        const pB = boneBindPos[childIdx];

        const sx = pB.x - pA.x;
        const sy = pB.y - pA.y;
        const sz = pB.z - pA.z;
        const sLen = Math.hypot(sx, sy, sz) + 1e-6;
        const ax = sx / sLen;
        const ay = sy / sLen;
        const az = sz / sLen;

        const rx = x - pA.x;
        const ry = y - pA.y;
        const rz = z - pA.z;
        const projDist = rx * ax + ry * ay + rz * az;
        const tRaw = projDist / sLen;

        const radX = rx - ax * projDist;
        const radY = ry - ay * projDist;
        const radZ = rz - az * projDist;

        let extraRad = 0.055;
        let extraLen = 0.0;
        if (segName === "thumb-metacarpal") {
          extraRad = 0.01 + 0.045 * smoothstep(0.1, 0.95, tRaw);
        } else if (segName.includes("proximal") && !segName.includes("thumb")) {
          extraRad = 0.032 + 0.023 * smoothstep(-0.1, 0.55, tRaw);
        } else if (segName.includes("distal")) {
          extraRad = 0.055 + 0.013 * clamp(tRaw, 0, 1.3);
          if (tRaw > 0.25) {
            extraLen = 0.001 * clamp(tRaw - 0.25, 0, 1.2);
          }
        }

        dx += w * (radX * extraRad + ax * extraLen);
        dy += w * (radY * extraRad + ay * extraLen);
        dz += w * (radZ * extraRad + az * extraLen);
      }

      x += dx;
      y += dy;
      z += dz;

      // Morph lower palm heel smoothly into the slender anatomical wrist neck & forearm ellipse
      if (y > 0.042) {
        const blend = smoothstep(0.042, Y_WRIST, y);
        const ang = Math.atan2((z - CZ_MID) / RZ_ORIG, (x - CX_MID) / RX_ORIG);
        const [ex, ez] = evalArmSurface(y, ang);
        x = lerp(x, ex, blend);
        z = lerp(z, ez, blend);
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      skinIndices[i * 4] = s0;
      skinIndices[i * 4 + 1] = s1;
      skinIndices[i * 4 + 2] = s2;
      skinIndices[i * 4 + 3] = s3;

      skinWeights[i * 4] = w0;
      skinWeights[i * 4 + 1] = w1;
      skinWeights[i * 4 + 2] = w2;
      skinWeights[i * 4 + 3] = w3;

      fades[i] = evalArmFade(y);
      blurBoosts[i] = evalArmBlurBoost(y);
      armProgs[i] = evalArmProg(y);
    }

    // Strip the flat wrist stump cap & ragged bottom cuff rim (ym > 0.069) so the forearm cylinder sockets seamlessly
    const origIdxCount = indexAttr.count;
    const indices: number[] = [];
    for (let t = 0; t < origIdxCount; t += 3) {
      const a = indexAttr.getX(t);
      const b = indexAttr.getX(t + 1);
      const c = indexAttr.getX(t + 2);
      const ym = (posAttr.getY(a) + posAttr.getY(b) + posAttr.getY(c)) / 3.0;
      if (ym > 0.069) continue;
      indices.push(a, b, c);
    }

    // Build watertight 28-segment x 20-ring 3D anatomical elliptical forearm cylinder starting at Y_WRIST = 0.064
    const SEGS = 28;
    const RINGS = 20;
    const ringVertIndices: number[][] = [];
    let nextVertIdx = origVertCount;

    for (let r = 0; r <= RINGS; r++) {
      const s = r / RINGS;
      const py = Y_WRIST + ARM_LEN_Y * s;
      const fadeVal = evalArmFade(py);
      const blurVal = evalArmBlurBoost(py);
      const progVal = evalArmProg(py);
      const curRing: number[] = new Array(SEGS);

      for (let k = 0; k < SEGS; k++) {
        const ang = (k / SEGS) * Math.PI * 2.0;
        const [px, pz] = evalArmSurface(py, ang);

        positions.push(px, py, pz);
        bindYArr.push(py);
        bindZArr.push(pz);
        skinIndices.push(wristBoneIdx, 0, 0, 0);
        skinWeights.push(1, 0, 0, 0);
        fades.push(fadeVal);
        blurBoosts.push(blurVal);
        armProgs.push(progVal);

        curRing[k] = nextVertIdx;
        nextVertIdx += 1;
      }
      ringVertIndices.push(curRing);
    }

    for (let r = 0; r < RINGS; r++) {
      const r0 = ringVertIndices[r];
      const r1 = ringVertIndices[r + 1];
      for (let k = 0; k < SEGS; k++) {
        const kn = (k + 1) % SEGS;
        indices.push(r0[k], r1[k], r1[kn]);
        indices.push(r0[k], r1[kn], r0[kn]);
      }
    }

    // Compute welded smooth vertex normals across UV seams so PN-curved subdivision never cracks!
    const baseVCount = positions.length / 3;
    const smoothNorms = new Float32Array(baseVCount * 3);
    const posGroupMap = new Map<string, number[]>();

    for (let i = 0; i < baseVCount; i++) {
      const qx = Math.round(positions[i * 3] * 10000);
      const qy = Math.round(positions[i * 3 + 1] * 10000);
      const qz = Math.round(positions[i * 3 + 2] * 10000);
      const key = `${qx}_${qy}_${qz}`;
      const list = posGroupMap.get(key);
      if (list) list.push(i);
      else posGroupMap.set(key, [i]);
    }

    for (let t = 0; t < indices.length; t += 3) {
      const a = indices[t];
      const b = indices[t + 1];
      const c = indices[t + 2];
      const ax = positions[a * 3],
        ay = positions[a * 3 + 1],
        az = positions[a * 3 + 2];
      const abx = positions[b * 3] - ax,
        aby = positions[b * 3 + 1] - ay,
        abz = positions[b * 3 + 2] - az;
      const acx = positions[c * 3] - ax,
        acy = positions[c * 3 + 1] - ay,
        acz = positions[c * 3 + 2] - az;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      for (const vi of [a, b, c]) {
        smoothNorms[vi * 3] += nx;
        smoothNorms[vi * 3 + 1] += ny;
        smoothNorms[vi * 3 + 2] += nz;
      }
    }

    posGroupMap.forEach((grp) => {
      let nx = 0,
        ny = 0,
        nz = 0;
      for (const idx of grp) {
        nx += smoothNorms[idx * 3];
        ny += smoothNorms[idx * 3 + 1];
        nz += smoothNorms[idx * 3 + 2];
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      for (const idx of grp) {
        smoothNorms[idx * 3] = nx;
        smoothNorms[idx * 3 + 1] = ny;
        smoothNorms[idx * 3 + 2] = nz;
      }
    });

    // 1-Level Curved Phong / PN-Triangle Midpoint Subdivision (4x smoother curved HD fingers!)
    const normList: number[] = Array.from(smoothNorms);
    const midCache = new Map<string, number>();

    const getCurvedMidpoint = (i0: number, i1: number): number => {
      const minI = i0 < i1 ? i0 : i1;
      const maxI = i0 < i1 ? i1 : i0;
      const key = `${minI}_${maxI}`;
      const cached = midCache.get(key);
      if (cached !== undefined) return cached;

      const p0x = positions[i0 * 3],
        p0y = positions[i0 * 3 + 1],
        p0z = positions[i0 * 3 + 2];
      const p1x = positions[i1 * 3],
        p1y = positions[i1 * 3 + 1],
        p1z = positions[i1 * 3 + 2];
      const n0x = normList[i0 * 3],
        n0y = normList[i0 * 3 + 1],
        n0z = normList[i0 * 3 + 2];
      const n1x = normList[i1 * 3],
        n1y = normList[i1 * 3 + 1],
        n1z = normList[i1 * 3 + 2];

      const mx = 0.5 * (p0x + p1x);
      const my = 0.5 * (p0y + p1y);
      const mz = 0.5 * (p0z + p1z);

      // Project midpoint onto tangent planes of both endpoints for organic rounded curvature
      const dot0 = (mx - p0x) * n0x + (my - p0y) * n0y + (mz - p0z) * n0z;
      const dot1 = (mx - p1x) * n1x + (my - p1y) * n1y + (mz - p1z) * n1z;
      const cx = 0.5 * (mx - 0.5 * dot0 * n0x + (mx - 0.5 * dot1 * n1x));
      const cy = 0.5 * (my - 0.5 * dot0 * n0y + (my - 0.5 * dot1 * n1y));
      const cz = 0.5 * (mz - 0.5 * dot0 * n0z + (mz - 0.5 * dot1 * n1z));

      const fx = 0.25 * mx + 0.75 * cx;
      const fy = 0.25 * my + 0.75 * cy;
      const fz = 0.25 * mz + 0.75 * cz;

      let fnx = n0x + n1x;
      let fny = n0y + n1y;
      let fnz = n0z + n1z;
      const fnLen = Math.hypot(fnx, fny, fnz) || 1;
      fnx /= fnLen;
      fny /= fnLen;
      fnz /= fnLen;

      // Merge & renormalize top-4 skin weights across edge endpoints
      const weightMap = new Map<number, number>();
      for (let k = 0; k < 4; k++) {
        const bA = skinIndices[i0 * 4 + k];
        const wA = skinWeights[i0 * 4 + k] * 0.5;
        if (wA > 0) weightMap.set(bA, (weightMap.get(bA) || 0) + wA);

        const bB = skinIndices[i1 * 4 + k];
        const wB = skinWeights[i1 * 4 + k] * 0.5;
        if (wB > 0) weightMap.set(bB, (weightMap.get(bB) || 0) + wB);
      }
      const sortedWeights = Array.from(weightMap.entries()).sort(
        (a, b) => b[1] - a[1]
      );
      const topIdx = [0, 0, 0, 0];
      const topWgt = [0, 0, 0, 0];
      let wSum = 0;
      for (let k = 0; k < Math.min(4, sortedWeights.length); k++) {
        topIdx[k] = sortedWeights[k][0];
        topWgt[k] = sortedWeights[k][1];
        wSum += topWgt[k];
      }
      if (wSum > 1e-6) {
        for (let k = 0; k < 4; k++) topWgt[k] /= wSum;
      } else {
        topWgt[0] = 1;
      }

      const newIdx = positions.length / 3;
      positions.push(fx, fy, fz);
      normList.push(fnx, fny, fnz);
      bindYArr.push(0.5 * (bindYArr[i0] + bindYArr[i1]));
      bindZArr.push(0.5 * (bindZArr[i0] + bindZArr[i1]));
      skinIndices.push(topIdx[0], topIdx[1], topIdx[2], topIdx[3]);
      skinWeights.push(topWgt[0], topWgt[1], topWgt[2], topWgt[3]);
      fades.push(0.5 * (fades[i0] + fades[i1]));
      blurBoosts.push(0.5 * (blurBoosts[i0] + blurBoosts[i1]));
      armProgs.push(0.5 * (armProgs[i0] + armProgs[i1]));

      midCache.set(key, newIdx);
      return newIdx;
    };

    const baseTriCount = indices.length;
    const subIndices: number[] = new Array(baseTriCount * 4);
    let outPtr = 0;
    for (let t = 0; t < baseTriCount; t += 3) {
      const a = indices[t];
      const b = indices[t + 1];
      const c = indices[t + 2];
      const ab = getCurvedMidpoint(a, b);
      const bc = getCurvedMidpoint(b, c);
      const ca = getCurvedMidpoint(c, a);

      subIndices[outPtr++] = a;
      subIndices[outPtr++] = ab;
      subIndices[outPtr++] = ca;

      subIndices[outPtr++] = b;
      subIndices[outPtr++] = bc;
      subIndices[outPtr++] = ab;

      subIndices[outPtr++] = c;
      subIndices[outPtr++] = ca;
      subIndices[outPtr++] = bc;

      subIndices[outPtr++] = ab;
      subIndices[outPtr++] = bc;
      subIndices[outPtr++] = ca;
    }

    const finalVertCount = positions.length / 3;
    const bindSkinArr = new Float32Array(finalVertCount * 2);
    for (let i = 0; i < finalVertCount; i++) {
      bindSkinArr[i * 2] = bindYArr[i];
      bindSkinArr[i * 2 + 1] = bindZArr[i];
    }

    const newGeo = new THREE.BufferGeometry();
    newGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3)
    );
    newGeo.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normList, 3)
    );
    newGeo.setAttribute(
      "skinIndex",
      new THREE.Uint16BufferAttribute(skinIndices, 4)
    );
    newGeo.setAttribute(
      "skinWeight",
      new THREE.Float32BufferAttribute(skinWeights, 4)
    );
    newGeo.setAttribute(
      "aWristFade",
      new THREE.Float32BufferAttribute(fades, 1)
    );
    newGeo.setAttribute(
      "aArmBlurBoost",
      new THREE.Float32BufferAttribute(blurBoosts, 1)
    );
    newGeo.setAttribute(
      "aArmProgress",
      new THREE.Float32BufferAttribute(armProgs, 1)
    );
    newGeo.setAttribute(
      "aBindSkin",
      new THREE.BufferAttribute(bindSkinArr, 2)
    );
    newGeo.setIndex(subIndices);
    newGeo.computeVertexNormals();

    mesh.geometry = newGeo;
    geo.dispose();
  }

  private loadModel(): void {
    const loader = new GLTFLoader();
    loader.load(
      "/models/left-hand.glb",
      (gltf) => {
        if (this.disposed) return;

        const root = gltf.scene;
        root.updateMatrixWorld(true);

        let skinnedMesh: THREE.SkinnedMesh | null = null;
        root.traverse((obj) => {
          if (obj.name) {
            this.bones.set(obj.name, obj);
          }
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
            skinnedMesh = obj as THREE.SkinnedMesh;
          }
        });

        if (!skinnedMesh) return;
        const mesh = skinnedMesh as THREE.SkinnedMesh;
        mesh.frustumCulled = false;

        this.buildHDSubdividedHandAndForearm(mesh);

        for (const chain of BONE_CHAINS) {
          for (let i = 1; i < chain.length; i++) {
            const parentBone = this.bones.get(chain[i - 1]);
            const childBone = this.bones.get(chain[i]);
            if (parentBone && childBone) {
              parentBone.attach(childBone);
            }
          }
        }

        this.bones.forEach((bone, name) => {
          this.restQuats.set(name, bone.quaternion.clone());
          this.curEuler.set(name, new THREE.Vector3(0, 0, 0));
        });

        mesh.material = this.handMaterial;
        this.modelOrient.add(root);
        this.isReady = true;
      },
      undefined,
      (err) => {
        console.error("Failed to load 3D hand GLB:", err);
      }
    );
  }

  public resize(width: number, height: number, dpr: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;

    // Full 2.0x Retina DPR for razor-sharp pressed HD hand & palmar creases!
    const hdScale = Math.min(Math.max(dpr, 1), 2);
    const fw = Math.max(2, Math.floor(width * hdScale));
    const fh = Math.max(2, Math.floor(height * hdScale));

    // Dedicated 0.65x near diffusion + 0.42x deep forearm mist diffusion pyramids
    const bw = Math.max(2, Math.floor(width * 0.65));
    const bh = Math.max(2, Math.floor(height * 0.65));
    const dw = Math.max(2, Math.floor(width * 0.42));
    const dh = Math.max(2, Math.floor(height * 0.42));

    if (fw !== this.hdWidth || fh !== this.hdHeight) {
      this.hdWidth = fw;
      this.hdHeight = fh;
      this.renderer.setSize(fw, fh, false);
      this.rtHandHD.setSize(fw, fh);
    }

    if (bw !== this.blurWidth || bh !== this.blurHeight) {
      this.blurWidth = bw;
      this.blurHeight = bh;
      this.rtBlurH.setSize(bw, bh);
      this.rtBlurV.setSize(bw, bh);
    }

    if (dw !== this.deepWidth || dh !== this.deepHeight) {
      this.deepWidth = dw;
      this.deepHeight = dh;
      this.rtDeepH.setSize(dw, dh);
      this.rtDeepV.setSize(dw, dh);
    }

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private setBoneTarget(
    name: string,
    rx: number,
    ry: number,
    rz: number,
    alpha: number
  ): void {
    const bone = this.bones.get(name);
    const restQ = this.restQuats.get(name);
    let cur = this.curEuler.get(name);
    if (!bone || !restQ) return;
    if (!cur) {
      cur = new THREE.Vector3();
      this.curEuler.set(name, cur);
    }

    cur.x = lerp(cur.x, rx, alpha);
    cur.y = lerp(cur.y, ry, alpha);
    cur.z = lerp(cur.z, rz, alpha);

    this.tmpEuler.set(cur.x, cur.y, cur.z, "XYZ");
    this.tmpQuat.setFromEuler(this.tmpEuler);
    bone.quaternion.copy(restQ).multiply(this.tmpQuat);
  }

  public renderFrame(input: Hand3DFrameInput): boolean {
    if (!this.isReady || this.disposed) return false;

    const {
      width,
      height,
      dt,
      elapsed,
      pointerX,
      pointerY,
      vx,
      vy,
      hoverTarget,
      isLeftDown,
      isLeftDraggingGlass,
      leftImpactCount,
      isRightActive,
      rightImpactCount,
      inkMode,
    } = input;

    // Queue glass-touchdown splay-shudder burst on left-click & right-click so fingers burst
    // right as the palm makes sharp contact with the Z=0 glass (matching reference video F07..F18!)
    let newGlassPress = false;
    if (leftImpactCount !== this.lastImpactCount) {
      this.lastImpactCount = leftImpactCount;
      newGlassPress = true;
    }
    if (rightImpactCount !== this.lastRightImpactCount) {
      this.lastRightImpactCount = rightImpactCount;
      newGlassPress = true;
    }

    if (newGlassPress) {
      this.impactAge = 0;
      this.pendingGlassKick = true;
    } else if (this.impactAge < 2.0) {
      this.impactAge += dt;
    }

    const isFistDownNow = hoverTarget === "danger" && isLeftDown;
    if (isFistDownNow && !this.wasFistDown) {
      this.fistPunchVel = 0.24;
    }
    this.wasFistDown = isFistDownNow;
    const punchAccel = -260 * this.fistPunchOffset - 22 * this.fistPunchVel;
    this.fistPunchVel += punchAccel * dt;
    this.fistPunchOffset += this.fistPunchVel * dt;

    let targetPoint = 0;
    let targetFist = 0;
    let targetClaw = 0;
    let targetPress = 0;
    let targetSplay = 0;

    if (isRightActive) {
      targetPress = 1;
      targetSplay = this.pendingGlassKick ? 0 : 0.56;
    } else if (hoverTarget === "danger") {
      if (isLeftDown) {
        targetFist = 1;
        targetPress = 1;
      } else {
        targetPress = 1;
        targetSplay = 0.34;
      }
    } else if (hoverTarget === "point") {
      targetPoint = 1;
      targetPress = 0;
    } else if (isLeftDown || this.impactAge < 0.44) {
      targetPress = 1;
      targetSplay = this.pendingGlassKick
        ? 0
        : isLeftDown
          ? isLeftDraggingGlass && !inkMode
            ? 0.58
            : 0.45
          : 0.14;
    } else if (inkMode) {
      targetClaw = 1;
      targetPress = 0.25;
    }

    const poseAlpha = 1 - Math.exp(-dt * 15.0);
    this.wPoint = lerp(this.wPoint, targetPoint, poseAlpha);
    this.wFist = lerp(this.wFist, targetFist, poseAlpha);
    this.wClaw = lerp(this.wClaw, targetClaw, 1 - Math.exp(-dt * 11.0));
    this.pressDepth = lerp(
      this.pressDepth,
      targetPress,
      1 - Math.exp(-dt * (targetPress > this.pressDepth ? 27 : 10.5))
    );

    // Fire the outward splay impulse + tactile shudder the exact moment the palm hits the glass (~38ms / pressDepth >= 0.68)
    if (
      this.pendingGlassKick &&
      (this.impactAge >= 0.038 || this.pressDepth >= 0.68)
    ) {
      this.pendingGlassKick = false;
      this.glassTouchAge = 0;
      if (targetFist < 0.5 && targetPoint < 0.5) {
        for (let i = 0; i < 5; i++) {
          this.splayBaseVel[i] = FINGER_CONFIGS[i].impactKick;
        }
      }
    } else if (!this.pendingGlassKick && this.glassTouchAge < 5.0) {
      this.glassTouchAge += dt;
    }

    // 4x sub-stepped 3-joint coupled elastic chain: base overshoots to peak (~165ms) and rebounds inward
    // while intermediate & distal fingertip follow with supple C-curve whip flexibility (~200..360ms)
    const subDt = dt * 0.25;
    for (let step = 0; step < 4; step++) {
      for (let i = 0; i < 5; i++) {
        const cfg = FINGER_CONFIGS[i];
        const a0 =
          -cfg.stiffness * (this.splayBase[i] - targetSplay) -
          cfg.damping * this.splayBaseVel[i];
        this.splayBaseVel[i] += a0 * subDt;
        this.splayBase[i] += this.splayBaseVel[i] * subDt;
        if (this.splayBase[i] < -0.04) {
          this.splayBase[i] = -0.04;
          if (this.splayBaseVel[i] < 0) this.splayBaseVel[i] *= -0.25;
        }

        const a1 =
          860.0 * (this.splayBase[i] - this.splayMid[i]) -
          52.0 * this.splayMidVel[i];
        this.splayMidVel[i] += a1 * subDt;
        this.splayMid[i] += this.splayMidVel[i] * subDt;

        const a2 =
          780.0 * (this.splayMid[i] - this.splayTip[i]) -
          48.0 * this.splayTipVel[i];
        this.splayTipVel[i] += a2 * subDt;
        this.splayTip[i] += this.splayTipVel[i] * subDt;
      }
    }

    const isSlidingGlass = isRightActive || (isLeftDraggingGlass && !inkMode);
    const targetShear = isSlidingGlass ? clamp(-vx * 0.005, -0.09, 0.09) : 0;
    this.slideShear = lerp(this.slideShear, targetShear, 1 - Math.exp(-dt * 16));
    this.whipShearMid = lerp(
      this.whipShearMid,
      this.slideShear,
      1 - Math.exp(-dt * 10.5)
    );
    this.whipShearTip = lerp(
      this.whipShearTip,
      this.whipShearMid,
      1 - Math.exp(-dt * 7.5)
    );
    const midWhipDelta = (this.slideShear - this.whipShearMid) * 1.15;
    const tipWhipDelta = (this.whipShearMid - this.whipShearTip) * 1.45;

    const boneLerp = 1 - Math.exp(-dt * 18.0);
    const wOpenPure = Math.max(0, 1 - this.wPoint - this.wFist - this.wClaw);
    const wOpenOrClaw = Math.max(0, 1 - this.wPoint - this.wFist);

    // Subtle damped glass-impact tactile shudder riding on top of the radial splay burst (~0..280ms)
    const shudderEnv =
      !this.pendingGlassKick && this.glassTouchAge < 0.65
        ? smoothstep(0.0, 0.022, this.glassTouchAge) *
        Math.exp(-this.glassTouchAge * 10.5) *
        smoothstep(0.25, 0.78, this.pressDepth) *
        wOpenPure
        : 0;

    const isGlassTouchActive =
      this.glassTouchAge < 0.55 || isRightActive || isLeftDown;
    const fingerBoneLerp = isGlassTouchActive
      ? 1 - Math.exp(-dt * 58.0)
      : boneLerp;

    // Thumb 3D kinematics: spreads wide down-left on glass contact with supple multi-joint follow-through
    {
      const cfg = FINGER_CONFIGS[0];
      const sh0 =
        cfg.shudderAmp *
        shudderEnv *
        Math.sin(this.glassTouchAge * cfg.shudderFreq);
      const spBase = clamp(this.splayBase[0] + sh0 * 0.45, -0.05, 1.35);
      const spMid = clamp(this.splayMid[0] + sh0 * 0.8, -0.05, 1.35);
      const spTip = clamp(this.splayTip[0] + sh0 * 1.15, -0.05, 1.35);

      const idle = 0.018 * Math.sin(elapsed * 1.55 + cfg.phase) * wOpenOrClaw;

      const ab0 = lerp(cfg.restAdduct, cfg.splayAbduct, spBase);
      const ab1 = lerp(cfg.restAdduct, cfg.splayAbduct, spMid);
      const ab2 = lerp(cfg.restAdduct, cfg.splayAbduct, spTip);
      const dProx = (ab1 - ab0) * wOpenPure;
      const dDist = (ab2 - ab1) * wOpenPure;

      const metaX =
        0.04 * wOpenPure +
        0.2 * spBase -
        0.1 * this.wClaw -
        0.32 * this.wPoint -
        0.48 * this.wFist;
      const metaY =
        ab0 * 0.88 * wOpenPure +
        cfg.clawAbduct * this.wClaw +
        0.42 * this.wPoint +
        0.56 * this.wFist +
        idle;
      const metaZ =
        0.24 * spBase +
        0.08 * this.wClaw -
        0.3 * this.wPoint -
        0.45 * this.wFist +
        this.slideShear * 0.5;

      const proxX =
        -0.05 * wOpenPure +
        0.08 * spMid -
        0.42 * this.wClaw -
        0.52 * this.wPoint -
        0.8 * this.wFist +
        dProx * 0.7;
      const distX =
        -0.04 * wOpenPure +
        0.05 * spTip -
        0.48 * this.wClaw -
        0.55 * this.wPoint -
        0.92 * this.wFist +
        dDist * 0.8;

      this.setBoneTarget(
        "thumb-metacarpal",
        metaX,
        metaY,
        metaZ,
        fingerBoneLerp
      );
      this.setBoneTarget(
        "thumb-phalanx-proximal",
        proxX,
        -0.4 * dProx,
        0,
        fingerBoneLerp
      );
      this.setBoneTarget(
        "thumb-phalanx-distal",
        distX,
        -0.4 * dDist,
        0,
        fingerBoneLerp
      );
    }

    // Four upper fingers: radial splay overshoot + tactile glass shudder + supple 3-joint C-curve settle
    const restCurls = [0.05, 0.07, 0.09, 0.11];
    for (let f = 0; f < 4; f++) {
      const idx = f + 1;
      const cfg = FINGER_CONFIGS[idx];
      const isIndex = f === 0;

      const sh =
        cfg.shudderAmp *
        shudderEnv *
        Math.sin(this.glassTouchAge * cfg.shudderFreq);
      const spBase = clamp(this.splayBase[idx] + sh * 0.45, -0.05, 1.35);
      const spMid = clamp(1.12 * this.splayMid[idx] + sh * 0.82, -0.05, 1.4);
      const spTip = clamp(1.24 * this.splayTip[idx] + sh * 1.18, -0.05, 1.45);

      const breathFlex =
        0.03 *
        Math.sin(elapsed * (1.4 + f * 0.27) + cfg.phase) *
        wOpenOrClaw *
        (1 - this.pressDepth * 0.55);
      const breathAbduct =
        0.009 * Math.cos(elapsed * (1.1 + f * 0.22) + cfg.phase) * wOpenOrClaw;

      // Cumulative lateral angles along proximal -> intermediate -> distal for supple whip follow-through
      const abProx = lerp(cfg.restAdduct, cfg.splayAbduct, spBase);
      const abIntr = lerp(cfg.restAdduct, cfg.splayAbduct, spMid);
      const abDist = lerp(cfg.restAdduct, cfg.splayAbduct, spTip);

      const vProx = abProx + this.slideShear + breathAbduct;
      const vIntr = (abIntr - abProx + midWhipDelta) * wOpenPure;
      const vDist = (abDist - abIntr + tipWhipDelta) * wOpenPure;
      const vRoll = (abIntr - cfg.restAdduct) * 0.26 * wOpenPure;
      const vCushion = 0.12 * Math.abs(abIntr - abProx);

      const openC1 =
        lerp(restCurls[f], -0.03, this.pressDepth) - 0.025 * spBase;
      const openC2 =
        lerp(restCurls[f] * 0.8, 0.085, this.pressDepth) -
        0.018 * spMid +
        vCushion;
      const openC3 =
        lerp(restCurls[f] * 0.6, -0.065, this.pressDepth) -
        0.014 * spTip -
        vCushion * 0.8;

      const pointC1 = isIndex ? -0.06 : 1.5 + f * 0.04;
      const pointC2 = isIndex ? 0.01 : 1.62 + f * 0.015;
      const pointC3 = isIndex ? 0.01 : 1.23 + f * 0.015;

      const fistC1 = 1.48 + f * 0.025;
      const fistC2 = 1.6;
      const fistC3 = 1.22;

      const clawC1 = 0.2 + f * 0.03;
      const clawC2 = 0.78 + f * 0.04;
      const clawC3 = 0.68 + f * 0.03;

      const c1 =
        openC1 * wOpenPure +
        clawC1 * this.wClaw +
        pointC1 * this.wPoint +
        fistC1 * this.wFist +
        breathFlex;
      const c2 =
        openC2 * wOpenPure +
        clawC2 * this.wClaw +
        pointC2 * this.wPoint +
        fistC2 * this.wFist +
        breathFlex * 0.8;
      const c3 =
        openC3 * wOpenPure +
        clawC3 * this.wClaw +
        pointC3 * this.wPoint +
        fistC3 * this.wFist +
        breathFlex * 0.6;

      const clawAbduct = cfg.clawAbduct + breathAbduct * 1.4;
      const abduct =
        vProx * wOpenPure +
        clawAbduct * this.wClaw +
        (isIndex ? -0.035 : 0.0) * this.wPoint;

      const metaCup =
        (f - 1.2) * 0.036 * (this.wFist + this.wPoint * 0.6 + this.wClaw * 0.35);

      this.setBoneTarget(
        `${cfg.prefix}-metacarpal`,
        -metaCup * 0.5,
        abduct * 0.18,
        metaCup,
        fingerBoneLerp
      );
      this.setBoneTarget(
        `${cfg.prefix}-phalanx-proximal`,
        -c1,
        abduct,
        vRoll,
        fingerBoneLerp
      );
      this.setBoneTarget(
        `${cfg.prefix}-phalanx-intermediate`,
        -c2,
        vIntr,
        vRoll * 0.55,
        fingerBoneLerp
      );
      this.setBoneTarget(
        `${cfg.prefix}-phalanx-distal`,
        -c3,
        vDist,
        0,
        fingerBoneLerp
      );
    }

    // 4. Consistent Large 3D World Scale & Authentic Pitch / Yaw / Roll
    const camZ = this.camera.position.z;
    const visH = 2 * camZ * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const worldPerPx = visH / Math.max(height, 1);

    const targetHandPx = width < 640 ? 295 : width < 1024 ? 355 : 410;
    const baseWorldScale = (targetHandPx * worldPerPx) / 0.205;
    const presenceBoost =
      1 + 0.034 * this.pressDepth + 0.018 * clamp(this.splayBase[2], 0, 1.1);
    const worldScale = baseWorldScale * presenceBoost;
    this.handRoot.scale.setScalar(worldScale);

    // Pitch forward in 3D (+0.14 rad) on press so BOTH full palm center & all 5 fingertip pads meet Z=0 glass evenly
    // while keeping full 3D depth on rounded finger sides, knuckle webs & receding 3D forearm!
    const openPitch = lerp(-0.05, 0.14, this.pressDepth);
    const pressBreathPitch =
      0.015 * Math.sin(elapsed * 1.55) * this.pressDepth * wOpenPure;
    const targetPitch =
      (openPitch + pressBreathPitch) * wOpenPure +
      -0.05 * this.wClaw +
      0.42 * this.wPoint +
      0.08 * this.wFist +
      clamp(-vy * 0.008, -0.16, 0.16) * (1 - this.pressDepth * 0.3);

    // Natural 3D anatomical wrist yaw (-0.065 rad on press) + live 3D parallax sway around planted palm anchor
    const baseOpenYaw =
      (lerp(-0.015, -0.065, this.pressDepth) +
        0.024 * Math.sin(elapsed * 1.85) * this.pressDepth) *
      wOpenPure;
    const targetYaw =
      baseOpenYaw +
      clamp(vx * 0.015, -0.26, 0.26) *
      (1 - this.wPoint * 0.55) *
      (1 - this.pressDepth * 0.28);

    const baseRoll =
      (0.125 + 0.014 * Math.cos(elapsed * 1.45) * this.pressDepth) * wOpenPure +
      0.08 * this.wClaw +
      0.11 * this.wPoint +
      0.05 * this.wFist;
    const velRoll = isSlidingGlass ? 0.015 : this.wPoint > 0.5 ? 0.005 : 0.011;
    const targetRoll = clamp(-vx * velRoll + baseRoll, -0.2, 0.34);

    const pitchAlpha = 1 - Math.exp(-dt * (this.pressDepth > 0.5 ? 14.0 : 10.5));
    const rotAlpha = 1 - Math.exp(-dt * 12.0);
    this.pitchX = lerp(this.pitchX, targetPitch, pitchAlpha);
    this.yawY = lerp(this.yawY, targetYaw, rotAlpha);
    this.rollZ = lerp(this.rollZ, targetRoll, rotAlpha);

    this.handRoot.rotation.set(this.pitchX, this.yawY, this.rollZ, "YXZ");

    // 5. Align Active 3D Anchor with Spring-Followed Cursor
    const glassX = (pointerX - width * 0.5) * worldPerPx;
    const glassY = (height * 0.5 - pointerY) * worldPerPx;

    this.handRoot.position.set(0, 0, 0);
    this.handRoot.updateMatrixWorld(true);

    this.palmCenterMarker.getWorldPosition(this.tmpVecA);
    this.fistCenterMarker.getWorldPosition(this.tmpVecB);

    const indexTipBone = this.bones.get("index-finger-tip");
    if (indexTipBone) {
      indexTipBone.getWorldPosition(this.tmpVecC);
      this.tmpVecC.y -= 5 * worldPerPx;
    } else {
      this.tmpVecC.copy(this.tmpVecA);
    }

    const anchorOffsetX =
      this.tmpVecA.x * wOpenOrClaw +
      this.tmpVecB.x * this.wFist +
      this.tmpVecC.x * this.wPoint;
    const anchorOffsetY =
      this.tmpVecA.y * wOpenOrClaw +
      this.tmpVecB.y * this.wFist +
      this.tmpVecC.y * this.wPoint;
    const anchorOffsetZ =
      this.tmpVecA.z * wOpenOrClaw +
      this.tmpVecB.z * this.wFist +
      this.tmpVecC.z * this.wPoint;

    // Advance +0.0115 * worldScale on press so full palm & fingertip pads flatten onto Z=0 glass (zero gray center hole!)
    // while unclicked state floats at -0.017 * worldScale with crisp frosted dark-charcoal finger separation!
    const desiredAnchorZ =
      (lerp(-0.017, 0.0115, this.pressDepth) * wOpenOrClaw +
        (0.01 + this.fistPunchOffset) * this.wFist +
        0.003 * this.wPoint) *
      worldScale;

    this.handZ = lerp(
      this.handZ,
      desiredAnchorZ - anchorOffsetZ,
      1 - Math.exp(-dt * 18)
    );

    this.handRoot.position.set(
      glassX - anchorOffsetX,
      glassY - anchorOffsetY,
      this.handZ
    );
    this.handRoot.updateMatrixWorld(true);

    // 6. Execute 6-Pass Hybrid Retina-MSAA + Cascaded 2-Stage 3D Depth-of-Field Frosted Diffusion Pipeline
    const normX = clamp(pointerX / Math.max(width, 1), 0, 1);
    const normY = clamp(pointerY / Math.max(height, 1), 0, 1);
    const armShiftX = (0.64 - normX) * 0.145 * worldScale;
    const armRecedeZ =
      (0.016 + 0.024 * this.pressDepth + 0.012 * (1 - normY)) * worldScale;

    this.handMaterial.uniforms.uMaxGlassDepth.value = 0.072 * worldScale;
    this.handMaterial.uniforms.uPressContrast.value = this.pressDepth;
    (this.handMaterial.uniforms.uLightShift.value as THREE.Vector2).set(
      clamp(vx * 0.015, -0.22, 0.22),
      clamp(-vy * 0.015, -0.22, 0.22)
    );
    (this.handMaterial.uniforms.uArmTrajectory.value as THREE.Vector2).set(
      armShiftX,
      armRecedeZ
    );

    const screenScale = width < 640 ? 0.74 : width < 1024 ? 0.88 : 1.0;

    // Pass 1: Render Curved PN-Subdivided 3D Hand + Seamless 3D Forearm into 2x Retina 4x-MSAA rtHandHD
    this.renderer.setRenderTarget(this.rtHandHD);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.camera);

    // Pass 2 & 3 (Stage 1 @ 0.65x): Crisp frosted hand & upper wrist diffusion -> rtBlurH -> rtBlurV
    (this.blurMaterial.uniforms.uSigmaRange.value as THREE.Vector2).set(
      0.65,
      4.2 * screenScale
    );
    (this.blurMaterial.uniforms.uBlurRange.value as THREE.Vector2).set(
      0.0,
      0.5
    );

    this.blurMaterial.uniforms.tInput.value = this.rtHandHD.texture;
    (this.blurMaterial.uniforms.uTexelStep.value as THREE.Vector2).set(
      1 / this.blurWidth,
      0
    );
    this.renderer.setRenderTarget(this.rtBlurH);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    this.blurMaterial.uniforms.tInput.value = this.rtBlurH.texture;
    (this.blurMaterial.uniforms.uTexelStep.value as THREE.Vector2).set(
      0,
      1 / this.blurHeight
    );
    this.renderer.setRenderTarget(this.rtBlurV);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    // Pass 4 & 5 (Stage 2 @ 0.42x): Identity on hand (localBlur <= 0.46), blooms smoothly to ~46 CSS px smoky mist down the forearm!
    (this.blurMaterial.uniforms.uSigmaRange.value as THREE.Vector2).set(
      0.05,
      19.5 * screenScale
    );
    (this.blurMaterial.uniforms.uBlurRange.value as THREE.Vector2).set(
      0.46,
      1.0
    );

    this.blurMaterial.uniforms.tInput.value = this.rtBlurV.texture;
    (this.blurMaterial.uniforms.uTexelStep.value as THREE.Vector2).set(
      1 / this.deepWidth,
      0
    );
    this.renderer.setRenderTarget(this.rtDeepH);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    this.blurMaterial.uniforms.tInput.value = this.rtDeepH.texture;
    (this.blurMaterial.uniforms.uTexelStep.value as THREE.Vector2).set(
      0,
      1 / this.deepHeight
    );
    this.renderer.setRenderTarget(this.rtDeepV);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    // Pass 6: Final Full-Retina HD Composite -> WebGL Canvas
    this.compositeMaterial.uniforms.tSharpHD.value = this.rtHandHD.texture;
    this.compositeMaterial.uniforms.tBlurNear.value = this.rtBlurV.texture;
    this.compositeMaterial.uniforms.tBlurFar.value = this.rtDeepV.texture;
    this.renderer.setRenderTarget(null);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneComposite, this.quadCam);

    return true;
  }

  public dispose(): void {
    this.disposed = true;
    this.rtHandHD.dispose();
    this.rtBlurH.dispose();
    this.rtBlurV.dispose();
    this.rtDeepH.dispose();
    this.rtDeepV.dispose();
    this.handMaterial.dispose();
    this.blurMaterial.dispose();
    this.compositeMaterial.dispose();
    this.renderer.dispose();
  }
}
