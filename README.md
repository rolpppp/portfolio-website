# Ridge to Reef

Portfolio of Rolf Genree L. Garces. One continuous coast, ridge to seabed, behind semantic HTML.

    npm install
    npm run dev      # http://localhost:3000
    npm run build    # static site in /out

- `src/data/portfolio.ts`: every fact on the site.
- `src/lib/demo.ts`: the three demos: lots, claim bands, made-up town weights, picking.
- `src/data/lots.json`: pixel maps of the four fields, baked by `tools/bake_lots.py` after `bake_terrain.py`.
- `src/lib/journey.ts`: camera keys (position, aim, night, mist, lamp) tied to sections, plus `scrollProgressRef`.
- `src/components/canvas/`: the scene. All geometry is generated in code, so there are no `.glb` files to load. `Pipeline.tsx` handles glow, depth of field, grading and adaptive resolution.
- `public/terrain/`: height, normal and field maps baked by `tools/bake_terrain.py`.
- `public/stills/`: renders of each scene, used while loading, for reduced motion and without WebGL.
- `tools/build-preview.mjs <dir>`: single-page build with relative paths.

The terrain is simulated river erosion in the character of Leyte, not surveyed elevation data.
