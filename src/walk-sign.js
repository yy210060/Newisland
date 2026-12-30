import {fitSignLight} from './sign-light.js';
import {DoubleSide,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';

import {plaqueStyle,signTexture} from './lettering.js';

// Artwork is only rasterised on opening the walking controls. Its texel
// density is independent of the overview and of the user's UI font size.
export function inscription(parent,x,y,z,width,height,first,second,model){
  if(typeof document==='undefined')return;
  const map=signTexture(width,height,{
    lines:[first],subtitle:second,style:plaqueStyle(first,model),model,
    color:'#164447',foreground:'#fff2d5'
  });
  const label=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({map,toneMapped:false}));
  fitSignLight(label,first,model);
  label.position.set(x,y,z);label.userData.walkSign=true;parent.add(label);
}

export function glassPane(leaf,width,height,y){
  const pane=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({
    color:'#92d2d2',transparent:true,opacity:.19,depthWrite:false,side:DoubleSide
  }));
  pane.position.y=y;
  pane.userData.walkPane=true;
  leaf.add(pane);
}

// Only the sign and the sliding panes are local. The masonry and trim
// share geometry and materials with the whole town.
export function releaseRoomPart(node){
  if(node.isInstancedMesh)node.dispose();
  if(node.userData.walkSign||node.userData.walkPane){
    node.material.map?.dispose();
    node.geometry.dispose();
    node.material.dispose();
  }
}
