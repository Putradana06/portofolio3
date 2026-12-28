"use client";

import React, { useEffect, useRef } from "react";
import { Hand3DGlassRenderer } from "./Hand3DGlassRenderer";

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export default function FrostedGlassCanvas() {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorDotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const displayCanvas = displayCanvasRef.current;
    if (!displayCanvas) return;

    const displayCtx = displayCanvas.getContext("2d");
    if (!displayCtx) return;

    const hand3D = new Hand3DGlassRenderer();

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

    // Viewport-only sizing: zero page-height reallocations during dropdowns or scrolling!
    let width = 0;
    let height = 0;
    let dpr = 0;

    const resizeCanvases = () => {
      const nextW = displayCanvas.clientWidth || window.innerWidth;
      const nextH = displayCanvas.clientHeight || window.innerHeight;
      if (nextW <= 0 || nextH <= 0) return;

      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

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
    window.addEventListener("resize", resizeCanvases);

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
    };

    let lastClassifiedEl: EventTarget | null = null;
    let lastClassifiedKind: "none" | "point" | "danger" = "none";

    const classifyTarget = (
      target: EventTarget | null
    ): "none" | "point" | "danger" => {
      if (target === lastClassifiedEl) return lastClassifiedKind;
      lastClassifiedEl = target;
      if (!(target instanceof Element)) {
        lastClassifiedKind = "none";
        return "none";
      }
      if (
        target.closest(
          "a, button, input, textarea, select, label, [data-hand-target='point']"
        )
      ) {
        lastClassifiedKind = "point";
        return "point";
      }
      lastClassifiedKind = "none";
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
      if (
        e.target instanceof Element &&
        e.target.closest("input, textarea")
      ) {
        return;
      }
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
      }

      // Right-click palm-slide scroll
      if (state.isRightDown) {
        const deltaClientY = e.clientY - state.rightLastClientY;
        state.rightLastClientY = e.clientY;
        if (Math.abs(deltaClientY) > 0.5) {
          window.scrollBy({ top: -deltaClientY * 0.9, behavior: "instant" });
        }
      }

      // Left-click "DRAG TO SCROLL" on clean glass
      if (state.isLeftDown && state.heldOnCleanGlass) {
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
      state.hoverTarget =
        state.isLeftDown && state.heldOnCleanGlass
          ? "none"
          : classifyTarget(e.target);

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
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        state.isRightDown = false;
      } else if (e.button === 0) {
        state.isLeftDown = false;
        state.heldOnCleanGlass = false;
        state.isLeftDraggingGlass = false;
        state.hoverTarget = classifyTarget(
          document.elementFromPoint(state.rawX, state.rawY)
        );
        stopActiveHoldSound(0.09);
      } else {
        state.isLeftDown = false;
        state.heldOnCleanGlass = false;
        state.isLeftDraggingGlass = false;
        state.isRightDown = false;
        stopActiveHoldSound(0.09);
      }
    };

    const handleWindowBlur = () => {
      state.isLeftDown = false;
      state.heldOnCleanGlass = false;
      state.isLeftDraggingGlass = false;
      state.isRightDown = false;
      state.pendingWheelX = 0;
      state.pendingWheelY = 0;
      stopActiveHoldSound(0.06);
    };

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

      // Smoothly drain wheel / touchpad scroll delta accumulated while holding left/right mouse button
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

      // Right-click active sustain window & fluid 2D critically-damped spring cursor follow
      if (state.isRightDown) {
        state.rightSustainTimer = Math.max(state.rightSustainTimer, 0.32);
      } else if (state.rightSustainTimer > 0) {
        state.rightSustainTimer = Math.max(0, state.rightSustainTimer - dt);
      }
      const isRightActive = state.isRightDown || state.rightSustainTimer > 0;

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

      // Render 3D Hand Mesh + WebGL Frosted-Glass Per-Pixel Z-Depth Blur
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
        inkMode: false,
      });

      displayCtx.clearRect(0, 0, width, height);
      if (rendered3D) {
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
