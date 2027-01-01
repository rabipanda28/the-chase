// Makes the picture behind the loading page and the front page. With the dev server on 5191 (npx vite --port 5191):
//   node tools/poster.cjs some/empty/folder
// then save its tall.png and wide.png as public/loading-tall.jpg and public/loading-wide.jpg, quality 84.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const out = path.resolve(process.argv[2]), b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, q] of [['bat', 'pose=slogSweep&t=0.95&cam=1,0.55,4,1.0&fov=30'], ['bowl', 'pose=b-sling&t=0.57&cam=-1,0.6,4.2,1.02&fov=30']]) {
    const p = await b.newPage({ viewport: { width: 1500, height: 1700 } }); await p.goto(`http://localhost:5191/lab.html?set=poster&cols=1&w=1500&h=1700&${q}`); await p.addStyleTag({ content: 'html,body{background:transparent!important}' });
    await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); await p.screenshot({ path: `${out}/${n}.png`, omitBackground: true }); await p.close();
  }
  for (const [n, width, height] of [['tall', 860, 1864], ['wide', 1600, 900]]) { const p = await b.newPage({ viewport: { width, height } }); await p.goto(`file://${__dirname}/poster.html?bat=${out}/bat.png&bowl=${out}/bowl.png`); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${n}.png` }); await p.close(); }
  await b.close();
})();
