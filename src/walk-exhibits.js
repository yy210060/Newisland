import {Group,Mesh,MeshBasicMaterial,MeshStandardMaterial} from 'three';
import {english} from './language.js';
import {exhibitSites} from './walk-exhibit-sites.js';
import {exhibitGeometry} from './walk-exhibit-models.js';

// Each pair describes a real change to the miniature and what to look for.
// The buttons and feedback work without colour, animation or sound.
const actions={
  soochow:[
    ['翻開人權書','Open the book','翻到校園篇。學生認為校方處分侵害權益時，有權提出申訴。','Campus rights. Students can appeal school decisions that infringe their rights.'],
    ['闔上人權書','Close the book','申訴管道要找得到、看得懂，學生才能真正行使救濟權。','Students need clear, accessible instructions to exercise their right to appeal.']
  ],
  gender:[
    ['調整同工薪資','Match the pay','兩疊薪資一樣高了。同樣的工作，不該因性別而有不同報酬。','The stacks now match. Gender should never determine pay for the same work.'],
    ['比較原本薪資','Compare original pay','比較薪資時，應檢視年資、績效等標準，找出可能的性別歧視。','Compare pay criteria such as seniority and performance to identify possible gender discrimination.']
  ],
  justice:[
    ['平衡天秤','Balance the scales','兩邊都能提出證據、回應對方，法官才能聽取雙方的說法。','Both parties need the chance to present evidence and respond to the other side.'],
    ['傾斜天秤','Tilt the scales','若一方無法得知對方提出的證據，就可能失去有效答辯的機會。','A party denied access to the other side’s evidence may lose a fair chance to respond.']
  ],
  migration:[
    ['開啟通譯','Enable interpreting','第二個對話框亮起。病人能用熟悉的語言詢問治療風險。','A second speech bubble lights up. The patient can ask about risks in a familiar language.'],
    ['關閉通譯','Disable interpreting','只剩單向說明。知情同意的前提是病人能理解治療內容與風險。','Only one voice remains. Informed consent requires patients to understand treatment and risks.']
  ],
  disability:[
    ['放下坡板','Lower the ramp','坡板接上入口了。輪椅使用者還需要足夠的轉彎空間。','The ramp reaches the entrance. Wheelchair users also need room to turn.'],
    ['收回坡板','Fold up the ramp','一階的高差，也可能讓人無法自行進門。','Even one step can prevent someone from entering independently.']
  ],
  children:[
    ['降下麥克風','Lower the mic','孩子也能說話了。遊戲場怎麼改，應該聽聽使用它的孩子。','Children can reach the mic. Ask the children who use the playground how to improve it.'],
    ['升高麥克風','Raise the mic','麥克風超過孩子的身高。誰能參與，往往從設備高度就決定了。','The mic is out of reach. Its height can decide who gets to speak.']
  ],
  expression:[
    ['轉到社區電台','Tune to local radio','指針移到社區電台。居民能自己報導街區裡的事。','The dial points to community radio. Residents can report on their own neighbourhood.'],
    ['轉回新聞台','Tune to the news','同一事件能聽到不同觀點，體現了言論自由中的接收資訊權。','Freedom of expression includes the right to receive information from different perspectives.']
  ],
  labor:[
    ['打卡下班','Clock out','下班後仍按主管指示處理工作，記得留下訊息和工時紀錄。','If asked to work after clocking out, keep the messages and record the time worked.'],
    ['打卡上班','Clock in','休息時若仍受雇主指揮、隨時待命，這段時間可能也算工時。','A break may count as working time if the employer requires you to remain on duty.']
  ],
  indigenous:[
    ['疊上部落地圖','Add community map','聚落和小徑出現了。涉及原住民族土地的開發，部落有權參與決策。','Homes and paths appear. Indigenous communities have a right to participate in decisions affecting their lands.'],
    ['只看地形圖','Show terrain only','聚落從圖上消失了。只看地形圖，容易忽略部落的傳統土地使用。','The homes disappear. A terrain map alone can conceal traditional use of the land.']
  ],
  housing:[
    ['點亮家屋','Light the home','窗戶亮起來了。穩定的供電和乾淨的飲水，都是適足居住的條件。','The windows light up. Adequate housing includes reliable electricity and safe drinking water.'],
    ['關閉家屋電源','Cut the power','停電時，依靠電動醫療設備的住戶需要備援電力來保障健康。','During outages, people who rely on powered medical devices need backup power to protect their health.']
  ],
  environment:[
    ['轉動風機','Turn the turbine','風機點亮了燈。規劃風場時，受影響的漁民也有權參與討論。','The turbine lights the lamps. Fishers affected by the wind farm have a right to participate in planning.'],
    ['調整葉片','Adjust the blades','葉片換了角度。評估發電效益時，也要了解對鳥類和漁場的影響。','The blades turn. Assess impacts on birds and fishing grounds alongside energy output.']
  ]
};

