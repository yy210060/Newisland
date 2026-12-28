import {Vector4} from 'three';
import {streetLayout} from './street-layout.js';
import {outdoorFootprints} from './outdoor-paths.js';
import {memorialId} from './memorial.js';

// Inset into the existing paving, so even at a low camera angle there is
// only one depth value per pixel. Choose real, widely separated street runs.
export function streetCastings(island){
  const covers=[];
  if(!['mountain','beach','village'].includes(island.biome) && island.id!==memorialId){
    const blocks=outdoorFootprints(island);
    const {lines}=streetLayout(island).walks[0];
    for(let i=0;i<lines.length && covers.length<3;i++){
      const line=lines[(i+island.seed)%lines.length];
      const [[x,z],[u,v]]=line;
      const length=Math.hypot(x-u,z-v);
      if(length<2.3)continue;
      const a=(x+u)*.5-(v-z)*.166/length,b=(z+v)*.5+(u-x)*.166/length;
      if(blocks.some(q=>a+island.x>q.minX-.6 && a+island.x<q.maxX+.6 &&
        b+island.z>q.minZ-.6 && b+island.z<q.maxZ+.6))continue;
      if(covers.some(c=>Math.hypot(a-c.x,b-c.y)<island.radius*.81))continue;
      covers.push(new Vector4(a,b,4+island.seed%5,.28));
    }
  }
  while(covers.length<3)covers.push(new Vector4(-500,-500,0,0));
  return covers;
}

export const castingShader = `
  uniform vec4 streetLids[3];
  void inlaidIron(vec2 local, float px, float grit, inout vec2 bevel){
    for(int i=0;i<3;i++){
      vec4 lid=streetLids[i];
      vec2 p=local-lid.xy;
      if(dot(p,p)>.107) continue;
      float r=length(p);
      float aa=max(.002,px*.58);
      float alpha=pavementDetails*(1.-smoothstep(lid.w-aa,lid.w+aa,r))*(1.-smoothstep(.041,.094,px));
      vec2 radial=p/max(.00001,r);
      float angle=atan(p.y,p.x+.00001);
      float flower=cos(lid.z*angle);
      float fine=1.-smoothstep(.012,.033,px);
      float rim=1.-smoothstep(.011,.011+aa,abs(r-.235));
      float groove=1.-smoothstep(.007,.007+aa,abs(r-.208));
      float petal=1.-smoothstep(.012,.012+aa,abs(r-.123-.039*flower));
      float grip=smoothstep(.89,1.,cos(8.*angle))*(1.-smoothstep(.011,.011+aa,abs(r-.184)));
      float center=1.-smoothstep(.039-aa,.039+aa,r);
      vec3 iron=vec3(.088,.111,.118)*(1.+grit*.43+.21*radial.y-.13*radial.x);
      iron*=1.+fine*(.65*rim-.67*groove-.84*grip);
      vec3 enamel=mix(vec3(.35,.245,.13),inlay,.31);
      iron=mix(iron,enamel,clamp((center+petal)*(.4+.52*fine),0.,1.));
      float lip=sin(115.*(r-.21))*(1.-smoothstep(.024,.051,abs(r-.223)));
      bevel=mix(bevel,radial*vec2(1.,-1.)*lip*.45*fine,alpha);
      groundPaint=mix(groundPaint,iron,alpha);
      streetRoughness=mix(streetRoughness,.53,alpha);
    }
  }
`;
