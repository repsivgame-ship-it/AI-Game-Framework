# Parcel District

An original Godot 4.6 delivery game built with AI Game Framework. Collect eight packages and deliver them before the shift ends. Each delivery earns money and adds time; after three deliveries hold Turbo. The yellow marker and minimap show the next objective. Finish the shift for a time bonus and try to beat your best score.

- Keyboard: WASD / arrow keys, Shift for turbo, Escape or P to pause.
- Touch: onscreen arrows, Turbo and Pause.
- Visual assets: Kenney's CC0 City Builder and Racing models, from pinned upstream commits. The importer downloads only selected visual files and their texture dependencies, not upstream game code or levels. See ASSET-CREDITS.json generated at build.
- Original city layout, delivery progression, UI and code.
- Local: python import_assets.py, then open project.godot in Godot.
- CLI test: godot --headless --path . --editor --import && godot --headless --path . -- --self-test
- GitHub Actions: Parcel District – build and playtest exports a web build, sources and screenshots.
