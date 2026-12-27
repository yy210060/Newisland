import { escapeHtml as esc, externalLink } from './ui.js';
import { figuresById } from './citizens.js';
import { content } from './content.js';
import { textBlockAttributes } from './text-selection.js';
import { memorialId } from './memorial.js';

// Key the captions to the dates in history.js. Dates, accounts and evidence stay
// in that archive, including the distinct periods of the memorial exhibition.
const readings = {
  gender: {
    dates: { '2017.05.24': '釋字第七四八號', '2019.05.17': '施行法三讀', '2019.05.24': '開放結婚登記' },
    figure: 'figure-21',
    comparison: '祁家威走進戶政事務所，面對的是法律劃出的界線。回到班級選舉，試著找出哪些限制寫在規則裡，哪些來自同學的習慣。'
  },
  migration: {
    dates: { '2010': '家事勞動議題進入討論', '2011.06.16': '通過家事勞工公約', '2013.09.05': '公約生效' },
    figure: 'figure-5',
    comparison: '南森協助難民取得旅行文件。難民、新住民與家事勞工各有不同處境，請分別思考身分文件、語言和工作時間如何影響就醫。'
  },
  justice: {
    dates: { '2024.04.23': '憲法法庭言詞辯論', '2024.09.20': '113 年憲判字第 8 號判決', '判決公布後': '程序保障與檢討' },
    figure: 'figure-4',
    comparison: '屠圖在南非參與真相與和解工作，臺灣憲法法庭則審查死刑制度。兩者任務不同，閱讀時都可以留意誰能陳述、誰負責查證。'
  },
  [memorialId]: {
    dates: {
      '1947.02.27': '臺北大稻埕的衝突', '1947.02.28': '抗議與消息傳播', '1947.03.08 起': '軍隊抵臺與鎮壓',
      '1949': '臺灣戒嚴', '1960': '雷震案與刊物停刊', '1987': '解除戒嚴',
      '1995.04.07': '公布處理及補償條例', '1996.01.11': '紀念基金會登記'
    },
    figure: 'figure-27',
    comparison: '雷震案發生在戒嚴時期。閱讀公開判決後，可以再從虛構的校史展想想，公開的司法文件與家屬保存的私人書信，在展示前各需確認哪些使用條件。'
  },
  expression: {
    dates: { '1966.12.16': '通過公民與政治權利國際公約', '1983': '第十號一般性意見', '2011': '第三十四號一般性意見' },
    figure: 'figure-11',
    comparison: '從劉曉波以寫作參與公共討論的經驗，回到班群裡的消息。哪些內容有助大家了解公共問題，哪些個人資訊可以先遮去？'
  },
  housing: {
    dates: { '1966.12.16': '通過經濟社會文化權利國際公約', '1991': '適足住房的條件', '1997': '強制迫遷與程序保障' },
    figure: 'figure-17',
    comparison: '珍・雅各觀察街區裡的商店與住戶如何互相照應。比較兩間租屋時，也試著畫出通勤、採買和照顧家人每天要走的路。'
  },
  indigenous: {
    dates: { '1982': '聯合國工作組開始運作', '2006': '人權理事會通過草案', '2007.09.13': '聯合國大會通過宣言' },
    figure: 'figure-16',
    comparison: '奈恩基莫與族人用地圖呈現土地的使用經驗。若規劃一條步道，哪些季節性的活動和文化空間可能從工程圖上看不出來？'
  },
  environment: {
    dates: { '1972': '斯德哥爾摩會議', '2021.10.08': '人權理事會決議', '2022.07.28': '聯合國大會決議' },
    figure: 'figure-19',
    comparison: '馬塔伊與在地婦女一起管理苗圃。若社區要增加樹蔭，除了決定種在哪裡，誰有機會提出需求，又由誰長期照顧樹木？'
  },
  labor: {
    dates: { '1981': '職業安全及衛生公約', '2006': '推動持續改進', '2022.06.10': '確認基本原則及權利' },
    figure: 'figure-13',
    comparison: '查維斯與農工共同爭取勞動條件。比較農場與外送工作的風險，想想工作者能透過哪些管道一起提出改善要求。'
  },
  children: {
    dates: { '1959.11.20': '採納兒童權利宣言', '1989.11.20': '通過兒童權利公約', '1990.09.02': '公約生效' },
    figure: 'figure-9',
    comparison: '馬拉拉曾寫下女孩上學的處境。換到操場規劃，除了文字提案，年紀較小或不習慣當眾發言的孩子還能如何表達？'
  },
  disability: {
    dates: { '2001.12': '成立特設委員會', '2006.12.13': '通過公約與任擇議定書', '2008.05.03': '公約生效' },
    figure: 'figure-7',
    comparison: '休曼曾在求學和求職時遭到排除。社團更換教室後，如何讓實際使用者確認從校門到座位的整段路都能通行？'
  }
};

function dateLabel(date) {
  const iso = date.match(/^\d{4}(?:\.\d\d){0,2}/)?.[0].replaceAll('.', '-');
  return iso ? `<time datetime="${iso}">${esc(date)}</time>` : esc(date);
}

export function topicTimeline(topic, rows, selectable = false) {
  const guide = readings[topic];
  const items = rows.map(([date, account, evidence], index) => {
    const title = guide.dates[date];
    const label = `<strong>${dateLabel(date)}</strong>${title ? ' <span>' + esc(title) + '</span>' : ''}`;
    const note = esc(account) + (evidence ? ' ' + externalLink(evidence, 'source-link') : '');
    if (selectable) return `<li ${textBlockAttributes}>${label}。${note}</li>`;
    return `<li><details${index === 0 ? ' open' : ''}><summary>${label}</summary><p>${note}</p></details></li>`;
  });
  return `<ol class="archive-timeline${selectable ? '' : ' topic-timeline'}">${items.join('')}</ol>`;
}

export function pairedReading(topic, selectable = false) {
  const { figure, comparison } = readings[topic];
  const person = figuresById.get(figure);
  const nodes = content[topic].nodes;
  const index = nodes.findIndex(([type]) => type === '生活情境');
  const profile = '人物生平　' + esc(person.name);
  const scenario = '生活情境　' + esc(nodes[index][1]);
  const links = selectable
    ? `<a class="source-link" href="#text-${figure}">${profile}</a> <a class="source-link" href="#text-${topic}-scenario">${scenario}</a>`
    : `<button type="button" data-action="timeline-profile" data-figure="${figure}" aria-haspopup="dialog">${profile}</button>
       <button type="button" data-node="${index}">${scenario}</button>`;
  return `<p${selectable ? ' ' + textBlockAttributes : ''}>${esc(comparison)}</p><div class="paired-reading">${links}</div>`;
}
