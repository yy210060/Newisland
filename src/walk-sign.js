import {CanvasTexture,DoubleSide,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';

// Artwork is only rasterised on opening the walking controls. Its texel
// density is independent of the overview and of the user's UI font size.
export function inscription(parent,x,y,z,width,height,first,second){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');
  c.width=1024;c.height=Math.round(c.width*height/width);
  const ctx=c.getContext('2d');
  ctx.fillStyle='#154447';ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle='#eac989';ctx.lineWidth=3;ctx.strokeRect(10,10,c.width-20,c.height-20);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.round(c.height*.35)+'px "Noto Serif TC",serif';
  ctx.fillStyle='#fff1cc';ctx.fillText(first,512,c.height*.40,935);
  ctx.font='bold '+Math.round(c.height*.14)+'px system-ui,sans-serif';
  ctx.fillStyle='#efcd86';ctx.fillText(second,512,c.height*.74,954);
  const map=new CanvasTexture(c);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const label=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({map,toneMapped:false}));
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
