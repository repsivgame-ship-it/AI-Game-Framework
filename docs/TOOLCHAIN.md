# Real tools and integrations

Run the repository's Actions, not a bespoke game engine.

## Godot
The Godot workflow installs the official editor and matching export templates, downloads a **pinned upstream** Kenney starter, imports all resources, launches the real project headlessly, exports Web/Linux/Windows, and uploads source and exported ZIPs. Original license files and all licensed starter assets are kept. Use the source ZIP as the base for an original game; change levels, gameplay, artwork, characters and UI. Custom projects under godot-projects/ can use all native Godot features: physics, animation, navigation, shaders, multiplayer and editor plugins. The built-in starter smoke test only verifies startup (not a full playthrough).

- kenney-platformer: 3D platformer with controller, camera, coins, double jump and gamepad.
- kenney-racing: arcade vehicle controller and GridMap track.
- kenney-match3: 2D match-three template and effects.
- kenney-city-builder: grid-based city building, structure assets, camera, save/load and sample map.
- kenney-scene: Mini Arena assets and a 3D scene foundation, not a game.

Source: integrations/catalog.json. Each upstream project is pinned to a Git commit. All are MIT code with CC0 assets; retain the included license. Sound effects are included as authored in the starter projects; no external music is retrieved.

## Asset workflow
Assets - Blender, textures, maps and conversion accepts a recipe JSON. Tools are installed on the runner automatically. Each step reads actual asset files and invokes the real program. An empty recipe input runs a proven Khronos GLB -> Blender -> PNG/WebP and Tiled TMX conversion example.

| tool | inputs | output |
| --- | --- | --- |
| fetch | catalog id or URL, SHA256, license and credit | downloaded visual asset |
| unpack | zip file | extracted directory |
| blender | existing GLB/glTF/FBX/OBJ/PLY/STL/BLEND models; transforms + optional mesh decimation | textured GLB; optional .blend and PNG preview |
| image | existing image; max_size | PNG/JPG/WebP |
| tiled | existing .tmx | Tiled JSON map |
| audio | authorized local assets/*.wav etc. only | WAV/OGG via FFmpeg |
| gltf-optimize | existing GLB | optimized GLB via glTF Transform CLI (output size depends on input and settings) |

Example:
```json
{"steps":[
  {"tool":"fetch","id":"khronos-avocado","output":"avocado.glb"},
  {"tool":"blender","models":[{"input":"avocado.glb","position":[0,0,0],"rotation":[0,0,0],"scale":5}],"output":"scene.glb","blend":"scene.blend","preview":"scene.png"},
  {"tool":"image","input":"scene.png","output":"scene.webp","max_size":512}
]}
```

Source files can be committed in assets/ or created by earlier steps. Paths must be relative to assets/ or output. The recipe runner does not allow arbitrary shell commands. Blender does not synthesize missing art: it converts and assembles real supplied models. Decimation is opt-in and not suitable for every skinned model. No paid APIs are required for these workflows.

## Asset discovery
```sh
python tools/pipeline.py catalog
python tools/pipeline.py search polyhaven wood --kind textures
python tools/pipeline.py search ambientcg wood
python tools/pipeline.py starter kenney-platformer /tmp/game
python tools/pipeline.py run recipes/asset-demo.json /tmp/asset-output
```
Poly Haven and ambientCG search adapters return metadata; select the actual file URL and SHA256, then fetch the desired visual asset through a recipe. Poly Haven glTF files can have companion textures/buffers: download the whole authorized pack or supply all companion files. Direct downloads require a verified digest. Kenney, Quaternius, KayKit and OpenGameArt also appear in the provider directory; they are not all automated search APIs. Provider terms and individual licenses still apply. The verified Khronos asset and licensed Kenney project downloads work without accounts.

## Use results in browser games
For one-click builds, supply an asset recipe in the browser build workflow’s asset_recipe_json field and include a top-level publish array, e.g. [{"file":"scene.glb","name":"scene.glb"}]. Published visual assets are automatically hash-checked and attached to the game config. Alternatively, download asset-pack.zip, extract the desired GLB or image under assets/ in the repo, compute SHA256, add its name/path/credit/license to game.json, and run Build and verify games. The existing browser engine accepts GLB, PNG, JPG, WebP or SVG. Use plugins for arbitrary scene placement and gameplay. A Godot project can import the same GLB directly or use Tiled data via a plugin. No runtime external CDN is needed.

## Extensions
Add trusted native project code or a new operation in tools/pipeline.py; register it in documentation, add a recipe and test. Avoid copying proprietary game assets. A future adapter may integrate other tools if licenses, access and automation permit. MakeHuman and Mixamo are not installed or claimed as working integrations.
