import {BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage,
  MathUtils, Mesh, MeshBasicMaterial} from 'three';
import {seaLevel} from './ocean.js';

const turn=2*Math.PI;
const smooth=MathUtils.smoothstep;
const sides=[-1,1];

// Four short strokes in buoy space. Mesh height, width and vertex alpha
// taper at both ends. No texture, particle emitter or full-screen shader.
function waterStrokes(marker){
  const steps=24, points=4*(steps+1)*3;
  const geometry=new BufferGeometry();
  const position=new BufferAttribute(new Float32Array(points*3),3).setUsage(DynamicDrawUsage);
  const tint=new BufferAttribute(new Float32Array(points*4),4).setUsage(DynamicDrawUsage);
  const indices=[];
  const foam=new Color('#c8f3e9');
  for(let i=0;i<points;i++){
    tint.setXYZ(i,foam.r,foam.g,foam.b);
    if(i%3!==2 && i%(3*(steps+1))<steps*3)indices.push(i,i+1,i+3,i+1,i+4,i+3);
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',tint);
  geometry.setIndex(indices);
  const mesh=new Mesh(geometry,new MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,side:DoubleSide,forceSinglePass:true
  }));
  mesh.name='buoy-swash';
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=3;
  mesh.raycast=()=>{};
  marker.add(mesh);
  return {
    mesh,
    update(t,x,z,span){
      let i=0;
      for(let trace=0;trace<4;trace++){
        const circle=trace<2;
        const phase=(t*(circle?.37:.195)+trace*.5)%1;
        const swell=smooth(phase,0,.22)*(1-smooth(phase,.42,1));
        for(let j=0;j<=steps;j++){
          const u=j/steps,across=2*u-1;
          const taper=Math.sin(Math.PI*u);
          const daub=.62+.25*Math.sin(29*u+2*t)+.13*Math.sin(56*u-t);
          const angle=trace*Math.PI+u*4.6+t*.15;
          const ripple=.53+phase*.57+.022*Math.sin(5*angle+2*t);
          const centre=z+.95*(phase-.5)+.17*across*across+.062*Math.sin(8*u+t);
          for(let k=-1;k<=1;k++){
            const shift=k*taper*(circle?.041:.126)*daub;
            const y=.018+(k===0?swell*taper*(circle?.013:.061):0);
            if(circle)position.setXYZ(i,(ripple+shift)*Math.sin(angle),y,(ripple+shift)*Math.cos(angle));
            else position.setXYZ(i,x+across*span,y,centre+shift);
            tint.setW(i++,k===0?.68*swell*taper*daub:0);
          }
        }
      }
      position.needsUpdate=tint.needsUpdate=true;
      mesh.visible=true;
    }
  };
}

// Coordinates are relative to the marker, whose +Z axis points back to
// land. The south pier has only a short channel before the opposite bank.
export function createFishingShore(marker){
  let site,dx,dz,depth,x,z,span,tight;
  const surf=waterStrokes(marker);
  function place(next,distance){
    site=next;
    depth=distance;
    dx=Math.sin(site.heading);
    dz=-Math.cos(site.heading);
    tight=site.area==='harbor-island';
    x=tight?2.34:2.31;
    z=tight?depth-4.34:site.habitat==='sand'?depth-6.85:-.36;
    span=tight?.82:1.10;
  }
  function at(layer,u,y,v,yaw,roll){
    layer.at(marker.position.x-dz*u-dx*v,y,marker.position.z+dx*u-dz*v,yaw-site.heading,roll);
  }
  function shoal(fish,t){
    const reef=site.habitat==='reef';
    const scale=site.habitat==='offshore'?1.18:reef?.88:1;
    const back=reef?'#08727a':site.habitat==='sand'?'#337777':'#144c66';
    const accent=reef?'#ffc56c':'#9fe1d8';
    for(let i=0;i<5;i++){
      // The rear row turns later, following the lead pair. Face the
      // tangent of the oval rather than flipping at the ends of a track.
      const phase=t*.64-i*.59;
      const radius=.42+i%2*.27;
      const u=x+span*Math.sin(phase);
      const v=z+radius*Math.cos(phase);
      const fin=Math.sin(t*7.8+i*1.72);
      at(fish,u,seaLevel+.034,v,Math.atan2(span*Math.cos(phase),-radius*Math.sin(phase))+.052*fin);
      fish.part(back,0,0,0,.154*scale,.033,.468*scale);
      fish.part(accent,0,.009,.045,.052*scale,.023,.32*scale);
      for(const side of sides){
        fish.part(back,scale*(side*.044+fin*.043),0,-.243*scale,.058*scale,.018,.162*scale,0,fin*.28-side*.6);
        fish.part(accent,side*.076*scale,0,.014,.068*scale,.013,.118*scale,0,-side*.68);
      }
    }
  }
  function seabird({birds,gullBody},t){
    const age=t%26;
    const lift=smooth(age,6,8.3)*(1-smooth(age,21.7,24));
    const angle=turn*smooth(age,6,24);
    const bank=tight?1:-1;
    const radius=tight?.72:2.1;
    const h=seaLevel+2.13+.17+lift*(2.8+.34*Math.sin(3*angle));
    const yaw=Math.atan2(3.45*Math.cos(angle),bank*radius*Math.sin(angle));
    at(birds,3.45*Math.sin(angle),h,bank*radius*(1-Math.cos(angle)),yaw,
      -.22*bank*lift);
    const nod=-(1-lift)*.054*Math.pow(Math.max(0,Math.sin(2.8*t)),6);
    gullBody(birds.part,t,lift,nod);
  }
  function flutter({insects,butterfly},t){
    // An occasional pause at the landward edge of the dune or garden.
    const phase=t*.84,hover=smooth(Math.cos(phase),.59,.91);
    const u=3.05+.54*Math.cos(phase),v=depth-.32+.58*Math.sin(2*phase);
    const y=site.y+.8+.22*Math.sin(phase)-.31*hover;
    at(insects,u,y,v,Math.atan2(-.54*Math.sin(phase),1.16*Math.cos(2*phase)));
    butterfly(insects.part,site.habitat==='sand'?'#ffc464':'#75daeb',
      .68+.54*Math.sin(t*12.2)*(1-.88*hover));
  }
  return {
    place,
    get area(){return site.area;},
    // Retain the shoal and wake, but hide the wayfinding sign and its perch.
    casting(active){marker.material.visible=!active;},
    draw(cast,t,rain){
      shoal(cast.fish,t);
      if(marker.material?.visible!==false)seabird(cast,rain?0:t);
      if(!rain&&!tight&&site.habitat!=='offshore')flutter(cast,t);
      surf.update(t,x,z+.42,span+.26);
    },
    hide(){surf.mesh.visible=false;},
    dispose(){
      surf.mesh.removeFromParent();
      surf.mesh.geometry.dispose();
      surf.mesh.material.dispose();
    }
  };
}
