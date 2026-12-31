// Only pair a location with a source when there is a specific connection.
// No memorial cases or reward counters in the activity layer.
const places={
  school:'children',office:'labor',tower:'labor',market:'labor','village-store':'disability',
  villa:'housing','villa-east':'housing','village-hall':'housing',
  beach:'environment',harbor:'migration',court:'children',wheel:'disability',
  airport:'disability',police:'justice','red-tile-home-4':'expression'
};
const lessons={education:'children',speech:'expression',access:'disability',flight:'disability',
  children:'children',gender:'gender',justice:'justice',expression:'expression',disability:'disability',
  environment:'environment',migration:'migration',labor:'labor',housing:'housing',indigenous:'indigenous'};
const activities={
  football:'children',track:'children',volleyball:'children',badminton:'children',
  basketball:'children',wheel:'disability',surf:'environment',swim:'environment',shells:'environment'
};
const prompts={
  children:['從校園規則看學生發言與救濟','What can students do about school rules?'],
  disability:['從觀光列車看設備怎麼影響參與','How does access to equipment affect participation?'],
  labor:['從夜班排班看工作平等','How are night shifts assigned?'],
  housing:['從街區改建看誰有發言機會','Who has a say in redevelopment?'],
  environment:['從海岸調適看氣候決策','Who decides how coasts adapt?'],
  migration:['從工程現場看移工選擇工作的權利','How much choice do migrant workers have?'],
  expression:['從採訪現場看隱私界線','Where are the limits on reporting?'],
  justice:['從證詞看辯護權','When can a witness be questioned?']
};
export function nearbyReading(id,kind='place'){
  const table=kind==='lesson'?lessons:kind==='activity'?activities:places;
  return Object.hasOwn(table,id)?table[id]:null;
}

// Reuse existing sources at the point of use. Do not repeat a whole
// chapter or a second question in a facility card or a game result.
const policies={tower:'pay',market:'pass',villa:'rent'};
const citedInCard=['court','wheel'];
const crossLinks={
  'village-store':['採買路上的交通障礙','Transport barriers on a shopping trip','shuttle'],
  airport:['那霸機場的登機爭議','Boarding at Naha Airport','naha-airport'],
  flight:['那霸機場的登機爭議','Boarding at Naha Airport','naha-airport']
};
export function relatedCaseTitle(id,english){
  return Object.hasOwn(crossLinks,id)?crossLinks[id][Number(english)]:'';
}
export function readingAnchor(id){
  if(!Object.hasOwn(places,id)||citedInCard.includes(id))return '';
  if(Object.hasOwn(policies,id))return 'text-policy-'+policies[id];
  if(Object.hasOwn(crossLinks,id))return 'text-transport-'+crossLinks[id][2];
  return 'text-'+places[id]+'-source';
}
export function offerReading(parent,id,english,kind='place'){
  const topic=nearbyReading(id,kind);
  if(!topic||!parent||kind==='place'&&citedInCard.includes(id))return;
  const policy=Object.hasOwn(policies,id)?policies[id]:null;
  const example=Object.hasOwn(crossLinks,id)?crossLinks[id]:null;
  const sport=kind==='activity'&&['children','disability'].includes(topic);
  const tr=(zh,en)=>english?en:zh;
  const area=document.createElement('details'),label=document.createElement('summary');
  area.className='nearby-reading';area.translate=false;
  const policyTitle={pay:tr('最低工資','Minimum wage'),pass:tr('通勤月票','Travel passes'),rent:tr('租金補貼','Rent subsidies')};
  label.textContent=policy?tr('臺灣政策','Taiwan policy')+' · '+policyTitle[policy]:
    sport?tr('休閒參與的權利','The right to take part in recreation'):
    tr('延伸案例','Related case')+' · '+(relatedCaseTitle(id,english)||prompts[topic]?.[+english]||tr('閱讀原始文件','Read the source'));
  area.append(label);parent.append(area);
  area.addEventListener('toggle',async()=>{
    if(!area.open||area.childElementCount>1)return;
    const body=document.createElement('div');
    body.setAttribute('aria-busy','true');
    body.textContent=tr('載入原文導讀…','Loading the reading…');
    area.append(body);
    try{
      if(policy){
        const {policyRecord}=await import('./shift-context.js');
        if(area.isConnected)body.innerHTML=policyRecord(policy,english);
        return;
      }
      if(example||sport){
        const {venueSource}=await import('./venue-source.js');
        if(area.isConnected)body.innerHTML=venueSource(example?.[2]??(topic==='children'?'court':'wheel'),english);
        return;
      }
      const {caseReading}=await import('./rights-reading.js');
      if(!area.isConnected)return;
      body.innerHTML=caseReading(topic,{english,place:true});
      body.querySelector('.case-entry').open=true;
    }catch{
      const a=document.createElement('a');
      a.textContent=tr('改讀純文字版','Open the text edition');
      const target=example?'text-transport-'+example[2]:policy?'text-policy-'+policy:'text-'+topic;
      a.href='/text.html'+(english?'?lang=en':'')+'#'+target;
      a.target='_blank';a.rel='noopener noreferrer';
      body.replaceChildren(a);
    }finally{body.removeAttribute('aria-busy');}
  });
}
