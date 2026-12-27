"""Generate real Unity project source, with checked assets and declarative levels."""
import argparse, concurrent.futures, hashlib, json, math, re, shutil, subprocess
from pathlib import Path
from urllib.parse import urlparse
ROOT=Path(__file__).resolve().parents[1]
TEMPLATE=ROOT/'integrations/unity'
HOSTS={'raw.githubusercontent.com','dl.polyhaven.org','cdn.polyhaven.com','kenney.nl','www.kenney.nl'}
LICENSES={'CC0-1.0','CC-BY-4.0','MIT','owned'}
def require(condition,msg):
    if not condition: raise ValueError(msg)
def relpath(value):
    require(isinstance(value,str) and re.fullmatch(r'[A-Za-z0-9_./-]+',value) and not value.startswith('/') and '..' not in value.split('/'), 'Invalid asset path')
    return value
def number(x,lo=-10000,hi=10000):
    require(type(x) in (float,int) and math.isfinite(x) and lo<=x<=hi,'Invalid number'); return x
def validate(c,files):
    require(c.get('engine')=='unity' and c.get('template')=='3d-open-world','Expected Unity 3D open-world template')
    require(isinstance(c.get('title'),str) and 0<len(c['title'])<=80,'Invalid title')
    require(c.get('quality') in ('balanced','high'),'Invalid quality')
    def vector(v): require(isinstance(v,list) and len(v)==3,'Invalid vector'); [number(x) for x in v]
    def asset(p,exts): require(relpath(p) in files and Path(p).suffix.lower() in exts,'Missing/invalid asset '+str(p))
    def model(o):
        asset(o['asset'],{'.glb','.gltf','.fbx','.obj'}); vector(o['position']); number(o.get('yaw',0)); number(o['size'],.05,500)
    model(c['player']); model(c['vehicle'])
    require(isinstance(c['objects'],list) and 1<=len(c['objects'])<=1000,'Objects required')
    for o in c['objects']: model(o)
    require(isinstance(c['surfaces'],list) and 1<=len(c['surfaces'])<=150,'Surfaces required')
    for o in c['surfaces']:
        vector(o['position']); vector(o['size']); require(all(x>0 for x in o['size']),'Positive surface dimensions required')
        number(o.get('tiling',1),.01,1000)
        for k in ('albedo','normal','arm'): asset(o[k],{'.png','.jpg','.jpeg'})
    require(isinstance(c['missions'],list) and 1<=len(c['missions'])<=100,'Mission list required')
    for m in c['missions']:
        vector(m['position']); require(isinstance(m['title'],str) and 0<len(m['title'])<=100,'Invalid mission'); number(m['radius'],.2,30); number(m['reward'],0,100000)
    asset(c['sky'],{'.hdr','.exr'})
    number(c['player']['speed'],1,15); number(c['vehicle']['speed'],2,35)
    require(set(c.get('modules',[]))<= {'walking','driving','missions','save'},'Unknown module')
    require({'walking','driving','missions'}<=set(c['modules']),'Core modules required')
def manifest(c):
    result=[]
    if c.get('assetPack')=='westport': result.extend(json.loads((ROOT/'games/westport/assets.json').read_text()))
    elif c.get('assetPack'): raise ValueError('Unknown asset pack')
    result.extend(c.get('assets',[]))
    used=set()
    for a in result:
        p=relpath(a['path']); require(p not in used,'Duplicate asset '+p);used.add(p)
        require(a.get('license') in LICENSES and isinstance(a.get('credit'),str) and a['credit'].strip(),'Missing provenance')
        key='sha256' if a.get('sha256') else 'md5'; require(re.fullmatch('[a-f0-9]{64}' if key=='sha256' else '[a-f0-9]{32}',a.get(key,'')),'Missing digest')
        require(bool(a.get('url'))!=bool(a.get('local')),'Exactly one source required')
        if a.get('url'):
            u=urlparse(a['url']); require(u.scheme=='https' and u.hostname in HOSTS and not u.username and not u.password,'Invalid asset host')
        else: require(relpath(a['local']).startswith('assets/'),'Local files must be in assets/')
    return result
def prepare(config,out,validate_only=False):
    c=json.loads(config.read_text()); pack=manifest(c); validate(c,{a['path'] for a in pack})
    if validate_only: return c
    require(not out.exists(),'Output already exists; choose an empty new path')
    shutil.copytree(TEMPLATE,out)
    target=out/'Assets/Art'; target.mkdir()
    def fetch(a):
        dst=target/a['path'];dst.parent.mkdir(parents=True,exist_ok=True)
        if a.get('local'):
            src=(ROOT/a['local']).resolve(); require(src.is_relative_to(ROOT/'assets'),'Local asset escapes assets/');shutil.copyfile(src,dst)
        else:
            subprocess.run(['curl','-fsS','--retry','2','--max-time','120','--max-filesize','100000000','-o',str(dst),a['url']],check=True)
        key='sha256' if a.get('sha256') else 'md5'
        require(hashlib.new(key,dst.read_bytes()).hexdigest()==a[key],'Asset integrity mismatch '+a['path'])
        print('Verified',a['path'])
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool: list(pool.map(fetch,pack))
    (out/'Assets/Framework/game-config.json').write_text(json.dumps(c,indent=2))
    (out/'ASSET-CREDITS.json').write_text(json.dumps(pack,indent=2))
    shutil.copyfile(ROOT/'LICENSE',out/'FRAMEWORK-LICENSE.txt')
    return c
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('config',type=Path);p.add_argument('output',type=Path);p.add_argument('--validate-only',action='store_true'); a=p.parse_args()
    c=prepare(a.config,a.output,a.validate_only);print('Unity configuration valid:',c['title'])
