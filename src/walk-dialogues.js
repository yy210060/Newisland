import {t} from './language.js';

// These are short fictional conversations, never quotations from historical
// people, user messages, or the people who claimed the characters.
const roles={
  courier:['外送員','Courier'],performer:['街頭藝人','Street performer'],
  student:['學生','Student'],reader:['讀者','Reader'],teacher:['老師','Teacher'],pupil:['學生','Pupil'],
  parent:['家長','Parent'],advocate:['倡議者','Advocate'],lawyer:['律師','Lawyer'],clerk:['書記官','Clerk'],
  interpreter:['口譯員','Interpreter'],traveller:['旅客','Traveller'],guide:['導覽員','Guide'],
  designer:['設計師','Designer'],reporter:['記者','Reporter'],speaker:['講者','Speaker'],
  engineer:['工程師','Engineer'],worker:['工作人員','Worker'],surveyor:['測量員','Surveyor'],
  architect:['建築師','Architect'],neighbour:['街坊鄰居','Neighbour'],ranger:['巡護員','Ranger'],
  nurse:['護理師','Nurse'],doctor:['醫師','Doctor'],coach:['教練','Coach'],police:['警員','Police officer'],
  firefighter:['消防員','Firefighter'],gardener:['園丁','Gardener'],vendor:['攤主','Vendor'],
  crew:['服務人員','Attendant'],lifeguard:['救生員','Lifeguard'],fisher:['漁民','Fisher'],
  artisan:['工藝師','Artisan'],shopper:['顧客','Shopper']
};
export function staffRole(actor,english){
  return roles[actor.role][Number(english)];
}

