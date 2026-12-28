import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';
import { markNightLight } from './night-lighting.js';

// Local lantern spill is baked into one vertex-coloured mesh per site.
// The caller supplies the actual board or step height, including clearance.
export function scenicLight(name, tint='#ffab60') {
  const positions=[], colors=[], color=new Color(tint);
  function light(x,y,z,w,d,power=.34) {
    function sample(r,i) {
      const a=i*Math.PI/8;
      positions.push(x+Math.cos(a)*r*w,y,z+Math.sin(a)*r*d);
      const gain=(1-r*r)**2*power;
      colors.push(gain*color.r,gain*color.g,gain*color.b);
    }
    for(let i=0;i<16;i++)for(let j=0;j<3;j++){
      sample(j/3,i);sample((j+1)/3,i+1);sample((j+1)/3,i);
      if(j){sample(j/3,i);sample(j/3,i+1);sample((j+1)/3,i+1);}
    }
  }
  function build() {
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    const mesh=new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,transparent:true,
      blending:AdditiveBlending,toneMapped:false,depthWrite:false}));
    mesh.name=name;
    mesh.raycast=()=>{};
    return markNightLight(mesh);
  }
  return {light,build};
}
