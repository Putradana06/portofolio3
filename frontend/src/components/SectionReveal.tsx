"use client";

import React, { useEffect, useRef, useState } from "react";

interface UseSectionRevealOptions {
  threshold?: number;
  rootMargin?: string;
}

/**
 * Reusable scroll-entrance observer with directional hysteresis:
 * - Triggers entrance animation smoothly when entering the viewport from below.
 * - Stays visible while scrolling further down the page.
 * - Resets cleanly off-screen only when scrolling all the way back above the block,
 *   so re-entering a section always plays its entrance choreography freshly.
 */
export function useSectionReveal<T extends HTMLElement = HTMLDivElement>(
  options: UseSectionRevealOptions = {}
) {
  const { threshold = 0.12, rootMargin = "0px 0px -7% 0px" } = options;
  const ref = useRef<T | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= threshold) {
            setIsVisible(true);
          } else if (!entry.isIntersecting) {
            // Reset only when the element has dropped completely below the bottom of the viewport
            const vpH = window.innerHeight || 1;
            if (entry.boundingClientRect.top >= vpH * 0.92) {
              setIsVisible(false);
            }
          }
        }
      },
      {
        threshold: [0, threshold, Math.min(1, threshold + 0.15)],
        rootMargin,
      }
    );

    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [threshold, rootMargin]);

  return [ref, isVisible] as const;
}

export function revealDelay(ms: number): React.CSSProperties {
  return { "--reveal-delay": `${ms}ms` } as React.CSSProperties;
}
