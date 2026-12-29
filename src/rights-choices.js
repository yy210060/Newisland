// Each second decision can follow either first choice. The companion
// field lesson supplies the source and distinguishes the rule from the story.
export const rightsChoices={
  gender:{
    title:['展館的兩份薪資表','Two pay scales at the gallery'],
    lesson:'gender',
    turns:[
      [
        ['你參與展館的薪資檢討。導覽員多為女性，布展員多為男性，導覽員的起薪較低。你怎麼查？','You review pay at a gallery. Guides, mostly women, start on lower pay than exhibition installers, mostly men. What do you check?'],
        ['分別查看兩種職務過去的起薪','Look at past starting salaries for each job.',
          '舊薪資表能看出差距持續多久。若過去就低估導覽工作，沿用舊表會延續差距。','Old pay scales show how long the gap has existed. Reusing them could perpetuate an earlier undervaluation of guiding.'],
        ['訪談兩組員工，用相同標準比較工作','Interview both teams and compare their work using the same criteria.',
          '你發現導覽員要掌握人流，布展員要固定重物。把技能、負荷、責任和工作環境逐項列出，才有依據比較。','Guides manage crowds and installers secure heavy objects. Listing skills, effort, responsibility and conditions gives you a basis for comparison.']
      ],[
        ['試評表只計算搬運重量。導覽員說，疏散擁擠的展廳也要受訓。你會怎麼修改？','The draft scores only the weight lifted. Guides point out that evacuating a crowded gallery takes training too. What would you change?'],
        ['加入安全判斷和應變責任，兩組都重新評估','Include safety decisions and emergency duties. Reassess both jobs.',
          '兩組員工都能說明自己承擔的風險。若評估結果顯示工作同值，就能據此檢視報酬差距。','Both teams can explain the risks they manage. If the jobs are of equal value, you can use that finding to review the pay gap.'],
        ['把疏散訓練記在備註欄，分數照舊','Note evacuation training but keep the scoring system.',
          '訓練留下了紀錄，卻不影響薪級。只按重量評分，仍會漏掉維護訪客安全的責任。','The training is on record but has no bearing on pay. Weight alone still overlooks responsibility for visitor safety.']
      ]
    ]
  },
  migration:{
    title:['開庭前的通譯安排','Arranging an interpreter before trial'],
    lesson:'migration',
    turns:[
      [
        ['你在法律服務站值班。一位新住民拿來刑事傳票，說自己是被告，買菜能用華語，卻聽不懂庭上的問話。你會怎麼協助？','An immigrant facing criminal charges visits your legal aid desk. They can shop in Mandarin but cannot follow the trial. How can you help?'],
        ['確認當事人熟悉的語言，協助向法院提出免費通譯需求','Check the language and request a free court interpreter.',
          '法院能提前安排合適的人選。當事人也能說明自己聽得懂哪一種方言。','The court can plan ahead. The defendant can also specify which dialect they understand.'],
        ['先一起練習傳票上常見的華語詞彙','Practise common Mandarin terms from the summons together.',
          '當事人能看懂幾個詞，但證人臨場的回答可能出乎預料，背過的詞彙未必夠用。','The defendant learns some words, but a witness may give unexpected answers that go beyond the vocabulary list.']
      ],[
        ['法院安排了通譯。當事人擔心通譯使用不同方言，連事件日期都可能聽錯。你建議遇到這種情況時怎麼做？','The defendant worries that a dialect difference could cause them to mishear dates at trial. What should they do if this happens?'],
        ['先照聽到的片段回答，庭後再核對日期','Answer as best they can and check the date later.',
          '一個日期可能影響整段證詞的意思。當庭若聽錯，當事人就難以及時指出矛盾。','A date can change the meaning of testimony. Mishearing it makes it hard to challenge a discrepancy in time.'],
        ['立刻告知法院聽不懂的部分，請求釐清並調整通譯','Tell the court and request interpretation they understand.',
          '法院有機會確認溝通困難出在哪裡，當事人也能先理解問題，再作答辯。','The court can identify the communication barrier. The defendant has a chance to understand the question before responding.']
      ]
    ]
  },
  indigenous:{
    title:['溪谷取水口選址','Choosing a water intake site'],
    lesson:'indigenous',
    turns:[
      [
        ['你在主管機關審查取水計畫。圖上標示的取水口位於部落傳統漁場上游。核准前要先找誰談？','Your agency is considering a water intake upstream of an Indigenous community’s traditional fishing grounds. Whom do you consult?'],
        ['在遊客中心辦公開投票，依得票數選址','Put the sites to a vote at the visitor centre.',
          '投票可以蒐集使用者意見，卻無法看出受影響的族人是否依自己的決策程序表示同意。','A vote collects public preferences. It cannot show whether the affected people have given consent through their own decision-making process.'],
        ['透過族人自己的代表機構，商議諮商方式與時程','Plan talks with the community’s own representative institutions.',
          '族人能決定如何參與、需要哪些資料，以及何時能充分討論，計畫也還有調整空間。','The community can decide how to participate, what information it needs and how much time to allow while changes are still possible.']
      ],[
        ['部落指出，工程簡報只有全年平均水量，缺少枯水期的資料。承包商希望本週定案。你怎麼回應？','The community points out that the briefing gives annual averages but no dry-season flows. The contractor wants a decision this week. How do you respond?'],
        ['暫緩核准，補上枯水期影響和替代方案，留時間讓族人討論','Pause for dry-season data, alternatives and deliberation.',
          '族人能比較減少取水、改址或不施工的影響，依自己的程序決定是否同意。','The community can weigh drawing less water, relocating or cancelling the project, then decide whether to consent through its own process.'],
        ['先核准原案，施工前再提供枯水期報告','Approve now and share the report before construction.',
          '等資料送達，選址已經核定。族人失去了在決定前根據完整資訊評估方案的機會。','By the time the report arrives, the site has been approved. The community has lost the chance to assess alternatives with full information before the decision.']
      ]
    ]
  },
  expression:{
    title:['展牆上的抗議照片','A protest photo on the gallery wall'],
    lesson:'expression',
    turns:[
      [
        ['你策劃街頭攝影展。市府來函要求撤下批評拆遷政策的照片，理由是影響城市形象。你會先查什麼？','City officials say a photo criticising their demolition policy hurts the city’s image. They want it out of your show. What do you check?'],
        ['請市府說明法律依據、要保護的權利及撤展的必要性','Ask for the legal basis, purpose and need for removal.',
          '市府必須具體說明限制的理由。光是批評讓官員難堪，還不足以說明為何要阻止觀眾看見照片。','Officials must explain the restriction. Embarrassment over criticism alone does not establish why visitors should be prevented from seeing the photo.'],
        ['調查觀眾是否認同照片中的抗議訴求','Poll visitors on whether they support the protest.',
          '你能了解觀眾立場，但多數人是否認同抗議，無法回答政府有沒有理由限制展出。','The poll reveals visitors’ views. Popularity cannot establish whether a government restriction is justified.']
      ],[
        ['一位住戶發現，照片角落的信封露出自己的姓名和地址，擔心遭到騷擾。你會怎麼和攝影師處理？','A resident spots their name and address on an envelope in the corner of the photo and fears harassment. What would you discuss with the photographer?'],
        ['撤下整組拆遷系列照片','Take down the whole series on demolition.',
          '個人資料不再公開，其他沒有住戶資料的影像也消失了。觀眾難以看見事件的不同面貌。','The details disappear, along with images containing no personal information. Visitors lose several perspectives on the event.'],
        ['遮蔽信封上的個資，確認展場與網路版本都已處理','Mask the details in both gallery and online copies.',
          '住戶的地址受到保護，觀眾仍能看見抗議現場。處理具體風險時，可以比較哪些做法對表達的影響較小。','The address is protected and the scene remains visible. Comparing options helps address a specific risk while preserving expression.']
      ]
    ]
  }
};
