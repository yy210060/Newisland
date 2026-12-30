export const pitchX=-3.8, goalZ=8.3, goalHalf=1.55, goalBar=1.44, courtX=8.7;
export const courts={basketball:-10.35,volleyball:0,badminton:10.35};
export const rimHeight=1.86, rimEnd=3.57;
export const nets={volleyball:1.43,badminton:1.11};
export const lamps=[[-12.38,-8],[-12.38,8],[4.13,-10.7],[4.13,10.7]];
// The north entrance and both transverse paths stay open. These are the
// same local measurements as the tiered stands, changing pavilion and nets.
export function parkBlocked(x,z){
  if(lamps.some(([a,b])=>Math.hypot(x-a,z-b)<.39))return true;
  if(Math.abs(z)>13.28 && Math.abs(x+10.76)<1.96)return true;
  if(z>13.02 && Math.abs(x-3.10)<2.06)return true;
  if((z< -15.35 && Math.abs(x-3.31)<1.52)||(z< -12.93 && Math.abs(Math.abs(x-3.31)-1.29)<.25))return true;
  const goal=Math.abs(z)-goalZ,dx=Math.abs(x-pitchX),u=Math.abs(x-courtX);
  if(goal>=-.24 && goal<.94 && (Math.abs(dx-goalHalf)<.25||goal>.44&&dx<goalHalf))return true;
  if(u<.46 && Math.abs(Math.abs(z-courts.basketball)-4.31)<.42)return true;
  return Object.keys(nets).some(id=>Math.abs(z-courts[id])<.24 && u<3.5);
}
