import {BufferGeometry,DataArrayTexture,InstancedBufferAttribute,MeshStandardMaterial,Vector3} from 'three';
import {facadeFinishes,materialFor} from './materials.js';
import {addSignWash} from './sign-light.js';

// Only the immutable, achromatic opaque finishes with the same lighting
// model participate. Do not infer a match from a cloned material's name.
let layers, atlas, paint;
function finishes(){
  return layers??=facadeFinishes.map(({name})=>materialFor(name));
}
export function facadeLayer(material){
  return finishes().indexOf(material);
}

// A 2D atlas bleeds at the smallest mip levels and breaks derivatives when
// a long wall repeats. Array slices have independent, periodic mip chains.
// The original linear albedo is monochrome. Store it in the unused normal
// alpha channel to keep all four channels at their original precision.
export function facadeAtlas(){
  if(atlas)return atlas;
  const all=finishes(),sample=all[0].normalMap;
  const {width,height}=sample.image,stride=width*height*4;
  const data=new Uint8Array(stride*all.length);
  for(const [i,finish] of all.entries()){
    const offset=i*stride;
    data.set(finish.normalMap.image.data,offset);
    const albedo=finish.map.image.data;
    for(let j=0;j<stride;j+=4)data[offset+j+3]=albedo[j];
  }
  atlas=new DataArrayTexture(data,width,height,all.length);
  for(const key of ['wrapS','wrapT','minFilter','magFilter','anisotropy','generateMipmaps'])
    atlas[key]=sample[key];
  atlas.name='facade-atlas';
  atlas.needsUpdate=true;
  return atlas;
}

export function facadeMaterial(){
  if(paint)return paint;
  // Keep Three's tangent-frame and physical lighting paths. Its ordinary
  // normal sampler is unused in the compiled shader and drops out at link.
  paint=new MeshStandardMaterial({normalMap:finishes()[0].normalMap});
  paint.name='district-facades';
  const specs=finishes().map((finish,i)=>new Vector3(...facadeFinishes[i].repeat,finish.roughness));
  paint.customProgramCacheKey=()=> 'facade-array-v1';
  paint.onBeforeCompile=shader=>{
    shader.uniforms.facadeAtlas={value:facadeAtlas()};
    shader.uniforms.facadeSpec={value:specs};
    shader.vertexShader=`
      attribute float facadeLayer;
      uniform vec3 facadeSpec[${specs.length}];
      flat varying vec2 vFacade;
    `+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 spec = facadeSpec[int(facadeLayer)];
      vec3 sizes = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 axis = abs(normal);
      vNormalMapUv *= max(vec2(.4),vec2(axis.x>.5?sizes.z:sizes.x,axis.y>.5?sizes.z:sizes.y)*spec.xy);
      vFacade=vec2(facadeLayer,spec.z);
    `);
    shader.fragmentShader=`
      uniform highp sampler2DArray facadeAtlas;
      flat varying vec2 vFacade;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 finish = texture(facadeAtlas,vec3(vNormalMapUv,vFacade.x));
      diffuseColor.rgb *= finish.a;
    `).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFacade.y;')
      .replace('#include <normal_fragment_maps>',`
        vec3 mapped = finish.rgb * 2.0 - 1.0;
        normal = normalize(tbn * mapped);
      `);
    addSignWash(shader);
  };
  return paint;
}

// The layer stream is local to this packed batch. Share the original
// positions, normals, UV and index buffers without touching the source.
export function facadeGeometry(source,layers){
  const result=new BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))result.setAttribute(name,attr);
  result.setIndex(source.index);
  result.setAttribute('facadeLayer',new InstancedBufferAttribute(layers,1));
  result.boundingBox=source.boundingBox;
  result.boundingSphere=source.boundingSphere;
  return result;
}
