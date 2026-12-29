import {Matrix4,Vector2} from 'three';
import {photoFrame,capturePhoto} from './photo-frame.js';

export function printSize(w,h,format,quality){
  const crop=photoFrame(w,h,format);
  if(quality==='screen')return {...crop,crop};
  const maxEdge=quality==='uhd'?3840:1920;
  // The selected ratio fits inside a 2.07 / 8.29 MP budget even for square prints.
  const scale=Math.min(maxEdge/Math.max(crop.width,crop.height),
    Math.sqrt(maxEdge*maxEdge*9/16/(crop.width*crop.height)));
  const box=photoFrame(Math.round(crop.width*scale),Math.round(crop.height*scale),format);
  return {width:box.width,height:box.height,crop};
}

export function printLens(eye,crop,w,h){
  // A film-gate crop also works with the overview's off-axis orthographic projection.
  const lens=eye.clone();
  const shift=new Matrix4().set(
    w/crop.width,0,0,(w-2*crop.x-crop.width)/crop.width,
    0,h/crop.height,0,(2*crop.y+crop.height-h)/crop.height,
    0,0,1,0,0,0,0,1);
  lens.projectionMatrix.premultiply(shift);
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
  return lens;
}
function memento(canvas,caption){
  const {width,height}=canvas,short=Math.min(width,height);
  const print=document.createElement('canvas');
  print.width=width;print.height=height;
  const ctx=print.getContext('2d'),margin=short*.021;
  ctx.drawImage(canvas,0,0);
  ctx.strokeStyle='#fff9ed';
  ctx.lineWidth=margin;
  ctx.strokeRect(0,0,width,height);
  ctx.font='600 '+Math.max(10,short*.025)+'px sans-serif';
  ctx.textBaseline='middle';
  const labelWidth=Math.min(width*.85,ctx.measureText(caption).width+2*margin);
  ctx.fillStyle='#fff9ed';
  ctx.fillRect(0,height-3*margin,labelWidth,3*margin);
  ctx.fillStyle='#123f43';
  ctx.fillText(caption,margin,height-1.48*margin,labelWidth-2*margin);
  return print;
}
export function printPhoto(renderer,eye,draw,{format,quality,caption},done){
  const canvas=renderer.domElement;
  const {width:w,height:h}=canvas;
  const {width,height,crop}=printSize(w,h,format,quality);
  const size=renderer.getSize(new Vector2()),ratio=renderer.getPixelRatio();
  if(quality==='screen'&&!caption){
    draw(eye);
    return capturePhoto(canvas,format,done);
  }
  // No second GL context, large persistent texture or preserved buffer. The
  // PNG snapshot is taken synchronously before restoring the live drawing buffer.
  try{
    if(Math.max(width,height)>renderer.capabilities.maxTextureSize)throw Error('Texture limit');
    const lens=printLens(eye,crop,w,h);
    renderer.setDrawingBufferSize(width,height,1);
    const gl=renderer.getContext();
    if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('Buffer limit');
    draw(lens);
    (caption?memento(canvas,caption):canvas).toBlob(done,'image/png');
  }catch{done(null);}
  finally{
    renderer.setDrawingBufferSize(size.x,size.y,ratio);
    draw(eye);
  }
}
