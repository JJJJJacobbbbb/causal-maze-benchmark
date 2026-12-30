(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.Causal=api})(globalThis,function(){
"use strict";
const ACT={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0],W:[0,0]},copy=o=>JSON.parse(JSON.stringify(o)),pos=p=>({x:p.x,y:p.y}),same=(a,b)=>a.x===b.x&&a.y===b.y;
const validDelay=d=>Number.isInteger(d)&&d>=1&&d<=4;
function parse(spec){
 const rows=spec.map;if(!Array.isArray(rows)||!rows.length||!rows[0].length||rows.some(r=>typeof r!=="string"||r.length!==rows[0].length))throw Error("invalid map");
 const starts={},gates={},plates={},pads={};const gateSpec=spec.gates||{},plateSpec=spec.plates||{},delaySpec=spec.delays||{};
 for(const [tag,type] of Object.entries(plateSpec))if(!["body","shadow","cable"].includes(type))throw Error("invalid plate type "+tag);
 for(const [tag,definition] of Object.entries(gateSpec))if(!["all","any"].includes(definition.mode)||!Array.isArray(definition.plates)||!definition.plates.length||definition.plates.some(t=>!Object.hasOwn(plateSpec,t)))throw Error("invalid gate definition "+tag);
 for(const d of Object.values(delaySpec))if(d!==1&&d!==-1)throw Error("invalid switch delta");
 for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
  const c=rows[y][x],p={x,y};if(c==="H"){if(starts.H)throw Error("duplicate start");starts.H=p}
  else if(Object.hasOwn(gateSpec,c)){(gates[c]||=[]).push(p)}
  else if(Object.hasOwn(plateSpec,c)){(plates[c]||=[]).push(p)}
  else if(Object.hasOwn(delaySpec,c)){pads[c]=delaySpec[c]}
  else if(!"#.".includes(c))throw Error("unknown map tile "+c)
 }
 if(!starts.H)throw Error("missing shared start");starts.E=pos(starts.H);
 if(!validDelay(spec.initialDelay))throw Error("invalid initial delay");
 return {...copy(spec),width:rows[0].length,height:rows.length,starts,gatesByTile:gates,platesByTile:plates,pads,plates:copy(plateSpec),gates:copy(gateSpec)};
}
function tile(level,p){return level.map[p.y]?.[p.x]||"#"}
function detect(level,hero,echo,cable,options={}){
 const powered={},cableTags=new Set(cable.map(p=>tile(level,p)));
 for(const [tag,type] of Object.entries(level.plates)){
  powered[tag]=type==="body"?tile(level,hero)===tag:type==="shadow"?!options.disableShadow&&tile(level,echo)===tag:!options.disableCable&&(options.endpointCable?[hero,echo].some(p=>tile(level,p)===tag):cableTags.has(tag));
 }
 const doors={};for(const [tag,def] of Object.entries(level.gates)){
  const bits=def.plates.map(k=>powered[k]===true);
  doors[tag]=!options.disableDoors&&(def.mode==="all"?bits.every(Boolean):bits.some(Boolean));
 }
 return {doors,powered};
}
function initial(level,options={}){const hero=pos(level.starts.H),echo=pos(hero),positions=[pos(hero)],cable=[pos(hero)];
 return {turn:0,hero,echo,positions,cable,delay:level.initialDelay,...detect(level,hero,echo,cable,options),history:[],log:[],last:null};
}
function move(level,s,p,action){
 const [dx,dy]=ACT[action],next={x:p.x+dx,y:p.y+dy},c=tile(level,next);
 const blocked=action!=="W"&&(c==="#"||(Object.hasOwn(s.doors,c)&&!s.doors[c]));
 return {p:blocked?pos(p):next,blocked};
}
function displacement(old,next){
 const dx=next.x-old.x,dy=next.y-old.y;
 for(const [a,d] of Object.entries(ACT))if(dx===d[0]&&dy===d[1])return a;
 return "J";
}
function step(level,s,action,options={}){
 if(!Object.hasOwn(ACT,action))throw Error("bad action");
 const t=s.turn+1,h=move(level,s,s.hero,action),positions=[...s.positions,pos(h.p)],read=Math.max(0,t-s.delay),echo=pos(positions[read]),cable=positions.slice(read).map(pos);
 const entrants=[];
 // Count actual endpoint entry per physical tile; sum signed deltas and clamp once.
 for(const [who,old,next] of [["echo",s.echo,echo],["hero",s.hero,h.p]]){
  const tag=tile(level,next);
  if(!options.disableDelay&&!same(old,next)&&Object.hasOwn(level.pads,tag)){
   const delta=level.pads[tag];if((delta>0&&options.disablePlus)||(delta<0&&options.disableMinus))continue;
   const existing=entrants.find(e=>same(e.position,next));
   if(existing)existing.who="both";else entrants.push({who,tag,delta,position:pos(next)});
  }
 }
 const switchDelta=entrants.reduce((sum,e)=>sum+e.delta,0),delay=Math.max(1,Math.min(4,s.delay+switchDelta));
 for(const entry of entrants)entry.delay=delay;
 const {doors,powered}=detect(level,h.p,echo,cable,options),prev=s.last?.read??0;
 const last={turn:t,heroAction:action,echoAction:displacement(s.echo,echo),echoMoved:!same(s.echo,echo),echoPosition:pos(echo),heroPosition:pos(h.p),usedDelay:s.delay,read,previousRead:prev,readChange:s.last===null?"start":read===prev?"repeat":read<prev?"rewind":read===prev+1?"normal":"skip",heroBlocked:h.blocked,echoBlocked:false,entrants,switchDelta,delayDelta:delay-s.delay,delayAfter:delay,doorsBefore:{...s.doors},doorsAfter:{...doors},poweredBefore:{...s.powered},poweredAfter:{...powered},cable:cable.map(pos)};
 return {turn:t,hero:pos(h.p),echo,positions,cable,delay,doors,powered,history:[...s.history,action],log:[...s.log,last],last};
}
function nextPreview(level,s,count=4){
 let cur=s;const out=[];
 for(let i=0;i<count;i++){
  cur=step(level,cur,"W");
  out.push({t:cur.turn,index:cur.last.read,action:cur.last.echoAction,position:pos(cur.echo),blocked:false,delayAfter:cur.delay});
 }
 return out;
}
// Historical compatibility; no future movement claim. Use nextPreview with the actual level.
function nextPlan(s,count=6){return Array.from({length:count},(_,i)=>{const t=s.turn+i+1,index=Math.max(0,t-s.delay);return {t,index,action:null,conditional:true}})}
function actionAt(history,index){return index<1||index>history.length?"W":history[index-1]}
function historyTrail(s,level){return {points:s.cable.map(pos),origin:pos(s.echo),echo:pos(s.echo),mismatch:false}}
return {ACT,parse,initial,step,tile,same,nextPreview,historyTrail,nextPlan,actionAt,detect,displacement};
});
