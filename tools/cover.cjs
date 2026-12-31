// Takes the loading page's pictures from the game. With the dev server on 5173:
//   node tools/cover.cjs straightDrive 1 tall.png 0.25 430 932 2 0      upright
//   node tools/cover.cjs straightDrive 1 wide.png 0.25 960 540 2 1      sideways
// then save them as public/loading-tall.jpg and public/loading-wide.jpg.
const {chromium}=require('playwright');(async()=>{const [shot,loft,out,us,W='375',H='708',S='1',only='']=process.argv.slice(2),x='-0.05',h='0.5';const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:+W,height:+H},deviceScaleFactor:+S});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));
await p.goto('http://localhost:5173/?norender&quality=high&debug');await p.waitForFunction(()=>window.chase,null,{timeout:60000});
await p.addStyleTag({content:'#hud,#screen,body>div:not(:has(canvas)){display:none!important}'});
await p.evaluate(async([shot,loft,X,H])=>{const c=chase,T=await import('/node_modules/.vite/deps/three.js').catch(()=>null);window.raw=c.step.bind(c);const fr=c.frame.bind(c);c.frame=()=>{};window.S=async(f,x=9000)=>{for(let i=0;i<x&&!f();i++){raw(1/60);await 0;await 0;await 0}};
c.dbg.seed=5;c.seedUsed=false;c.wants=()=>false;c.start('medium');c.screens.hide();const bo=c.dir.bowl.bind(c.dir);c.dir.bowl=(d,...r)=>{Object.assign(d,{x:X,height:H,pitchM:4.52,length:'full',kind:'pace',kph:108,move:0,hitsStumps:false,wide:false,noBall:false});return bo(d,...r)};void c.playMatch();await S(()=>c.shotDone);if(c.hud.lofted!==loft)c.toggleLoft();c.choose(shot);
window.draw=v=>{c.dbg.skipRender=false;const s=c.step;c.step=()=>{};const cam=c.dir.stage.camera;const P=[[[-1.95,.4,4.55],[.0,1.0,8.6],47],[[-1.75,.4,4.95],[1.6,1.22,8.6],42]][v];cam.clearViewOffset();cam.position.set(...P[0]);cam.fov=P[2];cam.lookAt(...P[1]);cam.updateProjectionMatrix();cam.updateMatrixWorld();fr(0);c.step=s;c.dbg.skipRender=true}},[shot,loft==='1',+x,+h]);
for(const u of us.split(',').map(Number)){await p.evaluate(async u=>{const c=chase;await S(()=>c.dir.running&&c.dir.t-c.dir.tc>=u,3000)},u);for(const v of only?only.split(',').map(Number):[0]){await p.evaluate(v=>{draw(v);draw(v)},v);await p.screenshot({path:out})}}
await b.close()})()
