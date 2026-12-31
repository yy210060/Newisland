// Key edges survive a high-refresh frame with no physics tick. A slow
// background tab cannot accumulate a queue of stale commands.
export function clock(){
  let debt=0,time=0;
  const delta=1/60;
  return (elapsed,keys,tick)=>{
    debt+=Math.min(.1,Math.max(0,elapsed));
    while(debt>=delta-1e-9){
      debt-=delta;time+=delta;
      const more=tick(delta,keys,time);
      keys.a=keys.b=keys.jump=false;keys.lookX=keys.lookY=0;
      keys.taps=keys.tapSide=0;
      if(more===false){debt=0;break;}
    }
  };
}
export const blank=()=>({x:0,z:0,taps:0,tapSide:0,fast:false,a:false,b:false,jump:false,heldA:false,heldB:false,lookX:0,lookY:0});
