# Unity 6 adapter
Use the existing framework, not an engine simulator. Unity is a separate native adapter alongside Phaser/Babylon/Godot. It generates an editable Unity project with actual Unity C# components, URP render settings, glTFast model imports, PBR textures and a declarative scene. The sample Marina Walk is an asset-based visual test area, not AAA art or a complete city. The imported character is stylized. Better art is supplied via the manifest, not by making pretend photorealistic primitives.

## No-license workflow (works without Unity)
Run Actions → **Unity 6 - generate, test and export** with target **source** and either a file path under unity-games/ or inline config JSON. This validates the config, downloads permitted assets with checksums, and produces Unity-Project.zip. The sample uses the existing Westport pack. For a different game use `assetPack` omitted and supply `assets` (local assets/ files or approved HTTPS URLs and SHA256, license and credit); define player, vehicle, world objects, surfaces, sky and missions. Existing game.json (Phaser/Babylon) retains its separate schema. The same renderer, controls and mission modules are reused for every Unity project.

## Editor / native build
Install Unity Hub and Unity **6000.0.62f1** with Web Build Support and/or the target-platform module, using an authorized Unity license. Extract Unity-Project.zip and open the extracted project in Unity Hub. Select **AI Game Framework → Generate Game Scene** in the editor; open Assets/Generated/World.unity and press Play. Mouse right-drag rotates camera, WASD walks/drives, Shift runs, E enters/exits, Space brakes. The framework supplies collision, camera, vehicle rigidbody, mission rewards, local progress save, URP ACES/bloom, HDR sky, material maps, and imported models.

For a licensed local CLI, from inside generated project:
```sh
/path/to/Unity -batchmode -quit -projectPath "$PWD" -buildTarget WebGL -executeMethod AIGameFramework.WorldBuilder.Build -logFile unity-build.log
```
For a licensed hosted build, choose WebGL, StandaloneWindows64 or StandaloneLinux64 in Actions. The GameCI implementation requires authorized Unity activation secrets (see https://game.ci/docs/github/activation/). Unity Personal may be used if eligible; no paid AI API is required, and no credentials are requested in game config. Do not share passwords or license keys in chat. Repository Secrets are managed by the owner. The build job deliberately fails if activation isn't configured; the previous source artifact remains available. The editor build uses Unity BuildPipeline and fails on a non-success report. Browser export is packaged for static HTTP, not file://.

## Extend
Add trusted reusable C# components to integrations/unity/Assets/Framework/Runtime, editor generation to Editor/WorldBuilder.cs, and corresponding config validation in tools/unity_prepare.py. Import Blender-prepared GLB/FBX assets with the existing asset workflow; copy authorized outputs into assets/ and declare them. Never assume a model has animations, collisions, LODs, or photorealistic quality just because Unity imports it. No Unity binary, Asset Store package, or proprietary assets are redistributed.
