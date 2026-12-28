"use client";

import React, { useEffect, useRef } from "react";
import { Hand3DGlassRenderer } from "./Hand3DGlassRenderer";

interface FrostedGlassCanvasProps {
  inkMode: boolean;
  clearSignal: number;
  onInkStamped?: () => void;
}

const PALM_STAMP_ANCHOR = { x: 256, y: 288 };
const DIFF_INK_COLOR = "#f2f3f4";

interface Bristle {
  offset: number;
  width: number;
  phase: number;
  threshold: number;
}

interface ActiveDrip {
  x: number;
  y: number;
  speed: number;      // px per second downward
  remaining: number;  // px remaining before drying out
  totalLen: number;
  baseRadius: number;
  wobblePhase: number;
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

function spawnStampDrips(
  drips: ActiveDrip[],
  cx: number,
  cy: number,
  scale: number
): void {
  const count = 4 + Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i++) {
    const len = (18 + Math.random() * 36) * scale;
    drips.push({
      x: cx + (Math.random() - 0.5) * 115 * scale,
      y: cy + (18 + Math.random() * 55) * scale,
      speed: (22 + Math.random() * 26) * scale,
      remaining: len,
      totalLen: len,
      baseRadius: (1.2 + Math.random() * 1.9) * scale,
      wobblePhase: Math.random() * Math.PI * 2,
    });
  }
}

function stepActiveDrips(
  inkCtx: CanvasRenderingContext2D,
  drips: ActiveDrip[],
  dt: number
): void {
  if (drips.length === 0) return;
  inkCtx.save();
  inkCtx.globalCompositeOperation = "source-over";
  inkCtx.fillStyle = DIFF_INK_COLOR;
  inkCtx.strokeStyle = DIFF_INK_COLOR;
  inkCtx.lineCap = "round";

  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i];
    const progress = 1 - d.remaining / Math.max(d.totalLen, 1);
    // Slow down naturally as wet paint thickens & dries
    const stepDy = d.speed * (1 - progress * 0.62) * dt;
    if (stepDy <= 0.05 || d.remaining <= 0.3) {
      // Final tiny teardrop bead at tip
      inkCtx.globalAlpha = 0.94;
      inkCtx.beginPath();
      inkCtx.arc(d.x, d.y, d.baseRadius * 0.72, 0, Math.PI * 2);
      inkCtx.fill();
      drips.splice(i, 1);
      continue;
    }

    const nextY = d.y + stepDy;
    const nextX = d.x + Math.sin(d.wobblePhase + progress * 5.0) * 0.14;
    const radius = d.baseRadius * (1 - progress * 0.55);

    inkCtx.globalAlpha = 0.96;
    inkCtx.lineWidth = Math.max(0.9, radius * 2);
    inkCtx.beginPath();
    inkCtx.moveTo(d.x, d.y);
    inkCtx.lineTo(nextX, nextY);
    inkCtx.stroke();

    d.x = nextX;
    d.y = nextY;
    d.remaining -= stepDy;
  }

  inkCtx.restore();
}

