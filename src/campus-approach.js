import { terraceBase } from './terraces.js';

// The western verge is clear of the student tables, both gate piers and
// the route to the ferry. The east verge carries the wheelchair approach.
export const campusBed = { local: [-2.55,7.88], size: [1.24,.48] };

export function campusApproach(kit) {
  const { local:[x,z], size:[width,depth] } = campusBed;
  const part = (shape,u,h,v,w,r,d,color,surface='paint') =>
    kit.part(shape,x+u,terraceBase+h,z+v,w,r,d,color,0,0,surface);
  const blue='#163c46', white='#fff9e9', brass='#ecb560';
  // Set a bronze-framed, two-blade sign into the brick planter. The arrow
  // positions are independent of the language and line wraps of the labels.
  part('box',0,.069,0,width-.055,.18,depth-.04,'#a7523b','brick');
  part('box',0,.164,0,width,.052,depth,'#e3b997','stone');
  part('box',0,.192,0,width-.086,.017,depth-.10,'#694c3a');
  for(const side of [-1,1]) {
    part('box',side*.439,.794,-.102,.05,1.2,.053,blue,'metal');
    part('box',side*.439,.579,-.102,.058,.039,.061,brass,'metal');
  }
  // Azalea clusters with alternating buds, open flowers and pale centres.
  for(let i=0;i<6;i++){
    const u=(i-2.5)*.175, h=.326+.045*Math.sin(i*4), v=.093-(i%2)*.12;
    part('canopy',u,.251,v*.5,.251,.179,.245,i%2?'#578047':'#366957');
    part('canopy',u-.041,h-.047,v,.145,.124,.119,'#829f55');
    const bloom=['#d4476a','#ffada9','#f9ecd2'][i%3];
    for(let j=-1;j<=1;j++)
      part('canopy',u+j*.043,h+.024*(j===0),v+.04,.081,.077,.076,bloom);
    part('canopy',u,h+.022,v+.084,.043,.039,.034,'#ffd166');
  }
  const labels = [];
  for(const [h,text,angle,color] of [[1.225,'人權學程',Math.PI/2,blue],[.828,'無障礙坡道',Math.PI/4,'#20565a']]) {
    part('box',0,h,-.045,1.196,.373,.067,brass,'metal');
    part('box',0,h,0,1.165,.343,.033,color);
    labels.push({ x:x-.100, y:terraceBase+h, z:z+.024, width:.965, height:.355, text:[text], color, foreground:white });
    // Flat ivory inlay at a quarter turn places the long axis in the XY plane.
    const stroke=(dx,dy,length,a,v)=>kit.part('box',x+.468+dx,terraceBase+h+dy,z+v,
      length,.014,.027,white,a,Math.PI/2);
    stroke(0,0,.173,angle,.024);
    for(const sign of [-1,1]) {
      const head=angle+sign*Math.PI/4;
      stroke(.082*Math.cos(angle)-.048*Math.cos(head),
        .082*Math.sin(angle)-.048*Math.sin(head),.099,head,.027);
    }
  }
  part('box',0,1.443,-.046,1.233,.049,.177,blue,'metal');
  kit.lamp(x,terraceBase+1.413,z+.032,1.127,.014,.018,'#ffe5a1');
  return labels;
}
