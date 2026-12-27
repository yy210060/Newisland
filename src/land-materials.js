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
  const stone = {qixing:'#827c72', shamao:'#797d71', hehuan:'#969083', tashan:'#897968'};
  material.customProgramCacheKey = () => 'mountain-strata';
  material.onBeforeCompile = shader => {
    shader.uniforms.mineral = mineral;
    shader.uniforms.rockColor = {value:new THREE.Color(stone[profile])};
    shader.uniforms.bedding = {value:profile === 'tashan' ? .34 : .13};
    const vary = 'varying vec3 sitePos, siteNormal;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      sitePos = position;
      siteNormal = normal;`);
    shader.fragmentShader = vary + 'uniform sampler2D mineral; uniform vec3 rockColor; uniform float bedding;\n' +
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
        float cliff = smoothstep(.091,.36,1.-n.y + grain.r*.40 + grove*.19);
        float bed = dot(p,vec3(.27,4.3,.18)) + 2.2*grain.r + .45*grain.g;
        float seams = pow(.5+.5*cos(bed),5.)*(1.-smoothstep(.5,2.,fwidth(bed)));
        vec3 grass = diffuseColor.rgb*(1.+grove*vec3(.85,.59,.31)+grain.r*.43);
        float breakage = smoothstep(.29,.50,abs(fract((p.x+p.z*.51)*.94 + grain.g*.12)-.5));
        vec3 rock = rockColor*(1.+grain.r*.73-seams*bedding-breakage*seams*.23);
        rock = mix(rock,grass*.72,smoothstep(.0,.35,grove+grain.g*.25)*.43);
        diffuseColor.rgb = mix(grass,rock,cliff*.87)* (1.+grain.g*.26+grain.b*.15);
        diffuseColor.rgb *= mix(vec3(.61,.74,.71),vec3(1.),smoothstep(.02,.92,p.y+grain.r*.25));
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 micro = mat3(viewMatrix)*vec3(grain.g,grain.b,grain.r);
        normal = normalize(normal+micro*(.12+.23*cliff));
      `);
  };
  return material;
}
