using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Animations;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
namespace AIGameFramework {
 public static class WorldBuilder {
  const string Generated="Assets/Generated";
  const string ScenePath=Generated+"/World.unity";
  static T Load<T>(string p) where T:UnityEngine.Object {
   var a=AssetDatabase.LoadAssetAtPath<T>("Assets/Art/"+p);
   if(a==null)throw new System.Exception("Missing imported asset: "+p);
   return a;
  }
  static void FinishAsset(UnityEngine.Object asset,string name){AssetDatabase.CreateAsset(asset,Generated+"/"+name+".asset");}
  static Bounds BoundsOf(GameObject o){
   var renderers=o.GetComponentsInChildren<Renderer>(true);if(renderers.Length==0)throw new System.Exception("No mesh renderer: "+o.name);
   Bounds b=renderers[0].bounds;foreach(var r in renderers)b.Encapsulate(r.bounds);return b;
  }
  static GameObject Model(ModelSpec spec,string name,bool heightScale){
   var source=Load<GameObject>(spec.asset);
   var parent=new GameObject(name);var child=(GameObject)PrefabUtility.InstantiatePrefab(source);
   if(child==null)throw new System.Exception("Could not instantiate "+spec.asset);
   child.transform.SetParent(parent.transform,false);
   var b=BoundsOf(child);float dimension=heightScale?b.size.y:Mathf.Max(b.size.x,b.size.z);
   if(dimension<.0001f)throw new System.Exception("Invalid model size: "+spec.asset);
   child.transform.localScale*=spec.size/dimension;b=BoundsOf(child);
   child.transform.position-=new Vector3(b.center.x,b.min.y,b.center.z);
   if(spec.collision){b=BoundsOf(child);var col=parent.AddComponent<BoxCollider>();col.center=b.center;col.size=b.size;}
   parent.transform.SetPositionAndRotation(WorldConfig.Vec(spec.position),Quaternion.Euler(0,spec.yaw,0));return parent;
  }
  static Texture2D Texture(string p,bool normal=false,bool linear=false,bool readable=false){
   string path="Assets/Art/"+p;
   if(AssetImporter.GetAtPath(path) is TextureImporter importer){
    importer.textureType=normal?TextureImporterType.NormalMap:TextureImporterType.Default;
    importer.sRGBTexture=!normal&&!linear;importer.isReadable=readable;importer.mipmapEnabled=true;importer.anisoLevel=8;importer.SaveAndReimport();
   }return Load<Texture2D>(p);
  }
  static Material SurfaceMaterial(SurfaceSpec s,int i){
   var m=new Material(Shader.Find("Universal Render Pipeline/Lit"));
   m.SetTexture("_BaseMap",Texture(s.albedo));m.SetTexture("_BumpMap",Texture(s.normal,true));
   var packed=Texture(s.arm,false,true,true);var pixels=packed.GetPixels32();var metallic=new Color32[pixels.Length];var occlusion=new Color32[pixels.Length];
   for(int n=0;n<pixels.Length;n++){var p=pixels[n];metallic[n]=new Color32(p.b,p.b,p.b,(byte)(255-p.g));occlusion[n]=new Color32(p.r,p.r,p.r,255);}
   var mt=new Texture2D(packed.width,packed.height,TextureFormat.RGBA32,true,true);mt.SetPixels32(metallic);mt.Apply();
   var ao=new Texture2D(packed.width,packed.height,TextureFormat.RGBA32,true,true);ao.SetPixels32(occlusion);ao.Apply();
   FinishAsset(mt,"metallic-"+i);FinishAsset(ao,"occlusion-"+i);
   m.SetTexture("_MetallicGlossMap",mt);m.SetTexture("_OcclusionMap",ao);m.SetFloat("_Metallic",1);m.SetFloat("_Smoothness",1);
   m.EnableKeyword("_NORMALMAP");m.EnableKeyword("_METALLICSPECGLOSSMAP");m.EnableKeyword("_OCCLUSIONMAP");
   m.SetTextureScale("_BaseMap",new Vector2(s.size[0]/s.tiling,s.size[2]/s.tiling));
   AssetDatabase.CreateAsset(m,Generated+"/surface-"+i+".mat");return m;
  }
  [MenuItem("AI Game Framework/Generate Game Scene")]
  public static void Generate(){
   var config=JsonUtility.FromJson<WorldConfig>(File.ReadAllText("Assets/Framework/game-config.json"));
   if(config==null||config.engine!="unity")throw new System.Exception("Invalid config");
   var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
   if(AssetDatabase.IsValidFolder(Generated))AssetDatabase.DeleteAsset(Generated);
   AssetDatabase.CreateFolder("Assets","Generated");
   var renderer=ScriptableObject.CreateInstance<UniversalRendererData>();FinishAsset(renderer,"Renderer");
   var urp=UniversalRenderPipelineAsset.Create(renderer);urp.supportsHDR=true;urp.msaaSampleCount=config.quality=="high"?4:2;urp.shadowDistance=config.quality=="high"?120:55;
   FinishAsset(urp,"URP");GraphicsSettings.defaultRenderPipeline=urp;QualitySettings.renderPipeline=urp;
   // glTFast selects its material generator from the current render pipeline.
   // Force model reimport after URP has been selected, not before.
   foreach(string path in Directory.GetFiles("Assets/Art","*",SearchOption.AllDirectories)){
    var ext=Path.GetExtension(path).ToLowerInvariant();
    if(ext==".glb"||ext==".gltf")AssetDatabase.ImportAsset(path.Replace('\\','/'),ImportAssetOptions.ForceUpdate|ImportAssetOptions.ForceSynchronousImport);
   }
   var sky=new Material(Shader.Find("Skybox/Panoramic"));sky.SetTexture("_MainTex",Load<Texture2D>(config.sky));sky.SetFloat("_Exposure",.9f);
   RenderSettings.skybox=sky;AssetDatabase.CreateAsset(sky,Generated+"/Sky.mat");RenderSettings.ambientMode=AmbientMode.Skybox;RenderSettings.ambientIntensity=1f;RenderSettings.reflectionIntensity=1;
   var light=new GameObject("Sun").AddComponent<Light>();light.type=LightType.Directional;light.color=new Color(1,.93f,.81f);light.intensity=2.3f;light.shadows=LightShadows.Soft;light.transform.rotation=Quaternion.Euler(43,-35,0);
   RenderSettings.sun=light;
   var volume=new GameObject("Color grading").AddComponent<Volume>();volume.isGlobal=true;var profile=ScriptableObject.CreateInstance<VolumeProfile>();FinishAsset(profile,"PostProcessing");volume.sharedProfile=profile;
   var tone=profile.Add<Tonemapping>();tone.mode.Override(TonemappingMode.ACES);var bloom=profile.Add<Bloom>();bloom.intensity.Override(.16f);bloom.threshold.Override(1.3f);AssetDatabase.AddObjectToAsset(tone,profile);AssetDatabase.AddObjectToAsset(bloom,profile);EditorUtility.SetDirty(profile);
   var camera=new GameObject("Camera").AddComponent<Camera>();camera.tag="MainCamera";camera.fieldOfView=66;camera.nearClipPlane=.08f;camera.farClipPlane=900;camera.gameObject.AddComponent<AudioListener>();camera.GetUniversalAdditionalCameraData().renderPostProcessing=true;
   for(int i=0;i<config.surfaces.Length;i++){
    var s=config.surfaces[i];var o=GameObject.CreatePrimitive(PrimitiveType.Cube);o.name="Surface "+i;o.transform.position=WorldConfig.Vec(s.position);o.transform.localScale=WorldConfig.Vec(s.size);o.GetComponent<Renderer>().sharedMaterial=SurfaceMaterial(s,i);o.isStatic=true;
   }
   for(int i=0;i<config.objects.Length;i++)Model(config.objects[i],"Environment "+i,false).isStatic=true;
   var avatar=Model(config.player,"Player",true);var controller=avatar.AddComponent<CharacterController>();controller.height=config.player.size;controller.radius=.3f;controller.center=Vector3.up*controller.height*.5f;controller.stepOffset=.25f;
   var car=Model(config.vehicle,"Vehicle",false);if(!car.GetComponent<BoxCollider>()){var b=BoundsOf(car);var c=car.AddComponent<BoxCollider>();c.center=car.transform.InverseTransformPoint(b.center);c.size=b.size;}
   var rigidbody=car.AddComponent<Rigidbody>();rigidbody.mass=1300;rigidbody.interpolation=RigidbodyInterpolation.Interpolate;rigidbody.collisionDetectionMode=CollisionDetectionMode.ContinuousDynamic;rigidbody.constraints=RigidbodyConstraints.FreezeRotationX|RigidbodyConstraints.FreezeRotationZ;
   var marker=GameObject.CreatePrimitive(PrimitiveType.Cylinder);marker.name="Mission location";marker.transform.localScale=new Vector3(1.3f,.025f,1.3f);UnityEngine.Object.DestroyImmediate(marker.GetComponent<Collider>());
   var markerMat=new Material(Shader.Find("Universal Render Pipeline/Lit"));markerMat.SetColor("_BaseColor",new Color(1,.65f,.1f));markerMat.EnableKeyword("_EMISSION");markerMat.SetColor("_EmissionColor",new Color(1,.6f,.12f)*2);AssetDatabase.CreateAsset(markerMat,Generated+"/Marker.mat");marker.GetComponent<Renderer>().sharedMaterial=markerMat;
   var gameplay=new GameObject("Framework gameplay").AddComponent<OpenWorld>();gameplay.config=config;gameplay.avatar=avatar.transform;gameplay.vehicle=car.transform;gameplay.controller=controller;gameplay.carBody=rigidbody;gameplay.marker=marker.transform;gameplay.followCamera=camera;
   var anim=avatar.GetComponentInChildren<Animation>();if(anim!=null){gameplay.avatarAnimation=anim;foreach(AnimationState state in anim){string n=state.name.ToLowerInvariant();if(n.Contains("idle"))gameplay.idleClip=state.name;if(n.Contains("walk"))gameplay.walkClip=state.name;if(n.Contains("run"))gameplay.runClip=state.name;}}
   var clips=AssetDatabase.LoadAllAssetsAtPath("Assets/Art/"+config.player.asset).OfType<AnimationClip>().Where(c=>!c.name.StartsWith("__")).ToArray();
   if(anim==null&&clips.Length>0){
    var animator=avatar.GetComponentInChildren<Animator>();if(animator==null)animator=avatar.transform.GetChild(0).gameObject.AddComponent<Animator>();
    var ac=AnimatorController.CreateAnimatorControllerAtPath(Generated+"/Player.controller");
    var sm=ac.layers[0].stateMachine;foreach(var clip in clips){var state=sm.AddState(clip.name);state.motion=clip;string n=clip.name.ToLowerInvariant();if(n.Contains("idle")){gameplay.idleClip=clip.name;sm.defaultState=state;}if(n.Contains("walk"))gameplay.walkClip=clip.name;if(n.Contains("run"))gameplay.runClip=clip.name;}
    animator.runtimeAnimatorController=ac;animator.applyRootMotion=false;gameplay.animator=animator;
   }
   camera.transform.position=avatar.transform.position+new Vector3(0,3,-6);camera.transform.LookAt(avatar.transform.position+Vector3.up);
   PlayerSettings.productName=config.title;PlayerSettings.companyName="AI Game Framework";
   AssetDatabase.SaveAssets();EditorSceneManager.SaveScene(scene,ScenePath);EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(ScenePath,true)};
   if(avatar.GetComponentsInChildren<Renderer>().Length==0||car.GetComponentsInChildren<Renderer>().Length==0||config.missions.Length==0)throw new System.Exception("Scene validation failed");
   Debug.Log("AIGF_UNITY_SCENE_OK: actual imported meshes, URP, controls and "+config.missions.Length+" missions");
  }
  public static void Build(){
   try{
    Generate();var target=EditorUserBuildSettings.activeBuildTarget;
    var root=Path.GetFullPath("BuildOutput");Directory.CreateDirectory(root);
    string path=target==BuildTarget.WebGL?Path.Combine(root,"WebGL"):target==BuildTarget.StandaloneWindows64?Path.Combine(root,"Windows","Game.exe"):target==BuildTarget.StandaloneLinux64?Path.Combine(root,"Linux","Game.x86_64"):throw new System.Exception("Unsupported build target "+target);
    Directory.CreateDirectory(Path.GetDirectoryName(path));
    if(target==BuildTarget.WebGL){PlayerSettings.WebGL.compressionFormat=WebGLCompressionFormat.Disabled;}
    var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions{scenes=new[]{ScenePath},locationPathName=path,target=target,options=BuildOptions.None});
    if(report.summary.result!=BuildResult.Succeeded)throw new System.Exception("Unity build "+report.summary.result);
    Debug.Log("AIGF_UNITY_BUILD_OK "+path);
   }catch(System.Exception e){Debug.LogException(e);EditorApplication.Exit(1);}
  }
 }
}
