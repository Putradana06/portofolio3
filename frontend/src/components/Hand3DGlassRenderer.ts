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
  leftImpactCount: number;
  isRightActive: boolean;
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
  splayAbduct: number; // 3D local-Y abduction angle when fingers spread apart
  stiffness: number;
  damping: number;
  impactKick: number;  // Initial outward velocity impulse when hand slaps/lands on glass
  phase: number;
}

const FINGER_CONFIGS: FingerDynamicConfig[] = [
  {
    id: "thumb",
    prefix: "thumb",
    splayAbduct: -0.34,
    stiffness: 235,
    damping: 26.5,
    impactKick: 26.5,
    phase: 0.4,
  },
  {
    id: "index",
    prefix: "index-finger",
    splayAbduct: -0.26,
    stiffness: 228,
    damping: 25.8,
    impactKick: 25.5,
    phase: 1.9,
  },
  {
    id: "middle",
    prefix: "middle-finger",
    splayAbduct: -0.035,
    stiffness: 222,
    damping: 25.2,
    impactKick: 24.5,
    phase: 3.5,
  },
  {
    id: "ring",
    prefix: "ring-finger",
    splayAbduct: 0.22,
    stiffness: 214,
    damping: 24.6,
    impactKick: 25.5,
    phase: 5.1,
  },
  {
    id: "pinky",
    prefix: "pinky-finger",
    splayAbduct: 0.41,
    stiffness: 206,
    damping: 24.0,
    impactKick: 27.0,
    phase: 2.7,
  },
];

// Pass 1: Hardware-skinned 3D hand shader writing optical density (R) & per-pixel Z-depth blur factor (G)
const HAND_DEPTH_VERTEX = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>

  attribute float aWristFade;
  varying float vWristFade;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vWristFade = aWristFade;
    vec3 objectNormal = vec3(normal);

    #include <skinbase_vertex>
    #include <skinnormal_vertex>

    vec3 transformed = vec3(position);
    #include <skinning_vertex>

    vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);

    // Physical frosted glass pane sits at Z = 0: skin pressing into Z > 0 flattens against the glass!
    if (worldPosition.z > 0.0) {
      worldPosition.z *= 0.08;
    }

    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const HAND_DEPTH_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uMaxGlassDepth;
  uniform float uPressContrast;

  varying float vWristFade;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    if (vWristFade <= 0.002) discard;

    // Real 3D Euclidean distance behind the Z = 0 frosted glass plane
    float distFromGlass = max(0.0, -vWorldPos.z) / max(uMaxGlassDepth, 0.0001);

    // Subtle 3D anatomical surface relief so curled phalanges & thumb folds retain dimensional shading
    vec3 n = normalize(vWorldNormal);
    float facingGlass = clamp(dot(n, vec3(0.0, 0.12, 1.0)), 0.0, 1.0);
    float reliefDepth = distFromGlass + (1.0 - facingGlass) * 0.14 * (1.0 - uPressContrast * 0.45);

    float blurNorm = clamp(pow(clamp(reliefDepth, 0.0, 1.35), 0.82), 0.0, 1.0);

    // Optical transmittance: touching glass = near-solid 1.0 (#000000), receding into mist = softer charcoal
    float baseDensity = mix(1.0, 0.68, clamp(distFromGlass * 0.82, 0.0, 1.0));
    // Subtle crease relief inside curled fist/knuckles
    float reliefShade = mix(0.86, 1.0, facingGlass);
    float density = clamp(baseDensity * mix(reliefShade, 1.0, uPressContrast * 0.65), 0.0, 1.0);

    float alpha = smoothstep(0.0, 1.0, vWristFade);
    gl_FragColor = vec4(density * alpha, blurNorm, 0.0, alpha);
  }
