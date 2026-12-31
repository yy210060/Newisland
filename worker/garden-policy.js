// This is an admission rule, not a claim. It must survive releases, do
// nothing to existing records, and never depend on a mutable nickname.
const key='settings/garden-adoption-v1.json';
export async function gardenPolicy(bucket){
  if(!bucket)return {open:false,version:null};
  try{
    const entry=await bucket.get(key);
    if(!entry)return {open:false,version:'initial'};
    return {open:(await entry.json())?.open===true,version:entry.etag};
  }catch{
    return {open:false,version:null};
  }
}

export async function savePolicy(bucket,open,version){
  if(!bucket||typeof version!=='string'||!version||typeof open!=='boolean')return null;
  const result=await bucket.put(key,JSON.stringify({open}),{
    onlyIf:version==='initial'?{etagDoesNotMatch:'*'}:{etagMatches:version},
    httpMetadata:{contentType:'application/json'}
  });
  return result?{open,version:result.etag}:null;
}
