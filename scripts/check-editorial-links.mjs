import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { textArticle } from '../src/text-content.js';

export function classifyLink(status) {
  if (status >= 200 && status < 300) return '正常';
  if (status === 404 || status === 410) return '確認失效';
  if ([401, 403, 429].includes(status)) return '可能被擋／限流';
  if (!status || status === 408 || status >= 500) return '暫時錯誤';
  return '需人工複查';
}

async function check(url) {
  let status = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(9000),
        headers: { accept: 'text/html,application/pdf,*/*;q=0.8' } });
      status = response.status;
      await response.body?.cancel();
    } catch {
      status = 0;
    }
    if (classifyLink(status) === '正常') break;
    if (!attempt) await wait(900);
  }
  return { url, status, category: classifyLink(status) };
}

async function main() {
  const urls = [...new Set([...textArticle().matchAll(/href="(https:\/\/[^"]+)"/g)].map(([, href]) =>
    href.replaceAll('&amp;', '&').split('#')[0]))].sort();
  const results = [];
  for (let i = 0; i < urls.length; i += 6) results.push(...await Promise.all(urls.slice(i, i + 6).map(check)));
  console.log('# 東吳人權島外部連結檢查');
  for (const category of ['確認失效', '可能被擋／限流', '暫時錯誤', '需人工複查', '正常']) {
    const rows = results.filter(result => result.category === category);
    console.log(`\n## ${category}（${rows.length}）`);
    if (category !== '正常') for (const { status, url } of rows) console.log(`- ${status || '無 HTTP 回應'} <${url}>`);
  }
  if (results.some(result => result.category === '確認失效')) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
