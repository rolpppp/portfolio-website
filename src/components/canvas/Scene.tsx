"use client";
import { Suspense, useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { CameraRig } from "./CameraRig";
import { RidgeTerrain, terrainMaps } from "./RidgeTerrain";
import { Forest } from "./Forest";
import { Pipeline } from "./Pipeline";
import { WaterSurface } from "./WaterSurface";
import { CoastalTown } from "./CoastalTown";
import { SeabedZone } from "./SeabedZone";
import { Atmosphere } from "./Atmosphere";
import { DroneFlight } from "./DroneFlight";

const DPR: [number, number] = [1, 1.5];
const GL = { antialias: false, powerPreference: "high-performance", alpha: false } as const;

/** Compiles every scene's shaders before the reveal, so scrolling never waits on one. */
function Ready({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  useEffect(() => {
    let live = true;
    const show = () => { if (live) requestAnimationFrame(() => requestAnimationFrame(() => live && onReady())); };
    const limit = setTimeout(show, 8000); // never hold the page for a slow driver
    gl.compileAsync(scene, camera).catch(() => {}).then(() => { clearTimeout(limit); show(); });
    return () => { live = false; clearTimeout(limit); };
  }, [gl, scene, camera, onReady]);
  return null;
}

export default function Scene({ onReady }: { onReady: () => void }) {
  const [shown, setShown] = useState(true);
  useEffect(() => { // stop rendering in background tabs
    const f = () => setShown(!document.hidden);
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  return (
    <Canvas flat linear dpr={DPR} gl={GL} frameloop={shown ? "always" : "never"}>
      <CameraRig />
      <Pipeline />
      <Atmosphere />
      <Suspense fallback={null}>
        <RidgeTerrain /><Forest /><WaterSurface /><CoastalTown /><DroneFlight /><SeabedZone />
        <Ready onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}
useTexture.preload(terrainMaps);
