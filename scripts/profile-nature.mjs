// Same JS turn for both reads so waves, shadows and moving models are frozen.
// Inspect the live render first, then bypass only the overview water, sky and lamp paths.
export async function compareNature(page,mobile){
  return page.evaluate(mobile=>{
    const {r,s,c}=window.mapView;
    let sea,dome;
    const views=[];
    s.traverse(o=>{
      if(o.name==='street-lamp-view' && o.visible)views.push(o);
      const u=o.material?.uniforms;
      if(u?.oceanToWorld&&u.waterLevel)sea=o;
      if(u?.horizon&&u.zenith&&o.renderOrder===-10)dome=o;
    });
    if(!sea||!dome)throw Error('Missing ocean or sky dome');
    const gl=r.getContext(),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    const capture=()=>{
      r.render(s,c);
      const pixels=new Uint8Array(width*height*4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    const optimized=capture();
    const {material,renderOrder,onBeforeRender}=sea;
    const visible=dome.visible,distant=material.uniforms.distantWater;
    const state={mapSurface:material.defines.MAP_SURFACE===1,distantWater:distant?.value,
      domeVisible:visible,seaVisible:sea.visible,renderOrder,orthographic:!!c.isOrthographicCamera};
    if(views.length!==4)throw Error('Inactive lamp views');
    const pool=views[0].parent.parent.children.find(o=>o.isInstancedMesh&&o.material.map&&o.material.transparent);
    const single=pool.material.forceSinglePass;
    if(!single)throw Error('No single-pass light pools');
    let reference;
    try{
      sea.onBeforeRender=()=>{};
      for(const view of views)view.visible=false;
      pool.material.forceSinglePass=false;
      if(distant)distant.value=false;
      dome.visible=true;
      reference=capture();
    }finally{
      pool.material.forceSinglePass=single;
      for(const view of views)view.visible=true;
      sea.onBeforeRender=onBeforeRender;
      if(distant)distant.value=state.distantWater;
      dome.visible=visible;
      r.render(s,c);
    }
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
    return {width,height,max,diff,over8,mean:sum/(3*width*height),error:gl.getError(),
      optimized:state,reference:{mapSurface:mobile,
        distantWater:false,domeVisible:true,renderOrder:mobile?renderOrder:-9}};
  },mobile);
}
