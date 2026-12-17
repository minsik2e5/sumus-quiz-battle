// ads.html의 광고 소재(A/B/C x 가로·정사각)를 PNG로 저장한다. 사용법: node render-ads.js [출력 폴더]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const out = path.resolve(process.argv[2] || 'ads-out');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 1200 } });
  await page.goto('file://' + path.resolve('ads.html'));
  await page.waitForSelector('body[data-ready="1"]');
  await page.evaluate(() => document.fonts.ready);
  for (const el of await page.$$('.ad')) {
    const id = await el.getAttribute('id');
    const file = path.join(out, 'ad-' + id + '.png');
    await el.screenshot({ path: file });
    console.log(file);
  }
  await browser.close();
})();
