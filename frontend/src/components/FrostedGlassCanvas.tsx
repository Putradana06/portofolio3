"use client";

import React, { useEffect, useRef } from "react";

interface FrostedGlassCanvasProps {
  inkMode: boolean;
  clearSignal: number;
  onInkStamped?: () => void;
}

type FingerKey = "thumb" | "index" | "middle" | "ring" | "pinky";

interface HandAssets {
  rigPalm: HTMLImageElement;
  rigThumb: HTMLImageElement;
  rigIndex: HTMLImageElement;
  rigMiddle: HTMLImageElement;
  rigRing: HTMLImageElement;
  rigPinky: HTMLImageElement;
  fistSil: HTMLImageElement;
  pointNear: HTMLImageElement;
  pointMid: HTMLImageElement;
  pointFar: HTMLImageElement;
  inkPalm: HTMLImageElement;
}

const ASSET_PATHS: Record<keyof HandAssets, string> = {
  rigPalm: "/hands/rig-palm.png",
  rigThumb: "/hands/rig-thumb.png",
  rigIndex: "/hands/rig-index.png",
  rigMiddle: "/hands/rig-middle.png",
  rigRing: "/hands/rig-ring.png",
  rigPinky: "/hands/rig-pinky.png",
  fistSil: "/hands/fist-sil.png",
  pointNear: "/hands/point-near.png",
  pointMid: "/hands/point-mid.png",
  pointFar: "/hands/point-far.png",
  inkPalm: "/hands/ink-palm.png",
};

interface FingerRigConfig {
  key: FingerKey;
  assetKey: keyof HandAssets;
  pivotX: number;
  pivotY: number;
  maxSplayRad: number; // Outward spread angle on right-click palm brace
  stiffness: number;   // Slightly staggered per digit for natural human biomechanics
  damping: number;
  tremorAmpRad: number; // Peak isometric tension micro-tremor amplitude (radians)
  freqSlow: number;     // Irrational harmonic frequencies so fingers never move robotically in sync
  freqMid: number;
  freqFine: number;
  phase: number;
}

const FINGER_RIG: FingerRigConfig[] = [
  {
    key: "thumb",
    assetKey: "rigThumb",
    pivotX: 168,
    pivotY: 310,
    maxSplayRad: (-15.5 * Math.PI) / 180,
    stiffness: 215,
    damping: 19.0,
    tremorAmpRad: (5.6 * Math.PI) / 180,
    freqSlow: 19.4,
    freqMid: 47.5,
    freqFine: 67.2,
    phase: 0.4,
  },
  {
    key: "index",
    assetKey: "rigIndex",
    pivotX: 212,
    pivotY: 224,
    maxSplayRad: (-9.6 * Math.PI) / 180,
    stiffness: 198,
    damping: 18.5,
    tremorAmpRad: (4.8 * Math.PI) / 180,
    freqSlow: 22.1,
    freqMid: 52.3,
    freqFine: 73.8,
    phase: 1.9,
  },
  {
    key: "middle",
    assetKey: "rigMiddle",
    pivotX: 257,
    pivotY: 220,
    maxSplayRad: (-1.1 * Math.PI) / 180,
    stiffness: 186,
    damping: 18.2,
    tremorAmpRad: (4.2 * Math.PI) / 180,
    freqSlow: 17.9,
    freqMid: 44.6,
    freqFine: 64.5,
    phase: 3.5,
  },
  {
    key: "ring",
    assetKey: "rigRing",
    pivotX: 296,
    pivotY: 232,
    maxSplayRad: (8.6 * Math.PI) / 180,
    stiffness: 174,
    damping: 17.8,
    tremorAmpRad: (5.4 * Math.PI) / 180,
    freqSlow: 20.8,
    freqMid: 50.1,
    freqFine: 71.4,
    phase: 5.1,
  },
  {
    key: "pinky",
    assetKey: "rigPinky",
    pivotX: 333,
    pivotY: 250,
    maxSplayRad: (16.0 * Math.PI) / 180,
    stiffness: 162,
    damping: 17.2,
    tremorAmpRad: (6.4 * Math.PI) / 180,
    freqSlow: 23.7,
    freqMid: 55.8,
    freqFine: 78.6,
    phase: 2.7,
  },
];

// Exact anchor coordinates inside 512x512 sprite space
const PALM_ANCHOR = { x: 256, y: 288 };
const FIST_ANCHOR = { x: 258, y: 276 };
const POINT_TIP_ANCHOR = { x: 182, y: 80 };

const PAD = 36;
const OFF_SIZE = 512 + PAD * 2; // 584

const DIFF_INK_COLOR = "#f2f3f4";

interface Bristle {
  offset: number;
  width: number;
  phase: number;
  threshold: number;
}

