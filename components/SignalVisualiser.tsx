"use client";

import { useEffect, useRef } from "react";

/** An original decorative signal field, not an audio meter or performance metric. */
export function SignalVisualiser({ active }: { active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const phase = useRef(0);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const shouldAnimate = active && !prefersReducedMotion;
    let frame = 0;
    let previous = 0;
    let width = 0;
    let height = 0;
    const draw = (stamp = 0) => {
      if (shouldAnimate && previous)
        phase.current += Math.min(stamp - previous, 48) / 18000;
      previous = stamp;
      context.clearRect(0, 0, width, height);
      for (let row = 0; row < 22; row++) {
        for (let column = 0; column < 26; column++) {
          const x = (column / 25) * width;
          const y =
            height * 0.25 +
            row * height * 0.02 +
            Math.sin(column * 0.25 + phase.current * 4 + row * 0.13) *
              height *
              0.14;
          const fade = Math.sin((column / 25) * Math.PI);
          context.fillStyle = `rgba(226,214,230,${0.18 + fade * 0.5})`;
          context.beginPath();
          context.arc(x, y, 0.8 + fade * 0.65, 0, Math.PI * 2);
          context.fill();
        }
      }
      if (shouldAnimate) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      cancelAnimationFrame(frame);
      const bounds = element.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      element.width = width * scale;
      element.height = height * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      previous = 0;
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [active]);
  return (
    <canvas ref={canvas} className="signal-visualiser" aria-hidden="true" />
  );
}
