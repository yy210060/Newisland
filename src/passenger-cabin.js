import {BoxGeometry, CylinderGeometry, Color, Group, Float32BufferAttribute, Mesh, MeshBasicMaterial, MeshLambertMaterial, TorusGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Shell extents match the four moving vehicles. Positive Z is the head of
// the train. The suspended cabin's origin is its trolley on the wire.
export const cars = {
  train:  {x:.381,z:1.18, floor:.235,roof:.961,eye:.701,sill:.535,posts:3,wall:'#ecede6',frame:'#31556a',rail:'#afbeb7',seat:'#257e9c',edge:'#51cec3'},
  bus:    {x:.554,z:1.64, floor:.138,roof:1.07,eye:.749,sill:.514,posts:4,wall:'#f3dfbd',frame:'#165157',rail:'#ffb747',seat:'#1d7572',edge:'#ed8754'},
  forest: {x:.444,z:1.20, floor:.318,roof:1.05,eye:.841,sill:.677,posts:5,wall:'#d9a46c',frame:'#663829',rail:'#e7b65e',seat:'#924636',edge:'#efbc69'},
  cable:  {x:.462,z:.334, floor:-1.339,roof:-.58,eye:-.808,sill:-1.032,posts:1,wall:'#ffeecc',frame:'#aa3925',rail:'#f9c468',seat:'#23616c',edge:'#f6c567'}
};

// Built once on first entry per ride. Two static draws, no image requests
// or canvas textures. All window openings are real gaps in the shell.
export function passengerCabin(mode,doors=[]){
  const {x,z,floor,roof,sill,posts,wall,frame,rail,seat,edge}=cars[mode];
  const cable=mode==='cable',wood=mode==='forest',bus=mode==='bus';
  const parts=[],lamps=[],color=new Color();
  function add(g,x,y,z,c,lit=false){
    g.translate(x,y,z);
    color.set(c);
    const rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    if(g.index)g=g.toNonIndexed();
    (lit?lamps:parts).push(g);
  }
  function box(x,y,z,w,h,d,c,lit){
    add(new BoxGeometry(w,h,d),x,y,z,c,lit);
  }
  const trim=wood?'#482c21':'#283d46';
  const top=roof-(cable?.044:.067);
  const mid=(sill+top)/2;
  box(0,floor-.018,0,2*x,.035,2*z,wood?'#8a543c':'#536668');
  box(0,roof+.015,0,2*x,.03,2*z,wall);
  for(let i=-4;i<=4;i++){
    const u=i*x/5;
    box(u,floor+.001,0,.004,.002,2*z,wood?'#583828':'#677d7e');
    if(wood)box(u,roof-.004,0,.008,.008,2*z,frame);
  }
  const strip=wood?.145:z*1.62;
  for(const i of wood?[-.7,0,.7]:[0]){
    box(0,roof-.012,i,.132,.023,strip+.012,trim);
    box(0,roof-.027,i,.114,.009,strip,wood?'#ffca86':'#fff2d2',true);
    for(let j=0;j<6;j++)box(.09,roof-.011,i+(j-2.5)*.022,.026,.01,.009,trim);
  }
  for(const s of [-1,1]){
    const X=x*s,Z=z*s;
    // The walk-only cabin has real gaps from sill to floor. The ordinary
    // sightseeing cabin keeps its original uninterrupted seals and seats.
    const portals=doors.filter(d=>d.side===s);
    function panel(y,w,h,c){
      let from=-z;
      for(const d of portals){
        const to=d.z-d.half;
        box(X,y,(from+to)/2,w,h,to-from,c);
        from=d.z+d.half;
      }
      box(X,y,(from+z)/2,w,h,z-from,c);
    }
    for(const door of portals){
      for(const edge of [-1,1]){
        box(X,(top+floor)/2,door.z+edge*door.half,.036,top-floor,.016,frame);
      }
      box(X*.91,floor+.004,door.z,x*.21,.006,door.half*2,'#ffbd3a');
    }
    // Side and end panels, raised window seals, header, insulated ledge.
    for(const [lo,hi,c] of [[floor,sill,wall],[top,roof,wall],[sill-.04,sill-.018,edge],[floor,floor+.044,frame]]){
      const size=c===wall?.022:.026;
      if(lo>=top)box(X,(lo+hi)/2,0,size,hi-lo,2*z,c);
      else panel((lo+hi)/2,size,hi-lo,c);
      box(0,(lo+hi)/2,Z,2*x,hi-lo,size,c);
    }
    for(const [height,width,c] of [[sill,.052,frame],[top,.04,frame],[sill+.012,.023,trim],[top-.012,.023,trim]]){
      if(height>mid)box(X,height,0,width,.016,2*z,c);
      else panel(height,width,.016,c);
      box(0,height,Z,2*x,.016,width,c);
    }
    for(let i=0;i<=posts;i++){
      const pos=z*(2*i/posts-1);
      if(portals.some(door=>Math.abs(pos-door.z)<door.half))continue;
      box(X,mid,pos,.031,top-sill,.034,trim);
      box(X*.98,mid,pos,.036,top-sill,.022,frame);
    }
    // Rails and corner stanchions. Cable car has large panoramic windows.
    for(const post of [-1,1]){
      box(X*.98,mid,post*z*.97,.048,top-sill,.046,frame);
      if(cable || wood)box(s*x*.84,mid,post*z*.99,.059,top-sill,.036,frame);
    }
    if(cable || wood){
      box(s*(x-.04),sill-.055,0,.016,.016,2*z,rail);
      if(wood)for(let i=0;i<24;i++)box((x-.012)*s,sill-.136,z*(i-11.5)/12,.007,.139,.006,frame);
    } else {
      for(const sign of [-1,1]){
        const h=roof-floor;
        const pole=portals.length&&!bus ? .43 : z*.52;
        add(new CylinderGeometry(.009,.009,h,10),s*.166,(roof+floor)/2,sign*pole,rail);
        box(s*.166,roof-.052,sign*pole,.032,.026,.033,trim);
        if(bus){
          box(s*.166,sill+.029,sign*z*.52,.031,.062,.031,trim);
          box(s*.166,sill+.029,sign*z*.52,.034,.024,.033,'#ec4932');
        }
      }
      add(new CylinderGeometry(.01,.01,z*1.68,10).rotateX(Math.PI/2),s*.166,roof-.052,0,rail);
      for(const i of [-2,-1,0,1,2]){
        const along=z*i*.2;
        box(s*.166,roof-.074,along,.011,.05,.018,trim);
        add(new TorusGeometry(.024,.0048,5,14).rotateY(.37*s),s*.166,roof-.116,along,bus?rail:wall);
      }
    }
    // Lit route diagram above each end, including a contrasting terminus.
    box(0,roof-.041,.977*Z,x*.97,.065,.025,trim);
    box(0,roof-.039,.977*Z-s*.013,x*.78,.005,.003,edge,true);
    for(let i=-2;i<=2;i++)box(i*x*.193,roof-.039,.977*Z-s*.015,.016,.016,.005,i===2?'#ffaf51':'#ecf9e3',true);
    if(bus||wood){
      // Transverse seats leave a central aisle and a door bay by the bus step.
      for(const i of [-1,1]){
        const pos=i*z*.674,center=s*x*.61,span=x*.67;
        box(center,floor+.087,pos,span*.79,.167,.123,frame);
        add(new RoundedBoxGeometry(span,.06,.25,1,.017),center,floor+.181,pos,seat);
        add(new RoundedBoxGeometry(span,.268,.045,1,.017),center,floor+.313,pos+i*.122,seat);
        box(center,floor+.4,pos+i*.122,span*.78,.024,.048,edge);
        if(wood)for(let j=-2;j<=2;j++)box(center+j*span*.15,floor+.307,pos+i*.122,.008,.147,.047,frame);
        else box(center,floor+.45,pos+i*.122,span*.72,.023,.034,rail);
      }
    }else{
      // Inward-facing benches and a coloured priority seat.
      const n=cable?2:6,step=z*1.84/n,depth=cable?.173:.159;
      const count=portals.length?2:n;
      box(X*.8,floor+.078,0,depth*.92,.158,count*step,frame);
      for(let i=(n-count)/2;i<(n+count)/2;i++){
        const pos=(i-(n-1)/2)*step,paint=i===0&&!cable?'#365284':seat;
        add(new RoundedBoxGeometry(depth,.043,step-.01,1,.014),X*.76,floor+.166,pos,paint);
        box(X*.94,floor+.228,pos,.038,.11,step-.008,paint);
        box(X*.93,floor+.241,pos,.043,.014,step-.012,edge);
      }
    }
  }
  const group=new Group();
  group.name=mode+'-passenger-cabin';
  group.add(new Mesh(mergeGeometries(parts),new MeshLambertMaterial({
    vertexColors:true,emissive:'#251d17',fog:false
  })),new Mesh(mergeGeometries(lamps),new MeshBasicMaterial({
    vertexColors:true,toneMapped:false,fog:false
  })));
  return group;
}
