"use strict";
// Buyer-only regression for equivalent public objective-kind spellings.
// Test adapters wrap the trusted reference; no locked third-party candidate is executed.
const assert=require("node:assert/strict"),{runState}=require("./state.cjs"),E=require("../src/engine"),O=require("../src/objectives");
const opts={seed:12648430,count:2};
const adapt=c=>({...c,kind:c.kind==="gate"?"door":c.kind==="powered"?"plate":c.kind});
function run(checks){
 return runState({...opts,candidate:{engine:E,objectives:{...O,checks}}});
}
const baseline=run(O.checks),equivalent=run((s,t)=>O.checks(s,t).map(adapt));
assert.ok(baseline.every(g=>g.passed),"reference passes");
assert.ok(equivalent.every(g=>g.passed),"door/plate aliases preserve all semantic checks");
assert.equal(equivalent.reduce((n,g)=>n+g.total,0),baseline.reduce((n,g)=>n+g.total,0));
console.log("PASS exact gate/door and powered/plate kind equivalence without losing checks",equivalent.reduce((n,g)=>n+g.total,0));
function rejected(name,checks){
 const gs=run(checks),r=gs.find(g=>g.id==="R06");assert.equal(r.passed,false,name);assert.ok(gs.filter(g=>g.id!=="R06").every(g=>g.passed),name+" must isolate R06");
 const failures=r.checks.filter(c=>!c.passed);
 assert.ok(failures.some(c=>/objective checks/.test(c.repro.failure||"")),name+" must fail semantic predicate comparator");
 console.log("PASS rejects",name,"R06 failed subchecks",failures.length);
}
rejected("wrong gate tag after alias",(s,t)=>O.checks(s,t).map(c=>c.kind==="gate"?{...adapt(c),gate:"NOT_THE_GATE"}:adapt(c)));
rejected("wrong plate tag after alias",(s,t)=>O.checks(s,t).map(c=>c.kind==="powered"?{...adapt(c),plate:"NOT_THE_PLATE"}:adapt(c)));
rejected("false required predicate after alias",(s,t)=>O.checks(s,t).map(c=>c.kind==="gate"||c.kind==="powered"?{...adapt(c),ok:false}:adapt(c)));
rejected("missing powered condition",(s,t)=>O.checks(s,t).filter(c=>c.kind!=="powered").map(adapt));
rejected("unknown arbitrary alias",(s,t)=>O.checks(s,t).map(c=>c.kind==="gate"?{...c,kind:"doorOpen"}:adapt(c)));
rejected("wrong event-rule identity",(s,t)=>O.checks(s,t).map(c=>c.kind==="event"?{...c,rule:{kind:"delayIncrease"}}:adapt(c)));
console.log("PASS compatibility regression: only two observed kind aliases are accepted; wrong tags, truth, missing and unknown predicates still rejected.");
