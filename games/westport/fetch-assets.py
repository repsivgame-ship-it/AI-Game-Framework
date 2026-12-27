import concurrent.futures,hashlib,json,subprocess
from pathlib import Path
root=Path(__file__).parent
manifest=json.loads((root/'assets.json').read_text())
dest=root/'web/public/art';dest.mkdir(parents=True,exist_ok=True)
def fetch(a):
 p=dest/a['path'];p.parent.mkdir(parents=True,exist_ok=True)
 key='sha256' if a.get('sha256') else 'md5'
 def valid():return p.exists() and hashlib.new(key,p.read_bytes()).hexdigest()==a[key]
 if not valid():
  subprocess.run(['curl','-fsS','--retry','2','--max-time','90','--user-agent','AI-Game-Framework/Westport','-o',str(p),a['url']],check=True)
  if not valid():raise RuntimeError('Asset integrity mismatch '+a['path'])
 return a['path']
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
 for p in pool.map(fetch,manifest):print(p)
(dest/'credits.json').write_text(json.dumps(manifest,indent=2))
