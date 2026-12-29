import {CanvasTexture,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';

// A small monochrome cabin print after the supplied steamboat reference.
// Rasterised only once when the cat's room is first visited.
export function cabinPrint(){
  if(typeof document==='undefined'||typeof Path2D==='undefined')return;
  const surface=document.createElement('canvas');
  surface.width=512;
  surface.height=256;
  const g=surface.getContext('2d');
  g.scale(2,2);
  g.lineJoin=g.lineCap='round';
  const black='#171619',paper='#fffaf0',grey='#bdbbb6';
  function draw(path,color,weight=1.2){
    if(color){g.fillStyle=color;g.fill(path);}
    if(weight){g.lineWidth=weight;g.strokeStyle=black;g.stroke(path);}
  }
  const line=(commands,color,width)=>draw(new Path2D(commands),color,width);
  function oval(x,y,w,h,color,tilt=0,weight=1.2){
    const path=new Path2D();
    path.ellipse(x,y,w,h,tilt,0,Math.PI*2);
    draw(path,color,weight);
  }
  g.fillStyle='#cccac6';g.fillRect(0,0,256,128);
  line('M0 6 L256 17 V89 L0 108 Z',grey);
  line('M0 41 L78 19 L256 24 M0 61 L74 35 L256 41 M35 50 L33 105 M92 36 L92 99 M206 42 L205 94');
  for(let i=0;i<15;i++)line('M'+(i*18-3)+' 130 l17 -30',null,.65);
  oval(232,62,21,25,paper,.7);oval(232,62,10,13,grey,.7);
  line('M222 41 l4 11 M243 70 l10 4 M218 84 l6 -11 M208 57 l14 3');
  // Wheel spokes, hands and an offset rim in perspective.
  line('M53 69 L111 58 l0 11 L60 84 Z',black);
  for(let i=0;i<6;i++){
    g.save();g.translate(81,68);g.rotate(-.06);g.scale(.59,1);g.rotate(i*Math.PI/3+.18);
    line('M-6 5 L-5 -65 Q0 -76 5 -65 L6 5 Z','#e3dfd6',2);
    g.restore();
  }
  for(const [cx,r] of [[80,55],[78,45]]){
    const p=new Path2D();p.ellipse(cx,68,34,r,-.06,0,Math.PI*2);
    g.strokeStyle=black;g.lineWidth=9;g.stroke(p);
    g.strokeStyle=grey;g.lineWidth=6;g.stroke(p);
  }
  oval(77,68,8,13,black);
  line('M152 100 L134 133 L142 133 L159 101 M173 98 L183 130 L190 130 L180 97',black);
  line('M149 61 Q139 76 143 88 L174 78 L167 53 Z',black);
  line('M145 80 Q156 69 179 66 Q192 73 181 99 L182 105 Q171 110 165 103 L160 102 Q155 109 146 103 Q149 97 145 97 Q138 90 145 80 Z',paper,2);
  oval(151,88,3.8,4.6,paper,.4);oval(164,80,4.7,5.3,paper,.35);
  line('M150 59 L120 52 L115 58 L145 66 M155 57 L84 70 L85 76 L158 64',black);
  oval(114,51,9.4,10,black);oval(164,40,17.2,23,black,.36);
  oval(157,12,11,12,black);oval(185,35,13,12,black);
  line('M151 24 Q150 18 159 17 Q169 -3 188 -2 Q199 1 191 10 Q185 20 178 27 Q163 20 151 24Z',paper,2);
  line('M159 18 L174 9 L168 17 Z',black);
  line('M151 25 Q156 24 163 29 Q168 37 158 45 Q169 38 174 45 Q180 59 163 64 L152 62 Q135 63 128 51 Q116 40 123 38 Q130 35 137 41 Q142 27 151 25Z',paper,1.8);
  line('M126 48 Q145 60 162 49 Q157 67 141 59',black);
  oval(146,40,2.35,5.8,black,.5);oval(138,39,1.8,4.3,black,.49);
  oval(122,37,4.5,7,black,-.73);
  const map=new CanvasTexture(surface);
  map.colorSpace=SRGBColorSpace;
  const print=new Mesh(new PlaneGeometry(.87,.435),new MeshBasicMaterial({map}));
  print.raycast=()=>{};
  print.position.set(-1.68,1.153,.478);
  print.name='cabin-print';
  return print;
}
