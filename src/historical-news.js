import { escapeHtml as esc, externalLink } from './ui.js';
import { textBlockAttributes } from './text-selection.js';
import { memorialId, memorialSources } from './memorial.js';

export const historicalNews = {
  [memorialId]: ['2017-12-27', '臺灣', '公布《促進轉型正義條例》',
    '總統府公布《促進轉型正義條例》，明定政治檔案開放、威權象徵處理、平復司法不法等工作。',
    '受難者及家屬可從後續公告與典藏查閱平復結果、過往案件及權利回復管道。',
    [['總統府公報', 'https://www.president.gov.tw/Page/294/45686']],
    [
      ['後續發展', '促進轉型正義委員會於 2022 年 5 月 30 日完成階段任務並依法解散。行政院設立推動轉型正義會報，由相關部會接手。', [memorialSources.followUp]],
      ['公共討論', '時任行政院長蘇貞昌於 2022 年 5 月 27 日說明，行政院成立人權及轉型正義處，並由他召集推動轉型正義會報，讓六個部會接續未完成的任務。台灣教授協會時任副會長陳俐甫於 5 月 30 日受訪時主張設置有法制基礎的專責機構，以支持長期工作。', [memorialSources.governmentHandoff, memorialSources.publicDebate]]
    ]],
  gender: ['2004-06-23', '臺灣', '臺灣公布《性別平等教育法》',
    '當年公布的法律要求校園建立性別平等教育與事件處理制度，並把消除性別歧視列為教育目標。',
    '學生的平等就學與人格尊嚴有了可依循的制度。實際執行仍須看校園是否提供安全的申訴和支持。',
    [['總統府公報', 'https://www.president.gov.tw/Page/294/36006']]],
  justice: ['2012-08-31', '臺灣', '蘇建和等三人無罪定讞',
    '蘇建和、劉秉郎和莊林勳曾被判死刑。經再審與多次更審，臺灣高等法院在 2012 年再更三審判三人無罪，全案定讞。',
    '這場歷時約二十一年的案件讓社會重新檢視刑事證據、再審與冤案救濟。',
    [['中央社歷史回顧', 'https://www.cna.com.tw/news/ahel/202401125003.aspx']]],
  migration: ['2005-08-21', '高雄岡山', '高雄捷運泰籍移工集體抗議',
    '參與高雄捷運工程的泰籍移工集體抗議，工人宿舍的管理、生活限制與仲介收費受到關注。勞委會事後表示，轉換雇主須徵詢移工意願。',
    '事件使更多人關注跨國勞動者能否自在生活、有管道提出申訴，以及媒體是否讓移工說明自身處境。',
    [['媒體報導研究', 'https://api.ncc.gov.tw/chncc/menuDoc/830'], ['勞委會回應', 'https://www.mol.gov.tw/1607/1632/1640/14115/']]],
  disability: ['1990-07-26', '美國華盛頓特區', '美國《身心障礙者法》簽署成法',
    '美國總統喬治・布希簽署《身心障礙者法》。該法禁止在就業、政府服務和對外開放的公共場所等領域歧視身心障礙者。',
    '無障礙環境和合理調整成為公民平等參與所需的制度保障。',
    [['美國國家檔案館', 'https://www.archives.gov/presidential-libraries/disabilities/ada2.html']]],
  children: ['2006-12-27', '臺灣', '臺灣在《教育基本法》明定保障學生免受體罰',
    '本次修法要求國家保障學生的學習權、受教育權、身體自主權與人格發展權，並使學生的身心免受體罰侵害。',
    '學生的身體自主及尊嚴成為校園管教必須遵守的界線。',
    [['總統府公報', 'https://www.president.gov.tw/Page/294/37892']]],
  expression: ['1988-01-01', '臺灣', '臺灣解除報禁',
    '臺灣自 1950 年代以來對報紙新設、版面和發行施加限制。1988 年元旦解除報禁，新聞出版的空間隨之擴大。',
    '報禁鬆綁使社會更有機會閱讀不同來源、發表公共意見和監督政府。',
    [['國家檔案', 'https://art.archives.gov.tw/tw/art/1558.html']]],
  labor: ['1984-07-30', '臺灣', '臺灣公布《勞動基準法》',
    '《勞動基準法》制定公布，規範適用行業的工資、工時、休假與勞動契約等最低條件。',
    '勞動條件有了基本法律標準。不同產業是否適用、能否取得救濟，仍是勞動權的重要問題。',
    [['總統府公報', 'https://www.president.gov.tw/Page/294/33430']]],
  indigenous: ['2016-08-01', '臺北總統府', '總統代表政府向原住民族道歉',
    '蔡英文總統代表政府就歷來的侵害與不公平待遇向原住民族道歉。府外原住民族團體也提出自己的訴求，要求政府傾聽。',
    '這個事件讓土地權、自治、語言與歷史正義進入公共討論，也讓人看見不同社群的處境與期待。',
    [['總統府演說', 'https://www.president.gov.tw/news/20603'], ['公視府外報導', 'https://news.pts.org.tw/article/330562']]],
  housing: ['1989-08-26', '臺北忠孝東路', '無殼蝸牛夜宿忠孝東路',
    '為抗議房價和租金高漲，無殼蝸牛運動號召民眾在臺北東區夜宿街頭。',
    '夜宿把住不起房子的處境帶到公共空間，讓住宅負擔和城市政策成為集體討論的議題。',
    [['臺大館藏', 'https://multimedia.lib.ntu.edu.tw/Book?BMID=2502'], ['華視當年報導', 'https://news.cts.com.tw/cts/society/198908/198908271787572.html']]],
  environment: ['2023-02-15', '臺灣', '臺灣公布《氣候變遷因應法》修正',
    '臺灣修正原有溫室氣體管理法律，納入 2050 年淨零排放目標和公正轉型，並增列氣候調適及公眾參與規定。',
    '減碳及調適政策需要考量不同勞工、產業和社區承受的成本與風險。',
    [['環境部說明', 'https://enews.moenv.gov.tw/moenv-news/zh-tw/News/3415']]]
};

export function newsArticle(id, concise = true) {
  const item = historicalNews[id];
  if (!item) return '';
  const [date, place, title, body, meaning, sources, followUp] = item;
  const attributes = concise ? '' : ' ' + textBlockAttributes;
  const label = concise ? '<h3 class="detail-meta">重大歷史新聞</h3>' : `<p class="detail-meta"${attributes}>重大歷史新聞</p>`;
  const preview = `<p${attributes}>${esc(body)}</p><p${attributes}>${esc(meaning)}</p><p class="news-sources">${sources.map(source => externalLink(source, 'source-link')).join(' ')}</p>
    ${(followUp ?? []).map(([heading, text, evidence]) => `<h4${attributes}>${esc(heading)}</h4><p${attributes}>${esc(text)}</p><p class="news-sources">${evidence.map(source => externalLink(source, 'source-link')).join(' ')}</p>`).join('')}`;
  return `<article class="historical-news" aria-label="重大歷史新聞">
    ${label}
    <p class="news-date"${attributes}><time datetime="${date}">${date.replaceAll('-', '.')}</time> · ${esc(place)}</p>
    ${concise ? `<details><summary>${esc(title)}</summary>${preview}</details>` : `<h3${attributes}>${esc(title)}</h3>${preview}`}
  </article>`;
}
