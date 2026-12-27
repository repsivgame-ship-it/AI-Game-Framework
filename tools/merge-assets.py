"""Attach explicitly published pipeline assets to the selected browser game config."""
import hashlib,json,os,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
relative=os.environ["GAME_CONFIG"]
if not re.fullmatch(r"(game\.json|examples/[a-zA-Z0-9_-]+\.json|games/[a-zA-Z0-9_-]+\.json)",relative):raise ValueError("Invalid game path")
config=root/relative
generated=root/"assets/generated"
entries=json.loads((generated/"publish.json").read_text())
if not entries:raise ValueError("Recipe must explicitly publish at least one visual asset")
game=json.loads(config.read_text())
for item in entries:
    path=(generated/item["file"]).resolve()
    if not path.is_relative_to(generated.resolve()) or not path.is_file():raise ValueError("Invalid asset path")
    data=item.copy();data.pop("file");data["path"]=str(path.relative_to(root))
    with path.open("rb") as stream:
        if hashlib.file_digest(stream,"sha256").hexdigest()!=data["sha256"]:raise ValueError("Asset digest mismatch")
    game.setdefault("assets",[]).append(data)
config.write_text(json.dumps(game,indent=2))
