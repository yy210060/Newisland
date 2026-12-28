// World x and z have the same scale, and north (negative z) is up.
const palettes = {west:'#006553',port:'#a23915',east:'#254d96'};
export function diagram(id, d, title, description) {
  const [ox,oz,scale,x0,y0] = {
    west:[-103.2,1.15,4.06,189,79],port:[44,-186,12.5,305,270],east:[85.10,17.25,5.32,301,277]
  }[id];
  const tint=palettes[id];
  const map=([x,z])=>[+(x0+(x-ox)*scale).toFixed(2),+(y0+(z-oz)*scale).toFixed(2)];
  const path=(line,color,width,attr='')=>'<path d="M'+line.map(p=>map(p).join(' ')).join('L')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" '+attr+'/>';
  const dot=(pt,r,fill,color='none',w=0)=>'<circle cx="'+pt[0]+'" cy="'+pt[1]+'" r="'+r+'" fill="'+fill+'" stroke="'+color+'" stroke-width="'+w+'"/>';
  const text=([x,y],str,size=15,anchor='middle',color='#153042',extras='')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="750" text-anchor="'+anchor+'" '+extras+'>'+str+'</text>';
  const label=([x,y],str,anchor='middle',fill='#133045',size=15)=>{
    const width=Array.from(str).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.64),0)*size+20;
    const left=x-({start:0,middle:.5,end:1}[anchor])*width;
    return '<rect x="'+left+'" y="'+(y-18)+'" width="'+width+'" height="27" rx="6" fill="'+fill+'"/>'+text([left+width/2,y+1],str,size,'middle','#fff');
  };
  let svg='<svg overflow="hidden" class="atlas" role="img" aria-labelledby="'+id+'-title '+id+'-desc" viewBox="0 0 620 550" xmlns="http://www.w3.org/2000/svg"><title id="'+id+'-title">'+title+'</title><desc id="'+id+'-desc">'+description+'</desc>';
  svg+='<defs><pattern id="sea-'+id+'" width="32" height="30" patternUnits="userSpaceOnUse"><path d="M0 0H32V30" fill="none" stroke="#b0cfcf" stroke-width=".75"/></pattern></defs>';
  svg+='<rect width="620" height="550" fill="#d8ecec"/><rect width="620" height="550" fill="url(#sea-'+id+')"/><g stroke-linejoin="round" stroke-linecap="round">';
  const land=(coast,mountain=false)=>{
    const points=coast.map(p=>map(p).join(',')).join(' ');
    return '<polygon points="'+points+'" fill="none" stroke="#f5ffff" stroke-width="10" opacity=".77"/>'+
      '<polygon points="'+points+'" fill="#90b7ae" transform="translate(0 4)" stroke="#719d96"/>'+
      '<polygon points="'+points+'" fill="'+(mountain?'#abcec0':'#faf6e7')+'" stroke="#86afa3" stroke-width="1.4"/>';
  };
  svg+='<clipPath id="frame-'+id+'"><rect width="620" height="550"/></clipPath><g clip-path="url(#frame-'+id+')">';
  if(d.ridge)svg+=land(d.ridge,true);
  for(const shore of d.shores??[]) svg+=land(shore);
  for(const item of d.terrain){
    svg+=land(item.coast);
    for(const walk of item.walks)svg+=path(walk,'#d5c7a8',Math.max(2,scale*.84));
    for(const {center,size} of item.lots){
      const [x,y]=map(center), w=size[0]*scale, h=size[1]*scale;
      svg+='<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="3" fill="#e9c198" stroke="#9e806b" stroke-width="1.2"/>';
    }
  }
  if(d.rail){
    svg+=path(d.rail,'#fff',6)+path(d.rail,'#41586a',4,'stroke-dasharray="8 4"');
    for(const [i,s] of d.stops.entries()){
      svg+='<g class="supp">'+path(s.transfer,'#fff',6)+path(s.transfer,'#394c67',2.8,'stroke-dasharray="2 5"')+
        path([s.at,s.ring],'#a03a17',3.4,'stroke-dasharray="2 5"')+path(s.foot,'#85603b',2.4,'stroke-dasharray="1 5"')+'</g>';
      const [x,y]=map(s.platform);
      const offset=[-22,32,9][i];
      svg+='<path d="M'+x+' '+y+'l14 '+offset+'" stroke="#263f55" stroke-width="1.8" fill="none"/>';
      svg+=dot([x,y],5.5,'#fff','#263f55',3)+label([x+12,y+offset+3],s.station,'start','#384b62',14);
    }
    svg+=text([80,264],'西 側 山 地',13,'middle','#285842');
  }
  if(id==='port'){
    svg+=path(d.road,'#ced5cf',24)+path(d.road,'#596570',1.5,'stroke-dasharray="5 6"');
    svg+='<g class="supp">'+path(d.access,'#fff',8)+path(d.access,'#334767',4,'stroke-dasharray="3 5"')+
      dot(map(d.shelter),5,'#a23915','#fff',2)+'</g>';
    for(const lot of d.terrain[0].lots.filter(p=>['yanbaru','kokusai','shureimon','makishi'].includes(p.id))){
      const [x,y]=map(lot.center);
      svg+=text([x,y+5],lot.name,14,'middle','#3f3022','paint-order="stroke" stroke="#fef1df" stroke-width="3"');
    }
  }
  if(id==='east'){
    svg+=path(d.axis,'#fff',18)+path(d.axis,'#24364a',15);
    svg+='<g class="supp">'+path(d.promenade,'#fff',9)+path(d.promenade,'#86520e',6)+path(d.promenade,'#fff',1.8,'stroke-dasharray="2 6"')+'</g>';
    for(const site of d.terrain)svg+=path(site.strip.line,'#525f71',11);
    for(const row of d.bays)for(const bay of row)svg+=dot(map(bay),1.65,'#132749','#fff',.6);
    svg+=path(d.paths[1],'#91c7ff',4);
    svg+='<g class="supp">'+label([260,272],'海景步道','end','#785019',15);
    svg+='<path d="M262 267 H288" fill="none" stroke="#785019" stroke-width="1.7"/></g>';
    svg+='<path d="M359 269 H324" fill="none" stroke="#254d96" stroke-width="1.7"/>';
    svg+=label([361,274],'雙向機車道','start',tint);
  }
  for(const [i,segment] of d.paths.entries()){
    if(id==='east'&&i===1) continue;
    const w=id==='east'?4:7;
    svg+=path(segment,'white',w+(id==='east'?1.4:4))+path(segment,tint,w,'class="track"');
    if(id==='west')svg+=path(segment,'#ffffff',1.8,'stroke-dasharray="7 8"');
  }
  if(id==='east')for(const [i,seg] of d.crossings.entries()){
    svg+=path(seg,'#fff',8)+path(seg,'#192b43',6,'stroke-dasharray="1.4 2"');
    const [x,y]=map(seg[1]);svg+=label([x+13,y+3],i?'住宅端行穿線':'商場端行穿線','start','#514b45',14);
  }
  for(const [i,s] of d.stops.entries()){
    const [x,y]=map(s.at);
    const [dx,dy,align] = ({
      west:[[-24,4,'end'],[-24,4,'end'],[-24,4,'end']],
      port:[[0,38,'middle'],[23,5,'start'],[0,38,'middle']],
      east:[[0,46,'middle'],[0,-38,'middle']]
    })[id][i];
    svg+=dot([x,y],12,tint,'#fff',3)+text([x,y+4.8],String(i+1),14,'middle','#fff')+label([x+dx,y+dy],s.name,align,tint,16);
  }
  svg+='<g transform="translate(584 31)" fill="#153042">'+text([0,0],'北',13)+'<path d="M0 6L8 28L0 23L-8 28Z"/></g>';
  const k=id==='port'?5:10;
  svg+='<g transform="translate(24 527)"><path d="M0 -6V0H'+(k*scale)+'V-6" stroke="#123244" stroke-width="2.8" fill="none"/>'+text([k*scale+8,4],k+' 單位',13,'start')+'</g>';
  svg+='<g class="locator" fill="none" stroke-width="4"><circle r="17" stroke="#0a2940"/><circle r="14.5" stroke="#ffca3f" stroke-width="3"/></g>';
  return svg+'</g></g></svg>';
}
