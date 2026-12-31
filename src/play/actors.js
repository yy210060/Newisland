import {Color,DynamicDrawUsage,InstancedMesh,MeshStandardMaterial,Object3D,SphereGeometry} from 'three';

export const kits=[0x167b81,0xd45a31,0x524b9b,0xdca122,0x2568b0,0xc14573];
const skins=[0xeeb286,0xc68258,0x985e45,0xf5c9a2],hair=[0x312638,0x32201e,0x634635,0x252338,0x81503b];
export function fingerprint(s){
  let h=0;
  for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;
  return h;
}

// Body-local joint chains are resolved into a single instance buffer. The head,
// hands and feet inherit the same root transform even in prone swimming poses.
export function cast(group,roster,profile,auto,appearance){
  const root=new Object3D(),piece=new Object3D(),tint=new Color();
  const mesh=new InstancedMesh(new SphereGeometry(1,10,7),new MeshStandardMaterial({roughness:.75}),640);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count=0;mesh.frustumCulled=false;mesh.name='activity-players';group.add(mesh);
  const seed=roster.map(p=>fingerprint(p?.id));
  let time=0;
  function part(x,y,z,w,h,d,color,angle=0,tilt=0){
    piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.set(angle,0,tilt);
    piece.updateMatrix();piece.matrix.premultiply(root.matrix);
    const n=mesh.count++;
    mesh.setMatrixAt(n,piece.matrix);mesh.setColorAt(n,tint.set(color));
  }
  function actor(i,x,y,z,yaw,pose='idle',strength=1,opt){
    const k=opt?.id||typeof opt==='string'?fingerprint(opt?.id??opt):seed[i]??i;
    const player=!auto&&i===0;
    const look=player?appearance:null;
    const skin=look?.skin??skins[k%4],cap=look?.hair??hair[k%hair.length];
    const kit=kits[opt?.outfit??(player?profile.outfit:k%6)]??kits[0];
    const size=typeof opt==='number'?opt:1;
    const run=pose==='run',swim=pose==='swim',cycle=pose==='pedal',ride=cycle||pose==='ride';
    const chair=((player&&profile.chair)||roster[i]?.usesWheelchair)&&!swim&&!ride&&pose!=='sit'&&pose!=='sleep';
    const sit=pose==='sit'||ride||chair;
    const stride=(run?.89:pose==='walk'?.57:0)*strength;
    const t=time*(run?13:cycle?9:7)+i*1.85;
    const bounce=stride*Math.abs(Math.sin(t))*.052;
    const low=pose==='crouch'||pose==='dig';
    const hip=(sit?.41:low?.32:.54)+bounce;
    root.position.set(x,y,z);root.rotation.set(0,yaw,0);root.scale.setScalar(size);root.updateMatrix();
    if(!swim&&pose!=='sleep')part(0,.018,0,.29,.014,.21,0x344950);
    const prone=swim||pose==='sleep';
    if(prone){
      root.rotation.order='YXZ';root.rotation.x=pose==='sleep'?-1.48:1.48;
      root.position.y+=.19*size;root.translateY(-.62*size);root.updateMatrix();
    }
    const head=hip+.53;
    part(0,hip+.195,0,.19,.258,.136,kit);
    part(0,hip+.335,.01,.097,.057,.105,0xfff6df);
    part(0,hip,.005,.182,.126,.14,0x213855);
    part(0,head,.015,.204,.219,.205,skin);
    part(0,head+.085,-.039,.217,.17,.211,cap);
    part(-.073,head+.129,.13,.136,.068,.085,cap,0,.21);
    if(look?.glasses&&!swim){
      part(0,head+.008,.21,.11,.01,.01,0x27353b);
      for(const side of [-1,1]){
        part(side*.082,head+.005,.217,.068,.053,.012,0x27353b);
        part(side*.082,head+.005,.224,.052,.04,.009,0xc1e5e9);
      }
    }
    if(look?.design?['ponytail','buns'].includes(look.design.hair):k%3===1)part(.01,head+.134,-.217,.09,.098,.098,cap);
    part(0,head-.072,.213,.034,.009,.009,0x74392c);
    for(const s of [-1,1]){
      part(s*.19,head-.012,0,.037,.047,.036,skin);
      part(s*.08,head+.004,.206,.017,pose==='sleep'?.004:.025,.013,0x201b23);
      part(s*.11,head-.048,.183,.029,.014,.008,0xe28168);
      const phase=s*Math.sin(t);
      const thigh=sit?1.42:pose==='kick'&&s===1?1.32:low||pose==='jump'?.92:swim?.25*phase:stride*phase;
      const shin=cycle?.54*phase:sit?.18:low?-.92:pose==='kick'&&s===1?.82:thigh-Math.max(0,-s*Math.cos(t))*stride*.65;
      let u=hip,v=0;
      function segment(side,a,len,r,paint){
        const dy=-Math.cos(a)*len,dz=Math.sin(a)*len;
        part(side,u+dy/2,v+dz/2,r,len*.5+.032,r,paint,-a);
        u+=dy;v+=dz;
      }
      segment(s*.095,thigh+(cycle?.48*phase:0),.24,.08,0x273957);
      segment(s*.095,shin,.22,.058,skin);
      part(s*.095,u-.02,v+.034,.074,.055,.117,0xfff5de);
      part(s*.095,u-.047,v+.033,.075,.032,.116,kit);
      let arm=-phase*stride*.96,bend=run?1.03:.26;
      if(swim){arm=t+(s===1?Math.PI:0);bend=.3;}
      if(ride||pose==='carry'||pose==='reach'){arm=.94;bend=.63;}
      if(pose==='stretch'||pose==='cheer'||pose==='jump'){arm=2.64;bend=.36;}
      if(pose==='wave'&&s===1){arm=1.94;bend=.95+phase*.31;}
      if(['hit','serve','throw'].includes(pose)&&s===1){arm=2.06+phase*.49;bend=.38;}
      if(pose==='dig'){arm=1.16;bend=.12;}
      if(pose==='set'){arm=2.03;bend=.91;}
      if(pose==='block'){arm=2.78;bend=.28;}
      if(chair&&(stride||pose==='idle')){arm=.22+stride*phase;bend=.24;}
      u=hip+.292;v=0;
      const close=pose==='dig'||pose==='set';
      segment(s*(close?.145:.182),arm,.177,.071,kit);
      segment(s*(close?.096:.207),arm+bend,.16,.05,skin);
      part(s*(close?.067:.207),u,v,.056,.062,.054,skin);
      if(chair){
        part(s*.248,.237,0,.032,.234,.234,0x233243);
        part(s*.26,.237,0,.026,.174,.174,0xa7bcc3);
        part(s*.17,.077,.27,.03,.07,.07,0x263f54);
      }
    }
    if(chair)part(0,.51,-.145,.21,.242,.046,0x1f4457);
  }
  return {actor,begin(t){time=t;mesh.count=0;},end(){
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  }};
}
