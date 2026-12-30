// The stool and rod rest are fixed in pier coordinates. The grip and crank
// returned here are also the hand targets, so the hand cannot drift off the reel.
const dark='#253b4a', teal='#147679', copper='#c3783f', cork='#e3ac69', white='#fff5d9', red='#ee4429';
const halfPi=Math.PI/2;

export function makeTackle({ball,box,ring,drum,put,strut}) {
  const grip={},crank={};
  function tackle(f,water) {
    // Low folding seat with crossed legs. Its top meets the seated hips.
    for(const s of [-1,1]) {
      strut(dark,s*.116,.003,-.252,.144,-.094,.026);
      strut(dark,s*.116,.003,-.094,.144,-.252,.026);
      put(ball,copper,s*.131,.074,-.173,.029,.033,.033);
    }
    put(box,teal,0,.151,-.169,.302,.031,.193);
    for(const z of [-.245,-.09])put(box,cork,0,.162,z,.31,.02,.029);

    // Open fork supports the cork butt when both hands are free.
    const rest=-.31;
    put(drum,dark,rest,.142,.077,.025,.29,.025);
    put(drum,teal,rest,.019,.077,.109,.041,.109);
    for(const s of [-1,1])put(drum,copper,rest+s*.03,.301,.077,.019,.074,.019);
    grip.x=rest+.21*f.hold;
    grip.y=.311+f.hold*(.084+.06*f.tug+.38*f.bob+.068*(1-f.cast)+.032*f.retrieve);
    grip.z=.077+.023*f.hold;
    const x=grip.x,y=grip.y,z=grip.z;
    const pitch=.19+f.hold*(.15+.23*f.tug+.34*(1-f.cast)+f.bob+.121*f.retrieve);
    const c=Math.cos(pitch),s=Math.sin(pitch);
    strut(cork,x,y-.128*s,z-.128*c,y+.145*s,z+.145*c,.039);
    put(ball,dark,x,y-.126*s,z-.126*c,.045,.045,.045);
    const axleY=y-.043,axleZ=z+.068;
    put(drum,dark,x+.021,axleY,axleZ,.118,.081,.118,0,0,halfPi);
    put(drum,copper,x+.061,axleY,axleZ,.086,.02,.086,0,0,halfPi);
    crank.x=x+.142;
    crank.y=axleY+.04*Math.sin(f.reel);
    crank.z=axleZ+.04*Math.cos(f.reel);
    strut(dark,x+.081,axleY,axleZ,crank.y,crank.z,.017);
    put(drum,teal,x+.113,crank.y,crank.z,.028,.077,.028,0,0,halfPi);

    // Graduated rod sections flex toward the line. The line always begins
    // at the actual tip and ends at the red top of the float.
    let tipY=y+.14*s,tipZ=z+.14*c;
    for(let i=0;i<8;i++){
      const bend=pitch-(.38+.27*f.tug)*(i/7)**2;
      const endY=tipY+.193*Math.sin(bend),endZ=tipZ+.193*Math.cos(bend);
      strut(i===7?red:dark,x,tipY,tipZ,endY,endZ,.031-i*.0025);
      if(i%2===0)put(drum,cork,x,endY,endZ,.035-i*.002,.025,.035-i*.002,bend*-1+halfPi);
      tipY=endY;
      tipZ=endZ;
    }
    const floatY=tipY-.37+f.cast*(water+.029+f.bob-.025*f.tug-tipY+.37);
    // The shorter, taut line lets the bobber drift less in the crosswind.
    const floatZ=tipZ+f.cast*(.41+.09*f.wind*(1-.76*f.retrieve))-.36*f.retrieve;
    const midY=(tipY+floatY)/2,midZ=(tipZ+floatZ)/2-.05*f.cast;
    strut(white,x,tipY,tipZ,midY,midZ,.009);
    strut(white,x,midY,midZ,floatY+.064,floatZ,.009);
    put(ball,red,x,floatY+.025,floatZ,.104,.098,.104);
    put(ball,white,x,floatY-.012,floatZ,.099,.075,.099);
    put(drum,dark,x,floatY+.082,floatZ,.015,.063,.015);
    if(f.cast===1){
      if(f.surface>0){
        // A brief flash below the float, then back under the water.
        const h=water-.142+.196*f.surface;
        const side=x+.17-.064*f.surface;
        put(ball,'#739ea9',side,h,floatZ,.093,.128,.269,-.26);
        put(ball,'#d9eee8',side,h-.032,floatZ,.094,.081,.212,-.26);
        for(const d of [-1,1])put(ball,teal,side,h-.04+d*.029,floatZ-.147,.028,.062,.108,d*.61);
        put(ball,dark,side+.038,h+.045,floatZ+.064,.026,.026,.026);
      }
      const size=.265+.045*f.wind+.13*f.tug+.065*f.retrieve;
      put(ring,'#abede7',x,water+.014,floatZ,size,size,.041,halfPi);
    }
    return {grip,crank};
  }
  return tackle;
}
