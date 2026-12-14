// Replaces Babylon's baked-vertex-animation shader code with a version that
// blends two recorded frames. Babylon's own version plays one clip on a timer;
// ours lets each fighter mix two clips (walk into run, run into idle) smoothly.
//
// Per-instance settings (the vec4 "bakedVertexAnimationSettingsInstanced"):
//   x = texture row (frame) of clip A, y = row of clip B, z = weight of B (0..1).
// Every Babylon pass that supports baked animation (materials, shadows, depth,
// geometry buffer) uses these includes, so all of them pick the blend up.
// Call registerBlendedVatShaders() before the first material compiles.

import { ShaderStore } from "@babylonjs/core";

const MAX_INFLUENCERS = 8;

function influenceLinesGlsl(): string {
  let out = "VATInfluence=readVATBlended(matricesIndices[0],VATSettings)*matricesWeights[0];\n";
  for (let i = 1; i < MAX_INFLUENCERS; i++) {
    const idx = i < 4 ? `matricesIndices[${i}]` : `matricesIndicesExtra[${i - 4}]`;
    const w = i < 4 ? `matricesWeights[${i}]` : `matricesWeightsExtra[${i - 4}]`;
    out += `#if NUM_BONE_INFLUENCERS>${i}\nVATInfluence+=readVATBlended(${idx},VATSettings)*${w};\n#endif\n`;
  }
  return out;
}

function influenceLinesWgsl(): string {
  let out = "VATInfluence=readVATBlended(vertexInputs.matricesIndices[0],VATSettings)*vertexInputs.matricesWeights[0];\n";
  for (let i = 1; i < MAX_INFLUENCERS; i++) {
    const idx = i < 4 ? `vertexInputs.matricesIndices[${i}]` : `vertexInputs.matricesIndicesExtra[${i - 4}]`;
    const w = i < 4 ? `vertexInputs.matricesWeights[${i}]` : `vertexInputs.matricesWeightsExtra[${i - 4}]`;
    out += `#if NUM_BONE_INFLUENCERS>${i}\nVATInfluence=VATInfluence+readVATBlended(${idx},VATSettings)*${w};\n#endif\n`;
  }
  return out;
}

const GLSL_DECLARATION = `#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform float bakedVertexAnimationTime;
#if !defined(WEBGL2) && !defined(WEBGPU)
uniform vec2 bakedVertexAnimationTextureSizeInverted;
#endif
uniform vec4 bakedVertexAnimationSettings;uniform sampler2D bakedVertexAnimationTexture;
#ifdef INSTANCES
attribute vec4 bakedVertexAnimationSettingsInstanced;
#endif
mat4 readVATMatrix(float index,float frame)
{
#if defined(WEBGL2) || defined(WEBGPU)
int offset=int(index)*4;int row=int(frame);
return mat4(texelFetch(bakedVertexAnimationTexture,ivec2(offset,row),0),texelFetch(bakedVertexAnimationTexture,ivec2(offset+1,row),0),texelFetch(bakedVertexAnimationTexture,ivec2(offset+2,row),0),texelFetch(bakedVertexAnimationTexture,ivec2(offset+3,row),0));
#else
float offset=index*4.0;float v=(frame+0.5)*bakedVertexAnimationTextureSizeInverted.y;float dx=bakedVertexAnimationTextureSizeInverted.x;
return mat4(texture2D(bakedVertexAnimationTexture,vec2(dx*(offset+0.5),v)),texture2D(bakedVertexAnimationTexture,vec2(dx*(offset+1.5),v)),texture2D(bakedVertexAnimationTexture,vec2(dx*(offset+2.5),v)),texture2D(bakedVertexAnimationTexture,vec2(dx*(offset+3.5),v)));
#endif
}
mat4 readVATBlended(float index,vec3 settings)
{
mat4 m=readVATMatrix(index,settings.x);
if (settings.z>0.0) {m=m*(1.0-settings.z)+readVATMatrix(index,settings.y)*settings.z;}
return m;
}
#endif
`;

const GLSL_MAIN = `#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
vec3 VATSettings=bakedVertexAnimationSettingsInstanced.xyz;
#else
vec3 VATSettings=bakedVertexAnimationSettings.xyz;
#endif
mat4 VATInfluence;
${influenceLinesGlsl()}finalWorld=finalWorld*VATInfluence;}
#endif
`;

const WGSL_DECLARATION = `#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
uniform bakedVertexAnimationTime: f32;uniform bakedVertexAnimationSettings: vec4<f32>;var bakedVertexAnimationTexture : texture_2d<f32>;
#ifdef INSTANCES
attribute bakedVertexAnimationSettingsInstanced : vec4<f32>;
#endif
fn readVATMatrix(index: f32,frame: f32)->mat4x4<f32>
{let offset=i32(index)*4;let row=i32(frame);
return mat4x4<f32>(textureLoad(bakedVertexAnimationTexture,vec2<i32>(offset,row),0),textureLoad(bakedVertexAnimationTexture,vec2<i32>(offset+1,row),0),textureLoad(bakedVertexAnimationTexture,vec2<i32>(offset+2,row),0),textureLoad(bakedVertexAnimationTexture,vec2<i32>(offset+3,row),0));}
fn readVATBlended(index: f32,settings: vec3<f32>)->mat4x4<f32>
{var m=readVATMatrix(index,settings.x);
if (settings.z>0.0) {m=m*(1.0-settings.z)+readVATMatrix(index,settings.y)*settings.z;}
return m;}
#endif
`;

const WGSL_MAIN = `#ifdef BAKED_VERTEX_ANIMATION_TEXTURE
{
#ifdef INSTANCES
let VATSettings: vec3<f32>=vertexInputs.bakedVertexAnimationSettingsInstanced.xyz;
#else
let VATSettings: vec3<f32>=uniforms.bakedVertexAnimationSettings.xyz;
#endif
var VATInfluence : mat4x4<f32>;
${influenceLinesWgsl()}finalWorld=finalWorld*VATInfluence;}
#endif
`;

export function registerBlendedVatShaders(): void {
  ShaderStore.IncludesShadersStore["bakedVertexAnimationDeclaration"] = GLSL_DECLARATION;
  ShaderStore.IncludesShadersStore["bakedVertexAnimation"] = GLSL_MAIN;
  ShaderStore.IncludesShadersStoreWGSL["bakedVertexAnimationDeclaration"] = WGSL_DECLARATION;
  ShaderStore.IncludesShadersStoreWGSL["bakedVertexAnimation"] = WGSL_MAIN;
}
