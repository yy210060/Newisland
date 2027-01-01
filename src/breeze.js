import { landSeason } from './land-seasons.js';
import { materialFor } from './materials.js';
import * as THREE from 'three';
import { downwind, gustClock, gustFrequency, windStrength } from './wind.js';

// The tree species and the exposure of each cluster come from land-trees.
// Use a stable seed per planting so blossoms return to the same trees.
const treeColor = `
  #include <color_vertex>
  #if defined(USE_INSTANCING) && defined(USE_INSTANCING_COLOR)
    if(uv.x>1.5){
      float species=fract(dot(instanceMatrix[3].xz,vec2(.372,.745)));
      float height=length(instanceMatrix[1].xyz);
      vec3 hue=vColor.rgb;
      if (uv.x<2.5){
        // Include the small ornamental cherry variety at the campus.
        float flowering=max(smoothstep(.56,.78,species),1.-smoothstep(.024,.081,abs(species-.29)));
        float bloom=flowering*smoothstep(.35,.85,height);
        vec3 blossom=mix(vec3(.76,.18,.28),vec3(.99,.68,.65),smoothstep(.46,1.19,uv.y));
        float change=smoothstep(.06,.72,species);
        vec3 maple=mix(vec3(.58,.088,.032),vec3(.87,.44,.082),fract(species*3.4));
        hue=mix(hue*vec3(1.07,1.23,.94),blossom,bloom*.96)*landSeason.x
           +hue*vec3(.84,1.1,.97)*landSeason.y
           +mix(hue*vec3(1.17,.94,.85),maple,change*.91)*landSeason.z
           +mix(hue,vec3(.18,.17,.075),.27*change)*landSeason.w;
      } else if(uv.x>3.5) {
        float frost=smoothstep(9.1,10.75,instanceMatrix[3].y + (species-.5)*1.27);
        hue*=vec3(1.,1.,1.) + vec3(.14,.069,-.071)*landSeason.x +
              vec3(-.18,.16,-.04)*landSeason.y+vec3(.34,-.06,-.06)*landSeason.z;
        hue=mix(hue,vec3(.79,.85,.90),landSeason.w*frost*smoothstep(-.31,.36,position.y));
      } else {
        hue *= vec3(.97,1.01,1.02)+landSeason.x*vec3(.13,.18,.015)
          +landSeason.y*vec3(-.11,.08,-.025)+landSeason.z*vec3(.19,-.05,-.11);
      }
      vColor.rgb=hue*uv.y;
    }
  #endif
`;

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
          ${offset}
        }
      `);
      shader.vertexShader = 'uniform vec2 breezeVector; uniform vec3 gustFront; uniform float breezeTime;\n' +
        shader.vertexShader.replace('#include <project_vertex>', project);
      if(key==='island-foliage'){
        shader.uniforms.landSeason=landSeason;
        shader.vertexShader='uniform vec4 landSeason;\n'+shader.vertexShader
          .replace('#include <color_vertex>',treeColor)
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            if(uv.x>1.5&&uv.x<2.5) transformed.xz*=1.+.049*landSeason.y;
          `);
      }
    };
    return surface;
  }
  const material = bend(new THREE.MeshStandardMaterial({ roughness: .82 }), 'island-foliage', `
    float height = length(instanceMatrix[1].xyz);
    // The planting pivots above its socket. Instance rotations are already
    // present in mvPosition, so the exposed side follows the actual wind.
    float flex = smoothstep(-.31,.5,position.y);
    vec2 branch = (mvPosition.xz-instanceMatrix[3].xz)/max(.1,height);
    float along = clamp(dot(branch,gustFront.xy),-.65,.65);
    float crosswind = dot(branch,vec2(-gustFront.y,gustFront.x));
    float bamboo = step(3.5,uv.x);
    float evergreen = step(2.5,uv.x);
    float season = mix(dot(landSeason,vec4(1.08,.97,1.16,.61)),.91,evergreen);
    // Tree meshes store bough exposure in V. Ordinary round shrubs use
    // texture UVs, so use height there to avoid a visible sphere seam.
    float tip = smoothstep(.43,1.22,mix(.88+position.y,uv.y,step(1.5,uv.x)));
    float exposed = tip*clamp(.68-.72*along,.20,1.);
    float flutter = sin(dot(site,vec2(.73,.41)) + breezeTime*(4.6+1.7*bamboo)
      - along*4.8 + crosswind*3.7 + 2.1*position.y);
    float ripple = exposed*flutter;
    float sway = (.011+.045*height+.061*bamboo)*flex*season;
    mvPosition.xz += breezeVector * sway * (gust + .24*ripple);
    mvPosition.xz += vec2(-breezeVector.y,breezeVector.x) * sway * (.32*ripple-.11*crosswind*gust);
    mvPosition.y -= length(breezeVector)*sway*((.081+.34*along)*gust+.103*ripple);
  `);
  // Only tree and shrub batches share the grove vertex layout. The fabric
  // material has different anchors, even when it has the same wind uniforms.
  material.userData.groveFoliage=true;
  const fabric = bend(materialFor('linen').clone(), 'wind-fabric', `
    float flutter = sin(dot(site, vec2(.73,.41)) + breezeTime*4.6 + dot(position, vec3(3.,4.,2.)));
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
