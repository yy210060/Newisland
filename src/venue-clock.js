// Illustrated public hours in Taipei. The visitor may still look inside and
// residents can finish their reserved shifts after the counter closes.
export const venueHours={
  tower:[10,22],market:[16,23],makishi:[8,19],'souvenir-shop':[8,19],school:[7.5,18]
};
export const schoolReading=16.5;
export const classChanges=[[7.5,9.5],[11.5,14],[16,18.5]];
export const taipeiHour=ms=>(ms/3600000+8)%24;
const label=h=>String(Math.floor(h)).padStart(2,'0')+(h%1?':30':':00');
export function venueNote(id,ms,english){
  const h=taipeiHour(ms);
  if(id==='campus'){
    const busy=classChanges.some(([a,b])=>h>=a&&h<b);
    const hours=classChanges.map(([a,b])=>label(a)+'–'+label(b)).join(' · ');
    return (english?(busy?'Between classes':'Campus walks')+' · Taipei time':'校園人流'+(busy?'較多':'較少')+' · 台北時間')+' '+hours;
  }
  if(!Object.hasOwn(venueHours,id))return '';
  const [start,end]=venueHours[id],open=h>=start && h<end;
  const status=id==='school'?
    !open?['已放學','After school']:h>=schoolReading?['自主閱讀','Reading time']:['上課時段','School hours']:
    open?['營業中','Open']:['櫃檯已打烊，仍可參觀','Closed for service, visits welcome'];
  return status[+english]+(english?' · In-game hours (Taipei) ':' · 遊戲時段（台北時間）')+label(start)+'–'+label(end);
}
