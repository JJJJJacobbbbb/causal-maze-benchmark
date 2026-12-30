'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const E=require('../src/engine'),levels=require('../src/levels'),solve=require('./solve.cjs');
(async()=>{
 const artifact=process.env.CAUSAL_HTML||path.resolve('dist/Causal-Maze.html'),errors=[],requests=[];
 console.log('Artifact SHA-256:',createHash('sha256').update(fs.readFileSync(artifact)).digest('hex'));
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [width,height] of [[768,1024],[820,1180]])for(const locale of ['zh-CN','en-US']){
   const c=await b.newContext({viewport:{width,height},locale,offline:true,isMobile:true,hasTouch:true});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
   await p.goto(pathToFileURL(artifact).href);await p.waitForSelector('#target-board');
   assert.equal(await p.locator('#inline-plan,#plan,.preview-cell,#forecast,#next-read').count(),0);
   const m=E.parse(levels[2]),s=E.initial(m),a=solve(levels[2]).path[0];
   await p.locator('[data-level="2"]').tap();const target=await p.locator('#target-board').evaluate(c=>c.toDataURL());
   await p.locator('button[data-action="'+a+'"]').tap();
   assert.deepEqual(await p.evaluate(()=>__CAUSAL_STATE__()),E.step(m,s,a));
   assert.equal(await p.locator('#target-board').evaluate(c=>c.toDataURL()),target);
   let v=await p.evaluate(()=>{
    const rect=n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,r.width,r.height]};
    return {w:innerWidth,h:innerHeight,sw:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),sh:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight),canvases:[...document.querySelectorAll('#board,#target-board')].map(rect),controls:[...document.querySelectorAll('button[data-action],#language,#help,#undo,#reset,#show-archive,#show-history,[data-level]')].map(rect)}
   });
   assert.ok(v.sw<=v.w+1&&v.sh<=v.h+1,JSON.stringify(v));assert.equal(v.canvases.length,2);
   assert.ok(v.canvases.every(r=>r[0]>=0&&r[1]>=0&&r[2]<=v.w+1&&r[3]<=v.h+1&&r[4]>=120&&r[5]>=48),JSON.stringify(v));
   assert.ok(v.canvases[1][4]/v.canvases[0][4]<=.85&&v.canvases[1][5]/v.canvases[0][5]<=.85,JSON.stringify(v));
   assert.ok(v.controls.every(r=>r[0]>=0&&r[1]>=0&&r[2]<=v.w+1&&r[3]<=v.h+1&&r[4]>=44&&r[5]>=44),JSON.stringify(v));
   await p.locator('#show-archive').tap();assert.ok(await p.locator('#future').isVisible());
   await p.locator('#archive-panel [data-close-sheet]').tap();assert.deepEqual(await p.evaluate(()=>__CAUSAL_STATE__()),E.step(m,s,a));
   console.log('PASS V18 supplementary portrait tablet dual-map and touch state',width,height,locale);await c.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
