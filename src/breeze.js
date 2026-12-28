import { materialFor } from './materials.js';
import * as THREE from 'three';
import { downwind, gustClock, gustFrequency, windStrength } from './wind.js';

// Only living foliage and hanging panels opt in. Displace in batch space after
// the individual trees' rotations, keeping their roots and the hems' pins still.
export function createBreeze() {
  const clock = { value: 0 };
  const wind = { value: new THREE.Vector2() };
  const front = { value: new THREE.Vector3() };
  function bend(surface, key, offset) {
    surface.customProgramCacheKey = () => key;
    surface.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { breezeTime: clock, breezeVector: wind, gustFront: front });
      const project = THREE.ShaderChunk.project_vertex.replace('mvPosition = instanceMatrix * mvPosition;', `
        mvPosition = instanceMatrix * mvPosition;
        if (dot(breezeVector, breezeVector) > 0.) {
          vec2 site = (modelMatrix * instanceMatrix[3]).xz;
          float phase = dot(site, gustFront.xy) * ${gustFrequency} - gustFront.z;
          float gust = .68 + .22*sin(phase) + .10*sin(phase*1.83+.7);
          float flutter = sin(dot(site, vec2(.73,.41)) + breezeTime*4.6 + dot(position, vec3(3.,4.,2.)));
          ${offset}
        }
      `);
      shader.vertexShader = 'uniform vec2 breezeVector; uniform vec3 gustFront; uniform float breezeTime;\n' +
        shader.vertexShader.replace('#include <project_vertex>', project);
    };
    return surface;
  }
  const material = bend(new THREE.MeshStandardMaterial({ roughness: .82 }), 'island-foliage', `
    float height = length(instanceMatrix[1].xyz);
    float flex = smoothstep(-.48,.5,position.y);
    vec2 branch = (mat3(instanceMatrix) * position).xz;
    float exposure = clamp(.5-dot(branch,gustFront.xy)/max(.1,height),0.,1.);
    mvPosition.xz += breezeVector * flex * (.011+.041*height) * (gust + .17*flutter*exposure);
    mvPosition.xz += vec2(-breezeVector.y,breezeVector.x) * flex * .009*flutter;
  `);
  const fabric = bend(materialFor('linen').clone(), 'wind-fabric', `
    float loose = clamp(.5-position.y,0.,1.);
    float facing = abs(dot(normalize(instanceMatrix[2].xz),gustFront.xy));
    mvPosition.xz += breezeVector * loose*loose * (.32+.68*facing) * (.039*gust+.012*flutter);
  `);
  return {
    material, fabric,
    update(seconds, weather, still) {
      const strength = still ? 0 : windStrength(weather);
      const dir = downwind(weather, wind.value);
      clock.value = strength ? seconds : 0;
      front.value.set(dir.x, dir.y, gustClock(clock.value, strength));
      wind.value.multiplyScalar(strength);
    }
  };
}
