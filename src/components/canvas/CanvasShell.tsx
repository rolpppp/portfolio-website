"use client";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { asset } from "@/lib/asset";
import { SceneGuard } from "./SceneGuard";

const Scene = lazy(() => import("./Scene"));
const stills = ["ridge", "aigri", "town", "horizon", "thesis"];
const stillFor: Record<string, string> = { experience: "ridge", waterline: "horizon", contact: "thesis" };

function webgl() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

/** Fixed backdrop. Stills of each scene come first and remain the whole
 *  experience for reduced motion, missing WebGL or a scene error. */
export function CanvasShell() {
  const [mode, setMode] = useState<"still" | "live">("still");
  const [ready, setReady] = useState(false);
  const [at, setAt] = useState("ridge");
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const pick = () => { const live = !mq.matches && webgl(); setMode(live ? "live" : "still"); if (!live) setReady(false); };
    pick(); mq.addEventListener("change", pick);
    return () => mq.removeEventListener("change", pick);
  }, []);

  useEffect(() => { // only the still version follows sections through React
    if (ready) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAt(stillFor[e.target.id] ?? e.target.id)), { rootMargin: "-50% 0px -50% 0px" });
    document.querySelectorAll("main > section").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [ready]);

  return (
    <div className="stage" aria-hidden="true">
      {!ready && stills.map((s) => (s === at || (mode === "still" && s === "ridge")) && (
        <div key={s} className="still" style={{ backgroundImage: `url(${asset(`stills/${s}.webp`)})`, opacity: s === at ? 1 : 0 }} />
      ))}
      {mode === "live" && (
        <div className="live" data-ready={ready}>
          <SceneGuard onFail={() => { setMode("still"); setReady(false); }}><Suspense fallback={null}><Scene onReady={onReady} /></Suspense></SceneGuard>
        </div>
      )}
      <div className="scrim" />
    </div>
  );
}
