import {Color,Vector3} from 'three';

// Inclusive sectors of the same 96 bearings used to build the quay.
// Leave gaps at bridge approaches, ferries, boardwalks and swimming areas.
const banks = {
  // Short outcrops follow the sheltered coves on the outer ranges.
  // Keep the shipping lanes north and south of the ranges completely open.
  qixing:['ledge',3,9,34,42],
  shamao:['pool',28,35,42,49],
  hehuan:['stone',9,14,78,84],
  tashan:['pool',39,44,85,90],
  soochow:['stone',52,56,86,90],
  gender:['stone',36,45,68,76],
  justice:['stone',42,51],
  disability:['stone',27,36,55,63],
  children:['pool',5,15,45,50],
  expression:['stone',9,18,57,62],
  labor:['armor',20,28,52,62],
  indigenous:['ledge',6,19,42,55],
  housing:['stone',36,46,51,57],
  environment:['pool',41,56,69,74],
  plaza:['stone',13,23,58,65],
  'care-island':['stone',19,26,71,78],
  'learning-island':['pool',8,17,55,63],
  'leisure-island':['ledge',3,13,34,41],
  'civic-services-island':['armor',14,20,63,71],
  'mall-island':['armor',6,13,58,65],
  'housing-services-island':['stone',27,36,81,89]
};
// Submerged continuation of the modelled rocks. Taper at both ends of
// each bank so clear water returns at ramps and in the swimming channel.
export function shelfCover(id, spoke) {
  const spec = banks[id];
  if (!spec) return 0;
  for (let i=1; i<spec.length; i+=2) {
    const reach = Math.min(spoke-spec[i],spec[i+1]-spoke);
    if (reach >= 0) return Math.min(1,(reach+1)/3);
  }
  return 0;
}

const tint = {
  stone:['#486665','#999585','#d4c2a5'],
  armor:['#526467','#929c9e','#d7d3c4'],
  pool:['#305658','#59867a','#a0ac7e'],
  ledge:['#3a505b','#687879','#a49c86']
};

