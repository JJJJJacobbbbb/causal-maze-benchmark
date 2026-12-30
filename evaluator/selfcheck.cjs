"use strict";
// Buyer-only evaluator quality gate: deliberate one-rule regressions must be rejected.
// These are test mutants, not candidate code or hidden scoring criteria.
const assert=require("node:assert/strict"),{runState}=require("./state.cjs"),E=require("../src/engine"),O=require("../src/objectives");
const copy=x=>JSON.parse(JSON.stringify(x));
function mutant(enginePatch={},objectivesPatch={}){return {engine:{...E,...enginePatch},objectives:{...O,...objectivesPatch}}}
const wrap=fn=>(level,s,a)=>{const out=E.step(level,s,a);return fn(out,s,level,a)||out};
const cases=[
 {id:"blocked_move_not_consumed",group:"R02",candidate:mutant({step:wrap((n,s)=>n.last.heroBlocked?s:n)})},
 {id:"shadow_uses_current_endpoint",group:"R03",candidate:mutant({step:wrap(n=>{n.echo=copy(n.hero);return n})})},
 {id:"cable_endpoint_only",group:"R04",candidate:mutant({step:wrap(n=>{n.cable=[copy(n.echo),copy(n.hero)];return n})})},
 {id:"sequential_clamp_instead_of_sum",group:"R05",candidate:mutant({step:wrap((n,s)=>{let d=s.delay;for(const e of n.last.entrants)d=Math.max(1,Math.min(4,d+e.delta));n.delay=d;n.last.delayAfter=d;n.last.delayDelta=d-s.delay;for(const e of n.last.entrants)e.delay=d;return n})})},
 {id:"win_checks_body_only",group:"R06",candidate:mutant({}, {won:(s,target)=>!target.hero||E.same(s.hero,target.hero)})},
 {id:"par_is_deadline",group:"R06",candidate:mutant({}, {won:(s,target)=>O.won(s,target)&&(!Number.isInteger(target.par)||s.turn<=target.par)})},
 {id:"mutated_undo_snapshot",group:"R07",candidate:mutant({step:wrap((n,s)=>{s.history.push("W");return n})})}
];
function runSelfcheck({seed=0xC0FFEE,count=2}={}){
 assert.throws(()=>runState({}),/Candidate directory or documented adapter pair is required/);
 assert.throws(()=>runState({candidate:mutant(),count:65}),/Generated count/);
 const clean=runState({candidate:mutant(),seed,count});assert.ok(clean.every(g=>g.passed),"reference must pass all state groups");
 const results=[];
 for(const test of cases){
  const groups=runState({candidate:test.candidate,seed,count}),expected=groups.find(g=>g.id===test.group),rejected=expected?.passed===false;
  assert.ok(rejected,test.id+" escaped its expected group "+test.group);
  const failures=groups.filter(g=>!g.passed).map(g=>({group:g.id,checks:g.checks.filter(c=>!c.passed).map(c=>c.name)}));
  results.push({id:test.id,expectedGroup:test.group,rejected,failures});
 }
 return {referencePass:true,seed,count,referenceChecks:clean.reduce((a,g)=>a+g.checks.length,0),mutants:results};
}
if(require.main===module){const out=runSelfcheck({});console.log(JSON.stringify(out,null,2));console.log("PASS deliberate mutations rejected",out.mutants.length)}
module.exports={runSelfcheck};
