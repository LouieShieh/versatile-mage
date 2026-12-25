// 把 SVG 或网页截成 PNG | Rasterise SVG markup or HTML pages to PNG.
// 用法 | usage: node raster.js jobs.json    [{ width, height, svg | page, out }]
const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const { width, height, svg, page: file, out } of jobs) {
    await page.setViewportSize({ width, height });
    if (svg) await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
    else await page.goto('file://' + file);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out, omitBackground: Boolean(svg), fullPage: Boolean(file) });
  }
  await browser.close();
})();