export function appendTidalShelves(id,foot,tide,rand,vertex,indices) {
  const spec=banks[id];
  if(!spec) return;
  const [kind,...arcs]=spec;
  const [wet,side,cap]=tint[kind].map(c=>new Color(c));
  const normal=new Vector3(), edge=new Vector3(), paint=new Color();
  const algae=new Color(kind==='pool'?'#5e8857':'#62816b');
  function strip(a,b) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      normal.crossVectors(edge.subVectors(b[i],a[i]),normal.subVectors(a[j],a[i])).normalize();
      const shade=.86+.19*rand();
      const add=p=>{
        paint.copy(wet).lerp(side,Math.min(1,Math.max(0,(p.y+.53)*3)))
          .lerp(cap,Math.max(0,normal.y)*.93).multiplyScalar(shade);
        const blotch=Math.sin(3.43*p.x+1.04*p.z)*Math.cos(2.6*p.z-.91*p.x);
        const intertidal=Math.max(0,1-Math.abs(p.y+.253+.051*blotch)*5.4);
        if(kind!=='armor'){
          paint.lerp(algae,intertidal*(.34+.24*blotch));
          paint.multiplyScalar(.83+.17*Math.min(1,Math.max(0,(p.y+.44)*5.5)));
        }
        // Stay within one stone of the existing tiled mineral material.
        return vertex(p.x,p.y,p.z,paint,normal,.09+.03*Math.sin(p.x),.10+.05*Math.sin(p.z+p.y));
      };
      const v=add(a[i]);
      add(b[i]);add(b[j]);add(a[j]);
      indices.push(v,v+1,v+2,v,v+2,v+3);
    }
  }
  const chalk=new Color('#e3d4ab');
  // Low, ribbed shell clusters attached to the upper rock face.
  function colony(top,axis){
    for(let n=-1;n<=1;n++){
      const base=top.clone().addScaledVector(axis,n*.115);
      const tip=base.clone().setY(top.y+(n===0?.078:.056));
      let prev;
      for(let j=0;j<=6;j++){
        const a=j*Math.PI/3;
        const p=new Vector3(base.x+.059*Math.cos(a),base.y-.037,base.z+.061*Math.sin(a));
        if(prev){
          normal.crossVectors(edge.subVectors(tip,prev),normal.subVectors(p,prev)).normalize();
          const from=vertex(prev.x,prev.y,prev.z,cap,normal,.073,.114);
          vertex(tip.x,tip.y,tip.z,chalk,normal,.092,.118);
          vertex(p.x,p.y,p.z,side,normal,.092,.135);
          indices.push(from,from+1,from+2);
        }
        prev=p;
      }
    }
  }
  function shelf(center,axis,length,width,height,pool) {
    const ring=[], count=pool?12:7;
    for(let i=0;i<count;i++) {
      const angle=i*Math.PI*2/count, scale=.84+rand()*.26;
      const a=Math.cos(angle)*length*scale,b=Math.sin(angle)*width*scale;
      ring.push(new Vector3(a*axis.x-b*axis.z,0,a*axis.z+b*axis.x));
    }
    const fold=Math.sin(center.x*1.33+center.z*.87);
    const at=(r,y)=>ring.map((p,i)=>{
      const pt=p.clone().multiplyScalar(r).add(center);
      const grain=Math.sin(i*1.87+fold)*.041;
      pt.y=y<-.58 ? y : y+r*((p.x*.148+p.z*.206)*fold+grain);
      return pt;
    });
    const rim=at(pool?.82:.614+.1*fold,height),lip=at(.922,height-.127);
    if(pool) {
      // Open the centre down to the actual sea plane. The animated water
      // and sunlight remain continuous through the hole, even at low zoom.
      // Open one side into a notch so run-up can enter the pool. Keep
      // the inner lip broad enough for the water to show at a low angle.
      const basin=at(.62,height-.036);
      for(let i=0;i<count;i++){
        const notch=Math.max(0,1-Math.abs(i-3)*.53);
        rim[i].y-=notch*.26;
        lip[i].y-=notch*.26;
        basin[i].y-=notch*.26;
      }
      strip(at(1,-.75),lip);strip(lip,rim);
      strip(rim,basin);strip(basin,at(.54,-.69));
    } else {
      strip(at(1,-.75),lip);strip(lip,rim);
      // A fan with a slight crown provides the stone's sunlit top.
      const top=center.clone().addScaledVector(axis,.124*length*fold).setY(height+.051+.038*fold);
      if(fold>.78&&kind!=='armor'&&length>.40&&height>-.31)colony(top,axis);
      const tint=cap.clone().lerp(algae,.15+.128*fold).multiplyScalar(.87+.24*fold);
      for(let i=0;i<ring.length;i++){
        const a=rim[i], b=rim[(i+1)%ring.length];
        normal.crossVectors(edge.subVectors(top,a),normal.subVectors(b,a)).normalize();
        const first=vertex(a.x,a.y,a.z,tint,normal,.072,.108);
        vertex(top.x,top.y,top.z,cap,normal,.082,.144);
        vertex(b.x,b.y,b.z,tint,normal,.099,.121);
        indices.push(first,first+1,first+2);
      }
    }
  }
  function tetrapod(center) {
    const orientation=rand()*Math.PI*2;
    const axis=new Vector3(),cross=new Vector3(),up=new Vector3();
    for(let leg=0;leg<4;leg++){
      const angle=orientation+leg*Math.PI*2/3;
      if(leg===3) axis.set(.15,.95,.21).normalize();
      else axis.set(Math.cos(angle),-.37,Math.sin(angle)).normalize();
      cross.set(-axis.z,0,axis.x).normalize();
      up.crossVectors(axis,cross);
      const ring=(h,r)=>Array.from({length:6},(_,i)=>center.clone().addScaledVector(axis,h)
        .addScaledVector(cross,r*Math.cos(i*Math.PI/3)).addScaledVector(up,r*Math.sin(i*Math.PI/3)));
      const mid=ring(.34,.119),top=ring(.37,.095);
      strip(mid,ring(-.085,.173));strip(top,mid);
      const v=vertex(top[0].x,top[0].y,top[0].z,cap,axis,.074,.112);
      for(let j=1;j<top.length;j++) {
        vertex(top[j].x,top[j].y,top[j].z,cap,axis,.107,.087);
        if(j>=2)indices.push(v,v+j-1,v+j);
      }
    }
  }
  for(let arc=0;arc<arcs.length;arc+=2) {
    const start=arcs[arc], end=arcs[arc+1];
    for(let i=start;i<=end;i++){
      if(kind==='armor'&&(i-start)%3===1)continue;
      const base=new Vector3(...tide[i]).lerp(new Vector3(...foot[i]),.67);
      const axis=new Vector3(...foot[i-1]).sub(new Vector3(...foot[i+1])).setY(0).normalize();
      const outward=new Vector3(-axis.z,0,axis.x);
      const pitch=Math.hypot(foot[i+1][0]-foot[i-1][0],foot[i+1][2]-foot[i-1][2])/2;
      const scale=Math.min(pitch>1.3 ? 1.16 : .84,pitch*.82);
      if(kind==='armor') {
        tetrapod(base.addScaledVector(outward,.12).setY(-.31+rand()*.13));
      } else {
        const pool=kind==='pool' && (i-start)%5===2 && i<end;
        const lift=kind==='ledge'?.49:.34;
        const height=-.35+Math.sin(Math.PI*(i-start)/(end-start))*lift+rand()*.14;
        if(pool)base.addScaledVector(outward,.335);
        const reach=.41+rand()*.25;
        shelf(base,axis,scale,pool?reach+.08:reach,pool?-.28+.043*Math.sin(i*4.2):height,pool);
        if(pool || (i-start)%3!==1)continue;
        const pebble=base.addScaledVector(outward,.45+rand()*.23).addScaledVector(axis,scale*.27);
        shelf(pebble,axis,scale*.61,.31+rand()*.13,-.42+rand()*.19,false);
      }
    }
  }
}
