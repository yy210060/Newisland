// Compare consecutive renders inside one JS turn. No animation, tide, light,
// vehicle or resident can move between the two reads. Only run after timing.
export async function compareFacades(page){
  return page.evaluate(()=>{
    const {r,s,c}=window.mapView;
    const blocks=s.getObjectByName('overview-blocks');
    if(!blocks?.visible||!blocks.children.some(o=>o.material.name==='district-facades'))
      throw Error('No active facade atlas');
    const gl=r.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    const capture=active=>{
      blocks.visible=active;
      r.render(s,c);
      const pixels=new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    try{
      const reference=capture(false),optimized=capture(true);
      let sum=0,max=0,diff=0,over8=0;
      for(let i=0;i<reference.length;i+=4){
        let change=0;
        for(let j=i;j<i+3;j++){
          const d=Math.abs(reference[j]-optimized[j]);
          sum+=d;
          change=Math.max(change,d);
        }
        max=Math.max(max,change);
        if(change)diff++;
        if(change>8)over8++;
      }
      return {width,height,max,diff,over8,mean:sum/(3*width*height),error:gl.getError()};
    }finally{
      blocks.visible=true;
    }
  });
}

// Enter the same lenses a player uses. Verify the entire city copy is
// suppressed, not just the prop LOD, and that the idle pass resumes.
export async function checkFacadeModes(page){
  const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
  const expect=async packed=>{
    await page.waitForFunction(packed=>{
      const blocks=window.mapView?.s.getObjectByName('overview-blocks');
      return blocks && blocks.visible===packed && blocks.children.some(o=>
        o.isInstancedMesh&&o.count<o.instanceMatrix.count)===packed;
    },packed,{timeout:90000,polling:200});
  };
  await expect(true);
  await click('take-photo');
  await page.locator('#photo-tray').waitFor({state:'visible'});
  await expect(false);
  await click('photo-exit');
  await expect(true);
  await click('explore-map');
  await click('walk-map');
  await page.locator('#walk-tray').waitFor({state:'visible'});
  await expect(false);
  await click('walk-exit');
  await expect(true);
  console.log('Photo, street and both overview returns passed.');
}
