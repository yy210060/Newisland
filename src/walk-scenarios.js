// Short role-play exercises. Keep the practical consequences separate from
// the statutory rule, and never grade, time or store a visitor's choices.
const disabilityAct=['D0050046','身心障礙者權益保障法','People with Disabilities Rights Protection Act'];
const cases={
  bus:{
    title:['公車站的替代班次','An accessible replacement bus'],
    law:disabilityAct,article:53,
    principle:['客運業者應規劃適當路線、班次和車輛，提供無障礙運輸服務。','Carriers must plan suitable routes, schedules and vehicles to provide accessible transport.'],
    turns:[
      [
        ['你負責調度。早班公車的坡板故障了。一位使用輪椅的乘客要趕去上班。','You dispatch buses. The morning bus ramp has failed. A wheelchair user needs to get to work.'],
        ['請乘客在原站等下一班','Ask the passenger to wait for the next bus.',
          '下一班不一定有可用的坡板。乘客不知道還要等多久，也很難安排轉乘。','The next bus may not have a working ramp. The passenger cannot plan the wait or a connection.'],
        ['確認可用車輛和到站時間，讓乘客選擇','Check available buses and arrival times. Offer a choice.',
          '乘客可以比較等待時間和轉乘路線。若都趕不上，調度員也能及早另作安排。','The passenger can compare waits and connections. Dispatch can look for another option if neither works.']
      ],[
        ['修好坡板後，你想怎麼降低下次延誤的風險？','The ramp is fixed. How could you reduce future delays?'],
        ['出車前試用坡板，備妥替代班次資訊','Test the ramp before departure and prepare backup schedules.',
          '車輛出站前就能發現異常，站務員也知道可以調哪一班支援。','Staff can detect faults before departure and know which service could help.'],
        ['只更新車身的無障礙標誌','Update the accessibility symbol on the bus.',
          '標誌能讓人辨認車輛。若缺少實際測試，乘客可能到車門口才發現無法上車。','A sign identifies the vehicle. Without a test, a passenger might discover the fault only at the door.']
      ]
    ]
  },
  classroom:{
    title:['班會裡的安靜同學','A quiet voice in class'],
    law:['D0050001','兒童及少年福利與權益保障法','Child and Juvenile Welfare and Rights Protection Act'],article:5,
    principle:['處理兒少事務應優先考量兒少的最佳利益，依心智成熟程度權衡他們的意見。','Decisions about children should prioritise their best interests and weigh their views according to maturity.'],
    turns:[
      [
        ['你主持國小班會，要決定午休能否在教室練合唱。有人想說話，卻怕同學笑。','You chair a primary school meeting about choir practice in class at lunchtime. Some classmates fear being laughed at.'],
        ['先收匿名意見，也讓人自願發言','Invite anonymous notes and volunteers to speak.',
          '一張紙條提到有人需要安靜休息。這個需要能進入討論，寫的人也能保有隱私。','A note mentions the need for quiet rest. The class can discuss it without identifying the writer.'],
        ['先舉手表決，贊成的多就散會','Vote by a show of hands and finish if most agree.',
          '很快就能計票，卻看不出沉默的人是否擔心噪音，或只是不敢舉手。','The count is quick. It tells you little about noise concerns or why some hands stayed down.']
      ],[
        ['有人建議改去音樂教室。班會後怎麼讓大家知道意見有被考慮？','Someone suggests the music room. How can the class see how their views were considered?'],
        ['公告最後的場地名稱','Post the chosen venue.',
          '大家知道去哪裡，但提議的人無從得知，練唱和休息的需要如何被衡量。','The location is clear. Students still cannot tell how rehearsal and rest were weighed.'],
        ['說明場地取捨，試行一週再聽回饋','Explain the trade-offs and review the plan in a week.',
          '如果換教室後仍有人無法休息，下次討論就能用實際經驗再調整。','If someone still cannot rest, the class can revise the plan using their experience.']
      ]
    ]
  },
  court:{
    title:['法院外的第一則快訊','A headline outside court'],
    law:['C0010001','刑事訴訟法','Code of Criminal Procedure'],article:154,
    principle:['被告未經審判證明有罪確定前，推定為無罪。犯罪事實要有證據才能認定。','An accused person is presumed innocent until a final conviction at trial. Findings of criminal conduct require evidence.'],
    turns:[
      [
        ['你是校刊編輯。檢方剛起訴一件竊盜案，法院尚未審理。你選哪個標題？','You edit a student paper. Prosecutors have filed theft charges. The trial has yet to begin. Pick a headline.'],
        ['「檢方提起竊盜公訴，案件待審」','“Theft charge filed, trial pending”',
          '讀者知道誰提出指控，也能分辨目前的程序和法院最後的判斷。','Readers know who made the allegation and that the case is still to be decided.'],
        ['「小偷落網，等待判刑」','“Thief caught, awaiting sentence”',
          '「小偷」把指控寫成定論。即使日後獲判無罪，舊標題仍可能影響當事人。','Calling someone a thief treats an allegation as a finding. The headline may linger even after an acquittal.']
      ],[
        ['網路流傳一段剪過的影片，畫面看不到物品的主人。你怎麼跟進？','An edited clip circulates online. It does not show who owns the object. What do you publish?'],
        ['用留言區的投票推論案情','Use a comment poll to infer what happened.',
          '投票能顯示看法，卻補不上缺少的畫面，也不能替代法院查證。','A poll measures opinion. It cannot restore missing footage or replace the court’s examination of evidence.'],
        ['核對來源，說明畫面能證明和不能證明的事','Verify the source and explain the limits of the footage.',
          '讀者能辨認已知事實和推測，也知道影片仍有需要釐清的地方。','Readers can distinguish observations from assumptions and see which questions remain open.']
      ]
    ]
  },
  housing:{
    title:['租屋的修繕約定','Repairs in a rented home'],
    law:['D0060125','租賃住宅市場發展及管理條例','Rental Housing Market Development and Regulation Act'],article:8,
    principle:['房東須維持房屋合於約定居住使用。簽約前應說明負責修繕的項目、範圍和聯絡方式。','Landlords must keep the home fit for the agreed residential use. Before signing, they must explain which repairs they cover and how to contact them.'],
    turns:[
      [
        ['你要租一間公寓。房東說「有事找我」，但契約沒有說誰負責修繕。','You are renting a flat. The landlord says “Just call me”, but the lease says nothing about repairs.'],
        ['先記下租金，壞了再問','Record the rent and ask when something breaks.',
          '以後遇到故障，雙方可能對維修範圍各有理解，報修時還得先找聯絡人。','You may disagree later about what is covered and lose time finding the right contact.'],
        ['先問清楚修繕範圍和報修方式，留下紀錄','Clarify repair duties and contacts. Keep a record.',
          '雙方確認供水設備由房東負責，也留好報修電話。遇到故障就有依據。','You confirm that the landlord covers water equipment and save the repair number. Both sides can refer to the agreement.']
      ],[
        ['入住後水泵故障。房東確認由他負責，你接著會怎麼做？','After you move in, the water pump fails. The landlord accepts responsibility. What next?'],
        ['告知故障情況，訂出合理修繕期限並留存通知','Report the fault, set a reasonable deadline and keep a copy.',
          '若房東逾期仍未修，這些紀錄有助說明過程，作為後續自行修繕、請求費用的依據。','If the landlord misses the deadline, records can support arranging repairs and seeking reimbursement.'],
        ['立刻停付全部租金','Immediately stop paying all rent.',
          '停付全部租金可能另生欠租爭議。條文對自行修繕及扣除費用設有條件。','Withholding all rent may create a separate arrears dispute. The law sets conditions for deducting repair costs.']
      ]
    ]
  },
  fishing:{
    title:['漁港卸魚時的警告','A warning at the fishing port'],
    law:['N0060001','職業安全衛生法','Occupational Safety and Health Act'],article:18,
    principle:['工作場所可能立即發生危險時，雇主或負責人應立即停工並讓勞工退避。勞工在不危及他人下也可自行停工退避，並應立即向直屬主管報告。','If danger is imminent, employers or site managers must stop work and move workers to safety. Workers may stop and withdraw without endangering others and must immediately report to their supervisor.'],
    turns:[
      [
        ['你是受僱在臺灣漁港岸上卸貨的漁工。吊索正在斷裂，吊掛的魚箱可能立刻掉下來。','You work on shore unloading fish at a port in Taiwan. A lifting cable is fraying. A suspended crate could fall at any moment.'],
        ['留在魚箱旁，等主管過來','Wait beside the crate for the supervisor.',
          '箱子可能在主管抵達前掉落。你和附近同事仍暴露在危險中。','The crate could fall before help arrives. You and nearby workers remain exposed.'],
        ['警示同事，安全停工退避，立即通報主管','Warn others, stop safely, move clear and report immediately.',
          '現場人員能避開落物範圍，主管也能及時停止吊運並安排檢查。','Workers can leave the drop zone. The supervisor can halt lifting and arrange an inspection.']
      ],[
        ['人員已撤離。你負責向不同母語的同事說明危險區域。','Everyone is clear. You need to explain the danger zone to coworkers who speak different languages.'],
        ['畫出禁入範圍，搭配翻譯並請大家指出安全位置','Mark the danger zone, arrange translation and ask people to point out a safe spot.',
          '如果有人理解的界線不同，現在就能發現，避免有人走回吊掛區。','Different interpretations become visible before anyone steps back into the lifting area.'],
        ['只在群組貼一則中文公告','Post a message in Chinese only.',
          '有人可能還沒讀到訊息，或看不懂禁入範圍，交班時尤其容易誤入。','Anyone who missed or could not read the message could enter the area during a shift change.']
      ]
    ]
  },
  hospital:{
    title:['診間外的保密考驗','Privacy outside the clinic'],
    law:['L0020021','醫療法','Medical Care Act'],article:72,
    principle:['醫療機構及其人員不得無故洩漏因業務而知悉或持有的病情或健康資訊。','Medical institutions and staff must not disclose a patient’s health information obtained through work without justification.'],
    turns:[
      [
        ['你在醫院櫃檯值班。有人自稱是病人的同事，打電話詢問檢查結果，沒有出示授權。','You work at a hospital desk. A caller claiming to be a patient’s colleague asks for test results without showing authorisation.'],
        ['只說檢查有沒有異常','Say only whether the result was abnormal.',
          '即使沒有透露數字，對方仍知道病人的健康狀況。這項資訊已無法收回。','Even without numbers, the caller learns something about the patient’s health. You cannot undo the disclosure.'],
        ['說明申請流程，不確認病情或就診紀錄','Explain the request process without confirming visits or results.',
          '來電者知道正式查詢方式。院方仍能先確認身分、授權和其他合法依據。','The caller learns how to apply. Staff can verify identity, authorisation and any other lawful basis first.']
      ],[
        ['病人本人來到櫃檯，想知道報告的意思。旁邊有一長排等候的人。','The patient arrives and asks about the report. A queue has formed beside the desk.'],
        ['先核對身分，安排在私密空間向醫護人員提問','Check identity and offer a private conversation with clinical staff.',
          '病人能夠追問，也能自己決定要不要請陪同者一起聽。','The patient can ask follow-up questions and choose whether to invite a companion.'],
        ['讓病人在櫃檯讀出報告內容','Ask the patient to read the report aloud at the desk.',
          '排隊的人可能聽見病情。病人也可能因此省略真正想問的問題。','People in the queue may hear private details. The patient may hold back an important question.']
      ]
    ]
  },
  beach:{
    title:['海灘入口到觀海平台','From the beach entrance to the lookout'],
    law:disabilityAct,article:57,
    principle:['新建公共建築物及活動場所，應規劃便於不同身心障礙者行動與使用的設施和設備。','New public buildings and gathering places must include facilities and equipment that people with different disabilities can use.'],
    turns:[
      [
        ['你參與新建的海灘遊客中心驗收。入口到公共觀海平台的步道中間有一道階梯。','You are checking a new beach visitor centre. A step interrupts the path to its public viewing deck.'],
        ['規劃連續平順的通路，請使用者一起試走','Provide a continuous, step-free path and test it with users.',
          '使用者可以從入口走到同一座平台，也能指出轉彎、坡度或防滑問題。','Visitors can reach the same deck and flag issues with turns, slopes or slippery surfaces.'],
        ['在階梯前張貼風景照','Display a photograph of the view before the step.',
          '照片能預覽景色，卻無法讓同行者一起到平台聽浪、感受海風。','The photo previews the view. It still leaves some companions unable to hear the waves together on the deck.']
      ],[
        ['開放前發現，無障礙廁所前堆放了出租陽傘。你會怎麼處理？','Before opening, you find rental umbrellas stacked outside the accessible toilet. What do you do?'],
        ['在入口加大廁所指標','Enlarge the toilet sign at the entrance.',
          '更容易找到廁所，門前卻沒有足夠空間轉身或開門。','Visitors can find the toilet more easily but still lack space to turn or open the door.'],
        ['移走陽傘，劃出收納區並安排巡查','Move the umbrellas, mark a storage area and schedule checks.',
          '通路恢復，值班人員也知道如何讓門前在營業時維持暢通。','The route is clear. Staff can keep the doorway usable throughout opening hours.']
      ]
    ]
  }
};

