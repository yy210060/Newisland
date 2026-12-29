import {BufferAttribute,Color,CylinderGeometry,Mesh,MeshStandardMaterial,SphereGeometry} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seaLevel} from './ocean.js';
import {fishingSites} from './fishing-sites.js';
import {createFishingShore} from './fishing-shore.js';

// A single buoy follows the active shoreline, never taking up space on
// paths. The off-centre placement keeps the fish emblem beside the avatar.
function buoy(){
  const parts=[],tint=new Color(),ink='#123f49',cream='#fff6d8',orange='#f56432';
  function add(shape,paint,x,y,z){
    tint.set(paint);
    const rgb=new Float32Array(shape.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    shape.setAttribute('color',new BufferAttribute(rgb,3));
    parts.push(shape.translate(x,y,z));
  }
  function drum(top,bottom,height,y,paint){
    add(new CylinderGeometry(top,bottom,height,20),paint,0,y,0);
  }
  drum(.54,.4,.35,.08,orange);
  drum(.56,.56,.07,.19,ink);
  drum(.28,.53,.17,.33,cream);
  drum(.22,.28,.17,.50,orange);
  drum(.063,.082,.86,.99,ink);
  for(const y of [.67,.92,1.17])drum(.08,.08,.12,y,cream);
  const badge=1.62;
  add(new CylinderGeometry(.51,.51,.091,32).rotateX(Math.PI/2),orange,0,badge,0);
  add(new CylinderGeometry(.454,.454,.106,32).rotateX(Math.PI/2),ink,0,badge,0);
  // Emboss the fish on both faces of the enamel disc.
  add(new SphereGeometry(1,20,10).scale(.265,.154,.085),cream,-.081,badge,0);
  add(new CylinderGeometry(.165,.021,.192,10).rotateZ(-Math.PI/2),cream,.227,badge,0);
  for(const side of [-1,1])add(new SphereGeometry(.036,10,8),ink,-.202,badge+.035,.076*side);
  const mesh=new Mesh(mergeGeometries(parts),new MeshStandardMaterial({vertexColors:true,roughness:.53}));
  mesh.name='fishing-buoy';
  mesh.userData.walkLeaf=true;
  mesh.raycast=()=>{};
  return mesh;
}

export function createFishingMarkers(landmarks){
  let marker,active,wildlife;
  function update(feet,area){
    const shore=feet&&fishingSites.find(site=>site.area===area);
    const site=shore&&(feet.x-shore.x)**2+(feet.z-shore.z)**2<21**2?shore:null;
    if(active===site)return site?wildlife:null;
    active=site;
    if(!site){if(marker)marker.visible=false;return null;}
    if(!marker){
      marker=buoy();
      wildlife=createFishingShore(marker);
      landmarks.add(marker);
    }
    // Keep the whole wake afloat, including the extended shallows
    // at West Sands and the opposite bank of the narrow south channel.
    const depth=site.area==='harbor-island'?3.68:
      site.habitat==='sand'?7.27:site.habitat==='offshore'?8.6:site.habitat==='reef'?6.3:4.95;
    const dx=Math.sin(site.heading),dz=-Math.cos(site.heading);
    marker.position.set(site.x+dx*depth+dz*1.22,seaLevel,site.z+dz*depth-dx*1.22);
    marker.rotation.y=-site.heading;
    marker.visible=true;
    wildlife.place(site,depth);
    return wildlife;
  }
  function dispose(){
    if(!marker)return;
    wildlife.dispose();
    marker.removeFromParent();
    marker.geometry.dispose();
    marker.material.dispose();
    active=marker=wildlife=null;
  }
  return {update,dispose};
}
