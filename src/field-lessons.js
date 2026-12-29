// The scenarios are classroom exercises. The source names point to the
// relevant provisions, while the feedback explains how to apply them.
const ohchr='https://www.ohchr.org/en/instruments-mechanisms/instruments/';
const iccpr=['公民與政治權利國際公約','International Covenant on Civil and Political Rights',
  ohchr+'international-covenant-civil-and-political-rights'];
const icescr=['經濟社會文化權利國際公約','International Covenant on Economic, Social and Cultural Rights',
  ohchr+'international-covenant-economic-social-and-cultural-rights'];
const crc=['兒童權利公約','Convention on the Rights of the Child',ohchr+'convention-rights-child'];
const crpd=['身心障礙者權利公約','Convention on the Rights of Persons with Disabilities',
  ohchr+'convention-rights-persons-disabilities'];
const undrip=['聯合國原住民族權利宣言','UN Declaration on the Rights of Indigenous Peoples',
  'https://digitallibrary.un.org/record/606782/files/A_RES_61_295-ZH.pdf',
  'https://digitallibrary.un.org/record/606782/files/A_RES_61_295-EN.pdf'];
const eia=['環境影響評估法','Environmental Impact Assessment Act (Taiwan)',
  'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=O0090001&flno=10',
  'https://law.moj.gov.tw/ENG/LawClass/LawAll.aspx?pcode=O0090001'];

