const fs=require("node:fs"),{performance}=require("node:perf_hooks"),solve=require("./solve.cjs"),levels=require(process.env.CAUSAL_LEVELS||"../src/levels"),E=require(process.env.CAUSAL_ENGINE||"../src/engine"),O=require(process.env.CAUSAL_OBJECTIVES||"../src/objectives");
const results=[];
// Deterministic exploration of candidate layouts: no explicit delay goal.
// Compare the full reachable projection onto positions, gates and plate states.
function allProjections(raw,options={}){
 const m=E.parse(raw),initial=E.initial(m,options),queue=[initial],seen=new Set,projection=new Set;
 const key=s=>JSON.stringify([s.positions.slice(-5),s.echo,s.delay,s.doors,s.powered,s.turn-(s.last?.read??0),s.last===null]);
 seen.add(key(initial));
 for(let i=0;i<queue.length;i++){
  const s=queue[i];projection.add(JSON.stringify([s.hero,s.echo,s.doors,s.powered]));
  for(const a of "RDLUW"){const n=E.step(m,s,a,options),k=key(n);if(seen.has(k))continue;seen.add(k);queue.push(n)}
 }
 return {count:seen.size,projection};
}
const candidateRows=[
 ["#H++abAcB#","###.-#####"],["#H++abAcB#","###d-#####"],
 ["#H++baAcB#","###.-#####"],["#H++aAbBc#","###.-#...#"],
 ["#H+aAbBc.#","##+-#....#"],["#H+..A.cB#","##-ab#...#"],
 ["#H+..A.cB#","#..-ab#..#"],["#H+abA.cB#","##.-##...#"],
 ["#H+b.aAcB#","###.-#####"]
];
const projectionSweep=[];
for(const [r1,r2] of candidateRows)for(const initialDelay of [1,2]){
 const d=r2.includes("d"),raw={map:["##########",r1,r2,"##########"],initialDelay,gates:{A:{plates:["a","b"],mode:"all"},B:{plates:d?["c","d"]:["c"],mode:"all"}},plates:{a:"shadow",b:"cable",c:"body",...(d?{d:"cable"}:{})},delays:{"+":1,"-":-1}};
 const normal=allProjections(raw),plus=allProjections(raw,{disablePlus:true}),minus=allProjections(raw,{disableMinus:true}),minusExclusive=[...normal.projection].filter(k=>!minus.projection.has(k)),dualExclusive=minusExclusive.filter(k=>!plus.projection.has(k));
 projectionSweep.push({raw,normalStates:normal.count,plusDisabledStates:plus.count,minusDisabledStates:minus.count,normalProjectionCount:normal.projection.size,minusExclusiveCount:minusExclusive.length,dualExclusiveCount:dualExclusive.length});
}

for(const m of levels){
 const variants={};for(const condition of ["normal","shadow","cable","endpointOnly","delay","plus","minus","gate"]){
  const start=performance.now(),r=solve(m,condition==="normal"?undefined:condition);
  variants[condition]={...r,elapsedMs:+(performance.now()-start).toFixed(2)};
 }
 const {path}=variants.normal,level=E.parse(m);
 const alternatePath=({shadow:"DRRWWURR",cable:"DDRURRR",network:"RRDRWURLRRR"})[m.id]||"WWW"+path;
 const alternateState=[...alternatePath].reduce((s,a)=>E.step(level,s,a),E.initial(level));
 const slowerPath="WWW"+path,slowerState=[...slowerPath].reduce((s,a)=>E.step(level,s,a),E.initial(level));
 const relaxed={...m,target:{...m.target}};delete relaxed.target.delay;
 const relaxedDelayAblations=m.id==="network"?{plus:solve(relaxed,"plus"),minus:solve(relaxed,"minus")}:undefined;
 const cancellationFreePath=m.id==="network"?"RRURDRURRR":null,cancellationFreeState=cancellationFreePath?[...cancellationFreePath].reduce((s,a)=>E.step(level,s,a),E.initial(level)):null;
 const cancellationFree=cancellationFreeState?{path:cancellationFreePath,won:O.won(cancellationFreeState,m.target),moves:cancellationFreeState.turn,oppositeCancellation:cancellationFreeState.log.some(e=>e.entrants.some(x=>x.delta>0)&&e.entrants.some(x=>x.delta<0)),trace:cancellationFreeState.log}:undefined;
 results.push({id:m.id,target:m.target,variants,cancellationFree,alternate:{path:alternatePath,won:O.won(alternateState,m.target),moves:alternateState.turn,withinPar:O.withinPar(alternateState,m.target),positions:alternateState.positions,trace:alternateState.log},slower:{path:slowerPath,won:O.won(slowerState,m.target),moves:slowerState.turn,withinPar:O.withinPar(slowerState,m.target)},relaxedDelayAblations});
}
let report={node:process.version,method:"Bounded breadth-first search over UDLRW in deterministic right/down/left/up/wait order. Transposition key includes the last five positions, current shadow, active delay, doors, powered plates, elapsed-read offset, initial-step flag and accumulated event predicates; absolute step count is not a win condition. First result is shortest unit-action trace. A negative result labeled exhaustive exhausts the finite quotient; otherwise it is only bounded by maxDepth. Endpoint-only ablation powers cable plates solely at body and shadow endpoints; other variants selectively disable plate type, clocks, plus or minus independently, or gates.",peakRSSKiB:process.resourceUsage().maxRSS,results,projectionSweep};
fs.mkdirSync("docs",{recursive:true});fs.writeFileSync("docs/solver-results.json",JSON.stringify(report,null,2));for(const r of results){console.log(r.id,Object.fromEntries(Object.entries(r.variants).map(([k,v])=>[k,{reachable:v.reachable,path:v.path,expanded:v.expanded,unique:v.unique,exhaustive:v.exhaustive,maxDepth:v.maxDepth,elapsedMs:v.elapsedMs}])));console.log("alternate",{path:r.alternate.path,won:r.alternate.won,moves:r.alternate.moves,withinPar:r.alternate.withinPar});console.log("slower",{...r.slower});if(r.relaxedDelayAblations)console.log("relaxed explicit delay removed",Object.fromEntries(Object.entries(r.relaxedDelayAblations).map(([k,v])=>[k,{reachable:v.reachable,path:v.path,expanded:v.expanded,exhaustive:v.exhaustive,finalDelay:v.state?.delay}])));if(r.cancellationFree)console.log("cancellation-free",{path:r.cancellationFree.path,won:r.cancellationFree.won,moves:r.cancellationFree.moves,oppositeCancellation:r.cancellationFree.oppositeCancellation})}console.log("projection sweep (no explicit delay target)",projectionSweep.map(x=>({rows:x.raw.map.slice(1,-1),init:x.raw.initialDelay,normalStates:x.normalStates,plusDisabled:x.plusDisabledStates,minusDisabled:x.minusDisabledStates,normalProjections:x.normalProjectionCount,minusExclusive:x.minusExclusiveCount,dualExclusive:x.dualExclusiveCount})));console.log("Peak RSS",report.peakRSSKiB,"KiB");
