import {AdditiveBlending,CanvasTexture,CylinderGeometry,Group,Mesh,MeshBasicMaterial,PlaneGeometry,Sprite,SpriteMaterial,SRGBColorSpace} from 'three';

// Each open notebook carries one response to a prompt on the slate.
// The text is also returned to the caller for the accessible status line.
const ids=['access','privacy','speech','education'];
const topics=[
  ['無障礙','只有階梯的教室，誰進不來？','《身心障礙者權利公約》第 9 條要求消除障礙。教室入口、通道和座位都要能使用。',
    'Access','Who is left out when a classroom has only stairs?','Article 9 of the CRPD calls for removing barriers. Check the entrance, aisles and seats.'],
  ['隱私','班級合照可以直接上傳嗎？','《世界人權宣言》第 12 條保障隱私。分享合照前，先說明誰會看到，再問同學是否同意。',
    'Privacy','Can we post a class photo without asking?','Article 12 of the UDHR protects privacy. Explain who can see the photo and ask before sharing.'],
  ['表達自由','怎麼讓不同意見也被聽見？','《世界人權宣言》第 19 條保障表達自由。除了輪流發言，也能讓同學寫下不同意見。',
    'Free speech','How can we make room for disagreement?','Article 19 of the UDHR protects free expression. Give classmates a chance to disagree in writing, too.'],
  ['平等受教','作業都要上網交，誰可能跟不上？','《世界人權宣言》第 26 條保障受教權。借用設備或接受紙本作業，都能減少數位落差。',
    'Education','Who might struggle with online homework?','Article 26 of the UDHR protects the right to education. Device loans or paper copies can help bridge the digital divide.']
];

