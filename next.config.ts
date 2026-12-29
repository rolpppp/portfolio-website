import type { NextConfig } from "next";

// Static export: `npm run build` writes a deployable site to /out.
const config: NextConfig = { output: "export", devIndicators: false };
export default config;
