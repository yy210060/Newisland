// The frame and the exported PNG use the same centred crop. Use whole
// multiples of each aspect pair so the saved ratio stays exact at any DPR.
const formats={wide:[16,9],portrait:[3,4],square:[1,1]};
export function photoFrame(width,height,format){
  const pair=Object.hasOwn(formats,format)&&formats[format];
  if(!pair)return {x:0,y:0,width,height};
  const factor=Math.floor(Math.min(width/pair[0],height/pair[1]));
  if(!factor)return {x:0,y:0,width,height};
  const w=factor*pair[0],h=factor*pair[1];
  return {x:Math.floor((width-w)/2),y:Math.floor((height-h)/2),width:w,height:h};
}

// Read back on the render frame itself. A preserved WebGL drawing buffer
// would increase memory and bandwidth even when no one is taking a photo.
export function capturePhoto(canvas,format,done){
  try{
    const {x,y,width,height}=photoFrame(canvas.width,canvas.height,format);
    if(width===canvas.width&&height===canvas.height)return canvas.toBlob(done,'image/png');
    const output=document.createElement('canvas');
    output.width=width;output.height=height;
    output.getContext('2d').drawImage(canvas,x,y,width,height,0,0,width,height);
    output.toBlob(done,'image/png');
  }catch{done(null);}
}
