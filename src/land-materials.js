import { landSeason } from './land-seasons.js';
import * as THREE from 'three';

// Periodic value noise. All scales share one mipmapped texture, including
// the retaining walls, so camera movement doesn't resample random grain.
function mineralMap() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 456;
  const lattice = Float32Array.from({ length: size * size }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const mix = THREE.MathUtils.lerp;
  const ease = t => t*t*(3-2*t);
  function noise(x, y, n) {
    const u = x*n/size, v = y*n/size, a = Math.floor(u), b = Math.floor(v);
    const at = (i,j) => lattice[(j % n)*size + i % n];
    return mix(mix(at(a,b),at(a+1,b),ease(u-a)),
      mix(at(a,b+1),at(a+1,b+1),ease(u-a)),ease(v-b));
  }
  for (let i=0; i<lattice.length; i++) {
    const x=i%size, y=Math.floor(i/size);
    data[i*4] = 255*(.55*noise(x,y,5)+.3*noise(x,y,11)+.15*noise(x,y,23));
    data[i*4+1] = 255*(.6*noise(x,y,32)+.4*noise(x,y,75));
    data[i*4+2] = 255*lattice[i];
    data[i*4+3] = 255;
  }
  const map = new THREE.DataTexture(data,size,size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export const mineral = { value: mineralMap() };

export function mountainMaterial(profile) {
  const material = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.94});
  const stone = {qixing:'#87776a', shamao:'#69796f', hehuan:'#938575', tashan:'#89735e'};
  // Bedding follows each mountain's dip. Tashan has pronounced stepped
  // ledges, while broken scree dominates the open ridges around Wuling.
  const strata = {
    qixing: [.67,5.2,-.48,.25], shamao: [-1.25,4.6,.22,.18],
    hehuan: [.53,3.65,-.65,.16], tashan: [.28,6.3,.23,.43]
  };
  material.customProgramCacheKey = () => 'mountain-strata';
  material.onBeforeCompile = shader => {
    shader.uniforms.mineral = mineral;
    shader.uniforms.landSeason = landSeason;
    shader.uniforms.snowLine = {value:profile==='hehuan'?9.12:99};
    shader.uniforms.rockColor = {value:new THREE.Color(stone[profile])};
    shader.uniforms.bedding = {value:new THREE.Vector4(...strata[profile])};
    const vary = 'varying vec3 sitePos, siteNormal;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      sitePos = position;
      siteNormal = normal;`);
    shader.fragmentShader = vary + 'uniform sampler2D mineral; uniform vec3 rockColor; uniform vec4 bedding, landSeason; uniform float snowLine;\n' +
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p = sitePos;
        vec3 n = abs(normalize(siteNormal));
        vec3 w = pow(n,vec3(4.));
        w /= max(.001, w.x+w.y+w.z);
        vec3 grain = texture2D(mineral,p.yz*.132).rgb*w.x
                   + texture2D(mineral,p.xz*.132).rgb*w.y
                   + texture2D(mineral,p.xy*.132).rgb*w.z - .5;
        float grove = texture2D(mineral,p.xz*.034).r - .5;
        float cliff = smoothstep(.16,.50,1.-n.y + grain.r*.53 + grove*.31);
        float bed = dot(p,bedding.xyz) + 3.23*grain.r + 1.36*grain.g + grove*2.1;
        float detail = 1.-smoothstep(.8,2.65,fwidth(bed));
        float split = fract(dot(p.xz,vec2(.32,.21)) + .26*grain.g + .17*grain.r + grove);
        float fracture = smoothstep(.34,.50,abs(split-.5))*detail;
        float lip = (.5+.5*cos(bed))*detail;
        float seams = lip*lip*lip*lip;
        float shadow = seams*(.44+fracture+grain.g)*bedding.w;
        vec3 grass = diffuseColor.rgb*(1.+grove*vec3(1.18,.65,.29)+grain.r*.46);
        grass *= vec3(1.)+landSeason.x*vec3(.09,.17,-.08)
          +landSeason.y*vec3(-.19,.10,-.02)+landSeason.z*vec3(.26,-.05,-.12)
          +landSeason.w*vec3(.07,-.105,.021);
        vec3 rock = rockColor*(1.+grain.r*.94-shadow+(.18+fracture*.29)*grain.g);
        // Let moss grow into cracks and along the damp base of each bluff.
        float damp = 1.-smoothstep(.54,3.1,p.y+grain.r);
        float moss = smoothstep(.015,.36,-grove+grain.r*.35+grain.g*.32+damp*.19);
        rock = mix(rock,vec3(.061,.147,.067),moss*(.32+.32*n.y));
        vec3 shaded = mix(grass,rock,cliff)* (1.+grain.g*.31+grain.b*.125);
        // The DEM and intertidal skirt duplicate the last row of vertices.
        // Give both sides of that seam the same weathered rock and lichen.
        float strand = 1.-smoothstep(1.01,2.14+.92*grain.r+.64*grove,p.y);
        vec3 shore = mix(rock*1.14,vec3(.08,.158,.069),.61*moss);
        shore = mix(diffuseColor.rgb,shore,smoothstep(.17,.94,p.y));
        shore *= mix(vec3(.50,.66,.68),vec3(1.),smoothstep(-.31,.68,p.y+grain.r*.39));
        // Winter snow persists on the more level, sheltered upper Wuling
        // slopes. Retain bare cliff faces, roads and the pass below them.
        float mantle=smoothstep(snowLine,snowLine+1.16,p.y+grain.r*1.61+grove*2.1+grain.g*.29);
        float snow = landSeason.w*mantle*smoothstep(.52,.96,n.y+.22*grain.r);
        vec3 drift=mix(vec3(.54,.67,.78),vec3(.93,.95,.96),n.y*.83+grove*.47+grain.g*.27);
        diffuseColor.rgb = mix(mix(shaded,shore,strand),drift,snow);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 micro = mat3(viewMatrix)*vec3(grain.g,grain.b,grain.r);
        vec3 slope = mat3(viewMatrix)*vec3(.17*grain.r,lip-seams,.18*grain.g);
        normal = normalize(normal + micro*(.19+.34*cliff) + slope*(cliff*bedding.w));
      `);
  };
  return material;
}
