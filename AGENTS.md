# AI agent operating guide
1. Read README.md and core/config.mjs. First choose a 2D or 3D template, then edit game.json or create games/name.json with title, seed, world, player, theme, modules, assets and plugins.
2. Use existing modules and adapt templates rather than rebuilding basic movement, UI and state from scratch. To add gameplay, implement a trusted local plugins/name.mjs default function accepting {config,session,ui,game}. For deep engine features edit templates or add an engine adapter; update validator, prepare script and tests accordingly.
3. Do not invent unavailable assets or claim realism the game does not have. Import authorized visuals with SHA256 and provenance. Never add keys or credentials to game.json. Do not use paid APIs by default.
4. Run npm test, GAME_CONFIG=games/name.json npm run build, npm run test:game. Trigger GitHub Build and verify games with config input, or pass complete inline JSON via config_json (no file commit needed). Inspect artifacts and screenshots. Fix failures before claiming completion. The generated ZIP contains a browser game; serve through static HTTP.
5. For new functionality add tests. Keep all custom games original. Do not touch the separate Sandboxgameengine repo.

## Real upstream tools (choose these first)
- Read docs/TOOLCHAIN.md and integrations/catalog.json. Prefer a pinned Kenney Godot starter for genre-specific mechanics instead of rewriting controllers, racing, Match-3 or scene setup. Download source ZIP, customize as an original game, then use custom Godot export.
- For real visuals, use the asset catalog and Blender recipe pipeline; don't replace licensed artwork with simplistic primitives. For existing levels use Tiled and existing GLBs. Include credits and hashes.
- Godot is an independent adapter with native scene/source projects; don't pretend game.json automatically converts all Babylon/Phaser scripts to Godot.
- Run the corresponding GitHub Actions workflow and inspect errors, actual artifacts and licenses. Distinguish tested workflows from optional adapters.

## Unity 6 (native, config-driven)
- For visually ambitious 3D games choose Unity when an authorized editor is available. Read docs/UNITY.md; create unity-games/name.json with imported model roles, PBR surfaces, scene placements and missions. Use the existing reusable Runtime and Editor modules rather than writing another standalone game.
- Run the Unity source workflow first, then the licensed native build when configured. Source ZIP validation is not Unity compilation or gameplay verification. Do not claim AAA output or a running Unity build unless the corresponding tests actually pass.