export function scenario(id,english=false){
  if(!Object.hasOwn(cases,id))return null;
  const {title,law,article,principle,turns}=cases[id],i=english?1:0;
  const source=english?law[2]+', Article '+article:'《'+law[1]+'》第 '+article+' 條';
  const url='https://law.moj.gov.tw/'+(english
    ? 'ENG/LawClass/LawAll.aspx?pcode='+law[0]+'#:~:text=Article%20'+article
    : 'LawClass/LawSingle.aspx?pcode='+law[0]+'&flno='+article);
  return {
    title:title[i],source,url,principle:principle[i],
    turns:turns.map(([question,...choices])=>({
      question:question[i],choices:choices.map(row=>({text:row[i],effect:row[2+i]}))
    }))
  };
}

export function scenarios(english=false,initialId){
  const tr=(zh,en)=>english?en:zh;
  return {
    title:tr('生活中的人權抉擇','Everyday rights in practice'),
    hint:tr('角色練習 · 虛構情境','Role-play · Fictional situations'),
    render(body){
      function add(parent,type,text,style){
        const element=document.createElement(type);
        element.textContent=text;
        if(style)element.className=style;
        parent.append(element);
        return element;
      }
      function action(parent,label,run,style){
        const button=add(parent,'button',label,style);
        button.type='button';
        button.onclick=run;
        return button;
      }
      function heading(title){
        const focus=body.hasChildNodes();
        body.replaceChildren();
        const h=add(body,'h3',title);
        if(focus){
          h.tabIndex=-1;
          h.focus({preventScroll:true});
          h.scrollIntoView({block:'nearest',behavior:'instant'});
        }
      }
      function menu(){
        heading(tr('選一個情境','Choose a situation'));
        add(body,'p',tr('每個情境有兩次選擇。試試不同做法，看看誰受到影響。','Make two decisions. Try other options to see who is affected.'));
        const list=add(body,'div','','field-answers');
        for(const [id,item] of Object.entries(cases)){
          action(list,item.title[english?1:0],()=>play(scenario(id,english)));
        }
      }
      function play(item,step=0){
        const {question,choices}=item.turns[step];
        heading(item.title+' · '+(step+1)+' / '+item.turns.length);
        add(body,'p',question);
        const options=add(body,'div','','field-answers');
        const result=add(body,'p','');
        result.setAttribute('role','status');
        result.setAttribute('aria-atomic','true');
        const next=step+1<item.turns.length
          ? action(body,tr('接著會怎麼做？','What happens next?'),()=>play(item,step+1),'field-continue')
          : action(body,tr('重新體驗','Try again'),()=>play(item),'field-continue');
        next.hidden=true;
        for(const choice of choices){
          const option=action(options,choice.text,()=>{
            for(const other of options.children)other.setAttribute('aria-pressed',String(other===option));
            result.className='field-explanation';
            result.textContent=tr('可能的影響　','Possible outcome. ')+choice.effect;
            next.hidden=false;
          });
          option.setAttribute('aria-pressed','false');
        }
        add(body,'h3',tr('台灣法律怎麼說？','What does Taiwan’s law say?'));
        add(body,'p',item.principle);
        const link=add(body,'a',item.source+tr('（另開分頁）',' (opens in a new tab)'),'field-source');
        link.href=item.url;
        link.target='_blank';
        link.rel='noopener noreferrer';
        action(body,tr('返回情境清單','Back to all situations'),menu,'field-continue');
      }
      const item=scenario(initialId,english);
      if(item)play(item);
      else menu();
    }
  };
}
