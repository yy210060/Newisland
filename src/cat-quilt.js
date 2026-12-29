import {Color,DoubleSide,Float32BufferAttribute,MathUtils,Mesh,MeshStandardMaterial,PlaneGeometry} from 'three';
import {landSeason} from './land-seasons.js';

// One continuous sheet, lined in cream. The free edge follows the shape of
// the resting cat, from the folded stack at her left to the far bolster.
export function createQuilt(){
  const across=40,along=24;
  const cloth=new PlaneGeometry(1,1,across,along);
  const points=cloth.attributes.position,colors=[],folds=[];
  const palette=['#ffdf9d','#fff1d2','#bb3441','#eb6251','#ff9270'].map(c=>new Color(c));
  for(let j=0;j<=along;j++)for(let i=0;i<=across;i++){
    const border=Math.min(i,j,across-i,along-j);
    const a=i%8,b=j%8,check=(Math.floor(i/8)+Math.floor(j/8))%2;
    const tint=border<2?1:border===2?0:!a||!b?2:a===4&&b===4?1:check?3:4;
    colors.push(...palette[tint].toArray());
    folds.push((border<2?.013:0)+.019*Math.sin(Math.PI*a/8)*Math.sin(Math.PI*b/8));
  }
  cloth.setAttribute('color',new Float32BufferAttribute(colors,3));
  const quilt=new Mesh(cloth,new MeshStandardMaterial({vertexColors:true,roughness:.93,side:DoubleSide}));
  quilt.name='garden-quilt';
  quilt.raycast=()=>{};
  quilt.position.set(-.305,0,.17);
  quilt.rotation.y=.17;
  quilt.castShadow=quilt.receiveShadow=true;
  let previous=-1;
  function drape(cover){
    if(cover===previous)return;
    previous=cover;
    let n=0;
    for(let j=0;j<=along;j++)for(let i=0;i<=across;i++,n++){
      const u=i/across,v=j/along;
      const x=-.454+u*(.168+.728*cover);
      const z=-.307+v*.401+.022*Math.cos(7*x);
      const arch=Math.exp(-Math.pow(Math.abs(x)/.226,3.5));
      const height=.219+(.245+.044*v)*arch+.01*Math.sin(24*x+2*v);
      const stack=(1-cover)*(.037+.04*Math.sin(Math.PI*u));
      points.setXYZ(n,x,height+stack+folds[n],z);
    }
    points.needsUpdate=true;
    cloth.computeVertexNormals();
  }
  // Use the fully open bounds for culling, even when initially folded.
  drape(1);
  cloth.computeBoundingSphere();
  drape(0);
  quilt.userData.update=(action,temp,seconds,still)=>{
    const cold=Number.isFinite(temp)?temp<=20:landSeason.value[3]===1;
    const cover=cold && action?.name==='veranda'?MathUtils.smoothstep(action.doze,.34,1):0;
    drape(cover);
    quilt.position.y=still?0:cover*.004*Math.sin(2.16*seconds);
  };
  return quilt;
}