function stampVariedErodedHandprint(
  inkCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  scratchCtx: CanvasRenderingContext2D,
  inkSprite: HTMLImageElement,
  drips: ActiveDrip[],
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

  // Starry white micro-pinholes inside dense black ink (matches reference F486 / F604)
  const poreCount = 60 + Math.floor(Math.random() * 42);
  scratchCtx.globalAlpha = 0.94;
  for (let p = 0; p < poreCount; p++) {
    const px = 135 + Math.random() * 235;
    const py = 105 + Math.random() * 295;
    const pr = 0.65 + Math.random() * 1.65;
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
  inkCtx.drawImage(
    scratchCanvas,
    -PALM_STAMP_ANCHOR.x,
    -PALM_STAMP_ANCHOR.y,
    512,
    512
  );
  inkCtx.restore();

  if (drips.length < 40) {
    spawnStampDrips(drips, x, y, randScale);
  }
}

function paintDryBrushSmearSegment(
  inkCtx: CanvasRenderingContext2D,
  bristles: Bristle[],
  drips: ActiveDrip[],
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

    // Spawn occasional wet gravity ink drip hanging from heavy smear bottom (matches F545 / F559!)
    if (drips.length < 44 && Math.random() < 0.055) {
      const len = (14 + Math.random() * 34) * baseScale;
      drips.push({
        x: sx1 + (Math.random() - 0.5) * halfSpan * 1.1,
        y: sy1 + halfSpan * (0.35 + Math.random() * 0.45),
        speed: (20 + Math.random() * 24) * baseScale,
        remaining: len,
        totalLen: len,
        baseRadius: (1.1 + Math.random() * 1.8) * baseScale,
        wobblePhase: Math.random() * Math.PI * 2,
      });
    }

    if (Math.random() < 0.45) {
      const px = sx1 + nx * ((Math.random() - 0.5) * halfSpan * 1.4);
      const py = sy1 + ny * ((Math.random() - 0.5) * halfSpan * 1.4);
      inkCtx.globalCompositeOperation = "destination-out";
      inkCtx.globalAlpha = 0.88;
      inkCtx.beginPath();
      inkCtx.arc(px, py, (0.75 + Math.random() * 1.85) * baseScale, 0, Math.PI * 2);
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
    const displayCanvas = displayCanvasRef.current;
    if (!displayCanvas) return;

    const displayCtx = displayCanvas.getContext("2d");
    if (!displayCtx) return;

    const hand3D = new Hand3DGlassRenderer();

    const inkBuffer = document.createElement("canvas");
    const inkCtx = inkBuffer.getContext("2d");

    const stampScratch = document.createElement("canvas");
    stampScratch.width = 512;
    stampScratch.height = 512;
    const stampScratchCtx = stampScratch.getContext("2d");

    if (!inkCtx || !stampScratchCtx) {
      hand3D.dispose();
      return;
    }

    let inkSpriteLoaded = false;
    const inkSprite = new Image();
    inkSprite.decoding = "async";
    inkSprite.src = "/hands/ink-palm.png";
    inkSprite.onload = () => {
      inkSpriteLoaded = true;
    };

    // Low-latency Web Audio player for left-hold glass contact sound effect
    let audioDisposed = false;
    let audioCtx: AudioContext | null = null;
    let holdAudioBuffer: AudioBuffer | null = null;
    let activeHoldGain: GainNode | null = null;
    let activeHoldSource: AudioBufferSourceNode | null = null;

    const fallbackAudio = new Audio("/sounds/glass-hold-left.wav");
    fallbackAudio.preload = "auto";
    fallbackAudio.volume = 0.85;

    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (AudioCtxClass) {
      try {
        audioCtx = new AudioCtxClass();
        fetch("/sounds/glass-hold-left.wav")
          .then((res) => res.arrayBuffer())
          .then((buf) => {
            if (audioDisposed || !audioCtx) return null;
            return audioCtx.decodeAudioData(buf);
          })
          .then((decoded) => {
            if (!audioDisposed && decoded) {
              holdAudioBuffer = decoded;
            }
          })
          .catch(() => {
            // Fallback HTMLAudioElement remains ready if Web Audio decode fails
          });
      } catch {
        audioCtx = null;
      }
    }

    const stopActiveHoldSound = (fadeSec = 0.085) => {
      if (audioCtx && activeHoldGain && activeHoldSource) {
        try {
          const nowT = audioCtx.currentTime;
          activeHoldGain.gain.cancelScheduledValues(nowT);
          activeHoldGain.gain.setValueAtTime(
            Math.max(0.0001, activeHoldGain.gain.value),
            nowT
          );
          activeHoldGain.gain.exponentialRampToValueAtTime(
            0.0001,
            nowT + fadeSec
          );
          activeHoldSource.stop(nowT + fadeSec + 0.01);
        } catch {
          // Ignore if source already ended naturally
        }
      }
      activeHoldGain = null;
      activeHoldSource = null;
    };

    const playHoldLeftSound = () => {
      if (audioCtx && holdAudioBuffer) {
        if (audioCtx.state === "suspended") {
          void audioCtx.resume();
        }
        stopActiveHoldSound(0.03);

        const source = audioCtx.createBufferSource();
        source.buffer = holdAudioBuffer;
        source.playbackRate.value = 0.985 + Math.random() * 0.03;

        const gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(1.25, audioCtx.currentTime);

        source.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        source.onended = () => {
          if (activeHoldSource === source) {
            activeHoldSource = null;
            activeHoldGain = null;
          }
        };
        source.start(0);

        activeHoldSource = source;
        activeHoldGain = gainNode;
        return;
      }

      try {
        fallbackAudio.currentTime = 0;
        void fallbackAudio.play();
      } catch {
        // Ignore browser autoplay block if any
      }
    };

    // Initialize to 0 so the first resizeCanvases() call ALWAYS configures displayCanvas & hand3D.resize()!
    let width = 0;
    let height = 0;
    let inkDocHeight = 0;
    let dpr = 0;
    let inkDpr = 0;

    const resizeCanvases = () => {
      const nextW = displayCanvas.clientWidth || window.innerWidth;
      const nextH = displayCanvas.clientHeight || window.innerHeight;
      if (nextW <= 0 || nextH <= 0) return;

      const rawDocH = Math.max(
        nextH,
        document.documentElement.scrollHeight || nextH,
        document.body?.scrollHeight || nextH
      );
      const nextDocH = Math.min(rawDocH, 8192);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextInkDpr = Math.min(nextDpr, 8192 / Math.max(nextDocH, 1));

      const targetInkW = Math.max(2, Math.floor(nextW * nextInkDpr));
      const targetInkH = Math.max(2, Math.floor(nextDocH * nextInkDpr));

      if (
        inkBuffer.width !== targetInkW ||
        inkBuffer.height !== targetInkH ||
        inkDpr !== nextInkDpr
      ) {
        let snapshot: HTMLCanvasElement | null = null;
        const prevInkDpr = inkDpr || nextInkDpr;
        if (inkBuffer.width > 0 && inkBuffer.height > 0) {
          snapshot = document.createElement("canvas");
          snapshot.width = inkBuffer.width;
          snapshot.height = inkBuffer.height;
          snapshot.getContext("2d")?.drawImage(inkBuffer, 0, 0);
        }

        inkDocHeight = nextDocH;
        inkDpr = nextInkDpr;
        inkBuffer.width = targetInkW;
        inkBuffer.height = targetInkH;
        inkCtx.setTransform(inkDpr, 0, 0, inkDpr, 0, 0);
        if (snapshot) {
          inkCtx.drawImage(
            snapshot,
            0,
            0,
            snapshot.width / prevInkDpr,
            snapshot.height / prevInkDpr
          );
        }
      }

      if (width !== nextW || height !== nextH || dpr !== nextDpr) {
        width = nextW;
        height = nextH;
        dpr = nextDpr;

        displayCanvas.width = Math.floor(width * dpr);
        displayCanvas.height = Math.floor(height * dpr);
        displayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        displayCtx.imageSmoothingEnabled = true;
        displayCtx.imageSmoothingQuality = "high";

        hand3D.resize(width, height, dpr);
      }
    };

    resizeCanvases();
    const ro = new ResizeObserver(resizeCanvases);
    ro.observe(displayCanvas);
    if (document.body) {
      ro.observe(document.body);
    }
    window.addEventListener("resize", resizeCanvases);

    const getInkScale = () => {
      if (width < 640) return 0.86;
      if (width < 1024) return 1.06;
      return 1.24;
    };

    const activeDrips: ActiveDrip[] = [];

    const state = {
      hasPointer: false,
      rawX: width * 0.36,
      rawY: height * 0.44,
      x: width * 0.36,
      y: height * 0.44,
      springVx: 0,
      springVy: 0,
      vx: 0,
      vy: 0,
      isLeftDown: false,
      heldOnCleanGlass: false,
      leftDownStartX: 0,
      leftDownStartY: 0,
      leftLastClientY: 0,
      isLeftDraggingGlass: false,
      leftImpactCount: 0,
      isRightDown: false,
      rightLastClientY: 0,
      rightSustainTimer: 0,
      rightImpactCount: 0,
      lastRightImpactMs: -1000,
      pendingWheelX: 0,
      pendingWheelY: 0,
      hoverTarget: "none" as "none" | "point" | "danger",
      isSmearing: false,
      smearLastX: 0,
      smearLastY: 0,
      smearDistAcc: 0,
      bristles: createBristleProfile(),
    };

    const classifyTarget = (target: EventTarget | null): "none" | "point" | "danger" => {
      if (!(target instanceof Element)) return "none";
      if (target.closest("[data-hand-target='danger']")) return "danger";
      if (target.closest("a, button, [data-hand-target='point']")) return "point";
      return "none";
    };

    const isInsideViewport = (clientX: number, clientY: number) => {
      return (
        clientX >= 0 &&
        clientX <= width &&
        clientY >= 0 &&
        clientY <= height
      );
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (isInsideViewport(e.clientX, e.clientY)) {
        e.preventDefault();
        state.hasPointer = true;
        state.rawX = e.clientX;
        state.rawY = e.clientY;
        state.rightSustainTimer = Math.max(state.rightSustainTimer, 1.15);
        const nowMs = performance.now();
        if (nowMs - state.lastRightImpactMs > 140) {
          state.rightImpactCount += 1;
          state.lastRightImpactMs = nowMs;
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const localX = e.clientX;
      const localY = e.clientY;

      if (state.isRightDown && (e.buttons & 2) === 0) {
        state.isRightDown = false;
      }
      if (state.isLeftDown && (e.buttons & 1) === 0) {
        state.isLeftDown = false;
        state.heldOnCleanGlass = false;
        state.isLeftDraggingGlass = false;
        state.isSmearing = false;
      }

      // Right-click palm-slide scroll
      if (state.isRightDown) {
        const deltaClientY = e.clientY - state.rightLastClientY;
        state.rightLastClientY = e.clientY;
        if (Math.abs(deltaClientY) > 0.5) {
          window.scrollBy({ top: -deltaClientY * 0.9, behavior: "instant" });
        }
      }

      // Left-click "DRAG TO SCROLL" on clean glass (matches reference F038..F074!)
      if (state.isLeftDown && !inkModeRef.current && state.heldOnCleanGlass) {
        const dragDist = Math.hypot(
          localX - state.leftDownStartX,
          localY - state.leftDownStartY
        );
        if (dragDist > 8) {
          state.isLeftDraggingGlass = true;
        }
        const deltaClientY = e.clientY - state.leftLastClientY;
        state.leftLastClientY = e.clientY;
        if (state.isLeftDraggingGlass && Math.abs(deltaClientY) > 0.5) {
          window.scrollBy({ top: -deltaClientY * 0.9, behavior: "instant" });
        }
      }

      state.hasPointer = true;
      state.rawX = localX;
      state.rawY = localY;
      // Keep open palm firmly pressed onto glass during an active left-hold even when scrolling past links
      state.hoverTarget =
        state.isLeftDown && state.heldOnCleanGlass
          ? "none"
          : classifyTarget(e.target);

      // Zero-latency white dot cursor leading the spring-lagged 3D hand (matches F015!)
      if (cursorDotRef.current) {
        const inside =
          localX >= 0 && localX <= width && localY >= 0 && localY <= height;
        cursorDotRef.current.style.opacity = inside ? "1" : "0";
        cursorDotRef.current.style.transform = `translate3d(${localX}px, ${localY}px, 0)`;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const localX = e.clientX;
      const localY = e.clientY;
      if (localX < 0 || localX > width || localY < 0 || localY > height) {
        return;
      }

      state.hasPointer = true;
      state.rawX = localX;
      state.rawY = localY;
      state.hoverTarget = classifyTarget(e.target);

      if (e.button === 2) {
        state.isRightDown = true;
        state.rightSustainTimer = 1.15;
        state.rightLastClientY = e.clientY;
        state.rightImpactCount += 1;
        state.lastRightImpactMs = performance.now();
        return;
      }

      if (e.button !== 0) return;
      state.isLeftDown = true;
      state.heldOnCleanGlass = state.hoverTarget === "none";
      state.leftDownStartX = localX;
      state.leftDownStartY = localY;
      state.leftLastClientY = e.clientY;
      state.isLeftDraggingGlass = false;

      if (state.hoverTarget !== "point") {
        playHoldLeftSound();
      }

      if (state.hoverTarget === "none") {
        state.leftImpactCount += 1;
      }

      const el = e.target instanceof Element ? e.target : null;
      const skipStamp = Boolean(el?.closest("[data-no-stamp='true']"));

      if (inkModeRef.current && !skipStamp && inkSpriteLoaded) {
        const docY = localY + (window.scrollY || 0);
        clearFadeRef.current = 0;
        stampVariedErodedHandprint(
          inkCtx,
          stampScratch,
          stampScratchCtx,
          inkSprite,
          activeDrips,
          localX,
          docY,
          getInkScale()
        );
        state.isSmearing = true;
        state.smearLastX = localX;
        state.smearLastY = docY;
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
        state.heldOnCleanGlass = false;
        state.isLeftDraggingGlass = false;
        state.isSmearing = false;
        state.hoverTarget = classifyTarget(
          document.elementFromPoint(state.rawX, state.rawY)
        );
        stopActiveHoldSound(0.09);
      } else {
        state.isLeftDown = false;
        state.heldOnCleanGlass = false;
        state.isLeftDraggingGlass = false;
        state.isRightDown = false;
        state.isSmearing = false;
        stopActiveHoldSound(0.09);
      }
    };

    const handleWindowBlur = () => {
      state.isLeftDown = false;
      state.heldOnCleanGlass = false;
      state.isLeftDraggingGlass = false;
      state.isRightDown = false;
      state.isSmearing = false;
      state.pendingWheelX = 0;
      state.pendingWheelY = 0;
      stopActiveHoldSound(0.06);
    };

    // Enable smooth wheel / touchpad scrolling while holding left-click (or right-click)!
    // Browsers like Chrome/Edge on Windows block native compositor wheel-scrolling whenever mouse button 0 is held down.
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;

      const holdingButton =
        state.isLeftDown ||
        state.isRightDown ||
        (e.buttons & 1) !== 0 ||
        (e.buttons & 2) !== 0;
      if (!holdingButton) return;

      e.preventDefault();

      const modeScale =
        e.deltaMode === 1
          ? 40
          : e.deltaMode === 2
            ? (height || window.innerHeight) * 0.85
            : 1;

      state.pendingWheelX += e.deltaX * modeScale;
      state.pendingWheelY += e.deltaY * modeScale;
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handleWindowBlur);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("wheel", handleWheel, { passive: false });

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - prevTime) * 0.001));
      prevTime = now;
      const elapsed = (now - startTime) * 0.001;

      if (!state.hasPointer) {
        state.rawX = width * 0.36 + Math.sin(elapsed * 0.56) * 28;
        state.rawY = height * 0.44 + Math.cos(elapsed * 0.42) * 16;
      }

      // 0. Smoothly drain wheel / touchpad scroll delta accumulated while holding left/right mouse button
      let wheelScrollStepY = 0;
      if (
        Math.abs(state.pendingWheelY) > 0.05 ||
        Math.abs(state.pendingWheelX) > 0.05
      ) {
        const drainAlpha = 1 - Math.exp(-dt * 24);
        const stepX =
          Math.abs(state.pendingWheelX) < 0.4
            ? state.pendingWheelX
            : state.pendingWheelX * drainAlpha;
        const stepY =
          Math.abs(state.pendingWheelY) < 0.4
            ? state.pendingWheelY
            : state.pendingWheelY * drainAlpha;

        state.pendingWheelX -= stepX;
        state.pendingWheelY -= stepY;
        wheelScrollStepY = stepY;

        window.scrollBy({
          left: stepX,
          top: stepY,
          behavior: "instant",
        });
      }

      // 1. Continuous dry-brush drag smear (page-locked in document coordinates)
      if (state.isLeftDown && state.isSmearing && inkModeRef.current) {
        const docRawY = state.rawY + (window.scrollY || 0);
        const moved = Math.hypot(
          state.rawX - state.smearLastX,
          docRawY - state.smearLastY
        );
        if (moved >= 2.5) {
          state.smearDistAcc = paintDryBrushSmearSegment(
            inkCtx,
            state.bristles,
            activeDrips,
            state.smearLastX,
            state.smearLastY,
            state.rawX,
            docRawY,
            getInkScale(),
            state.smearDistAcc
          );
          state.smearLastX = state.rawX;
          state.smearLastY = docRawY;
          onInkStampedRef.current?.();
        }
      }

      // 1b. Animate live oozing gravity wet-ink drips (matches F486 / F545 / F559!)
      if (activeDrips.length > 0 && clearFadeRef.current <= 0) {
        stepActiveDrips(inkCtx, activeDrips, dt);
      }

      // 2. Smooth animated clear when "BERSIHKAN KACA" is clicked
      if (clearFadeRef.current > 0) {
        activeDrips.length = 0;
        inkCtx.save();
        inkCtx.globalCompositeOperation = "destination-out";
        inkCtx.fillStyle = "rgba(0, 0, 0, 0.24)";
        inkCtx.fillRect(0, 0, width, inkDocHeight);
        inkCtx.restore();
        clearFadeRef.current -= dt * 4.2;
        if (clearFadeRef.current <= 0) {
          clearFadeRef.current = 0;
          inkCtx.clearRect(0, 0, width, inkDocHeight);
        }
      }

      // 3. Right-click active sustain window & fluid 2D critically-damped spring cursor follow
      if (state.isRightDown) {
        state.rightSustainTimer = Math.max(state.rightSustainTimer, 0.32);
      } else if (state.rightSustainTimer > 0) {
        state.rightSustainTimer = Math.max(0, state.rightSustainTimer - dt);
      }
      const isRightActive = state.isRightDown || state.rightSustainTimer > 0;

      // Critically-damped 2D spring ("MOVE TO MEET THE HAND"): tighter when pointing at buttons, fluid behind glass
      const springK =
        state.hoverTarget === "point"
          ? 240
          : isRightActive || state.isLeftDraggingGlass
            ? 145
            : 170;
      const springC = 2 * Math.sqrt(springK) * 0.96;

      const prevX = state.x;
      const prevY = state.y;
      const ax = -springK * (state.x - state.rawX) - springC * state.springVx;
      const ay = -springK * (state.y - state.rawY) - springC * state.springVy;
      state.springVx += ax * dt;
      state.springVy += ay * dt;
      state.x += state.springVx * dt;
      state.y += state.springVy * dt;

      state.vx = lerp(state.vx, state.x - prevX, 0.25);
      state.vy = lerp(
        state.vy,
        state.y - prevY - wheelScrollStepY * 0.16,
        0.25
      );

      // 4. Render 3D Hand Mesh + WebGL Frosted-Glass Per-Pixel Z-Depth Blur
      const rendered3D = hand3D.renderFrame({
        width,
        height,
        dpr,
        dt,
        elapsed,
        pointerX: state.x,
        pointerY: state.y,
        vx: state.vx,
        vy: state.vy,
        hoverTarget: state.hoverTarget,
        isLeftDown: state.isLeftDown,
        isLeftDraggingGlass: state.isLeftDraggingGlass,
        leftImpactCount: state.leftImpactCount,
        isRightDown: state.isRightDown,
        isRightActive,
        rightImpactCount: state.rightImpactCount,
        inkMode: inkModeRef.current,
      });

      // 5. Composite page-locked Ink Marks + Live Viewport 3D Frosted Hand onto unified mix-blend-difference canvas
      const scrollY = window.scrollY || 0;
      displayCtx.clearRect(0, 0, width, height);
      displayCtx.save();
      displayCtx.translate(0, -scrollY);
      displayCtx.globalCompositeOperation = "source-over";
      displayCtx.globalAlpha = 1;
      displayCtx.drawImage(inkBuffer, 0, 0, width, inkDocHeight);
      displayCtx.restore();

      if (rendered3D) {
        displayCtx.globalCompositeOperation = "destination-out";
        displayCtx.globalAlpha = 0.18;
        displayCtx.drawImage(hand3D.canvas, 0, 0, width, height);

        displayCtx.globalCompositeOperation = "source-over";
        displayCtx.globalAlpha = 1;
        displayCtx.drawImage(hand3D.canvas, 0, 0, width, height);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      audioDisposed = true;
      stopActiveHoldSound(0.02);
      if (audioCtx && audioCtx.state !== "closed") {
        void audioCtx.close();
      }
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", resizeCanvases);
      hand3D.dispose();
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handleWindowBlur);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("wheel", handleWheel);
    };
  }, []);

  // CRITICAL: No wrapper div with fixed/z-index so mix-blend-difference blends directly with the page backdrop!
  return (
    <>
      <canvas
        ref={displayCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 h-full w-full mix-blend-difference"
      />

      <div
        aria-hidden="true"
        className="satin-grain pointer-events-none fixed inset-0 z-20 opacity-[0.055] mix-blend-multiply"
      />

      <div
        ref={cursorDotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-20 -mt-[3px] -ml-[3px] hidden h-[6px] w-[6px] rounded-full bg-[#f2f3f4] opacity-0 mix-blend-difference md:block"
      />
    </>
  );
}