// Keep the answer index and reference shared. Pair each response with the
// reason a learner gets after choosing it, in both language editions.
const lessons={
  access:{
    title:['只有樓梯的教室','A classroom up the stairs'],
    reference:crpd,article:['第 24 條第 2 項第 c 款','Article 24(2)(c)'],
    concept:['學校應按身心障礙學生的個別需求提供合理調整，讓學生能和同學一起學習。',
      'Schools must make reasonable accommodations for individual students with disabilities so they can learn alongside their peers.'],
    question:['明天的分組課在只有樓梯的二樓。使用輪椅的同學想現場參加，怎麼安排？',
      'A wheelchair user wants to join tomorrow’s group work in person. Only stairs lead to the classroom. What can the class do?'],
    choices:[
      ['課後寄出討論紀錄','Send notes after class.',
        '紀錄方便複習，卻無法讓同學當場提問和討論。','Notes help with revision but leave the student out of the discussion.'],
      ['詢問需求，把全班移到可進出的教室','Check what the student needs and move the class to an accessible room.',
        '調整上課地點，保留分組互動，也尊重本人意願。','Moving the class preserves group work and respects the student’s preference.']
    ],answer:1
  },
  privacy:{
    title:['合照要發到哪裡？','Who will see the class photo?'],
    reference:crc,article:['第 16 條第 1 項','Article 16(1)'],
    concept:['兒童的隱私受保障，不能受到恣意或非法干涉。同意拍照，未必同意公開照片。',
      'Children are protected against arbitrary or unlawful interference with their privacy. Agreeing to a photo does not automatically mean agreeing to publish it.'],
    question:['班刊要把合照放在公開網站。有位同學只願意在班內分享，編輯怎麼做？',
      'A school magazine wants to post a class photo online. One student agreed to share it only within the class. What should the editor do?'],
    choices:[
      ['和本人確認，改用無法辨識他的版本','Check with the student and use a version that leaves them unidentifiable.',
        '先說明誰能看到，再確認臉孔、名牌和文字都不會透露身分。','Explain who can see the photo. Check faces, name tags and captions for identifying details.'],
      ['移除名字，保留清楚的正臉','Remove names but keep faces visible.',
        '認識同學的人仍可能從臉孔辨識身分。','People who know the student can still recognise their face.']
    ],answer:0
  },
  speech:{
    title:['少數意見能保留嗎？','Can I keep a minority view?'],
    reference:iccpr,article:['第 19 條第 1 項','Article 19(1)'],
    concept:['每個人都有保有意見而不受干涉的自由。團體做了決定，個人仍能持不同看法。',
      'Everyone has the right to hold opinions without interference. A group decision can leave room for individual disagreement.'],
    question:['班會表決後，有同學仍反對新規則。主席怎麼結束討論較合適？',
      'After a class vote, a student still disagrees with the new rule. How should the chair close the discussion?'],
    choices:[
      ['要求每個人簽名表示贊成','Ask everyone to sign a statement of support.',
        '簽名表示贊成會迫使反對者表態支持。','A statement of support pressures dissenters to endorse the decision.'],
      ['請反對者公開說明理由才能保留意見','Require a public explanation before accepting dissent.',
        '保有意見無須先公開理由。','People can keep their views without having to explain them publicly.'],
      ['宣布表決結果，讓同學自行決定是否發言','Announce the result and leave it up to students to speak.',
        '決議可以成立，個人也能保留意見或選擇沉默。','The decision stands while students remain free to disagree or stay silent.']
    ],answer:2
  },
  education:{
    title:['家裡沒網路，怎麼交作業？','Homework without internet access'],
    reference:crc,article:['第 28 條第 1 項第 b 款','Article 28(1)(b)'],
    concept:['中等教育應讓每個孩子都有機會接受。檢查學習門檻時，也要看誰實際用得到教材。',
      'Secondary education should be available and accessible to every child. That includes checking who can actually reach the learning materials.'],
    question:['國中作業限晚間上網繳交，有同學家裡無法連網。哪個做法能保留相同的學習目標？',
      'A secondary school requires online submissions at night. Some students have no internet at home. What preserves the learning goal?'],
    choices:[
      ['延長線上繳交期限一天','Extend the online deadline by a day.',
        '多一天仍無法解決缺少網路的問題。','More time alone does not provide a connection.'],
      ['提供離線教材，接受等值紙本作業','Provide offline materials and accept equivalent work on paper.',
        '改變取得教材和繳交的方式，仍能評量同一項能力。','Students can access the material and demonstrate the same skill through another format.']
    ],answer:1
  },
  soochow:{
    title:['在校園裡練習人權','Practising rights at school'],
    reference:icescr,article:['第 13 條第 1 項','Article 13(1)'],
    concept:['教育應培養人格與尊嚴感，增進對人權的尊重，也讓每個人能有效參與自由社會。',
      'Education should develop a sense of dignity, strengthen respect for human rights and enable people to participate effectively in a free society.'],
    question:['學生覺得一條校規不公平。哪個課堂活動能讓大家練習參與校園決策？',
      'Students question a school rule. Which lesson lets them practise taking part in school decisions?'],
    choices:[
      ['查明校規目的，聽取受影響同學意見，再寫修正提案','Check the purpose of the rule, hear affected students and draft a change.',
        '從查資料、傾聽到提案，每一步都能練習尊重他人和參與決策。','Research, listening and drafting proposals give students practice in respectful participation.'],
      ['背熟校規的條號和發布日期','Memorise the rule number and publication date.',
        '查到條文很有用，還要練習聽取不同經驗、提出意見。','Finding the rule helps. Students also need experience listening and making proposals.']
    ],answer:0
  },
  gender:{
    title:['不同職稱，怎麼比較薪資？','Comparing pay across job titles'],
    reference:icescr,article:['第 7 條第 a 款第 i 目','Article 7(a)(i)'],
    concept:['同值工作應享同等報酬，不受性別等因素歧視。職稱不同，也可能有相同的工作價值。',
      'Work of equal value deserves equal remuneration without discrimination, including on grounds of sex. Different jobs can have equal value.'],
    question:['照護人員多為女性，維修人員多為男性，兩組薪資不同。調查是否公平，第一步看什麼？',
      'Care staff are mostly women and maintenance staff mostly men. Their pay differs. What should a pay review compare first?'],
    choices:[
      ['沿用兩個部門過去的平均薪資','Use each department’s historical average pay.',
        '過去的薪資可能已經包含偏見，無法單獨證明公平。','Historical pay may already reflect bias. It cannot establish fairness on its own.'],
      ['只比較職稱完全相同的人','Compare only people with identical titles.',
        '只看職稱，會漏掉工作不同但價值相當的情形。','Titles can hide jobs of equal value across departments.'],
      ['用相同標準比較技能、心力、責任與工作條件','Apply the same criteria to skills, effort, responsibility and conditions.',
        '先看工作內容，再檢查薪資差異有沒有客觀理由。','Assess the work itself, then check whether objective factors explain the pay gap.']
    ],answer:2
  },
  justice:{
    title:['起訴後，天秤在哪裡？','What does a criminal charge mean?'],
    reference:iccpr,article:['第 14 條第 2 項','Article 14(2)'],
    concept:['刑事被告在依法證明有罪以前，享有無罪推定。起訴只表示控方提出指控。',
      'Anyone charged with a criminal offence is presumed innocent until proved guilty according to law. A charge is an allegation.'],
    question:['檢方剛起訴一名店員，法院尚未判決。哪個校刊標題能分清指控和事實？',
      'Prosecutors have charged a shop assistant. The court has yet to rule. Which headline separates allegations from findings?'],
    choices:[
      ['店員因涉嫌侵占遭起訴，法院尚未判決','Shop assistant charged with alleged embezzlement, verdict pending',
        '標題交代程序進度，沒有替法院判定有罪。','The headline reports the procedural step and leaves guilt for the court to determine.'],
      ['店員侵占款項，等待法院量刑','Shop assistant embezzled funds and awaits sentencing',
        '這句話把指控當成定論，還誤以為只剩量刑。','This treats the allegation as proven and implies that only sentencing remains.']
    ],answer:0
  },
  migration:{
    title:['聽得懂，才能答辯','Understanding a criminal trial'],
    reference:iccpr,article:['第 14 條第 3 項第 f 款','Article 14(3)(f)'],
    concept:['刑事被告若聽不懂或不會說法庭使用的語言，有權免費獲得通譯協助。',
      'A criminal defendant who cannot understand or speak the language used in court has the right to free assistance from an interpreter.'],
    question:['一名移工在刑事審判中聽不懂法庭用語。即使他有固定收入，法院仍應怎麼做？',
      'A migrant worker on trial cannot understand the language used in court. What should the court do even if the worker has a steady income?'],
    choices:[
      ['先審查收入，符合低收入資格才免費','Check income and waive fees only for low earners.',
        '這項保障取決於語言需求，條文沒有低收入門檻。','The guarantee turns on language needs and has no income threshold.'],
      ['安排合適的通譯，費用不向被告收取','Provide a suitable interpreter at no cost to the defendant.',
        '被告才能理解庭上的陳述，也能用自己熟悉的語言答辯。','The defendant can follow what is said and respond in a language they understand.']
    ],answer:1
  },
  disability:{
    title:['坡板放下後呢？','Beyond the bus ramp'],
    reference:crpd,article:['第 9 條第 1 項第 a 款','Article 9(1)(a)'],
    concept:['無障礙涵蓋道路、建築和交通。從人行道到車門，整段路都要找出並排除障礙。',
      'Accessibility covers roads, buildings and transport. Barriers need to be identified and removed throughout the route to the bus door.'],
    question:['公車有坡板，但候車亭的廣告箱擋住輪椅轉彎。哪個改善方案能讓乘客自行上車？',
      'A bus has a ramp, but an advertising panel blocks the turning space at the stop. What would let passengers board independently?'],
    choices:[
      ['張貼低地板公車班表','Post a timetable for low-floor buses.',
        '班表有助規劃行程，實際上車時仍缺少轉彎空間。','A timetable helps with planning but leaves the turning space blocked.'],
      ['請乘客提早到站等候協助','Ask passengers to arrive early for assistance.',
        '等候協助把負擔交給乘客，現場的障礙依然存在。','Extra waiting shifts the burden to passengers and leaves the obstacle in place.'],
      ['移開廣告箱，和乘客實測轉彎與上車動線','Move the panel and test the turn and boarding route with passengers.',
        '從候車區一路試到車內，能確認坡板前有足夠的操作空間。','Testing from the shelter into the bus confirms that there is room to use the ramp.']
    ],answer:2
  },
  children:{
    title:['把麥克風交給孩子','A voice for children'],
    reference:crc,article:['第 12 條第 1 項','Article 12(1)'],
    concept:['能形成自己意見的兒童，有權對影響自己的事自由表意。決策者須依孩子的年齡與成熟度適當看待其意見。',
      'Children capable of forming views have the right to express them freely in matters affecting them. Decision makers must give those views due weight according to age and maturity.'],
    question:['公園準備改建遊戲場。哪種做法能讓孩子的意見真正影響設計？',
      'A park is redesigning its playground. How can children have a meaningful say in the design?'],
    choices:[
      ['先用模型徵詢孩子，再說明哪些建議能採用及原因','Invite children to comment on models, then explain which ideas can be used and why.',
        '在設計還能改動時聽取意見，孩子也能知道建議如何被考量。','Early input leaves room for changes. Feedback shows how the ideas were considered.'],
      ['設計定案後，請孩子上台朗讀完工介紹','Invite children to read a prepared speech once the design is final.',
        '孩子雖然上台，卻沒有機會表達自己的使用經驗。','Taking the stage gives them no chance to share their own experience of the playground.']
    ],answer:0
  },
  expression:{
    title:['電台能播批評嗎？','Can the station air criticism?'],
    reference:iccpr,article:['第 19 條第 2、3 項','Article 19(2)–(3)'],
    concept:['表達自由包括透過媒體傳遞與接收資訊。政府限制表達須有法律依據、符合條文列出的目的，並確有必要。',
      'Freedom of expression includes sharing and receiving information through the media. A state restriction must be provided by law and necessary for a purpose listed in the Covenant.'],
    question:['地方政府要求電台撤下批評交通政策的節目。電台應先追問什麼？',
      'A local authority wants a radio programme criticising its transport policy taken off air. What should the station ask first?'],
    choices:[
      ['支持政府的聽眾是否過半？','Do most listeners support the authority?',
        '多數人的偏好不能當成政府禁播的法律依據。','A majority preference gives the authority no legal basis for a ban.'],
      ['依據哪條法律、要保護什麼，為何一定要禁播？','Which law applies, what does the ban protect and why is it necessary?',
        '批評讓官員不舒服，本身不足以證明禁播有必要。','Discomfort with criticism alone cannot establish the need for a ban.']
    ],answer:1
  },
  labor:{
    title:['下班打卡，工作結束了嗎？','Does work stop at clock-out?'],
    reference:icescr,article:['第 7 條第 d 款','Article 7(d)'],
    concept:['勞工有休息與休閒的權利，工作時間應有合理限制。檢查工時時要看實際工作安排。',
      'Workers have a right to rest, leisure and reasonable limits on working hours. A review should consider when work actually takes place.'],
    question:['店員每天打卡下班後，仍須盤點半小時。工時檢查要看哪些資料？',
      'Shop staff must count stock for half an hour every day after clocking out. What should a review of working time examine?'],
    choices:[
      ['只看打卡紀錄，因為每個人都用同一台機器','Use only clock records because everyone uses the same machine.',
        '打卡時間無法反映主管要求的後續工作。','The clock misses tasks still required by the supervisor.'],
      ['核對打卡、盤點指示和實際結束時間','Compare time records, stocktaking instructions and actual finishing times.',
        '把必要工作算進去，才能評估工時和休息是否合理。','Including required duties makes it possible to assess working hours and rest.']
    ],answer:1
  },
  indigenous:{
    title:['地圖上的傳統領域','Traditional lands on the map'],
    reference:undrip,article:['第 26 條、第 32 條第 2 項','Articles 26 and 32(2)'],
    concept:['宣言承認原住民族對傳統土地與資源的權利。國家在核准影響這些土地的計畫前，應透過族人自己的代表機構善意諮商，以取得自由、事先且知情的同意。',
      'The Declaration recognises Indigenous peoples’ rights to traditional lands and resources. Before approving projects affecting those lands, states should consult in good faith through the peoples’ own representative institutions to obtain free, prior and informed consent.'],
    question:['規劃道路時，部落地圖顯示路線經過傳統採集地。主管機關應怎麼做？',
      'An Indigenous community’s map shows a proposed road crossing a traditional gathering area. What should the agency do?'],
    choices:[
      ['核准前提供路線與替代方案，依族人代表機制諮商，尋求同意','Share the route and alternatives before approval and seek consent through the community’s representatives.',
        '族人有時間取得資訊、討論影響，也能自主表達是否同意。','This gives the community time to consider impacts and decide freely whether to consent.'],
      ['等工程核准，再舉辦施工說明會','Hold a briefing about construction after approval.',
        '核准後才通知，失去了事先諮商並影響路線的機會。','Waiting until approval removes the chance to influence the route beforehand.'],
      ['只向附近一位熟悉地形的居民徵詢','Ask one nearby resident who knows the terrain.',
        '地方知識很有價值，單一個人未必受部落授權代表族人。','Local knowledge matters, but an individual may lack a mandate to represent the community.']
    ],answer:0
  },
  housing:{
    title:['住得下，也住得安心嗎？','Is the home fit to live in?'],
    reference:icescr,article:['第 11 條第 1 項','Article 11(1)'],
    concept:['適足生活水準包括適足住房。評估住所時，還要看房屋能否保障基本生活與安全。',
      'An adequate standard of living includes adequate housing. Assess whether a dwelling supports basic daily needs and protects its occupants.'],
    question:['一戶人家租到便宜的房子，但屋頂漏水，雨水會流到插座旁。哪項查核最迫切？',
      'A family rents an inexpensive home. Rain leaks through the roof near electrical outlets. Which check is most urgent?'],
    choices:[
      ['比較同一條街的平均租金','Compare average rents on the street.',
        '負擔能力很重要，租金卻看不出漏水和用電危險。','Affordability matters, but rent figures cannot reveal water and electrical hazards.'],
      ['核對租期和續租條款','Review the lease term and renewal options.',
        '租期關係到居住安定，但漏水已構成眼前的安全疑慮。','Lease terms matter for housing stability, but the leak poses an immediate safety concern.'],
      ['請專業人員評估漏水與用電風險，安排安全措施','Have a professional assess water and electrical hazards and arrange protection.',
        '漏水可能直接危及住戶，應優先處理危險，確認整修期間能安全居住。','The leak may endanger residents. Address the risk and check that the family has safe accommodation during repairs.']
    ],answer:2
  },
  health:{
    title:['同意書該問誰？','Whose consent matters?'],
    reference:crpd,article:['第 25 條第 d 款','Article 25(d)'],
    concept:['身心障礙者有權獲得同等品質的醫療照護。醫護人員應讓病人了解選項，再由本人自由決定是否同意。',
      'People with disabilities have a right to the same quality of care as others. Health professionals should explain the options so patients can give or withhold consent freely.'],
    question:['一位成年聾人來醫院安排非緊急檢查，希望用手語了解風險。醫護人員該怎麼做？',
      'A Deaf adult at the hospital asks to discuss the risks of a planned, non-urgent test in sign language. What should staff do?'],
    choices:[
      ['請同行的家人代為決定','Ask the accompanying relative to decide.',
        '家人可以在病人同意下協助溝通。聽不見不影響本人作決定的權利。','Family can support communication if invited. Hearing loss does not take away the patient’s right to decide.'],
      ['先請病人簽名，檢查當天再安排手語通譯','Get a signature now and arrange an interpreter for the day of the test.',
        '簽名前就應有機會了解檢查的目的、風險和其他選擇。','The patient needs a chance to understand the purpose, risks and alternatives before signing.'],
      ['安排手語通譯，向本人說明並留時間提問和決定','Arrange a sign language interpreter, explain the options to the patient and allow time for questions and a decision.',
        '病人能用熟悉的語言取得資訊，也可以拒絕或要求更多說明。','The patient can understand the information in a familiar language and can decline or ask for more details.']
    ],answer:2
  },
  emergency:{
    title:['警報響了，大家都知道嗎？','Who receives the alarm?'],
    reference:crpd,article:['第 9 條第 1 項第 b 款、第 11 條','Articles 9(1)(b) and 11'],
    concept:['緊急服務和資訊應讓身心障礙者也能使用。遇到天災等危險情況，政府須採取必要措施保障身心障礙者的安全。',
      'Emergency services and information must be accessible. When a disaster puts people at risk, governments must take the measures needed to protect people with disabilities.'],
    question:['消防局演練淹水撤離。有人聽不到廣播，有人無法走樓梯。下次演練該測試什麼？',
      'During a flood drill, some residents miss the loudspeaker announcement and others cannot use stairs. What should the fire station test next?'],
    choices:[
      ['同步發出聲音、燈號與文字警示，和居民走一遍無障礙撤離路線','Send audio, visual and text alerts together and test an accessible evacuation route with residents.',
        '實際演練才能確認居民收到警示、知道往哪裡走，也能安全抵達避難處。','A drill can verify that residents receive the warning, know where to go and can reach safety.'],
      ['提高廣播音量，在樓梯旁增設指示牌','Raise the volume and add signs by the stairs.',
        '音量再大仍可能有人收不到警示。指示牌也無法讓輪椅通過階梯。','A louder warning can still go unheard. Signs alone do not make stairs accessible to wheelchair users.']
    ],answer:0
  },
  flight:{
    title:['登機門換了，怎麼找路？','Finding a new boarding gate'],
    reference:crpd,article:['第 9 條第 2 項第 d、e 款','Article 9(2)(d)–(e)'],
    concept:['航空站等公共設施應提供點字和容易理解的標示，也應提供引導、報讀等人員協助，方便身心障礙者通行。',
      'Public facilities such as airport terminals should provide signs in Braille and easy-to-understand formats, along with assistance from guides and readers.'],
    question:['一位盲人旅客的航班臨時更換登機門。旅客請服務台協助找路，站務人員可以怎麼做？',
      'A blind passenger’s flight changes gates at short notice. The passenger asks for directions at the information desk. How can staff help?'],
    choices:[
      ['在螢幕放大新登機門的號碼，指向航廈地圖','Enlarge the new gate number on screen and point to the terminal map.',
        '放大字體對部分旅客有用，這位旅客仍需要能聽到或觸讀的資訊。','Large print helps some travellers. This passenger still needs information they can hear or read by touch.'],
      ['讀出最新登機資訊，詢問旅客偏好的方式並按需要引導','Read out the updated details, ask how the passenger prefers to navigate and offer guidance as needed.',
        '先確認旅客需要的協助，讓本人選擇聽取路線說明或由人員陪同。','The passenger can choose spoken directions or a guide to accompany them to the new gate.']
    ],answer:1
  },
  environment:{
    title:['風場要評估哪些影響？','Which wind farm impacts matter?'],
    reference:eia,article:['第 10 條','Article 10'],
    concept:['在台灣，進入第二階段環評的開發案，主管機關應在公開說明會後邀集居民代表、團體、專家及相關機關等，一起界定評估範疇。',
      'In Taiwan’s second-stage environmental impact assessment, the competent authority must bring together local resident representatives, groups, experts and relevant agencies after the public meeting to define the assessment scope.'],
    question:['一座風場進入第二階段環評。當地漁民擔心漁場受影響，哪個時機可參與決定調查項目？',
      'A wind farm enters second-stage assessment. Local fishers are concerned about fishing grounds. When can they help shape the studies?'],
    choices:[
      ['等所有調查報告完成，再寄出施工通知','Wait for all studies to finish and send a construction notice.',
        '調查都做完才通知，已錯過一起決定調查項目與方法的階段。','Once the studies are complete, the opportunity to shape their scope and methods has passed.'],
      ['公開說明會後，在界定範疇時由居民代表提出漁場調查建議','Have resident representatives propose a fishing grounds study during scoping after the public meeting.',
        '這個階段會確認可行替代方案，也能討論調查項目和評估方法。','Scoping identifies feasible alternatives and determines which impacts and methods the assessment should cover.']
    ],answer:1
  }
};

export function fieldLesson(id,english=false){
  if(!Object.hasOwn(lessons,id))return null;
  const {title,reference,article,concept,question,choices,answer}=lessons[id];
  const i=english?1:0;
  const source=english ? reference[1]+', '+article[1] : '《'+reference[0]+'》'+article[0];
  return {title:title[i],source,url:reference[2+i]??reference[2],concept:concept[i],
    question:question[i],choices:choices.map(row=>({text:row[i],why:row[2+i]})),answer};
}

const roomLessons={
  campus:'soochow',school:'education',hospital:'health',police:'justice',fire:'emergency',airport:'flight',
  office:'gender',market:'labor',tower:'labor','souvenir-shop':'labor','village-store':'labor',
  villa:'housing','villa-east':'housing'
};

export function roomLesson(id){
  if(/^red-tile-home-(?:[1-9]|10)$/.test(id))return 'housing';
  return Object.hasOwn(roomLessons,id)?roomLessons[id]:null;
}
