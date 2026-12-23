import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Buf, GeoSet } from "../world/geo";

export function toMesh(name: string, b: Buf, scene: Scene): Mesh {
  const m = new Mesh(name, scene), v = new VertexData(), idx = new Uint32Array(b.i);
  // Our builder winds counter-clockwise about the outward normal; Babylon's left-handed default wants the reverse.
  for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  v.positions = new Float32Array(b.p); v.normals = new Float32Array(b.n); v.uvs = new Float32Array(b.uv); v.colors = new Float32Array(b.c); v.indices = idx; v.applyToMesh(m); m.hasVertexAlpha = false; m.isPickable = false; return m;
}
/** One mesh per material from a small model GeoSet. */
export function modelMeshes(name: string, g: GeoSet, mats: Map<string, PBRMaterial>, scene: Scene): Mesh[] {
  return [...g.bufs].map(([k, b]) => { const mat = k.split("|")[0], m = toMesh(`${name}-${mat}`, b, scene); m.material = mats.get(mat)!; return m; });
}
