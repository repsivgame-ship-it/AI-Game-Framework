# AI agent operating guide
1. Read README.md and core/config.mjs. First choose a 2D or 3D template, then edit game.json or create games/name.json with title, seed, world, player, theme, modules, assets and plugins.
2. Use existing modules and adapt templates rather than rebuilding basic movement, UI and state from scratch. To add gameplay, implement a trusted local plugins/name.mjs default function accepting {config,session,ui,game}. For deep engine features edit templates or add an engine adapter; update validator, prepare script and tests accordingly.
3. Do not invent unavailable assets or claim realism the game does not have. Import authorized visuals with SHA256 and provenance. Never add keys or credentials to game.json. Do not use paid APIs by default.
4. Run npm test, GAME_CONFIG=games/name.json npm run build, npm run test:game. Trigger GitHub Build and verify games with config input. Inspect artifacts and screenshots. Fix failures before claiming completion. The generated ZIP contains a browser game; serve through static HTTP.
5. For new functionality add tests. Keep all custom games original. Do not touch the separate Sandboxgameengine repo.
