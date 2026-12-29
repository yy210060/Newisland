import {Bone,CubicBezierCurve3,TubeGeometry,Color,CylinderGeometry,Float32BufferAttribute,Group,MathUtils,Quaternion,
  MeshStandardMaterial,Skeleton,SkinnedMesh,Sphere,SphereGeometry,TorusGeometry,
  Uint16BufferAttribute,Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {bootStep,humanStep,bodyStep} from './human-gait.js';

// Pieces are rigidly attached to a small skeleton. All the clothing,
// hair and moving equipment share one indexed draw.
export function createCarer(){
  const group=new Group(),bones=[],parts=[];
  const skin='#fbb384',hair='#282432',shine='#433949',ink='#201b26',seam='#a5714f',
    shirt='#e9c69b',denim='#305994',tee='#14151b',cream='#fff0d4',boot='#924329';
  function bone(name){
    const joint=new Bone();joint.name=name;
    bones.push(joint);
    return joint;
  }
  function part(shape,tint,x,y,z,rx=0,ry=0,rz=0){
    shape.deleteAttribute('uv');
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const n=shape.attributes.position.count,colour=new Color(tint);
    const paint=new Float32Array(n*3),index=new Uint16Array(n*4),weights=new Float32Array(n*4);
    for(let i=0;i<n;i++){
      colour.toArray(paint,3*i);
      index[i*4]=bones.length-1;weights[i*4]=1;
    }
    shape.setAttribute('color',new Float32BufferAttribute(paint,3));
    shape.setAttribute('skinIndex',new Uint16BufferAttribute(index,4));
    shape.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    parts.push(shape);
  }
  const oval=(c,x,y,z,w,h,d,rz=0,n=10)=>
    part(new SphereGeometry(1,n,Math.ceil(n*.64)).scale(w,h,d),c,x,y,z,0,0,rz);
  const tube=(c,x,y,z,a,b,h,rx=0,rz=0)=>
    part(new CylinderGeometry(a,b,h,12),c,x,y,z,rx,0,rz);
  const hoop=(c,x,y,z,r,w,rx=0,ry=0)=>
    part(new TorusGeometry(r,w,5,22),c,x,y,z,rx,ry);

  const patch=(c,x,y,z,w,h,d,rz=0,ry=0)=>
    part(mergeVertices(new RoundedBoxGeometry(w,h,d,1,.006)),c,x,y,z,0,ry,rz);

  const body=bone('shirt');
  oval(denim,0,.043,0,.144,.124,.119);
  tube(skin,0,.379,0,.064,.061,.119);
  oval(tee,0,.305,0,.178,.067,.117);
  part(new CylinderGeometry(.176,.157,.278,24).scale(1,1,.74),tee,0,.175,0);
  hoop(tee,0,.363,0,.073,.012,Math.PI/2);
  // Leave the overshirt open at the front so the black tee shows through.
  part(new CylinderGeometry(.193,.18,.306,26,1,true,.417,2*Math.PI-.834)
    .scale(1,1,.76),shirt,0,.165,0);
  oval(shirt,0,.305,-.045,.18,.068,.086);
  for(const side of [-1,1]){
    oval(shirt,side*.116,.317,.021,.071,.047,.098);
    patch(shirt,side*.08,.165,.128,.025,.305,.015,-side*.017,side*.32);
    patch(seam,side*.091,.165,.126,.003,.303,.015,-side*.017,side*.43);
    patch(cream,side*.084,.324,.106,.074,.093,.037,side*.48,side*.32);
    patch(shirt,side*.117,.234,.113,.06,.053,.015,0,side*.58);
    patch(seam,side*.118,.253,.119,.063,.01,.01,0,side*.58);
  }
  for(let i=0;i<4;i++)oval('#79533b',.079+i*.001,.046+.068*i,.138,.0085,.0085,.005);

  const head=bone('head');
  oval(hair,0,.027,-.056,.232,.221,.19,0,18);
  oval(skin,0,-.013,.027,.222,.205,.199,0,20);
  oval(hair,0,.157,-.028,.252,.133,.213,0,18);
  for(const s of [-1,1]){
    oval(skin,s*.219,-.048,.021,.034,.045,.036);
    oval(hair,s*.203,.075,.015,.042,.11,.104,s*.102,12);
    oval(ink,s*.082,-.032,.214,.021,.029,.011);
    oval('#fffaf1',s*.082-.006,-.023,.224,.007,.008,.005);
    oval(hair,s*.083,.022,.211,.035,.009,.009,s*.103);
    oval('#f58b66',s*.129,-.078,.179,.026,.009,.009);
  }
  oval('#ed9164',0,-.064,.221,.014,.01,.011);
  part(new TorusGeometry(.029,.0045,5,12,2.17),boot,0,-.077,.211,0,0,3.627);

  // Taper the swept fringe along a curved centreline, including its hook.
  function lock(col,radius,...points){
    const path=new CubicBezierCurve3(...points.map(p=>new Vector3(...p)));
    const strand=new TubeGeometry(path,16,radius,8);
    const pos=strand.attributes.position,point=new Vector3();
    for(let i=0;i<=16;i++){
      const t=i/16,center=path.getPointAt(t);
      for(let j=i*9;j<i*9+9;j++){
        point.fromBufferAttribute(pos,j).lerp(center,t**1.6);
        pos.setXYZ(j,point.x,point.y,point.z);
      }
    }
    strand.computeVertexNormals();
    part(strand,col,0,0,0);
  }
  oval(hair,-.084,.209,.069,.157,.098,.122,.15,16);
  oval(hair,.135,.181,.054,.125,.084,.124,-.64,16);
  lock(hair,.079,[-.108,.225,.109],[-.244,.217,.123],[-.203,.036,.13],[-.201,-.018,.102]);
  lock(hair,.073,[.097,.204,.096],[.129,.127,.195],[.201,.156,.127],[.213,.014,.097]);
  lock(hair,.082,[-.12,.202,.089],[-.188,.164,.198],[-.072,.076,.194],[-.002,.063,.239]);
  lock(hair,.085,[-.056,.22,.116],[-.166,.139,.238],[-.11,.052,.248],[.027,.046,.238]);
  lock(shine,.012,[-.094,.24,.188],[-.171,.176,.233],[-.144,.08,.266],[-.038,.054,.263]);
  const limbs=[-1,1].map(side=>{
    const thigh=bone('thigh'+side);
    tube(denim,0,.5,0,.071,.076,.97);
    tube('#7394bc',side*.072,.476,0,.002,.003,.87);
    oval(denim,0,.99,0,.071,.202,.069);
    const shin=bone('calf'+side);
    tube(denim,0,.442,0,.057,.065,.88);
    tube(cream,0,.775,0,.051,.053,.25);
    tube('#6390bc',0,.76,0,.061,.065,.157);
    tube('#94b4cb',0,.709,0,.063,.066,.023);
    tube('#7394bc',side*.061,.385,0,.002,.003,.62);
    const foot=bone('shoe'+side);
    oval(boot,0,-.004,.025,.065,.057,.104);
    oval(cream,0,-.04,.034,.068,.023,.108);
    for(let i=0;i<2;i++)oval(cream,0,.042-i*.01,.046+i*.027,.047,.007,.01);
    const sleeve=bone('sleeve'+side);
    oval(shirt,0,.42,0,.077,.79,.077);
    tube(cream,0,.8,0,.071,.074,.22);
    tube(seam,0,.719,0,.074,.075,.025);
    const arm=bone('wrist'+side);
    tube(skin,0,.5,0,.036,.048,1);
    oval(skin,0,.005,0,.048,.209,.048);
    const hand=bone('palm'+side);
    oval(skin,0,0,0,.048,.057,.044);
    oval(skin,-side*.036,.013,.016,.024,.03,.024);
    return {side,thigh,shin,foot,sleeve,arm,hand,step:{},boot:{}};
  });

  // Only the grip target travels on the rig. The jug lives on the sill.
  const jug=bone('pitcher');
  const stream=bone('water');
  tube('#89ddf3',0,.5,0,.011,.008,1);

  const mesh=new SkinnedMesh(mergeGeometries(parts),new MeshStandardMaterial({vertexColors:true,roughness:.78}));
  mesh.raycast=()=>{};
  mesh.receiveShadow=true;
  mesh.boundingSphere=new Sphere(new Vector3(0,.68,.09),.91);
  mesh.add(...bones);
  mesh.bind(new Skeleton(bones));
  group.add(mesh);

  // Two equal lengths, with knees bending forward and elbows back. Feet
  // are placed separately so the shoes remain flat during a deep squat.
  const dir=new Vector3(),middle=new Vector3(),bend=new Vector3();
  const a=new Vector3(),b=new Vector3(),tip=new Vector3();
  // The limbs point down. Start there to keep the jeans seam on the
  // outside even as a foot swings directly under the hip.
  const down=new Vector3(0,-1,0),flip=new Quaternion(1,0,0,0);
  function span(joint,start,end){
    dir.subVectors(end,start);
    joint.position.copy(start);
    joint.scale.y=dir.length();
    joint.quaternion.setFromUnitVectors(down,dir.normalize()).multiply(flip);
  }
  function pair(first,second,length){
    dir.subVectors(b,a);
    const lift=Math.sqrt(Math.max(.0003,length*length-dir.lengthSq()*.25));
    dir.normalize();
    bend.addScaledVector(dir,-bend.dot(dir)).setLength(lift);
    middle.lerpVectors(a,b,.5).add(bend);
    span(first,a,middle);
    span(second,middle,b);
  }
  group.userData.pose=({seconds=0,phase=0,motion=0,crouch=0,pour=0,watch=0,still=false,pat=null,grip=0,sit=0,lapWatch=0,cradle=0,rub=0,dream=0})=>{
    const t=still?0:seconds,c=crouch,p=pour,walk=still?0:motion*(1-c);
    const step=bodyStep(phase,walk);
    const breathe=.005*Math.sin(t*2.8)*(1-walk),notice=watch*(1-p);
    const offer=pat?.offer??0;
    body.position.set(step.shift,.492+step.rise-.219*c+breathe,-.092*c+.037*offer);
    // Shift over the planted feet and tilt away from the reaching arm.
    body.rotation.set(step.lean+.606*c+.095*notice-.016*offer,step.shoulderTurn,step.roll+.115*offer);
    head.position.set(0,.547,.018).applyQuaternion(body.quaternion).add(body.position);
    head.rotation.set(.047+.45*c+.16*notice+.024*Math.sin(2*t),step.shoulderTurn*.54-.51*notice+.56*offer,-.103*notice+.18*offer);
    if(sit>0){
      // Settle onto the boards with feet in front, then make space for her.
      body.position.y-=.14*sit+.034*Math.sin(sit*Math.PI);
      body.position.z-=.291*sit;
      body.rotation.x+=.30*Math.sin(sit*Math.PI)-.087*sit;
      body.rotation.z-=.242*lapWatch;
      head.position.set(0,.547,.018).applyQuaternion(body.quaternion).add(body.position);
      head.rotation.x+=.12*sit+.18*lapWatch-.16*cradle;
      head.rotation.y+=.45*lapWatch-.92*cradle;
      head.rotation.z-=.142*cradle;
    }
    jug.position.set(-.016-.052*p,.343+.106*p+.066*Math.sin(p*Math.PI),.287+.138*p);
    jug.rotation.set(.955*p,0,0);
    stream.scale.x=stream.scale.z=Math.max(.0001,MathUtils.smoothstep(p,.74,.99));
    tip.set(.064,.101,.197).applyQuaternion(jug.quaternion).add(jug.position);
    span(stream,tip,b.set(0,.263,.66));
    if(p<=.74)stream.scale.y=.0001;
    for(const {side,thigh,shin,foot,sleeve,arm,hand,step:leg,boot:shoe} of limbs){
      humanStep(phase,side,walk,.74,leg);
      bootStep(leg,null,0,1,.063,.068,.139,shoe);
      foot.position.set(side*(.082+.031*c),.063+shoe.y,shoe.z+side*.036*c);
      foot.rotation.x=shoe.pitch;
      a.copy(body.position);a.x+=side*.079;
      b.copy(foot.position);
      bend.set(side*.32*c,0,1);
      pair(thigh,shin,.244);
      a.set(side*.160,.306,0).applyQuaternion(body.quaternion).add(body.position);
      b.set(side*(.207+.026*c),.444-.105*c,.056+leg.swing+.227*c+.079*notice);
      if(sit>0){
        // Open the arms for the jump. Support the chin as she dozes off
        // and curve the other arm around her hindquarters.
        b.x+=side*.095*lapWatch;
        b.y+=.035*sit;
        b.z+=.038*sit;
        if(side<0){
          b.x+=.017*cradle-.024*dream;
          b.y+=.060*cradle+.048*rub-.082*dream;
          b.z+=.035*cradle-.012*dream;
        }else{
          b.x-=.207*cradle;
          b.y+=.092*cradle+.024*rub;
          b.z+=.069*cradle;
        }
      }
      if(side<0 && grip>0){
        tip.set(-.144,.004,0).applyQuaternion(jug.quaternion).add(jug.position);
        b.lerp(tip,grip);
      }
      if(side>0 && offer>0){
        // Reach around the cheek first, then glide from the brow to the
        // crown. The two-bone arm keeps the elbow below the wrist.
        const {stroke,touch}=pat;
        const reach=MathUtils.smoothstep(offer,.38,1);
        b.x+=.075*Math.sin(offer*Math.PI)+(.032-.02*stroke-b.x)*reach;
        const crown=.653+.05*stroke+.026*stroke*(1-stroke);
        b.y+=(MathUtils.lerp(.766,crown,touch)-b.y)*MathUtils.smoothstep(offer,0,.82);
        b.z+=(.429+.095*stroke-b.z)*reach;
      }
      hand.position.copy(b);
      hand.rotation.x=side>0?offer*1.32:0;
      bend.set(side*(.21+.65*sit)+(side>0?.39*offer:0),-.86-.92*sit,-1+.86*sit);
      pair(sleeve,arm,.219);
    }
  };
  group.userData.pose({});
  return group;
}
