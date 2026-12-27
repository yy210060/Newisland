// Supplemental staff have no account, profile, economy, or travel record.
// Marks use island coordinates; all hand targets are in the character frame.
export function staff(island,role,x,z,angle,job,scale=1.23){
  return {id:'staff-'+island+'-'+role+'-'+x+'-'+z,island,role,x,z,facing:angle,
    points:job.path??[[x,z]],scale,departure:0,job:{fixed:!job.path,...job}};
}
export function roomStaff(room,island,role,x,z,angle,y,job,scale=1.23){
  return staff(island,role,x,z,angle,{room,y,...job},scale);
}
export const ink='#243949',brass='#eeb54a',teal='#257778',white='#fff3d5',wood='#9c613e',red='#c64737',blue='#639ed0';
export function wheels({D,B},x,z,w,d,t,r=.05){
  for(const s of [-1,1])for(const sign of [-1,1]){
    const a=x+s*w,b=z+sign*d;
    D(ink,a,r,b,r*2,r*.75,r*2,0,0,Math.PI/2);
    B(brass,a+s*r*.38,r,b,.009,r*.36,r*1.32,t);
  }
}
export function sheet({B},x,y,z,pitch=0){
  B(ink,x,y,z,.225,.022,.255,pitch);
  B(white,x,y+.013,z,.204,.009,.222,pitch);
  for(let i=0;i<4;i++)B(i===0?red:teal,x-.013,y+.021+(2-i)*.037*Math.sin(pitch),z+(i-2)*.037*Math.cos(pitch),.134-i*.011,.006,.009,pitch);
}
export function phone({B},x,y,z){
  B(ink,x,y,z,.111,.18,.024,-.61);
  B('#8ad1d3',x,y+.012,z-.015,.093,.148,.008,-.61);
}
export function radio({B,D},{right,wave}){
  right(.19,.68,.10+.016*wave);
  B(ink,.20,.663,.128,.074,.136,.048);
  D(ink,.207,.778,.128,.012,.12,.012);
  B(brass,.203,.68,.157,.051,.018,.009);
}
