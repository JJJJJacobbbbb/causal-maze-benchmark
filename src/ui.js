(()=>{
"use strict";const E=window.Causal,O=window.Objectives,$=id=>document.getElementById(id),glyph={U:"↑",D:"↓",L:"←",R:"→",W:"◷",J:"↝"};let levelIndex=0,level,state,stack=[],completed=new Set(),sheet=null,frame=0;const sessions=new Map();
let lang=(navigator.language||"en").toLowerCase().startsWith("zh")?"zh":"en";const T=()=>LANGS[lang],board=$("board"),future=$("future"),targetBoard=$("target-board");
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.closePath()}
// Shared person silhouette; the solid and hollow-dashed forms are used for both roles and pads.
function personShape(ctx){
 ctx.beginPath();ctx.arc(0,-.23,.148,0,Math.PI*2);
 ctx.moveTo(-.19,.03);ctx.quadraticCurveTo(-.20,-.07,-.12,-.08);ctx.lineTo(.12,-.08);ctx.quadraticCurveTo(.20,-.07,.19,.03);ctx.lineTo(.145,.16);ctx.lineTo(.13,.36);ctx.lineTo(.035,.36);ctx.lineTo(0,.19);ctx.lineTo(-.035,.36);ctx.lineTo(-.13,.36);ctx.lineTo(-.145,.16);ctx.closePath();
}
function actor(ctx,x,y,u,ghost){
 ctx.save();ctx.translate(x,y);ctx.scale(u,u);ctx.lineCap="round";ctx.lineJoin="round";
 // A small ground shadow and offset highlight give the actual tokens a separate, raised presence.
 ctx.fillStyle=ghost?"#10282d88":"#18272bb0";ctx.beginPath();ctx.ellipse(0,.365,.21,.075,0,0,Math.PI*2);ctx.fill();
 personShape(ctx);
 if(ghost){ctx.setLineDash([.085,.052]);ctx.strokeStyle="#102b2d";ctx.lineWidth=.10;ctx.stroke();ctx.strokeStyle="#87fff1";ctx.lineWidth=.053;ctx.stroke();ctx.setLineDash([])}
 else{
  ctx.fillStyle="#ffc866";ctx.fill();ctx.strokeStyle="#36260f";ctx.lineWidth=.055;ctx.stroke();
  ctx.save();personShape(ctx);ctx.clip();ctx.fillStyle="#e6a64f";ctx.fillRect(.045,-.10,.20,.49);ctx.restore();
  ctx.fillStyle="#fff1b7";ctx.beginPath();ctx.arc(-.025,-.245,.107,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#ffe2a2";ctx.lineWidth=.028;ctx.beginPath();ctx.moveTo(-.13,.006);ctx.lineTo(-.105,.19);ctx.stroke();
 }
 ctx.restore();
}
const channelGlyph=k=>({A:"◆",B:"●",C:"▲",D:"■"}[k]||String(k));
const channelKind=k=>({A:"diamond",B:"circle",C:"triangle",D:"square"}[k]||"diamond");
function symbol(ctx,x,y,u,type,opt={}){
 ctx.save();ctx.translate(x,y);ctx.scale(u,u);ctx.lineCap="round";ctx.lineJoin="round";
 const txt=(v,yy,color,size=.22,xx=0)=>{ctx.fillStyle=color;ctx.font="800 "+size+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(v,xx,yy)};
 const line=(points,color,width=.046,dash=[])=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.stroke();ctx.setLineDash([])};
 const dot=(xx,yy,r,fill,stroke,width=.03)=>{ctx.beginPath();ctx.arc(xx,yy,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}};
 const channelOutline=(k,r,on)=>{
  // Large matching outline around the whole mechanism, never a tiny corner code.
  ctx.beginPath();let m=channelKind(k);
  if(m==="circle")ctx.arc(0,0,r*.95,0,Math.PI*2);
  else if(m==="triangle"){ctx.moveTo(0,-r);ctx.lineTo(r,r*.9);ctx.lineTo(-r,r*.9);ctx.closePath()}
  else if(m==="square"){ctx.rect(-r*.8,-r*.8,r*1.6,r*1.6)}
  else{ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath()}
  const hue=k==="B"?(on?"#fff1ae":"#c19a64"):(on?"#dcfff4":"#8eb1b4");
  ctx.strokeStyle="#1c2a2b";ctx.lineWidth=.105;ctx.stroke();
  ctx.strokeStyle=hue;ctx.lineWidth=.052;ctx.stroke();
 };
 if(type==="gate"){
  const on=!!opt.open,k=opt.tag||"A";
  if(!on){
   // A red full-cell blocker: immediately reads as solid and impassable.
   ctx.fillStyle="#b84440";rr(ctx,-.43,-.43,.86,.86,.055);ctx.fill();
   channelOutline(k,.405,false);
   line([[-.33,0],[.33,0]],"#341c21",.24);
   line([[-.31,-.03],[.31,-.03]],"#ffc8b1",.125);
  }else{
   // The center becomes the very same walkable floor, with only narrow side rails.
   ctx.fillStyle="#536268";rr(ctx,-.43,-.43,.86,.86,.045);ctx.fill();
   channelOutline(k,.405,true);
   for(const sx of [-1,1]){
    ctx.fillStyle="#1a3639";rr(ctx,sx*.34-.06,-.33,.12,.66,.025);ctx.fill();
    line([[sx*.34,-.29],[sx*.34,.29]],k==="B"?"#f8c95f":"#69e1d0",.05);
   }
  }
 }else if(type==="delay"){
  const negative=opt.tag==="-",both=opt.tag==="±",bg=negative?"#234e78":"#5b377a";
  ctx.fillStyle=bg;rr(ctx,-.43,-.43,.86,.86,.055);ctx.fill();ctx.strokeStyle=negative?"#75b6ff":"#d6a1ff";ctx.lineWidth=.044;rr(ctx,-.408,-.408,.816,.816,.045);ctx.stroke();
  txt(both?"±":negative?"−":"+",-.025,"#ffffff",.57,-.125);txt("1",.015,"#ffffff",.36,.19);
 }else{
  const on=!!opt.active,shadow=type==="shadow",cable=type==="cable";
  const colors=cable?{off:"#39404e",on:"#ffe274",dark:"#604414",light:"#f6f5ef"}:shadow?{off:"#17454d",on:"#75e8d8",dark:"#133e45",light:"#8dfff0"}:{off:"#563b1c",on:"#f6b94e",dark:"#38250d",light:"#ffd87f"};
  // The *entire tile* changes contrast, not a tiny corner lamp or narrow tint.
  ctx.fillStyle=on?colors.on:colors.off;rr(ctx,-.43,-.43,.86,.86,.06);ctx.fill();
  const keys=opt.channels||["A"];if(!opt.legend)channelOutline(keys[0]||"A",.397,on);
  if(!opt.legend&&keys.length>1){ctx.save();ctx.globalAlpha=.8;channelOutline(keys[1],.30,on);ctx.restore()}
  const ink=on?colors.dark:colors.light;
  if(cable){
   // Very large disconnected/connected terminals. The physical gap is itself the off state.
   const yy=-.015,L=-.205,R=.205;
   line([[-.36,yy],[L,yy]],ink,.09);line([[R,yy],[.36,yy]],ink,.09);
   if(on){
    line([[L,yy],[R,yy]],"#624411",.18);
    line([[L,yy],[R,yy]],"#fff9cf",.075);
    line([[R,yy],[.25,yy],[.25,.29]],"#614414",.105);
    line([[R,yy],[.25,yy],[.25,.29]],"#fff2ad",.052);
    dot(.25,.29,.08,"#fff4a7","#604414",.038);
   }else{
    line([[L,yy],[-.09,yy]],ink,.09);line([[.09,yy],[R,yy]],ink,.09);
   }
   for(const dx of [L,R]){
    dot(dx,yy,.125,on?"#fff6c9":"#a8b1ba",ink,.055);
    dot(dx,yy,.05,ink,null);
   }
  }else if(!opt.occupied){
   // Flat paired sole-and-heel stamps are engravings in the floor, not avatars.
   // Their filled/dashed role language and full-tile active contrast stay intact.
   ctx.fillStyle=on?"#14272c28":"#101e2445";rr(ctx,-.29,-.29,.58,.58,.06);ctx.fill();
   for(const side of [-1,1]){
    ctx.save();ctx.translate(side*.126,-.025);ctx.rotate(side*.10);
    ctx.beginPath();ctx.moveTo(-.067,.034);ctx.quadraticCurveTo(-.091,-.027,-.09,-.105);ctx.quadraticCurveTo(-.078,-.192,0,-.196);ctx.quadraticCurveTo(.078,-.192,.09,-.105);ctx.quadraticCurveTo(.091,-.027,.067,.034);ctx.quadraticCurveTo(0,.060,-.067,.034);ctx.closePath();ctx.roundRect(-.065,.095,.13,.093,.022);
    if(shadow){ctx.strokeStyle=ink;ctx.lineWidth=.041;ctx.setLineDash([.058,.032]);ctx.stroke();ctx.setLineDash([])}
    else{ctx.fillStyle=ink;ctx.fill()}
    ctx.restore();
   }
  }
 }
 ctx.restore();
}
function Cfg(canvas){const unit=Math.min((canvas.width-16)/level.width,(canvas.height-16)/level.height),ox=(canvas.width-level.width*unit)/2,oy=(canvas.height-level.height*unit)/2;return {unit,C:p=>[ox+(p.x+.5)*unit,oy+(p.y+.5)*unit]}}
function draw(canvas,s,isFuture=false){let ctx=canvas.getContext("2d"),{unit:u,C}=Cfg(canvas),W=canvas.width,H=canvas.height;ctx.clearRect(0,0,W,H);const target=level.target,h=isFuture?target.hero:s.hero,e=isFuture?target.echo:s.echo,isSame=E.same(h,e);
 const powers=isFuture?Object.fromEntries(Object.entries(level.plates).map(([tag,type])=>[tag,target.powered?.[tag]??(type==="body"?E.tile(level,h)===tag:type==="shadow"?E.tile(level,e)===tag:false)])):s.powered,doors=isFuture?target.doors:s.doors;
 // A single dark, continuous environment for walls; only actual walkable tiles
 // receive a floor grid. All original coordinates/boundaries remain in the canvas.
 const [firstX,firstY]=C({x:0,y:0});ctx.fillStyle="#14272c";rr(ctx,firstX-u/2,firstY-u/2,level.width*u,level.height*u,u*.105);ctx.fill();
 for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
  const tag=level.map[y][x];if(tag==="#")continue;
  const [cx,cy]=C({x,y}),g=u*.026,xx=cx-u/2+g,yy=cy-u/2+g,w=u-2*g;
  ctx.save();rr(ctx,xx,yy,w,w,u*.045);ctx.fillStyle="#536268";ctx.fill();
  ctx.strokeStyle="#73878b";ctx.lineWidth=u*.016;ctx.stroke();ctx.restore();
 }
 function goal(p,c,inner=false){if(!p)return;const[x,y]=C(p);ctx.save();ctx.strokeStyle=c;ctx.lineWidth=u*.06;ctx.setLineDash([u*.105,u*.06]);const k=u*(inner?.36:.448);rr(ctx,x-k,y-k,k*2,k*2,u*.075);ctx.stroke();ctx.restore()}
 // Draw settled tile icons first. The cable is routed near the lower edge of each cell so labels and pad glyphs remain legible.
 for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){const tag=level.map[y][x],[cx,cy]=C({x,y});if(Object.hasOwn(level.gates,tag))symbol(ctx,cx,cy,u,"gate",{open:doors?.[tag],tag});else if(Object.hasOwn(level.plates,tag))symbol(ctx,cx,cy,u,level.plates[tag],{active:powers[tag],channels:Object.keys(level.gates).filter(k=>level.gates[k].plates.includes(tag)),occupied:powers[tag]&&((level.plates[tag]==="body"&&E.same(h,{x,y}))||(level.plates[tag]==="shadow"&&E.same(e,{x,y})))});else if(Object.hasOwn(level.pads,tag))symbol(ctx,cx,cy,u,"delay",{tag})}
 if(!isFuture){goal(target.hero,"#ffd06a",E.same(target.hero,target.echo));goal(target.echo,"#86f8e9")}
 // A target shows only *local* required cable contact on each lit cable pad:
 // this short in-cell indication intentionally conveys no future route or solution.
 if(isFuture){
  const contacts=[];
  for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
   const tag=level.map[y][x];if(level.plates[tag]!=="cable"||!powers[tag])continue;
   contacts.push({tag,x,y});const [cx,cy]=C({x,y});ctx.save();ctx.lineCap="round";ctx.lineWidth=u*.06;
   ctx.strokeStyle="#765822";ctx.setLineDash([u*.09,u*.06]);ctx.beginPath();ctx.moveTo(cx-u*.12,cy+u*.29);ctx.lineTo(cx+u*.25,cy+u*.29);ctx.stroke();ctx.restore();
  }
  canvas.dataset.targetCableContacts=JSON.stringify(contacts);
 }
 if(!isFuture){
  // A light historical trail, not a mechanical chain. The route stays exclusively
  // on the exact undirected adjacency edges traversed by the historical positions.
  const pts=s.cable||[],key=p=>p.x+","+p.y,edgeKey=(a,b)=>[a,b].sort().join("|");
  const coords=p=>{const [x,y]=C(p);return [x+u*.25,y+u*.29]};
  const nodes=new Map(),edges=new Map();
  for(const p of pts)if(!nodes.has(key(p)))nodes.set(key(p),{p,neighbors:new Set()});
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],ka=key(a),kb=key(b);
   // Repeated stays add no geometric edge. A shared/retraced edge is drawn only once.
   if(ka===kb||Math.abs(a.x-b.x)+Math.abs(a.y-b.y)!==1)continue;
   const id=edgeKey(ka,kb);if(!edges.has(id))edges.set(id,[ka,kb]);
   nodes.get(ka).neighbors.add(kb);nodes.get(kb).neighbors.add(ka);
  }
  const isContact=k=>{const p=nodes.get(k).p,tag=E.tile(level,p);return level.plates[tag]==="cable"&&s.powered[tag]};
  const stop=k=>nodes.get(k).neighbors.size!==2||k===key(h)||k===key(e)||isContact(k);
  const used=new Set(),chains=[];
  const walk=(a,b)=>{
   const path=[a,b];used.add(edgeKey(a,b));let previous=a,here=b;
   // Maximal nonbranching chains preserve all actual edges; junctions and contact
   // points stop a chain so the pen reaches the exact shared anchor.
   while(!stop(here)&&here!==path[0]){
    const next=[...nodes.get(here).neighbors].find(k=>k!==previous);
    if(!next||used.has(edgeKey(here,next)))break;
    used.add(edgeKey(here,next));path.push(next);previous=here;here=next;
   }
   chains.push(path);
  };
  for(const k of nodes.keys())if(stop(k))for(const n of nodes.get(k).neighbors)if(!used.has(edgeKey(k,n)))walk(k,n);
  // A closed loop has no endpoint/branch in its component; nevertheless draw every edge once.
  for(const [a,b] of edges.values())if(!used.has(edgeKey(a,b)))walk(a,b);
  const drawPath=()=>{
   ctx.beginPath();
   for(const chain of chains){
    const xy=chain.map(k=>coords(nodes.get(k).p));ctx.moveTo(...xy[0]);
    for(let i=1;i<xy.length;i++){
     const p=xy[i],a=xy[i-1],b=xy[i+1];
     if(b&&a[0]!==b[0]&&a[1]!==b[1]&&!stop(chain[i])){
      // The radius is much smaller than half a tile; smoothing never cuts across another cell.
      const r=u*.10,ad=Math.hypot(a[0]-p[0],a[1]-p[1]),bd=Math.hypot(b[0]-p[0],b[1]-p[1]);
      const q=[p[0]+(a[0]-p[0])*r/ad,p[1]+(a[1]-p[1])*r/ad],v=[p[0]+(b[0]-p[0])*r/bd,p[1]+(b[1]-p[1])*r/bd];
      ctx.lineTo(...q);ctx.quadraticCurveTo(p[0],p[1],v[0],v[1]);
     }else ctx.lineTo(...p);
    }
   }
   // The avatars sit above the route. Short in-cell joins meet their feet, never
   // adding a neighboring cell or drawing a direct shortcut between endpoints.
   if(isSame&&edges.size===0){
    const [x,y]=C(h);ctx.moveTo(x-u*.135,y+u*.29);ctx.lineTo(x+u*.215,y+u*.29);
   }else for(const [p,role] of [[h,"hero"],[e,"echo"]]){
    const [x,y]=C(p),[tx,ty]=coords(p),shift=isSame?(role==="hero"?-.17:.17):0;
    ctx.moveTo(tx,ty);ctx.quadraticCurveTo(tx-u*.065,ty+u*.025,x+u*(shift+.055),y+u*(isSame?.28:.325));
   }
  };
  ctx.save();ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=u*.048;
  ctx.setLineDash([u*.13,u*.105]);ctx.strokeStyle="#cbb88b";drawPath();ctx.stroke();
  // Within a powered, bright cable tile only, recolor exactly the same stroke
  // for contrast and connect the real incident edge to the existing terminal.
  for(const [k,node] of nodes)if(isContact(k)){
   const [cx,cy]=C(node.p),[tx,ty]=coords(node.p);
   ctx.save();ctx.beginPath();ctx.rect(cx-u*.43,cy-u*.43,u*.86,u*.86);ctx.clip();
   ctx.strokeStyle="#765822";drawPath();ctx.stroke();
   ctx.setLineDash([]);ctx.beginPath();
   for(const n of node.neighbors){const [nx,ny]=coords(nodes.get(n).p);ctx.moveTo(tx,ty);ctx.lineTo(tx+(nx-tx)*.10,ty+(ny-ty)*.10)}
   ctx.stroke();ctx.restore();
  }
  ctx.restore();
  // Geometry evidence is generated by the same chains actually used to paint.
  canvas.dataset.trailEdges=JSON.stringify([...edges.values()]);
  canvas.dataset.trailChains=JSON.stringify(chains);
 }
 if(isSame){const[x,y]=C(h);actor(ctx,x-u*.17,y,u*.77,false);actor(ctx,x+u*.17,y,u*.77,true)}else{let[x,y]=C(e);actor(ctx,x,y,u,true);[x,y]=C(h);actor(ctx,x,y,u,false)}
 if(isFuture){canvas.dataset.hero=JSON.stringify(h);canvas.dataset.echo=JSON.stringify(e);canvas.dataset.powered=JSON.stringify(powers);canvas.dataset.doors=JSON.stringify(doors)}else{canvas.dataset.cable=JSON.stringify(s.cable);canvas.dataset.powered=JSON.stringify(s.powered);canvas.dataset.doors=JSON.stringify(s.doors)}
}
function iconDraw(){for(const icon of document.querySelectorAll(".icon")){let ctx=icon.getContext("2d"),u=icon.width,type=icon.dataset.icon;ctx.clearRect(0,0,u,u);
 if(type==="hero"||type==="echo")actor(ctx,u/2,u/2,u,type==="echo");
 else if(type==="trail"){ctx.save();ctx.strokeStyle="#cbb88b";ctx.lineWidth=u*.065;ctx.lineCap="round";ctx.setLineDash([u*.15,u*.11]);ctx.beginPath();ctx.moveTo(u*.12,u*.5);ctx.lineTo(u*.88,u*.5);ctx.stroke();ctx.restore()}
 else symbol(ctx,u/2,u/2,u,type,{tag:type==="delay"?"±":"",legend:true})}}