function canvas(width,height,draw){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  draw(c.getContext('2d'));
  const map=new CanvasTexture(c);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function slateText(ctx,title,question){
  ctx.fillStyle='#204a43';ctx.fillRect(0,0,1024,280);
  ctx.strokeStyle='#edce92';ctx.lineWidth=3;ctx.strokeRect(10,10,1004,260);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#f8e0aa';ctx.font='bold 31px serif';
  ctx.fillText('人人生而自由   ·   ALL HUMAN BEINGS ARE BORN FREE',512,42,936);
  ctx.fillStyle='#fff7dc';ctx.font='bold 60px serif';ctx.fillText(title,512,104,940);
  ctx.fillStyle='#ffe2a3';ctx.font='bold 43px system-ui,sans-serif';ctx.fillText(question,512,171,950);
  ctx.fillRect(141,218,213,3);ctx.fillRect(670,218,213,3);
}

function paragraph(ctx,text,x,en){
  ctx.font='bold 13px sans-serif';
  const parts=en?text.split(/(?<= )/):Array.from(text);
  let line='',y=80;
  for(const part of parts){
    if(ctx.measureText(line+part).width>151){
      ctx.fillText(line,x,y);y+=20;line='';
    }
    line+=part;
  }
  ctx.fillText(line,x,y);
}

function spread(ctx,index,[title,question,answer],en){
  const accent=['#276b6e','#a34934','#59518a','#a46a1e'][index];
  ctx.fillStyle=accent;ctx.fillRect(0,0,384,256);
  ctx.fillStyle='#ffefc9';ctx.fillRect(4,5,376,246);
  ctx.fillStyle='#c5c5ab';
  for(let y=85;y<=207;y+=20)ctx.fillRect(18,y,346,1);
  ctx.fillStyle=accent;ctx.fillRect(22,18,40,6);ctx.fillRect(308,5,24,49);
  ctx.font='bold 25px serif';ctx.fillText(title,21,55,146);
  ctx.font='bold 20px serif';ctx.fillText(en?'Notes':'筆記',207,55,87);
  paragraph(ctx,question,21,en);
  paragraph(ctx,answer,207,en);
  ctx.font='bold 18px serif';ctx.fillText(String(index*2+1),19,242);ctx.fillText(String(index*2+2),348,242);
  const spine=ctx.createLinearGradient(163,0,221,0);
  spine.addColorStop(0,'#58422600');spine.addColorStop(.5,'#58422684');spine.addColorStop(1,'#58422600');
  ctx.fillStyle=spine;ctx.fillRect(163,5,58,246);
}

export function campusLesson(shell,[w,d],en){
  const root=new Group(),owned=new Set(),lampsAtEnds=[],lampsByWindow=[],notebooks=[];
  root.name='campus-lesson';
  shell.add(root);
  const strings=topics.map(t=>t.slice(en?3:0));
  const own=resource=>{if(resource)owned.add(resource);return resource;};
  const basic=options=>own(new MeshBasicMaterial({toneMapped:false,...options}));
  const mesh=(parent,geometry,material,x,y,z)=>{
    const node=new Mesh(geometry,material);
    node.position.set(x,y,z);parent.add(node);
    return node;
  };
  function action(node,id,label,activate){
    node.name='campus-'+id;
    return {id:node.name,label,activate};
  }

  // Cache only pages that have actually been read. A spread has a shallow
  // central fold and sits just above the handwritten lines on the closed book.
  const sheets=[],slates=[];
  function print(index,board){
    const cache=board?slates:sheets;
    if(!cache[index]){
      const [title,question]=strings[index];
      const map=own(board?canvas(1024,280,ctx=>slateText(ctx,title,question)):
        canvas(384,256,ctx=>spread(ctx,index,strings[index],en)));
      cache[index]=basic({map,color:map?'#fff':board?'#204a43':'#ffefc9'});
    }
    return cache[index];
  }
  let subject=0;
  const board=mesh(root,own(new PlaneGeometry(3.73,1.02)),print(subject,true),0,1.40,-2.692);
  const chalk=action(board,'board',en?'Change topic':'更換黑板議題',()=>{
    subject=(subject+1)%topics.length;
    board.material=print(subject,true);
    chalk.topic=ids[subject];
    return strings[subject][1];
  });
  chalk.lesson=true;chalk.topic=ids[subject];
  const paper=own(new PlaneGeometry(.414,.301,8,1)),vertices=paper.attributes.position;
  for(let i=0;i<vertices.count;i++)vertices.setZ(i,.021*Math.sin(Math.abs(vertices.getX(i))*15));
  function note(x,z,side,number){
    let page=(number-1)%topics.length;
    const book=mesh(root,paper,print(0,false),x,.777,z);
    book.rotation.set(-Math.PI/2,side>0?0:Math.PI,0,'YXZ');
    book.visible=false;
    const item=action(book,'note-'+number,en?'Turn the page':'翻閱筆記',()=>{
      const [title,,text]=strings[page];
      item.topic=ids[page];
      book.visible=true;
      book.material=print(page,false);
      page=(page+1)%topics.length;
      return title+(en?' · ':'｜')+text;
    });
    item.lesson=true;item.topic=ids[page];
    notebooks.push({x,z,item});
  }

  // All six lamps share one falloff map. The light pools are flush with
  // the worktop and rug, with no extra shadow maps or dynamic lights.
  const glow=own(canvas(96,96,ctx=>{
    const g=ctx.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#fff9d3');g.addColorStop(.37,'#ffcd7388');g.addColorStop(1,'#ff9f3d00');
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  }));
  const blend={map:glow,transparent:true,blending:AdditiveBlending,depthWrite:false,toneMapped:false};
  const halo=own(new SpriteMaterial({...blend,opacity:.68}));
  const spill=basic({...blend,opacity:.48}),plane=own(new PlaneGeometry());
  const fabric=own(canvas(128,64,ctx=>{
    const silk=ctx.createLinearGradient(0,0,0,64);
    silk.addColorStop(0,'#7b572f');silk.addColorStop(.09,'#efae54');
    silk.addColorStop(.76,'#fff8c4');silk.addColorStop(1,'#ffdf88');
    ctx.fillStyle=silk;ctx.fillRect(0,0,128,64);
    ctx.fillStyle='#b6763438';
    for(let x=0;x<128;x+=8)ctx.fillRect(x,0,1,64);
    ctx.fillStyle='#715739';ctx.fillRect(0,56,128,4);
  }));
  const shade=own(new CylinderGeometry(.098,.104,.116,24,1,true)),lit=basic({map:fabric});
  const lens=own(new CylinderGeometry(.083,.083,.04,24)),dim=basic({color:'#9b946e'});
  let lamps=0,notes=0;
  function lamp(x,y,z,end){
    const fixture=new Group();
    fixture.position.set(x,y,z);root.add(fixture);
    const off=mesh(fixture,lens,dim,0,.218,0);
    const light=new Group();
    fixture.add(light);light.visible=false;
    mesh(light,shade,lit,0,.287,0);
    const bloom=new Sprite(halo);
    bloom.position.y=.24;bloom.scale.setScalar(.66);light.add(bloom);
    const pool=mesh(light,plane,spill,-end*.148,.005,0);
    pool.rotation.x=-Math.PI/2;pool.scale.set(end ? .54 : .46,end ? .77 : .44,1);
    const floor=mesh(light,plane,spill,end*.22,.043-y,end?0:-.27);
    floor.rotation.x=-Math.PI/2;floor.scale.set(1.28,1.05,1);
    const open=en?'Turn on lamp':'打開桌燈',close=en?'Turn off lamp':'關閉桌燈';
    const item=action(fixture,'lamp-'+(++lamps),open,()=>{
      light.visible=!light.visible;
      off.visible=!light.visible;
      item.label=light.visible?close:open;
      if(light.visible)return en?'The lamp casts a pool of warm light.':'桌燈亮了，暖光落在桌面上。';
      return en?'The desk lamp is off.':'已關閉這盞桌燈。';
    });
    (end?lampsAtEnds:lampsByWindow).push({x,z,item});
  }

  // Match campusOrSchool in interior-art.js, including the computer desks.
  // Pick by approach aisle so a lamp never blocks the book behind a chair.
  const z=d*.1;
  for(const sign of [-1,1]){
    const x=sign*w*.22;
    for(const end of [-1,1]){
      lamp(x+end*1.21,.704,z,end);
      for(const pos of [-.83,0,.83])note(x+pos,z+end*.239,end,++notes);
    }
    lamp(sign*w*.335-.86,.794,d*.39,0);
  }
  function near(x,v){
    if(!root.parent)return null;
    if(Math.abs(x)<1.23&&v<-.86&&v>-d*.33)return chalk;
    const side=Math.abs(v-z)<.80,computer=v>d*.31;
    let best=null,limit=side ? .95 : computer ? .93 : 1.28;
    for(const target of side?lampsAtEnds:computer?lampsByWindow:notebooks){
      const {item}=target;
      const distance=Math.hypot(x-target.x,v-target.z);
      if(distance<limit){best=item;limit=distance;}
    }
    return best;
  }
  function dispose(){
    root.removeFromParent();
    for(const resource of owned)resource.dispose();
    owned.clear();
  }
  return {near,dispose};
}
