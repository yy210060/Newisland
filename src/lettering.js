import { CanvasTexture, SRGBColorSpace } from 'three';

// Two local subsets for the shop signs. The fallback is painted immediately,
// so an offline font or a slow connection never hides directions.
let ink, ready = false;
function loadInk() {
  if (!ink) {
    const faces = [
      ['HarbourInk',new URL('./lettering/harbour-ink.woff2', import.meta.url)],
      ['HarbourPress',new URL('./lettering/harbour-press.woff2', import.meta.url)]
    ];
    ink = Promise.all(faces.map(([family,url])=>{
      const face = new FontFace(family, 'url("' + url.href + '")', { weight:'700' });
      document.fonts.add(face);
      return face.load().then(()=>true,()=>false);
    })).then(results=>ready=results.some(Boolean));
  }
  return ink;
}

export function plaqueStyle(name, model) {
  if (model === 'campus' || model === 'school' || /學程|學校|報社|書店|Indie books/.test(name)) return 'gilt';
  if (model === 'market' || /戲院|ON AIR/.test(name)) return 'marquee';
  if (model?.startsWith('village-') || model === 'souvenir-shop' ||
    /茶|陶|咖啡|市集|基山街|豎崎路|輕便路|阿里山|步道|瀑布站|CAFÉ|BÁNH MÌ|KOPI/.test(name)) return 'wood';
  if (model === 'housing' || model === 'office' || model === 'tower') return 'bronze';
  return 'enamel';
}

const faceColors = {
  school:'#1b4244', hospital:'#07585c', police:'#193959', fire:'#912f27',
  airport:'#1c3d59', 'village-home':'#70402c','village-store':'#792e20','souvenir-shop':'#215264'
};
const inkFont = 'HarbourInk,"BiauKai","DFKai-SB","Kaiti TC","Noto Serif TC",serif';
const blockFont = '"Avenir Next","Trebuchet MS","PingFang TC","Microsoft JhengHei",HarbourInk,sans-serif';
const bookFont = 'HarbourPress,Georgia,"Palatino Linotype",HarbourInk,serif';

function metal(ctx, y, height, colors) {
  const sheen = ctx.createLinearGradient(0,y,0,y+height);
  colors.forEach((c,i)=>sheen.addColorStop(i/(colors.length-1),c));
  return sheen;
}

