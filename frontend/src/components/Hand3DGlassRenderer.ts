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
  phase: number;
  vibeFreqHz: number;
  vibeRipple: number;
}

const FINGER_CONFIGS: FingerDynamicConfig[] = [
  {
    id: "thumb",
    prefix: "thumb",
    restAdduct: -0.025,
    splayAbduct: -0.33,
    clawAbduct: -0.15,
    stiffness: 232,
    damping: 26.0,
    impactKick: 26.8,
    phase: 0.4,
    vibeFreqHz: 6.9,
    vibeRipple: 0.0,
  },
  {
    id: "index",
    prefix: "index-finger",
    restAdduct: -0.035,
    splayAbduct: -0.21,
    clawAbduct: -0.16,
    stiffness: 225,
    damping: 25.4,
    impactKick: 25.8,
    phase: 1.9,
    vibeFreqHz: 7.4,
    vibeRipple: 0.0,
  },
  {
    id: "middle",
    prefix: "middle-finger",
    restAdduct: -0.006,
    splayAbduct: -0.02,
    clawAbduct: -0.02,
    stiffness: 218,
    damping: 24.8,
    impactKick: 24.8,
    phase: 3.5,
    vibeFreqHz: 7.1,
    vibeRipple: -0.32,
  },
  {
    id: "ring",
    prefix: "ring-finger",
    restAdduct: 0.032,
    splayAbduct: 0.16,
    clawAbduct: 0.14,
    stiffness: 210,
    damping: 24.2,
    impactKick: 25.8,
    phase: 5.1,
    vibeFreqHz: 7.6,
    vibeRipple: -0.64,
  },
  {
    id: "pinky",
    prefix: "pinky-finger",
    restAdduct: 0.065,
    splayAbduct: 0.29,
    clawAbduct: 0.27,
    stiffness: 202,
    damping: 23.6,
    impactKick: 27.2,
    phase: 2.7,
    vibeFreqHz: 8.0,
    vibeRipple: -0.96,
  },
];

// Pass 1 (Native 2x Retina + 4x MSAA): Hardware-skinned 3D hand + receding 3D forearm + 3D skin coordinates
const HAND_DEPTH_VERTEX = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>

  attribute float aWristFade;
  attribute float aArmBlurBoost;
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
    float handZone = (1.0 - smoothstep(0.040, 0.072, ym)) * (1.0 - smoothstep(0.05, 0.35, vArmBlurBoost));
    float texStrength = smoothstep(0.12, 0.88, uPressContrast) * handZone;

    float baseDensity = mix(1.0, 0.88, clamp(rawDist * 0.80, 0.0, 1.0));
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

