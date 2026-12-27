# Westport — Marina District

Independent browser open-world exploration game in Babylon.js. No Godot dependency or branding. Features third-person walking, driving a licensed concept vehicle, animated pedestrians, traffic, a small urban district, a covered market, five exploration jobs, and a minimap. The city architecture is procedural and the people stylized; this is a playable prototype, not an AAA reproduction.

## Run locally
From repository root:
```sh
npm ci
python3 games/westport/fetch-assets.py
npx vite build games/westport/web --base=./ --outDir ../dist --emptyOutDir
python3 -m http.server 8080 --directory games/westport/dist
```
Open http://localhost:8080. WASD / arrows, mouse drag to orbit, E to enter/exit, Shift to run, Escape for pause. Touch controls are included. The exported ZIP must be served by a static HTTP server, not opened via file://.

## Assets and validation
The manifest records source URLs, licenses, and checksums for every external asset. Downloaded assets are kept out of Git and copied into the export along with credits. No API credentials, paid services or external CDN calls at runtime. CI downloads the assets, builds the game, tests movement, entering/exiting, driving and pause/resume, then exports a ZIP and actual screenshots. Use the Westport workflow under Actions.