function createBristleProfile(): Bristle[] {
  const bristles: Bristle[] = [];
  const count = 22;
  for (let i = 0; i < count; i++) {
    const u = (i / (count - 1)) * 2 - 1;
    const edgeDist = Math.abs(u);
    bristles.push({
      offset: u + (Math.random() - 0.5) * 0.08,
      width: (1 - edgeDist * 0.55) * (6 + Math.random() * 11),
      phase: Math.random() * Math.PI * 2,
      threshold: edgeDist > 0.68 ? 0.35 + (edgeDist - 0.68) * 1.3 : 0.04,
    });
  }
  return bristles;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function assembleArticulatedPalm(
  rigCtx: CanvasRenderingContext2D,
  assets: HandAssets,
  fingerSplayFactors: [number, number, number, number, number],
  fingerTremorAngles: [number, number, number, number, number],
  fingerTremorReach: [number, number, number, number, number],
  palmFlatten: number,
  slideShearRad: number,
  slideSquashY: number,
  elapsedSec: number,
  tensionEnvelope: number
): void {
  rigCtx.clearRect(0, 0, 512, 512);
  rigCtx.globalCompositeOperation = "source-over";
  rigCtx.globalAlpha = 1;

  // Visible palm muscle strain pulse under isometric right-click tension
  const palmTremor =
    tensionEnvelope *
    0.011 *
    (0.6 * Math.sin(elapsedSec * 41.0) + 0.4 * Math.cos(elapsedSec * 26.5));

  // Palm subtly flattens & widens as palm braces and slides against the glass
  const psx = 1 + 0.04 * palmFlatten + palmTremor;
  const psy = 1 - 0.012 * palmFlatten + slideSquashY - palmTremor * 0.65;

  rigCtx.save();
  rigCtx.translate(PALM_ANCHOR.x, PALM_ANCHOR.y);
  rigCtx.scale(psx, psy);
  rigCtx.translate(-PALM_ANCHOR.x, -PALM_ANCHOR.y);
  rigCtx.drawImage(assets.rigPalm, 0, 0, 512, 512);
  rigCtx.restore();

  // Draw each of the 5 photographic fingers pivoting smoothly from its circular MCP knuckle joint
  for (let i = 0; i < FINGER_RIG.length; i++) {
    const cfg = FINGER_RIG[i];
    const splayVal = fingerSplayFactors[i];
    const fingerImg = assets[cfg.assetKey];

    // Subtle lateral tendon micro-shiver at the knuckle under strain
    const knuckleJitterX =
      tensionEnvelope *
      1.6 *
      Math.sin(elapsedSec * (cfg.freqMid * 0.85) + cfg.phase);
    const knuckleJitterY =
      tensionEnvelope *
      1.2 *
      Math.cos(elapsedSec * (cfg.freqSlow * 1.4) + cfg.phase);

    // Knuckle pivot shifts subtly with palm flattening so joint stays 100% locked inside palm
    const pxScaled =
      PALM_ANCHOR.x + (cfg.pivotX - PALM_ANCHOR.x) * psx + knuckleJitterX;
    const pyScaled =
      PALM_ANCHOR.y + (cfg.pivotY - PALM_ANCHOR.y) * psy + knuckleJitterY;

    // Gentle living micro-breathing even at rest so the hand never feels frozen or stiff
    const idleBreath =
      0.0075 *
      Math.sin(elapsedSec * (1.7 + i * 0.31) + cfg.phase) *
      (1 - clamp(tensionEnvelope, 0, 1));

    // Thumb opposes lateral shear slightly less than the 4 upper fingers
    const shearWeight = i === 0 ? 0.55 : 1.0;
    const angle =
      cfg.maxSplayRad * splayVal +
      slideShearRad * shearWeight +
      idleBreath +
      fingerTremorAngles[i];
    const fingerReach = 1 + 0.026 * splayVal + fingerTremorReach[i];

    rigCtx.save();
    rigCtx.translate(pxScaled, pyScaled);
    rigCtx.rotate(angle);
    rigCtx.scale(fingerReach, fingerReach);
    rigCtx.translate(-cfg.pivotX, -cfg.pivotY);
    rigCtx.drawImage(fingerImg, 0, 0, 512, 512);
    rigCtx.restore();
  }
}

function stampVariedErodedHandprint(
  inkCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  inkSprite: HTMLImageElement,
  x: number,
  y: number,
  baseScale: number
): void {
  scratchCtx.clearRect(0, 0, 512, 512);
  scratchCtx.globalCompositeOperation = "source-over";
  scratchCtx.globalAlpha = 1;
  scratchCtx.drawImage(inkSprite, 0, 0, 512, 512);

  scratchCtx.globalCompositeOperation = "destination-out";
  scratchCtx.fillStyle = "#000000";

  const edgeTears = 20 + Math.floor(Math.random() * 14);
  for (let i = 0; i < edgeTears; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 128 + Math.random() * 92;
    const tx = 248 + Math.cos(ang) * dist * 0.85;
    const ty = 252 + Math.sin(ang) * dist * 1.05;
    const rx = 1.6 + Math.random() * 3.8;
    const ry = 8 + Math.random() * 22;
    scratchCtx.save();
    scratchCtx.translate(tx, ty);
    scratchCtx.rotate(ang + (Math.random() - 0.5) * 0.45);
    scratchCtx.globalAlpha = 0.65 + Math.random() * 0.35;
    scratchCtx.beginPath();
    scratchCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    scratchCtx.fill();
    scratchCtx.restore();
  }

  const scratchClusters = 2 + Math.floor(Math.random() * 2);
  for (let c = 0; c < scratchClusters; c++) {
    const cx = 185 + Math.random() * 135;
    const cy = 155 + Math.random() * 200;
    const clusterAngle = (Math.random() - 0.5) * 1.2;
    for (let s = 0; s < 9; s++) {
      scratchCtx.save();
      scratchCtx.translate(
        cx + (Math.random() - 0.5) * 34,
        cy + (Math.random() - 0.5) * 34
      );
      scratchCtx.rotate(clusterAngle);
      scratchCtx.globalAlpha = 0.45 + Math.random() * 0.45;
      scratchCtx.beginPath();
      scratchCtx.ellipse(
        0,
        0,
        1.0 + Math.random() * 2.0,
        6 + Math.random() * 15,
        0,
        0,
        Math.PI * 2
      );
      scratchCtx.fill();
      scratchCtx.restore();
    }
  }

  const poreCount = 48 + Math.floor(Math.random() * 36);
  scratchCtx.globalAlpha = 0.92;
  for (let p = 0; p < poreCount; p++) {
    const px = 140 + Math.random() * 225;
    const py = 110 + Math.random() * 285;
    const pr = 0.7 + Math.random() * 1.65;
    scratchCtx.beginPath();
    scratchCtx.arc(px, py, pr, 0, Math.PI * 2);
    scratchCtx.fill();
  }

  scratchCtx.globalCompositeOperation = "source-over";
  scratchCtx.fillStyle = DIFF_INK_COLOR;
  scratchCtx.globalAlpha = 0.96;
  const blotches = 10 + Math.floor(Math.random() * 8);
  for (let b = 0; b < blotches; b++) {
    const ang = -Math.PI * 0.95 + Math.random() * Math.PI * 1.9;
    const rad = 95 + Math.random() * 72;
    const bx = 248 + Math.cos(ang) * rad * 0.82;
    const by = 265 + Math.sin(ang) * rad * 0.95;
    scratchCtx.save();
    scratchCtx.translate(bx, by);
    scratchCtx.rotate(Math.random() * Math.PI);
    scratchCtx.beginPath();
    scratchCtx.ellipse(
      0,
      0,
      2.5 + Math.random() * 6.0,
      1.8 + Math.random() * 4.2,
      0,
      0,
      Math.PI * 2
    );
    scratchCtx.fill();
    scratchCtx.restore();
  }

  const randDeg = (Math.random() * 50 - 25) * (Math.PI / 180);
  const randScale = baseScale * (0.88 + Math.random() * 0.24);

  inkCtx.save();
  inkCtx.globalCompositeOperation = "source-over";
  inkCtx.globalAlpha = 1;
  inkCtx.translate(x, y);
  inkCtx.rotate(randDeg);
  inkCtx.scale(randScale, randScale);
  inkCtx.drawImage(scratchCanvas, -PALM_ANCHOR.x, -PALM_ANCHOR.y, 512, 512);
  inkCtx.restore();
}

function paintDryBrushSmearSegment(
  inkCtx: CanvasRenderingContext2D,
  bristles: Bristle[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  baseScale: number,
  strokeDistAcc: number
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 1.5) return strokeDistAcc;

  const angle = Math.atan2(dy, dx);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);

  const halfSpan = 58 * baseScale;
  const speedFactor = Math.min(1, segLen / 42);
  const stepSize = 3.5;
  const steps = Math.max(1, Math.ceil(segLen / stepSize));

  inkCtx.save();
  inkCtx.fillStyle = DIFF_INK_COLOR;
  inkCtx.strokeStyle = DIFF_INK_COLOR;
  inkCtx.lineCap = "round";

  let distCursor = strokeDistAcc;

  for (let s = 0; s < steps; s++) {
    const t0 = s / steps;
    const t1 = (s + 1) / steps;
    const sx0 = lerp(x0, x1, t0);
    const sy0 = lerp(y0, y1, t0);
    const sx1 = lerp(x0, x1, t1);
    const sy1 = lerp(y0, y1, t1);
    distCursor += segLen / steps;

    for (let b = 0; b < bristles.length; b++) {
      const br = bristles[b];
      const wave =
        0.5 +
        0.5 *
          Math.sin(distCursor * 0.045 + br.phase) *
          Math.cos(distCursor * 0.019 - br.phase * 0.7);
      const cutoff = br.threshold + speedFactor * 0.18 * Math.abs(br.offset);
      if (wave < cutoff) continue;

      const jitterLat = (Math.random() - 0.5) * 3.2 * baseScale;
      const lat = br.offset * halfSpan + jitterLat;
      const bx0 = sx0 + nx * lat;
      const by0 = sy0 + ny * lat;
      const bx1 = sx1 + nx * lat;
      const by1 = sy1 + ny * lat;

      inkCtx.globalCompositeOperation = "source-over";
      inkCtx.globalAlpha = 0.94 + Math.random() * 0.06;
      inkCtx.lineWidth = br.width * baseScale * (0.78 + wave * 0.42);
      inkCtx.beginPath();
      inkCtx.moveTo(bx0, by0);
      inkCtx.lineTo(bx1, by1);
      inkCtx.stroke();
    }

    if (Math.random() < 0.65) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const edgeLat = side * halfSpan * (0.78 + Math.random() * 0.34);
      const ex = sx1 + nx * edgeLat;
      const ey = sy1 + ny * edgeLat;
      inkCtx.globalCompositeOperation = "source-over";
      inkCtx.globalAlpha = 0.92;
      inkCtx.save();
      inkCtx.translate(ex, ey);
      inkCtx.rotate(angle + (Math.random() - 0.5) * 0.5);
      inkCtx.beginPath();
      inkCtx.ellipse(
        0,
        0,
        (4 + Math.random() * 9) * baseScale,
        (1.6 + Math.random() * 3.8) * baseScale,
        0,
        0,
        Math.PI * 2
      );
      inkCtx.fill();
      inkCtx.restore();
    }

    if (Math.random() < 0.42) {
      const px = sx1 + nx * ((Math.random() - 0.5) * halfSpan * 1.4);
      const py = sy1 + ny * ((Math.random() - 0.5) * halfSpan * 1.4);
      inkCtx.globalCompositeOperation = "destination-out";
      inkCtx.globalAlpha = 0.85;
      inkCtx.beginPath();
      inkCtx.arc(px, py, (0.8 + Math.random() * 1.9) * baseScale, 0, Math.PI * 2);
      inkCtx.fill();
    }
  }

  inkCtx.restore();
  return distCursor;
}

