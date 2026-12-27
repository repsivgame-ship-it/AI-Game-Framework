#!/usr/bin/env python3
"""Declarative pipelines for upstream programs. No arbitrary shell instructions from JSON."""
import sys, argparse, hashlib, json, os, re, shutil, subprocess, tempfile, urllib.parse, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CATALOG=json.loads((ROOT/"integrations/catalog.json").read_text())
HOSTS={"raw.githubusercontent.com","dl.polyhaven.org","kenney.nl","www.kenney.nl","ambientcg.com","download.ambientcg.com","api.polyhaven.com","codeload.github.com"}
LIMIT=150*1024*1024
def check_url(url):
    u=urllib.parse.urlparse(url)
    if u.scheme!="https" or u.hostname not in HOSTS or u.username or u.password or u.port not in (None,443): raise ValueError("Source not allowlisted")
def run(cmd, **kwargs):
    print("+",*map(str,cmd),flush=True,file=sys.stderr)
    subprocess.run(list(map(str,cmd)),check=True,timeout=600,**kwargs)
def digest(p):
    with p.open("rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def download(url,p,sha=None):
    check_url(url);p.parent.mkdir(parents=True,exist_ok=True)
    # No redirect for arbitrary asset URLs; curated codeload URLs are direct.
    run(["curl","--fail","--silent","--show-error","--proto","=https","--user-agent","AI-Game-Framework/0.2 (https://github.com/repsivgame-ship-it/AI-Game-Framework)","--max-time","120","--max-filesize",LIMIT,"-o",p,url])
    if not p.is_file() or p.stat().st_size>LIMIT: raise ValueError("Invalid download")
    if sha and digest(p)!=sha.lower(): p.unlink();raise ValueError("SHA256 mismatch")
def under(base,p,exists=False):
    if not isinstance(p,str) or not p or Path(p).is_absolute(): raise ValueError("Relative path required")
    target=(base/p).resolve()
    if not target.is_relative_to(base.resolve()): raise ValueError("Unsafe path")
    if exists and not target.is_file(): raise FileNotFoundError(target)
    return target
def safe_unzip(archive,dest):
    with zipfile.ZipFile(archive) as z:
        if sum(i.file_size for i in z.infolist())>600*1024*1024 or len(z.infolist())>20000: raise ValueError("Archive too large")
        for i in z.infolist():
            if (i.external_attr>>16)&0o170000==0o120000: raise ValueError("No archive symlinks")
            q=under(dest,i.filename)
            if i.is_dir(): q.mkdir(parents=True,exist_ok=True)
            else:
                q.parent.mkdir(parents=True,exist_ok=True)
                with z.open(i) as s,q.open("wb") as d: shutil.copyfileobj(s,d)
def asset_search(provider,query,kind):
    if provider=="polyhaven": url="https://api.polyhaven.com/assets?"+urllib.parse.urlencode({"t":kind or "models"})
    elif provider=="ambientcg": url="https://ambientcg.com/api/v2/full_json?"+urllib.parse.urlencode({"q":query,"limit":20})
    else: raise ValueError("Search provider unknown")
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/"result.json";download(url,p);data=json.loads(p.read_text())
    if provider=="polyhaven":
        result=[{"id":k,"name":v.get("name",k),"categories":v.get("categories",[]),"files":"https://api.polyhaven.com/files/"+k} for k,v in data.items() if query.lower() in (k+" "+str(v.get("name",""))+" "+str(v.get("categories",[]))).lower()][:30]
    else: result=data.get("foundAssets",[])
    print(json.dumps(result,indent=2))
def starter(id,out):
    info=CATALOG["godot"][id]
    with tempfile.TemporaryDirectory() as temp:
        tmp=Path(temp);archive=tmp/"starter.zip"
        download("https://codeload.github.com/"+info["repo"]+"/zip/"+info["ref"],archive)
        safe_unzip(archive,tmp/"unpacked")
        projects=list((tmp/"unpacked").rglob("project.godot"))
        if len(projects)!=1: raise RuntimeError("Expected one Godot project")
        if out.exists():raise FileExistsError(out)
        shutil.copytree(projects[0].parent,out,ignore=shutil.ignore_patterns(".git",".github",".godot","screenshots"))
    (out/"AGF-SOURCE.json").write_text(json.dumps(info,indent=2))
def pipeline(spec,output):
    output=output.resolve();output.mkdir(parents=True,exist_ok=True)
    tasks=spec.get("steps")
    if not isinstance(tasks,list) or not 1<=len(tasks)<=40: raise ValueError("1 to 40 steps required")
    provenance={}
    def inp(name):
        out=under(output,name)
        if out.is_file():return out
        return under(ROOT/"assets",name,True)
    def dest(name):
        p=under(output,name)
        if p.exists(): raise ValueError("Output already exists: "+name)
        p.parent.mkdir(parents=True,exist_ok=True);return p
    def inherit(source,p):
        info=provenance.get(str(source.relative_to(output))) if source.is_relative_to(output) else None
        if info:provenance[str(p.relative_to(output))]=info
    for task in tasks:
        op=task["tool"]
        if op=="fetch":
            entry=CATALOG["assets"][task["id"]] if "id" in task else task
            if entry.get("license") not in {"CC0-1.0","CC-BY-4.0","MIT","owned"} or not entry.get("credit") or not re.fullmatch("[a-fA-F0-9]{64}",entry.get("sha256","")):raise ValueError("Every source needs license, credit and hash")
            p=dest(task.get("output",entry.get("filename")))
            if p.suffix.lower() not in {".glb",".gltf",".fbx",".obj",".blend",".png",".jpg",".webp",".zip",".tif",".exr",".hdr"}:raise ValueError("Visual assets only")
            download(entry["url"],p,entry["sha256"]);provenance[str(p.relative_to(output))]={k:entry[k] for k in ("url","credit","license","sha256")}
        elif op=="unpack":
            src=inp(task["input"]);p=dest(task["output"]);p.mkdir();safe_unzip(src,p)
            for file in p.rglob("*"):
                if file.is_file():inherit(src,file)
        elif op=="blender":
            p=dest(task["output"])
            if p.suffix.lower()!=".glb":raise ValueError("Blender output must be .glb")
            models=[]
            credits=[]
            for item in task.get("models",[]):
                source=inp(item["input"]);m={**item,"file":str(source)}
                if not 0.01<=m.get("decimate",1)<=1: raise ValueError("Invalid decimation")
                models.append(m)
                if source.is_relative_to(output):
                    meta=provenance.get(str(source.relative_to(output)))
                    if meta:credits.append(meta)
            if not models:raise ValueError("Blender requires existing models")
            info=None
            if len(credits)==len(models):
                licenses={c["license"] for c in credits}
                info={"credit":"; ".join(dict.fromkeys(c["credit"] for c in credits)), "license":next(iter(licenses)) if len(licenses)==1 else "mixed", "sources":credits}
                provenance[str(p.relative_to(output))]=info
            args={"models":models,"output":str(p)}
            for key,ext in [("blend",".blend"),("preview",".png")]:
                if task.get(key):
                    q=dest(task[key])
                    if q.suffix!=ext:raise ValueError("Invalid "+key)
                    args[key]=str(q)
                    if info:provenance[str(q.relative_to(output))]=info
            with tempfile.TemporaryDirectory() as tmp:
                job=Path(tmp)/"job.json";job.write_text(json.dumps(args))
                run(["blender","--background","--factory-startup","--disable-autoexec","--python-exit-code","1","--python",ROOT/"tools/blender/convert.py","--",job])
        elif op=="image":
            src=inp(task["input"]);p=dest(task["output"]);size=int(task.get("max_size",1024))
            if not 1<=size<=4096 or p.suffix.lower() not in {".png",".jpg",".webp"}:raise ValueError("Invalid image parameters")
            run([shutil.which("magick") or "convert",src,"-resize",f"{size}x{size}>","-strip",p]);inherit(src,p)
        elif op=="audio":
            # User's existing audio only, no external music fetch.
            src=under(ROOT/"assets",task["input"],True);p=dest(task["output"])
            if p.suffix.lower() not in {".ogg",".wav"}:raise ValueError("Audio output must be ogg or wav")
            run(["ffmpeg","-nostdin","-v","error","-i",src,"-vn","-ar","48000",p])
        elif op=="tiled":
            src=inp(task["input"]);p=dest(task["output"])
            if p.suffix!=".json" or src.suffix!=".tmx":raise ValueError("TMX to JSON only")
            run(["tiled","--export-map",src,p],env={**os.environ,"QT_QPA_PLATFORM":"offscreen"})
        elif op=="gltf-optimize":
            src=inp(task["input"]);p=dest(task["output"])
            if src.suffix!=".glb" or p.suffix!=".glb":raise ValueError("GLB input/output required")
            run(["npx","--yes","--package=@gltf-transform/cli@4.1.1","gltf-transform","optimize",src,p,"--compress","false"],cwd=ROOT);inherit(src,p)
        else: raise ValueError("Unknown tool "+op)
    (output/"provenance.json").write_text(json.dumps(provenance,indent=2))
    publish=[]
    for item in spec.get("publish",[]):
        file=under(output,item["file"],True)
        name=item.get("name",file.name)
        if not re.fullmatch(r"[a-zA-Z0-9_-]+\.(glb|png|jpg|webp|svg)",name):raise ValueError("Invalid publish asset name")
        source=provenance.get(str(file.relative_to(output)),{})
        credit=item.get("credit",source.get("credit"))
        license=item.get("license",source.get("license"))
        if license not in {"CC0-1.0","CC-BY-4.0","MIT","owned"} or not credit:raise ValueError("Publish needs valid credit and license")
        publish.append({"name":name,"file":str(file.relative_to(output)),"sha256":digest(file),"credit":credit,"license":license})
    (output/"publish.json").write_text(json.dumps(publish,indent=2))
    print("Pipeline completed:",output)
def main():
    parser=argparse.ArgumentParser();sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("catalog")
    s=sub.add_parser("search");s.add_argument("provider",choices=["polyhaven","ambientcg"]);s.add_argument("query");s.add_argument("--kind",default="models")
    s=sub.add_parser("starter");s.add_argument("id",choices=CATALOG["godot"]);s.add_argument("output",type=Path)
    s=sub.add_parser("run");s.add_argument("recipe",type=Path);s.add_argument("output",type=Path)
    a=parser.parse_args()
    if a.command=="catalog":print(json.dumps(CATALOG,indent=2))
    elif a.command=="search":asset_search(a.provider,a.query,a.kind)
    elif a.command=="starter":starter(a.id,a.output.resolve())
    else:pipeline(json.loads(a.recipe.read_text()),a.output)
if __name__=="__main__":main()
