// Keep scene identifiers and editable copy separate. A curator cannot upload
// executable markup, new models or external scripts into the public island.
export const regions = ['hk', 'kr', 'ua', 'ps', 'ir', 'mm', 'jp', 'tw'];
export const topics = ['freedom', 'conflict', 'gender', 'labor', 'environment'];
export const hosts = [
  'www.info.gov.hk', 'english.ccourt.go.kr', 'www.korea.net', 'ukraine.ohchr.org',
  'www.ohchr.org', 'www.unicef.org', 'digitallibrary.un.org', 'iimm.un.org',
  'www.mhlw.go.jp', 'enews.moenv.gov.tw', 'law.moj.gov.tw', 'india.un.org',
  'www.un.org', 'www.unhcr.org', 'www.ilo.org', 'www.icrc.org', 'news.un.org',
  'www.cna.com.tw', 'news.pts.org.tw'
];
export const fields = { title: 160, lead: 1000, context: 1000, rights: 1000, question: 1000, action: 1000 };
export const sourceCount = 6;

function plain(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max ||
    /[<>\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(value)) {
    throw new Error('請填妥純文字欄位，勿使用標籤或超過長度限制。');
  }
  return value.trim();
}

export function validateEdition(input) {
  const { date, category, sources } = input ?? {};
  if (!topics.includes(category) || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date) {
    throw new Error('請確認議題及來源日期。');
  }
  if (!Array.isArray(sources) || !sources.length || sources.length > sourceCount) {
    throw new Error('請提供一至六筆查核來源。');
  }
  const edition = { date, category, sources: sources.map(item => {
    const label = plain(item?.label, 200);
    const href = plain(item?.url, 1024);
    let url;
    try { url = new URL(href); } catch {}
    if (url?.protocol !== 'https:' || url.username || url.password || url.href.length > 1024 || !hosts.includes(url.host)) {
      throw new Error('請使用清單內來源的 HTTPS 直接網址。');
    }
    return {label, url:url.href};
  })};
  for (const lang of ['zh', 'en']) {
    edition[lang] = Object.fromEntries(Object.entries(fields).map(([field, max]) =>
      [field, plain(input[lang]?.[field], max)]));
  }
  return edition;
}
