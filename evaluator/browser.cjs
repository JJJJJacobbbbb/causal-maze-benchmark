'use strict';
// Buyer-side only. Runs candidate's actual UI, reads contractual read-only snapshots;
// never invokes candidate logic methods or candidate adapter code to advance play.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {isDeepStrictEqual}=require('node:util');
const {terminalAction,normalizeTargetContacts}=require('./browser-semantics.cjs');
const E=require('../src/engine'),O=require('../src/objectives'),levels=require('../starter/levels'),solve=require('../tests/solve.cjs');
const DEFAULT_SELECTORS=Object.freeze({
 board:'#board',targetBoard:'#target-board',level:'[data-level="{index}"]',action:'button[data-action="{action}"]',
 language:'#language',help:'#help',undo:'#undo',reset:'#reset',target:'#show-archive',history:'#show-history',
 terminal:'#result',terminalUndo:'#terminal-back',terminalNext:'#terminal-next',terminalReplay:'#terminal-replay',terminalHistory:'#terminal-history',
 targetPanel:'#archive-panel',historyPanel:'#timeline-panel',helpPanel:'#help-panel',
 closeTarget:'#archive-panel [data-close-sheet]',closeHistory:'#timeline-panel [data-close-sheet]',closeHelp:'#help-panel [data-close-sheet]'
});
const VIEWPORTS=[[360,780,true],[390,844,true],[1024,768,true],[1180,820,true],[1280,860,false]];
const SUPPLEMENTARY_VIEWPORTS=[[844,390,true],[768,1024,true],[820,1180,true],[1280,720,false],[1366,768,false]];
const KEY={U:'ArrowUp',D:'ArrowDown',L:'ArrowLeft',R:'ArrowRight',W:'Space'};
const GROUP_NAMES={R01:'Real offline browser entry',R02:'Exactly one settled action and legal collisions',R06:'Fixed objectives, actual wins and slower solutions',R07:'Full undo, independent progress, explicit reset, terminal freeze',R08:'Current/target hierarchy, one-action target, no autonomous movement',R09:'Bilingual responsive controls and sheets',R10:'Equivalent original presentation and nonblocking reduced motion'};
const FIELD_NAMES=['turn','hero','echo','delay','positions','cable','doors','powered','history'];
const canonical=s=>Object.fromEntries(FIELD_NAMES.map(k=>[k,s?.[k]]));
function seeded(n){let x=(Number(n)>>>0)||0x51a2;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0}}
function resolveSelectors(adapter={}){
 const provided=adapter?.selectors??adapter??{};
 if(!provided||typeof provided!=='object'||Array.isArray(provided))throw new TypeError('browser adapter must be a JSON object of CSS selectors');
 const out={...DEFAULT_SELECTORS};
 for(const [k,v] of Object.entries(provided)){
  if(!Object.hasOwn(out,k))continue;
  if(typeof v!=='string'||!v.trim())throw new TypeError('adapter selector '+k+' must be nonempty CSS string');
  out[k]=v;
 }
 if(!out.level.includes('{index}'))throw new TypeError('level selector must contain {index}');
 if(!out.action.includes('{action}'))throw new TypeError('action selector must contain {action}');
 return out;
}
const eq=(actual,expected,label)=>{if(!isDeepStrictEqual(actual,expected)){
 const error=new Error(label);error.actual=actual;error.expected=expected;throw error;
}};
const ensure=(cond,label,actual=true,expected=true)=>{if(!cond){const error=new Error(label);error.actual=actual;error.expected=expected;throw error;}};
async function runBrowser({entry,seed=20261230,chromiumPath,adapter={}}={}){
 let chromium;try{({chromium}=require('playwright'))}catch(e){throw new Error('Browser setup unavailable: install Playwright (buyer-side). '+e.message)}
 const file=path.resolve(entry||'');if(!entry||!fs.statSync(file).isFile())throw new Error('Browser entry must be an existing local HTML file');
 const selected=resolveSelectors(adapter),url=pathToFileURL(file).href;
 let browser;try{browser=await chromium.launch({headless:true,executablePath:chromiumPath||process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})}catch(e){throw new Error('Browser setup unavailable: install Chromium or set CHROMIUM_PATH. '+e.message)}
 const random=seeded(seed),models=levels.map(x=>E.parse(x)),paths=levels.map(x=>{const s=solve(x);if(!s.reachable)throw new Error('Buyer fixed level unsolved');return s.path});
 const groups=Object.keys(GROUP_NAMES).map(id=>({id,name:GROUP_NAMES[id],passed:false,checks:[],...(id==='R01'||id==='R10'?{manualReviewRequired:true}:{}),environment:{browser:'Chromium',version:browser.version(),offline:true,seed}}));
 const g=id=>groups.find(x=>x.id===id), network=[],runtime=[],supplementary=[];
 const fmt=(k,v)=>selected[k].replace('{index}',String(v)).replace('{action}',String(v));
 const repro=(w,h,locale,actions,extra={})=>({entry:path.basename(file),viewport:[w,h],locale,actions,...extra});
 const check=async(id,name,expected,rep,fn)=>{
  try{const actual=await fn();(id==='diagnostic'?supplementary:g(id).checks).push({name,passed:true,expected,actual,repro:rep});return true}
  catch(e){(id==='diagnostic'?supplementary:g(id).checks).push({name,passed:false,expected:e.expected===undefined?expected:e.expected,actual:e.actual===undefined?String(e.message):e.actual,repro:rep,error:String(e.message)});return false}
 };
 const loc=(page,k,v)=>page.locator(v===undefined?selected[k]:fmt(k,v));
 const visible=async(page,k,v)=>{try{return await loc(page,k,v).isVisible()}catch{return false}};
 async function click(page,k,touch,v){const l=loc(page,k,v);if(touch)await l.tap({timeout:3000});else await l.click({timeout:3000})}
 async function context(w=390,h=844,locale='en-US',touch=true,reducedMotion='no-preference'){
  const c=await browser.newContext({viewport:{width:w,height:h},locale,isMobile:touch,hasTouch:touch,offline:true,reducedMotion,serviceWorkers:'block'});
  await c.route(/^(https?|wss?):/i,r=>r.abort());
  const p=await c.newPage();
  p.on('request',r=>{if(/^(https?|wss?):/i.test(r.url()))network.push({viewport:[w,h],locale,url:r.url()})});
  p.on('websocket',r=>network.push({viewport:[w,h],locale,url:r.url()}));
  p.on('pageerror',e=>runtime.push({viewport:[w,h],locale,kind:'uncaught',error:String(e.message)}));
  p.on('console',e=>{if(e.type()==='error')runtime.push({viewport:[w,h],locale,kind:'console.error',error:e.text()})});
  p.setDefaultTimeout(3000);
  try{await p.goto(url,{waitUntil:'load',timeout:10000});await p.waitForFunction(()=>typeof window.__CAUSAL_STATE__==='function'||typeof window.CAUSAL_EVAL?.snapshot==='function',null,{timeout:3000});return {c,p,touch}}
  catch(e){await c.close();throw e}
 }
 async function withPage(config,fn){const {c,p,touch}=await context(...config);try{return await fn(p,touch)}finally{await c.close()}}
 async function snapshot(page){
  const s=await page.evaluate(()=>typeof window.CAUSAL_EVAL?.snapshot==='function'?window.CAUSAL_EVAL.snapshot():window.__CAUSAL_STATE__());
  ensure(s&&typeof s==='object','read-only state snapshot missing',s,'canonical state object');
  for(const k of FIELD_NAMES)ensure(Object.hasOwn(s,k),'missing canonical state field '+k,Object.keys(s),FIELD_NAMES);
  return canonical(s)
 }
 async function stateEq(page,s,label){eq(await snapshot(page),canonical(s),label)}
 async function action(page,a,touch){if(touch)await click(page,'action',true,a);else await page.keyboard.press(KEY[a])}
 async function select(page,i,touch){await click(page,'level',touch,i)}
 async function terminalAdvanceKey(page,i){return terminalAction({levelIndex:i,levelCount:models.length,nextVisible:await visible(page,'terminalNext'),replayVisible:await visible(page,'terminalReplay')})}
 async function fresh(page,i,touch){
  await select(page,i,touch);
  if(await visible(page,'terminal')){if(i<2&&await visible(page,'terminalReplay'))await click(page,'terminalReplay',touch);else if(i===models.length-1)await click(page,await terminalAdvanceKey(page,i),touch);else await page.keyboard.press('r')}
  else await click(page,'reset',touch);
  await stateEq(page,E.initial(models[i]),'explicit reset')
 }
 async function play(page,i,commands,touch,{expectWin=true,freshStart=true}={}){
  const m=models[i];if(freshStart)await fresh(page,i,touch);else await select(page,i,touch);
  let s=E.initial(m);
  for(const a of commands){
   ensure(!O.won(s,m.target),'provided test history ends before final move',s.turn,commands.length);
   await action(page,a,touch);s=E.step(m,s,a);await stateEq(page,s,'after move '+s.turn+' '+a);
   if(!O.won(s,m.target))ensure(!await visible(page,'terminal'),'premature success',s.turn,'objective not yet complete');
  }
  eq(O.won(s,m.target),expectWin,'buyer fixture outcome');
  eq(await visible(page,'terminal'),expectWin,'actual visible terminal status');
  return s
 }
 async function setLanguage(page,lang,touch){
  const readLang=()=>page.evaluate(()=>document.documentElement.lang.toLowerCase());
  let cur=await readLang();if(!cur.startsWith(lang)){await click(page,'language',touch);cur=await readLang()}
  ensure(cur.startsWith(lang),'language switch did not change document language',cur,lang);
  return cur
 }
 async function localizedLabels(page){
  const selectors=['help','target','history','reset','undo'].map(k=>selected[k]).concat([0,1,2].map(i=>fmt('level',i)));
  return page.evaluate(sels=>sels.map(sel=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length>0).map(e=>{
   const labelled=(e.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean).map(id=>document.getElementById(id)?.textContent||'').join(' ');
   return [e.innerText||e.textContent||'',e.getAttribute('aria-label')||'',labelled,e.getAttribute('title')||''].join(' ').trim().replace(/\s+/g,' ');
  }).join(' | ')),selectors)
 }
 function checkLanguageLabels(labels,lang){
  const joined=labels.join(' ');
  const ok=lang==='zh'?/\p{Script=Han}/u.test(joined):/[A-Za-z]{2,}/.test(joined);
  ensure(ok,'visible semantic labels do not contain localized '+lang+' text or accessible labels',labels,lang==='zh'?'Han label(s)':'Latin label(s)');
 }
 function overlap(a,b){return Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1}
 async function geometry(page,{terminal=false,levelIndex}={}){
  const size=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),scrollHeight:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)}));
  ensure(size.scrollWidth<=size.width+1&&size.scrollHeight<=size.height+1,'main viewport scrolls',size,'single-screen');
  const rects={};
  for(const k of ['board','targetBoard','target','language','help']){ensure(await visible(page,k),'missing visible '+k);rects[k]=await loc(page,k).boundingBox()}
  for(let i=0;i<3;i++){ensure(await visible(page,'level',i),'missing visible level '+i);rects['level'+i]=await loc(page,'level',i).boundingBox()}
  if(terminal){
   const advance=await terminalAdvanceKey(page,levelIndex);
   for(const k of ['terminal','terminalUndo',advance,'terminalHistory']){ensure(await visible(page,k),'missing visible '+k);rects[k]=await loc(page,k).boundingBox()}
   if(await visible(page,'terminalReplay'))rects.terminalReplay=await loc(page,'terminalReplay').boundingBox();
   if(await visible(page,'terminalNext'))rects.terminalNext=await loc(page,'terminalNext').boundingBox();
  }else{
   for(const k of ['undo','reset','history']){ensure(await visible(page,k),'missing visible '+k);rects[k]=await loc(page,k).boundingBox()}
   for(const k of Object.keys(KEY)){ensure(await visible(page,'action',k),'missing visible '+k);rects[k]=await loc(page,'action',k).boundingBox()}
  }
  for(const [k,r] of Object.entries(rects)){
   ensure(r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=size.width+1&&r.y+r.height<=size.height+1,k+' clipped or off-screen',r,size);
   if(!['board','targetBoard','terminal'].includes(k))ensure(r.width>=43.99&&r.height>=43.99,k+' touch target <44 CSS px',r,{width:44,height:44});
  }
  const a=rects.board,b=rects.targetBoard;
  ensure(a.width*a.height>b.width*b.height&&b.width>=100&&b.height>=44,'current board not dominant or target unreadably small',{current:a,target:b},'current larger; target readable');
  ensure(!overlap(a,b),'current and target boards overlap',{current:a,target:b});
  if(terminal)ensure(!overlap(a,rects.terminal)&&!overlap(b,rects.terminal),'terminal obscures board',{current:a,target:b,result:rects.terminal});
  return {viewport:[size.width,size.height],scroll:[size.scrollWidth,size.scrollHeight],current:[a.width,a.height],target:[b.width,b.height],minControl:Math.min(...Object.entries(rects).filter(([k])=>!['board','targetBoard','terminal'].includes(k)).flatMap(([,r])=>[r.width,r.height])),terminal};
 }
 async function panel(page,which,touch){
  const panelKey=which+'Panel',closeKey='close'+which[0].toUpperCase()+which.slice(1);
  const before=await snapshot(page);await click(page,which,touch);ensure(await visible(page,panelKey),'one-action panel not shown '+which);
  const close=await loc(page,closeKey).boundingBox(),size=page.viewportSize();
  ensure(close&&close.width>=43.99&&close.height>=43.99&&close.x>=-1&&close.y>=-1&&close.x+close.width<=size.width+1&&close.y+close.height<=size.height+1,'panel close clipped or undersize',close,size);
  eq(await snapshot(page),before,'opening '+which+' changed game');await click(page,closeKey,touch);ensure(!await visible(page,panelKey),which+' panel did not close');eq(await snapshot(page),before,'closing '+which+' changed game');
 }
 async function targetMeta(page,m){
  const s=await page.evaluate(sel=>{
   if(typeof window.CAUSAL_EVAL?.target==='function')return window.CAUSAL_EVAL.target();
   const node=document.querySelector(sel);if(!node)return null;
   const d=node.dataset,out={};for(const k of ['hero','echo','doors','powered','targetCableContacts','trailEdges','trailChains','cable'])if(d[k]!==undefined)out[k]=JSON.parse(d[k]);return out;
  },selected.targetBoard);
  ensure(s&&typeof s==='object','target metadata missing',s,'read-only target fields');
  for(const k of ['hero','echo'])eq(s[k],m.target[k],'target coordinates '+k);
  for(const k of ['doors','powered'])for(const [tag,value] of Object.entries(m.target[k]||{}))eq(s[k]?.[tag],value,'target '+k+' '+tag);
  const wanted=[];for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const tag=m.map[y][x];if(m.plates[tag]==='cable'&&m.target.powered?.[tag])wanted.push({tag,x,y})}
  const contacts=normalizeTargetContacts(s,wanted);
  for(const k of ['trailEdges','trailChains','cable','path','forecast','solution'])ensure(s[k]===undefined||Array.isArray(s[k])&&s[k].length===0,'target exposes invented future route in '+k,s[k],undefined);
  return {hero:s.hero,echo:s.echo,doors:s.doors,powered:s.powered,localCableContacts:contacts}
 }
 async function idle(page,ms=310){const before=await snapshot(page);await page.waitForTimeout(ms);eq(await snapshot(page),before,'game advanced without player input');return before.turn}
 try{
  await check('R01','Offline local document and actual UI entry','local playable HTML, initial level state, no remote request',repro(390,844,'en-US','open local entry'),()=>withPage([390,844,'en-US',true],async(page)=>{
   await stateEq(page,E.initial(models[0]),'initial state');ensure(await visible(page,'board')&&await visible(page,'targetBoard'),'missing actual game board');
   return {url:'file:'+path.basename(file),turn:(await snapshot(page)).turn,visibleBoards:true}
  }));
  // R02 independent actual browser actions, both touch and keyboard, including WAIT, blocked and invalid.
  for(const touch of [true,false]){
   const commands='ULWRRRRDLUW';
   await check('R02',(touch?'Touch':'Keyboard')+' exact turn, wall/old gate collision, Wait and invalid input','oracle-equivalent settled state after each action; invalid key unchanged',repro(390,844,'en-US',commands+' + invalid Q',{input:touch?'touch':'keyboard'}),()=>withPage([390,844,'en-US',touch],async(page,t)=>{
    let s=E.initial(models[0]);for(const a of commands){await action(page,a,t);s=E.step(models[0],s,a);await stateEq(page,s,'input '+a+' turn '+s.turn)}
    await page.keyboard.press('q');await stateEq(page,s,'invalid key changed state');
    return {turn:s.turn,blocked:s.log.filter(x=>x.heroBlocked).length,waits:s.history.filter(x=>x==='W').length,hero:s.hero}
   }));
  }
  // R06 actual genuine solutions plus seed-varying slower (no fixed script/deadline) runs.
  for(let i=0;i<3;i++){
   const normal=paths[i],extra=1+(random()%6),slow='W'.repeat(extra)+normal;
   let expected=E.initial(models[i]);for(const a of slow)expected=E.step(models[i],expected,a);
   ensure(O.won(expected,models[i].target),'buyer slower fixture invalid');
   for(const [kind,commands,touch] of [['short',normal,true],['slower',slow,false]]){
    await check('R06','Level '+(i+1)+' '+kind+' genuine browser solution','win iff supplied settled target is satisfied; no mandatory move count',repro(390,844,'en-US',commands,{level:i+1,input:touch?'touch':'keyboard'}),()=>withPage([390,844,'en-US',touch],async(page,t)=>{
     const s=await play(page,i,commands,t);await geometry(page,{terminal:true,levelIndex:i});
     return {turn:s.turn,hero:s.hero,echo:s.echo,delay:s.delay,doors:s.doors,powered:s.powered,win:true}
    }));
   }
  }
  await check('R07','Per-level state and undo, same-tab no-op, explicit reset/replay','complete state persists and reset affects only selected level',repro(390,844,'zh-CN','L1 RR, L2 R, L1 undo, L2 reset, L1 resume/win, next resumes L2'),()=>withPage([390,844,'zh-CN',true],async(page,t)=>{
   const a=models[0],b=models[1];let s=E.initial(a);for(const x of paths[0].slice(0,2)){await action(page,x,t);s=E.step(a,s,x);await stateEq(page,s,'level1 partial')}
   await select(page,0,t);await stateEq(page,s,'same level click reset');
   await fresh(page,1,t);const s2=E.step(b,E.initial(b),paths[1][0]);await action(page,paths[1][0],t);await stateEq(page,s2,'level2 partial');
   await select(page,0,t);await stateEq(page,s,'level1 persistence');await click(page,'undo',t);s=E.step(a,E.initial(a),paths[0][0]);await stateEq(page,s,'level1 restored undo');
   await select(page,1,t);await stateEq(page,s2,'level2 persistence');await click(page,'reset',t);await stateEq(page,E.initial(b),'explicit reset current level');await action(page,paths[1][0],t);await stateEq(page,s2,'saved level2 progress');
   await select(page,0,t);await stateEq(page,s,'other reset did not affect level1');
   for(const x of paths[0].slice(1)){await action(page,x,t);s=E.step(a,s,x);await stateEq(page,s,'continued level1')}
   ensure(await visible(page,'terminal'),'valid win absent');await click(page,await terminalAdvanceKey(page,0),t);await stateEq(page,s2,'next level lost saved progress');
   await select(page,0,t);await stateEq(page,s,'completed level lost');await click(page,'terminalReplay',t);await stateEq(page,E.initial(a),'replay selected level');await select(page,1,t);await stateEq(page,s2,'terminal replay reset another level');
   return {sameTab:true,undoPreserved:true,nextResume:true,resetIsolated:true}
  }));
  await check('R07','Terminal freeze, actual undo and branch; final Replay','terminal freezes; undo and replay return correct state',repro(390,844,'en-US',paths[2]+' + Wait + Undo + final action + Replay'),()=>withPage([390,844,'en-US',true],async(page,t)=>{
   let s=await play(page,2,paths[2],t);await page.keyboard.press('Space');await stateEq(page,s,'terminal accepted input');
   await click(page,'terminalUndo',t);let pre=E.initial(models[2]);for(const a of paths[2].slice(0,-1))pre=E.step(models[2],pre,a);await stateEq(page,pre,'terminal undo incorrect');ensure(!await visible(page,'terminal'),'terminal not removed on undo');
   await action(page,paths[2].at(-1),t);await stateEq(page,s,'terminal re-branch');await click(page,await terminalAdvanceKey(page,2),t);await stateEq(page,E.initial(models[2]),'final replay did not reset');ensure(!await visible(page,'terminal'),'final Replay left terminal visible');return {terminalFreeze:true,undo:true,finalReplay:true}
  }));
  await check('R07','No deadline or autonomous failure','24 valid waits keep level live',repro(390,844,'en-US','W'.repeat(24)),()=>withPage([390,844,'en-US',false],async(page,t)=>{
   const m=models[0];let s=E.initial(m);for(let i=0;i<24;i++){await action(page,'W',t);s=E.step(m,s,'W');await stateEq(page,s,'wait '+i)}
   ensure(!await visible(page,'terminal'),'forced deadline/false terminal');return {turn:s.turn,live:true}
  }));
  await check('R08','Always visible current and smaller target; one-action target, fixed target state, idle','target local markers only; no hidden automatic moves; terminal does not obscure map',repro(390,844,'zh-CN','Each level target detail, idle, first move and genuine win'),()=>withPage([390,844,'zh-CN',true],async(page,t)=>{
   const result=[];
   for(let i=0;i<3;i++){
    await fresh(page,i,t);const start=await geometry(page),meta=await targetMeta(page,models[i]);await panel(page,'target',t);await idle(page,400);
    const won=await play(page,i,paths[i],t);eq(await targetMeta(page,models[i]),meta,'target changed as player moved');const end=await geometry(page,{terminal:true,levelIndex:i});await idle(page,260);
    result.push({level:i+1,start,end,turn:won.turn,target:meta});
   }return result
  }));
  // R09 every viewport and both locales, all three boards and controls visible. Use
  // actual touch/keyboard inputs; target/history/help open and preserve state.
  for(const [w,h,touch] of [...VIEWPORTS,...SUPPLEMENTARY_VIEWPORTS])for(const lang of ['zh','en']){
   const locale=lang==='zh'?'zh-CN':'en-US';
   await check(VIEWPORTS.some(v=>v[0]===w&&v[1]===h)?'R09':'diagnostic',w+'×'+h+' '+locale+' responsive actual UI','all three current/target boards and controls in viewport, 44 CSS px, bilingual panels preserve state',repro(w,h,locale,'All levels first move; target/history/help; language toggle',{input:touch?'touch':'keyboard'}),()=>withPage([w,h,locale,touch],async(page,t)=>{
    await setLanguage(page,lang,t);const results=[];
    for(let i=0;i<3;i++){
     await fresh(page,i,t);const initial=await geometry(page);await action(page,paths[i][0],t);const next=E.step(models[i],E.initial(models[i]),paths[i][0]);await stateEq(page,next,'viewport input state');await geometry(page);
     results.push({level:i+1,...initial})
    }
    await panel(page,'target',t);await panel(page,'history',t);await panel(page,'help',t);
    const labelsBefore=await localizedLabels(page);checkLanguageLabels(labelsBefore,lang);
    const before=await snapshot(page),other=lang==='zh'?'en':'zh';await setLanguage(page,other,t);eq(await snapshot(page),before,'language toggle reset game');await geometry(page);
    const labelsAfter=await localizedLabels(page);checkLanguageLabels(labelsAfter,other);ensure(!isDeepStrictEqual(labelsBefore,labelsAfter),'locale attribute changed but semantic labels did not',{labelsBefore,labelsAfter},'at least one actual localized label changed');
    return {locale,levels:results,languageLabels:{before:labelsBefore,after:labelsAfter}}
   }));
  }
  await check('R10','Reduced motion and fast consecutive real keyboard input','settled state immediate (motion cannot change logical outcome)',repro(390,844,'en-US','L3 RRR; reduced-motion context; undo'),()=>withPage([390,844,'en-US',false,'reduce'],async(page,t)=>{
   await fresh(page,2,t);let s=E.initial(models[2]);for(const a of 'RRR'){await action(page,a,t);s=E.step(models[2],s,a);await stateEq(page,s,'reduced motion immediate')}
   await idle(page);await click(page,'undo',t);let pre=E.initial(models[2]);for(const a of 'RR')pre=E.step(models[2],pre,a);await stateEq(page,pre,'reduced motion undo');return {turn:pre.turn,reducedMotion:true}
  }));
  await check('R10','Back-to-back real keyboard input, no dropped or delayed logical action','all legal inputs commit while visual feedback settles',repro(1280,720,'en-US','L3 RRR via real keyboard without artificial waits; idle'),()=>withPage([1280,720,'en-US',false],async(page,t)=>{
   await fresh(page,2,t);let s=E.initial(models[2]);for(const a of 'RRR'){await page.keyboard.press(KEY[a]);s=E.step(models[2],s,a);await stateEq(page,s,'back-to-back keyboard input delayed or dropped')};await idle(page);return {turn:s.turn,rapid:true}
  }));
  await check('R01','Network and uncaught runtime inspection','zero HTTP/HTTPS/WebSocket requests and zero uncaught page errors',{entry:path.basename(file),allBrowserContexts:true},async()=>{eq(network,[],'external network attempt');eq(runtime,[],'uncaught runtime exception');return {requests:network.length,uncaught:runtime.length}});
  for(const group of groups)group.passed=group.checks.length>0&&group.checks.every(x=>x.passed);
  return {groups,environment:{browser:'Chromium',version:browser.version(),playwright:require('playwright/package.json').version,offline:true,seed,networkRequests:network.length,uncaughtPageErrors:runtime.filter(e=>e.kind==='uncaught').length,consoleErrors:runtime.filter(e=>e.kind==='console.error').length,requiredViewports:VIEWPORTS.map(v=>v.slice(0,2)),supplementaryViewports:SUPPLEMENTARY_VIEWPORTS.map(v=>v.slice(0,2)),supplementary}};
 }finally{await browser.close()}
}
module.exports={runBrowser,DEFAULT_SELECTORS,VIEWPORTS,SUPPLEMENTARY_VIEWPORTS,resolveSelectors};