function localCheck(c){let t=T(),v=level.target;switch(c.kind){case"hero":return t.heroCheck;case"echo":return t.echoCheck;case"delay":return t.delayCheck(v.delay);case"gate":return t.doorCheck(channelGlyph(c.gate),v.doors[c.gate]);case"powered":return t.powerCheck(t[{body:"bodyPlate",shadow:"shadowPlate",cable:"cablePlate"}[level.plates[c.plate]]],v.powered[c.plate]);case"event":return c.rule.kind==="doorOpened"?t.openEvent(channelGlyph(c.rule.gate)):c.rule.kind==="delayChange"?t.delayEvent:c.rule.kind==="delayIncrease"?t.delayIncrease:c.rule.kind==="delayDecrease"?t.delayDecrease:t.readEvent[c.rule.value]}}
function setLanguage(next){lang=next;document.documentElement.lang=lang==="zh"?"zh-CN":"en";document.title=T().title;for(const n of document.querySelectorAll("[data-i18n]"))n.textContent=T()[n.dataset.i18n];$("language").textContent=lang==="zh"?"EN":"中";$("language").setAttribute("aria-label",lang==="zh"?"Switch to English":"切换为中文");for(const b of document.querySelectorAll("button[data-action]"))b.setAttribute("aria-label",T().direction[b.dataset.action]);board.setAttribute("aria-label",T().names[levelIndex]);future.setAttribute("aria-label",T().archive);targetBoard.setAttribute("aria-label",T().archive);$("help-content").innerHTML=T().rules.map(([h,p])=>'<article><h3>'+h+'</h3><p>'+p+'</p></article>').join("");iconDraw();if(state)render()}
function tabs(){return LEVELS.map((l,i)=>'<button data-level="'+i+'"><b>'+(i+1)+'</b><span>'+T().tabs[i]+'</span></button>').join("")}
function stopFeedback(){cancelAnimationFrame(frame);frame=0;board.dataset.feedbackActive="false"}
function feedbackEvents(last){
 if(!last)return[];const out=[];
 for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
  const tag=level.map[y][x];
  if(Object.hasOwn(level.plates,tag)&&last.poweredBefore[tag]!==last.poweredAfter[tag])out.push({x,y,kind:"plate",on:last.poweredAfter[tag]});
  if(Object.hasOwn(level.gates,tag)&&last.doorsBefore[tag]!==last.doorsAfter[tag])out.push({x,y,kind:"gate",on:last.doorsAfter[tag]});
 }
 for(const e of last.entrants)out.push({...e.position,kind:"switch",delta:e.delta});
 return out;
}
function animateFeedback(last){
 const events=feedbackEvents(last);board.dataset.feedbackEvents=JSON.stringify(events);stopFeedback();
 if(!events.length||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const expected=state,started=performance.now(),duration=180;board.dataset.feedbackActive="true";
 const tick=now=>{
  if(state!==expected){stopFeedback();return}
  const p=Math.min(1,(now-started)/duration);draw(board,state);
  if(p>=1){stopFeedback();return}
  const ctx=board.getContext("2d"),{unit:u,C}=Cfg(board);ctx.save();
  ctx.lineCap="round";ctx.lineJoin="round";ctx.globalAlpha=.72*(1-p);ctx.lineWidth=u*.035;
  for(const event of events){
   const [x,y]=C(event);ctx.strokeStyle=event.kind==="switch"?(event.delta>0?"#e8b8ff":"#9fd1ff"):event.on?"#f7e3a3":"#ffb9a0";
   // Thin moving outline, canonical state already drawn; does not cover controls or change gameplay.
   const r=u*(.39+.075*p);rr(ctx,x-r,y-r,r*2,r*2,u*.07);ctx.stroke();
   if(event.kind==="gate"){
    const travel=u*.10*p;ctx.beginPath();
    for(const side of [-1,1]){const xx=x+side*(u*.30+(event.on?travel:-travel));ctx.moveTo(xx,y-u*.16);ctx.lineTo(xx,y+u*.16)}
    ctx.stroke();
   }
  }
  ctx.restore();frame=requestAnimationFrame(tick);
 };
 frame=requestAnimationFrame(tick);
}
function load(i,reset=false){
 if(state&&i===levelIndex&&!reset)return;
 stopFeedback();board.dataset.feedbackEvents="[]";
 if(state)sessions.set(levelIndex,{level,state,stack});
 levelIndex=i;
 const saved=!reset&&sessions.get(i);
 if(saved){level=saved.level;state=saved.state;stack=saved.stack}
 else{level=E.parse(LEVELS[i]);state=E.initial(level);stack=[];sessions.set(i,{level,state,stack});if(reset)completed.delete(i)}
 board.width=1000;board.height=Math.round(1000*level.height/level.width+16);future.width=1000;future.height=Math.round(1000*level.height/level.width+16);targetBoard.width=future.width;targetBoard.height=future.height;render()
}
function render(){stopFeedback();const t=T(),checks=O.checks(state,level.target),won=O.won(state,level.target);if(won)completed.add(levelIndex);else completed.delete(levelIndex);
for(const b of document.querySelectorAll("[data-level]")){let i=+b.dataset.level;b.classList.toggle("active",i===levelIndex);b.classList.toggle("completed",completed.has(i));b.setAttribute("aria-pressed",String(i===levelIndex));b.querySelector("b").textContent=completed.has(i)?"✓":i+1;b.querySelector("span").textContent=t.tabs[i]}
$("chapter").textContent=t.names[levelIndex];$("desc").textContent=t.descs[levelIndex];$("turn").textContent=String(state.turn).padStart(2,"0");$("maxturn").textContent=t.steps;$("delay-label").textContent=(state.last&&state.last.delayAfter!==state.last.usedDelay?t.nextDelay(state.delay):t.delay(state.delay));board.setAttribute("aria-label",t.names[levelIndex]);$("goal-overview").textContent=t.overviews[levelIndex];$("target-delay").textContent=level.target.delay===undefined?"":t.delay(level.target.delay);$("goal-count").textContent=t.matched(checks.filter(c=>c.ok).length,checks.length);$("archive-summary").textContent=t.par(level.target.par);$("future-summary").textContent=t.future+(Object.keys(level.plates).some(k=>level.plates[k]==="cable"&&level.target.powered?.[k])?" "+t.targetCableNote:"");
const markup=checks.map(c=>'<div class="check '+(c.ok?"ok":"")+'"><i>'+(c.ok?"✓":"")+'</i><span>'+localCheck(c)+'</span></div>').join(""); $("checks").innerHTML=markup;
const last=state.last;const messages=[];if(last?.heroBlocked)messages.push(t.blocked);if(last?.entrants.length)messages.push(t.switchSummary(last));$("notice").textContent=messages.join(" · ");$("read-label").textContent=last?t.read(last.read):t.readStart;
$("history").innerHTML=state.positions.map((p,i)=>'<div class="cmd '+(i===(last?.read??0)?"read":"")+'"><small>'+t.position(i)+'</small><b>'+t.coord(p)+'</b></div>').slice(-28).join("");$("log").textContent=Object.keys(state.doors).map(k=>t.gateLog(channelGlyph(k),state.doors[k])).join(" · ");$("undo").disabled=!stack.length;for(const b of document.querySelectorAll("button[data-action]"))b.disabled=won;
draw(board,state);draw(future,state,true);draw(targetBoard,state,true);
 const out=$("result");out.hidden=!won;$("play-controls").hidden=won;
 if(won){out.innerHTML='<div class="win-copy"><h2>'+t.success+'</h2><p>'+t.winDesc+(O.withinPar(state,level.target)?" "+t.star:"")+'</p></div><div class="win-actions"><button id="terminal-back">'+t.undoStep+'</button><button id="terminal-history">'+t.history+'</button>'+(levelIndex<LEVELS.length-1?'<button id="terminal-replay">'+t.again+'</button>':"")+'<button id="terminal-next">'+(levelIndex<LEVELS.length-1?t.next:t.again)+'</button></div>';
 $("terminal-back").onclick=undo;$("terminal-history").onclick=()=>openSheet("timeline");if($("terminal-replay"))$("terminal-replay").onclick=()=>load(levelIndex,true);$("terminal-next").onclick=()=>levelIndex<LEVELS.length-1?load(levelIndex+1):load(levelIndex,true)
 }
window.__CAUSAL_STATE__=()=>JSON.parse(JSON.stringify(state))}
function openSheet(which){closeSheet();sheet=which;const panel=$(which+"-panel");panel.hidden=false;panel.scrollTop=0;$("sheet-shade").hidden=false;panel.querySelector(".sheet-close").focus({preventScroll:true})}
function closeSheet(){if(sheet){$(sheet+"-panel").hidden=true;sheet=null}$("sheet-shade").hidden=true}
function act(a){if(O.won(state,level.target))return;stack.push(state);state=E.step(level,state,a);render();animateFeedback(state.last);const b=document.querySelector('button[data-action="'+a+'"]');b?.classList.add("pressed");setTimeout(()=>b?.classList.remove("pressed"),100)}
function undo(){if(stack.length){state=stack.pop();board.dataset.feedbackEvents="[]";render()}}
$("chapters").innerHTML=tabs();for(const b of document.querySelectorAll("[data-level]"))b.onclick=()=>load(+b.dataset.level);for(const b of document.querySelectorAll("button[data-action]"))b.onclick=()=>act(b.dataset.action);$("undo").onclick=undo;$("reset").onclick=()=>load(levelIndex,true);$("language").onclick=()=>setLanguage(lang==="zh"?"en":"zh");$("help").onclick=()=>openSheet("help");$("show-archive").onclick=()=>openSheet("archive");targetBoard.addEventListener("click",()=>openSheet("archive"));$("show-history").onclick=()=>openSheet("timeline");$("sheet-shade").onclick=closeSheet;for(const b of document.querySelectorAll("[data-close-sheet]"))b.onclick=closeSheet;document.addEventListener("keydown",e=>{if(sheet){if(e.key==="Escape")closeSheet();return}if(e.repeat)return;let a={ArrowUp:"U",ArrowDown:"D",ArrowLeft:"L",ArrowRight:"R",w:"U",s:"D",a:"L",d:"R"," ":"W"}[e.key];if(a){e.preventDefault();act(a)}else if(e.key.toLowerCase()==="z"){e.preventDefault();undo()}else if(e.key.toLowerCase()==="r"){e.preventDefault();load(levelIndex,true)}})
let down=null;board.addEventListener("pointerdown",e=>{down=[e.clientX,e.clientY];board.setPointerCapture(e.pointerId)});board.addEventListener("pointerup",e=>{if(!down)return;let dx=e.clientX-down[0],dy=e.clientY-down[1];down=null;if(Math.max(Math.abs(dx),Math.abs(dy))>=16)act(Math.abs(dx)>Math.abs(dy)?(dx>0?"R":"L"):(dy>0?"D":"U"))});board.addEventListener("pointercancel",()=>down=null);
setLanguage(lang);load(0);
})();
