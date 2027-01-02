// Plans the arms for every batting action and writes src/render/grips.ts. Needs `npx vite --port 5173` running and Playwright's Chromium.
// All of them take about a minute; `node tools/grips.cjs flick,ramp` does only those, on the backlift already saved.
// `node tools/grips.cjs open,leave,pull` keeps what is saved for those and plans only the way out of the stance again.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 300)));
  await p.goto('http://localhost:5173/lab.html?set=grips&w=10&h=10' + (process.argv[2] ? '&only=' + process.argv[2] : '')); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 118000 });
  const { res, worst } = await p.evaluate(() => window.grips); for (const k in worst) console.log(k.padEnd(16), worst[k]);
  fs.writeFileSync(path.join(__dirname, '../src/render/grips.ts'), `/** Written by tools/grips.cjs. For every GRIP_STEP: elbow turn, hand round the handle, hand along it, in degrees. */\nexport const GRIPS: Record<string, { L: number[]; R: number[] }> = {\n${Object.entries(res).map(([k, v]) => `  ${k}: { L: [${v.L}], R: [${v.R}] },`).join('\n')}\n};\n`); await b.close();
})();
