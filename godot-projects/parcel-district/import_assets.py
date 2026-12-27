"""Downloads licensed visual assets only from two pinned Kenney starter kits."""
import hashlib, json, os, shutil, subprocess, tempfile, zipfile
from pathlib import Path
ROOT=Path(__file__).parent
SOURCES={
 "city":("Starter-Kit-City-Builder","4535092b740b378b700efd9df9e27a631815b84a",[
  "building-garage","building-small-a","building-small-b","building-small-c","building-small-d",
  "grass-trees-tall","grass-trees","grass","pavement-fountain","pavement","road-corner","road-intersection","road-split","road-straight-lightposts","road-straight"]),
 "vehicles":("Starter-Kit-Racing","2f2e5f2646dda89cb21d4e8539bab60c6e955dc8",[
  "vehicle-truck-yellow","vehicle-truck-red","vehicle-truck-green","vehicle-truck-purple"])
}
manifest=[]
with tempfile.TemporaryDirectory() as temp:
 for key,(repo,ref,models) in SOURCES.items():
  local=os.getenv("PARCEL_"+key.upper()+"_ZIP")
  archive=Path(local) if local else Path(temp)/(key+".zip")
  url=f"https://codeload.github.com/KenneyNL/{repo}/zip/{ref}"
  if not local:subprocess.run(["curl","-fsS","--max-time","90","--retry","2",url,"-o",str(archive)],check=True)
  target=ROOT/"art"/key;target.mkdir(parents=True,exist_ok=True)
  prefix=repo+"-"+ref+"/"
  with zipfile.ZipFile(archive) as z:
   for file in ["models/"+v+".glb" for v in models]+["models/Textures/colormap.png"]:
    data=z.read(prefix+file)
    dest=target/Path(file).relative_to("models")
    dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    manifest.append({"file":str(dest.relative_to(ROOT)),"sha256":hashlib.sha256(data).hexdigest(),"license":"CC0-1.0","credit":"Kenney.nl","source":f"https://github.com/KenneyNL/{repo}/tree/{ref}"})
   for license_file in ["LICENSE","LICENSE.md","LICENSE.txt"]:
    try: (target/"LICENSE.upstream.txt").write_bytes(z.read(prefix+license_file));break
    except KeyError:pass
(ROOT/"ASSET-CREDITS.json").write_text(json.dumps(manifest,indent=2))
print(f"Imported {len(manifest)} licensed asset files.")
