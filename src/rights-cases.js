// Dates identify the act, interpretation or statement documented at the URL.
// Questions and lenses are editorial reading prompts, separate from the record.
// Checked against the full texts on 2026-12-31. English titles are translations.
const court='司法院大法官',courtEn='Justices of the Judicial Yuan';

export const rightsCases={
  gender:{
    date:'2017-05-24',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310929',
    zh:{
      title:'戶政窗口前的婚姻平權',publisher:court,document:'釋字第748號【同性二人婚姻自由案】',
      fact:'大法官認定，當時民法婚姻規定排除同性二人成立永久結合，侵害婚姻自由與平等權，要求兩年內修法或立法。',
      scope:'解釋要求平等保障，法律形式由立法者決定。這天是解釋公布日。',
      question:'同一份結婚登記表，哪些欄位可能讓一對伴侶無法填寫？',
      lenses:[
        {title:'檢視表格',text:'把「新郎／新娘」改寫成雙方都能使用的稱謂。哪些資料仍足以辨認當事人？'},
        {title:'讀懂期限',text:'在解釋文找出兩年期限，再讀逾期條款，看看立法延誤時還有哪些保障。'}
      ]
    },
    en:{
      title:'Equal access to marriage registration',publisher:courtEn,document:'Interpretation No. 748 · Freedom of marriage for same-sex couples',
      fact:'The justices found that excluding same-sex couples from a permanent union violated equality and freedom of marriage. They gave lawmakers two years to act.',
      scope:'Lawmakers could choose the legal form of protection. The date marks the interpretation.',
      question:'Which fields on a marriage form could stop a couple from filling it in?',
      lenses:[
        {title:'Edit the form',text:'Replace “bride” and “groom” with labels both partners can use. What information still identifies each person?'},
        {title:'Trace the deadline',text:'Find the two-year period in the ruling. What protection did it offer if lawmakers missed the deadline?'}
      ]
    }
  },
  justice:{
    date:'2004-07-23',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310763',
    zh:{
      title:'法庭上，誰能追問證詞？',publisher:court,document:'釋字第582號',
      fact:'大法官指出，合併審理時，共同被告就另一人的案件而言具有證人身分。法院不能因合併審理而剝奪另一人詰問證人的權利。',
      scope:'這份解釋審查證據如何使用。個案是否有罪，還要由法院調查判斷。',
      question:'一段陳述要成為判決依據，辯方有什麼機會查核？',
      lenses:[
        {title:'追問證詞',text:'讀第一段，把「親眼看見什麼」和「從誰那裡聽到」分成兩個詰問問題，辨別資訊來源。'},
        {title:'核對自白',text:'讀第二段，找出法院為何還要調查其他證據。想想哪些資料能獨立驗證自白。'}
      ]
    },
    en:{
      title:'Who can question a witness?',publisher:courtEn,document:'Interpretation No. 582',
      fact:'The justices held that a co-defendant is a witness in the other defendant’s case. A joint trial cannot take away the other person’s right to cross-examine that witness.',
      scope:'This interpretation addresses how evidence is used. The trial court determines guilt.',
      question:'How can the defence check a statement before a court relies on it?',
      lenses:[
        {title:'Question the witness',text:'Read paragraph 1. Draft separate questions about what the witness saw and what someone else told them.'},
        {title:'Check a confession',text:'Read paragraph 2. Why must a court look for other evidence? Identify one independent way to test a confession.'}
      ]
    }
  },
  'transitional-justice':{
    date:'2017-12-27',
    url:'https://www.president.gov.tw/Page/294/45686',
    related:{
      url:'https://www.president.gov.tw/File/Doc/7144ef69-4277-4ef3-a0e0-ee638bfe940a',
      zh:'總統府公報附件 · 制定時條文（PDF）',en:'Presidential Office Gazette · Original act (PDF)'
    },
    zh:{
      title:'政治檔案與歷史真相',publisher:'總統府',document:'制定促進轉型正義條例',
      fact:'總統府公報第 7342 號刊載《促進轉型正義條例》。制定時的第二條將開放政治檔案、平復司法不法與還原歷史真相列為工作事項。',
      scope:'這是 2017 年公布的原始條文。它記載當時的制度安排，個案處理結果另有紀錄。',
      question:'讀這份公報時，哪些資料可以幫助我們辨認文件的年代和用途？',
      lenses:[
        {title:'公報日期',text:'總統令與附件首頁都列有日期和文號。對照兩處，可以辨認這份條文的版本。'},
        {title:'檔案用語',text:'第二條提到開放政治檔案，第三條說明「政治檔案」的含義。兩段可以一併閱讀。'}
      ]
    },
    en:{
      title:'Political archives and historical truth',publisher:'Office of the President',document:'Promulgation of the Act on Promoting Transitional Justice',
      fact:'Presidential Office Gazette No. 7342 published the act. Article 2 listed opening political archives, redressing judicial wrongs and restoring historical truth among its tasks.',
      scope:'The original 2017 text describes the arrangements at the time. Separate records document individual outcomes.',
      question:'Which details help date this document and explain its purpose?',
      lenses:[
        {title:'Gazette date',text:'The order and the first page of the attachment carry the same date and reference number. They identify this edition.'},
        {title:'Archival terms',text:'Article 2 mentions opening political archives. Article 3 explains what counts as a political archive under this act.'}
      ]
    }
  },
  migration:{
    date:'2005-08-23',
    url:'https://www.mol.gov.tw/1607/1632/1640/14115/',
    zh:{
      title:'高捷移工轉換雇主的意願',publisher:'行政院勞工委員會',
      document:'高雄捷運公司外勞名額，勞委會表示在不影響外勞權益下，基於外勞意願轉換雇主，並呼籲泰勞應立即恢復上工。',
      fact:'高捷工程泰籍移工集體抗議後，勞委會宣布，對事件無可歸責的移工，會先徵詢轉換雇主的意願，並要求公司提出改善計畫。',
      scope:'這是勞委會發布回應的日期。新聞稿只呈現機關立場，無法證實每名移工實際得到哪些選擇。',
      question:'要讓移工能自由決定是否轉換雇主，說明會上需要哪些條件？',
      lenses:[
        {title:'重寫通知',text:'把公文中的轉雇說明改成兩句白話，再列出需要口譯協助釐清的問題。'},
        {title:'辨認缺席的聲音',text:'分別找出勞委會和公司的角色。若要了解工人的選擇，你會如何安排保密的意見管道？'}
      ]
    },
    en:{
      title:'A choice of employer on the Kaohsiung MRT project',publisher:'Council of Labor Affairs',
      document:'Kaohsiung MRT worker quotas, voluntary transfers and the call for Thai workers to resume work',
      fact:'After Thai workers protested, the council said it would consult workers who were not at fault before transferring them. It also called for an improvement plan from the company.',
      scope:'This is the date of the council’s statement. Its account alone cannot establish what choices each worker had.',
      question:'What would let workers decide freely whether to change employers?',
      lenses:[
        {title:'Rewrite a notice',text:'Explain the transfer policy in two plain sentences. What would workers need an interpreter to clarify?'},
        {title:'Find missing voices',text:'Identify the roles of the agency and the company. How could workers share their own accounts in confidence?'}
      ]
    }
  },
  disability:{
    date:'2025-06-06',
    url:'https://www.cy.gov.tw/IntraExternalBBSContent.aspx?id=1143RD0075&n=126',
    related:{
      url:'https://www.cna.com.tw/news/aipl/202505190159.aspx',
      zh:'中央社 · 觀光列車未設無障礙設施 監院糾正交通部等3機關（2025-05-19）',
      en:'Central News Agency · Control Yuan orders corrective action over train access (19 May 2025)'
    },
    zh:{
      title:'阿里山觀光列車的無障礙缺口',publisher:'監察院',document:'監察院公告（院台交字第1142530125號）',
      fact:'監察院公告糾正，指出阿里山林鐵福森號、栩悅號未設無障礙設施，也未依規定邀集身心障礙者團體代表等研商並取得同意。',
      scope:'日期為糾正公告日。列車後續改善情形與目前可搭乘的班次，須另查營運單位資訊。',
      question:'一趟旅行從訂票到下車，哪個環節可能讓旅客無法同行？',
      lenses:[
        {title:'檢查乘車動線',text:'依序查看訂票資訊、月台、車門和座位。任一環節遇到高差時，旅客能事先知道替代動線嗎？'},
        {title:'安排共同檢視',text:'從公告找出應受邀的團體。選一項車廂設計，提出讓使用者在定案前試用的方法。'}
      ]
    },
    en:{
      title:'Barriers on Alishan sightseeing trains',publisher:'Control Yuan',document:'Control Yuan corrective notice No. 1142530125',
      fact:'The Control Yuan found that two Alishan sightseeing trains lacked accessible facilities. The operator had also omitted required consultation and consent involving disability group representatives.',
      scope:'This date marks the corrective notice. Check the operator’s current information for later changes and available services.',
      question:'From booking to leaving the train, where might a passenger have to turn back?',
      lenses:[
        {title:'Trace the journey',text:'Check booking information, platform, doors and seats. Can a passenger find out in advance how to avoid steps?'},
        {title:'Plan a joint review',text:'Find the groups named in the notice. Choose one carriage feature and plan how users could test it before approval.'}
      ]
    }
  },
  children:{
    date:'2019-10-25',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310965',
    zh:{
      title:'校園裡的申訴與救濟',publisher:court,document:'釋字第784號【各級學校學生之行政爭訟權案】',
      fact:'大法官指出，各級學校學生認為校方行使公權力侵害自身權利時，即使未遭退學，也可依措施性質依法提起相應的行政爭訟。',
      scope:'能提出救濟與能否勝訴是兩件事。法院仍要考量措施的目的、性質和影響程度。',
      question:'校規影響學生權利時，學生如何讓自己的意見進入處理程序？',
      lenses:[
        {title:'讀校規',text:'找一條校規，圈出由誰決定、影響哪項權利。若學生有不同看法，規則有說明如何反映嗎？'},
        {title:'寫給同學看',text:'把解釋文改寫成給低年級同學的說明，分開寫出誰能提出爭議，以及哪些事還要判斷。'}
      ]
    },
    en:{
      title:'Students challenging school decisions',publisher:courtEn,document:'Interpretation No. 784 · Administrative remedies for students at all levels',
      fact:'The justices held that students at any level who believe a school’s exercise of public authority infringes their rights may seek the appropriate administrative remedy even without expulsion.',
      scope:'Being able to challenge a measure does not guarantee success. Its purpose, nature and impact still matter.',
      question:'How can students have a say when school rules affect their rights?',
      lenses:[
        {title:'Read a school rule',text:'Identify who decides and which right is affected. Can students tell where to raise a concern?'},
        {title:'Explain to a classmate',text:'Explain the ruling to younger pupils. Separate who may challenge a decision from what still needs to be decided.'}
      ]
    }
  },
  expression:{
    date:'2011-07-29',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310870',
    zh:{
      title:'採訪自由與跟追界線',publisher:court,document:'釋字第689號',
      fact:'大法官認為，處罰無正當理由、經勸阻仍繼續跟追的規定合憲。判斷採訪有無正當理由，須考量公益、跟追的必要性與可容忍程度。',
      scope:'採訪自由受到保障。在公共場所，個人也有合理期待不受侵擾的空間。',
      question:'一則值得報導的新聞，採訪手段應該如何選擇？',
      lenses:[
        {title:'寫編採理由',text:'用一句話說明報導能幫大眾監督什麼，再解釋為何必須取得現場資料。'},
        {title:'比較採訪方式',text:'比較查閱公開紀錄、約訪與跟追。哪種方式既能查證同一件事，又較少干擾他人？'}
      ]
    },
    en:{
      title:'Reporting and the limits of following someone',publisher:courtEn,document:'Interpretation No. 689',
      fact:'The justices upheld penalties for following someone without justification after being asked to stop. Public interest, necessity and tolerability matter when assessing a reporter’s reasons.',
      scope:'Gathering news is protected. People can also reasonably expect freedom from intrusion in public.',
      question:'How should an editor choose a reporting method for a newsworthy story?',
      lenses:[
        {title:'Make an editorial case',text:'Name one public issue the story would help readers scrutinise. Why would it need information gathered on the scene?'},
        {title:'Compare methods',text:'Compare public records, a scheduled interview and following someone. Which could verify the same fact with less intrusion?'}
      ]
    }
  },
  labor:{
    date:'2021-08-20',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310988',
    zh:{
      title:'誰可以排夜班？',publisher:court,document:'釋字第807號【限制女性勞工夜間工作案】',
      fact:'當時《勞動基準法》第 49 條第 1 項原則上禁止雇主安排女性夜間工作。大法官認定此項違反性別平等，自公布當日失效。',
      scope:'解釋針對該項限制。夜間通勤安全及雇主的保護責任仍需分別考量。',
      question:'怎樣安排夜班，才能兼顧工作機會和下班安全？',
      lenses:[
        {title:'檢查班表',text:'先遮住排班表上的性別，依技能、休息時間和本人意願排班。哪些條件會左右你的決定？'},
        {title:'追蹤末班車',text:'把下班時間和末班車對照。若員工趕不上車，提出一項適用於所有夜班人員的接送方案。'}
      ]
    },
    en:{
      title:'Who can work a night shift?',publisher:courtEn,document:'Interpretation No. 807 · Restrictions on women working at night',
      fact:'Article 49(1) of the Labor Standards Act generally barred employers from assigning women to night work. The justices found it violated gender equality and struck it down that day.',
      scope:'The ruling covered this restriction. Travel safety and employers’ duties of care remain separate concerns.',
      question:'How can a rota protect both access to work and a safe trip home?',
      lenses:[
        {title:'Review a rota',text:'Hide gender on the rota. Use skills, rest time and workers’ preferences to assign shifts. What affects your choices?'},
        {title:'Check the last bus',text:'Compare shift end times with the last bus. Design a ride home for anyone whose shift finishes too late.'}
      ]
    }
  },
  indigenous:{
    date:'2021-05-07',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310984',
    zh:{
      title:'狩獵文化與野生動物保育',publisher:court,document:'釋字第803號【原住民狩獵案】',
      fact:'大法官指出，傳統文化也包含依部落傳承的非營利自用狩獵。對無法預期的狩獵需求，當時的申請期限與程序欠缺合理彈性。',
      scope:'解釋仍肯認事前核准制度，並說明保育類野生動物原則上應受限制。各部落的傳承也有差異。',
      question:'行政程序如何回應部落生活節奏，並顧及保育？',
      lenses:[
        {title:'細讀文化定義',text:'讀解釋文第三段，找出飲食和生活用品的例子。若只記錄定期祭儀，會漏掉哪些文化實踐？'},
        {title:'對照申請期限',text:'讀第五、六段，分開列出事前核准的目的與突發需求的困難。哪些程序需要保留彈性？'}
      ]
    },
    en:{
      title:'Hunting traditions and conservation',publisher:courtEn,document:'Interpretation No. 803 · Indigenous hunting',
      fact:'The justices recognised non-commercial hunting for personal use rooted in community traditions. The application rules lacked reasonable flexibility for unforeseeable needs.',
      scope:'The ruling upheld prior approval and generally called for limits on hunting protected species. Traditions vary by community.',
      question:'How can a permit process respect community life and wildlife conservation?',
      lenses:[
        {title:'Read the definition',text:'Find food and everyday objects in paragraph 3. What practices would a record limited to scheduled ceremonies miss?'},
        {title:'Compare deadlines',text:'Read paragraphs 5 and 6. What purpose does prior approval serve? Where does an unexpected need call for flexibility?'}
      ]
    }
  },
  housing:{
    date:'2013-04-26',
    url:'https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310890',
    zh:{
      title:'都更計畫裡，居民何時能發言？',publisher:court,document:'釋字第709號【都市更新事業概要與計畫審核案】',
      fact:'大法官指出，當時的都更審核程序在資訊告知、陳述意見與公開聽證等方面保障不足，侵害財產權和居住自由。',
      scope:'解釋分別審查事業概要和計畫。對這兩個階段所需的同意比率，結論有所不同。',
      question:'居民收到都更通知時，怎樣判斷自己還能參與決策？',
      lenses:[
        {title:'畫通知時間線',text:'依解釋文第一段，把收到計畫資訊、參與聽證與收到核定結果排成時間線。哪一步還能提出意見？'},
        {title:'追查意見去向',text:'在第一段找出「聽證紀錄」。如果主管機關沒有採納居民的意見，作成決定時應該如何說明？'}
      ]
    },
    en:{
      title:'When do residents get a voice in urban renewal?',publisher:courtEn,document:'Interpretation No. 709 · Review of urban renewal outlines and plans',
      fact:'The justices found gaps in notice, opportunities to comment and public hearings in the renewal procedure. These infringed property rights and freedom of residence.',
      scope:'The ruling reached different conclusions on consent thresholds at the outline and plan stages.',
      question:'How can residents tell whether they still have a say after receiving a renewal notice?',
      lenses:[
        {title:'Map the notices',text:'Read paragraph 1. Put notice of the plan, the hearing and the final decision in order. When can residents speak?'},
        {title:'Follow a comment',text:'Find the hearing record in paragraph 1. If officials reject a resident’s comment, what should the decision explain?'}
      ]
    }
  },
  environment:{
    date:'2023-02-15',
    url:'https://enews.moenv.gov.tw/moenv-news/zh-tw/News/3415',
    zh:{
      title:'走向淨零，誰承擔轉型成本？',publisher:'行政院環境保護署氣候變遷辦公室',
      document:'總統公布將「溫室氣體減量及管理法」名稱修正為「氣候變遷因應法」並修正條文',
      fact:'總統公布修法。環保署說明，新法納入 2050 年淨零排放目標、公正轉型和氣候調適，並強化資訊公開及公眾參與。',
      scope:'日期是修法公布日。排放是否下降、哪些社群受到影響，還要查看後續資料。',
      question:'評估一項減碳政策時，除了排放量，還需要知道誰的處境？',
      lenses:[
        {title:'製作影響表',text:'把通勤者、勞工和居民分列三行。若運輸方式改變，各自的時間、支出或工作機會可能怎麼變？'},
        {title:'找出可查指標',text:'從修法重點選一項目標，列出追蹤它需要的公開數據，再想想哪些影響要直接請教當事人。'}
      ]
    },
    en:{
      title:'Who bears the cost of reaching net zero?',publisher:'Climate Change Office, Environmental Protection Administration',
      document:'Presidential promulgation of amendments renaming the Greenhouse Gas Reduction and Management Act as the Climate Change Response Act',
      fact:'The agency described the amended law’s 2050 net-zero target, just transition and climate adaptation provisions, and stronger public access to information and participation.',
      scope:'The date marks promulgation. Later evidence is needed to assess emissions and effects on communities.',
      question:'Besides emissions, whose circumstances matter when assessing a climate policy?',
      lenses:[
        {title:'Build an impact table',text:'Give commuters, workers and residents a row each. How might a transport change affect time, expenses or job prospects?'},
        {title:'Choose an indicator',text:'Pick one goal from the announcement. What public data would track it? Which impacts require asking people directly?'}
      ]
    }
  }
};
