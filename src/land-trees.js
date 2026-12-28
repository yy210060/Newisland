import { BufferGeometry, Float32BufferAttribute } from 'three';

// All groves share the same five indexed meshes. The foliage material has
// no texture coordinates of its own. U identifies a botanical form and V
// stores the varied exposure of each bough, including its shadowed underside.
function form(kind){
  const points=[], uv=[], triangles=[];
  function vertex(x,y,z,light){
    points.push(x,y,z);
    uv.push(kind,light);
    return uv.length/2-1;
  }
  function connect(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      if(a[i]!==a[j])triangles.push(a[i],b[i],a[j]);
      if(b[i]!==b[j])triangles.push(a[j],b[i],b[j]);
    }
  }
  function stem(n,layers){
    let prev;
    for(const [x,y,z,r,brightness,flute=0,fall=0,turn=0] of layers){
      const next=[];
      if(r===0)next.push(...Array(n).fill(vertex(x,y,z,brightness)));
      else for(let i=0;i<n;i++){
        const a=turn+i*Math.PI*2/n;
        const edge=Math.sin(3*a+.41)*.7+Math.cos(a*5)*.3;
        const reach=r*(1+flute*edge);
        next.push(vertex(x+reach*Math.cos(a),y+fall*edge,z+reach*Math.sin(a),brightness*(1+.10*edge)));
      }
      if(prev)connect(prev,next);
      prev=next;
    }
  }
  function finish(){
    const g=new BufferGeometry();
    g.setIndex(triangles);
    g.setAttribute('position',new Float32BufferAttribute(points,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    return g;
  }
  return {stem,vertex,finish,triangles};
}

// Forked trunk for street trees. Place the flared base just below the
// tree well. The larger mountain trunks have a deeper toe for steep slopes.
function trunk(cedar=false){
  const formKit=form(0);
  if(cedar){
    formKit.stem(10,[
      [0,-.325,0,0,0],[0,-.178,0,.124,0,.52],[0,-.022,0,.214,0,.63,.012],
      [0,.048,0,.117,0,.52,.029],[0,.122,0,.074,0,.13,.016],
      [.013,.36,0,.055,0,.092],[.012,.61,.01,.018,0]
    ]);
  } else {
    formKit.stem(7,[
      [0,-.19,0,.095,0,.22],[0,.024,0,.073,0,.19],
      [.009,.238,-.013,.052,0,.08],[-.035,.46,.014,.029,0],[-.056,.61,.02,.014,0]
    ]);
    for(const s of [-1,1])formKit.stem(5,[
      [0,.251,-.013,.042,0],[s*.115,.379,s*.048,.031,0],
      [s*.167,.529,s*.103,.013,0]
    ]);
  }
  return formKit.finish();
}

function leafyCrown(){
  const k=form(2);
  // Four overlapping masses share a sheltered core. The lowest branch
  // leans towards the street, the tallest breaks up the upper silhouette.
  for(const [x,y,z,r,h,a] of [[-.18,-.096,-.107,.298,.337,.3],[.154,-.14,-.11,.293,.32,.6],
    [.048,-.067,.172,.325,.322,.96],[-.052,.151,.015,.336,.345,1.27]]){
    k.stem(8,[
      [x,y-h,z,0,.40],[x,y-h*.54,z,r*.86,.65,.108,.041,a],
      [x,y+.037,z,r,.95,.075,.044,a+.12],
      [x,y+h*.77,z,r*.69,1.17,.15,.027,a+.21],[x,y+h,z,0,1.29]
    ]);
  }
  return k.finish();
}

function evergreen(){
  const k=form(3);
  for(let i=0;i<4;i++){
    const y=-.422+i*.184, r=.427-.069*i, a=i*1.35;
    const top=i===3?.5:y+.405;
    k.stem(11,[
      [0,y+.052,0,0,.65],[0,y,0,r,.79+i*.049,.239,.084-i*.011,a],
      [0,y+.078,0,r*.684,1+i*.065,.22,.045,a+.013],
      [0,top,0,0,1.28]
    ]);
  }
  return k.finish();
}

function arrowBamboo(){
  const k=form(4);
  // Curled blades create a tuft silhouette even when viewed edge-on.
  // Each blade faces both directions without changing the shared material.
  for(let i=0;i<10;i++){
    const a=2.4*i, c=Math.cos(a),s=Math.sin(a),r=.45-i*(.294/9);
    const y=.04+(.434/9)*i, w=.059+.018*Math.cos(a*.8);
    const foot=k.vertex(.22*r*c,-.5,.22*r*s,.41);
    const edge=k.vertex(.61*r*c-w*s,y*.73-.187,.61*r*s+w*c,.84);
    const fold=k.vertex(.54*r*c,y*.78-.126,.54*r*s,1.02);
    const tip=k.vertex(r*c,y,r*s,1.22);
    const outer=k.vertex(.61*r*c+w*s,y*.73-.187,.61*r*s-w*c,.72);
    for(const [u,v] of [[edge,fold],[fold,outer]]){
      k.triangles.push(foot,u,v,v,u,tip);
    }
  }
  // Leaf blades have a much lighter underside than a closed crown.
  const g=k.finish();
  g.setIndex([...g.index.array,...g.index.array.slice().reverse()]);
  return g;
}

export const treeMeshes={
  trunk:trunk(), cedarBase:trunk(true), pine:evergreen(), crown:leafyCrown(), bamboo:arrowBamboo()
};