const sites=new Map(exhibitSites.map(s=>[s.id,{...s,sin:Math.sin(s.heading),cos:Math.cos(s.heading)}]));

// Local +Z points to the pedestrian approach. Keep a rounded shoulder margin
// at the four corners, and let paths above and below the installation pass.
function blocked(x,y,z,area){
  const s=sites.get(area);
  if(!s || y<s.y-.90 || y>s.y+1.55)return false;
  const dx=x-s.x,dz=z-s.z;
  if(Math.abs(dx)>1 || Math.abs(dz)>1)return false;
  const u=Math.max(0,Math.abs(dx*s.cos-dz*s.sin)-.575);
  const v=Math.max(0,Math.abs(dx*s.sin+dz*s.cos)-.28);
  return u*u+v*v<.15*.15;
}

export function createWalkExhibits(landmarks,ground,en=english){
  const group=new Group();
  group.name='WalkExhibits';
  // This stand moves and changes shape. Do not bake the initial island's
  // pose into the camera's static obstruction grid for the rest of the walk.
  group.userData.walkLeaf=true;
  landmarks.add(group);
  const paint=new MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.12});
  const lights=new MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const flipped=new Set(),models=new Map();
  let site=null,closed=false;

  // Build on first approach. Retain only this island's two poses; no per-frame
  // geometry changes or animation loop, including in reduced-motion mode.
  function clear(){
    for(const mesh of models.values())mesh.geometry.dispose();
    models.clear();
    group.clear();
  }
  function show(){
    const on=flipped.has(site.id);
    if(!models.has(on)){
      const mesh=new Mesh(exhibitGeometry(site.id,on),[paint,lights]);
      mesh.name='exhibit-'+site.id;
      mesh.receiveShadow=true;
      group.add(mesh);
      models.set(on,mesh);
    }
    for(const [pose,mesh] of models)mesh.visible=pose===on;
  }
  function update(feet,area){
    if(closed)return;
    const s=feet && sites.get(area);
    const next=s && Math.abs(feet.y-s.y)<3 && (feet.x-s.x)**2+(feet.z-s.z)**2<15*15 ? s : null;
    if(next===site)return;
    clear();
    site=next;
    if(!site)return;
    group.position.set(site.x,site.y,site.z);
    group.rotation.y=site.heading;
    show();
  }
  function interaction(feet,area){
    if(!feet || !site || area!==site.id || Math.abs(feet.y-site.y)>.34)return null;
    const dx=feet.x-site.x,dz=feet.z-site.z;
    if(dx*dx+dz*dz>2.4*2.4 || dx*site.sin+dz*site.cos<.44 ||
       Math.abs(dx*site.cos-dz*site.sin)>1.55)return null;
    // No reaching through a wall or a railing to press the front button.
    const x=dx-site.sin*.5,z=dz-site.cos*.5;
    const steps=Math.ceil(Math.hypot(x,z)/.28);
    for(let i=1;i<=steps;i++){
      const p=ground.sample(feet.x-x*i/steps,feet.z-z*i/steps,feet.y,area);
      if(p?.area!==area)return null;
    }
    const on=flipped.has(area);
    const row=actions[area][Number(on)];
    return {
      id:'exhibit-'+area,lesson:area,label:row[en?1:0],
      activate(){
        if(site?.id!==area || on!==flipped.has(area))return '';
        if(on)flipped.delete(area);
        else flipped.add(area);
        show();
        return row[en?3:2];
      }
    };
  }
  function dispose(){
    if(closed)return;
    closed=true;
    site=null;
    clear();
    group.removeFromParent();
    paint.dispose();
    lights.dispose();
  }
  return {update,interaction,blocked:(x,y,z,area)=>!closed && blocked(x,y,z,area),dispose};
}
