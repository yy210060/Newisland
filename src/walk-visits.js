import {fieldLesson,roomLesson} from './field-lessons.js';
import {screenFilm} from './walk-film.js';
import {t} from './language.js';

const titles={
  school:['參加共學課','Join the class'],hospital:['模擬掛號','Practise check-in'],
  market:['選購點心','Buy snacks'],tower:['逛商場','Shop at the mall'],
  'village-store':['選購雜貨','Buy groceries'],'souvenir-shop':['挑選陶器','Choose ceramics'],
  garden:['借閱圖書','Browse books'],cinema:['觀賞短片','Watch a short film'],
  airport:['安排登機協助','Plan boarding assistance'],fire:['規劃逃生路線','Plan an escape route'],
  police:['交還拾得物','Hand in a lost item'],office:['安排會議','Plan a meeting']
};
const goods={
  market:[['地瓜球','Sweet potato balls',45],['豆花','Tofu pudding',55],['冬瓜茶','Winter melon tea',30]],
  tower:[['再生紙筆記本','Recycled notebook',85],['鉛筆','Pencil',15],['購物袋','Shopping bag',55]],
  'village-store':[['米','Rice',80],['豆腐','Tofu',25],['青菜','Greens',35]],
  'souvenir-shop':[['小茶杯','Teacup',75],['筷架','Chopstick rest',25],['陶碟','Saucer',60]]
};
const stations={
  police:[
    ['撿到有學生證的皮夾。要怎麼讓失主知道？','You found a wallet with a student card. How will you contact the owner?'],
    ['告知值班員警拾獲時間和地點','Tell the officer when and where you found it',
      '員警記錄拾獲經過並保管皮夾。失主可以私下核對物件，不必公開學號。','The officer logs the circumstances and keeps the wallet safe. Its owner can identify it privately.'],
    ['在公開群組貼出學生證','Post the student card publicly',
      '姓名、照片與學號都可能被轉傳。改用不含個資的招領公告，讓失主私下核對。','The name, photo and ID number may spread. Post a notice without personal details and verify ownership privately.']
  ],
  fire:[
    ['樓層警報響起，通往正門的樓梯已經有煙。','The alarm sounds. Smoke is coming up the main stairs.'],
    ['查看另一座安全梯是否暢通','Check the second escape stair',
      '這條路線沒有煙。沿指示下樓，到戶外集合點清點人數，告知消防員有誰還在樓上。','This stair is clear. Follow the exit signs, meet outside and tell firefighters who is still upstairs.'],
    ['兩個出口都有煙時怎麼辦？','What if both exits are smoky?',
      '不要穿越濃煙。退到有對外窗的安全房間，關門阻煙，打 119 說明樓層、位置和待救人數。','Do not enter heavy smoke. Shelter in a safe room with an outside window, close the door and call 119 in Taiwan with your location and head count.']
  ],
  airport:[
    ['旅客需要從報到櫃檯前往登機門，聽不到廣播。','A passenger cannot hear the announcements on the way to the gate.'],
    ['約定文字提醒並確認新登機門','Agree on text alerts and confirm the new gate',
      '登機門從 3 改到 8。旅客收到文字訊息，也能用看板核對變動。','The gate changes from 3 to 8. The passenger receives the update and can check it on the board.'],
    ['只發一張印好的登機證','Hand out only a printed boarding pass',
      '臨時換到 8 號登機門，紙本仍是 3 號。問旅客偏好的提醒方式，再確認資訊有送達。','The flight moves to gate 8 but the pass still says 3. Ask how the passenger wants updates and confirm receipt.']
  ],
  office:[
    ['有人需要準時接孩子。傍晚的提案會議怎麼排？','A colleague needs to collect a child on time. When should the team discuss a proposal?'],
    ['午間先傳資料，上班時間討論','Share notes at noon and meet during work hours',
      '大家能事先提交想法。把決定與異議一併寫進紀錄，讓輪班同事也能補充。','People can submit ideas ahead of time. Record decisions and objections so colleagues on other shifts can respond.'],
    ['下班後開會再寄出結論','Meet after work and email the decision',
      '收到結論時，照顧者已錯過影響決策的機會。決定前先留書面回應時間。','Caregivers get the news too late to influence the outcome. Allow time for written input before deciding.']
  ]
};
const homeChecks=[
  ['門檻與坡道','Thresholds and ramps','從街道走到門口，推車是否需要有人抬？','Can someone push a stroller in from the street without lifting it?'],
  ['逃生動線','Escape routes','確認門能從屋內打開，通道沒有被家具擋住。','Check that the door opens from inside and the route is clear of furniture.'],
  ['居住隱私','Privacy','房東若要進屋維修，雙方如何事先約定時間？','How will landlord and tenant agree on a time for repairs?'],
  ['租金與費用','Rent and charges','逐項確認租金、水電計費方式和押金返還條件。','Check the rent, utility rates and deposit return conditions.'],
  ['社區連結','Community ties','搬來後，最近的公車站、診所和常去的市場有多遠？','How far are the nearest bus stop, clinic and market?']
];

