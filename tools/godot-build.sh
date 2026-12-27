#!/usr/bin/env bash
# Native Godot import and export; no custom renderer.
set -euo pipefail
project="$(realpath "$1")"
platform="$2"
mkdir -p "$3"
out="$(realpath "$3")"
godot="${GODOT_BIN:-godot}"
case "$platform" in
  web) engine_platform="Web"; target="index.html"; opts=$'variant/extensions_support=false\nvariant/thread_support=false';;
  linux) engine_platform="Linux"; target="game.x86_64"; opts=$'binary_format/embed_pck=true';;
  windows) engine_platform="Windows Desktop"; target="game.exe"; opts=$'binary_format/embed_pck=true';;
  *) echo "Invalid platform"; exit 1;;
esac
test -f "$project/project.godot"
# Keep the upstream project, scenes and scripts; add one export preset.
# Compatibility renderer is needed for Web export.
if [ "$platform" = web ]; then
  python - "$project/project.godot" <<'PY'
from pathlib import Path
import sys,re
p=Path(sys.argv[1]);s=p.read_text()
if "[rendering]" not in s:s+="\n[rendering]\n"
s=re.sub(r'^renderer/rendering_method(?:\.mobile)?=.*\n?','',s,flags=re.M)
s=s.replace("[rendering]","[rendering]\nrenderer/rendering_method=\"gl_compatibility\"\nrenderer/rendering_method.mobile=\"gl_compatibility\"",1)
p.write_text(s)
PY
fi
# If project has a custom AGF preset, preserve original presets as a backup.
if [ -f "$project/export_presets.cfg" ]; then cp "$project/export_presets.cfg" "$project/export_presets.original.cfg"; fi
cat > "$project/export_presets.cfg" <<EOF
[preset.0]
name="AGF"
platform="$engine_platform"
runnable=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter="*.json,*.txt,*.md"
exclude_filter=""
export_path=""
script_export_mode=2
[preset.0.options]
$opts
EOF
"$godot" --headless --path "$project" --editor --import 2>&1 | tee "$out/../import.log"
"$godot" --headless --path "$project" --quit-after 120 2>&1 | tee "$out/../runtime.log"
if grep -E 'SCRIPT ERROR:|Parse Error:|Failed to load script' "$out/../runtime.log" "$out/../import.log"; then exit 1; fi
"$godot" --headless --path "$project" --export-release AGF "$out/$target" 2>&1 | tee "$out/../export.log"
test -s "$out/$target"
# Preserve upstream licensing alongside exported game.
find "$project" -maxdepth 1 -iname 'license*' -exec cp {} "$out/" \;
if [ -f "$project/AGF-SOURCE.json" ]; then cp "$project/AGF-SOURCE.json" "$out/"; fi
