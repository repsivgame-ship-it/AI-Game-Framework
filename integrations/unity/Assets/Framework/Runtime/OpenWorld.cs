using System;
using UnityEngine;
namespace AIGameFramework {
 public sealed class OpenWorld : MonoBehaviour {
  public WorldConfig config; public Transform avatar,vehicle; public CharacterController controller; public Rigidbody carBody;
  public Camera followCamera; public Transform marker; public Animation avatarAnimation; public Animator animator;
  public string idleClip,walkClip,runClip;
  private Vector3 lastMouse;private bool wasOrbit;private bool driving, paused; private int mission, credits; private float yaw,pitch=18,velocity,fall; private string lastClip="";
  #if UNITY_WEBGL && !UNITY_EDITOR
  [System.Runtime.InteropServices.DllImport("__Internal")] private static extern void AIGFReport(float x,float y,float z,int inCar,int nearby,int completed,int balance);
#endif
  public bool Driving=>driving; public int Completed=>mission; public int Credits=>credits;
  private bool Saving=>Array.IndexOf(config.modules,"save")>=0;
  string SaveKey=> "aigf."+config.title+".";
  void Start(){yaw=avatar.eulerAngles.y;if(Saving){mission=Mathf.Clamp(PlayerPrefs.GetInt(SaveKey+"mission",0),0,config.missions.Length);credits=Mathf.Max(0,PlayerPrefs.GetInt(SaveKey+"credits",0));}SetMarker();}
  void SetMarker(){marker.gameObject.SetActive(mission<config.missions.Length);if(mission<config.missions.Length)marker.position=WorldConfig.Vec(config.missions[mission].position)+Vector3.up*.03f;}
  public bool CanEnter()=>!driving && Vector3.Distance(avatar.position,vehicle.position)<5f;
  public bool ToggleVehicle(){
   if(!driving){if(!CanEnter())return false; driving=true;avatar.gameObject.SetActive(false);velocity=0;return true;}
   var p=vehicle.position+vehicle.right*2.7f+Vector3.up*.2f;
   if(Physics.CheckCapsule(p+Vector3.up*.4f,p+Vector3.up*1.25f,.28f,~0,QueryTriggerInteraction.Ignore))return false;
   driving=false;velocity=0;carBody.linearVelocity=Vector3.zero;lastClip="";avatar.position=p;avatar.gameObject.SetActive(true);return true;
  }
  void Update(){
   if(Input.GetKeyDown(KeyCode.Escape))paused=!paused;
   if(paused)return;
   if(Input.GetKeyDown(KeyCode.E))ToggleVehicle();
   var mouse=Input.mousePosition;if(Input.GetMouseButton(1)&&Input.GetMouseButton(1)==wasOrbit){var d=mouse-lastMouse;yaw+=d.x*.25f;pitch=Mathf.Clamp(pitch-d.y*.25f,5,55);}lastMouse=mouse;wasOrbit=Input.GetMouseButton(1);
   if(!driving){
    float x=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
    float z=(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0)-(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0);
    var direction=Quaternion.Euler(0,yaw,0)*Vector3.ClampMagnitude(new Vector3(x,0,z),1);
    bool run=Input.GetKey(KeyCode.LeftShift);
    if(controller.isGrounded&&fall<0)fall=-2;else fall+=Physics.gravity.y*Time.deltaTime;
    controller.Move((direction*config.player.speed*(run?1.6f:1)+Vector3.up*fall)*Time.deltaTime);
    if(direction.sqrMagnitude>.01f)avatar.rotation=Quaternion.Slerp(avatar.rotation,Quaternion.LookRotation(direction),Time.deltaTime*12);
    Animate(direction.sqrMagnitude>.01f?(run?runClip:walkClip):idleClip);
   }
   var current=driving?vehicle.position:avatar.position;CheckMission(current);
#if UNITY_WEBGL && !UNITY_EDITOR
   AIGFReport(current.x,current.y,current.z,driving?1:0,CanEnter()?1:0,mission,credits);
#endif
  }
  void Animate(string clip){if(string.IsNullOrEmpty(clip)||lastClip==clip)return;if(avatarAnimation!=null)avatarAnimation.CrossFade(clip,.15f);else if(animator!=null)animator.CrossFade(clip,.15f,0);lastClip=clip;}
  void FixedUpdate(){
   if(paused){var stop=carBody.linearVelocity;stop.x=stop.z=0;carBody.linearVelocity=stop;return;}if(!driving){velocity=0;return;}
   int throttle=(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0)-(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0);
   int steer=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
   float goal=throttle>=0?throttle*config.vehicle.speed:throttle*config.vehicle.speed*.35f;
   velocity=Mathf.MoveTowards(velocity,goal,Time.fixedDeltaTime*(throttle==0?7:5));
   if(Input.GetKey(KeyCode.Space))velocity=Mathf.MoveTowards(velocity,0,20*Time.fixedDeltaTime);
   Quaternion rotation=carBody.rotation*Quaternion.Euler(0,steer*Mathf.Clamp(velocity,-5,5)*13*Time.fixedDeltaTime,0);
   carBody.MoveRotation(rotation);var v=rotation*Vector3.forward*velocity;v.y=carBody.linearVelocity.y;carBody.linearVelocity=v;
  }
  void LateUpdate(){
   var target=(driving?vehicle.position:avatar.position)+Vector3.up*(driving?1.4f:1.55f);
   var desired=target+Quaternion.Euler(pitch,yaw,0)*Vector3.back*(driving?7.5f:5.5f);
   var delta=desired-target;
   if(Physics.SphereCast(target,.18f,delta.normalized,out var hit,delta.magnitude,~0,QueryTriggerInteraction.Ignore)&&hit.collider.transform.root!=(driving?vehicle:avatar))desired=target+delta.normalized*Mathf.Max(.3f,hit.distance-.12f);
   followCamera.transform.position=Vector3.Lerp(followCamera.transform.position,desired,1-Mathf.Exp(-12*Time.deltaTime));followCamera.transform.LookAt(target);
  }
  public bool CheckMission(Vector3 p){
   if(mission>=config.missions.Length)return false;
   var m=config.missions[mission]; if(Vector3.Distance(p,WorldConfig.Vec(m.position))>m.radius)return false;
   credits+=m.reward;mission++;SetMarker();if(Saving){PlayerPrefs.SetInt(SaveKey+"mission",mission);PlayerPrefs.SetInt(SaveKey+"credits",credits);PlayerPrefs.Save();}return true;
  }
  void OnGUI(){
   GUI.Box(new Rect(12,12,Mathf.Min(Screen.width-24,480),96),config.title+"   |   "+credits+" €");
   var text=mission<config.missions.Length?config.missions[mission].title+"  "+Mathf.RoundToInt(Vector3.Distance(driving?vehicle.position:avatar.position,WorldConfig.Vec(config.missions[mission].position)))+" m":"Alle Aufträge abgeschlossen";
   GUI.Label(new Rect(24,38,450,24),text);
   GUI.Label(new Rect(24,62,450,24),driving?"WASD: Fahren   E: Aussteigen   Leertaste: Bremse":CanEnter()?"E: Einsteigen":"WASD: Laufen   Shift: Sprint   Rechtsklick: Kamera");
   if(driving)GUI.Label(new Rect(24,84,180,24),Mathf.RoundToInt(carBody.linearVelocity.magnitude*3.6f)+" km/h");
   if(paused){GUI.Box(new Rect(Screen.width/2-110,Screen.height/2-45,220,90),"Pause");if(GUI.Button(new Rect(Screen.width/2-80,Screen.height/2,160,32),"Weiterspielen"))paused=false;}
  }
 }
}