// This notebook belongs only to the current walk. Nothing is submitted,
// associated with a resident, or kept after leaving street mode.
export function walkVisits(english){
  const lang=Number(english),tr=(zh,en)=>english?en:zh;
  const visits=new Map(),tickets=new Map(),baskets=new Map(),inspected=new Map();
  let chapter='soochow',nextTicket=1;
  function action(id){
    if(visits.has(id))return visits.get(id);
    const entry={id:'visit-'+id,label:titles[id]?.[lang]??tr('檢視住屋','Inspect the home'),
      visit:id,lesson:roomLesson(id)};
    visits.set(id,entry);
    return entry;
  }
  function open(id,name,reduced,study){
    const title=id==='cinema'?tr('昇平戲院 · 末班車','Shengping Theater · Last bus'):t(name);
    return {title,hint:action(id).label,render(body){
      if(id==='cinema')return screenFilm(body,english,reduced);
      function add(tag,text='',cls='',parent=body){
        const el=document.createElement(tag);
        el.textContent=text;el.className=cls;
        parent.append(el);
        return el;
      }
      function options(){return add('div','','field-answers');}
      function button(parent,text,fn){
        const b=add('button',text,'',parent);
        b.type='button';b.onclick=()=>fn(b);return b;
      }
      function result(){
        const message=add('p','','field-explanation');
        message.setAttribute('role','status');message.hidden=true;
        return text=>{message.hidden=false;message.textContent=text;message.scrollIntoView({block:'nearest'});};
      }
      if(id==='garden'||id==='school'){
        const reading=id==='garden';
        add('p',reading?tr('挑一本薄冊。漫遊期間會記住上次翻閱的篇章。','Choose a booklet. Your place is kept during this walk.'):
          tr('選一堂課，讀過重點後，試著用課堂案例做決定。','Pick a lesson, read the key idea and try a classroom case.'));
        const topics=reading?['soochow','privacy','access','speech']:['education','children','expression'];
        const list=options();
        const heading=add('h3'),text=add('p'),source=add('a','','field-source');
        source.target='_blank';source.rel='noopener noreferrer';
        const choose=topic=>{
          if(reading)chapter=topic;
          const page=fieldLesson(topic,english);
          heading.textContent=page.title;text.textContent=page.concept;
          source.textContent=page.source;source.href=page.url;
          topics.forEach((key,i)=>list.children[i].setAttribute('aria-pressed',String(key===topic)));
          exercise.onclick=()=>study(topic);
        };
        for(const topic of topics)button(list,fieldLesson(topic,english).title,()=>choose(topic));
        const exercise=button(body,tr('進入課堂練習','Try the exercise'),()=>{});
        exercise.className='field-continue';
        choose(reading?chapter:topics[0]);return;
      }
      if(id==='hospital'){
        add('p',tr('教學模擬。選擇科別，再挑選叫號方式。這裡不收個資，也不會送出預約。','Practice only. Choose a clinic and how to be called. No personal details or booking are sent.'));
        const clinics=options(),notice=add('h3'),methods=options(),say=result();
        function pick(clinic){
          notice.textContent=clinic+tr(' · 如何叫號？',' · How should we call you?');
          methods.replaceChildren();
          for(const method of [tr('螢幕顯示號碼','Display number'),tr('語音與螢幕同步','Voice and display')]){
            button(methods,method,()=>{
              if(!tickets.has(clinic))tickets.set(clinic,'A'+String(nextTicket++).padStart(2,'0'));
              say([clinic,tickets.get(clinic),method].join(' · ')+tr('。請在候診區等候。叫號不必公開姓名和病情。',' — Please wait in reception. A number keeps names and diagnoses private.'));
            });
          }
          methods.firstElementChild.focus();
        }
        for(const clinic of [tr('家庭醫學科','Family medicine'),tr('眼科','Eye clinic')])button(clinics,clinic,()=>pick(clinic));
        return;
      }
      if(goods[id]){
        add('p',tr('用 100 元練習採買。再按一次可移除品項，不會實際扣款。','Shop with NT$100 in practice money. Press again to remove an item. No real charges.'));
        const list=options(),say=result(),basket=baskets.get(id)??new Set();
        baskets.set(id,basket);
        const total=()=>[...basket].reduce((n,row)=>n+row[2],0);
        function receipt(){
          for(const [i,row] of goods[id].entries())list.children[i].setAttribute('aria-pressed',String(basket.has(row)));
          say(tr('合計 ','Total ')+'NT$'+total()+tr('，剩餘 ',' · Left ')+'NT$'+(100-total()));
        }
        for(const row of goods[id])button(list,row[lang]+' · NT$'+row[2],()=>{
          if(basket.has(row))basket.delete(row);
          else if(total()+row[2]<=100)basket.add(row);
          else return say(tr('超出預算，先移除一項再試試。','Over budget. Remove one item and try again.'));
          receipt();
        });
        button(body,tr('模擬結帳','Check out'),()=>{
          if(!basket.size)return say(tr('先選一件商品。','Choose an item first.'));
          const items=[...basket].map(row=>row[lang]).join(' · ')+' · NT$'+total();
          basket.clear();receipt();
          say(tr('收據 · ','Receipt · ')+items+tr('。打烊後還要清點貨品，這段受指揮的工作時間也該記錄。',' — Count working time spent on required stock checks after closing, too.'));
        }).className='field-continue';
        receipt();return;
      }
      const station=stations[id];
      if(station){
        add('p',station[0][lang]);
        const list=options(),say=result();
        for(const row of station.slice(1))button(list,row[lang],()=>say(row[lang+2]));
        return;
      }
      const index=Number(id.split('-').at(-1))||Number(id==='villa-east');
      const topics=[homeChecks[index%5],homeChecks[(index+1+Number(index>5))%5]];
      const checked=inspected.get(id)??new Set();
      inspected.set(id,checked);
      add('p',tr('看屋筆記。選擇要帶去和房東或鄰里討論的事項，再按一次可取消。','Viewing notes. Mark points to discuss with the landlord or neighbours. Press again to clear.'));
      const list=options(),say=result();
      for(const row of topics){
        const b=button(list,row[lang]+' · '+row[lang+2],()=>{
          if(checked.has(row))checked.delete(row);else checked.add(row);
          b.setAttribute('aria-pressed',String(checked.has(row)));
          say(tr('待討論事項 ','For discussion ')+checked.size+' / '+topics.length);
        });
        b.setAttribute('aria-pressed',String(checked.has(row)));
      }
    }};
  }
  return {action,open};
}
