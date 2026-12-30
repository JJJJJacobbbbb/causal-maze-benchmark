"use strict";
const assert=require("node:assert/strict");
const {score,decide,markdown,parseArgs}=require("./run.cjs");
const {checks,hard_gates,grade}=require("../docs/acceptance-rubric.json");
const auto=(id,values)=>({id,lane:"state",checks:values.map((passed,i)=>({name:"case"+i,passed,expected:true,actual:passed,repro:"fixture"+i}))});
const complete=checks.filter(c=>c.id!=="R11").map(c=>auto(c.id,[true,true]));
const review={reviewer:"Reference demonstration only",criteria:Object.fromEntries(["R01","R10","R11"].map(id=>[id,{fraction:1,notes:"Demonstration evidence"}]))};
let s=score(complete,review);
assert.equal(s.reduce((a,c)=>a+c.earned,0),100);assert.equal(s.every(c=>c.status==="PASS"),true);
s=score(complete,null);assert.deepEqual(s.filter(c=>c.missingEvidence).map(c=>c.id),["R01","R10","R11"]);
assert.equal(s.reduce((a,c)=>a+c.earned,0),80); // Missing approvals never pass, despite numeric threshold.
s=score(complete.map(g=>g.id==="R05"?auto("R05",[true,false]):g),review);
assert.equal(s.find(c=>c.id==="R05").earned,6);assert.equal(s.find(c=>c.id==="R05").status,"PARTIAL");assert.equal(s.find(c=>c.id==="R05").hardGate,true);
s=score(complete.map(g=>g.id==="R05"?auto("R05",[false,false]):g),review);assert.equal(s.find(c=>c.id==="R05").earned,0);
s=score(complete,{...review,criteria:{...review.criteria,R10:{fraction:.5,notes:"manual partial"}}});assert.equal(s.find(c=>c.id==="R10").earned,2);
assert.throws(()=>parseArgs(["--candidate","." ,"--seed","-1"]));assert.throws(()=>parseArgs(["--candidate","." ,"--count","0"]));
assert.equal(parseArgs(["--candidate",".","--seed","0x2a"]).seed,42);
assert.ok(markdown({outcome:"PASS",score:100,seed:42,count:12,rubricVersion:20,entrySha256:"demo",environment:{node:process.version,platform:process.platform,arch:process.arch},criteria:s,review,setupErrors:[],groups:complete}).includes("Failure reproduction"));
console.log("PASS complete score, pending review despite 80, partial hard gate, all-fail zero, manual cap, CLI argument bounds and report.");

// Locked V20 score distribution and actual decision boundaries. Every criterion retains evidence.
assert.deepEqual(hard_gates,["R01","R02","R03","R04","R05","R06","R11"]);
assert.equal(checks.filter(c=>hard_gates.includes(c.id)).reduce((a,c)=>a+c.points,0),72);
assert.equal(checks.filter(c=>!hard_gates.includes(c.id)).reduce((a,c)=>a+c.points,0),28);
const withFailures=ids=>complete.map(g=>ids.includes(g.id)?auto(g.id,[false,false]):g);
let d=decide(score(withFailures(["R07","R08","R09","R10"]),review));
assert.deepEqual(d,{total:72,hardFailed:[],pending:[],outcome:"FAIL"});
d=decide(score(withFailures(["R08","R09","R10"]),review));
assert.deepEqual(d,{total:80,hardFailed:[],pending:[],outcome:"PASS"});
// 95 is the highest feasible score with one half-credit 10-point core criterion (96 is not possible with current weights).
d=decide(score(complete.map(g=>g.id==="R02"?auto("R02",[true,false]):g),review));
assert.equal(d.total,95);assert.deepEqual(d.hardFailed,["R02"]);assert.equal(d.outcome,"FAIL");
d=decide(score(complete,null));assert.equal(d.outcome,"INCOMPLETE");assert.equal(d.total,80);
d=decide(score(complete,review),[{lane:"browser",message:"setup unavailable"}]);assert.equal(d.outcome,"INCOMPLETE");
d=decide(score(complete,review));assert.equal(d.outcome,"PASS");assert.equal(d.total,100);
console.log("PASS V20 layered decision: core-only 72 FAIL; exact 80 PASS; 95 with core half-credit FAIL; missing manual/setup INCOMPLETE; 100 PASS.");