// Pass 2 & 3 (0.65x Diffusion Pyramid): Energy-conserving variable-depth 3D frosted scatter blur
const FROSTED_DIFFUSION_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tInput;
  uniform vec2 uTexelStep;
  uniform float uMaxSigmaPx;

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
    float stepPx = max(0.95, uMaxSigmaPx * 0.12);

    // Evaluate smooth local 3D depth-blur field so all 25 gather taps share one energy-conserving sigma
    vec4 centerSample = texture2D(tInput, vUv);
    float fieldBlurNum = 0.0;
    float fieldBlurDen = 0.0;
    float wideDenom = max(uMaxSigmaPx * uMaxSigmaPx * 0.85, 1.0);

    for (int j = -12; j <= 12; j += 2) {
      float dj = float(j) * stepPx;
      vec4 sj = texture2D(tInput, vUv + uTexelStep * dj);
      if (sj.a > 0.0005) {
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

    float sigma = mix(0.65, uMaxSigmaPx, localBlur);
    float normSum = gaussianNormSum(sigma, stepPx);

    float accumDensity = 0.0;
    float accumBlurWeighted = 0.0;
    float accumWeight = 0.0;

    for (int i = -12; i <= 12; i++) {
      float dPx = float(i) * stepPx;
      vec4 s = texture2D(tInput, vUv + uTexelStep * dPx);
      float w = exp(-0.5 * (dPx * dPx) / (sigma * sigma)) / normSum;

      accumDensity += s.r * w;
      if (s.a > 0.0005) {
        float sb = clamp(s.g / s.a, 0.0, 1.0);
        accumBlurWeighted += sb * s.a * w;
        accumWeight += s.a * w;
      }
    }

    float outDensity = clamp(accumDensity, 0.0, 1.0);
    float outBlur = accumWeight > 0.0005 ? clamp(accumBlurWeighted / accumWeight, 0.0, 1.0) : localBlur;
    gl_FragColor = vec4(outDensity, outBlur * outDensity, 0.0, outDensity);
  }
`;

// Pass 4 (Native 2x Retina Final Composite): Crisp satin glass contact on Z=0 pads with organic 3D volumetric
// depth-of-field roll-off along rounded 3D finger cylinders, knuckle webs, palm thickness & receding 3D forearm
const COMPOSITE_HD_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tSharpHD;
  uniform sampler2D tBlurred;

  varying vec2 vUv;

  void main() {
    vec4 sharp = texture2D(tSharpHD, vUv);
    vec4 blurred = texture2D(tBlurred, vUv);

    float localBlur = sharp.a > 0.02
      ? clamp(sharp.g / sharp.a, 0.0, 1.0)
      : (blurred.a > 0.0005 ? clamp(blurred.g / blurred.a, 0.0, 1.0) : 0.0);

    // Preserves crisp 2x Retina 3D tactile skin texture inside pressed contact regions while
    // blending outer silhouette edges & receding 3D cylindrical sides smoothly into frosted diffusion
    float contactSharpness =
      (1.0 - smoothstep(0.02, 0.28, localBlur)) *
      smoothstep(0.15, 0.88, sharp.a) *
      0.92;

    float richBlurred = clamp(pow(blurred.r, 0.90) * 1.03, 0.0, 1.0);
    float finalAlpha = clamp(mix(richBlurred, sharp.r, contactSharpness), 0.0, 1.0);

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

  // Full 2x Retina 4x-MSAA target + Half-res gap-free diffusion pyramid
  private rtHandHD: THREE.WebGLRenderTarget;
  private rtBlurH: THREE.WebGLRenderTarget;
  private rtBlurV: THREE.WebGLRenderTarget;

  private isReady = false;
  private disposed = false;

  private hdWidth = 1;
  private hdHeight = 1;
  private blurWidth = 1;
  private blurHeight = 1;

  private wPoint = 0;
  private wFist = 0;
  private wClaw = 0;
  private pressDepth = 0;
  private pitchX = -0.12;
  private yawY = 0;
  private rollZ = 0.125;
  private handZ = -0.025;

  private fingerSplay: number[] = [0, 0, 0, 0, 0];
  private fingerSplayVel: number[] = [0, 0, 0, 0, 0];
  private lastImpactCount = 0;
  private impactAge = 10;
  private lastRightImpactCount = 0;
  private rightVibeAge = 10;
  private rightVibeClock = 0;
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

    this.palmCenterMarker = new THREE.Object3D();
    this.palmCenterMarker.position.set(0.014, 0.012, 0.005);
    this.modelOrient.add(this.palmCenterMarker);

    this.fistCenterMarker = new THREE.Object3D();
    this.fistCenterMarker.position.set(0.016, -0.006, 0.006);
    this.modelOrient.add(this.fistCenterMarker);

    this.handMaterial = new THREE.ShaderMaterial({
      vertexShader: HAND_DEPTH_VERTEX,
      fragmentShader: HAND_DEPTH_FRAGMENT,
      uniforms: {
        uMaxGlassDepth: { value: 0.05 },
        uPressContrast: { value: 0.0 },
        uLightShift: { value: new THREE.Vector2(0, 0) },
      },
      transparent: true,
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
        uMaxSigmaPx: { value: 12.0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.compositeMaterial = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: COMPOSITE_HD_FRAGMENT,
      uniforms: {
        tSharpHD: { value: null },
        tBlurred: { value: null },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    this.quadSceneBlur = new THREE.Scene();
    this.quadSceneBlur.add(new THREE.Mesh(quadGeo, this.blurMaterial));

    this.quadSceneComposite = new THREE.Scene();
    this.quadSceneComposite.add(new THREE.Mesh(quadGeo, this.compositeMaterial));

    // Native Retina RenderTarget with 4x WebGL2 Hardware MSAA for razor-sharp HD silhouettes!
    this.rtHandHD = new THREE.WebGLRenderTarget(512, 512, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      samples: 4,
    });

    const blurRtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    };
    this.rtBlurH = new THREE.WebGLRenderTarget(320, 320, blurRtOpts);
    this.rtBlurV = new THREE.WebGLRenderTarget(320, 320, blurRtOpts);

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
    const positions: number[] = new Array(origVertCount * 3);
    const bindYArr: number[] = new Array(origVertCount);
    const bindZArr: number[] = new Array(origVertCount);
    const skinIndices: number[] = new Array(origVertCount * 4);
    const skinWeights: number[] = new Array(origVertCount * 4);
    const fades: number[] = new Array(origVertCount);
    const blurBoosts: number[] = new Array(origVertCount);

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

      // Smooth anatomical wrist bend below the palm heel (y > 0.044) into the receding 3D forearm
      if (y > 0.044) {
        const tCuff = (y - 0.044) / (0.0783 - 0.044);
        x -= 0.022 * Math.pow(tCuff, 1.3);
        z += 0.008 * Math.pow(tCuff, 1.2);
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

      const cuffT = smoothstep(0.046, 0.078, y);
      fades[i] = 1.0 - 0.34 * cuffT;
      blurBoosts[i] = 0.55 * cuffT;
    }

    const origIdxCount = indexAttr.count;
    const indices: number[] = new Array(origIdxCount);
    for (let i = 0; i < origIdxCount; i++) {
      indices[i] = indexAttr.getX(i);
    }

    // Detect open wrist cuff boundary edges (ym > 0.065) and extrude 14 smooth forearm rings
    const edgeCount = new Map<string, number>();
    const directedSet = new Set<string>();
    for (let t = 0; t < origIdxCount; t += 3) {
      const a = indices[t];
      const b = indices[t + 1];
      const c = indices[t + 2];
      const pairs: [number, number][] = [
        [a, b],
        [b, c],
        [c, a],
      ];
      for (const [u, v] of pairs) {
        const minI = u < v ? u : v;
        const maxI = u < v ? v : u;
        const key = `${minI}_${maxI}`;
        edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
        directedSet.add(`${u}_${v}`);
      }
    }

    const wristEdges: [number, number][] = [];
    const wristVertSet = new Set<number>();
    edgeCount.forEach((cnt, key) => {
      if (cnt !== 1) return;
      const [sMin, sMax] = key.split("_");
      const iMin = Number(sMin);
      const iMax = Number(sMax);
      if (positions[iMin * 3 + 1] > 0.065 && positions[iMax * 3 + 1] > 0.065) {
        const u = directedSet.has(`${iMin}_${iMax}`) ? iMin : iMax;
        const v = u === iMin ? iMax : iMin;
        wristEdges.push([u, v]);
        wristVertSet.add(u);
        wristVertSet.add(v);
      }
    });

    const wristVerts = Array.from(wristVertSet);
    if (wristVerts.length > 0 && wristEdges.length > 0) {
      let cx = 0;
      let cz = 0;
      for (const vi of wristVerts) {
        cx += positions[vi * 3];
        cz += positions[vi * 3 + 2];
      }
      cx /= wristVerts.length;
      cz /= wristVerts.length;

      const RINGS = 14;
      const ARM_LEN_Y = 0.185;
      const ARM_RECEDE_X = -0.088;
      const ARM_OFFSET_Z = 0.036;

      const ringMap = new Map<number, number[]>();
      for (const vi of wristVerts) {
        ringMap.set(vi, [vi]);
      }

      let nextVertIdx = origVertCount;
      for (let r = 1; r <= RINGS; r++) {
        const s = r / RINGS;
        const swell = 1.0 + 0.14 * Math.sin(Math.PI * Math.pow(s, 0.85));
        const dy = ARM_LEN_Y * s;
        const dx = ARM_RECEDE_X * Math.pow(s, 1.08);
        const dz = ARM_OFFSET_Z * Math.pow(s, 1.05);

        const fadeVal = 0.66 * Math.pow(1.0 - s, 1.4);
        const blurVal = clamp(0.6 + 0.4 * Math.pow(s, 0.75), 0, 1);

        for (const vi of wristVerts) {
          const x0 = positions[vi * 3];
          const y0 = positions[vi * 3 + 1];
          const z0 = positions[vi * 3 + 2];

          const px = cx + (x0 - cx) * swell + dx;
          const py = y0 + dy;
          const pz = cz + (z0 - cz) * swell + dz;

          positions.push(px, py, pz);
          bindYArr.push(py);
          bindZArr.push(pz);
          skinIndices.push(wristBoneIdx, 0, 0, 0);
          skinWeights.push(1, 0, 0, 0);
          fades.push(fadeVal);
          blurBoosts.push(blurVal);

          ringMap.get(vi)!.push(nextVertIdx);
          nextVertIdx += 1;
        }
      }

      for (const [u, v] of wristEdges) {
        const uRings = ringMap.get(u)!;
        const vRings = ringMap.get(v)!;
        for (let r = 0; r < RINGS; r++) {
          const u0 = uRings[r];
          const u1 = uRings[r + 1];
          const v0 = vRings[r];
          const v1 = vRings[r + 1];
          indices.push(v0, u0, u1);
          indices.push(v0, u1, v1);
        }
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

    // Dedicated 0.65x diffusion pyramid so wide frosted blur has ~1.1px gap-free sampling
    const bw = Math.max(2, Math.floor(width * 0.65));
    const bh = Math.max(2, Math.floor(height * 0.65));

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
      isRightDown,
      isRightActive,
      rightImpactCount,
      inkMode,
    } = input;

    if (leftImpactCount !== this.lastImpactCount) {
      this.lastImpactCount = leftImpactCount;
      this.impactAge = 0;
      for (let i = 0; i < 5; i++) {
        this.fingerSplayVel[i] = FINGER_CONFIGS[i].impactKick;
      }
    } else if (this.impactAge < 1.0) {
      this.impactAge += dt;
    }

    // Trigger supple left-right finger vibration on right-click & start of right-hold
    if (rightImpactCount !== this.lastRightImpactCount) {
      this.lastRightImpactCount = rightImpactCount;
      this.rightVibeAge = 0;
      for (let i = 0; i < 5; i++) {
        this.fingerSplayVel[i] = Math.max(
          this.fingerSplayVel[i],
          FINGER_CONFIGS[i].impactKick * 0.52
        );
      }
    } else if (this.rightVibeAge < 5.0) {
      this.rightVibeAge += dt;
    }
    this.rightVibeClock += dt;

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
      targetSplay = 1;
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
    } else if (isLeftDown || this.impactAge < 0.32) {
      targetPress = 1;
      targetSplay = isLeftDraggingGlass && !inkMode ? 0.72 : 0;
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
      1 - Math.exp(-dt * (targetPress > this.pressDepth ? 21 : 10.5))
    );

    for (let i = 0; i < 5; i++) {
      const cfg = FINGER_CONFIGS[i];
      const disp = this.fingerSplay[i] - targetSplay;
      const accel = -cfg.stiffness * disp - cfg.damping * this.fingerSplayVel[i];
      this.fingerSplayVel[i] += accel * dt;
      this.fingerSplay[i] += this.fingerSplayVel[i] * dt;
      if (this.fingerSplay[i] < -0.03) {
        this.fingerSplay[i] = -0.03;
        if (this.fingerSplayVel[i] < 0) this.fingerSplayVel[i] *= -0.25;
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

    // Supple glass-contact lateral vibration envelope (activates right as fingers touch the Z=0 glass)
    const touchOnset = smoothstep(0.012, 0.052, this.rightVibeAge);
    const touchDecay = Math.exp(-Math.max(0, this.rightVibeAge - 0.03) * 2.55);
    const touchdownVibe = this.rightVibeAge < 1.8 ? touchOnset * touchDecay : 0;
    const slideStickSlip = isRightDown
      ? clamp(Math.hypot(vx, vy) * 0.024, 0, 0.36) +
        0.036 * smoothstep(0.45, 0.95, this.rightVibeAge)
      : 0;
    const rightVibeEnv =
      (touchdownVibe + slideStickSlip) *
      smoothstep(0.16, 0.72, this.pressDepth) *
      wOpenPure;

    // Fast bone response during right-click vibration so ~7.5 Hz multi-joint C/S-curve wave stays supple & crisp
    const fingerBoneLerp =
      rightVibeEnv > 0.004 || isRightActive
        ? 1 - Math.exp(-dt * 58.0)
        : boneLerp;

    // Thumb 3D kinematics + in-plane glass supple lateral wave
    {
      const cfg = FINGER_CONFIGS[0];
      const sp = this.fingerSplay[0];
      const idle = 0.018 * Math.sin(elapsed * 1.55 + cfg.phase) * wOpenOrClaw;

      const th0 =
        Math.PI * 2 * cfg.vibeFreqHz * this.rightVibeClock + cfg.vibeRipple;
      const wMeta = 0.068 * rightVibeEnv * Math.sin(th0 - 0.15);
      const wProx = 0.115 * rightVibeEnv * Math.sin(th0 - 0.78);
      const wDist = 0.155 * rightVibeEnv * Math.sin(th0 - 1.38);

      const metaX =
        0.04 * wOpenPure +
        0.2 * sp -
        0.1 * this.wClaw -
        0.32 * this.wPoint -
        0.48 * this.wFist +
        wMeta;
      const metaY =
        cfg.restAdduct * (1 - clamp(sp, 0, 1)) * wOpenPure +
        cfg.splayAbduct * 0.85 * sp +
        cfg.clawAbduct * this.wClaw +
        0.42 * this.wPoint +
        0.56 * this.wFist +
        idle -
        0.5 * wMeta;
      const metaZ =
        0.24 * sp +
        0.08 * this.wClaw -
        0.3 * this.wPoint -
        0.45 * this.wFist +
        this.slideShear * 0.5;

      const proxX =
        -0.05 * wOpenPure +
        0.08 * sp -
        0.42 * this.wClaw -
        0.52 * this.wPoint -
        0.8 * this.wFist +
        wProx;
      const distX =
        -0.04 * wOpenPure +
        0.05 * sp -
        0.48 * this.wClaw -
        0.55 * this.wPoint -
        0.92 * this.wFist +
        wDist;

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
        -0.5 * wProx,
        0,
        fingerBoneLerp
      );
      this.setBoneTarget(
        "thumb-phalanx-distal",
        distX,
        -0.5 * wDist,
        0,
        fingerBoneLerp
      );
    }

    // Four upper fingers 3D kinematics + multi-joint phase-delayed traveling lateral whip wave
    const restCurls = [0.05, 0.07, 0.09, 0.11];
    for (let f = 0; f < 4; f++) {
      const cfg = FINGER_CONFIGS[f + 1];
      const sp = this.fingerSplay[f + 1];
      const isIndex = f === 0;

      const breathFlex =
        0.03 *
        Math.sin(elapsed * (1.4 + f * 0.27) + cfg.phase) *
        wOpenOrClaw *
        (1 - this.pressDepth * 0.55);
      const breathAbduct =
        0.009 * Math.cos(elapsed * (1.1 + f * 0.22) + cfg.phase) * wOpenOrClaw;

      // Traveling phase-delayed lateral wave from base to fingertip -> supple C/S-curve elasticity ("lentur")
      const th =
        Math.PI * 2 * cfg.vibeFreqHz * this.rightVibeClock + cfg.vibeRipple;
      const vMeta = 0.025 * rightVibeEnv * Math.sin(th);
      const vProx = 0.102 * rightVibeEnv * Math.sin(th - 0.3);
      const vIntr =
        0.138 * rightVibeEnv * Math.sin(th - 0.9) + midWhipDelta * wOpenPure;
      const vDist =
        0.175 * rightVibeEnv * Math.sin(th - 1.5) + tipWhipDelta * wOpenPure;
      const vRoll = 0.075 * rightVibeEnv * Math.sin(th - 0.6);
      const vCushion = 0.03 * rightVibeEnv * Math.cos(th - 0.9);

      // Natural 3D S-curve phalanx arch when pressed: middle joints arch subtly in 3D while distal pads press flat onto Z=0!
      const openC1 = lerp(restCurls[f], -0.03, this.pressDepth) - 0.03 * sp;
      const openC2 =
        lerp(restCurls[f] * 0.8, 0.085, this.pressDepth) -
        0.02 * sp +
        vCushion;
      const openC3 =
        lerp(restCurls[f] * 0.6, -0.065, this.pressDepth) -
        0.015 * sp -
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

      const splayMix = clamp(sp, 0, 1.15);
      const openAbduct =
        lerp(cfg.restAdduct, cfg.splayAbduct, splayMix) +
        this.slideShear +
        breathAbduct +
        vProx;
      const clawAbduct = cfg.clawAbduct + breathAbduct * 1.4;

      const abduct =
        openAbduct * wOpenPure +
        clawAbduct * this.wClaw +
        (isIndex ? -0.035 : 0.0) * this.wPoint;

      const metaCup =
        (f - 1.2) * 0.036 * (this.wFist + this.wPoint * 0.6 + this.wClaw * 0.35);

      this.setBoneTarget(
        `${cfg.prefix}-metacarpal`,
        -metaCup * 0.5,
        abduct * 0.18 + vMeta,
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
        vRoll * 0.6,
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
    const presenceBoost = 1 + 0.025 * clamp(this.fingerSplay[2], 0, 1.1);
    const worldScale = baseWorldScale * presenceBoost;
    this.handRoot.scale.setScalar(worldScale);

    // Pitch forward in 3D (+0.26 rad) on press so BOTH palm & fingertip pads physically meet Z=0 glass
    // while keeping full 3D depth on rounded finger sides, knuckle webs & receding 3D forearm!
    const openPitch = lerp(-0.1, 0.26, this.pressDepth);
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
      (0.125 +
        0.014 * Math.cos(elapsed * 1.45) * this.pressDepth +
        0.012 * rightVibeEnv * Math.sin(this.rightVibeClock * 46.0)) *
        wOpenPure +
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

    // Advance +0.0055 * worldScale on press so palmar & fingertip contact pads flatten onto Z=0 glass
    // while 3D rounded finger sides, knuckle webs, thumb arch & palm volume retain real 3D Z < 0 depth!
    const desiredAnchorZ =
      (lerp(-0.023, 0.0055, this.pressDepth) * wOpenOrClaw +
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

    // 6. Execute 4-Pass Hybrid Retina-MSAA + True 3D Depth-of-Field Frosted Diffusion Pipeline
    this.handMaterial.uniforms.uMaxGlassDepth.value = 0.072 * worldScale;
    this.handMaterial.uniforms.uPressContrast.value = this.pressDepth;
    (this.handMaterial.uniforms.uLightShift.value as THREE.Vector2).set(
      clamp(vx * 0.015, -0.22, 0.22),
      clamp(-vy * 0.015, -0.22, 0.22)
    );

    // Max sigma in 0.65x diffusion pyramid (~12.8px at 0.65x = ~19.7 CSS px = ~39.4 Retina px silky 3D forearm blur!)
    this.blurMaterial.uniforms.uMaxSigmaPx.value = width < 640 ? 9.8 : 12.8;

    // Pass 1: Render 14,100-triangle Curved PN-Subdivided 3D Hand + Palmar Creases into 2x Retina 4x-MSAA rtHandHD
    this.renderer.setRenderTarget(this.rtHandHD);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.camera);

    // Pass 2: Horizontal Frosted Diffusion -> rtBlurH
    this.blurMaterial.uniforms.tInput.value = this.rtHandHD.texture;
    this.blurMaterial.uniforms.uTexelStep.value.set(1 / this.blurWidth, 0);
    this.renderer.setRenderTarget(this.rtBlurH);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    // Pass 3: Vertical Frosted Diffusion -> rtBlurV
    this.blurMaterial.uniforms.tInput.value = this.rtBlurH.texture;
    this.blurMaterial.uniforms.uTexelStep.value.set(0, 1 / this.blurHeight);
    this.renderer.setRenderTarget(this.rtBlurV);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadSceneBlur, this.quadCam);

    // Pass 4: Final Full-Retina HD Composite -> WebGL Canvas
    this.compositeMaterial.uniforms.tSharpHD.value = this.rtHandHD.texture;
    this.compositeMaterial.uniforms.tBlurred.value = this.rtBlurV.texture;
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
    this.handMaterial.dispose();
    this.blurMaterial.dispose();
    this.compositeMaterial.dispose();
    this.renderer.dispose();
  }
}