`;

// Pass 2 & 3: Full-screen quad vertex shader
const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Energy-conserving Scatter-PSF variable depth frosted-glass blur (zero halo around sharp Z=0 fingertips!)
const FROSTED_BLUR_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D tInput;
  uniform vec2 uTexelStep;   // (1/w, 0) for Horizontal pass; (0, 1/h) for Vertical pass
  uniform float uMaxSigmaPx; // Max Gaussian sigma in pixels for deepest 3D parts
  uniform float uIsFinalPass;

  varying vec2 vUv;

  float gaussianNormSum(float sigma, float stepScale) {
    // Analytic + discrete correction so small sigmas (< 1.5px) conserve exact 1.0 unity energy
    float s = 1.0;
    for (int i = 1; i <= 12; i++) {
      float x = float(i) * stepScale;
      s += 2.0 * exp(-0.5 * (x * x) / (sigma * sigma));
    }
    return max(s, 0.0001);
  }

  void main() {
    // Step spacing covers up to +-24px at 12 taps per side (25 taps total)
    float stepPx = max(1.0, uMaxSigmaPx * 0.19);
    vec2 stepUv = uTexelStep * stepPx;

    float accumDensity = 0.0;
    float accumBlurWeighted = 0.0;
    float accumWeight = 0.0;

    for (int i = -12; i <= 12; i++) {
      float dPx = float(i) * stepPx;
      vec2 sampleUv = vUv + uTexelStep * dPx;
      vec4 s = texture2D(tInput, sampleUv);

      if (s.r > 0.0005) {
        // Each 3D point scatters light according to its OWN Z-depth behind the frosted glass!
        float sigma = mix(0.85, uMaxSigmaPx, clamp(s.g, 0.0, 1.0));
        float w = exp(-0.5 * (dPx * dPx) / (sigma * sigma)) / gaussianNormSum(sigma, stepPx);
        // Also add subtle 18% internal satin glass bloom halo on pressed contact zones
        float haloSigma = max(sigma, 4.2);
        float wHalo = exp(-0.5 * (dPx * dPx) / (haloSigma * haloSigma)) / gaussianNormSum(haloSigma, stepPx);
        float totalW = mix(w, wHalo, 0.16);

        accumDensity += s.r * totalW;
        accumBlurWeighted += s.g * s.r * totalW;
        accumWeight += s.r * totalW;
      }
    }

    float outDensity = clamp(accumDensity, 0.0, 1.0);
    float outBlur = accumWeight > 0.0005 ? clamp(accumBlurWeighted / accumWeight, 0.0, 1.0) : 0.0;

    if (uIsFinalPass > 0.5) {
      // Output #F2F3F4 difference-source RGB so mix-blend-mode: difference on #ECEEEF renders pure #000000 black!
      gl_FragColor = vec4(vec3(0.949, 0.953, 0.957), outDensity);
    } else {
      gl_FragColor = vec4(outDensity, outBlur, 0.0, outDensity);
    }
  }
`;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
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
  private quadScene: THREE.Scene;
  private quadCam: THREE.OrthographicCamera;

  private rtHand: THREE.WebGLRenderTarget;
  private rtBlurH: THREE.WebGLRenderTarget;

  private isReady = false;
  private disposed = false;

  private rtWidth = 1;
  private rtHeight = 1;

  // Dynamic 3D animation state
  private wPoint = 0;
  private wFist = 0;
  private pressDepth = 0;
  private pitchX = 0.08;
  private yawY = 0;
  private rollZ = -0.05;
  private handZ = -0.055;

  // Per-finger 3D spring splay & left-click landing splay-and-return impulse state
  private fingerSplay: number[] = [0, 0, 0, 0, 0];
  private fingerSplayVel: number[] = [0, 0, 0, 0, 0];
  private lastImpactCount = 0;
  private impactAge = 10;
  private slideShear = 0;

  // Reusable math scratch objects (zero GC allocations per frame)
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

    // Pure proper 3D basis rotation mapping left-hand.glb (+Z->+X_right, -Y->+Y_up, +X->+Z_towards_glass)
    this.modelOrient = new THREE.Group();
    const basisMat = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(1, 0, 0)
    );
    this.modelOrient.quaternion.setFromRotationMatrix(basisMat);
    this.handRoot.add(this.modelOrient);

    // Reference markers in model space for palm center & fist center
    this.palmCenterMarker = new THREE.Object3D();
    this.palmCenterMarker.position.set(0.012, -0.004, 0.004);
    this.modelOrient.add(this.palmCenterMarker);

    this.fistCenterMarker = new THREE.Object3D();
    this.fistCenterMarker.position.set(0.016, -0.008, 0.006);
    this.modelOrient.add(this.fistCenterMarker);

    this.handMaterial = new THREE.ShaderMaterial({
      vertexShader: HAND_DEPTH_VERTEX,
      fragmentShader: HAND_DEPTH_FRAGMENT,
      uniforms: {
        uMaxGlassDepth: { value: 0.05 },
        uPressContrast: { value: 0.0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    this.blurMaterial = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: FROSTED_BLUR_FRAGMENT,
      uniforms: {
        tInput: { value: null },
        uTexelStep: { value: new THREE.Vector2(1 / 512, 0) },
        uMaxSigmaPx: { value: 14.0 },
        uIsFinalPass: { value: 0.0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMesh = new THREE.Mesh(quadGeo, this.blurMaterial);
    this.quadScene.add(quadMesh);

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    };
    this.rtHand = new THREE.WebGLRenderTarget(512, 512, rtOpts);
    this.rtBlurH = new THREE.WebGLRenderTarget(512, 512, {
      ...rtOpts,
      depthBuffer: false,
    });

    this.loadModel();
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

        // Bake smooth anatomical short-wrist alpha fade directly into bind-pose geometry vertices
        const geo = mesh.geometry;
        geo.computeVertexNormals();
        const posAttr = geo.attributes.position;
        const fadeArr = new Float32Array(posAttr.count);
        for (let i = 0; i < posAttr.count; i++) {
          const ym = posAttr.getY(i);
          // Wrist base in left-hand.glb is ym = +0.0783, palm heel starts around ym = +0.040
          const t = clamp((0.076 - ym) / (0.076 - 0.038), 0, 1);
          fadeArr[i] = t * t * (3 - 2 * t);
        }
        geo.setAttribute("aWristFade", new THREE.BufferAttribute(fadeArr, 1));

        // Re-parent flat WebXR bones into true hierarchical 3D finger chains while preserving world bind matrices!
        for (const chain of BONE_CHAINS) {
          for (let i = 1; i < chain.length; i++) {
            const parentBone = this.bones.get(chain[i - 1]);
            const childBone = this.bones.get(chain[i]);
            if (parentBone && childBone) {
              parentBone.attach(childBone);
            }
          }
        }

        // Record post-attach local rest quaternions for every joint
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
    // Render WebGL blur buffer at 1x CSS resolution (up to 1.25x) for silky blur & ultra-low GPU cost
    const renderScale = Math.min(dpr, 1.25);
    const rw = Math.max(2, Math.floor(width * renderScale));
    const rh = Math.max(2, Math.floor(height * renderScale));

    if (rw !== this.rtWidth || rh !== this.rtHeight) {
      this.rtWidth = rw;
      this.rtHeight = rh;
      this.renderer.setSize(rw, rh, false);
      this.rtHand.setSize(rw, rh);
      this.rtBlurH.setSize(rw, rh);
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
      leftImpactCount,
      isRightActive,
    } = input;

    // Trigger brief (~0.30s) outward finger-splay & smooth return-to-origin impulse on left-click landing!
    if (leftImpactCount !== this.lastImpactCount) {
      this.lastImpactCount = leftImpactCount;
      this.impactAge = 0;
      for (let i = 0; i < 5; i++) {
        // Reset & inject calibrated outward velocity impulse so fingers spread to ~78% splay in ~70ms and return smoothly to 0!
        this.fingerSplayVel[i] = FINGER_CONFIGS[i].impactKick;
      }
    } else if (this.impactAge < 1.0) {
      this.impactAge += dt;
    }

    // 1. Determine 3D Pose & Z-Contact Targets
    let targetPoint = 0;
    let targetFist = 0;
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
        targetSplay = 0.22;
      }
    } else if (hoverTarget === "point") {
      targetPoint = 1;
      targetPress = 0;
    } else if (isLeftDown || this.impactAge < 0.32) {
      // Hand stays pressed on glass while targetSplay = 0 so the impact splay rebounds all the way back to original spacing!
      targetPress = 1;
      targetSplay = 0;
    }

    const poseAlpha = 1 - Math.exp(-dt * 15.0);
    this.wPoint = lerp(this.wPoint, targetPoint, poseAlpha);
    this.wFist = lerp(this.wFist, targetFist, poseAlpha);
    this.pressDepth = lerp(
      this.pressDepth,
      targetPress,
      1 - Math.exp(-dt * (targetPress > this.pressDepth ? 22 : 10.5))
    );

    // 2. Integrate 2nd-order biomechanical 3D springs for 5-finger splay & impact return
    for (let i = 0; i < 5; i++) {
      const cfg = FINGER_CONFIGS[i];
      const disp = this.fingerSplay[i] - targetSplay;
      const accel = -cfg.stiffness * disp - cfg.damping * this.fingerSplayVel[i];
      this.fingerSplayVel[i] += accel * dt;
      this.fingerSplay[i] += this.fingerSplayVel[i] * dt;
      // Prevent fingers from crossing inward past natural resting posture on rebound
      if (this.fingerSplay[i] < -0.03) {
        this.fingerSplay[i] = -0.03;
        if (this.fingerSplayVel[i] < 0) this.fingerSplayVel[i] *= -0.25;
      }
    }

    // 3. Right-click palm-slide shear
    const targetShear = isRightActive ? clamp(-vx * 0.005, -0.09, 0.09) : 0;
    this.slideShear = lerp(this.slideShear, targetShear, 1 - Math.exp(-dt * 16));

    // 4. Update all 25 3D Anatomical Hand Joints!
    const boneLerp = 1 - Math.exp(-dt * 17.5);
    const wOpenLike = Math.max(0, 1 - this.wPoint - this.wFist);

    // Thumb 3D kinematics
    {
      const cfg = FINGER_CONFIGS[0];
      const sp = this.fingerSplay[0];
      const idle = 0.018 * Math.sin(elapsed * 1.6 + cfg.phase) * wOpenLike;

      // Open / Splay vs Folded (Pointing) vs Tucked (Fist)
      const metaX =
        0.04 * wOpenLike +
        0.2 * sp -
        0.36 * this.wPoint -
        0.5 * this.wFist;
      const metaY =
        -0.3 * sp +
        0.46 * this.wPoint +
        0.56 * this.wFist +
        idle;
      const metaZ =
        0.25 * sp - 0.36 * this.wPoint - 0.46 * this.wFist + this.slideShear * 0.5;

      const proxX =
        -0.06 * wOpenLike +
        0.09 * sp -
        0.56 * this.wPoint -
        0.8 * this.wFist;
      const distX =
        -0.05 * wOpenLike +
        0.06 * sp -
        0.56 * this.wPoint -
        0.92 * this.wFist;

      this.setBoneTarget("thumb-metacarpal", metaX, metaY, metaZ, boneLerp);
      this.setBoneTarget("thumb-phalanx-proximal", proxX, 0, 0, boneLerp);
      this.setBoneTarget("thumb-phalanx-distal", distX, 0, 0, boneLerp);
    }

    // Four upper fingers (Index, Middle, Ring, Pinky) 3D kinematics
    const restCurls = [0.09, 0.12, 0.15, 0.18];
    for (let f = 0; f < 4; f++) {
      const cfg = FINGER_CONFIGS[f + 1];
      const sp = this.fingerSplay[f + 1];
      const isIndex = f === 0;

      // Living asynchronous 3D idle finger breathing behind frosted glass
      const breathFlex =
        0.032 *
        Math.sin(elapsed * (1.45 + f * 0.28) + cfg.phase) *
        wOpenLike *
        (1 - this.pressDepth * 0.85);
      const breathAbduct =
        0.01 * Math.cos(elapsed * (1.15 + f * 0.23) + cfg.phase) * wOpenLike;

      // Base relaxed open curl flattens out as hand presses onto the Z = 0 glass
      const openCurl = restCurls[f] * (1 - this.pressDepth * 0.88) - 0.04 * sp;

      // Pointing curl: Index extends straight toward button; Middle/Ring/Pinky curl into 3D fist!
      const pointC1 = isIndex ? -0.05 : 1.36 + f * 0.05;
      const pointC2 = isIndex ? 0.02 : 1.56 + f * 0.02;
      const pointC3 = isIndex ? 0.01 : 1.16 + f * 0.02;

      // Full clenched fist curl
      const fistC1 = 1.42 + f * 0.03;
      const fistC2 = 1.57;
      const fistC3 = 1.18;

      const c1 =
        openCurl * wOpenLike +
        pointC1 * this.wPoint +
        fistC1 * this.wFist +
        breathFlex;
      const c2 =
        openCurl * 0.82 * wOpenLike +
        pointC2 * this.wPoint +
        fistC2 * this.wFist +
        breathFlex * 0.8;
      const c3 =
        openCurl * 0.62 * wOpenLike +
        pointC3 * this.wPoint +
        fistC3 * this.wFist +
        breathFlex * 0.6;

      // 3D sideways abduction (splay pulse on landing / right-click hold + slide shear)
      const abduct =
        (cfg.splayAbduct * sp + this.slideShear + breathAbduct) * wOpenLike +
        (isIndex ? -0.03 : 0.0) * this.wPoint;

      // Subtle metacarpal arch cup when clenching fist, flattening when pressing palm
      const metaCup = (f - 1.2) * 0.035 * (this.wFist + this.wPoint * 0.6);

      this.setBoneTarget(
        `${cfg.prefix}-metacarpal`,
        -metaCup * 0.5,
        abduct * 0.18,
        metaCup,
        boneLerp
      );
      this.setBoneTarget(
        `${cfg.prefix}-phalanx-proximal`,
        -c1,
        abduct,
        0,
        boneLerp
      );
      this.setBoneTarget(
        `${cfg.prefix}-phalanx-intermediate`,
        -c2,
        0,
        0,
        boneLerp
      );
      this.setBoneTarget(`${cfg.prefix}-phalanx-distal`, -c3, 0, 0, boneLerp);
    }

    // 5. Compute Consistent Large 3D World Scale & True 3D Orientation (Pitch, Yaw, Roll)
    const camZ = this.camera.position.z;
    const visH = 2 * camZ * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const worldPerPx = visH / Math.max(height, 1);

    const targetHandPx = width < 640 ? 295 : width < 1024 ? 355 : 415;
    // Model height from wrist fade to middle fingertip is ~0.205m
    const baseWorldScale = (targetHandPx * worldPerPx) / 0.205;
    const presenceBoost = 1 + 0.025 * clamp(this.fingerSplay[2], 0, 1.1);
    const worldScale = baseWorldScale * presenceBoost;
    this.handRoot.scale.setScalar(worldScale);

    // 3D Pitch / Yaw / Roll:
    // - In Pointing pose, pitch +23° around X so index fingertip touches Z=0 glass while curled fist tilts back into -Z!
    // - Moving cursor banks the 3D hand naturally in 3D space!
    const targetPitch =
      0.06 * wOpenLike +
      0.4 * this.wPoint +
      0.08 * this.wFist -
      0.05 * this.pressDepth +
      clamp(-vy * 0.008, -0.18, 0.18);
    const targetYaw = clamp(vx * 0.014, -0.28, 0.28) * (1 - this.wPoint * 0.55);
    const baseRoll = this.wPoint > 0.5 ? -0.02 : -0.055;
    const velRoll = isRightActive ? 0.015 : this.wPoint > 0.5 ? 0.005 : 0.011;
    const targetRoll = clamp(-vx * velRoll + baseRoll, -0.25, 0.25);

    const rotAlpha = 1 - Math.exp(-dt * 12);
    this.pitchX = lerp(this.pitchX, targetPitch, rotAlpha);
    this.yawY = lerp(this.yawY, targetYaw, rotAlpha);
    this.rollZ = lerp(this.rollZ, targetRoll, rotAlpha);

    this.handRoot.rotation.set(this.pitchX, this.yawY, this.rollZ, "YXZ");

    // 6. Position 3D Hand in (X, Y, Z) so active 3D Anchor aligns with cursor on Z = 0 Glass!
    const glassX = (pointerX - width * 0.5) * worldPerPx;
    const glassY = (height * 0.5 - pointerY) * worldPerPx;

    // Measure current world offset of palmCenter, fistCenter, and 3D index-finger-tip relative to handRoot
    this.handRoot.position.set(0, 0, 0);
    this.handRoot.updateMatrixWorld(true);

    this.palmCenterMarker.getWorldPosition(this.tmpVecA);
    this.fistCenterMarker.getWorldPosition(this.tmpVecB);

    const indexTipBone = this.bones.get("index-finger-tip");
    if (indexTipBone) {
      indexTipBone.getWorldPosition(this.tmpVecC);
      // Offset slightly (~5px downward onto fingertip pad) so the pad touches the hovered link
      this.tmpVecC.y -= 5 * worldPerPx;
    } else {
      this.tmpVecC.copy(this.tmpVecA);
    }

    const anchorOffsetX =
      this.tmpVecA.x * wOpenLike +
      this.tmpVecB.x * this.wFist +
      this.tmpVecC.x * this.wPoint;
    const anchorOffsetY =
      this.tmpVecA.y * wOpenLike +
      this.tmpVecB.y * this.wFist +
      this.tmpVecC.y * this.wPoint;
    const anchorOffsetZ =
      this.tmpVecA.z * wOpenLike +
      this.tmpVecB.z * this.wFist +
      this.tmpVecC.z * this.wPoint;

    // Desired Z distance of the active anchor relative to the Z = 0 frosted glass plane:
    // - Idle floating: behind glass (-0.044 * worldScale) -> medium-high frosted blur (~12px)
    // - Pressed / Right-click / Fist: pressed slightly into glass (+0.009 * worldScale) -> sharp #000000 contact
    // - Pointing: 3D index fingertip touches glass right at Z = 0.002 * worldScale while pitched fist recedes deep into -Z!
    const desiredAnchorZ =
      lerp(-0.044, 0.01, this.pressDepth) * worldScale * (1 - this.wPoint) +
      0.003 * worldScale * this.wPoint;

    this.handZ = lerp(
      this.handZ,
      desiredAnchorZ - anchorOffsetZ,
      1 - Math.exp(-dt * 15)
    );

    this.handRoot.position.set(
      glassX - anchorOffsetX,
      glassY - anchorOffsetY,
      this.handZ
    );
    this.handRoot.updateMatrixWorld(true);

    // 7. Update Frosted-Glass Shader Uniforms & Execute 3-Pass WebGL Pipeline
    this.handMaterial.uniforms.uMaxGlassDepth.value = 0.095 * worldScale;
    this.handMaterial.uniforms.uPressContrast.value = this.pressDepth;

    const blurScale = this.rtWidth / Math.max(width, 1);
    this.blurMaterial.uniforms.uMaxSigmaPx.value =
      (width < 640 ? 11.5 : 15.0) * blurScale;

    // Pass 1: Render 3D SkinnedMesh depth & density into rtHand
    this.renderer.setRenderTarget(this.rtHand);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.camera);

    // Pass 2: Horizontal Per-Pixel Depth Scatter-PSF Frosted Blur -> rtBlurH
    this.blurMaterial.uniforms.tInput.value = this.rtHand.texture;
    this.blurMaterial.uniforms.uTexelStep.value.set(1 / this.rtWidth, 0);
    this.blurMaterial.uniforms.uIsFinalPass.value = 0.0;
    this.renderer.setRenderTarget(this.rtBlurH);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadScene, this.quadCam);

    // Pass 3: Vertical Per-Pixel Depth Scatter-PSF Frosted Blur -> WebGL Canvas
    this.blurMaterial.uniforms.tInput.value = this.rtBlurH.texture;
    this.blurMaterial.uniforms.uTexelStep.value.set(0, 1 / this.rtHeight);
    this.blurMaterial.uniforms.uIsFinalPass.value = 1.0;
    this.renderer.setRenderTarget(null);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.quadScene, this.quadCam);

    return true;
  }

  public dispose(): void {
    this.disposed = true;
    this.rtHand.dispose();
    this.rtBlurH.dispose();
    this.handMaterial.dispose();
    this.blurMaterial.dispose();
    this.renderer.dispose();
  }
}
