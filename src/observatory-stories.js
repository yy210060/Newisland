// The date is that of the lead source, never the time the visitor arrived.
// A pin locates the region illustrated by the model, not an individual or incident.
const treaties='https://www.ohchr.org/en/instruments-mechanisms/instruments/';
const civil=treaties+'international-covenant-civil-and-political-rights';
const social=treaties+'international-covenant-economic-social-and-cultural-rights';

export const stories=[
  {
    id:'hk',lat:22.30,lon:114.17,category:'freedom',date:'2026-02-09',
    zh:{
      name:'香港',title:'黎智英案與新聞自由',
      lead:'2026 年 2 月 9 日，香港高等法院原訟法庭判處《蘋果日報》創辦人黎智英監禁 20 年。案件涉及兩項串謀勾結外國或境外勢力危害國家安全，以及一項串謀刊印、發布煽動刊物等罪。12 月 24 日，中央社報導美國國務院呼籲港府基於人道理由釋放黎智英。',
      context:'香港特區政府表示，黎智英曾要求外國制裁中國與香港，危害國家安全。聯合國人權事務高級專員則認為，判決將受保障的表達行為入罪，呼籲撤銷判決並釋放黎智英。',
      rights:'《公民與政治權利國際公約》第 19 條保障跨境尋求、接收及傳遞資訊的自由。以國家安全為由限制表達，須有法律依據，且限制必須確有必要。',
      question:'若報社與海外人士的聯絡成為證據，讀者還需要知道哪些事，才能判斷這些聯絡與具體危害的關係？',
      action:'對讀 2 月 9 日港府與聯合國人權高專的聲明。先圈出雙方都確認的事實，再各找一個需要更多證據才能判斷的主張。',
      scene:'山巒前是維多利亞港的高樓天際線，紅帆船和天星小輪穿梭其間。'
    },
    en:{
      name:'Hong Kong',title:'Jimmy Lai and press freedom',
      lead:'On 9 February 2026, Hong Kong’s Court of First Instance sentenced Apple Daily founder Jimmy Lai to 20 years in prison on two counts of conspiracy to collude with foreign forces and one of conspiracy to publish seditious material. On 24 December, CNA reported that the US State Department had called for his release on humanitarian grounds.',
      context:'The Hong Kong government said Lai’s requests for foreign sanctions against China and Hong Kong endangered national security. The UN High Commissioner for Human Rights said the verdict criminalised protected expression and called for it to be overturned and Lai released.',
      rights:'Article 19 of the International Covenant on Civil and Political Rights protects the freedom to seek, receive and share information across borders. Restrictions for national security must be set out in law and necessary for that purpose.',
      question:'If a newspaper’s overseas contacts are cited as evidence, what would you need to know to assess their connection to a specific harm?',
      action:'Read the statements by the Hong Kong government and the UN High Commissioner on 9 February. Mark the facts they agree on, then find a claim in each that you would need more evidence to assess.',
      scene:'Towers rise against the hills along Victoria Harbour. A red-sailed boat and a Star Ferry cross the water.'
    },
    sources:[
      {label:'香港特區政府 · 2026-02-09 · 中文',url:'https://www.info.gov.hk/gia/general/202602/09/P2026020900363.htm'},
      {label:'聯合國人權高專 · UN Human Rights Chief · 2026-02-09',url:'https://www.ohchr.org/en/press-releases/2026/02/hong-kong-sar-turk-urges-release-jimmy-lai-following-imposition-20-year'},
      {label:'HKSAR Government · 2026-02-09 · English',url:'https://www.info.gov.hk/gia/general/202602/09/P2026020900400p.htm'},
      {label:'中央社 · CNA · 2026-12-24 · 後續報導 / Follow-up',url:'https://www.cna.com.tw/news/aopl/202612240117.aspx'},
      {label:'公民與政治權利國際公約 · ICCPR, art. 19',url:civil}
    ]
  },
  {
    id:'kr',lat:37.53,lon:126.91,category:'freedom',date:'2025-04-04',
    zh:{
      name:'南韓',title:'戒嚴之夜，誰能讓國會開會？',
      lead:'2024 年 12 月 4 日凌晨，南韓國會在場的 190 名議員一致通過要求解除戒嚴的決議。時任總統尹錫悅接受要求。2025 年 4 月 4 日，憲法法院裁定彈劾成立，將他免職。',
      context:'尹錫悅主張，在野黨推動彈劾和刪減預算造成重大危機。憲法法院認為，當時並未達到宣布緊急戒嚴的條件，軍警限制議員進入國會也妨礙了國會行使職權。',
      rights:'南韓憲法第 77 條第 5 項規定，國會經全體議員過半數表決要求解嚴，總統就須解除戒嚴。議員能否到場表決，關係選民的聲音能否進入決策。',
      question:'如果負責監督緊急命令的人無法進入議場，制度還能怎樣運作？',
      action:'畫出宣布戒嚴、國會表決、解除戒嚴和彈劾裁判的順序，在每一步旁寫下有權作決定的機關。',
      scene:'河畔的國會大廈有一座綠色圓頂，前方是一片開闊的廣場。'
    },
    en:{
      name:'South Korea',title:'Could lawmakers reach the chamber?',
      lead:'Early on 4 December 2024, all 190 lawmakers present in South Korea’s National Assembly voted to demand an end to martial law. President Yoon Suk Yeol accepted the demand. On 4 April 2025, the Constitutional Court upheld his impeachment and removed him from office.',
      context:'Yoon argued that opposition efforts to impeach officials and cut spending had created a crisis. The court found that the conditions for emergency martial law had not been met and that troops and police restricting access obstructed the Assembly.',
      rights:'Under Article 77(5) of South Korea’s Constitution, the president must lift martial law if a majority of all Assembly members demand it. Access to the chamber matters to the people they represent.',
      question:'What happens to oversight of an emergency order if the people who can challenge it cannot reach the chamber?',
      action:'Draw a timeline of the declaration, the vote, the lifting of martial law and the impeachment ruling. Identify who made each decision.',
      scene:'A broad plaza opens in front of the green dome of the National Assembly by the river.'
    },
    sources:[
      {label:'南韓憲法法院 · Constitutional Court · 2024Hun-Na8 · 2025-04-04',url:'https://english.ccourt.go.kr/site/eng/ex/bbs/List.do?cbIdx=1143&searchBcIdx=4258448'},
      {label:'南韓政府網 · Korea.net · 2024-12-04',url:'https://www.korea.net/NewsFocus/policies/view?articleId=262768&koreanId=262745'}
    ]
  },
  {
    id:'ua',lat:50.45,lon:30.52,category:'conflict',date:'2026-02-13',
    zh:{
      name:'烏克蘭',title:'停電後，誰走得出公寓？',
      lead:'聯合國烏克蘭人權監測團在 2026 年 2 月報告，俄軍於 1 月多次攻擊烏克蘭能源設施。基輔兩座熱電廠反覆受襲，數千棟大樓的暖氣中斷。',
      context:'停電也會讓電梯停擺。監測團記錄到，部分行動不便的居民因此受困家中。即使社區設有取暖點，能不能抵達仍是一個問題。',
      rights:'《經濟社會文化權利國際公約》第 11 條保障適足生活水準，包括適足住房。冬天的室溫與能否安全進出，都是檢視居住條件的起點。',
      question:'如果取暖點在車站，住在九樓、需要輪椅的居民要怎樣抵達？',
      action:'試著畫一條從家門到取暖點的路線，圈出停電後無法使用的設施，再擬一個讓援助到家的方案。',
      scene:'基輔車站的高拱門後方連著月台與列車，是討論交通可及性的示意場景。'
    },
    en:{
      name:'Ukraine',title:'When the lifts stop, who can leave?',
      lead:'In February 2026, the UN Human Rights Monitoring Mission in Ukraine reported repeated Russian attacks on energy facilities in January. Strikes on two heat and power plants in Kyiv interrupted heating in thousands of buildings.',
      context:'Power cuts also stopped lifts. Monitors documented how some people with limited mobility were confined to their homes. Even if a neighbourhood has a warming centre, reaching it can be a separate challenge.',
      rights:'Article 11 of the International Covenant on Economic, Social and Cultural Rights protects an adequate standard of living, including housing. Warmth in winter and safe access are two ways to assess a home.',
      question:'If a warming centre were at a station, how could a wheelchair user living on the ninth floor get there?',
      action:'Trace the route from the front door to the centre. Mark what stops working in a blackout, then design a way to take help to the resident.',
      scene:'A tall arch at Kyiv station leads to a platform and a train. The miniature illustrates a question about access.'
    },
    sources:[
      {label:'聯合國烏克蘭人權監測團 · HRMMU · 2026-02-13',url:'https://ukraine.ohchr.org/en/Energy-attacks-amid-an-unusually-harsh-winter-are-exposing-Ukraine-s-civilians-to-extreme-hardship-UN-human-rights-monitors-say'},
      {label:'經濟社會文化權利國際公約 · ICESCR, art. 11',url:social}
    ]
  },
  {
    id:'ps',lat:31.50,lon:34.47,category:'conflict',date:'2026-11-09',
    zh:{
      name:'巴勒斯坦',title:'加薩雨季，帳篷之外的需要',
      lead:'2026 年 11 月 9 日，聯合國兒童基金會通報，加薩多處流離失所家庭的住處遭大雨淹沒。加薩市一座滯洪池的六台抽水機中，當時僅有兩台運作。',
      context:'兒基會與夥伴發放防水布、保暖衣物和衛生用品，也協助疏通排水設施。兒基會指出，供水、排污系統受損的風險仍在，家庭需要更安全的住所。',
      rights:'《兒童權利公約》第 24 條要求保障兒童健康，包括提供清潔飲用水。第 27 條保障兒童發展所需的生活水準，並提及住房協助。',
      question:'大雨過後，怎樣的供水站能讓住在安置區邊緣的家庭也安全取水？',
      action:'在紙上標出帳篷、飲水點和排水溝。試著避開積水區，畫出一條幼童與照顧者都能走的取水路線。',
      scene:'加薩安置區的示意模型裡，救援帳篷旁設有供水站和物資堆放區。'
    },
    en:{
      name:'Palestine',title:'Beyond a tent in Gaza’s rainy season',
      lead:'On 9 November 2026, UNICEF reported that heavy rain had flooded shelters for displaced families in Gaza. At one stormwater basin in Gaza City, just two of the six pumps were working.',
      context:'UNICEF and its partners distributed tarpaulins, winter clothes and hygiene supplies and cleared drains. The agency warned that damaged water and sanitation systems remained dangerous and families needed safer shelter.',
      rights:'Article 24 of the Convention on the Rights of the Child protects children’s health, including access to clean drinking water. Article 27 covers living conditions for development and assistance with housing.',
      question:'How could a water point serve families on the edge of a displacement site safely after heavy rain?',
      action:'Sketch the tents, drinking water and drains. Draw a route a young child and caregiver could take to collect water while avoiding flooded ground.',
      scene:'The model of a displacement site in Gaza shows relief tents, a water point and a supply area.'
    },
    sources:[
      {label:'聯合國兒童基金會 · UNICEF · 2026-11-09',url:'https://www.unicef.org/press-releases/three-children-killed-heavy-rains-batter-displaced-families-gaza-unicef'},
      {label:'兒童權利公約 · CRC, arts. 24, 27',url:'https://www.unicef.org/child-rights-convention/convention-text'}
    ]
  },
  {
    id:'ir',lat:35.70,lon:51.39,category:'gender',date:'2026-03-19',
    zh:{
      name:'伊朗',title:'頭巾規定如何影響日常生活？',
      lead:'聯合國伊朗獨立國際事實調查團在 2026 年 3 月報告，2025 年 6 月至 10 月間，伊朗當局關閉至少 50 處營業場所，包括咖啡店和餐廳，原因是它們曾接待未遵守強制頭巾規定的女性。',
      context:'調查團記錄了部分官員把拒戴頭巾視為安全威脅的說法。調查團認為，強制規定及其執行方式對女性與女孩造成歧視。',
      rights:'《公民與政治權利國際公約》第 26 條要求法律平等保護所有人，禁止基於性別等理由的歧視。討論服裝自主時，也應尊重自願戴頭巾的選擇。',
      question:'當店家可能因顧客的穿著而受罰，誰會在進門前就被排除？',
      action:'寫下一條你認為公平的公共空間使用規則。分別從選擇戴頭巾和不戴頭巾的立場，看看這條規則會帶來哪些影響。',
      scene:'德黑蘭大學入口的曲線拱門通往校園，象徵進入公共空間的機會。'
    },
    en:{
      name:'Iran',title:'How do hijab rules shape daily life?',
      lead:'In March 2026, the UN’s independent fact-finding mission on Iran reported that authorities had closed at least 50 establishments, including cafés and restaurants, between June and October 2025 for serving women who did not comply with mandatory hijab rules.',
      context:'The mission documented statements by officials treating refusal to wear a hijab as a security threat. It found that the mandatory rules and their enforcement discriminated against women and girls.',
      rights:'Article 26 of the International Covenant on Civil and Political Rights requires equal protection under the law and prohibits discrimination, including on grounds of sex. Freedom of dress also means respecting a choice to wear a hijab.',
      question:'If businesses face penalties for their customers’ clothing, who might be turned away at the door?',
      action:'Draft a fair rule for entering a public space. Test it from the perspectives of people who choose to wear a hijab and people who choose not to.',
      scene:'Curving arches mark the entrance to the University of Tehran, a symbol of access to shared spaces.'
    },
    sources:[
      {label:'聯合國伊朗事實調查團 · A/HRC/61/60, §§107–115 · 2026-03-19 · PDF',url:'https://digitallibrary.un.org/record/4119520/files/A_HRC_61_60-EN.pdf'},
      {label:'公民與政治權利國際公約 · ICCPR, art. 26',url:civil}
    ]
  },
  {
    id:'mm',lat:16.84,lon:96.16,category:'freedom',date:'2026-08-03',
    zh:{
      name:'緬甸',title:'投票數字裡少了誰？',
      lead:'聯合國秘書長 2026 年 8 月的報告記載，緬甸軍方在 2025 年 12 月至 2026 年 1 月分三階段舉行選舉，投票範圍涵蓋全國 330 個鎮區中的 263 個。',
      context:'當局公布有 57 個政黨參選。報告指出，僅 9 個政黨在全國範圍競選，部分主要政黨已被取消登記，包括羅興亞人在內的流離失所社群也多遭排除。',
      rights:'《世界人權宣言》第 21 條提出，人民的意志應透過定期、真正、普遍且平等的選舉來表達，投票程序要保障選民自由選擇。',
      question:'只看投票率，能否知道離鄉避難的人有沒有機會參與？',
      action:'為一則選舉報導補上三個查核問題，分別詢問誰能登記、哪些地方能投票、有哪些候選人可選。',
      scene:'仰光的金色佛塔尖頂高出紅瓦寺院，作為認識緬甸的城市地標。'
    },
    en:{
      name:'Myanmar',title:'Who is missing from the vote?',
      lead:'The UN Secretary-General’s August 2026 report records that Myanmar’s military held elections in three phases from December 2025 to January 2026. Voting covered 263 of the country’s 330 townships.',
      context:'Authorities reported that 57 parties participated. The report notes that only nine contested seats nationwide, several major parties had been deregistered and displaced communities, including Rohingya, were largely excluded.',
      rights:'Article 21 of the Universal Declaration of Human Rights calls for genuine, periodic elections with universal and equal voting rights and procedures that protect free choice.',
      question:'Can turnout alone tell us whether people forced to leave home had an opportunity to vote?',
      action:'Add three questions to an election story. Ask who could register, where voting was possible and which candidates people could choose.',
      scene:'A golden pagoda spire towers over red temple roofs in a miniature view of Yangon.'
    },
    sources:[
      {label:'聯合國秘書長報告 · A/81/302, §19 · 2026-08-03 · PDF',url:'https://iimm.un.org/sites/default/files/2026/09/SG%20report%202026%20Situation%20of%20human%20rights%20of%20Rohingya%20Muslims%20and%20other%20minorities%20in%20Myanmar%20English.pdf'},
      {label:'世界人權宣言 · UDHR, art. 21 · PDF',url:'https://india.un.org/sites/default/files/2023-11/UDHR%202017%20text%20English_print%20%281%29.pdf'}
    ]
  },
  {
    id:'jp',lat:35.68,lon:139.69,category:'labor',date:'2026-09-15',
    zh:{
      name:'日本',title:'技能實習生的工作安全',
      lead:'日本厚生勞動省於 2026 年 9 月公布，2025 年受檢的 13,148 家僱用外籍技能實習生的工作場所中，有 9,619 家違反勞動基準相關法令。最常見的問題是機械等設備的安全標準。',
      context:'厚生勞動省說明，勞檢會針對疑似違規的場所進行。這批受檢場所的違規比例，不能直接推算成全日本雇主的違規比例。',
      rights:'《經濟社會文化權利國際公約》第 7 條保障安全、衛生的工作條件。新進人員能否看懂警示、知道怎麼停機，是檢查工作安全的具體方法。',
      question:'若操作手冊只有日文，主管如何確認每位新進人員都懂得安全操作？',
      action:'找出一張機械警告標誌，試著用圖示和一句短句說明風險，再請同學說出遇到危險時該怎麼做。',
      scene:'工廠的鋸齒形屋頂上設有採光窗，旁邊是堆放貨櫃的作業區。'
    },
    en:{
      name:'Japan',title:'Safety for technical interns',
      lead:'In September 2026, Japan’s labour ministry reported labour standards violations at 9,619 of the 13,148 workplaces employing foreign technical interns inspected in 2025. The most frequent issue involved safety standards for machinery and equipment.',
      context:'The ministry says inspectors target sites where they suspect violations. The proportion in this group cannot be extrapolated to all employers in Japan.',
      rights:'Article 7 of the International Covenant on Economic, Social and Cultural Rights protects safe and healthy working conditions. A useful check is whether new workers can understand warnings and stop a machine safely.',
      question:'If the manual is only in Japanese, how can a supervisor check that every new worker knows how to operate the equipment safely?',
      action:'Choose a machine warning sign. Explain the risk with a picture and one short sentence, then ask a classmate what to do in danger.',
      scene:'Daylight enters through the factory’s sawtooth roof. Shipping containers stand in the yard next door.'
    },
    sources:[
      {label:'日本厚生勞動省 · MHLW · 2026-09-15 · 日本語',url:'https://www.mhlw.go.jp/stf/newpage_76095.html'},
      {label:'經濟社會文化權利國際公約 · ICESCR, art. 7',url:social}
    ]
  },
  {
    id:'tw',lat:25.04,lon:121.51,category:'environment',date:'2026-11-18',
    zh:{
      name:'臺灣',title:'誰能參與淨零轉型？',
      lead:'2026 年 11 月 18 日，臺灣環境部舉辦公正轉型線上論壇，邀請來自民間智庫、原住民族與青年的與談人，討論減碳計畫如何納入受影響社群的意見。',
      context:'與談人亞弼・達利主張，綠能計畫應尊重部落的知情同意，讓部落參與管理。吳仲凱建議在規劃初期就讓青年加入討論。這些是論壇中的建議，採行情形仍須追蹤。',
      rights:'《氣候變遷因應法》第 3 條第 11 款界定公正轉型，要求尊重人權和尊嚴勞動、諮詢受影響社群，並協助勞工、消費者和原住民族等穩定轉型。',
      question:'若綠能計畫已選好地點、簽好合約才辦說明會，居民還能改變哪些決定？',
      action:'替一項地方能源計畫排出諮詢時間表。寫出誰要參加、何時公開資料，以及誰負責答覆居民的意見。',
      scene:'紅白相間的總統府中央高塔面向廣場，象徵公共決策。論壇以線上方式舉行。'
    },
    en:{
      name:'Taiwan',title:'Who has a say in net zero?',
      lead:'On 18 November 2026, Taiwan’s Ministry of Environment held an online forum on a just transition. A researcher, an Indigenous panellist and a youth representative discussed how communities affected by emissions cuts could help shape plans.',
      context:'Yapit Tali called for informed consent and a role for Indigenous communities in managing green energy projects. The youth representative advocated involvement from the planning stage. These were proposals at the forum. Their implementation needs follow-up.',
      rights:'Article 3(11) of Taiwan’s Climate Change Response Act defines a just transition around human rights, decent work, consultation with affected communities and support for groups including workers, consumers and Indigenous peoples.',
      question:'If residents are invited to a meeting only after a site is chosen and contracts signed, which decisions can they still change?',
      action:'Plan a consultation for a local energy project. List who should attend, when information should be released and who will answer residents’ comments.',
      scene:'The red and white tower of the Presidential Office faces a plaza, symbolising public decisions. The forum took place online.'
    },
    sources:[
      {label:'臺灣環境部 · Ministry of Environment · 2026-11-18',url:'https://enews.moenv.gov.tw/moenv-news/zh-tw/News/14526'},
      {label:'氣候變遷因應法 · Climate Change Response Act, art. 3(11)',url:'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=O0020098'}
    ]
  }
];

export function localizedStories(english=false){
  return stories.map(({zh,en,...entry})=>({...entry,...(english?en:zh)}));
}
