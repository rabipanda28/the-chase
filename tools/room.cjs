// Measures how much room the batter's body takes up in every stroke and writes src/render/room.ts. Run it after a batting pose changes.
// Needs `npx vite --port 5173` running and Playwright's Chromium.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), out = path.join(__dirname, '../src/render/room.ts');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 300)));
  await p.goto('http://localhost:5173/?norender&quality=low&auto=1&speed=1&seed=5'); await p.waitForFunction(() => window.chase && chase.bot && chase.dir.s, null, { timeout: 40000 });
  const r = await p.evaluate(async () => {
    const P = await import('/src/render/poses.ts'), d = chase.dir, a = d.batter(d.s.striker), acts = { leave: P.LEAVE }, res = {}; d.update = () => {}; a.look = null; for (const k in P.SHOT_ANIMS) acts[k] = P.SHOT_ANIMS[k].act;
    for (const k in acts) {
      a.contact = null; a.place(0, 8.84, Math.PI); a.act(acts[k], 0, 0); for (let t = 0; t < 0.7; t += 1 / 60) a.update(1 / 60); a.group.updateMatrixWorld(true);
      const j = (n) => a.jointWorld(n).clone(), parts = [['Pelvis', 'Spine2', 0.13], ['Spine2', 'Neck', 0.12], ['Head', 'Head', 0.12], ['L Thigh', 'L Calf', 0.08], ['R Thigh', 'R Calf', 0.08], ['L Calf', 'L Foot', 0.07], ['R Calf', 'R Foot', 0.07], ['L UpperArm', 'L Forearm', 0.05], ['R UpperArm', 'R Forearm', 0.05]].map(([x, y, R]) => [j(x), j(y), R + 0.045]);
      res[k] = []; for (let i = 0; i < 9; i++) { const h = (0.1 + i * 0.2) * a.scale; let lo = 9, hi = -9; for (const [x, y, R] of parts) for (let q = 0; q <= 12; q++) { const v = x.clone().lerp(y, q / 12), dy = v.y - h; if (Math.abs(dy) < R) { const w = Math.sqrt(R * R - dy * dy); lo = Math.min(lo, v.x - w); hi = Math.max(hi, v.x + w); } } res[k].push(lo > hi ? null : [+(lo / a.scale).toFixed(2), +(hi / a.scale).toFixed(2)]); }
    } return res;
  });
  fs.writeFileSync(out, `/** Written by tools/room.cjs. For every stroke, the room the body takes up across the pitch as the ball goes by, in metres from the batter's place: one pair for each 20 cm of height from 10 cm up. */\nexport const ROOM: Record<string, ([number, number] | null)[]> = {\n${Object.entries(r).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`); await b.close();
})();
