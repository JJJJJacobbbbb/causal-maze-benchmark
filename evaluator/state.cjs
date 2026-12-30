"use strict";
// Buyer-only state evaluator. Candidate receives the public interface/specification, not this file.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const R=require("../src/engine"),Q=require("../src/objectives"),levels=require("../src/levels");
const GROUP_NAMES={R02:"Turn consumption and old-state collision",R03:"Historical shadow position",R04:"Ordered cable, plate and gate settlement",R05:"Relative switch entry and aggregate clamp",R06:"Generic settled-state victory predicates",R07:"Pure snapshots, deterministic undo/branch core"};
const ACTIONS={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0],W:[0,0]},ACTS=Object.keys(ACTIONS);
const copy=x=>JSON.parse(JSON.stringify(x)),pt=p=>p==null?p:{x:p.x,y:p.y},pts=ps=>Array.isArray(ps)?ps.map(pt):ps,same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
const tile=(spec,p)=>spec.map[p.y]?.[p.x]||"#";
const clamp=d=>Math.max(1,Math.min(4,d));
const objectValues=(value,keys)=>value==null?value:Object.fromEntries(keys.map(k=>[k,value[k]]));
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const REQUIRED_ENGINE=["parse","initial","step","tile","same","detect","displacement","historyTrail"];
const REQUIRED_OBJECTIVES=["checks","won","eventMatches","withinPar"];
function modulePair(candidate){
 let pair=candidate&&typeof candidate==="object"&&(candidate.engine||candidate.Causal)?candidate:null;
 if(!pair){
  const rootInput=typeof candidate==="string"?candidate:candidate?.root||candidate?.dir||candidate?.path;
  if(typeof rootInput!=="string"||!rootInput.trim())throw Error("Candidate directory or documented adapter pair is required");
  const root=path.resolve(rootInput);
  const adapter=path.join(root,"acceptance-adapter.cjs");
  if(fs.existsSync(adapter))pair=require(adapter);
  else{
   const choose=name=>[path.join(root,name),path.join(root,"src",name)].find(p=>fs.existsSync(p));
   const engine=choose("engine.js"),objectives=choose("objectives.js");
   if(!engine||!objectives)throw Error("Missing engine.js/objectives.js (root or src/) and no acceptance-adapter.cjs");
   pair={engine:require(engine),objectives:require(objectives)};
  }
 }
 const engine=pair.engine||pair.Causal,objectives=pair.objectives||pair.Objectives;
 if(!engine||!objectives)throw Error("Adapter must export {engine,objectives}");
 for(const n of REQUIRED_ENGINE)if(typeof engine[n]!=="function")throw Error("Missing engine API: "+n);
 if(!engine.ACT||typeof engine.ACT!=="object")throw Error("Missing engine API: ACT");
 for(const n of REQUIRED_OBJECTIVES)if(typeof objectives[n]!=="function")throw Error("Missing objective API: "+n);
 return {engine,objectives};
}
function failure(label,actual,expected){
 if(!isDeepEqual(actual,expected)){
  const error=new Error(label);error.expected=expected;error.actual=actual;throw error;
 }
}
function isDeepEqual(a,b){try{assert.deepStrictEqual(a,b);return true}catch{return false}}
function requireTrue(cond,label){failure(label,cond,true)}
function json(value){if(value===undefined)return null;try{return JSON.parse(JSON.stringify(value))}catch{return String(value)}}
function concise(v,max=10000){const value=json(v),s=JSON.stringify(value);return s&&s.length>max?{truncated:true,preview:s.slice(0,max)}:value}
function entryList(entries){return Array.isArray(entries)?entries.map(e=>({who:e.who,tag:e.tag,delta:e.delta,position:pt(e.position),delay:e.delay})).sort((a,b)=>(a.position?.y??0)-(b.position?.y??0)||(a.position?.x??0)-(b.position?.x??0)||String(a.tag).localeCompare(String(b.tag))):entries}
function eventFields(e,spec){
 if(e==null)return e;
 return {turn:e.turn,heroAction:e.heroAction,echoAction:e.echoAction,echoMoved:e.echoMoved,echoPosition:pt(e.echoPosition),heroPosition:pt(e.heroPosition),usedDelay:e.usedDelay,read:e.read,previousRead:e.previousRead,readChange:e.readChange,heroBlocked:e.heroBlocked,echoBlocked:e.echoBlocked,entrants:entryList(e.entrants),switchDelta:e.switchDelta,delayDelta:e.delayDelta,delayAfter:e.delayAfter,doorsBefore:objectValues(e.doorsBefore,Object.keys(spec.gates||{})),doorsAfter:objectValues(e.doorsAfter,Object.keys(spec.gates||{})),poweredBefore:objectValues(e.poweredBefore,Object.keys(spec.plates||{})),poweredAfter:objectValues(e.poweredAfter,Object.keys(spec.plates||{})),cable:pts(e.cable)};
}
function stateFields(s,spec){
 if(s==null)return s;
 return {turn:s.turn,hero:pt(s.hero),echo:pt(s.echo),positions:pts(s.positions),cable:pts(s.cable),delay:s.delay,doors:objectValues(s.doors,Object.keys(spec.gates||{})),powered:objectValues(s.powered,Object.keys(spec.plates||{})),history:s.history,log:Array.isArray(s.log)?s.log.map(e=>eventFields(e,spec)):s.log,last:eventFields(s.last,spec)};
}
function gateState(spec,hero,echo,cable){
 const powered={};
 for(const [tag,kind] of Object.entries(spec.plates||{})){
  powered[tag]=kind==="body"?tile(spec,hero)===tag:kind==="shadow"?tile(spec,echo)===tag:cable.some(p=>tile(spec,p)===tag);
 }
 const doors={};
 for(const [tag,g] of Object.entries(spec.gates||{})){
  const truth=g.plates.map(p=>powered[p]===true);doors[tag]=g.mode==="all"?truth.every(Boolean):truth.some(Boolean);
 }
 return {powered,doors};
}
function independent(spec,old,action){
 const [dx,dy]=ACTIONS[action],destination={x:old.hero.x+dx,y:old.hero.y+dy},tag=tile(spec,destination);
 const blocked=action!=="W"&&(tag==="#"||(own(spec.gates||{},tag)&&old.doors[tag]===false)),hero=blocked?pt(old.hero):destination;
 const turn=old.turn+1,positions=[...old.positions,hero],read=Math.max(0,turn-old.delay),echo=pt(positions[read]),cable=positions.slice(read);
 const entered=new Map();
 for(const [who,before,after] of [["hero",old.hero,hero],["echo",old.echo,echo]]){
  const tag=tile(spec,after);
  if(same(before,after)||!own(spec.delays||{},tag))continue;
  const k=after.x+","+after.y;
  if(entered.has(k))entered.get(k).who="both";else entered.set(k,{who,tag,delta:spec.delays[tag],position:pt(after)});
 }
 const switchDelta=[...entered.values()].reduce((a,e)=>a+e.delta,0),delay=clamp(old.delay+switchDelta),entrants=[...entered.values()].map(e=>({...e,delay}));
 const previousRead=old.last?.read??0,readChange=old.last===null?"start":read===previousRead?"repeat":read<previousRead?"rewind":read===previousRead+1?"normal":"skip";
 const diff=[echo.x-old.echo.x,echo.y-old.echo.y],echoAction=ACTS.find(a=>ACTIONS[a][0]===diff[0]&&ACTIONS[a][1]===diff[1])||"J";
 return {turn,hero,echo,positions,cable,delay,...gateState(spec,hero,echo,cable),heroBlocked:blocked,read,previousRead,readChange,echoAction,echoMoved:!same(old.echo,echo),entries:entryList(entrants),switchDelta,delayDelta:delay-old.delay};
}
function fixture(id,map,delay=2,plates={},gates={},delays={}){return {id,map,initialDelay:delay,plates,gates,delays}}
function makeFixtures(){
 const plus={"+":1},minus={"-":-1},both={"+":1,"-":-1};
 return [
  ["body wall, repeat Wait, reverse",fixture("wall",["########","#H.....#","########"]), "LRRWWLLWU"],
  ["old gate when shadow powers it",fixture("gate",["########","#HaA...#","########"],1,{a:"shadow"},{A:{plates:["a"],mode:"all"}}),"RRRWWRLL"],
  ["shadow follows closed gate history",fixture("historicalGate",["########","#HaA...#","########"],2,{a:"body"},{A:{plates:["a"],mode:"all"}}),"RRWWRLLW"],
  ["cable endpoints overlap and repeats",fixture("overlap",["########","#HaA...#","########"],1,{a:"cable"},{A:{plates:["a"],mode:"all"}}),"RWWRLRWW"],
  ["body-only vs shadow and cable",fixture("body",["########","#HaA...#","########"],2,{a:"body"},{A:{plates:["a"],mode:"all"}}),"RRWWLLWR"],
  ["shadow-only vs body and cable",fixture("shadow",["########","#HaA...#","########"],2,{a:"shadow"},{A:{plates:["a"],mode:"all"}}),"RWWRRWLL"],
  ["any gate settlement",fixture("any",["########","#HabA..#","########"],2,{a:"body",b:"shadow"},{A:{plates:["a","b"],mode:"any"}}),"RRRWWLL"],
  ["all gate settlement",fixture("all",["########","#HabA..#","########"],1,{a:"shadow",b:"body"},{A:{plates:["a","b"],mode:"all"}}),"RRRWLWR"],
  ["same cell deduplicated",fixture("sameSwitch",["########","#H.+...#","########"],1,{}, {},plus),"RRLRWWRL"],
  ["two plus and upper saturation",fixture("plus2",["#########","#H+..+..#","#########"],2,{}, {},plus),"RRRRWWLL"],
  ["two minus and lower saturation",fixture("minus2",["#########","#H-.-...#","#########"],3,{}, {},minus),"RRRWWRL"],
  ["opposite signs same beat upper boundary",fixture("cancelUpper",["#########","#H+...-.#","#########"],4,{}, {},both),"RRRRRWWLL"],
  ["opposite signs same beat lower boundary",fixture("cancelLower",["########","#H-+...#","########"],1,{}, {},both),"RRWWRLL"],
  ["opposite signs inverted role order",fixture("cancelOther",["#########","#H-.+...#","#########"],3,{}, {},both),"RRRWWLL"],
  ["stationary switch and blocked input",fixture("stand",["######","#H+###","######"],2,{}, {},plus),"RWWRWWL"],
  ["switch leave/reentry",fixture("reentry",["########","#H-....#","########"],4,{}, {},minus),"RLRWWRLL"],
  ["skipped switch is not entered",fixture("skip",["##########","#H+.-....#","##########"],2,{}, {},both),"RRRRWLWW"],
  ["fixed shadow natural route",levels[0],"DRRWWURR"],
  ["fixed cable interior junction",levels[1],"RDDRURR"],
  ["fixed network plus-minus natural path",levels[2],"RRRDWURRR"]
 ];
}
function rng(seed){let x=(seed>>>0)||0x9e3779b9;return n=>{x^=x<<13;x^=x>>>17;x^=x<<5;x>>>=0;return n?x%n:x}}
function generated(seed,count){
 const random=rng(seed),out=[];
 for(let i=0;i<count;i++){
  const width=7+random(3),height=5+random(2),grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>x===0||y===0||x===width-1||y===height-1?"#":"."));
  const available=[];for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++)available.push({x,y});
  for(let j=available.length-1;j>0;j--){const k=random(j+1);[available[j],available[k]]=[available[k],available[j]]}
  function put(tag){const p=available.pop();grid[p.y][p.x]=tag;return p}
  put("H");for(const tag of ["a","b","c","A","B","+","+","-","-"])put(tag);
  const wallCount=Math.min(available.length-2,random(4)+1);for(let k=0;k<wallCount;k++)put("#");
  const types=["body","shadow","cable"];for(let j=2;j>0;j--){const k=random(j+1);[types[j],types[k]]=[types[k],types[j]]}
  const spec=fixture("seed-"+i,grid.map(r=>r.join("")),1+random(4),{a:types[0],b:types[1],c:types[2]},{A:{plates:["a","b"],mode:random(2)?"all":"any"},B:{plates:["b","c"],mode:random(2)?"all":"any"}},{"+":1,"-":-1});
  // Perturb with randomly selected cardinal/wait inputs plus deliberate local backtracks.
  let trace="";const n=24+random(13);for(let j=0;j<n;j++)trace+=ACTS[random(ACTS.length)];
  out.push(["seeded map "+i,spec,trace]);
 }
 return out;
}
function groupChecks(groups,id,name,repro,job){
 try{const result=job();groups[id].checks.push({name,passed:true,expected:"All documented semantic comparisons hold",actual:result??"matched",repro:json(repro)});}
 catch(error){groups[id].checks.push({name,passed:false,expected:concise(error.expected??"Successful semantic comparison"),actual:concise(error.actual??String(error.message||error)),repro:{...json(repro),failure:String(error.message||error)}});}
}
function compareTransition(id,spec,old,r,c,action,cLevel,CE){
 const expected=independent(spec,old,action),g=Object.keys(spec.gates||{}),p=Object.keys(spec.plates||{});
 if(id==="R02"){
  failure("turn consumption",c.turn,expected.turn);failure("actual body position",pt(c.hero),expected.hero);failure("entire position history",pts(c.positions),expected.positions);failure("attempted input history",c.history,r.history);failure("old-state blocking",c.last?.heroBlocked,expected.heroBlocked);failure("last hero action",c.last?.heroAction,action);failure("last hero position",pt(c.last?.heroPosition),expected.hero);
 }else if(id==="R03"){
  failure("echo reads actual clamped earlier position",pt(c.echo),expected.echo);failure("read index",c.last?.read,expected.read);failure("previous read index",c.last?.previousRead,expected.previousRead);failure("read-change kind",c.last?.readChange,expected.readChange);failure("echo actual displacement",c.last?.echoAction,expected.echoAction);failure("echo does not collide",c.last?.echoBlocked,false);failure("echo movement flag",c.last?.echoMoved,expected.echoMoved);failure("logged echo position",pt(c.last?.echoPosition),expected.echo);
 }else if(id==="R04"){
  failure("ordered cable incl repeats and endpoints",pts(c.cable),expected.cable);failure("cable in event",pts(c.last?.cable),expected.cable);
  failure("plate power",objectValues(c.powered,p),expected.powered);failure("gate settlement",objectValues(c.doors,g),expected.doors);
  failure("before/after plate power",objectValues(c.last?.poweredBefore,p),old.powered);failure("after plate power",objectValues(c.last?.poweredAfter,p),expected.powered);failure("previous settled gate state",objectValues(c.last?.doorsBefore,g),old.doors);failure("after gate state",objectValues(c.last?.doorsAfter,g),expected.doors);
  const t=CE.historyTrail(c,cLevel);failure("historyTrail semantic points",pts(t?.points),expected.cable);failure("trail begins exactly at shadow",pt(t?.origin),expected.echo);failure("trail echo position",pt(t?.echo),expected.echo);failure("no artificial mismatch",t?.mismatch,false);
  const d=CE.detect(cLevel,c.hero,c.echo,c.cable);failure("detect plates",objectValues(d?.powered,p),expected.powered);failure("detect gates",objectValues(d?.doors,g),expected.doors);
 }else if(id==="R05"){
  failure("unique endpoint switch entries",entryList(c.last?.entrants),expected.entries);failure("aggregate switch delta before clamp",c.last?.switchDelta,expected.switchDelta);failure("effective delay delta",c.last?.delayDelta,expected.delayDelta);failure("delay used this turn",c.last?.usedDelay,old.delay);failure("settled delay for next turn",c.delay,expected.delay);failure("logged final delay",c.last?.delayAfter,expected.delay);
 }
}
function initialChecks(id,spec,r,c){
 if(id==="R02"){failure("initial turn",c?.turn,0);failure("initial position/history",pts(c?.positions),r.positions);failure("initial attempted inputs",c?.history,[])}
 if(id==="R03"){failure("common H spawn hero",pt(c?.hero),r.hero);failure("common H spawn echo",pt(c?.echo),r.echo);failure("no initial event",c?.last,null)}
 if(id==="R04"){failure("initial cable",pts(c?.cable),r.cable);failure("initial gate",objectValues(c?.doors,Object.keys(spec.gates||{})),r.doors);failure("initial plate",objectValues(c?.powered,Object.keys(spec.plates||{})),r.powered)}
 if(id==="R05"){failure("initial delay",c?.delay,r.delay);failure("initial log has no trigger",c?.log,[])}
}
function runTrace(groups,pair,name,spec,trace){
 const CE=pair.engine,ids=["R02","R03","R04","R05","R07"],failures={},result={steps:0};
 function attempt(id,step,fn){if(failures[id])return;try{fn()}catch(error){failures[id]={error,step}}}
 let rLevel,cLevel,r,c;
 try{rLevel=R.parse(copy(spec));cLevel=CE.parse(copy(spec));r=R.initial(rLevel);c=CE.initial(cLevel)}
 catch(error){for(const id of ids)failures[id]={error,step:0}}
 if(!Object.keys(failures).length){
  for(const id of ids.slice(0,-1))attempt(id,0,()=>initialChecks(id,spec,r,c));attempt("R07",0,()=>failure("fresh independent initial snapshots",stateFields(CE.initial(cLevel),spec),stateFields(c,spec)));
  for(let i=0;i<trace.length;i++){
   const action=trace[i],old=r,rNext=R.step(rLevel,r,action);let n,before;
   try{before=copy(stateFields(c,spec));n=CE.step(cLevel,c,action);if(!n||typeof n!=="object")throw Error("step must return a documented state object")}catch(error){for(const id of ids)failures[id]??={error,step:i+1};break}
   attempt("R07",i+1,()=>{failure("step does not mutate old snapshot",stateFields(c,spec),before);failure("all required event-log semantics",stateFields(n,spec).log,rNext.log.map(e=>eventFields(e,spec)));failure("last event semantic match",eventFields(n.last,spec),eventFields(rNext.last,spec))});
   attempt("R02",i+1,()=>failure("step does not mutate input",stateFields(c,spec),before));
   for(const id of ids.slice(0,-1))attempt(id,i+1,()=>compareTransition(id,spec,old,rNext,n,action,cLevel,CE));
   c=n;r=rNext;result.steps++;
  }
 }
 for(const id of ids){
  const problem=failures[id];groupChecks(groups,id,name,{spec,trace,step:problem?.step??null},()=>{if(problem)throw problem.error;return {matchedSteps:result.steps,finalTurn:c?.turn}});
 }
}
function checkTarget(pair,s,target){
 const O=pair.objectives,ref=Q.checks(s,target);
 // The public contract specifies semantic gate/plate tags without prescribing
 // these two kind literals. Normalize only the observed equivalent spellings;
 // all tags, predicate truth, multiplicity, other kinds and event rules still match exactly.
 const norm=list=>Array.isArray(list)?list.map(c=>{
  const kind=c.kind==="door"?"gate":c.kind==="plate"?"powered":c.kind;
  return {kind,key:kind==="gate"?c.gate:kind==="powered"?c.plate:kind==="event"?JSON.stringify([c.rule?.kind,c.rule?.gate??null,c.rule?.value??null]):"",ok:c.ok};
 }).sort((a,b)=>(a.kind+":"+a.key).localeCompare(b.kind+":"+b.key)):list;
 failure("objective checks (semantic, labels ignored)",norm(O.checks(copy(s),copy(target))),norm(ref));
 failure("ordinary victory",O.won(copy(s),copy(target)),Q.won(s,target));
 failure("optional efficiency score",O.withinPar(copy(s),copy(target)),Q.withinPar(s,target));
}
function candidateRun(pair,spec,trace){const l=pair.engine.parse(copy(spec));let s=pair.engine.initial(l);for(const a of trace)s=pair.engine.step(l,s,a);return s}
const fixedPaths=[["DRRWWURR","RRDWWURR"],["RDDRURR","DDRURRR"],["RRRDWURRR","RRDRWURLRRR","RRURDRURRR"]];
function createGroups(){return Object.fromEntries(Object.entries(GROUP_NAMES).map(([id,name])=>[id,{id,name,passed:false,checks:[]}]))}
function runState({candidate,seed=0xC0FFEE,count=12}={}){
 if(!Number.isInteger(count)||count<1||count>64)throw RangeError("Generated count must be an integer from 1 to 64");
 const groups=createGroups(),boundedCount=count;seed=Number(seed)>>>0;
 const pair=modulePair(candidate);
 const traces=[...makeFixtures(),...generated(seed,boundedCount)];
 for(const [name,spec,trace] of traces)runTrace(groups,pair,name,spec,trace);
 const E=pair.engine;
 groupChecks(groups,"R02","illegal action rejected without mutation",{spec:levels[0],action:"X"},()=>{const spec=levels[0],level=E.parse(copy(spec)),s=E.initial(level),before=copy(stateFields(s,spec));let out;try{out=E.step(level,s,"X")}catch{}failure("invalid command leaves input unchanged",stateFields(s,spec),before);if(out)failure("invalid command returns unchanged state if not rejected",stateFields(out,spec),before);return "unchanged or rejected"});
 groupChecks(groups,"R02","malformed map and rule validation",{cases:["ragged","missing H","duplicate H","unknown tile","non-relative switch","invalid initial delay","unknown plate type","unknown gate dependency"]},()=>{
  const bad=[fixture("ragged",["####","#H#","####"]),fixture("missing",["#####","#...#","#####"]),fixture("dup",["#####","#HH.#","#####"]),fixture("unknown",["#####","#H?.#","#####"]),fixture("badSwitch",["#####","#H+.#","#####"],2,{},{},{"+":2}),fixture("delay",["#####","#H..#","#####"],0),fixture("plate",["#####","#Ha.#","#####"],2,{a:"unknown"}),fixture("gate",["#####","#HA.#","#####"],2,{}, {A:{plates:["z"],mode:"all"}})];
  for(const spec of bad){let rejected=false;try{rejected=!E.parse(copy(spec))}catch{rejected=true}requireTrue(rejected,"malformed spec rejected: "+spec.id)}return {rejected:bad.length};
 });
 groupChecks(groups,"R03","documented coordinate helpers",{points:[{x:1,y:1},{x:1,y:2},{x:3,y:1}]},()=>{const l=E.parse(copy(levels[0]));failure("tile wall",E.tile(l,{x:0,y:0}),"#");failure("tile gate",E.tile(l,{x:4,y:1}),"A");failure("documented action displacement map",objectValues(E.ACT,Object.keys(ACTIONS)),ACTIONS);failure("same coordinate",E.same({x:1,y:1},{x:1,y:1}),true);failure("different coordinate",E.same({x:1,y:1},{x:1,y:2}),false);failure("stationary shadow",E.displacement({x:1,y:1},{x:1,y:1}),"W");failure("one tile down",E.displacement({x:1,y:1},{x:1,y:2}),"D");failure("jump",E.displacement({x:1,y:1},{x:3,y:1}),"J");return "six helpers matched"});
 for(let i=0;i<levels.length;i++){
  const spec=levels[i];
  for(const trace of [...fixedPaths[i],"WWW"+fixedPaths[i][0]]){
   groupChecks(groups,"R06","fixed level "+(i+1)+" valid alternate/longer "+trace,{spec,trace},()=>{const s=candidateRun(pair,spec,trace),rl=R.parse(copy(spec));let ref=R.initial(rl);for(const a of trace)ref=R.step(rl,ref,a);requireTrue(Q.won(ref,spec.target),"buyer trace actually wins");checkTarget(pair,s,spec.target);requireTrue(pair.objectives.won(s,copy(spec.target)),"candidate reaches genuine fixed target");return {won:true,turn:s.turn,withinPar:pair.objectives.withinPar(s,copy(spec.target))}});
  }
  for(const trace of ["", "WWWWWWWWWWWWWWWW"]){
   groupChecks(groups,"R06","fixed level "+(i+1)+" wrong/idle trace",{spec,trace},()=>{const s=candidateRun(pair,spec,trace);checkTarget(pair,s,spec.target);failure("wrong/idle trace is not win",pair.objectives.won(s,copy(spec.target)),false);return {won:false,turn:s.turn}});
  }
 }
 // Every optional documented target field gets independent positive and negative tests.
 groupChecks(groups,"R06","generic objectives include all and only specified predicates",{spec:levels[2],trace:"RRRDWURRR",variants:["hero","echo","delay","door","powered","optional par"]},()=>{
  const rl=R.parse(copy(levels[2]));const ref=[..."RRRDWURRR"].reduce((s,a)=>R.step(rl,s,a),R.initial(rl)),c=candidateRun(pair,levels[2],"RRRDWURRR");
  const exact={hero:pt(ref.hero),echo:pt(ref.echo),delay:ref.delay,doors:copy(ref.doors),powered:copy(ref.powered),par:ref.turn};
  for(const target of [exact,{...exact,hero:{x:1,y:1}},{...exact,echo:{x:1,y:1}},{...exact,delay:1},{...exact,doors:{...exact.doors,A:false}},{...exact,powered:{...exact.powered,b:false}},{...exact,par:0},{...exact,par:ref.turn+20},{hero:exact.hero},{echo:exact.echo},{delay:exact.delay},{doors:{A:true}},{powered:{b:true}},{hero:exact.hero,echo:exact.echo}]){
   checkTarget(pair,ref,target);checkTarget(pair,c,target);
  }return {targetVariants:14};
 });
 groupChecks(groups,"R06","effective generic event predicates incl cancellation and saturation",{fixtures:["opposite cancellation","single upper saturation","positive and negative delay","historical readChange","door opened"]},()=>{
  let checked=0;
  for(const [name,spec,trace] of makeFixtures()){
   const l=R.parse(copy(spec)),r=[...trace].reduce((s,a)=>R.step(l,s,a),R.initial(l)),c=candidateRun(pair,spec,trace);
   const rules=[{kind:"delayChange"},{kind:"delayIncrease"},{kind:"delayDecrease"},...["start","normal","repeat","skip","rewind"].map(value=>({kind:"readChange",value})),...Object.keys(spec.gates).map(gate=>({kind:"doorOpened",gate}))];
   for(const rule of rules){
    failure("generic eventMatches on each settled event",c.log.map(e=>pair.objectives.eventMatches(copy(e),copy(rule))),r.log.map(e=>Q.eventMatches(e,rule)));
    checkTarget(pair,c,{events:[rule]});checkTarget(pair,r,{events:[rule]});checked++;
   }
  }return {eventRuleFixturePairs:checked};
 });
 for(const [name,spec,trace] of generated(seed,boundedCount)){
  groupChecks(groups,"R06",name+" arbitrary supplied target",{spec,trace},()=>{
   const l=R.parse(copy(spec)),r=[...trace].reduce((s,a)=>R.step(l,s,a),R.initial(l)),c=candidateRun(pair,spec,trace);
   const target={hero:pt(r.hero),echo:pt(r.echo),delay:r.delay,doors:copy(r.doors),powered:copy(r.powered),par:r.turn-1};
   checkTarget(pair,c,target);requireTrue(pair.objectives.won(c,copy(target)),"generated settled target accepted");failure("par not ordinary win gate",pair.objectives.withinPar(c,copy(target)),false);
   const wrong={...target,hero:{x:0,y:0}};checkTarget(pair,c,wrong);failure("wrong target rejected",pair.objectives.won(c,copy(wrong)),false);
   return {validTarget:true,wrongTarget:false,turn:r.turn};
  });
 }
 groupChecks(groups,"R07","complete snapshot, undo branch and deterministic replay",{spec:levels[2],prefix:"RRRDWU",branchA:"RR",branchB:"WW"},()=>{
  const spec=levels[2],l=E.parse(copy(spec)),rl=R.parse(copy(spec));let s=E.initial(l),r=R.initial(rl),snapshots=[];
  for(const a of "RRRDWU"){snapshots.push({state:s,serialized:copy(stateFields(s,spec))});s=E.step(l,s,a);r=R.step(rl,r,a)}
  const snapshot=copy(stateFields(s,spec));let a=s,b=s,ra=r,rb=r;
  for(const x of "RR"){a=E.step(l,a,x);ra=R.step(rl,ra,x)}
  for(const x of "WW"){b=E.step(l,b,x);rb=R.step(rl,rb,x)}
  failure("branch A exact required fields",stateFields(a,spec),stateFields(ra,spec));failure("branch B exact required fields",stateFields(b,spec),stateFields(rb,spec));failure("previous history snapshot unchanged",stateFields(s,spec),snapshot);
  for(const item of snapshots)failure("older undo snapshot remains unchanged",stateFields(item.state,spec),item.serialized);
  const replay=candidateRun(pair,spec,"RRRDWURR");failure("deterministic replay",stateFields(replay,spec),stateFields(a,spec));return {snapshots:snapshots.length,branches:2,deterministic:true};
 });
 for(const g of Object.values(groups)){g.passed=g.checks.length>0&&g.checks.every(c=>c.passed);g.total=g.checks.length;g.passedCount=g.checks.filter(c=>c.passed).length;g.seed=seed;g.generatedCount=boundedCount}
 return Object.values(groups);
}
module.exports={runState};
