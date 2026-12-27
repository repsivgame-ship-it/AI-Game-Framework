# AI Game Framework

GitHub Actions toolkit for AI-authored 2D and 3D games. Separate from Sandboxgameengine. No paid AI API, no dashboard and no new renderer. The specification is documented in schema/game.schema.json; 2D platform example demonstrates an imported original token asset and a plugin.

## Create a game
1. Edit game.json (or copy an example to games/name.json). AI agents can see AGENTS.md.
2. Open **Actions → Build and verify games → Run workflow**, select configuration path, or paste a complete game JSON into `config_json`. Inline JSON overrides the path; nothing is committed.
3. Download the game artifact after successful test, unpack game.zip and serve the directory using e.g. python -m http.server 8000. Open localhost:8000. Games are bundled for offline use via local HTTP; no runtime CDN required.

## What's included
- Phaser 3.90: side-scrolling platform and top-down exploration.
- Babylon.js 7: 3D exploration and timed scoring variant, camera, environment, simple movement/collision and lighting.
- Seeded layouts, configurable collectible goals, motion, touch controls, pause/restart, HUD.
- Optional inventory, quest goal, economy, timer, save and dialogue state.
- Trusted JS plugins, local visual asset pipeline and hash-checked HTTPS asset imports.
- Automatic unit tests and Chromium gameplay smoke tests, screenshots and ZIP export (configuration included separately).
- Push/PR builds of all four examples and manual config selection.

These are functional starter templates with stylized procedural visuals, not photorealistic games. The time-trial variant measures time rather than simulating vehicles. Advanced NPC AI and multiplayer are not bundled into the browser templates; see the native Godot adapter and asset workflow below.

## Local development
Requires Node 22+ and npm. npm ci; npm test; npm run build; npx playwright install chromium; npm run test:game; npm run preview. Select alternative project with GAME_CONFIG=examples/2d.json npm run build (PowerShell: set $env:GAME_CONFIG first). Use CHROMIUM_PATH optionally for existing Chromium.

## Extension
See AGENTS.md, core/config.mjs, plugins/example.mjs and assets/README.md. Plugins run trusted JavaScript during gameplay. Engine adapters expose game.scene and game.player (Phaser after scene creation; Babylon immediately), so extensions can access the native engine.  Don't execute unreviewed plugins from strangers. Asset attribution is copied into export. External asset downloads are opt-in, have allowlisted hosts, size caps and SHA256 verification; licenses are declared by the author, not automatically verified.

## License
MIT for framework code; dependencies and imported assets retain their own licenses.

## Real toolchain expansion
- **Godot**: four pinned upstream Kenney starter projects (3D platformer, racing, 2D match-3, 3D scene); custom project support and Web, Linux, Windows export.
- **Blender**: real model import, scene assembly, GLB and .blend export, PBR preview render, optional mesh decimation.
- **ImageMagick, FFmpeg, Tiled and glTF Transform**: asset optimization, authorized audio conversion and map export.
- **Asset catalog**: curated downloads plus Poly Haven and ambientCG metadata search and a directory of additional asset sources.

See [Toolchain guide](docs/TOOLCHAIN.md) and [catalog](integrations/catalog.json). The browser workflows remain available unchanged. Run the Godot or Asset workflow from Actions for the desired task.

## Unity 6
The Unity adapter generates native editable Unity 6/URP projects from declarative level specifications, with imported assets, third-person controls, vehicles, mission state and PBR materials. Run **Unity 6 - generate, test and export** for license-free project source or an authorized native Unity build. See [Unity setup](docs/UNITY.md) and [example](unity-games/marina.json).
