import {programCore,graduateRules} from './content.js';
import {islandById,topicName} from './islands.js';
import {textBlockAttributes} from './text-selection.js';
import {escapeHtml as esc,externalLink} from './ui.js';

// The university reports the events. Matching them to subjects and posing
// source-reading questions is the atlas editors' work, not a course syllabus.
const archive='https://lass.artsoc.scu.edu.tw/subarticle_detail/2/';
const paths=[
  {
    course:'Human Rights in Theory and Practice',topic:'indigenous',en:'Indigenous Lands',
    source:['清流部落知能營紀錄','Field visit report',archive+'13'],
    report:[
      '2020 年 9 月 7、8 日，東吳人權學程與張佛泉人權研究中心舉辦知能營。學生走訪南投仁愛鄉的賽德克族清流部落，了解部落如何傳承文化。',
      'On 7–8 September 2020, Soochow’s Human Rights Program and its partner research center took students to the Seediq community of Qingliu in Nantou to learn how cultural knowledge passes between generations.'
    ],
    prompt:[
      '這是校方的參訪紀錄。若想了解部落居民希望傳承什麼，還需要聽誰說？引用他們的話之前，該先取得哪些同意？',
      'This account comes from the university. Whose voices would help you learn what the community wants to pass on? What consent would you need before quoting them?'
    ]
  },
  {
    course:'Introduction to the History of Human Rights Thought',topic:'children',en:'Children’s Rights',
    source:['東吳校訊研討會報導','Soochow campus report','https://web-ch.scu.edu.tw/epaper/news/6928/30330'],
    report:[
      '2025 年 12 月 20 日，東吳在城中校區舉辦人權教育三十年研討會。議程包括大學與民間團體對談，也有教師用新詩教人權的經驗分享。',
      'At a conference on thirty years of human rights education on 20 December 2025, Soochow’s downtown campus hosted a dialogue between universities and civic groups and a session on teaching rights through poetry.'
    ],
    prompt:[
      '一首詩能讓學生說出哪些課堂上不容易說的事？從報導找出一種教法，再想想需要什麼證據才能知道學生的意見受到重視。',
      'What might a poem let a student say that is hard to say in class? Pick a teaching method in the report. What evidence would show that adults took students’ views seriously?'
    ]
  },
  {
    course:'International Human Rights Law',topic:'disability',en:'Disability Rights',
    source:['長瀨修講座回顧','Lecture report',archive+'32'],
    report:[
      '東吳 114 學年度活動紀錄中，長瀨修教授以日本為例，說明國際監督如何影響國內改革，並與學生和民間團體討論《身心障礙者權利公約》的落實。',
      'In a lecture documented in Soochow’s 2025–26 archive, Professor Osamu Nagase used Japan to explain how international monitoring can shape domestic reform. Students and civic groups joined a discussion about implementing the disability rights convention.'
    ],
    prompt:[
      '公約寫下參與的權利，校園改建時要怎麼看出它有落實？試著找出一份能證明使用者在設計定案前就參與討論的紀錄。',
      'How could you check whether people with disabilities helped shape a campus renovation? Look for a record showing that users were consulted before the design was settled.'
    ]
  },
  {
    course:'Contemporary Human Rights Issues',topic:'labor',en:'Dignity at Work',
    source:['「海海人生」活動紀錄','Fishing crew workshop report',archive+'27'],
    report:[
      '東吳 112 學年度「海海人生」紀錄提到，遠洋漁工可能長時間難以聯繫家人。紀錄也列出民間團體要求漁船提供網路、訂定合理使用規則的倡議。',
      'Soochow’s 2023–24 workshop report describes how crews on distant-water fishing vessels can lose contact with family for long periods. It records a civil society proposal for onboard internet and fair rules for using it.'
    ],
    prompt:[
      '找出一項工作處境和一項團體主張。如果要確認今天哪些船有義務提供網路，還必須查哪一版法規、哪些適用條件？',
      'Identify a working condition and a proposal. What current regulations and coverage rules would you check before saying which vessels must provide internet access today?'
    ]
  },
  {
    course:'From a research question to a thesis',topic:'gender',en:'Gender Equality',
    source:['畢業生學位論文索引','Graduate thesis index',archive+'28'],
    report:[
      '人權碩士班須修滿 24 學分，完成在學發表要求並通過論文考試。學程論文索引第 37 筆是林晏如在 112 學年度探討單親媽媽、工作與實質平等的研究。',
      'The master’s program requires 24 credits, a presentation or publication and a thesis examination. Entry 37 in the program’s thesis index, from 2023–24, examines single mothers, work and substantive equality.'
    ],
    prompt:[
      '只看題名，能知道這項研究的結果嗎？請讀摘要，確認作者用什麼方法、研究了哪些人，再想想研究結論適用於誰。',
      'Can a title tell you what a study found? Read the abstract, check the methods and participants, then ask who the findings apply to.'
    ]
  }
];

export function programStudy({english=false,chapters=false,selectable=false}={}){
  const t=(zh,en)=>english?en:zh;
  const block=selectable?' '+textBlockAttributes:'';
  const parts=paths.map(({course,topic,en,source,report,prompt},i)=>{
    const title=esc(t(programCore[i]??'碩士研究與學位論文',course));
    const label=esc(t(topicName(islandById.get(topic),chapters),en+(chapters?' chapter':' Island')));
    const go=selectable?`<a class="source-link" href="#text-${topic}">${label}</a>`:
      `<button type="button" class="plain" data-island="${topic}">${label}</button>`;
    const sourceLink=externalLink([t(source[0],source[1]),source[2]],'source-link');
    const degree=!programCore[i]?externalLink([t(graduateRules[0],'Master’s requirements'),graduateRules[1]],'source-link'):'';
    const body=`<p${block}>${esc(t(...report))}</p>
      <p class="program-prompt"${block}>${esc(t(...prompt))}</p>
      <div class="program-links">${sourceLink} ${degree} ${go}</div>`;
    return selectable?`<div class="program-path"><h4${block}>${title}</h4>${body}</div>`
      :`<details class="program-path"><summary>${title}</summary>${body}</details>`;
  }).join('');
  return `<section class="program-study">
    <h3${block}>${t('從一門課出發','Start with a course')}</h3>
    <p${block}>${t('選一門課或一項研究，讀東吳的紀錄，再帶著問題走進相關議題。課程配對與提問由本站編寫。','Choose a course or research project. Read Soochow’s record, then follow the question to a related topic. The pairings and questions are this site’s teaching suggestions.')}</p>
    ${parts}
  </section>`;
}