export default function FrostedGlassCanvas({
  inkMode,
  clearSignal,
  onInkStamped,
}: FrostedGlassCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorDotRef = useRef<HTMLDivElement | null>(null);

  const inkModeRef = useRef(inkMode);
  const onInkStampedRef = useRef(onInkStamped);
  const clearFadeRef = useRef(0);

  useEffect(() => {
    inkModeRef.current = inkMode;
  }, [inkMode]);

  useEffect(() => {
    onInkStampedRef.current = onInkStamped;
  }, [onInkStamped]);

  useEffect(() => {
    if (clearSignal === 0) return;
    clearFadeRef.current = 1;
  }, [clearSignal]);

  useEffect(() => {
    const container = containerRef.current;
    const displayCanvas = displayCanvasRef.current;
    if (!container || !displayCanvas) return;

    const displayCtx = displayCanvas.getContext("2d");
    if (!displayCtx) return;

    const inkBuffer = document.createElement("canvas");
    const inkCtx = inkBuffer.getContext("2d");

    const stampScratch = document.createElement("canvas");
    stampScratch.width = 512;
    stampScratch.height = 512;
    const stampScratchCtx = stampScratch.getContext("2d");

    // 512x512 seamless articulated 6-part hand assembly buffer (before blur!)
    const rigCanvas = document.createElement("canvas");
    rigCanvas.width = 512;
    rigCanvas.height = 512;
    const rigCtx = rigCanvas.getContext("2d");

    // Offscreen blur buffers
    const palmOff = document.createElement("canvas");
    palmOff.width = OFF_SIZE;
    palmOff.height = OFF_SIZE;
    const palmOffCtx = palmOff.getContext("2d");

    const fistOff = document.createElement("canvas");
    fistOff.width = OFF_SIZE;
    fistOff.height = OFF_SIZE;
    const fistOffCtx = fistOff.getContext("2d");

    const pointOff = document.createElement("canvas");
    pointOff.width = OFF_SIZE;
    pointOff.height = OFF_SIZE;
    const pointOffCtx = pointOff.getContext("2d");

    if (
      !inkCtx ||
      !stampScratchCtx ||
      !rigCtx ||
      !palmOffCtx ||
      !fistOffCtx ||
      !pointOffCtx
    ) {
      return;
    }

    let isLoaded = false;
    const loadedMap: Partial<HandAssets> = {};
    const keys = Object.keys(ASSET_PATHS) as (keyof HandAssets)[];
    let loadedCount = 0;

    keys.forEach((key) => {
      const img = new Image();
      img.decoding = "async";
      img.src = ASSET_PATHS[key];
      img.onload = () => {
        loadedMap[key] = img;
        loadedCount += 1;
        if (loadedCount === keys.length) {
          isLoaded = true;
        }
      };
    });

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvases = () => {
      const nextW = container.clientWidth;
      const nextH = container.clientHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      let snapshot: HTMLCanvasElement | null = null;
      if (inkBuffer.width > 0 && inkBuffer.height > 0) {
        snapshot = document.createElement("canvas");
        snapshot.width = inkBuffer.width;
        snapshot.height = inkBuffer.height;
        snapshot.getContext("2d")?.drawImage(inkBuffer, 0, 0);
      }

      const prevDpr = dpr;
      width = nextW;
      height = nextH;
      dpr = nextDpr;

      inkBuffer.width = Math.floor(width * dpr);
      inkBuffer.height = Math.floor(height * dpr);
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (snapshot) {
        inkCtx.drawImage(
          snapshot,
          0,
          0,
          snapshot.width / prevDpr,
          snapshot.height / prevDpr
        );
      }

      displayCanvas.width = Math.floor(width * dpr);
      displayCanvas.height = Math.floor(height * dpr);
      displayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvases();
    const ro = new ResizeObserver(resizeCanvases);
    ro.observe(container);

    const getHandScale = () => {
      if (width < 640) return 0.86;
      if (width < 1024) return 1.06;
      return 1.24;
    };

    const state = {
      hasPointer: false,
      rawX: width * 0.4,
      rawY: height * 0.46,
      x: width * 0.4,
      y: height * 0.46,
      vx: 0,
      vy: 0,
      rotation: -0.055,
      isLeftDown: false,
      isRightDown: false,
      rightLastClientY: 0,
      hoverTarget: "none" as "none" | "point" | "danger",
      // Ink drag-smear tracking
      isSmearing: false,
      smearLastX: 0,
      smearLastY: 0,
      smearDistAcc: 0,
      bristles: createBristleProfile(),
      // Pose group crossfade weights: Palm (Idle/Press/Right-Slide), Pointing, Fist
      wPalm: 1,
      wPoint: 0,
      wFist: 0,
      // Continuous optical glass contact depth (0 = floating 12px blur, 1 = pressed 1.4px blur #000000)
      contactDepth: 0,
      // Per-finger spring state for silky natural right-click splay & release
      fingerSplay: [0, 0, 0, 0, 0] as [number, number, number, number, number],
      fingerVel: [0, 0, 0, 0, 0] as [number, number, number, number, number],
      fingerTremorAngle: [0, 0, 0, 0, 0] as [
        number,
        number,
        number,
        number,
        number,
      ],
      fingerTremorReach: [0, 0, 0, 0, 0] as [
        number,
        number,
        number,
        number,
        number,
      ],
      palmFlatten: 0,
      palmFlattenVel: 0,
      // Tactile glass-friction shear & isometric muscle-tension envelope on right-click
      slideShear: 0,
      slideSquashY: 0,
      tensionEnvelope: 0,
      rightHoldDuration: 0,
      // Sustain timer so quick right-clicks & laptop 2-finger touchpad taps play the full splay + tremor!
      rightSustainTimer: 0,
    };

    const classifyTarget = (target: EventTarget | null): "none" | "point" | "danger" => {
      if (!(target instanceof Element)) return "none";
      if (target.closest("[data-hand-target='danger']")) return "danger";
      if (target.closest("a, button, [data-hand-target='point']")) return "point";
      return "none";
    };

    const isInsideContainer = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      return (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      );
    };

    // Prevent browser context menu inside the glass section AND guarantee right-click splay+tremor triggers even on instant touchpad two-finger taps!
    const handleContextMenu = (e: MouseEvent) => {
      if (isInsideContainer(e.clientX, e.clientY)) {
        e.preventDefault();
        const rect = container.getBoundingClientRect();
        state.hasPointer = true;
        state.rawX = e.clientX - rect.left;
        state.rawY = e.clientY - rect.top;
        state.rightSustainTimer = Math.max(state.rightSustainTimer, 0.95);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      // Safety sync in case mouse button was released outside window
      if (state.isRightDown && (e.buttons & 2) === 0) {
        state.isRightDown = false;
      }
      if (state.isLeftDown && (e.buttons & 1) === 0) {
        state.isLeftDown = false;
        state.isSmearing = false;
      }

      // Physical palm-drag vertical scroll when sliding with right-click held
      if (state.isRightDown) {
        const deltaClientY = e.clientY - state.rightLastClientY;
        state.rightLastClientY = e.clientY;
        if (Math.abs(deltaClientY) > 0.5) {
          window.scrollBy({ top: -deltaClientY * 0.9, behavior: "auto" });
        }
      }

      state.hasPointer = true;
      state.rawX = localX;
      state.rawY = localY;
      state.hoverTarget = classifyTarget(e.target);

      if (cursorDotRef.current) {
        const inside =
          localX >= 0 && localX <= rect.width && localY >= 0 && localY <= rect.height;
        cursorDotRef.current.style.opacity = inside ? "1" : "0";
        cursorDotRef.current.style.transform = `translate3d(${localX}px, ${localY}px, 0)`;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      if (localX < 0 || localX > rect.width || localY < 0 || localY > rect.height) {
        return;
      }

      state.hasPointer = true;
      state.rawX = localX;
      state.rawY = localY;
      state.hoverTarget = classifyTarget(e.target);

      // Right-click (button === 2): triggers splayed palm brace, finger tremor & glass-sliding gesture
      if (e.button === 2) {
        state.isRightDown = true;
        state.rightHoldDuration = 0;
        state.rightSustainTimer = 0.95;
        state.rightLastClientY = e.clientY;
        return;
      }

      if (e.button !== 0) return;
      state.isLeftDown = true;

      const el = e.target instanceof Element ? e.target : null;
      const skipStamp = Boolean(el?.closest("[data-no-stamp='true']"));

      if (inkModeRef.current && !skipStamp && isLoaded) {
        clearFadeRef.current = 0;
        stampVariedErodedHandprint(
          inkCtx,
          stampScratch,
          stampScratchCtx,
          (loadedMap as HandAssets).inkPalm,
          localX,
          localY,
          getHandScale()
        );
        state.isSmearing = true;
        state.smearLastX = localX;
        state.smearLastY = localY;
        state.smearDistAcc = 0;
        state.bristles = createBristleProfile();
        onInkStampedRef.current?.();
      } else {
        state.isSmearing = false;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        state.isRightDown = false;
      } else if (e.button === 0) {
        state.isLeftDown = false;
        state.isSmearing = false;
      } else {
        state.isLeftDown = false;
        state.isRightDown = false;
        state.isSmearing = false;
      }
    };

    const handleWindowBlur = () => {
      state.isLeftDown = false;
      state.isRightDown = false;
      state.isSmearing = false;
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handleWindowBlur);
    window.addEventListener("blur", handleWindowBlur);

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const tick = (now: number) => {
      // Sub-step dt clamp so spring integration stays rock-solid even after tab switches
      const dt = Math.min(0.032, Math.max(0.001, (now - prevTime) * 0.001));
      prevTime = now;
      const elapsed = (now - startTime) * 0.001;

      if (!state.hasPointer) {
        state.rawX = width * 0.4 + Math.sin(elapsed * 0.6) * 26;
        state.rawY = height * 0.47 + Math.cos(elapsed * 0.44) * 15;
      }

      // 1. Left-drag ink smear
      if (state.isLeftDown && state.isSmearing && inkModeRef.current) {
        const moved = Math.hypot(
          state.rawX - state.smearLastX,
          state.rawY - state.smearLastY
        );
        if (moved >= 2.5) {
          state.smearDistAcc = paintDryBrushSmearSegment(
            inkCtx,
            state.bristles,
            state.smearLastX,
            state.smearLastY,
            state.rawX,
            state.rawY,
            getHandScale(),
            state.smearDistAcc
          );
          state.smearLastX = state.rawX;
          state.smearLastY = state.rawY;
          onInkStampedRef.current?.();
        }
      }

      // 2. Smooth animated clear when "BERSIHKAN KACA" is clicked
      if (clearFadeRef.current > 0) {
        inkCtx.save();
        inkCtx.globalCompositeOperation = "destination-out";
        inkCtx.fillStyle = "rgba(0, 0, 0, 0.24)";
        inkCtx.fillRect(0, 0, width, height);
        inkCtx.restore();
        clearFadeRef.current -= dt * 4.2;
        if (clearFadeRef.current <= 0) {
          clearFadeRef.current = 0;
          inkCtx.clearRect(0, 0, width, height);
        }
      }

      // 3. Track right-click active window (sustains ~0.95s on quick click/touchpad tap, or indefinitely while held)
      if (state.isRightDown) {
        state.rightSustainTimer = Math.max(state.rightSustainTimer, 0.32);
      } else if (state.rightSustainTimer > 0) {
        state.rightSustainTimer = Math.max(0, state.rightSustainTimer - dt);
      }
      const isRightActive = state.isRightDown || state.rightSustainTimer > 0;

      // Cursor easing: slightly more viscous tactile glass-friction feel during right-click palm slide
      const baseEase = isRightActive ? 0.12 : 0.155;
      const easePos = 1 - Math.pow(1 - baseEase, dt * 60);
      const prevX = state.x;
      const prevY = state.y;
      state.x = lerp(state.x, state.rawX, easePos);
      state.y = lerp(state.y, state.rawY, easePos);
      state.vx = lerp(state.vx, state.x - prevX, 0.24);
      state.vy = lerp(state.vy, state.y - prevY, 0.24);

      // 4. Tactile palm-slide wrist lean & finger skin-friction micro-flex
      const isRightSliding = isRightActive;
      const targetShear = isRightSliding
        ? clamp(-state.vx * 0.0045, -0.08, 0.08)
        : 0;
      const targetSquashY = isRightSliding
        ? clamp(state.vy * 0.0015, -0.024, 0.024)
        : 0;
      state.slideShear = lerp(state.slideShear, targetShear, 1 - Math.exp(-dt * 16));
      state.slideSquashY = lerp(
        state.slideSquashY,
        targetSquashY,
        1 - Math.exp(-dt * 16)
      );

      const baseTilt =
        !isRightSliding && state.hoverTarget === "point" ? -0.02 : -0.055;
      const velTiltFactor = isRightSliding
        ? 0.015
        : state.hoverTarget === "point"
          ? 0.005
          : 0.011;
      const desiredRot = clamp(state.vx * velTiltFactor + baseTilt, -0.26, 0.26);
      state.rotation = lerp(state.rotation, desiredRot, 1 - Math.exp(-dt * 10));

      // 5. Pose & Finger-Splay State Machine:
      // Right-click overrides hover into full splayed Open Palm sliding across the glass!
      let tPalm = 0;
      let tPoint = 0;
      let tFist = 0;
      let targetContact = 0; // 0 = floating 12px blur, 1 = pressed sharp 1.4px #000000
      let targetSplay = 0;   // 0 = relaxed open fingers, 1 = splayed palm-slide spread

      if (isRightActive) {
        tPalm = 1;
        targetContact = 1;
        targetSplay = 1;
      } else if (state.hoverTarget === "danger") {
        if (state.isLeftDown) {
          tFist = 1;
          targetContact = 1;
          targetSplay = 0;
        } else {
          tPalm = 1;
          targetContact = 1;
          targetSplay = 0.32;
        }
      } else if (state.hoverTarget === "point") {
        tPoint = 1;
        targetContact = 0;
        targetSplay = 0;
      } else if (state.isLeftDown) {
        tPalm = 1;
        targetContact = 1;
        targetSplay = 0.28;
      } else {
        tPalm = 1;
        targetContact = 0;
        targetSplay = 0;
      }

      const fadeAlpha = 1 - Math.exp(-dt * 14.5);
      state.wPalm = lerp(state.wPalm, tPalm, fadeAlpha);
      state.wPoint = lerp(state.wPoint, tPoint, fadeAlpha);
      state.wFist = lerp(state.wFist, tFist, fadeAlpha);

      // Smooth optical focus pull as palm approaches/leaves the frosted glass
      const contactAlpha = 1 - Math.exp(-dt * (targetContact > state.contactDepth ? 15 : 10.5));
      state.contactDepth = lerp(state.contactDepth, targetContact, contactAlpha);

      // Integrate 2nd-order biomechanical springs for each of the 5 fingers + palm flatten
      for (let i = 0; i < 5; i++) {
        const cfg = FINGER_RIG[i];
        const disp = state.fingerSplay[i] - targetSplay;
        const accel = -cfg.stiffness * disp - cfg.damping * state.fingerVel[i];
        state.fingerVel[i] += accel * dt;
        state.fingerSplay[i] += state.fingerVel[i] * dt;
      }
      const pAccel =
        -185 * (state.palmFlatten - targetSplay) - 21 * state.palmFlattenVel;
      state.palmFlattenVel += pAccel * dt;
      state.palmFlatten += state.palmFlattenVel * dt;

      // Smooth muscle-tension tremor envelope: fast onset so quiver is immediately visible on right-click!
      if (isRightActive) {
        state.rightHoldDuration += dt;
      } else {
        state.rightHoldDuration = 0;
      }
      const slideSpeed = Math.hypot(state.vx, state.vy);
      const initialEffortBoost =
        isRightActive && state.rightHoldDuration < 0.65
          ? 0.28 * (1 - state.rightHoldDuration / 0.65)
          : 0;
      const stickSlipBoost = isRightActive
        ? Math.min(0.35, slideSpeed * 0.016)
        : 0;
      const targetTension = isRightActive
        ? 1 + initialEffortBoost + stickSlipBoost
        : 0;
      state.tensionEnvelope = lerp(
        state.tensionEnvelope,
        targetTension,
        1 - Math.exp(-dt * (isRightActive ? 22 : 11))
      );

      // Compute organically damped per-finger muscle strain tremor (clearly visible, smooth inertia, never stiff!)
      const tremorSmooth = 1 - Math.exp(-dt * 34);
      for (let i = 0; i < 5; i++) {
        const cfg = FINGER_RIG[i];
        const fm = 0.75 * Math.sin(elapsed * (6.1 + i * 0.57) + cfg.phase);
        const wSlow = Math.sin(elapsed * cfg.freqSlow + cfg.phase);
        const wMid = Math.sin(elapsed * cfg.freqMid + cfg.phase * 1.7 + fm);
        const wFine = Math.sin(
          elapsed * cfg.freqFine + cfg.phase * 2.3 - fm * 0.85
        );
        // Organic intermittent muscle-fiber micro-bursts so motion feels alive rather than metronomic
        const burst =
          0.88 +
          0.26 *
            Math.sin(elapsed * (4.2 + i * 0.63) + cfg.phase) *
            Math.cos(elapsed * (2.7 - i * 0.29));

        const activeStrain = state.tensionEnvelope * burst;
        const targetAngleTremor =
          cfg.tremorAmpRad *
          activeStrain *
          (0.32 * wSlow + 0.62 * wMid + 0.46 * wFine);
        const targetReachTremor =
          0.024 * activeStrain * (0.65 * wMid + 0.35 * wSlow);

        state.fingerTremorAngle[i] = lerp(
          state.fingerTremorAngle[i],
          targetAngleTremor,
          tremorSmooth
        );
        state.fingerTremorReach[i] = lerp(
          state.fingerTremorReach[i],
          targetReachTremor,
          tremorSmooth
        );
      }

      // 6. Render unified mix-blend-mode: difference displayCanvas
      displayCtx.clearRect(0, 0, width, height);
      displayCtx.globalCompositeOperation = "source-over";
      displayCtx.globalAlpha = 1;
      displayCtx.drawImage(inkBuffer, 0, 0, width, height);

      if (isLoaded) {
        const assets = loadedMap as HandAssets;
        const baseScale = getHandScale();

        // A. Articulated Open / Splayed / Sliding Palm
        if (state.wPalm > 0.008) {
          assembleArticulatedPalm(
            rigCtx,
            assets,
            state.fingerSplay,
            state.fingerTremorAngle,
            state.fingerTremorReach,
            clamp(state.palmFlatten, -0.05, 1.15),
            state.slideShear,
            state.slideSquashY,
            elapsed,
            state.tensionEnvelope
          );

          palmOffCtx.clearRect(0, 0, OFF_SIZE, OFF_SIZE);

          const c = clamp(state.contactDepth, 0, 1);
          const dynamicBlur = lerp(12.0, 1.4, c);
          const dynamicOpacity = lerp(0.76, 0.99, c) * state.wPalm;

          // Subtle outer frosted pressure halo when pressed close to glass
          if (c > 0.05) {
            palmOffCtx.filter = "blur(6px)";
            palmOffCtx.globalAlpha = 0.28 * c * state.wPalm;
            palmOffCtx.drawImage(rigCanvas, PAD, PAD, 512, 512);
          }

          palmOffCtx.filter = `blur(${dynamicBlur.toFixed(2)}px)`;
          palmOffCtx.globalAlpha = dynamicOpacity;
          palmOffCtx.drawImage(rigCanvas, PAD, PAD, 512, 512);

          palmOffCtx.filter = "none";
          palmOffCtx.globalAlpha = 1;

          // Slight +2.5% tactile presence expansion + subtle connected wrist/palm strain quiver
          const palmScale = baseScale * (1 + 0.025 * clamp(state.palmFlatten, 0, 1.1));
          const palmJitterX =
            state.tensionEnvelope *
            1.65 *
            (0.6 * Math.sin(elapsed * 42.3) + 0.4 * Math.sin(elapsed * 27.1 + 1.1));
          const palmJitterY =
            state.tensionEnvelope *
            1.35 *
            (0.6 * Math.cos(elapsed * 38.7 + 0.7) + 0.4 * Math.sin(elapsed * 23.9));
          const wristStrainRot =
            state.tensionEnvelope *
            0.0085 *
            Math.sin(elapsed * 34.5 + 0.4 * Math.sin(elapsed * 6.2));

          displayCtx.save();
          displayCtx.translate(state.x + palmJitterX, state.y + palmJitterY);
          displayCtx.rotate(state.rotation + wristStrainRot);
          displayCtx.scale(palmScale, palmScale);

          displayCtx.globalCompositeOperation = "destination-out";
          displayCtx.globalAlpha = 0.18 * state.wPalm;
          displayCtx.drawImage(
            palmOff,
            -(PAD + PALM_ANCHOR.x),
            -(PAD + PALM_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );

          displayCtx.globalCompositeOperation = "source-over";
          displayCtx.globalAlpha = 1;
          displayCtx.drawImage(
            palmOff,
            -(PAD + PALM_ANCHOR.x),
            -(PAD + PALM_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );
          displayCtx.restore();
        }

        // B. Wide Clenched Fist (pressing "JANGAN DITEKAN")
        if (state.wFist > 0.008) {
          fistOffCtx.clearRect(0, 0, OFF_SIZE, OFF_SIZE);

          fistOffCtx.filter = "blur(5.5px)";
          fistOffCtx.globalAlpha = 0.26 * state.wFist;
          fistOffCtx.drawImage(assets.fistSil, PAD, PAD, 512, 512);

          fistOffCtx.filter = "blur(1.5px)";
          fistOffCtx.globalAlpha = 0.99 * state.wFist;
          fistOffCtx.drawImage(assets.fistSil, PAD, PAD, 512, 512);

          fistOffCtx.filter = "none";
          fistOffCtx.globalAlpha = 1;

          displayCtx.save();
          displayCtx.translate(state.x, state.y);
          displayCtx.rotate(state.rotation);
          displayCtx.scale(baseScale, baseScale);

          displayCtx.globalCompositeOperation = "destination-out";
          displayCtx.globalAlpha = 0.18 * state.wFist;
          displayCtx.drawImage(
            fistOff,
            -(PAD + FIST_ANCHOR.x),
            -(PAD + FIST_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );

          displayCtx.globalCompositeOperation = "source-over";
          displayCtx.globalAlpha = 1;
          displayCtx.drawImage(
            fistOff,
            -(PAD + FIST_ANCHOR.x),
            -(PAD + FIST_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );
          displayCtx.restore();
        }

        // C. Pointing Index Finger with Vertical Depth-of-Field blur locked at fingertip
        if (state.wPoint > 0.008) {
          pointOffCtx.clearRect(0, 0, OFF_SIZE, OFF_SIZE);

          pointOffCtx.filter = "blur(14px)";
          pointOffCtx.globalAlpha = 0.9 * state.wPoint;
          pointOffCtx.drawImage(assets.pointFar, PAD, PAD, 512, 512);

          pointOffCtx.filter = "blur(6.2px)";
          pointOffCtx.globalAlpha = 0.96 * state.wPoint;
          pointOffCtx.drawImage(assets.pointMid, PAD, PAD, 512, 512);

          pointOffCtx.filter = "blur(1.1px)";
          pointOffCtx.globalAlpha = 1.0 * state.wPoint;
          pointOffCtx.drawImage(assets.pointNear, PAD, PAD, 512, 512);

          pointOffCtx.filter = "none";
          pointOffCtx.globalAlpha = 1;

          displayCtx.save();
          displayCtx.translate(state.x, state.y);
          displayCtx.rotate(state.rotation);
          displayCtx.scale(baseScale, baseScale);

          displayCtx.globalCompositeOperation = "destination-out";
          displayCtx.globalAlpha = 0.18 * state.wPoint;
          displayCtx.drawImage(
            pointOff,
            -(PAD + POINT_TIP_ANCHOR.x),
            -(PAD + POINT_TIP_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );

          displayCtx.globalCompositeOperation = "source-over";
          displayCtx.globalAlpha = 1;
          displayCtx.drawImage(
            pointOff,
            -(PAD + POINT_TIP_ANCHOR.x),
            -(PAD + POINT_TIP_ANCHOR.y),
            OFF_SIZE,
            OFF_SIZE
          );
          displayCtx.restore();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handleWindowBlur);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      {/* Unified Ink + Live Blurred Hand Canvas applying mix-blend-mode: difference */}
      <canvas
        ref={displayCanvasRef}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full mix-blend-difference"
      />

      {/* Subtle etched satin glass grain */}
      <div className="satin-grain pointer-events-none absolute inset-0 z-20 opacity-[0.055] mix-blend-multiply" />

      {/* Minimalist pointer dot */}
      <div
        ref={cursorDotRef}
        className="pointer-events-none absolute top-0 left-0 z-20 -mt-[3px] -ml-[3px] hidden h-[6px] w-[6px] rounded-full bg-[#f2f3f4] opacity-0 mix-blend-difference md:block"
      />
    </div>
  );
}
