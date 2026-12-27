import copy,json,tempfile,unittest,sys,hashlib
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import unity_prepare as u
class UnityTests(unittest.TestCase):
    def setUp(self):
        self.config=json.loads((ROOT/'unity-games/marina.json').read_text())
        self.pack=u.manifest(self.config)
    def test_example(self):u.validate(self.config,{a['path'] for a in self.pack})
    def test_missing_model(self):
        self.config['player']['asset']='missing.glb'
        with self.assertRaises(ValueError):u.validate(self.config,{a['path'] for a in self.pack})
    def test_no_procedural_actor_fallback(self):
        self.config['objects']=[]
        with self.assertRaises(ValueError):u.validate(self.config,{a['path'] for a in self.pack})
    def test_path_escape(self):
        self.config['assets']=[dict(path='../secret',license='CC0-1.0',credit='test',sha256='a'*64,local='assets/test.glb')]
        with self.assertRaises(ValueError):u.manifest(self.config)
    def test_untrusted_url(self):
        a=copy.copy(self.pack[0]);a['path']='new.jpg';a['url']='https://example.test/asset'
        self.config['assets']=[a]
        with self.assertRaises(ValueError):u.manifest(self.config)
    def test_materialize_with_verified_fixture(self):
        # Offline fixture tests generator and hashes, not Unity import or rendering.
        payload=b'fixture'; self.config['assetPack']='westport'
        pack=[dict(a,sha256=hashlib.sha256(payload).hexdigest()) for a in self.pack]
        def fetch(args,check): Path(args[args.index('-o')+1]).write_bytes(payload)
        with tempfile.TemporaryDirectory() as d:
            config=Path(d)/'game.json';config.write_text(json.dumps(self.config));out=Path(d)/'project'
            with patch.object(u,'manifest',return_value=pack),patch.object(u.subprocess,'run',side_effect=fetch):
                u.prepare(config,out)
            self.assertTrue((out/'Assets/Framework/Editor/WorldBuilder.cs').exists())
            self.assertEqual((out/'Assets/Art/models/car.glb').read_bytes(),payload)
            self.assertTrue((out/'ASSET-CREDITS.json').exists())
            with self.assertRaises(ValueError):u.prepare(config,out)
if __name__=='__main__':unittest.main()
