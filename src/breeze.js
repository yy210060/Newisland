import { materialFor } from './materials.js';
import * as THREE from 'three';

// Only living foliage opts in. Rocks, fruit displays and other objects that
// share the canopy geometry use their regular material.
export function createBreeze() {
  const clock = { value: 0 };
  const wind = { value: new THREE.Vector2() };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  material.customProgramCacheKey = () => 'island-foliage';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.breezeTime = clock;
    shader.uniforms.breezeVector = wind;
    shader.vertexShader =
      'uniform vec2 breezeVector;\nuniform float breezeTime;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace(
          'mvPosition = instanceMatrix * mvPosition;',
          `
        mvPosition = instanceMatrix * mvPosition;
        vec2 site = (modelMatrix * instanceMatrix[3]).xz;
        float phase = dot(site,vec2(.73,.41));
        float gust = sin(phase+breezeTime*1.62) + .31*sin(phase*1.7+breezeTime*3.1);
        float height = length(instanceMatrix[1].xyz);
        float flex = smoothstep(-.55,.5,position.y);
        mvPosition.xz += breezeVector * gust * (.011 + .032*height) * (.24 + flex);
        `
        )
      );
  };
  const fabric = materialFor('linen').clone();
  fabric.customProgramCacheKey = () => 'wind-fabric';
  fabric.onBeforeCompile = shader => {
    shader.uniforms.breezeTime = clock;
    shader.uniforms.breezeVector = wind;
    shader.vertexShader = 'uniform vec2 breezeVector; uniform float breezeTime;\n' +
      shader.vertexShader.replace('#include <project_vertex>',
        THREE.ShaderChunk.project_vertex.replace('mvPosition = instanceMatrix * mvPosition;', `
          mvPosition = instanceMatrix * mvPosition;
          float loose = pow(clamp(.5-position.y,0.,1.),2.);
          float phase = dot((modelMatrix * instanceMatrix[3]).xz,vec2(.73,.41))+breezeTime*1.62;
          mvPosition.xz += breezeVector * loose * (.023*sin(phase)+.009*sin(phase*2.+position.x));
        `));
  };
  return {
    material, fabric,
    update(seconds, weather, still) {
      clock.value = seconds;
      const angle = (((weather?.windDirection ?? 253) + 180) * Math.PI) / 180;
      const strength = still ? 0 : THREE.MathUtils.clamp((weather?.wind ?? 7) * 0.105, 0, 1.65);
      wind.value.set(Math.sin(angle) * strength, Math.cos(angle) * strength);
    }
  };
}