function finish(ctx,w,h,style,color,trim) {
  const r = Math.min(w,h);
  ctx.fillStyle=color;
  ctx.fillRect(0,0,w,h);
  if (style==='wood' || style==='bronze') {
    // Fine, repeatable grain follows the plank, including the end grain
    // on upright shop boards. No image fetch or per-frame noise.
    ctx.save();
    if (h>w) { ctx.translate(w,0); ctx.rotate(Math.PI/2); }
    const length=Math.max(w,h), wood=style==='wood';
    for(let i=0;i<60;i++) {
      const y=i*r/60, wave=wood ? Math.sin(i*.42)*r*.056 : 0;
      ctx.beginPath();
      ctx.moveTo(0,y);
      ctx.bezierCurveTo(length*.35,y+wave,length*.65,y-wave*1.5,length,y);
      ctx.lineWidth=r*(.006+.008*Math.abs(Math.sin(i*31)));
      ctx.strokeStyle=i%3 ? '#180d0a21' : '#f9d59916';
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.fillStyle=metal(ctx,0,h,['#ffffff24','#ffffff00','#0000000c','#00000040']);
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=trim;
  const rule=(inset,weight)=>{
    ctx.lineWidth=weight*r;
    ctx.strokeRect(inset*r,inset*r,w-2*inset*r,h-2*inset*r);
  };
  if (style==='marquee') {
    rule(.035,.022);
    const count=Math.max(3,Math.round(w/(r*.18)));
    for (let i=0;i<count;i++) for (const y of [r*.096,h-r*.096]) {
      const x=w*(i+.5)/count;
      ctx.fillStyle='#ffb54a66';
      ctx.beginPath();ctx.arc(x,y,r*.048,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffefad';
      ctx.beginPath();ctx.arc(x,y,r*.024,0,Math.PI*2);ctx.fill();
    }
  } else if (style==='gilt' || style==='wood') {
    rule(.04,.018);
    for (const x of [0,w]) for(const y of [0,h]){
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(x?-r:r,y?-r:r);
      ctx.lineWidth=.017;
      ctx.beginPath();ctx.moveTo(.04,.28);ctx.lineTo(.04,.15);ctx.lineTo(.15,.15);
      ctx.lineTo(.15,.04);ctx.lineTo(.28,.04);ctx.stroke();
      ctx.fillStyle=trim;ctx.fillRect(.082,.082,.035,.035);
      ctx.restore();
    }
  } else if (style==='bronze') {
    ctx.fillStyle=trim;
    for (const y of [.067,.92]) ctx.fillRect(w*.05,h*y,w*.9,.014*h);
    for (const x of [w*.058,w*.942]) {
      ctx.save();ctx.translate(x,h*.5);ctx.rotate(Math.PI/4);
      ctx.fillRect(-.057*r,-.057*r,r*.114,r*.114);ctx.restore();
    }
  } else {
    rule(.046,.015);
    for (const x of [r*.108,w-r*.108]) for (const y of [r*.108,h-r*.108]) {
      ctx.fillStyle='#0006';
      ctx.beginPath();ctx.arc(x,y+.01*r,r*.026,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#fff0cf';
      ctx.beginPath();ctx.arc(x,y,r*.021,0,Math.PI*2);ctx.fill();
    }
  }
}

// Measure on the actual face instead of squeezing every shop into a 2:1 image.
// Keep both lines of bilingual signs, and break English at a word boundary.
export function shopLines(text,aspect,measure) {
  if (text.length!==1 || measure(text[0])<=aspect*1.65) return text;
  const words=text[0].split(/\s+/);
  let best=text, cost=Infinity;
  for (let i=1;i<words.length;i++) {
    const rows=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
    const span=Math.max(...rows.map(measure));
    if (span<cost) { best=rows; cost=span; }
  }
  return best;
}

// Cut marks for the lintel at walking height. Keep them part of the same
// painted surface, so a row of homes does not need extra transparent meshes.
const marks={
  school:'M0 17 Q18 11 37 21 L37 63 Q18 53 0 59Z M80 17 Q62 11 43 21 L43 63 Q62 53 80 59Z M8 65 L36 69 H44 L72 65 V70 L44 76 H36 L8 70Z',
  hospital:'M26 4 H54 V26 H76 V54 H54 V76 H26 V54 H4 V26 H26Z',
  police:'M40 2 Q59 12 75 11 Q75 60 40 78 Q5 60 5 11 Q21 12 40 2 M40 17 L45 31 L60 31 L48 41 L53 56 L40 47 L27 56 L32 41 L20 31 L35 31 Z',
  fire:'M35 0 Q63 18 56 39 Q64 36 68 23 Q90 61 47 79 Q62 59 39 41 Q45 53 32 59 Q23 66 30 79 Q-6 64 15 26 L22 39 Q37 29 35 0',
  airport:'M33 29 Q33 0 40 0 Q47 0 47 29 L79 49 V57 L47 45 L45 65 L56 73 V78 L40 74 L24 78 V73 L35 65 L33 45 L1 57 V49Z',
  market:'M26 0 H54 V8 H26Z M24 12 H56 C81 22 81 49 56 59 H24 C-1 49 -1 22 24 12 M25 63 H55 V70 H43 V80 H37 V70 H25Z',
  'souvenir-shop':'M23 0 H57 V7 H23 Z M26 11 H54 C49 35 89 28 54 73 H26 C-9 28 31 35 26 11 M22 41 Q33 29 42 40 Q49 47 58 37 V45 Q47 56 38 45 Q31 39 22 49Z'
};
function crest(ctx,model,x,y,size) {
  ctx.save();
  ctx.translate(x-size/2,y-size/2);
  ctx.scale(size/80,size/80);
  if (marks[model]) {
    ctx.fillStyle=model==='hospital'?'#95f3d5':'#f7cf80';
    ctx.fill(new Path2D(marks[model]),'evenodd');
  } else {
    // Five petals and a square vermilion seal on the village woodwork.
    ctx.translate(40,40);
    ctx.rotate(-.062);
    ctx.fillStyle='#bd3921';ctx.fillRect(-40,-40,80,80);
    ctx.lineWidth=3;ctx.strokeStyle='#ffdc99';ctx.strokeRect(-36,-36,72,72);
    ctx.fillStyle='#ffdc99';
    for(let i=0;i<5;i++) {
      ctx.beginPath();ctx.ellipse(0,-17,8,12,0,0,Math.PI*2);ctx.fill();
      ctx.rotate(Math.PI*2/5);
    }
  }
  ctx.restore();
}

function paint(ctx,{lines,style,color,foreground,model,subtitle}) {
  const {width:w,height:h}=ctx.canvas;
  const artistic=style==='wood'||style==='gilt', brass=style==='bronze'||style==='gilt';
  const base=style==='marquee'?'#852532':faceColors[model]??(style==='bronze'?'#30363b':color);
  const trim=brass||artistic||style==='marquee'?'#e4b36d':foreground;
  finish(ctx,w,h,style,base,trim);
  ctx.textAlign='center';
  ctx.textBaseline='alphabetic';
  const main=style==='wood'||model==='campus'?inkFont:
    brass||style==='marquee'?bookFont:blockFont;
  ctx.font='700 100px '+main;
  const upright=w<h*.92 && lines.length===1 && /^[\u3400-\u9fff]{2,5}$/.test(lines[0]);
  const rows=upright ? Array.from(lines[0]) : subtitle ? [lines[0],subtitle] :
    shopLines(lines,w/h,s=>ctx.measureText(s).width/100);
  const stamp=model?.startsWith('village-');
  const mark=(stamp || (marks[model] && typeof Path2D!=='undefined')) && rows.length===1 && w/h>5;
  const badgeWidth=mark?h*.92:0;
  if(mark)crest(ctx,model,stamp?w-h*.76:h*.76,h*.5,h*.58);
  rows.forEach((text,i)=>{
    const small=subtitle && i===1;
    const font=small?bookFont:main;
    const pad=style==='marquee'?.175:model?.095:.118;
    const band=h*(1-2*pad)/rows.length;
    const cy=subtitle ? h*(small?.777:.409) : h*pad+band*(i+.5);
    const maxH=subtitle?h*(small?.164:.52):band*.97;
    const maxW=w*(style==='bronze'?.78:.84)-badgeWidth;
    const spacing=small?.21:upright?0:/[\u3400-\u9fff]/.test(text)?(model?.36:.19):artistic?.052:.035;
    ctx.font='700 100px '+font;
    ctx.letterSpacing=100*spacing+'px';
    const size=Math.min(maxH,maxW*100/Math.max(1,ctx.measureText(text).width));
    ctx.font='700 '+size+'px '+font;
    ctx.letterSpacing=size*spacing+'px';
    const m=ctx.measureText(text);
    const y=cy+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
    const x=(w+size*spacing+(stamp?-1:1)*badgeWidth)/2;
    // Offset the cast edge, then ink the bevel. Both are baked into one map.
    if (!small && (brass || artistic || style==='marquee')) {
      ctx.fillStyle='#160e0bb8';ctx.fillText(text,x+size*.023,y+size*.06);
      ctx.fillStyle='#965822';ctx.fillText(text,x,y+size*.026);
    }
    ctx.fillStyle=small?trim:brass?
      metal(ctx,y-size*.75,size,['#fff4c3','#f3c47e','#ffe3a0','#d79850']):foreground;
    if (!small && artistic) {
      ctx.lineJoin='round';ctx.lineWidth=size*(style==='wood'?.026:.013);ctx.strokeStyle=ctx.fillStyle;
      ctx.strokeText(text,x,y);
    }
    ctx.fillText(text,x,y);
  });
}

export function signTexture(width,height,options) {
  const canvas=document.createElement('canvas');
  const pixels=(options.model?1024:width>=1?384:224)/Math.max(width,height);
  canvas.width=Math.round(pixels*width);
  canvas.height=Math.round(pixels*height);
  const ctx=canvas.getContext('2d');
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const repaint=()=>{paint(ctx,options);map.needsUpdate=true;};
  repaint();
  if (!ready && typeof FontFace!=='undefined' && document.fonts) {
    let live=true;
    const cancel=()=>{map.removeEventListener('dispose',cancel);live=false;};
    map.addEventListener('dispose',cancel);
    loadInk().then(loaded=>{
      if(loaded && live)repaint();
      cancel();
    });
  }
  return map;
}
