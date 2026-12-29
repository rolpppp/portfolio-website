"use client";
import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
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

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(id); }, [onReady]);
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
