// 把设计图网页截成 2 倍清晰度的 JPG | Capture the sheet pages as JPGs at 2x resolution
const { chromium } = require('playwright');
(async () => {
  const a = process.argv.slice(2),
    b = await chromium.launch(),
    p = await b.newPage({ viewport: { width: 1920, height: 1200 }, deviceScaleFactor: 2 });
  for (let i = 0; i < a.length; i += 3) {
    await p.goto('file://' + a[i]);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((m) => m.decode())]));
    await p.locator(a[i + 1]).screenshot({ path: a[i + 2], type: 'jpeg', quality: 94 });
    console.log(a[i + 2]);
  }
  await b.close();
})();
