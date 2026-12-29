// Use the map's one animation loop. Resolve a cut from absolute time so a
// missed frame doesn't extend the film. Hidden tabs never advance the clock.
export function createShowcase(scenes,still,onCut,onState,onFade){
  let length=0;
  const ends=scenes.map(scene=>length+=scene.duration);
  let elapsed=0,last=null,index=-1,progress=0,paused=still,fade=0;
  function sample(manual=false){
    const at=ends.findIndex(end=>elapsed<end);
    const next=at<0?scenes.length-1:at;
    const left=ends[next]-elapsed;
    const duration=scenes[next].duration;
    progress=1-left/duration;
    if(next!==index){
      index=next;
      onCut(scenes[index],index);
    }
    const opacity=manual||paused?0:Math.max(0,1-Math.min(index?duration-left:1,index<ends.length-1?left:1)/.36);
    if(fade!==opacity)onFade(fade=opacity);
    if(elapsed>=length&&!paused)pause(true);
  }
  function pause(on){
    paused=on;
    last=null;
    if(!paused && elapsed>=length)elapsed=0;
    sample(true);
    onState(paused,elapsed>=length);
  }
  function seek(delta){
    const next=Math.max(0,Math.min(ends.length-1,index+delta));
    // Show the subject at the midpoint of a still, and the complete map
    // in the final still. In motion start just past the incoming dissolve.
    elapsed=paused?ends[next]-(next===ends.length-1?0:scenes[next].duration/2)
      :ends[next]-scenes[next].duration+.36;
    last=null;
    sample(true);
    onState(paused,elapsed>=length);
  }
  if(still)seek(1);
  else pause(false);
  return {
    get index(){return index;},get progress(){return progress;},get paused(){return paused;},
    pause,seek,
    resetClock(){last=null;},
    step(now){
      if(paused)return false;
      if(last!==null)elapsed=Math.min(length,elapsed+Math.max(0,now-last)*.001);
      last=now;
      sample();
      return true;
    }
  };
}
