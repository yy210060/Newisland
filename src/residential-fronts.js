import { originalResidents } from './citizens.js';
import { homeStyle } from './resident-home.js';

// Key both the daylight furniture and the night light by the same address.
const suites = new Map(originalResidents.map(p=>[p.home+'/'+(5*p.floor+p.room),p]));
const colors = ['#36a8a4','#d5745b','#e3a43e','#729ec3','#b16b86'];
const shades = ['#e7b99e','#a8cfbb','#f4cf84','#97bed2','#d7b8cd'];
const edges = [-1,1];

// Five rows of three pigeonholes share the narrow masonry pier just
// east of the entrance glazing. Never project beyond the existing sill.
function letterBoxes(k,x,y,z,east){
  const box=(u,h,d,w,r,l,c)=>k.part('box',x+u,y+h,z+d,w,r,l,c,0,0,'metal');
  const frame=east?'#225754':'#854731';
  box(0,0,.047,.321,.539,.117,frame);
  box(0,.278,.064,.344,.041,.157,'#c4a071');
  for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++){
    const a=.099*i,b=j*.098;
    box(a,b,.112,.09,.088,.026,east?'#c6e0d2':'#f3cf94');
    box(a,b+.016,.128,.065,.016,.009,'#2e4748');
    if(i===j || i+j===2)box(a,b+.032,.132,.052,.04,.007,'#fff3dc');
  }
}

// A compact condenser on a rear wall bracket. Its isolated grille and
// return pipe are attached to the same exterior batch as the windows.
function condenser(k,x,y,z){
  const plate=(dx,dy,dz,w,h,d,c,tilt=0)=>
    k.part('box',x+dx,y+dy,z-dz,w,h,d,c,0,tilt,'metal');
  plate(0,0,.113,.447,.234,.196,'#e1dacc');
  plate(-.049,0,.219,.187,.175,.03,'#485960');
  for(let j=-2;j<=2;j++)plate(-.049,.031*j,.235,.187,.014,.023,'#abb9b5');
  for(const side of edges)plate(side*.158,-.137,.107,.031,.046,.243,'#555e52');
  plate(.141,.052,.216,.103,.033,.021,'#689990');
  plate(.24,.063,.134,.036,.162,.032,'#af946d');
  plate(.24,.161,.065,.034,.033,.161,'#af946d');
}

export function residentialWindow(k,id,unit,x,y,z,side) {
  const resident=suites.get(id+'/'+unit);
  const seed=Number(resident.id.slice(-2)), shade=shades[seed%5];
  // Pleated panels stay in the reveal. Leave the middle clear to see
  // the room lighting and the resident's silhouette.
  for(const edge of edges) {
    const width=.055+((seed+edge+side+5)%4)*.018;
    const fold=x+edge*(.203-width/2);
    k.part('box',fold,y+.017,z+side*.079,width,.46,.025,shade,0,0,'linen');
    k.part('box',fold+edge*width*.28,y+.017,z+side*.095,width*.35,.46,.019,'#ffe9c9',0,0,'linen');
  }
  if(seed%3===1){
    // A rolled Roman shade, with a different drop at each address.
    const drop=.067+.029*(seed%4);
    k.part('box',x,y+.242-drop/2,z+side*.108,.404,drop,.024,shade,0,0,'linen');
    k.part('box',x,y+.242-drop,z+side*.115,.418,.018,.026,'#c29c6d',0,0,'metal');
  } else {
    for(const sign of edges)
      k.part('box',x+sign*.161,y-.025,z+side*.108,.089,.024,.024,'#ab7741',0,0,'metal');
  }
  if(side===1 && unit===4)letterBoxes(k,x-.46,y,z,id==='villa-east');
  if(side<0 && unit>5 && seed%3===0)condenser(k,x,y-.502,z);
  k.lamp(x,y+.02,z+side*.051,.39,.43,.018,['#ffcd90','#fff1cb','#ffdfb5'][seed%3],0,unit);
}

