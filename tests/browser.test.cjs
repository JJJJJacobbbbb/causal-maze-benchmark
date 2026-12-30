'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto'),{chromium}=require('playwright');
const solve=require('./solve.cjs'),levels=require(process.env.CAUSAL_LEVELS||'../src/levels');
const E=require(process.env.CAUSAL_ENGINE||'../src/engine'),O=require(process.env.CAUSAL_OBJECTIVES||'../src/objectives');
const KEY={U:'ArrowUp',L:'ArrowLeft',W:'Space',R:'ArrowRight',D:'ArrowDown'};
const screens=path.resolve('docs/screenshots'),artifact=process.env.CAUSAL_HTML||path.resolve('dist/因果迷宫.html'),url=pathToFileURL(artifact).href;
const artifactSha256=createHash('sha256').update(fs.readFileSync(artifact)).digest('hex');
const rows=[
 [360,780,true],[390,844,true],[1024,768,true],[1180,820,true],[1280,720,false],[1366,768,false],[844,390,true],[768,1024,true],[820,1180,true]
];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const tests=[],errors=[],requests=[],bounds=[],witnesses=[],layoutFailures=[];
 const quick=process.env.CAUSAL_LAYOUT_ONLY==='1';
 const uiChecks={persistence:0,terminal:0,nextResume:0,feedbackEvents:0,feedbackSettled:0,targetContacts:0,targetPixelChecks:0,reducedMotion:0,rapidInput:0};
 const trailChecks={states:0,edgeComparisons:0,chainEdgeComparisons:0,retracedStates:0,branchStates:0,maxDegree:0,fixtures:0,pixelChecks:0};
 fs.mkdirSync(screens,{recursive:true});
 const mark=(name,detail={})=>{tests.push({name,...detail});console.log('PASS',name)};
 console.log('Artifact SHA-256:',artifactSha256);
 const state=page=>page.evaluate(()=>__CAUSAL_STATE__());
 const watch=(page,label)=>{
   page.on('pageerror',e=>errors.push({label,error:String(e)}));
   page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push({label,url:r.url()})});
 };
 const click=(page,selector,touch)=>touch?page.locator(selector).tap():page.locator(selector).click();
 const action=(page,a,touch)=>touch?click(page,'button[data-action="'+a+'"]',true):page.keyboard.press(KEY[a]);
 const settle=page=>page.waitForFunction(()=>document.querySelector('#board').dataset.feedbackActive==='false');
 const fresh=async(page,i,touch)=>{await click(page,'[data-level="'+i+'"]',touch);if(await page.locator('#result').isVisible())await click(page,i<2?'#terminal-replay':'#terminal-next',touch);else await click(page,'#reset',touch)};
 const boardPixels=page=>page.locator('#board').evaluate(c=>c.toDataURL());
 const snap=async(page,name)=>{await page.waitForTimeout(260);await page.screenshot({path:path.join(screens,name+'.png'),fullPage:false,animations:'disabled'})};
 const canvasSnap=async(page,name)=>{
   const uri=await page.locator('#board').evaluate(c=>c.toDataURL('image/png'));
   fs.writeFileSync(path.join(screens,name+'.png'),Buffer.from(uri.split(',')[1],'base64'));
 };
 const cmp=async(page,expected,label)=>{
   assert.deepEqual(await state(page),expected,label);
   const meta=await page.locator('#board').evaluate(c=>({cable:JSON.parse(c.dataset.cable),powered:JSON.parse(c.dataset.powered),doors:JSON.parse(c.dataset.doors),edges:JSON.parse(c.dataset.trailEdges),chains:JSON.parse(c.dataset.trailChains)}));
   assert.deepEqual({cable:meta.cable,powered:meta.powered,doors:meta.doors},{cable:expected.cable,powered:expected.powered,doors:expected.doors},label+' rendered cable/gate/plate metadata diverges');
   const key=p=>p.x+','+p.y,edgeKey=(a,b)=>[a,b].sort().join('|'),pts=expected.cable;
   const wanted=new Set(),degree=new Map();let steps=0;
   for(let i=1;i<pts.length;i++){
     if(E.same(pts[i-1],pts[i]))continue;
     assert.equal(Math.abs(pts[i-1].x-pts[i].x)+Math.abs(pts[i-1].y-pts[i].y),1,label+' non-adjacent historical positions');
     wanted.add(edgeKey(key(pts[i-1]),key(pts[i])));steps++;
   }
   const ordered=[...wanted].sort(),actual=meta.edges.map(([a,b])=>edgeKey(a,b));
   assert.deepEqual(actual.slice().sort(),ordered,label+' drawn trail edge set mismatch, duplicate or shortcut');
   const chainEdges=[];
   for(const chain of meta.chains){
     assert.ok(chain.length>=2,label+' degenerate drawn chain');
     for(let i=1;i<chain.length;i++)chainEdges.push(edgeKey(chain[i-1],chain[i]));
   }
   assert.deepEqual(chainEdges.slice().sort(),ordered,label+' drawn chains omit or repeat exact trail edges');
   for(const edge of wanted)for(const n of edge.split('|'))degree.set(n,(degree.get(n)||0)+1);
   let max=Math.max(0,...degree.values());
   trailChecks.states++;trailChecks.edgeComparisons+=actual.length;trailChecks.chainEdgeComparisons+=chainEdges.length;
   trailChecks.retracedStates+=steps>wanted.size?1:0;trailChecks.branchStates+=max>=3?1:0;trailChecks.maxDegree=Math.max(trailChecks.maxDegree,max);
 };
 async function trailPixels(page,m,s,label){
   await settle(page);
   const active=Object.entries(m.plates).filter(([tag,k])=>k==='cable'&&s.powered[tag]).map(([tag])=>{for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++)if(m.map[y][x]===tag)return{x,y}});
   const actual=await page.locator('#board').evaluate((c,info)=>{
     const ctx=c.getContext('2d'),im=ctx.getImageData(0,0,c.width,c.height),u=Math.min((c.width-16)/info.w,(c.height-16)/info.h),ox=(c.width-info.w*u)/2,oy=(c.height-info.h*u)/2;
     let plain=0,contact=0,nonlocal=0;
     for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
       const i=(y*c.width+x)*4,r=im.data[i],g=im.data[i+1],b=im.data[i+2];
       if(r===203&&g===184&&b===139)plain++;
       if(r===118&&g===88&&b===34){const local=info.active.some(p=>Math.abs(x-(ox+(p.x+.5)*u))<=u*.44&&Math.abs(y-(oy+(p.y+.5)*u))<=u*.44);if(local)contact++;else nonlocal++}
     }
     return{plain,contact,nonlocal};
   },{w:m.width,h:m.height,active});
   assert.ok(actual.plain>0,label+' ordinary thin trail has no rendered pixels');
   assert.equal(actual.nonlocal,0,label+' active contact recolor escaped powered cable tile');
   if(active.length)assert.ok(actual.contact>0,label+' missing actual locally recolored contact pixels');
   else assert.equal(actual.contact,0,label+' unpowered trail rendered contact color');
   trailChecks.pixelChecks++;
   return actual;
 }
 async function trailFixtures(page,touch,label){
   const captures=label==='zh-390x844'||label==='zh-844x390'||label==='en-1280x720';
   for(const [i,commands,name] of [[0,'R','straight'],[1,'RRLD','retrace-branch'],[2,'RRRLD','delay-retrace-branch'],[1,'RDDRUR','powered-contact']]){
     const m=expectedSolutions[i].m;await fresh(page,i,touch);
     let s=E.initial(m);await cmp(page,s,label+' trail fixture '+name+' reset');
     for(const a of commands){await action(page,a,touch);s=E.step(m,s,a);await cmp(page,s,label+' trail fixture '+name+' '+a);}
     await trailPixels(page,m,s,label+' '+name);trailChecks.fixtures++;
     if(captures){await snap(page,'v18-'+label+'-trail-'+name);await canvasSnap(page,'v18-'+label+'-trail-'+name+'-canvas-pixels')}
   }
 }
 const modeIndependent=(s,m)=>O.won(s,m.target);
 const expectedSolutions=levels.map((raw,i)=>{
   const r=solve(raw);assert.ok(r.reachable,'No solution found for '+raw.id);assert.ok(r.path,'Missing witness '+raw.id);
   const m=E.parse(raw);let s=E.initial(m);for(const a of r.path)s=E.step(m,s,a);
   assert.ok(modeIndependent(s,m),'Witness failed objective '+raw.id);
   witnesses.push({id:raw.id,path:r.path,steps:r.path.length,expanded:r.expanded});
   return {m,path:r.path};
 });
 async function load(page){
   await page.goto(url);await page.waitForSelector('#board');
   await page.waitForFunction(()=>typeof window.__CAUSAL_STATE__==='function');
 }
 async function firstScreen(page,tag){
   const info=await page.evaluate(()=>{
     const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
     const selectors=['#board','#target-board','#language','#undo','#reset','button[data-action]','[data-level]','#show-archive','#show-history','#help','#turn','#result','#terminal-back','#terminal-next','#terminal-history','#terminal-replay','#goal-count','#goal-overview','#notice','header .rules summary'];
     let els=[...new Set(selectors.flatMap(s=>[...document.querySelectorAll(s)]))].filter(visible);
     const items=els.map(e=>{
       const r=e.getBoundingClientRect();
       return {name:e.dataset.action||e.dataset.level||e.id||e.tagName.toLowerCase(),control:e.matches('button,summary,[role=button]'),disabled:e.disabled===true,top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};
     });
     const root=document.documentElement,b=document.body,v=window.visualViewport;
     return {w:innerWidth,h:innerHeight,visualWidth:v?.width||innerWidth,visualHeight:v?.height||innerHeight,scrollWidth:Math.max(root.scrollWidth,b.scrollWidth),scrollHeight:Math.max(root.scrollHeight,b.scrollHeight),scrollX,scrollY,items};
   });
   const message=tag+' '+JSON.stringify(info);
   assert.ok(info.scrollWidth<=info.w+1,message);
   assert.ok(info.scrollHeight<=info.h+1,message);
   assert.ok(Math.abs(info.scrollX)<=1&&Math.abs(info.scrollY)<=1,message);
   assert.ok(info.items.some(x=>x.name==='board'),message);
   assert.ok(info.items.some(x=>x.name==='target-board'),message);
   const current=info.items.find(x=>x.name==='board'),target=info.items.find(x=>x.name==='target-board');
   assert.ok(target.width>=120&&target.height>=48,tag+' target reference too small '+JSON.stringify(target));
   const widthRatio=target.width/current.width,heightRatio=target.height/current.height;
   assert.ok(widthRatio<=.85&&heightRatio<=.85,tag+' target must remain visually subordinate '+JSON.stringify({widthRatio,heightRatio,current,target}));
   if(info.w>=1000&&info.w>info.h)assert.ok(widthRatio>=.45&&widthRatio<=.75,tag+' desktop target/reference ratio out of sensible range '+widthRatio);
   info.targetScale={widthRatio,heightRatio};
   assert.ok(Math.min(current.right,target.right)-Math.max(current.left,target.left)<=1||Math.min(current.bottom,target.bottom)-Math.max(current.top,target.top)<=1,tag+' target and current canvases overlap');
   const result=info.items.find(x=>x.name==='result');
   const controls=result?['terminal-back','terminal-history','terminal-next']:['U','D','L','R','W','undo','reset','show-history'];
   for(const name of [...controls,'language','help','show-archive','0','1','2'])assert.ok(info.items.some(x=>x.name===name),tag+' missing visible '+name);
   if(result){
     for(const map of [current,target])assert.ok(Math.min(map.right,result.right)-Math.max(map.left,result.left)<=1||Math.min(map.bottom,result.bottom)-Math.max(map.top,result.top)<=1,tag+' completion overlaps map');
     assert.equal(await page.locator('#play-controls').isVisible(),false,tag+' regular controls still visible at win');
   }
   for(const r of info.items){
     assert.ok(r.top>=-1&&r.bottom<=info.h+1&&r.left>=-1&&r.right<=info.w+1,tag+' clipped '+JSON.stringify(r));
     if(r.control)assert.ok(r.width>=44-.01&&r.height>=44-.01,tag+' undersized '+JSON.stringify(r));
   }
   return info;
 }
 async function noForecast(page,label){
   assert.equal(await page.locator('#inline-plan,.preview-cell,#plan,#forecast,#next-read').count(),0,label+' removed forecast markup returned');
 }
 async function inspectCanvas(page,selector){
   return page.locator(selector).evaluate(c=>{
     const img=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     let pixels=0,colors=new Set();for(let i=0;i<img.length;i+=4){if(img[i+3]){pixels++;colors.add([img[i],img[i+1],img[i+2],img[i+3]].join(','));if(colors.size>140)break}}
     const meta={};for(const field of ['hero','echo','powered','doors','target','targetCableContacts','trailEdges','trailChains'])if(c.dataset[field]!==undefined)meta[field]=JSON.parse(c.dataset[field]);
     return {pixels,colors:colors.size,width:c.width,height:c.height,meta,signature:c.toDataURL()};
   });
 }
 async function targetCheck(page,m,label,signature=null,selector='#target-board'){
   assert.ok(await page.locator(selector).isVisible(),label+' target hidden');
   const c=await inspectCanvas(page,selector),t=m.target;
   assert.ok(c.pixels>0&&c.colors>=4,label+' target canvas blank');
   for(const k of ['hero','echo','doors','powered'])assert.ok(c.meta[k]!==undefined,label+' missing target render metadata '+k);
   assert.deepEqual(c.meta.hero,t.hero,label+' target body inaccurate');
   assert.deepEqual(c.meta.echo,t.echo,label+' target shadow inaccurate');
   for(const [k,v] of Object.entries(t.doors||{}))assert.equal(c.meta.doors[k],v,label+' target door '+k+' inaccurate');
   for(const [k,v] of Object.entries(t.powered||{}))assert.equal(c.meta.powered[k],v,label+' target plate '+k+' inaccurate');
   const contacts=[];for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const tag=m.map[y][x];if(m.plates[tag]==='cable'&&c.meta.powered[tag])contacts.push({tag,x,y});}
   assert.deepEqual(c.meta.targetCableContacts,contacts,label+' target cable contact markers inaccurate');
   assert.equal(c.meta.trailEdges,undefined,label+' future path leaked');assert.equal(c.meta.trailChains,undefined,label+' future chain leaked');
   uiChecks.targetContacts++;
   if(!signature){
     const values=await page.locator(selector).evaluate((c,info)=>{
       const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,u=Math.min((c.width-16)/info.w,(c.height-16)/info.h),ox=(c.width-info.w*u)/2,oy=(c.height-info.h*u)/2;
       let plain=0,local=0,nonlocal=0;
       for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4,r=d[i],g=d[i+1],b=d[i+2];if(r===203&&g===184&&b===139)plain++;if(r===118&&g===88&&b===34){if(info.contacts.some(p=>Math.abs(x-(ox+(p.x+.5)*u))<=u*.44&&Math.abs(y-(oy+(p.y+.5)*u))<=u*.44))local++;else nonlocal++}}
       return {plain,local,nonlocal}
     },{w:m.width,h:m.height,contacts});
     assert.equal(values.plain,0,label+' ordinary future trail pixels leaked');assert.equal(values.nonlocal,0,label+' target marker escapes powered tile');
     if(contacts.length)assert.ok(values.local>0,label+' visible local target contact missing');else assert.equal(values.local,0,label+' false target contact');
     uiChecks.targetPixelChecks++;
   }
   if(signature)assert.equal(c.signature,signature,label+' target changed during play');
   return c;
 }
 async function checkDrawers(page,touch,label,lang,m){
   const mini=await targetCheck(page,m,label+' miniature before drawers');
   const before=await state(page);
   for(const [btn,panel,inside,suffix] of [['#show-archive','#archive-panel','#checks','target'],['#show-history','#timeline-panel','#history','replay'],['#help','#help-panel','#help-content','help']]){
     if(await page.locator(btn).isVisible()){
       await click(page,btn,touch);
       assert.ok(await page.locator(panel).isVisible(),label+' '+panel);
       assert.ok(await page.locator(inside).isVisible(),label+' '+inside);
       if(suffix==='target'){
         const full=await targetCheck(page,m,label+' full target',null,'#future');
         assert.equal(full.width,mini.width,label+' miniature logical canvas width differs');assert.equal(full.height,mini.height,label+' miniature logical canvas height differs');assert.equal(full.signature,mini.signature,label+' miniature and full target pixels disagree');
         for(const k of ['hero','echo','doors','powered'])if(full.meta[k]!==undefined&&mini.meta[k]!==undefined)assert.deepEqual(full.meta[k],mini.meta[k],label+' target metadata disagreement '+k);
       }
       await noForecast(page,label+' drawers');
       const close=page.locator(panel+' [data-close-sheet]');
       assert.ok(await close.isVisible(),label+' close missing');
       let r=await close.boundingBox();assert.ok(r.width>=44&&r.height>=44,label+' clipped/undersize drawer close '+JSON.stringify(r));
       const win=await page.viewportSize();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=win.width+1&&r.y+r.height<=win.height+1,label+' drawer close offscreen');
       if(suffix!=='help'&&(label.includes('390x844')||label.includes('844x390'))) await snap(page,'v18-'+lang+'-'+label.replace(/^.*?([0-9]+x[0-9]+).*$/,'$1')+'-'+suffix);
       await click(page,panel+' [data-close-sheet]',touch);
       await cmp(page,before,label+' drawer altered state');
       await firstScreen(page,label+' closed '+panel);
     } else {
       assert.ok(await page.locator(inside).isVisible(),label+' neither inline '+inside+' nor drawer trigger available');
     }
   }
 }
 async function verifySharedMarks(page,m,s,label){
   await settle(page);
   // Verify visible full-tile background state, not invisible metadata alone.
   // Multiple interior corner samples stay away from actors, channel outlines, rails and path.
   const palette={body:[[86,59,28,255],[246,185,78,255]],shadow:[[23,69,77,255],[117,232,216,255]],cable:[[57,64,78,255],[255,226,116,255]],gate:[[184,68,64,255],[83,98,104,255]]};
   const marks=[];
   for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
     const tag=m.map[y][x],kind=m.gates[tag]?'gate':m.plates[tag];
     if(!kind)continue;
     const on=kind==='gate'?s.doors[tag]:s.powered[tag];
     marks.push({x,y,kind,on,name:kind+' '+tag,expected:palette[kind][on?1:0],
       bridge:kind==='cable'&&!E.same(s.hero,{x,y})&&!E.same(s.echo,{x,y})});
   }
   const actual=await page.locator('#board').evaluate((c,info)=>{
     const u=Math.min((c.width-16)/info.w,(c.height-16)/info.h),ox=(c.width-info.w*u)/2,oy=(c.height-info.h*u)/2,ctx=c.getContext('2d');
     const pixel=(q,dx,dy)=>Array.from(ctx.getImageData(Math.round(ox+(q.x+.5+dx)*u),Math.round(oy+(q.y+.5+dy)*u),1,1).data);
     return info.marks.map(q=>({corners:[[-.27,-.38],[.27,-.38],[-.27,.38],[.27,.38]].map(([dx,dy])=>pixel(q,dx,dy)),center:pixel(q,0,-.015)}));
   },{w:m.width,h:m.height,marks});
   let samples=0;
   for(let i=0;i<marks.length;i++){
     const q=marks[i],p=actual[i];
     assert.ok(p.corners.filter(v=>JSON.stringify(v)===JSON.stringify(q.expected)).length>=2,label+' rendered '+q.name+' full-cell contrast: '+JSON.stringify(p.corners));
     samples+=4;
     if(q.bridge){
       assert.deepEqual(p.center,q.on?[255,249,207,255]:q.expected,label+' visible cable '+(q.on?'bridge':'gap'));samples++;
     }
   }
   return samples;
 }
 async function legendCheck(page,label){
   const groups=await page.locator('.legend .role-key:visible').evaluateAll(es=>es.map(e=>({label:e.textContent.trim(),icons:[...e.querySelectorAll('canvas.icon')].map(c=>({key:c.dataset.icon,pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)}))})));
   assert.equal(groups.length,3,label+' three role legend groups missing');
   assert.deepEqual(groups.map(x=>x.icons),[[{key:'hero',pixels:true},{key:'body',pixels:true}],[{key:'echo',pixels:true},{key:'shadow',pixels:true}],[{key:'trail',pixels:true},{key:'cable',pixels:true}]],label+' avatar/plate pair legend absent');
   assert.ok(groups.every(x=>x.label.length>0),label+' role labels missing');
 }
 async function wallCheck(page,m,label){
   const actual=await page.locator('#board').evaluate((c,info)=>{
     const u=Math.min((c.width-16)/info.w,(c.height-16)/info.h),ox=(c.width-info.w*u)/2,oy=(c.height-info.h*u)/2,ctx=c.getContext('2d'),samples=[];
     const sample=(x,y)=>Array.from(ctx.getImageData(Math.round(ox+x*u),Math.round(oy+y*u),1,1).data);
     for(let y=0;y<info.h;y++)for(let x=0;x<info.w;x++)if(info.map[y][x]==='#'){
       samples.push(sample(x+.5,y+.5));
       if(x+1<info.w&&info.map[y][x+1]==='#')samples.push(sample(x+1,y+.5));
       if(y+1<info.h&&info.map[y+1][x]==='#')samples.push(sample(x+.5,y+1));
     }
     return samples;
   },{w:m.width,h:m.height,map:m.map});
   for(const px of actual)assert.deepEqual(px,[20,39,44,255],label+' wall seam not continuous dark floor');
   uiChecks.wallSamples=(uiChecks.wallSamples||0)+actual.length;
 }
 async function feedbackCheck(page,m,s,label){
   const last=s.last,events=[];
   if(last){for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
     const tag=m.map[y][x];if(Object.hasOwn(m.plates,tag)&&last.poweredBefore[tag]!==last.poweredAfter[tag])events.push({x,y,kind:'plate',on:last.poweredAfter[tag]});
     if(Object.hasOwn(m.gates,tag)&&last.doorsBefore[tag]!==last.doorsAfter[tag])events.push({x,y,kind:'gate',on:last.doorsAfter[tag]});
   }for(const e of last.entrants)events.push({...e.position,kind:'switch',delta:e.delta});}
   const meta=await page.locator('#board').evaluate(c=>({events:JSON.parse(c.dataset.feedbackEvents),active:c.dataset.feedbackActive,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}));
   assert.deepEqual(meta.events,events,label+' action feedback changes inaccurate');
   if(!events.length||meta.reduced)assert.equal(meta.active,'false',label+' spurious animation');
   if(events.length)uiChecks.feedbackEvents++;
   if(meta.reduced){assert.equal(meta.active,'false');uiChecks.reducedMotion++}
 }
 async function sessionFixtures(page,touch,label){
   const captured=label==='zh-390x844'||label==='en-1280x720'||label==='zh-844x390';
   const a=expectedSolutions[0],b=expectedSolutions[1],c=expectedSolutions[2];
   await fresh(page,0,touch);let s=E.initial(a.m);
   for(const x of a.path.slice(0,2)){await action(page,x,touch);s=E.step(a.m,s,x);await cmp(page,s,label+' session 1 step');}
   await settle(page);let sig=await boardPixels(page);
   await click(page,'[data-level="0"]',touch);await cmp(page,s,label+' same-tab no-op');assert.equal(await boardPixels(page),sig,label+' same tab changed pixels');
   await fresh(page,1,touch);let s2=E.step(b.m,E.initial(b.m),b.path[0]);await action(page,b.path[0],touch);await cmp(page,s2,label+' other level state');
   await click(page,'[data-level="0"]',touch);await cmp(page,s,label+' restored level 1');assert.equal(await boardPixels(page),sig,label+' restored level 1 pixels');
   await click(page,'#undo',touch);s=E.step(a.m,E.initial(a.m),a.path[0]);await cmp(page,s,label+' restored undo stack');
   await click(page,'[data-level="1"]',touch);await cmp(page,s2,label+' level 2 state independent');await click(page,'#reset',touch);await cmp(page,E.initial(b.m),label+' explicit reset current only');assert.ok(await page.locator('#undo').isDisabled(),label+' reset retains undo');
   await action(page,b.path[0],touch);await cmp(page,s2,label+' saved level 2 partial');
   await click(page,'[data-level="0"]',touch);await cmp(page,s,label+' resetting level2 changed level1');
   if(captured)await snap(page,'v18-'+label+'-session-restored');
   for(const x of a.path.slice(1)){await action(page,x,touch);s=E.step(a.m,s,x);await cmp(page,s,label+' complete level1');}
   assert.ok(O.won(s,a.m.target));await firstScreen(page,label+' terminal');if(captured)await snap(page,'v18-'+label+'-terminal-clear-board');
   await click(page,'#terminal-next',touch);await cmp(page,s2,label+' next-level resumes saved progress');uiChecks.nextResume++;
   await click(page,'[data-level="0"]',touch);await cmp(page,s,label+' completed level saved');assert.ok(await page.locator('#result').isVisible());
   await click(page,'#terminal-replay',touch);await cmp(page,E.initial(a.m),label+' mobile replay current win');assert.equal(await page.locator('[data-level="0"]').evaluate(b=>b.classList.contains('completed')),false,label+' stale badge after replay');
   await click(page,'[data-level="1"]',touch);await cmp(page,s2,label+' replay affected other level');
   await page.keyboard.press('r');await cmp(page,E.initial(b.m),label+' keyboard reset current');await click(page,'[data-level="0"]',touch);await cmp(page,E.initial(a.m),label+' keyboard reset affected another level');
   await click(page,'[data-level="2"]',touch);const saved3=await state(page);
   assert.ok(O.won(saved3,c.m.target),label+' saved final level lost');
   await click(page,'#terminal-next',touch);await cmp(page,E.initial(c.m),label+' final replay explicitly resets');assert.ok(await page.locator('#undo').isDisabled());
   uiChecks.persistence++;
 }
 async function playLevel(page,i,touch,tag,{capture=false,verifyEvery=true}={}){
   const {m,path:commands}=expectedSolutions[i];
   await fresh(page,i,touch);
   let expected=E.initial(m);await cmp(page,expected,tag+' initial state');let markerSamples=await verifySharedMarks(page,m,expected,tag+' initial');
   await firstScreen(page,tag+' initial');
   const target=await targetCheck(page,m,tag+' initial target');await noForecast(page,tag);
   let powerSeen=false,shown=false,delayChangeSeen=false,sameTickCancelSeen=false,cableOnlySeen=false,wrongEndpointSeen=false;const switchCaptured=new Set(),deltaSeen=new Set();
   if(capture)await snap(page,'v18-'+tag+'-unpowered');
   for(let j=0;j<commands.length;j++){
     const a=commands[j];
     // A shortest genuine witness must not terminate prematurely.
     assert.ok(!modeIndependent(expected,m),tag+' premature success before step '+(j+1));
     const before=expected;await action(page,a,touch);expected=E.step(m,expected,a);
     await cmp(page,expected,tag+' action '+(j+1)+' '+a);await feedbackCheck(page,m,expected,tag+' action '+(j+1));
     if(verifyEvery)await firstScreen(page,tag+' step '+(j+1));
     if(!modeIndependent(expected,m)){
       assert.equal(await page.locator('#result').isVisible(),false,tag+' false win');
       await noForecast(page,tag+' step '+(j+1));
     }
     await targetCheck(page,m,tag+' step '+(j+1),target.signature);
     if(Object.values(expected.powered||{}).some(Boolean))powerSeen=true;
     const cableOnly=Object.entries(m.plates).some(([tag,kind])=>kind==='cable'&&expected.powered[tag]&&E.tile(m,expected.hero)!==tag&&E.tile(m,expected.echo)!==tag&&expected.cable.some(p=>E.tile(m,p)===tag));
     if(m.id==='cable'&&cableOnly&&!cableOnlySeen){
       if(capture&&!modeIndependent(expected,m))await snap(page,'v18-'+tag+'-mid-cable-only-powered');
       cableOnlySeen=true;
     }
     const wrongEndpoint=Object.entries(m.plates).some(([tag,kind])=>kind==='shadow'&&E.tile(m,expected.hero)===tag&&E.tile(m,expected.echo)!==tag&&!expected.powered[tag]);
     if(m.id==='shadow'&&wrongEndpoint&&!wrongEndpointSeen){
       if(capture)await snap(page,'v18-'+tag+'-wrong-endpoint-unpowered');
       wrongEndpointSeen=true;
     }
     if(before.delay!==expected.delay){
       delayChangeSeen=true;const kind=expected.delay>before.delay?'plus':'minus';deltaSeen.add(kind);
       if(capture&&tag.includes('390x844')&&!switchCaptured.has(kind)){
         await snap(page,'v18-'+tag+'-'+kind+'-switch');switchCaptured.add(kind);
       }
     }
     const entries=expected.last?.entrants??[];
     if(entries.some(e=>e.delta>0)&&entries.some(e=>e.delta<0)&&expected.last.switchDelta===0&&expected.last.delayDelta===0){
       if(capture&&!sameTickCancelSeen&&(tag.includes('390x844')||tag.includes('1280x720')))await snap(page,'v18-'+tag+'-same-tick-cancel');
       sameTickCancelSeen=true;
     }
     if(capture&&!shown&&j>0&&expected.cable?.length>1&&!modeIndependent(expected,m)&&powerSeen){
       await snap(page,'v18-'+tag+'-powered');shown=true;
     }
   }
   assert.ok(modeIndependent(expected,m),tag+' witness not a win');markerSamples+=await verifySharedMarks(page,m,expected,tag+' final');
   const events=(m.target.events||[]).map(e=>e.kind);
   if(events.includes('delayIncrease'))assert.ok(deltaSeen.has('plus'),tag+' missing actual relative increase');
   if(events.includes('delayDecrease'))assert.ok(deltaSeen.has('minus'),tag+' missing actual relative decrease');
   if(m.id==='network')assert.ok(sameTickCancelSeen,tag+' intended simultaneous + and − cancellation not witnessed');
   if(m.id==='cable'){
     assert.ok(cableOnlySeen,tag+' no actual cable-only power transition');
     assert.equal(E.tile(m,expected.hero)==='a'||E.tile(m,expected.echo)==='a',false,tag+' winning cable pad occupied by endpoint');
     assert.ok(expected.powered.a===true&&expected.doors.A===true,tag+' cable-only winning pad/gate not powered');
   }
   if(m.id==='shadow')assert.ok(wrongEndpointSeen,tag+' missing wrong-body-on-shadow-pad unpowered case');
   assert.ok(await page.locator('#result').isVisible(),tag+' missing actual win panel');
   assert.equal(await page.locator('#checks .check:not(.ok)').count(),0,tag+' mismatch goal panel');
   if(capture){
     if(!shown)await snap(page,'v18-'+tag+'-complete');
     else await snap(page,'v18-'+tag+'-win');
     if((m.id==='cable'||m.id==='network')&&(tag.includes('390x844')||tag.includes('1280x720')))await canvasSnap(page,'v18-'+tag+'-winning-canvas-pixels');
   }
   // Terminal state cannot be advanced; undo reverses terminal.
   await action(page,'W',touch===true?false:touch);await cmp(page,expected,tag+' terminal freeze');
   assert.ok(await page.locator('[data-level="'+i+'"]').evaluate(b=>b.classList.contains('completed')),tag+' completion badge missing');
   await click(page,'#terminal-history',touch);assert.ok(await page.locator('#timeline-panel').isVisible(),tag+' terminal history missing');await click(page,'#timeline-panel [data-close-sheet]',touch);await cmp(page,expected,tag+' terminal history changed state');
   await click(page,'#terminal-back',touch);
   const pre=commands.slice(0,-1).split('').reduce((s,a)=>E.step(m,s,a),E.initial(m));
   await cmp(page,pre,tag+' terminal undo');
   assert.equal(await page.locator('#result').isVisible(),false,tag+' result remains visible after undo');
   assert.equal(await page.locator('[data-level="'+i+'"]').evaluate(b=>b.classList.contains('completed')),false,tag+' stale completion badge after undo');
   assert.ok(await page.locator('#play-controls').isVisible(),tag+' play controls missing after terminal undo');
   await targetCheck(page,m,tag+' undo',target.signature);await noForecast(page,tag+' undo');
   await action(page,commands.at(-1),touch);await cmp(page,expected,tag+' restored winning path');
   uiChecks.terminal++;
   return {steps:commands.length,powerSeen,delayChangeSeen,relativeChanges:[...deltaSeen],sameTickCancelSeen,cableOnlySeen,wrongEndpointSeen,markerSamples};
 }
 try{
   for(const [w,h,touch] of (process.env.CAUSAL_ONE==='1'?[[390,844,true]]:rows)){
     const size=w+'x'+h;
     for(const lang of ['zh','en']){
       const label=lang+'-'+size;
       const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:touch?2:1,isMobile:touch,hasTouch:touch,locale:lang==='zh'?'zh-CN':'en-US',offline:true});
       const page=await context.newPage();watch(page,label);
       try{
       await load(page);
       assert.equal(await page.locator('html').getAttribute('lang'),lang==='zh'?'zh-CN':'en',label+' locale');
       assert.equal(await page.locator('#mode').count(),0,label+' obsolete explicit timed mode');
       const b=await inspectCanvas(page,'#board');assert.ok(b.pixels>0&&b.colors>=4,label+' blank canvas '+JSON.stringify(b));
       const waitLabel=await page.locator('button[data-action=W]').getAttribute('aria-label');
       assert.ok(waitLabel&&(/wait|等待/i.test(waitLabel)),label+' unclear wait label');
       for(let i=0;i<levels.length;i++){
         const {m,path:commands}=expectedSolutions[i];
         await fresh(page,i,touch);
         await cmp(page,E.initial(m),label+' level '+i+' reset');
         const info=await firstScreen(page,label+' level '+(i+1));
         bounds.push({size,lang,level:i+1,stage:'initial',...info});
         const initialTarget=await targetCheck(page,m,label+' level '+(i+1));await noForecast(page,label);await legendCheck(page,label);await wallCheck(page,m,label);await verifySharedMarks(page,m,E.initial(m),label+' smoke initial');
         if(i===2&&!quick)await snap(page,'v18-'+label+'-initial');
         if(quick&&process.env.CAUSAL_PREVIEWS==='1'&&(((w===360||w===390)&&lang==='zh')||(w===1280&&lang==='en')))await snap(page,'v18-'+label+'-L'+(i+1)+'-unpowered');
         await action(page,commands[0],touch);
         const next=E.step(m,E.initial(m),commands[0]);await cmp(page,next,label+' input accepted');
         await targetCheck(page,m,label+' first step',initialTarget.signature);await noForecast(page,label+' first step');await firstScreen(page,label+' first step');
       }
       mark(label+' all three main-dominant board pairs and controls fully visible; smaller readable target; no scrolling');
       if(quick){await context.close();continue;}
       // Full witnesses on all tested viewport sizes. Keyboard on desktop, actual touch taps on phone and tablet.
       for(let i=0;i<levels.length;i++){
         const r=await playLevel(page,i,touch,label+'-L'+(i+1),{capture:w===390||w===1024||w===1280||((w===844||w===768)&&i===2)});
         mark(label+' level '+(i+1)+' '+(touch?'touch':'keyboard')+' solved via genuine witness, step-by-step state, fixed target and undo',r);
       }
       // Open drawers on a non-terminal branch, switch language without restarting, then return.
       await sessionFixtures(page,touch,label);
       await fresh(page,2,touch);
       const {m,path:commands}=expectedSolutions[2];
       const count=Math.min(3,commands.length-1);
       let s=E.initial(m);
       for(const a of commands.slice(0,count)){await action(page,a,touch);s=E.step(m,s,a)}
       await cmp(page,s,label+' branch before drawers');
       await checkDrawers(page,touch,label,lang,m);
       await click(page,'#language',touch);
       assert.equal(await page.locator('html').getAttribute('lang'),lang==='zh'?'en':'zh-CN');
       await cmp(page,s,label+' switch language altered state');
       await firstScreen(page,label+' switched');
       await targetCheck(page,m,label+' switched');await noForecast(page,label+' switched');await click(page,'#language',touch);
       await cmp(page,s,label+' switched back altered state');
       await trailFixtures(page,touch,label);
       mark(label+' target, help and move-history access, language toggles preserve complete game state; four exact trail fixtures checked');
       await click(page,'[data-level="2"]',touch);
       await click(page,'#reset',touch);
       await cmp(page,E.initial(m),label+' reset');
       // 24 legal waits should never force a time-limit loss. Use a level not won by simply waiting.
       let wait=E.initial(m);assert.ok(!modeIndependent(wait,m),label+' initial terminal');
       for(let j=0;j<24;j++){
         const n=E.step(m,wait,'W');
         if(modeIndependent(n,m))break;
         await action(page,'W',touch);wait=n;
       }
       await cmp(page,wait,label+' no-limit waits');
       assert.equal(await page.locator('#result').isVisible(),false,label+' forced terminal failure');
       await firstScreen(page,label+' many waits');
       await targetCheck(page,m,label+' many waits');await noForecast(page,label+' many waits');
       mark(label+' no forced move deadline and reset clears prior branch',{steps:wait.turn});
       }catch(e){if(!quick)throw e;layoutFailures.push({label,message:String(e.message)});console.error('FAIL',label,e.message)}
       await context.close();
     }
   }
   if(quick){console.log(tests.length+' V18 layout smoke groups passed, '+layoutFailures.length+' failed');if(layoutFailures.length)process.exitCode=1;return;}
   // Dedicated reduced-motion canvas regression: undo restores both underlying state and rendered pixels.
   const reduced=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'en-US',offline:true,reducedMotion:'reduce'});
   const p=await reduced.newPage();watch(p,'reduced-motion');await load(p);
   const m=expectedSolutions[0].m,initial=await state(p);
   const canvas=()=>p.locator('#board').evaluate(c=>c.toDataURL());
   await p.waitForTimeout(200);const originalCanvas=await canvas();
   const choice=expectedSolutions[0].path[0];
   await action(p,choice,true);let next=E.step(m,initial,choice);await cmp(p,next,'reduced-motion state');
   await p.waitForTimeout(200);
   const changedCanvas=await canvas();
   if(JSON.stringify(next.hero)!==JSON.stringify(initial.hero)||JSON.stringify(next.echo)!==JSON.stringify(initial.echo)||JSON.stringify(next.powered)!==JSON.stringify(initial.powered))assert.notEqual(changedCanvas,originalCanvas,'moving/powering did not alter canvas');
   await click(p,'#undo',true);await cmp(p,initial,'undo after reduced motion');
   await p.waitForTimeout(200);assert.equal(await canvas(),originalCanvas,'canvas must restore deterministically after undo');
   await fresh(p,2,true);let sr=E.initial(expectedSolutions[2].m);for(const a of 'RRR'){await action(p,a,true);sr=E.step(expectedSolutions[2].m,sr,a);await cmp(p,sr,'reduced motion immediate');await feedbackCheck(p,expectedSolutions[2].m,sr,'reduced motion switch feedback');}
   await reduced.close();
   const rapid=await browser.newContext({viewport:{width:390,height:844},locale:'en-US',offline:true});
   const rp=await rapid.newPage();watch(rp,'rapid-input');await load(rp);await fresh(rp,2,false);let rs=E.initial(expectedSolutions[2].m);
   const observed=await rp.evaluate(()=>{const out=[];for(const key of ['ArrowRight','ArrowRight','ArrowRight']){document.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));out.push({state:__CAUSAL_STATE__(),active:document.querySelector('#board').dataset.feedbackActive})}return out});
   for(const item of observed){rs=E.step(expectedSolutions[2].m,rs,'R');assert.deepEqual(item.state,rs,'rapid input was blocked or delayed');}
   assert.ok(observed.some(item=>item.active==='true'),'normal motion never activated');await settle(rp);await cmp(rp,rs,'rapid input canonical settled');
   const canonical=await boardPixels(rp);await click(rp,'#language',false);assert.equal(await boardPixels(rp),canonical,'animation did not settle to canonical pixels');
   uiChecks.rapidInput++;uiChecks.feedbackSettled++;await rapid.close();
   mark('Reduced-motion and rapid nonblocking feedback: immediate action state and pixel-exact settled/undo restoration');
   // Static starter must render offline without fetching external assets.
   const starter=await browser.newContext({offline:true,viewport:{width:390,height:844}});
   for(const [f,lang] of [['index.html','zh-CN'],['index.en.html','en']]){
     const sp=await starter.newPage();watch(sp,'starter-'+lang);
     await sp.goto(pathToFileURL(path.resolve('starter',f)).href);await sp.waitForLoadState('load');
     const imgs=sp.locator('img');assert.ok(await imgs.count()>0,'starter art missing');assert.equal(await sp.locator('#assets .asset img').count(),19,'V18 original art catalog must contain all 19 SVGs');
     assert.equal(await imgs.evaluateAll(images=>images.filter(i=>!i.complete||!i.naturalWidth).length),0,'starter broken art');
     await snap(sp,'v18-starter-'+lang);await sp.close();
   }
   await starter.close();mark('Both isolated starter previews render offline with all original art loaded');
   assert.deepEqual(errors,[],'Uncaught runtime errors');assert.deepEqual(requests,[],'Unexpected HTTP requests');
   mark('Zero uncaught runtime errors and zero HTTP/HTTPS external requests');
   fs.writeFileSync('docs/browser-results.json',JSON.stringify({version:browser.version(),artifactSha256,offline:true,tests,errors,requests,witnesses,bounds,trailChecks,uiChecks},null,2)+'\n');
   console.log('Trail evidence:',JSON.stringify(trailChecks));console.log('UI evidence:',JSON.stringify(uiChecks));
   console.log(tests.length+' V18 real Chromium browser test groups passed');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