// Each speaker has two threads. Neither response is graded.
const topics={
  campus:[
    ['我們正在辦講座，怎樣讓更多人來聽？','We’re organising a campus talk. How can more people take part?'],
    ['海報怎麼做？','How can I help with publicity?','把日期、地點和報名連結寫成可選取的文字，讀屏軟體就能讀。','Include the date, venue and sign-up link as selectable text for screen readers.'],
    ['會場怎麼選？','Which room should we use?','一起從校門走到會場，檢查電梯、坡道和廁所是否開放。','Trace the route from the gate and check that lifts, ramps and accessible toilets are open.']
  ],
  gender:[
    ['家事分工表上少了一種工作，你猜是什麼？','What kind of work gets left off the household rota?'],
    ['提醒大家的工作？','Keeping track?','沒錯。記得看診日期、安排接送也要花時間。','Yes. Tracking appointments and arranging transport takes time too.'],
    ['怎樣一起分擔？','How can we share it?','每個人輪流負責一件事，從規劃到收尾都算進去。','Take turns managing one task all the way from planning to finishing.']
  ],
  justice:[
    ['我在整理開庭通知。收件人怎樣才有機會參與？','I’m looking at a court notice. What helps the recipient take part?'],
    ['看不懂用語怎麼辦？','What if the wording is unclear?','先把時間、地點和回覆期限標出來，再請承辦窗口說明。','Mark the time, location and deadline. Ask the court contact to explain unclear terms.'],
    ['需要口譯呢？','What if I need an interpreter?','儘早向法院提出語言需求，讓當事人自己說明經過。','Tell the court about language needs early so people can give their own account.']
  ],
  migration:[
    ['今天的服務台有好幾種語言。你想先改善哪裡？','People speak many languages at this desk. What should we improve first?'],
    ['填表說明','Form instructions','把關鍵欄位做成雙語範例，記得用虛構資料示範。','Use bilingual examples with fictional details for the essential fields.'],
    ['面談方式','Interviews','先問對方需要哪種語言，再安排口譯。說話時面向當事人。','Ask what language the person prefers, arrange interpretation and speak directly to them.']
  ],
  disability:[
    ['這段路有坡道，你還會檢查什麼？','There’s a ramp here. What else would you check?'],
    ['坡道的盡頭','The landing','看看有沒有車擋住轉彎空間，還要確認門能順利打開。','Check for parked vehicles blocking the turn and make sure the door opens freely.'],
    ['路口的提示','Crossing signals','聲音、觸覺和清楚的燈號能讓更多人掌握過街時機。','Sound, tactile cues and clear lights help more people know when to cross.']
  ],
  school:[
    ['班會要改課間規則，你會讓誰先說？','We’re changing break-time rules. Whom should we hear first?'],
    ['先聽學生','Students first','可以讓每個人畫出最喜歡和最不安心的角落，再一起看地圖。','Invite everyone to map favourite spots and places they feel unsafe, then compare the maps.'],
    ['有人不想開口呢？','What about quieter voices?','也收匿名紙條。決定後，記得告訴同學哪些意見改變了結果。','Collect anonymous notes too. Explain which suggestions changed the outcome.']
  ],
  expression:[
    ['我在準備一段街訪，要一起把關嗎？','Help me check this street interview before it goes out.'],
    ['能露臉嗎？','Can we show faces?','先說清楚會在哪裡播出。受訪者可以選擇只錄聲音或不受訪。','Explain where it will appear. People can choose audio only or decline.'],
    ['消息怎麼查？','How do we check the story?','找到原始資料，核對日期，並把個人意見和已查證的事實分開。','Check the original source and date. Keep opinions separate from verified facts.']
  ],
  office:[
    ['我們要重新排班。你覺得哪個細節容易被忽略？','We’re reviewing shifts. What might we overlook?'],
    ['交班時間','Handover time','把開店前準備和收班後整理也記下來，才看得見完整工時。','Record preparation and closing tasks to see the full working day.'],
    ['誰來代班？','Who covers a break?','先排好輪替的人手，讓休息的人能離開工作崗位。','Arrange cover in advance so the person on break can step away.']
  ],
  indigenous:[
    ['這張步道圖還在等部落夥伴一起校對。','Community partners are reviewing this trail map with us.'],
    ['怎麼標地名？','How do we label places?','請在地使用者確認族語名稱、拼法和發音，並註明資料來源。','Check names, spelling and pronunciation with local speakers and credit them.'],
    ['每條路都能公開嗎？','Can every path be public?','先問哪些地點適合分享。敏感地點即使畫得出來，也可以不標。','Ask which places are appropriate to share. Leave sensitive sites off the map.']
  ],
  housing:[
    ['準備看房嗎？除了租金，還有兩件事值得確認。','Looking for a home? There’s more to check than the rent.'],
    ['住起來安全嗎？','Is it safe?','試走逃生通道，看看出口能不能開，再記下漏水和設備狀況。','Walk the escape route, test the exit and note leaks or damaged fittings.'],
    ['費用怎麼算？','What else will I pay?','請對方把水電計價、押金和修繕分工寫進契約，各自留一份。','Record utilities, deposit and repair responsibilities in writing and keep a copy.']
  ],
  environment:[
    ['我正在記錄溪水的變化。你會先看哪裡？','I’m tracking changes in this stream. Where would you start?'],
    ['岸上的痕跡','On the bank','在安全處記下時間、位置、顏色和氣味，別碰不明物質。','Record time, location, colour and odour from a safe place. Avoid contact with unknown material.'],
    ['住在附近的人','Local residents','比較不同時段的觀察，標出受影響區域，一起向主管機關反映。','Compare observations from different times, map affected areas and report them together.']
  ],
  hospital:[
    ['候診時，有些話適合換個地方再談。','Some conversations in a waiting room need a more private space.'],
    ['叫號要留意什麼？','Calling the next patient?','用號碼配合文字和語音提示，避免把病情一起唸出來。','Use numbers with visual and spoken prompts. Keep diagnoses private.'],
    ['家人能一起聽嗎？','Can family listen in?','先問病人希望誰陪同，也留出單獨提問的時間。','Ask whom the patient wants present and leave time for private questions.']
  ],
  market:[
    ['攤位要開張了，幫我看看客人能不能順利點餐。','We’re opening the stall. Could everyone order easily here?'],
    ['菜單','The menu','大字列出品名和價格，配上圖片，讓人可以直接指給店員看。','Use large labels, prices and pictures so customers can point to an item.'],
    ['排隊動線','The queue','排在攤位同一側，避開導盲磚、坡道和鄰店出入口。','Keep the line to one side, clear of tactile paving, ramps and neighbouring entrances.']
  ],
  tower:[
    ['我在書架旁放了兩個新標示，你想看哪個？','There are two new signs by the shelves. Which one interests you?'],
    ['有聲書','Audiobooks','把目錄做成可搜尋文字，索書號也能用語音讀出來。','A searchable text catalogue allows a screen reader to read out shelf codes.'],
    ['推薦書','Recommendations','同一個議題選幾種不同觀點，讓讀者有機會比較。','Offer several perspectives on the same issue so readers can compare them.']
  ],
  harbor:[
    ['今天碼頭很忙，你想了解船上的事，還是岸上的事？','Busy day at the harbour! Are you curious about life aboard or ashore?'],
    ['船上的休息','Rest at sea','輪班表要讓每個人看得懂，記得休息時間也要算進航程。','Make the watch schedule understandable to everyone and plan for rest on the voyage.'],
    ['岸上的協助','Getting help ashore','把多語服務窗口標在靠岸後看得到的地方，留一個能私下求助的空間。','Make multilingual support visible from the berth and provide a private place to ask for help.']
  ],
  fire:[
    ['我在看疏散圖。你會怎麼幫第一次來的人找路？','I’m checking the evacuation map. How could a new visitor find the way?'],
    ['標出所在位置','Show where we are','把「您在此」和出口連起來，再實地走一次，確認沒有堆物。','Trace a route from “You are here” to the exit and check for obstructions.'],
    ['聽不到警報呢？','What if the alarm is inaudible?','演練時一起測試閃光或振動提示，確認每個區域都接收得到。','Test flashing or vibrating alerts during drills and check coverage in every area.']
  ],
  police:[
    ['剛有人送來一個皮夾，你想知道怎麼處理嗎？','Someone handed in a wallet. What would you like to know?'],
    ['怎麼找失主？','How do we find the owner?','交給現場服務台或警察機關，記下拾獲時間和地點。','Note the time and place and hand it to the service desk or police.'],
    ['能貼照片到網路嗎？','Should we post a photo?','證件和卡號都要保密。保留一點物品特徵，讓失主自行描述。','Keep IDs and card numbers private. Let the owner describe a distinctive detail.']
  ],
  village:[
    ['村裡要開放一條散步路線，想一起想想走法嗎？','We’re planning a village walk. How should we organise it?'],
    ['想拍房子','Photographing houses','站在公用道路上，避開住戶和門牌。想拍庭院先問主人。','Stay on public paths, avoid faces and house numbers, and ask before photographing a courtyard.'],
    ['想聽老故事','Collecting stories','先說明用途，問能不能錄音。分享前把整理好的版本給對方看。','Explain the purpose and ask before recording. Share a draft with the speaker before publishing.']
  ],
  bicycle:[
    ['我剛在調整單車。出發前要檢查哪裡？','I’ve been working on this bike. What should we check before setting off?'],
    ['車子','The bike','捏捏前後煞車，檢查胎壓和車燈，座墊要調到能穩穩停車的高度。','Check both brakes, tyre pressure and lights. Adjust the saddle so you can stop safely.'],
    ['停車位置','Parking','把車停進車架，別擋住路緣斜坡和行人通道。','Use a bike rack and leave kerb ramps and footpaths clear.']
  ],
  garden:[
    ['今天要整理菜圃，你想參加哪一部分？','We’re tending the garden. Where would you like to help?'],
    ['設計菜床','Planning beds','把菜床做成不同高度，也留下坐著工作和轉身的空間。','Vary bed heights and leave room to work seated and turn around.'],
    ['分收成','Sharing the harvest','先問大家的需要，留下代領和晚點領取的選項。','Ask what people need and let someone collect later or send a neighbour.']
  ],
  shore:[
    ['來看海嗎？先一起看看海邊的標示。','Here for the sea? Let’s look at the shore signs first.'],
    ['安全範圍','Safety zones','確認當天的開放範圍和警告，聽從現場救生員的指引。','Check the day’s open areas and warnings, and follow lifeguard instructions.'],
    ['無障礙路線','Accessible paths','沿著步道看看，輪椅能不能從入口一路抵達觀景處和廁所？','Trace the path. Can a wheelchair user reach both the viewpoint and the toilets from the entrance?']
  ],
  trail:[
    ['走步道前，先一起看看路線圖吧。','Let’s look at the trail map before we set out.'],
    ['適合同行的人嗎？','Can everyone join?','把坡度、階梯、休息處和回程班次說清楚，讓每個人自己選擇。','Describe gradients, steps, rest stops and return services so everyone can choose.'],
    ['遇到野生動物呢？','What if we spot wildlife?','在步道上停下來遠看，別餵食，也別為了照片追上去。','Watch quietly from the path. Never feed or chase animals for a photo.']
  ]
};

