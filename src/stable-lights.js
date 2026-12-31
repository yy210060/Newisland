import {ShaderChunk} from 'three';

// Three keys every program by the number and type of visible lights, even
// for materials that do not use the lamps. Reserve the two permanent outdoor
// fixtures (shop and summit). Leave movable room lights and switches alone.
export function reserveNightLamps(landmarks){
  landmarks.traverse(node=>{
    if(node.isPointLight && node.userData.nightLight && node.userData.nightIntensity == null){
      node.userData.nightIntensity=node.intensity;
      node.intensity=0;
      node.visible=true;
    }
  });
}

// Keep Three's own light, shadow and PBR equations. Bypass a local light
// when its uniform is dark or already beyond its exact attenuation cutoff.
// Do this on the city materials only, without mutating Three's shared chunks.
const lighting=ShaderChunk.lights_fragment_begin.replace(
  /((pointLight|spotLight) = \2s\[ i \];)([\s\S]*?RE_Direct\([^;]+;)/g,
  (_,assign,light,evaluate)=>`
    ${assign}
    if (any(notEqual(${light}.color,vec3(0.))) &&
        (${light}.distance <= 0. || distance(${light}.position,geometryPosition) < ${light}.distance)) {
      ${evaluate}
    }`
);

const installed=new WeakSet();
export function skipDarkLamps(material){
  if(installed.has(material) || !(material.isMeshStandardMaterial ||
      material.isMeshLambertMaterial || material.isMeshPhongMaterial))return;
  installed.add(material);
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  // Keep the original cache key. Both paths have identical inputs and
  // outputs, so late-loaded clones can reuse the same prelinked shader.
  material.customProgramCacheKey=()=>key;
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lighting);
  };
}
