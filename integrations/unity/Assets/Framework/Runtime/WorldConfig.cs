using System;
using UnityEngine;
namespace AIGameFramework {
 [Serializable] public class ModelSpec {
  public string asset; public float[] position; public float yaw; public float size; public bool collision; public float speed;
 }
 [Serializable] public class SurfaceSpec {
  public float[] position, size; public string albedo, normal, arm; public float tiling=1;
 }
 [Serializable] public class MissionSpec {
  public string title; public float[] position; public float radius; public int reward;
 }
 [Serializable] public class WorldConfig {
  public string title,engine,template,quality,sky; public ModelSpec player,vehicle; public ModelSpec[] objects; public SurfaceSpec[] surfaces; public MissionSpec[] missions; public string[] modules;
  public static Vector3 Vec(float[] a) { return new Vector3(a[0],a[1],a[2]); }
 }
}
