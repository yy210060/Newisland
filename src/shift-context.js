import {externalLink} from './ui.js';
import {textBlockAttributes} from './text-selection.js';

// Checked against the dated government notices. Keep actual monetary units
// and eligibility separate from the invented parameters in the exercise.
export const policies={
  rent:{
    labels:['租金補貼','Rent aid'],
    note:['2026 年中央擴大租金補貼依家庭所得、住宅持有與租賃條件等審查，金額有分級上限。','Taiwan’s 2026 rent subsidy considers household income, home ownership and tenancy conditions. Payment caps vary by category.'],
    source:['國土管理署 · 2026 年租金補貼公告','National Land Management Agency · 2026 rent subsidy'],
    url:'https://www.nlma.gov.tw/ch/legislation/regsearch/7243'
  },
  pass:{
    labels:['已有通勤月票','Travel pass'],
    note:['基北北桃 TPASS 於 2023 年 7 月 1 日上路。當時售價新臺幣 1,200 元，啟用後 30 天內可不限次數搭乘適用路線。','The Taipei metropolitan TPASS launched on 1 July 2023 at NT$1,200 for unlimited trips on participating routes over 30 days from activation.'],
    source:['新北市交通局 · 月票上路公告','New Taipei City · TPASS launch'],
    url:'https://www.ntpc.gov.tw/ch/home.jsp?dataserno=202306300045&id=28'
  },
  pay:{
    labels:['提高班薪下限','Pay floor'],
    note:['臺灣自 2026 年 1 月 1 日起，最低工資為每月新臺幣 29,500 元、每小時新臺幣 196 元。月薪與時薪各有適用方式。','From 1 January 2026, Taiwan set minimum pay at NT$29,500 per month or NT$196 per hour. The two rates apply to different pay arrangements.'],
    source:['勞動部 · 歷年最低工資','Ministry of Labor · Minimum wage history'],
    url:'https://www.mol.gov.tw/1607/28162/28166/28180/99861/28184/29016/'
  }
};

export function policyRecord(id,en,plain=false){
  const policy=policies[id],lang=Number(en);
  return '<p'+(plain?' '+textBlockAttributes:'')+'>'+policy.note[lang]+'</p>'+
    externalLink([policy.source[lang],policy.url],'source-link');
}

export function restRight(en,plain=false){
  const label=en?'Universal Declaration of Human Rights, art. 24 (PDF)':'《世界人權宣言》第 24 條（英文 PDF）';
  const url='https://india.un.org/sites/default/files/2023-11/UDHR%202017%20text%20English_print%20%281%29.pdf#page=13';
  const text=en?'Everyone has the right to rest and leisure, including reasonable limits on working hours.':'人人都享有休息與休閒的權利，包括合理限制工作時間。';
  return '<p'+(plain?' '+textBlockAttributes:'')+'>'+text+'</p>'+externalLink([label,url],'source-link');
}

export function budgetText(en){
  const tr=(zh,eng)=>en?eng:zh;
  return `<div data-budget-text translate="no">
    <h3 ${textBlockAttributes}>${tr('生活試算 · 一班薪水能做什麼？','One shift, one evening')}</h3>
    <p ${textBlockAttributes}>${tr('這是本站的教學假設。島幣與新臺幣沒有換算關係。','This exercise uses fictional costs and times. Island coins have no exchange rate with Taiwan dollars.')}</p>
    <p ${textBlockAttributes}>${tr('一班賺 34 島幣，餐費 12、分攤房租 5、搭車 3，剩下 14。觀景台門票要 18，還差 4。下班後有 90 分鐘，搭車要 20 分鐘，參觀要 40 分鐘。','A shift pays 34 coins. After a meal (12), rent (5) and a bus ride (3), 14 remain. An 18-coin ticket leaves a 4-coin gap. Of the 90 minutes after work, travel takes 20 and the visit takes 40.')}</p>
    <p ${textBlockAttributes}>${tr('如果多工作 35 分鐘賺 8 島幣，買得起票，時間卻差 5 分鐘。如果可領 4 島幣租金補貼，不加班也買得起票，還有 30 分鐘。哪些選擇取決於時間，哪些取決於收入？','Working 35 more minutes for 8 coins covers the ticket but leaves you 5 minutes short. A 4-coin rent subsidy would cover it without overtime and leave 30 minutes. Which choices depend on time and which on income?')}</p>
    ${restRight(en,true)}
    <h4 ${textBlockAttributes}>${tr('對照臺灣的政策','Compare with policies in Taiwan')}</h4>
    ${Object.keys(policies).map(id=>'<div tabindex="-1" id="text-policy-'+id+'">'+policyRecord(id,en,true)+'</div>').join('')}
  </div>`;
}
