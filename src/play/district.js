import {fishingSites} from './shores.js';
import {buoy,positionBuoy} from './buoy.js';
import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Mesh,MeshStandardMaterial,Vector3} from 'three';
import {art,batch} from './art.js';
import {parkOrigin,parkBridge,parkNormals,deckHalf} from './site.js';
import {activityAt} from './block.js';
import {makePark} from './park.js';

function boardwalk(){
  const bridge=new Group(),{bar,cyl,ball}=art(bridge),positions=[],colors=[];
  const up=new Vector3(0,1,0),tone=new Color();
  bridge.name='sports-boardwalk';
  const spans=parkBridge.map((p,i)=>(x,h=0)=>p.clone().addScaledVector(parkNormals[i],x).addScaledVector(up,h));
  function face(a,b,c,d,color){
    tone.set(color);
    for(const p of [a,b,c,a,c,d]){positions.push(p.x,p.y,p.z);colors.push(tone.r,tone.g,tone.b);}
  }
  const last=spans.length-1;
  // Tuck the first board into the 1.65 school promenade and the last
  // board into the 1.70 park deck. Neither landing needs a floating plate.
  const top=i=>i<5?[-.061,-.046,-.024,-.003,.009][i]:i===last?-.016:i===last-1?.007:.011;
  for(let i=1;i<=last;i++){
    const a=spans[i-1],b=spans[i],h=top(i-1),k=top(i);
    const edge=deckHalf-.113;
    face(a(-edge,h),b(-edge,k),b(edge,k),a(edge,h),i%3?0xe4b180:0xeabf8d);
    face(a(-deckHalf,-.24),a(deckHalf,-.24),b(deckHalf,-.24),b(-deckHalf,-.24),0x285052);
    for(const side of [-1,1]){
      const x=side*deckHalf,s=side*1.066;
      // Inlaid edges and continuous fascias use the exact same vertices
      // as the timber deck, including the bent ends of the gangway.
      if(side===1)face(a(edge,h),b(edge,k),b(x,k),a(x,h),0xaa643c);
      else face(a(x,h),b(x,k),b(-edge,k),a(-edge,h),0xaa643c);
      face(a(x,h),b(x,k),b(x,-.24),a(x,-.24),0x264953);
      if(i<6||i===last)continue;
      for(const y of [.32,.66])bar(a(s,y).toArray(),b(s,y).toArray(),.038,0x25555b);
      if(i%4===0||i===last-1){
        const p=b(s);
        cyl(p.x,p.y+.34,p.z,.048,.68,0x204650,8);
        if(i%12===0){
          if(i<57||i>86)cyl(p.x,(p.y-1)*.5,p.z,.155,p.y+.85,0x958679,10);
          ball(p.x,p.y+.72,p.z,.088,0xffe6a0);
        }
      }
    }
  }
  for(const edge of [-1.066,1.066]){
    const p=spans[5](edge);cyl(p.x,p.y+.34,p.z,.048,.68,0x204650,8);
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const deck=new Mesh(g,new MeshStandardMaterial({vertexColors:true,side:DoubleSide}));
  deck.name='sports-boardwalk-deck';deck.receiveShadow=true;
  bridge.add(deck);
  return batch(bridge);
}
export function district(scene,beach,invalidate){
  const root=new Group();
  root.name='school-athletics';
  const park=makePark();
  park.position.copy(parkOrigin);
  park.userData.sportAt=p=>activityAt(p.x-parkOrigin.x,p.z-parkOrigin.z);
  // All six close-up fishing targets share a single draw call. The solitary
  // walk buoy and shoreline wildlife take over during an activity.
  const marker=buoy();
  const targets=new InstancedMesh(marker.geometry,marker.material,fishingSites.length);
  fishingSites.forEach((site,i)=>{
    positionBuoy(marker,site);
    marker.updateMatrix();
    targets.setMatrixAt(i,marker.matrix);
  });
  targets.name='fishing-spots';
  targets.userData.sportAt=(_,index)=>fishingSites[index]?.id;
  root.add(park,boardwalk(),targets);scene.add(root);
  const lights=park.children.find(child=>child.userData.nightLight);
  function neighbourhood(isBeach){
    let practice,loading=false;
    const center=isBeach?beach:parkOrigin;
    return (focus,available,seconds,still,weather)=>{
      const near=available&&(focus.x-center.x)**2+(focus.z-center.z)**2<(isBeach?23:34)**2;
      if(near&&!loading&&!practice){
        loading=true;
        Promise.all([import('./ambient.js'),isBeach?import('./coast.js'):import('./sports.js')])
          .then(([{openPractice},engine])=>{
            practice=openPractice(root,isBeach?engine.coastOrigin:parkOrigin,engine,isBeach);
            invalidate();
          }).catch(()=>{loading=false;});
      }
      practice?.update(near,seconds,still,weather);
    };
  }
  const sand=neighbourhood(true),field=neighbourhood(false);
  function update(focus,scale,hidden,seconds,still,active,weather,exploring){
    root.visible=!hidden;
    if(lights)lights.visible=weather.night;
    const available=!hidden&&!active&&scale>1.6;
    targets.visible=available&&exploring;
    field(focus,available,seconds,still,weather);
    sand(focus,available,seconds,still,weather);
  }
  return {update,root};
}
