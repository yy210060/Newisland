import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {groundById} from './islands.js';
import {pierHeight} from './fishing-pier.js';
import {seaLevel} from './ocean.js';

const quay=groundById.get('harbor-island');
const steel='#344c58',silver='#9fb9bb',rubber='#25323c',ochre='#e8a847',rope='#e5ca90';
const box=new T.BoxGeometry(),post=new T.CylinderGeometry(.5,.5,1,8);
const coil=new T.TorusGeometry(.43,.07,5,16),tyre=new T.TorusGeometry(.36,.14,7,16);
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
const top=seaLevel+.305, drop=pierHeight-top;

// Bake hardware and lines once. Only the group transforms move with the tide.
function batch(parent,name,build){
  const parts=[],pose=new T.Object3D(),color=new T.Color(),axis=new T.Vector3(0,1,0);
  function add(shape,tint,x,y,z,w,h,d,pitch=0,yaw=0){
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    if(pitch.isQuaternion)pose.quaternion.copy(pitch);
    else pose.rotation.set(pitch,yaw,0);
    pose.updateMatrix();
    const geometry=shape.clone().applyMatrix4(pose.matrix);
    const rgb=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3);
    color.set(tint);
    for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,color.r,color.g,color.b);
    geometry.setAttribute('color',rgb);
    parts.push(geometry);
  }
  const direction=new T.Vector3(),q=new T.Quaternion();
  function rod(a,b,width,tint){
    const [x,y,z]=a,[u,v,w]=b;
    direction.set(u-x,v-y,w-z);
    const length=direction.length();
    add(post,tint,(x+u)/2,(y+v)/2,(z+w)/2,width,length+.003,width,
      q.setFromUnitVectors(axis,direction.normalize()));
  }
  build(add,rod);
  const mesh=new T.Mesh(mergeGeometries(parts),material);
  mesh.name=name;
  mesh.receiveShadow=true;
  mesh.raycast=()=>{};
  parent.add(mesh);
  return mesh;
}

function gangway(add,rod){
  // The upper hinge meets the fishing pier and the bottom shoe slides
  // on the pontoon. The open west half of the pier is reserved for casting.
  const run=2.4/12;
  for(let i=0;i<12;i++){
    const x=.86+(i+.5)*run,y=-drop*i/12;
    add(box,i%2?'#b88457':'#c49364',x,y-.032,4.15,run-.004,.064,1.08);
    add(box,i%3?steel:ochre,x+.069,y+.002,4.15,.035,.005,1.026);
  }
  for(const z of [3.61,4.69]){
    const y=x=>-(x-.96)*drop/2.4;
    rod([.86,y(.86)-.125,z],[3.26,y(3.26)-.125,z],.107,steel);
    for(const x of [.93,1.68,2.43,3.18])
      rod([x,y(x)-.105,z],[x,y(x)+.565,z],.042,silver);
    rod([.93,y(.93)+.565,z],[3.18,y(3.18)+.565,z],.055,ochre);
    rod([.93,y(.93)+.27,z],[3.18,y(3.18)+.27,z],.026,silver);
  }
}

function landing(add,rod){
  const deck=['#c08556','#b77849','#cb9461','#c28e60'];
  add(box,steel,4,-.13,4.72,1.49,.17,3.34);
  for(let i=0;i<19;i++){
    add(box,deck[i%4],4,-.031,3.10+i*.18,1.48,.062,.171);
    for(const x of [3.341,4.662])add(post,silver,x,.001,3.1+i*.18,.023,.006,.023);
  }
  for(const z of [3.48,4.72,5.96]){
    add(box,'#287679',4,-.31,z,1.35,.33,.85);
    add(tyre,rubber,4.79,-.135,z,.324,.324,.324,0,Math.PI/2);
    rod([4.65,.026,z],[4.81,.01,z],.032,rope);
  }
  for(const z of [3.23,6.21]){
    // Captive guide rings move vertically on the fixed piles.
    add(coil,silver,3.47,.034,z,.265,.265,.265,Math.PI/2);
    add(box,steel,4.49,.022,z,.245,.045,.226);
    add(post,steel,4.49,.135,z,.131,.202,.131);
    add(post,ochre,4.49,.243,z,.188,.04,.188);
    for(let i=0;i<3;i++)add(coil,rope,4.49,.078+i*.034,z,.172,.172,.172,Math.PI/2);
    const line=t=>[3.47+1.02*t,.136+.003*t-.224*t*(1-t),z];
    for(let i=0;i<8;i++)rod(line(i/8),line((i+1)/8),.028,rope);
  }
  // A coiled line and a small slatted fish crate leave the stair landing free.
  for(let i=0;i<4;i++)add(coil,rope,4.24,.014+i*.03,5.77,.38-i*.025,.38-i*.025,.38,Math.PI/2);
  for(const x of [3.49,3.91])for(const z of [5.35,5.68])add(box,'#20686d',x,.135,z,.044,.27,.044);
  for(let i=0;i<3;i++){
    for(const z of [5.35,5.68])add(box,'#499b97',3.70,.051+i*.09,z,.46,.065,.028);
    for(const x of [3.49,3.91])add(box,'#317676',x,.051+i*.09,5.515,.028,.065,.33);
  }
  add(box,'#31575f',3.70,.025,5.515,.43,.039,.34);
}

export function harborWharf(){
  const group=new T.Group();
  group.name='harbor-wharf';
  group.position.set(quay.x,0,quay.z);
  batch(group,'harbor-moorings',add=>{
    for(const z of [3.23,6.21]){
      add(post,'#594b42',3.47,top-.171,z,.162,1.66,.162);
      add(post,steel,3.47,top+.539,z,.185,.186,.185);
      add(post,ochre,3.47,top+.664,z,.191,.067,.191);
      if(z>6){
        add(tyre,'#dd4c2c',3.47,top+.36,z+.14,.452,.452,.452);
        for(const side of [-1,1]){
          add(box,'#fff1ca',3.47+side*.164,top+.36,z+.14,.125,.059,.13);
          add(box,'#fff1ca',3.47,top+.36+side*.164,z+.14,.059,.125,.13);
        }
      }
    }
  });
  const stairs=batch(group,'harbor-gangway',gangway);
  const deck=batch(group,'harbor-pontoon',landing);
  stairs.position.y=pierHeight;
  deck.position.y=top;
  return {group,update(t,target,zoom){
    // Keep the same silhouette from the overview and in night mode.
    // The parent passes t=0 when reduced motion is enabled.
    if(zoom<=1.48 || Math.hypot(target.x-quay.x,target.z-quay.z)>39)t=0;
    const tide=.028*Math.sin(.91*t)+.013*Math.sin(1.66*t);
    deck.position.y=top+tide;
    stairs.scale.y=1-tide/drop;
  }};
}
