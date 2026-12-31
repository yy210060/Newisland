import {escapeHtml as esc} from './ui.js';
import {textBlockAttributes} from './text-selection.js';

// Scenarios are design exercises. Outcomes are prompts for inspection, not
// claims about what any person did or what a court would decide.
const tasks={
  gender:[
    ['重畫夜行步道','Redesign a night path'],['先改善哪一段？','Which part would you change first?'],
    ['求助鈴','Call button','坐到長椅上，檢查能否看見並碰到求助鈴。再請走夜路的人指出仍不安心的地方。','From the bench, check that the call button is visible and within reach. Ask night walkers where they still feel unsafe.'],
    ['出口照明','Exit lights','沿燈光找出口，留意背光處。若只改善最亮的路段，哪些人的回家路仍然很暗？','Trace the exit lights and look for glare. Whose route home would still be dark?']],
  justice:[
    ['庭前準備','Prepare for a hearing'],['旁聽時要核對哪一項程序？','What would you check at a hearing?'],
    ['證詞來源','Testimony','畫一條線連起陳述者和被指述的人。找出辯方何時有機會質問陳述者。','Connect the speaker and the person implicated. Where could the defence question the speaker?'],
    ['補強證據','Other evidence','把自白遮住。剩下的資料能否獨立支持指控？列出一項仍須核對的細節。','Cover the confession. What independent support remains? Identify one detail that still needs checking.']],
  migration:[
    ['設計轉雇說明會','Plan a job transfer briefing'],['先準備哪項資訊？','Which information would you prepare first?'],
    ['可選的工作','Job options','把工資、工時、住宿與費用並排。哪些欄位需要請當事人用熟悉的語言再確認？','Compare pay, hours, lodging and fees. What should workers be able to confirm in their own language?'],
    ['表達意願','Expressing a choice','在服務站找一處可以私下談話的位置。若通譯由雇主安排，還能向誰求助？','Find a private space in the service centre. Who could help if the employer supplies the interpreter?']],
  disability:[
    ['測試完整旅程','Audit a journey'],['從哪個環節開始？','Where would you start?'],
    ['訂票','Booking','查找無障礙席位與設備狀態。訂到票的人如何在出門前確認轉乘站也能使用？','Check seats and equipment status. How could someone confirm an accessible transfer before leaving?'],
    ['上車','Boarding','沿著導盲磚到車門，檢查坡板前的迴轉空間。若下一站沒有同樣的出口，旅程能完成嗎？','Follow the tactile path to the door and check turning space. Can the trip be completed if the next stop lacks an accessible exit?']],
  children:[
    ['召開學生會議','Hold a student meeting'],['討論校規時，怎麼讓學生發言？','How should pupils be heard on school rules?'],
    ['匿名提案','Anonymous ideas','為不敢在台上說話的同學留一個入口。設計一種公開回應提案又不公布姓名的方法。','Include pupils who prefer not to speak in public. Design a way to answer proposals without naming authors.'],
    ['公開討論','Open meeting','先請學生訂議程。會後如何讓不同意結論的學生知道理由與後續反映管道？','Invite students to set the agenda. How will dissenting pupils find the reasons and routes for review?']],
  expression:[
    ['新聞編輯桌','News desk'],['編輯在公共場所拍攝的影像。你先檢查什麼？','Review footage shot in a public place. What would you check first?'],
    ['公共利益','Public interest','寫一句話說明報導要揭露的公共問題。拿掉可辨識的臉孔後，報導還成立嗎？','State the public issue in one sentence. Does the story still work without identifiable faces?'],
    ['採訪方式','Reporting methods','列出直接訪問與跟拍各能取得的資料。哪些資料可用干擾更小的方法取得？','Compare an interview with following someone. What information could be obtained less intrusively?']],
  labor:[
    ['安排夜班','Plan a night shift'],['排班前先看哪張表？','Which list would you examine first?'],
    ['意願表','Preferences','去掉性別欄，讓每個人填寫可工作時段。誰需要照顧家人或仰賴末班車？','Remove the gender field and ask for availability. Who relies on the last bus or cares for family?'],
    ['安全清單','Safety checklist','把照明、休息、返家交通逐項列出。哪些保障應適用於所有夜班工作者？','List lighting, breaks and travel home. Which protections should apply to everyone on nights?']],
  indigenous:[
    ['共議土地地圖','Map land together'],['討論前，先決定資料如何被使用。','Decide how information may be used before mapping.'],
    ['誰來標記','Who maps?','邀請部落依自己的程序決定代表。行政邊界與傳統使用範圍不一致時，如何保留兩種說法？','Ask the community to choose its representatives. How could the map show both administrative and customary boundaries?'],
    ['公開範圍','What is public?','先移除敏感地點座標，再確認哪些名稱可以公開、誰能要求更正或撤下。','Omit sensitive coordinates. Confirm which names can be published and who can request a correction or removal.']],
  housing:[
    ['檢查都更通知','Review a renewal notice'],['以哪種居住身分閱讀？','Whose perspective would you take?'],
    ['租屋人','Tenant','找出搬遷期限、過渡居所與求助窗口。哪些問題要另查租約和現行規定？','Look for moving dates, temporary housing and contacts. What still depends on the lease and current law?'],
    ['所有權人','Owner','標出閱覽計畫、陳述意見、收到決定的時間。在哪一步還能提出不同方案？','Mark when plans can be read, comments submitted and decisions received. When could a different plan be proposed?']],
  environment:[
    ['檢視減碳提案','Review a climate proposal'],['先讀哪一份評估？','Which assessment comes first?'],
    ['減量成效','Emissions','將預期減量與實際量測分欄。若只有目標年份，還需要哪些基準資料？','Separate projected and measured cuts. What baseline is missing if only a target year is given?'],
    ['轉型成本','Transition costs','分別列出工作者、居民與事業單位可能承擔的成本。誰應在決策前參與討論？','List potential costs to workers, residents and firms. Who should be heard before decisions are made?']]
};

export function lab(id,en,plain=false){
  const task=tasks[id];
  if(!task)return '';
  const pick=pair=>esc(pair[+en]);
  const [title,q,...choices]=task;
  const label=en?'Design exercise':'本站生活練習';
  if(plain)return '<h3 '+textBlockAttributes+'>'+label+' · '+pick(title)+'</h3><p '+textBlockAttributes+'>'+pick(q)+'</p>'+
    choices.map(c=>'<p '+textBlockAttributes+'><strong>'+pick(c)+'</strong>　'+pick(c.slice(2))+'</p>').join('');
  return `<details class="case-lens lab"><summary>${label} · ${pick(title)}</summary>
    <p>${pick(q)}</p>
    <div class="lab-options" role="group" aria-label="${pick(title)}">${choices.map(c=>`<button type="button" class="button secondary" aria-pressed="false" data-perspective="${pick(c.slice(2))}">${pick(c)}</button>`).join('')}</div>
    <div role="status" class="lab-result"></div></details>`;
}
