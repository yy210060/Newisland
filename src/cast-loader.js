export function localCastLoader(attach,load=()=>import('./local-cast.js')){
  let pending,started=false,retryAt=-Infinity;
  let prefetched;
  function request(now){
    if(started || now<retryAt)return pending;
    started=true;
    pending=(prefetched??load()).then(({buildLocalCast})=>attach(buildLocalCast)).catch(()=>{
      // A failed optional request must not stop the map or block a retry.
      prefetched=null;
      started=false;
      retryAt=now+12000;
    });
    return pending;
  }
  // Import the code during a guided approach, but attach no extra figures
  // until the ordinary visibility threshold is reached.
  request.warm=()=>{
    if(started||prefetched||retryAt!==-Infinity)return;
    prefetched=load();
    prefetched.catch(()=>{prefetched=null;});
  };
  return request;
}
