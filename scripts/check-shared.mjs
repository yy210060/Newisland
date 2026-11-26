import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4181';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const weather = { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, modelTime: '2026-11-24T13:00', fetchedAt: Date.now() };

async function visit(context) {
  await context.route('**/api/weather', route => route.fulfill({ json: weather }));
  const page = await context.newPage();
  page.on('pageerror', error => console.error('Browser error:', error.message));
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.locator('#viewport canvas').waitFor();
  return page;
}

try {
  const visitorA = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  const visitorB = await browser.newContext({ reducedMotion: 'reduce', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  const pageA = await visit(visitorA);
  await pageA.getByRole('button', { name: '島民與設施' }).click();
  await pageA.getByRole('button', { name: '等待認領', exact: true }).click();
  await pageA.getByText('資料已同步', { exact: false }).waitFor();
  const resident = 'resident-07';
  const pet = 'pet-4';

  const request = await visitorA.request.get(`${origin}/api/residents`);
  assert.ok(request.ok());
  const old = (await request.json()).records.find(record => record.id === resident);
  if (old?.mine) await visitorA.request.delete(`${origin}/api/residents`, { data: { id: resident } });

  await pageA.locator(`[data-value="${resident}"]`).click();
  await pageA.getByRole('button', { name: '認領這位居民', exact: true }).click();
  await pageA.getByLabel('暱稱').fill('測試訪客甲');
  await pageA.getByLabel('想說的話').fill('想繼續了解公園設計和障礙平權。');
  assert.equal(await pageA.locator('[name=mobility]').count(), 0);
  await pageA.locator('[name=outfit]').selectOption('moss');
  await pageA.locator('#outfit-current').getByText('林地綠').waitFor();
  await pageA.getByRole('button', { name: '確認認領' }).click();
  await pageA.getByRole('heading', { name: '測試訪客甲', exact: true }).waitFor();
  await pageA.getByRole('button', { name: '返回名冊', exact: true }).click();
  await pageA.getByRole('button', { name: '貓狗名冊', exact: true }).click();
  await pageA.locator(`[data-value="${pet}"]`).click();
  await pageA.getByRole('button', { name: '認領這隻毛孩' }).click();
  await pageA.getByLabel('暱稱').fill('測試橘貓');
  await pageA.getByRole('button', { name: '確認認領' }).click();
  await pageA.getByText('與測試訪客甲一起生活。', { exact: false }).waitFor();
  await pageA.getByRole('button', { name: '關閉', exact: true }).click();

  const pageB = await visit(visitorB);
  await pageB.getByRole('button', { name: '島民與設施' }).click();
  await pageB.getByRole('button', { name: '已認領居民', exact: true }).click();
  await pageB.getByRole('button', { name: /測試訪客甲/ }).waitFor();
  await pageB.locator(`[data-value="${resident}"]`).click();
  assert.equal(await pageB.getByRole('button', { name: '編輯認領資料' }).count(), 0);
  assert.equal(await pageB.locator('.resident-card-art .resident-art').evaluate(avatar => avatar.style.getPropertyValue('--shirt')), '#6d8d61');
  assert.equal((await visitorB.request.put(`${origin}/api/residents`, { data: { id: resident, nickname: '無權編輯' } })).status(), 403);
  await pageB.getByRole('button', { name: '島幣帳本' }).click();
  await pageB.getByText('餘額', { exact: true }).waitFor();
  await pageB.getByRole('button', { name: '關閉', exact: true }).click();

  const [aRace, bRace] = await Promise.all([
    visitorA.request.post(`${origin}/api/animals`, { data: { id: 'pet-12', nickname: '甲犬' } }),
    visitorB.request.post(`${origin}/api/animals`, { data: { id: 'pet-12', nickname: '乙犬' } })
  ]);
  assert.deepEqual([aRace.status(), bRace.status()].sort(), [201, 409]);
  await (aRace.status() === 201 ? visitorA : visitorB).request.delete(`${origin}/api/animals`, { data: { id: 'pet-12' } });

  await pageA.getByRole('button', { name: '想法廣場', exact: true }).click();
  await pageA.getByLabel('暱稱').fill('驗收訪客');
  await pageA.locator('[name="island"]').selectOption('children');
  const message = `孩子可以如何參與遊戲場規劃？測試 ${Date.now()}`;
  await pageA.getByLabel('你的想法').fill(message);
  await pageA.getByLabel('同意在島上公開顯示這則留言').check();
  await pageA.getByRole('button', { name: '發布想法' }).click();
  await pageA.getByText(message, { exact: true }).waitFor();
  await pageB.getByRole('button', { name: '想法廣場', exact: true }).click();
  await pageB.getByLabel('篩選議題').selectOption('children');
  await pageB.getByText(message, { exact: true }).waitFor();
  const reply = '可以先走訪校園，聽聽孩子想玩什麼。';
  const questionB = pageB.locator('.plaza-feed article').filter({ hasText: message });
  await questionB.getByRole('button', { name: /回覆（0）/ }).click();
  await questionB.getByLabel('回覆暱稱').fill('驗收回覆者');
  await questionB.getByLabel('你的回覆').fill(reply);
  await questionB.getByLabel('同意公開顯示這則回覆').check();
  await questionB.getByRole('button', { name: '送出回覆' }).click();
  await questionB.getByText(reply, { exact: true }).waitFor();

  await pageA.reload({ waitUntil: 'domcontentloaded' });
  await pageA.getByRole('button', { name: '想法廣場', exact: true }).click();
  await pageA.getByLabel('篩選議題').selectOption('children');
  const questionA = pageA.locator('.plaza-feed article').filter({ hasText: message });
  await questionA.getByRole('button', { name: /回覆（1）/ }).click();
  await questionA.getByText(reply, { exact: true }).waitFor();
  await pageB.getByRole('button', { name: '關閉', exact: true }).click();
  await pageB.getByRole('button', { name: '沿線列車' }).click();
  await pageB.getByText('沿線停靠站', { exact: true }).click();
  assert.equal(await pageB.locator('#dialog ol li').count(), 9);
  await pageB.getByRole('button', { name: '看看穿山隧道' }).click();
  await pageB.getByRole('button', { name: '群島全景', exact: true }).click();
  await pageB.getByRole('button', { name: /台北 24/ }).click();
  await pageB.getByRole('heading', { name: '台北天氣', exact: true }).waitFor();
  await pageB.getByText('24°C · 多雲', { exact: true }).waitFor();

  assert.equal((await visitorA.request.delete(`${origin}/api/residents`, { data: { id: resident } })).status(), 200);
  const animals = await (await visitorB.request.get(`${origin}/api/animals`)).json();
  assert.equal(animals.records.find(record => record.id === pet).companion, null);
  assert.equal((await visitorA.request.delete(`${origin}/api/animals`, { data: { id: pet } })).status(), 200);
  console.log('Shared browser flows passed: claims, pets, permissions, race, ledger, plaza, rail and weather.');
} finally { await browser.close(); }