const residentTopics={
  'village-store':'market','village-hall':'village','village-workshop':'bicycle','village-garden':'garden'
};
const islandTopics={
  soochow:'campus',gender:'gender',justice:'justice',migration:'migration',disability:'disability',
  children:'school',expression:'expression',labor:'office',indigenous:'indigenous',housing:'housing',
  environment:'environment',plaza:'expression','airport-island':'migration','care-island':'hospital',
  'learning-island':'school','leisure-island':'trail','civic-services-island':'fire','mall-island':'market',
  'housing-services-island':'housing','beach-island':'shore','harbor-island':'harbor',okinawa:'village',
  'red-tile-village':'village',qixing:'trail',shamao:'trail',hehuan:'trail',tashan:'trail'
};
function topic({actor,person}){
  if(person){
    const job=person.job?.at??person.facility;
    return residentTopics[job]??job;
  }
  if(actor.role==='police')return 'police';
  if(actor.role==='gardener')return 'garden';
  if(actor.role==='vendor'&&actor.island!=='okinawa')return 'market';
  if(actor.role==='engineer'&&actor.island==='red-tile-village')return 'bicycle';
  return islandTopics[actor.island];
}

export function conversation(speaker,english){
  const {actor,person}=speaker;
  const lang=Number(english);
  const [intro,...threads]=topics[topic(speaker)];
  return {
    title:actor?staffRole(actor,english):t(person.name)+' · '+t(person.job?.name??person.role),
    hint:english?'Street conversation · Role-play':'街頭對話 · 情境演練',
    render(body){
      const greeting=document.createElement('p');
      greeting.textContent=(english?'Hello! ':'你好！')+intro[lang];
      const heading=document.createElement('h3');
      heading.textContent=english?'Ask about…':'你想問…';
      const picks=document.createElement('div');
      picks.className='field-answers';
      const reply=document.createElement('p');
      reply.setAttribute('role','status');
      reply.setAttribute('aria-atomic','true');
      for(const thread of threads){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=thread[lang];
        button.setAttribute('aria-pressed','false');
        button.addEventListener('click',()=>{
          for(const option of picks.children)option.setAttribute('aria-pressed',String(option===button));
          reply.className='field-explanation';
          reply.textContent=thread[lang+2];
        });
        picks.append(button);
      }
      body.append(greeting,heading,picks,reply);
    }
  };
}
