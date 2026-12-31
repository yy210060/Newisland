import {budget,defaultPlan,meal,options,wages} from './shift-budget.js';
import {policies,policyRecord,restRight} from './shift-context.js';
import './shift.css';

export function openBudget(host,en,wage){
  const tr=(zh,eng)=>en?eng:zh;
  const initial={...defaultPlan,wage:wages.includes(wage)?wage:defaultPlan.wage};
  const choice=(name,title,values)=>`<label>${title}
    <select name="${name}">${Object.entries(values).map(([key,caption])=>
      `<option value="${key}" ${key===String(initial[name])?'selected':''}>${caption}</option>`).join('')}</select></label>`;
  const plans={view:tr('逛觀景台','Lookout'),study:tr('買書自修','Study'),park:tr('公園散步','Park')};
  const amount=n=>en?n+' coins':n+' 島幣';
  const time=n=>en?n+' min':n+' 分';
  const fees={view:tr('門票','Ticket'),study:tr('人權入門書','Human rights book'),park:tr('入園','Entry')};

  const selected=Object.fromEntries(Object.entries(policies).map(([id,p])=>[id,p.labels[Number(en)]]));
  const checkbox=(name,label)=>`<label class="shift-check"><input type="checkbox" name="${name}">${label}</label>`;
  host.innerHTML=`
    <p>${tr('下班後有 90 分鐘，先留 '+meal+' 島幣吃飯。這是教學模擬，不扣款，也不更動行程。','Plan 90 minutes after work. Set aside '+meal+' coins for food. This simulation leaves balances and schedules unchanged.')}</p>
    <form class="shift-form">
      <div class="shift-grid">
        ${choice('wage',tr('本班收入','Shift pay'),Object.fromEntries(wages.map(n=>[n,amount(n)])))}
        ${choice('home',tr('分攤房租','Rent share'),{far:tr('住遠 · 5','Far · 5'),near:tr('住近 · 10','Near · 10')})}
        ${choice('travel',tr('單程通勤','One-way trip'),{bus:tr('公車 · 3','Bus · 3'),walk:tr('步行 · 0','Walk · 0')})}
        ${choice('policy',tr('比較的政策','Policy to try'),selected)}
      </div>
      ${choice('plan',tr('下班後想做的事','After work'),plans)}
      <span data-activity-cost role="status"></span>
      ${checkbox('extra',tr('加班 35 分鐘，多賺 8 島幣','Work 35 extra minutes for 8 coins'))}
      ${checkbox('repair',tr('臨時修理費 6 島幣','Pay 6 coins for an urgent repair'))}
      <div class="shift-output" role="status" aria-atomic="true"></div>
      <div class="shift-foot">
        <details><summary>${tr('休息權與臺灣政策','Rest and public policy')}</summary>
          <p>${tr('時間、費用與政策效果是教學假設。島幣和新臺幣沒有換算關係，試算不判定申請資格。','The costs, times and policy effects are fictional. Coins have no cash equivalent. This does not assess eligibility.')}</p>
          ${restRight(en)}
          <div data-policy></div>
        </details>
        <button type="reset" class="plain">${tr('還原試算','Reset')}</button>
      </div>
    </form>`;
  const form=host.querySelector('form'),fields=form.elements;
  const record=host.querySelector('[data-policy]');
  const output=host.querySelector('.shift-output');
  function report(key,title,result){
    const remainder=(number,unit)=>tr(number<0?'差 ':'餘 ',number<0?'Short ':'Left ')+unit(Math.abs(number));
    return `<div data-result="${key}" data-possible="${result.possible}">
      <strong>${title}</strong><span>${remainder(result.money,amount)}</span><span>${remainder(result.time,time)}</span>
    </div>`;
  }
  function update(){
    const plan={...Object.fromEntries(new FormData(form)),wage:Number(fields.wage.value),
      extra:fields.extra.checked,repair:fields.repair.checked};
    const {earned,spent,journey,before,after,change}=budget(plan);
    const [cost,minutes]=options.plan[plan.plan];
    host.querySelector('[data-activity-cost]').textContent=fees[plan.plan]+' '+amount(cost)+' · '+time(minutes);
    const effect={
      rent:tr('假設分攤的房租少 4 島幣。','Assume a 4-coin rent subsidy.'),
      pass:tr('假設已有月票，這趟公車不另收費。月票費另計。','Assume you already hold a pass. No extra bus fare. The pass itself is excluded.'),
      pay:tr('假設班薪至少 38 島幣。','Assume base pay is at least 38 coins.')
    }[plan.policy];
    const reflection=after.time<0?tr('還缺時間。換住處或通勤方式，能保留多少休息時間？','Time is a barrier. Could a different home or trip help?'):
      !change?tr('這項政策沒有改變這次的預算。換個條件再比較。','This measure does not affect this plan. Try changing a condition.'):
      !after.possible?tr('仍有缺口。哪筆支出最難調整？','A gap remains. Which cost is hardest to change?'):
      !before.possible?tr('同樣的時間，原本負擔不起的選擇現在可行了。','The same activity now fits the budget and the time available.'):
      tr('兩種安排都可行。若有臨時支出，還有多少餘裕？','Both plans work. How much room is there for an unexpected cost?');
    output.innerHTML=`<p>${tr('收入 '+earned+' － 支出 '+spent+' 島幣 · 通勤 '+journey+' 分鐘','Income '+earned+' − costs '+spent+' coins · '+journey+' min travel')}</p>
      <div class="shift-grid">${report('before',tr('原來的安排','Current plan'),before)}${report('after',selected[plan.policy],after)}</div>
      <p>${effect} ${reflection}</p>`;
    if(record.dataset.policy!==plan.policy){
      record.dataset.policy=plan.policy;
      record.innerHTML=policyRecord(plan.policy,en);
    }
  }
  form.addEventListener('change',update);
  // A native reset restores select and checkbox defaults after dispatching the event.
  form.addEventListener('reset',()=>setTimeout(update,0));
  form.addEventListener('submit',event=>event.preventDefault());
  update();
}
