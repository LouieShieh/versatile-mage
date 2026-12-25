// SVG -> PNG，用 Chromium 渲染 | rasterise SVG files with Chromium
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const jobs = process.argv.slice(2);
  const b = await chromium.launch();
  await Promise.all(
    [0, 1, 2].map(async (w) => {
      const p = await b.newPage();
      for (let i = w; i < jobs.length; i += 3) {
        const f = jobs[i];
        const s = fs.readFileSync(f, 'utf8');
        const m = s.match(/width="(\d+)" height="(\d+)"/);
        await p.setViewportSize({ width: +m[1], height: +m[2] });
        await p.setContent('<style>*{margin:0}svg{display:block}</style>' + s);
        await p.screenshot({ path: f.replace(/\.svg$/, '.png') });
      }
    }),
  );
  await b.close();
})();
