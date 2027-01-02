// Plans the arms and the face of the bat for every batting action and writes src/render/grips.ts. Needs `npx vite --port 5173` running and Playwright's Chromium.
// All of them take about a minute, on three pages at once; `node tools/grips.cjs flick,ramp` does only those.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), file = path.join(__dirname, '../src/render/grips.ts');
(async () => {
  const old = {}; for (const m of fs.readFileSync(file, 'utf8').matchAll(/^  (\w+): (\{.*\}),$/gm)) old[m[1]] = m[2].replace(/^\{ | \}$/g, '');
  const names = (process.argv[2] ? process.argv[2].split(',') : Object.keys(old)).filter((k) => k !== 'trigger'), n = Math.min(3, names.length), b = await chromium.launch();
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 300)));
    await p.goto('http://localhost:5173/lab.html?set=grips&w=10&h=10&only=' + names.filter((_, j) => j % n === i).join(',')); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 280000, polling: 500 });
    const { res, worst } = await p.evaluate(() => window.grips); for (const k in res) { if (k !== 'trigger' || !i) console.log(k.padEnd(16), worst[k]); old[k] = `L: [${res[k].L}], R: [${res[k].R}], B: [${res[k].B}]`; }
  }));
  fs.writeFileSync(file, `/** Written by tools/grips.cjs. For every GRIP_STEP: elbow turn, hand round the handle and hand along it for each arm, and how far the face of the bat is turned, in degrees. */\nexport const GRIPS: Record<string, { L: number[]; R: number[]; B: number[] }> = {\n${Object.entries(old).map(([k, v]) => `  ${k}: { ${v} },`).join('\n')}\n};\n`); await b.close();
})();
