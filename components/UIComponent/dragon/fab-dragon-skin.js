import { ShaderChunk } from "three";

// GLTFLoader normalizes the first four weights on load. The Fab rig also uses
// a fifth and sixth influence on some vertices. Reconstruct their joint blend
// once for both positions and normals, including any normal-mapped tangents.
export function enableFabSkinning(mesh) {
  if (!mesh.isSkinnedMesh || !mesh.geometry.hasAttribute("weights_1")) return;
  const material = mesh.material;
  material.customProgramCacheKey = () => "fab-dragon-extra-influences";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <skinning_pars_vertex>", `
        #include <skinning_pars_vertex>
        attribute vec4 joints_1;
        attribute vec4 weights_1;
      `)
      .replace("#include <skinbase_vertex>", `
        #include <skinbase_vertex>
        float primaryWeight = 1.0 - dot(weights_1, vec4(1.0));
        mat4 fabBlend = primaryWeight * (skinWeight.x * boneMatX + skinWeight.y * boneMatY
          + skinWeight.z * boneMatZ + skinWeight.w * boneMatW);
        if (weights_1.x > 0.0) fabBlend += weights_1.x * getBoneMatrix(joints_1.x);
        if (weights_1.y > 0.0) fabBlend += weights_1.y * getBoneMatrix(joints_1.y);
      `)
      .replace("#include <skinnormal_vertex>", ShaderChunk.skinnormal_vertex.replace(
        /mat4 skinMatrix = [\s\S]*?skinMatrix = bindMatrixInverse \* skinMatrix \* bindMatrix;/,
        "mat4 skinMatrix = bindMatrixInverse * fabBlend * bindMatrix;"
      ))
      .replace("#include <skinning_vertex>",
        "transformed = (bindMatrixInverse * fabBlend * bindMatrix * vec4(transformed, 1.0)).xyz;");
  };
}