// Each balcony belongs to its building's exterior kit. Opening a suite
// therefore hides all its street furniture and lights in one operation.
export function residentialBalconies(k,place,base) {
  const {id,local:[x,z],size:[w,d]}=place;
  const front=z+d/2, step=w/5, east=id==='villa-east';
  const trim=east?'#20595b':'#744930', stone=east?'#dbddc9':'#efc597';
  for(let f=1;f<place.floors;f++)for(let i=0;i<5;i++){
    const unit=f*5+i+1, resident=suites.get(id+'/'+unit);
    const seed=Number(resident.id.slice(-2)), style=homeStyle(resident);
    const cx=x+(i-2)*step, floor=base+.29+f*1.15;
    const aboveDoor=f===1&&i<2;
    const reach=aboveDoor?.69:(east?.537:.49);
    const metal=(u,v,a,b,c,e,paint=trim)=>k.part('box',cx+u,floor+v,front+a,b,c,e,paint,0,0,'metal');
    const box=(u,v,a,b,c,e,paint)=>k.part('box',cx+u,floor+v,front+a,b,c,e,paint);
    // The longer pair of slabs forms the entrance canopy. No supports
    // touch the ground or the sliding door track.
    k.part('box',cx,floor,front+reach/2,step-.012,.096,reach,stone,0,0,'stone');
    metal(0,.015,reach,step-.009,.058,.036);
    metal(0,.379,reach-.026,step-.028,.038,.044);
    for(const sign of edges){
      metal(sign*.415,.20,reach-.026,.029,.35,.039);
      metal(sign*.415,.379,reach/2,.028,.033,reach-.05);
    }
    if(east) {
      for(const h of [.145,.26])metal(0,h,reach-.026,.806,.023,.022);
    }else{
      for(const n of [-2,-1,0,1,2])metal(n*.137,.206,reach-.026,.019,.302,.024);
    }
    if(aboveDoor){
      // Folded flashing at the deep canopy and the supporting brackets.
      metal(0,-.021,reach+.025,step-.013,.055,.043,'#b98d50');
      for(const a of [-.322,.322])
        k.part('box',cx+a,floor+.143,front+.312,.031,.038,.672,trim,0,.312,'metal');
    }
    if(aboveDoor)k.lamp(cx,floor-.055,front+.52,.66,.023,.055,'#ffde96');
    // The small porch light follows this unit's actual occupancy.
    const inset=i===4?.12:0; // clear the end pilaster
    metal(.352,.706,.043+inset,.093,.158,.084);
    k.lamp(cx+.352,floor+.705,front+.092+inset,.068,.105,.026,'#ffd085',0,unit);
    const cloth=colors[(seed+f)%5];
    if(['beach','harbor','court','fire'].includes(resident.hobby)){
      const line=reach-.15;
      for(const sign of edges)metal(sign*.331,.453,line,.018,.817,.023);
      metal(0,.85,line,.71,.015,.018,'#b2b6a9');
      const shirt=(u,v,b,c,tint)=>k.part('box',cx+u,floor+v,front+line,b,c,.037,tint,0,0,'fabric');
      shirt(-.15,.675,.21,.326,cloth);
      for(const sign of edges)shirt(-.15+sign*.134,.774,.061,.117,cloth);
      shirt(.173,.648,.17,.38,'#ffefc6');
      for(const clip of [-.225,-.075,.118,.228])metal(clip,.837,line+.014,.029,.065,.046,'#e2a63a');
    }else{
      // Potting bench or an outdoor chair with a book and a small side table.
      const seat=seed%2===0;
      if(seat){
        box(-.164,.206,.253,.26,.064,.224,style.wood);
        box(-.164,.318,.16,.26,.227,.04,style.trim);
        for(const leg of [-.25,-.08])metal(leg,.113,.26,.031,.135,.158);
        box(.173,.284,.294,.185,.041,.156,style.wood);
        metal(.173,.156,.294,.046,.21,.046);
        box(.163,.323,.283,.125,.034,.098,cloth);
      }else{
        box(0,.133,reach-.193,.655,.17,.228,style.wood);
        box(0,.22,reach-.193,.69,.04,.25,'#bd7150');
        for(const n of [-1,0,1]){
          const top=floor+.327+(n===0?.092:0);
          k.part('canopy',cx+n*.192,top,front+reach-.193,.222,.293,.233,n?'#598852':'#87b348');
          k.part('sphere',cx+n*.192,top+.113,front+reach-.143,.109,.106,.108,cloth);
        }
      }
      if((seed+f)%3===0){
        for(let j=-2;j<=2;j++) {
          k.part('box',cx+j*.163,floor+.89,front+.274,.16,.048,.54,j%2?cloth:'#fff0d6',0,.19,'linen');
          box(j*.163,.797,.522,.16,.108,.041,j%2?cloth:'#fff0d6');
        }
      }
    }
  }
}
