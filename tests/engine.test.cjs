const assert=require("node:assert/strict"),E=require(process.env.CAUSAL_ENGINE||"../src/engine"),O=require(process.env.CAUSAL_OBJECTIVES||"../src/objectives"),levels=require(process.env.CAUSAL_LEVELS||"../src/levels"),solve=require("./solve.cjs");
let tests=0;function test(n,f){f();tests++;console.log("PASS",n)}
const make=(map,details={})=>E.parse({map,initialDelay:2,gates:{},plates:{},delays:{},...details});
const run=(m,actions)=>[...actions].reduce((s,a)=>E.step(m,s,a),E.initial(m));
const p=(x,y=1)=>({x,y}),m1=E.parse(levels[0]),m2=E.parse(levels[1]),m3=E.parse(levels[2]);
test("shared starting cell and position zero",()=>{
 const s=E.initial(m1);assert.deepEqual(s.hero,m1.starts.H);assert.deepEqual(s.echo,s.hero);assert.deepEqual(s.positions,[s.hero]);assert.deepEqual(s.cable,[s.hero]);assert.equal(s.turn,0);
});
test("body moves while shadow reads clamped historical coordinates",()=>{
 const m=make(["########","#H.....#","########"]);let s=E.initial(m);
 for(const [i,a] of [..."RRRRW"].entries()){const oldDelay=s.delay;s=E.step(m,s,a);assert.equal(s.turn,i+1);assert.equal(s.last.read,Math.max(0,s.turn-oldDelay));assert.deepEqual(s.echo,s.positions[s.last.read])}
});
test("wall and closed gate append stationary positions without mutating input",()=>{
 let s=E.initial(m2);for(const a of "LRRRR"){const before=JSON.stringify(s),next=E.step(m2,s,a);assert.equal(JSON.stringify(s),before);assert.equal(next.positions.length,s.positions.length+1);if(next.last.heroBlocked)assert.deepEqual(next.positions.at(-1),s.hero);s=next}
 assert.equal(s.log[0].heroBlocked,true);assert.deepEqual(s.positions[0],s.positions[1]);assert.equal(s.last.heroBlocked,true);
});
test("wait appends same coordinate and advances clock",()=>{
 const s=run(m1,"RW");assert.deepEqual(s.positions[1],s.positions[2]);assert.equal(s.turn,2);assert.equal(s.last.heroBlocked,false);
});
test("cable is chronological positions from read index inclusive",()=>{
 const m=make(["########","#H.....#","########"],{initialDelay:3}),s=run(m,"RRLRW");
 assert.deepEqual(s.cable,s.positions.slice(s.last.read));assert.deepEqual(s.cable[0],s.echo);assert.deepEqual(s.cable.at(-1),s.hero);
 assert.ok(s.cable.some((q,i)=>i&&E.same(q,s.cable[i-1])));
 const t=E.historyTrail(s,m);assert.deepEqual(t.points,s.cable);assert.deepEqual(t.origin,s.echo);assert.equal(t.mismatch,false);
});
test("cable interior powers plate when neither endpoint stands there",()=>{
 const s=run(m2,"RDDRURR");assert.deepEqual(s.hero,p(5,2));assert.deepEqual(s.echo,p(2,3));assert.ok(s.cable.some(q=>E.same(q,p(3,2))));assert.equal(s.powered.a,true);assert.equal(s.doors.A,true);
});
test("cable endpoints count even on overlap; repeated cells do not double count",()=>{
 const m=make(["########","#HaA...#","########"],{gates:{A:{plates:["a"],mode:"all"}},plates:{a:"cable"},initialDelay:1});
 let s=run(m,"RW");assert.deepEqual(s.echo,p(2));assert.deepEqual(s.hero,p(2));assert.deepEqual(s.cable,[p(2),p(2)]);assert.equal(s.powered.a,true);assert.equal(s.doors.A,true);
 s=E.step(m,s,"R");assert.equal(s.powered.a,true);assert.equal(s.doors.A,true);
});
test("body-only plate ignores cable and shadow",()=>{
 const m=make(["########","#HaA...#","########"],{gates:{A:{plates:["a"],mode:"all"}},plates:{a:"body"}});
 let s=run(m,"R");assert.equal(s.powered.a,true);s=E.step(m,s,"R");assert.equal(s.powered.a,false);assert.equal(s.doors.A,false);assert.ok(s.cable.some(q=>E.same(q,p(2))));
 s=E.step(m,s,"W");assert.deepEqual(s.echo,p(2));assert.equal(s.powered.a,false);
});
test("shadow-only plate ignores body and cable",()=>{
 const m=make(["########","#HaA...#","########"],{gates:{A:{plates:["a"],mode:"all"}},plates:{a:"shadow"}});
 let s=run(m,"R");assert.equal(s.powered.a,false);assert.ok(s.cable.some(q=>E.same(q,p(2))));s=run(m,"RWW");assert.deepEqual(s.echo,p(2));assert.equal(s.powered.a,true);
});
test("movement tests prior doors even when shadow opens gate during same beat",()=>{
 const s=run(m1,"RRDWWU");assert.equal(s.last.heroBlocked,false);assert.equal(s.last.doorsBefore.A,false);assert.equal(s.last.doorsAfter.A,true);
 const before=run(m1,"RRDWWU");const next=E.step(m1,before,"R");assert.equal(next.last.heroBlocked,false);assert.deepEqual(next.hero,p(4));
 // Isolated same-beat crossing attempt: shadow reaches a only on this movement.
 const fixture=make(["########","#HaA...#","########"],{gates:{A:{plates:["a"],mode:"all"}},plates:{a:"shadow"},initialDelay:1});
 const blocked=run(fixture,"RR");assert.equal(blocked.last.heroBlocked,true);assert.equal(blocked.last.doorsBefore.A,false);assert.equal(blocked.last.doorsAfter.A,true);assert.equal(E.step(fixture,blocked,"R").last.heroBlocked,false);
});
test("shadow follows closed gate history without collision testing",()=>{
 const m=make(["########","#HaA...#","########"],{gates:{A:{plates:["a"],mode:"all"}},plates:{a:"body"},initialDelay:2});
 const s=run(m,"RRWW");assert.deepEqual(s.echo,p(3));assert.equal(s.last.doorsBefore.A,false);assert.equal(s.last.echoBlocked,false);assert.deepEqual(s.echo,s.positions[2]);
});
test("all gate requires combined plates and any gate activates with either",()=>{
 const s=run(m3,"RRRDWURRR");assert.deepEqual(s.powered,{a:true,b:true,c:true});assert.deepEqual(s.doors,{A:true,B:true});assert.equal(s.log[3].doorsAfter.A,false);
 const m=make(["########","#HabA..#","########"],{gates:{A:{plates:["a","b"],mode:"any"}},plates:{a:"body",b:"shadow"}});
 assert.deepEqual(run(m,"R").doors,{A:true});
});
test("relative switch changes delay next beat only; current cable uses old delay",()=>{
 const m=make(["#########","#H+.....#","#########"],{delays:{"+":1},initialDelay:1});
 const s=run(m,"R");assert.equal(s.last.usedDelay,1);assert.equal(s.last.switchDelta,1);assert.equal(s.delay,2);assert.equal(s.last.read,0);assert.equal(s.cable.length,2);
 const n=E.step(m,s,"R");assert.equal(n.last.usedDelay,2);assert.equal(n.last.read,0);assert.equal(n.cable.length,3);
});
test("standing, waiting and blocking on a clock does not re-trigger",()=>{
 const m=make(["######","#H+###","######"],{delays:{"+":1},initialDelay:2});
 const s=run(m,"RWW");assert.equal(s.delay,3);assert.deepEqual(s.log[1].entrants,[]);assert.deepEqual(s.log[2].entrants,[]);
 const n=E.step(m,s,"R");assert.equal(n.last.heroBlocked,true);assert.equal(n.last.entrants.some(x=>x.who==="hero"||x.who==="both"),false);assert.equal(n.delay,4);
 const w=E.step(m,n,"W");assert.deepEqual(w.last.entrants,[]);assert.equal(w.delay,4);
});
test("same physical switch simultaneous entry counts once",()=>{
 const m=make(["########","#H.+...#","########"],{initialDelay:1,delays:{"+":1}});
 const s=run(m,"RRLR");assert.deepEqual(s.hero,p(3));assert.deepEqual(s.echo,p(3));assert.equal(s.last.entrants.length,1);assert.equal(s.last.entrants[0].who,"both");assert.equal(s.last.entrants[0].delta,1);assert.equal(s.last.switchDelta,1);assert.equal(s.last.usedDelay,2);assert.equal(s.delay,3);
});
test("same sign distinct physical switches both count and clamp once at upper limit",()=>{
 const m=make(["#########","#H+..+..#","#########"],{initialDelay:2,delays:{"+":1}});
 const s=run(m,"RRRR");assert.equal(s.last.entrants.length,2);assert.deepEqual(s.last.entrants.map(x=>x.delta),[1,1]);assert.notDeepEqual(s.last.entrants[0].position,s.last.entrants[1].position);assert.equal(s.last.usedDelay,3);assert.equal(s.last.switchDelta,2);assert.equal(s.last.delayDelta,1);assert.equal(s.delay,4);
});
test("same sign distinct negative switches clamp once at lower limit",()=>{
 const m=make(["#########","#H-.-...#","#########"],{initialDelay:3,delays:{"-":-1}});
 const s=run(m,"RRR");assert.equal(s.last.entrants.length,2);assert.equal(s.last.usedDelay,2);assert.equal(s.last.switchDelta,-2);assert.equal(s.last.delayDelta,-1);assert.equal(s.delay,1);
});
test("opposing switches cancel independent of which endpoint enters which sign",()=>{
 for(const [row,start] of [["#H+.-...#",1],["#H-.+...#",3]]){
  const m=make(["#########",row,"#########"],{initialDelay:start,delays:{"+":1,"-":-1}}),s=run(m,"RRR");
  assert.equal(s.last.entrants.length,2);assert.deepEqual(new Set(s.last.entrants.map(e=>e.delta)),new Set([1,-1]));assert.equal(s.last.usedDelay,2);assert.equal(s.last.switchDelta,0);assert.equal(s.last.delayDelta,0);assert.equal(s.delay,2);
  assert.equal(O.eventMatches(s.last,{kind:"delayIncrease"}),false);assert.equal(O.eventMatches(s.last,{kind:"delayDecrease"}),false);
 }
});
test("opposing switch cancellation at boundary proves summing before clamping",()=>{
 const upper=make(["#########","#H+...-.#","#########"],{initialDelay:4,delays:{"+":1,"-":-1}}),s=run(upper,"RRRRR");
 assert.equal(s.last.entrants.length,2);assert.equal(s.last.usedDelay,4);assert.equal(s.last.switchDelta,0);assert.equal(s.delay,4);
 const lower=make(["########","#H-+...#","########"],{initialDelay:1,delays:{"+":1,"-":-1}}),n=run(lower,"RR");
 assert.equal(n.last.entrants.length,2);assert.equal(n.last.usedDelay,1);assert.equal(n.last.switchDelta,0);assert.equal(n.delay,1);
});
test("single entries saturate at min and max but remain logged with effective delta zero",()=>{
 for(const [tag,start,delta] of [["+",4,1],["-",1,-1]]){
  const m=make(["######","#H"+tag+"..#","######"],{initialDelay:start,delays:{[tag]:delta}}),s=run(m,"R");assert.equal(s.delay,start);assert.equal(s.last.switchDelta,delta);assert.equal(s.last.delayDelta,0);assert.equal(s.last.entrants.length,1);assert.equal(O.eventMatches(s.last,{kind:"delayChange"}),false);
 }
});
test("leaving and revisiting switch triggers anew while cable contact alone cannot",()=>{
 const m=make(["########","#H-....#","########"],{initialDelay:4,delays:{"-":-1}}),s=run(m,"RLR");
 assert.equal(s.log[0].delayDelta,-1);assert.equal(s.log[1].switchDelta,0);assert.equal(s.log[2].delayDelta,-1);assert.equal(s.delay,2);
 const n=E.step(m,s,"W");assert.equal(n.last.switchDelta,0);assert.ok(n.cable.some(q=>E.tile(m,q)==="-"));assert.equal(n.last.entrants.length,0);assert.equal(n.delay,2);
 assert.equal(E.initial(m).delay,4);
});
test("skip creates a direct multi-cell jump; intermediate switch does not trigger",()=>{
 const m=make(["##########","#H+.-....#","##########"],{initialDelay:2,delays:{"+":1,"-":-1}}),s=run(m,"RRRR");
 assert.equal(s.last.readChange,"skip");assert.equal(s.last.echoAction,"J");assert.equal(E.tile(m,s.positions[1]),"+");assert.deepEqual(s.echo,p(3));assert.deepEqual(s.last.entrants,[]);assert.equal(s.delay,2);
});
test("single +1 lengthens delay by holding read index, rather than coordinate interpolation",()=>{
 const m=make(["########","#H+....#","########"],{initialDelay:1,delays:{"+":1}}),s=run(m,"RR");
 assert.equal(s.last.readChange,"repeat");assert.equal(s.last.read,0);assert.deepEqual(s.echo,p(1));assert.equal(s.last.echoAction,"W");assert.deepEqual(s.cable,s.positions);
});
test("echo stays put for repeated index or repeated coordinate",()=>{
 const s=run(m1,"RR");assert.equal(s.last.read,0);assert.equal(s.last.readChange,"repeat");assert.equal(s.last.echoAction,"W");assert.equal(s.last.echoMoved,false);
});
test("conditional preview exactly equals successive hypothetical waits, including clocks",()=>{
 for(const raw of levels){
  const m=E.parse(raw),r=solve(raw);let s=E.initial(m);
  for(const a of r.path+"W"){const before=JSON.stringify(s),preview=E.nextPreview(m,s,4);assert.equal(preview.length,4);let q=s;
   for(const x of preview){q=E.step(m,q,"W");assert.deepEqual(x,{t:q.turn,index:q.last.read,action:q.last.echoAction,position:q.echo,blocked:false,delayAfter:q.delay})}
   assert.equal(JSON.stringify(s),before);s=E.step(m,s,a);
  }
 }
});
test("undo restored snapshots support independent branch and preview",()=>{
 const s=run(m3,"RRRDWUR"),copy=JSON.stringify(s),x=E.step(m3,s,"R"),y=E.step(m3,s,"W");assert.notDeepEqual(x.hero,y.hero);assert.notDeepEqual(x.cable,y.cable);assert.equal(JSON.stringify(s),copy);assert.deepEqual(E.nextPreview(m3,s),E.nextPreview(m3,JSON.parse(copy)));
});
test("unsupported commands, invalid map and bad plate/gate spec rejected",()=>{
 const s=E.initial(m1),before=JSON.stringify(s);assert.throws(()=>E.step(m1,s,"J"));assert.equal(JSON.stringify(s),before);assert.throws(()=>make(["###","#.#","###"]));assert.throws(()=>make(["#####","#Ha.#","#####"],{plates:{a:"bad"}}));assert.throws(()=>make(["#####","#HA.#","#####"],{gates:{A:{plates:["z"],mode:"all"}}}));assert.throws(()=>make(["#####","#H+.#","#####"],{delays:{"+":2}}));assert.throws(()=>make(["#####","#H-.#","#####"],{delays:{"-":0}}));
});
test("all three BFS paths attain goals; shortest length matches optional par",()=>{
 for(const raw of levels){const m=E.parse(raw),r=solve(raw);assert.equal(r.reachable,true);assert.equal(r.path.length,m.target.par);const s=run(m,r.path);assert.equal(O.won(s,m.target),true);assert.equal(O.withinPar(s,m.target),true)}
});
test("waits beyond par never prevent victory; no arbitrary deadline",()=>{
 for(const raw of levels){const m=E.parse(raw),p=solve(raw).path,s=run(m,"WWWWW"+p);assert.equal(O.won(s,m.target),true);assert.equal(O.withinPar(s,m.target),false)}
});
test("all three levels admit genuinely different legal positional histories",()=>{
 const witnesses=[["RRDWWURR","DRRWWURR"],["RDDRURR","DDRURRR"],["RRRDWURRR","RRDRWURLRRR"]];
 for(const [i,paths] of witnesses.entries()){
  const m=E.parse(levels[i]),histories=[];
  for(const path of paths){const s=run(m,path);assert.equal(O.won(s,m.target),true);histories.push(s.positions)}
  assert.notDeepEqual(histories[0],histories[1]);
 }
});
test("endpoint-only circuit cannot solve puzzles requiring interior cable contact",()=>{
 for(const m of [levels[1],levels[2]]){const r=solve(m,"endpointOnly");assert.equal(r.reachable,false);assert.equal(r.exhaustive,true)}
});
test("first puzzle's shadow plate and gate are mechanically necessary",()=>{
 for(const type of ["shadow","gate"]){const r=solve(levels[0],type);assert.equal(r.reachable,false);assert.equal(r.exhaustive,true)}
});
test("final goal independently checks positions, visible calibrated delay, gates and plate powers; no event checklist",()=>{
 const s=run(m3,"RRRDWURRR");assert.equal(O.won(s,m3.target),true);
 for(const [key,bad] of [["hero",p(1)],["echo",p(1)],["delay",2],["powered",{...s.powered,b:false}],["doors",{...s.doors,A:false}]])assert.equal(O.won({...s,[key]:bad},m3.target),false);
 assert.equal(O.won({...s,log:[]},m3.target),true);assert.ok(levels.every(l=>!(l.target.events||[]).length));
});
test("third puzzle requires both signed changes to attain the full visible calibrated target",()=>{
 const s=run(m3,"RRRDWURRR");assert.equal(O.won(s,m3.target),true);
 for(const kind of ["delayIncrease","delayDecrease"])assert.ok(s.log.some(e=>O.eventMatches(e,{kind})));
 for(const type of ["plus","minus"]){const r=solve(levels[2],type);assert.equal(r.reachable,false);assert.equal(r.exhaustive,true)}
});
test("third puzzle's natural route includes simultaneous opposite cancellation and a real next-beat lag contraction",()=>{
 const s=run(m3,"RRRDWURRR");
 assert.deepEqual(new Set(s.log[3].entrants.map(e=>e.delta)),new Set([-1,1]));assert.equal(s.log[3].switchDelta,0);assert.equal(s.log[3].delayDelta,0);
 assert.equal(s.log[6].doorsAfter.A,true);assert.equal(s.log[7].doorsBefore.A,true);assert.equal(s.log[7].doorsAfter.A,false);assert.equal(s.log[7].heroBlocked,false);
 assert.equal(s.log[7].usedDelay,4);assert.equal(s.log[7].delayAfter,3);assert.equal(s.log[8].usedDelay,3);assert.equal(s.log[8].readChange,"skip");assert.equal(s.log[8].doorsAfter.A,true);
});
test("same-tick cancellation is optional on third puzzle, not an arbitrary win requirement",()=>{
 const s=run(m3,"RRURDRURRR");assert.equal(O.won(s,m3.target),true);assert.equal(s.log.some(e=>e.entrants.some(x=>x.delta>0)&&e.entrants.some(x=>x.delta<0)),false);
});
console.log(tests+" final rule and objective tests passed");
