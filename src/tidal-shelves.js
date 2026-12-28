import {Color,Vector3} from 'three';

// Inclusive sectors of the same 96 bearings used to build the quay.
// Leave gaps at bridge approaches, ferries, boardwalks and swimming areas.
const banks = {
  soochow:['stone',52,56,86,90],
  gender:['stone',36,45,68,76],
  justice:['stone',42,51],
  disability:['stone',27,36,55,63],
  children:['pool',5,15,48,54],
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
  function strip(a,b) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      normal.crossVectors(edge.subVectors(b[i],a[i]),normal.subVectors(a[j],a[i])).normalize();
      const shade=.86+.19*rand();
      const add=p=>{
        paint.copy(wet).lerp(side,Math.min(1,Math.max(0,(p.y+.53)*3)))
          .lerp(cap,Math.max(0,normal.y)*.93).multiplyScalar(shade);
        // Stay within one stone of the existing tiled mineral material.
        return vertex(p.x,p.y,p.z,paint,normal,.09+.03*Math.sin(p.x),.10+.05*Math.sin(p.z+p.y));
      };
      const v=add(a[i]);
      add(b[i]);add(b[j]);add(a[j]);
      indices.push(v,v+1,v+2,v,v+2,v+3);
    }
  }
  function shelf(center,axis,length,width,height,pool) {
    const ring=[], count=pool?12:7;
    for(let i=0;i<count;i++) {
      const angle=i*Math.PI*2/count, scale=.84+rand()*.26;
      const a=Math.cos(angle)*length*scale,b=Math.sin(angle)*width*scale;
      ring.push(new Vector3(a*axis.x-b*axis.z,0,a*axis.z+b*axis.x));
    }
    const at=(r,y)=>ring.map(p=>p.clone().multiplyScalar(r).add(center).setY(y));
    const rim=at(.72,height),lip=at(.94,height-.082);
    strip(at(1,-.75),lip);strip(lip,rim);
    if(pool) {
      // Open the centre down to the actual sea plane. The animated water
      // and sunlight remain continuous through the hole, even at low zoom.
      const basin=at(.48,height-.014);
      strip(rim,basin);strip(basin,at(.40,-.69));
    } else {
      // A fan with a slight crown provides the stone's sunlit top.
      const top=center.clone().setY(height+.026);
      for(let i=0;i<ring.length;i++){
        const a=rim[i], b=rim[(i+1)%ring.length];
        normal.crossVectors(edge.subVectors(top,a),normal.subVectors(b,a)).normalize();
        const first=vertex(a.x,a.y,a.z,cap,normal,.072,.108);
        vertex(top.x,top.y,top.z,cap,normal,.082,.144);
        vertex(b.x,b.y,b.z,cap,normal,.099,.121);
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
      const scale=Math.min(.84,pitch*.82);
      if(kind==='armor') {
        tetrapod(base.addScaledVector(outward,.12).setY(-.31+rand()*.13));
      } else {
        const pool=kind==='pool' && (i-start)%5===2 && i<end;
        const lift=kind==='ledge'?.49:.34;
        const height=-.35+Math.sin(Math.PI*(i-start)/(end-start))*lift+rand()*.14;
        shelf(base,axis,scale,.41+rand()*.25,height,pool);
        if(pool || (i-start)%3!==1)continue;
        const pebble=base.addScaledVector(outward,.45+rand()*.23).addScaledVector(axis,scale*.27);
        shelf(pebble,axis,scale*.61,.31+rand()*.13,-.42+rand()*.19,false);
      }
    }
  }
}
