"use client";
import Lenis from "lenis";
import { useEffect } from "react";
import { measureKeys, pointerRef, scrollProgressRef } from "@/lib/journey";

/** Lenis writes scrollProgressRef. Nothing re-renders on scroll. */
export function SmoothScroll() {
  useEffect(() => {
    const write = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      scrollProgressRef.current = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    };
    const measure = () => { measureKeys(); write(); };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointerRef.x = (e.clientX / innerWidth) * 2 - 1; pointerRef.y = (e.clientY / innerHeight) * 2 - 1; } };
    const poke = (e: PointerEvent) => { const nx = (e.clientX / innerWidth) * 2 - 1, ny = 1 - (e.clientY / innerHeight) * 2; pointerRef.poke = Math.min(1, pointerRef.poke + (e.type === "pointerdown" ? 0.8 : Math.hypot(nx - pointerRef.rx, ny - pointerRef.ry) * 2.5)); pointerRef.rx = nx; pointerRef.ry = ny; };
    addEventListener("pointermove", poke, { passive: true }); addEventListener("pointerdown", poke, { passive: true });
    addEventListener("pointermove", move, { passive: true });

    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    const start = () => {
      lenis?.destroy(); lenis = null;
      if (!mq.matches) { lenis = new Lenis({ lerp: 0.12, anchors: true, autoRaf: true }); lenis.on("scroll", write); }
    };
    start(); mq.addEventListener("change", start); addEventListener("scroll", write, { passive: true });
    return () => { ro.disconnect(); lenis?.destroy(); mq.removeEventListener("change", start); removeEventListener("scroll", write); removeEventListener("pointermove", move); removeEventListener("pointermove", poke); removeEventListener("pointerdown", poke); };
  }, []);
  return null;
}
