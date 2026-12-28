export function localCastLoader(attach,load=()=>import('./local-cast.js')){
  let pending,started=false,retryAt=-Infinity;
  return function request(now){
    if(started || now<retryAt)return pending;
    started=true;
    pending=load().then(({buildLocalCast})=>attach(buildLocalCast)).catch(()=>{
      // A failed optional request must not stop the map or block a retry.
      started=false;
      retryAt=now+12000;
    });
    return pending;
  };
}
