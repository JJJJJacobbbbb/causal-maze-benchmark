#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {version:rubricVersion,checks:rubric,hard_gates:hardGates}=require("../docs/acceptance-rubric.json");
const manualIds=new Set(["R01","R10","R11"]);
const autoIds=new Set(rubric.filter(c=>c.id!=="R11").map(c=>c.id));
const usage=`Causal Maze V21 buyer evaluator (locked V20 rubric)
Usage: node evaluator/run.cjs --candidate <project-or-html> [--entry <html>] \\
  [--seed 12648430] [--count 12] [--out evaluator-output] \\
  [--browser-adapter <buyer-selector.json>] [--review <buyer-review.json>] [--chromium <path>]
Candidate code is executed. Use a disposable isolated machine, no credentials.
Exit: 0 PASS, 1 FAIL, 2 INCOMPLETE/setup error. See report.json and report.md.
Read buyer quickstart before running; never send the evaluator to a blind candidate.`;
const hashFile=p=>crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const validFraction=x=>[0,.5,1].includes(x);
function parseArgs(argv){
 const o={seed:12648430,count:12,out:"evaluator-output"};
 for(let i=0;i<argv.length;i++){
  const key=argv[i];
  if(key==="--help"||key==="-h")return {help:true};
  if(!["--candidate","--entry","--seed","--count","--out","--browser-adapter","--review","--chromium"].includes(key))throw Error("Unknown argument: "+key);
  if(i+1>=argv.length||argv[i+1].startsWith("--"))throw Error("Missing value for "+key);
  o[key.slice(2)]=argv[++i];
 }
 if(!o.candidate)throw Error("--candidate is required");
 for(const [key,min,max] of [["seed",0,0xffffffff],["count",1,64]]){
  if(!/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(String(o[key])))throw Error(key+" must be an unsigned integer");
  o[key]=Number(o[key]);if(!Number.isSafeInteger(o[key])||o[key]<min||o[key]>max)throw Error(key+" outside "+min+".."+max);
 }
 o.out=path.resolve(o.out);
 for(const key of ["review","browser-adapter","chromium"])if(o[key])o[key]=path.resolve(o[key]);
 const candidate=path.resolve(o.candidate);
 if(!fs.existsSync(candidate))throw Error("Candidate path does not exist: "+candidate);
 const stat=fs.statSync(candidate); if(!stat.isFile()&&!stat.isDirectory())throw Error("Candidate must be directory or HTML file");
 o.candidate=stat.isFile()?path.dirname(candidate):candidate;
 o.entry=o.entry?path.resolve(o.candidate,o.entry):stat.isFile()?candidate:["dist/Causal-Maze.html","index.html","dist/index.html","dist/因果迷宫.html"].map(x=>path.join(o.candidate,x)).find(p=>fs.existsSync(p));
 if(!o.entry||!fs.existsSync(o.entry)||!fs.statSync(o.entry).isFile()||! /\.html?$/i.test(o.entry))throw Error("Supply a local built HTML entry via --entry");
 return o;
}
function reviewFile(p){
 if(!p)return null;
 const r=JSON.parse(fs.readFileSync(p,"utf8"));
 if(typeof r.reviewer!=="string"||!r.reviewer.trim()||!r.criteria||typeof r.criteria!=="object"||Array.isArray(r.criteria))throw Error("Review requires reviewer and criteria object");
 for(const [id,c] of Object.entries(r.criteria)){
  if(!manualIds.has(id)||!c||!validFraction(c.fraction)||typeof c.notes!=="string"||!c.notes.trim())throw Error("Invalid buyer review criterion "+id);
 }
 return {reviewer:r.reviewer.trim(),criteria:r.criteria};
}
function asGroups(result,lane){
 const groups=Array.isArray(result)?result:result?.groups;
 if(!Array.isArray(groups)||!groups.length)throw Error(lane+" did not return any evidence groups");
 const required=lane==="state"?["R02","R03","R04","R05","R06","R07"]:["R01","R02","R06","R07","R08","R09","R10"];
 for(const id of required)if(!groups.some(g=>g.id===id))throw Error(lane+" missing evidence group "+id);
 return {environment:Array.isArray(result)?null:result.environment??null,groups:groups.map((g,i)=>{
  if(!autoIds.has(g.id)||!Array.isArray(g.checks)||!g.checks.length)throw Error(lane+" malformed evidence group "+i);
  return {...g,lane,checks:g.checks.map((c,j)=>{
   if(typeof c.name!=="string"||typeof c.passed!=="boolean")throw Error(lane+" malformed check "+i+":"+j);
   return {...c,expected:c.expected??null,actual:c.actual??null,repro:c.repro??null};
  })};
 })};
}
function score(groups,review){
 return rubric.map(c=>{
  const evidence=groups.filter(g=>g.id===c.id);
  const checks=evidence.flatMap(g=>g.checks);
  const laneCounts=Object.fromEntries([...new Set(evidence.map(g=>g.lane))].map(l=>{const q=evidence.filter(g=>g.lane===l).flatMap(g=>g.checks);return [l,{passed:q.filter(c=>c.passed).length,total:q.length}]}));
  const passed=checks.filter(x=>x.passed).length,total=checks.length;
  const needsAuto=autoIds.has(c.id),needsReview=manualIds.has(c.id),manual=review?.criteria?.[c.id]??null;
  const auto=needsAuto?(total===0?null:passed===total?1:passed>0?.5:0):null;
  const missing=(needsAuto&&auto===null)||(needsReview&&!manual);
  const fraction=missing?0:Math.min(needsAuto?auto:1,needsReview?manual.fraction:1);
  return {id:c.id,name:c.en,zh:c.zh,points:c.points,hardGate:hardGates.includes(c.id),automatic:{fraction:auto,passed,total,lanes:laneCounts},manual,requiresReview:needsReview,missingEvidence:!!missing,fraction,earned:c.points*fraction,status:missing?"PENDING":fraction===1?"PASS":fraction===.5?"PARTIAL":"FAIL"};
 });
}
function decide(criteria,setupErrors=[]){
 const total=criteria.reduce((s,c)=>s+c.earned,0);
 const hardFailed=criteria.filter(c=>c.hardGate&&!c.missingEvidence&&c.fraction!==1).map(c=>c.id);
 const pending=criteria.filter(c=>c.missingEvidence).map(c=>c.id);
 return {total,hardFailed,pending,outcome:setupErrors.length||pending.length?"INCOMPLETE":hardFailed.length||total<80?"FAIL":"PASS"};
}
function markdown(r){
 const mdVal=v=>{if(v===null||v===undefined)return "—";return typeof v==="string"?v:JSON.stringify(v)};
 const esc=s=>String(s).replace(/\|/g,"\\|").replace(/\r?\n/g," ");
 const block=v=>{const s=mdVal(v);return s.length>1500?s.slice(0,1500)+"… (full in JSON)":s};
 const lines=["# Causal Maze V21 — Buyer acceptance / 甲方验收报告","",`**${r.outcome} · ${r.score}/100**  `,`Seed / 随机种子: ${r.seed} · fixtures / 生成组数: ${r.count} · locked rubric v${r.rubricVersion}`,"",`HTML SHA-256: \`${r.entrySha256}\``,"",`Environment: Node ${r.environment.node} · ${r.environment.platform} / ${r.environment.arch}`,"","A PASS requires all core gates R01–R06 + R11 (72 points) at full credit, total ≥80/100 and all required evidence complete. R07–R10 remain scored quality criteria (28 points). Pending review or setup errors produce INCOMPLETE, never an approval. / 核心门槛R01–R06+R11（72分）须全通过、总分≥80且证据完整；R07–R10（28分）仍计入质量评分。人工复核及环境缺失不得视为通过。","","| ID | Requirement / 要求 | Hard | Auto | Status | Score |","|---|---|---:|---:|---|---:|",...r.criteria.map(c=>`| ${c.id} | ${esc(c.zh)} | ${c.hardGate?"✓":""} | ${c.automatic.passed}/${c.automatic.total} | ${c.status} | ${c.earned}/${c.points} |`),"","## Buyer review / 人工复核"];
 for(const c of r.criteria.filter(c=>c.requiresReview))lines.push(`- **${c.id}** — ${c.manual?c.manual.fraction+" · "+c.manual.notes:"Pending / 待人工复核"}`);
 if(r.review)lines.push("Reviewer: "+r.review.reviewer);
 lines.push("","## Failure reproduction / 失败复现");
 if(r.setupErrors.length)for(const e of r.setupErrors)lines.push(`- Setup / 环境或接口: ${e.lane}: ${e.message}`);
 let n=0;for(const g of r.groups)for(const c of g.checks.filter(c=>!c.passed)){
  if(n++>=30)continue;
  lines.push("",`### ${g.id} / ${g.lane} — ${c.name}`,"",`- Expected / 预期: ${block(c.expected)}`,`- Actual / 实际: ${block(c.actual)}`,`- Repro / 复现: ${block(c.repro)}`);
 }
 if(!n&&!r.setupErrors.length)lines.push("No failed automated checks. / 自动检查未发现失败。");
 if(n>30)lines.push("",`Showing first 30 of ${n} failures; full records in report.json.`);
 lines.push("","## Scope / 边界","Automated state and browser behavior evidence, not proof of authorship, visual quality, accessibility on physical devices, or resistance to a malicious test-aware submission. Manual review and isolation remain essential. / 自动判定仅说明被测状态与浏览器行为，不能证明作者身份、美术品质、真机或恶意候选中作弊防护。");
 return lines.join("\n")+"\n";
}
async function main(argv){
 let args;try{args=parseArgs(argv)}catch(e){console.error(e.message+"\n"+usage);return 2}
 if(args.help){console.log(usage);return 0}
 const entrySha256=hashFile(args.entry);
 const trackedInputs=["engine.js","objectives.js","src/engine.js","src/objectives.js","acceptance-adapter.cjs"].filter(x=>fs.existsSync(path.join(args.candidate,x))&&fs.statSync(path.join(args.candidate,x)).isFile());
 const inputHashes=Object.fromEntries(trackedInputs.map(x=>[x,hashFile(path.join(args.candidate,x))]));
 const provenance={entry: path.relative(args.candidate,args.entry).split(path.sep).join("/"),entrySha256,moduleSha256:inputHashes,browserAdapterSha256:args["browser-adapter"]&&fs.existsSync(args["browser-adapter"])?hashFile(args["browser-adapter"]):null,reviewSha256:args.review&&fs.existsSync(args.review)?hashFile(args.review):null};
 const groups=[],setupErrors=[],environment={node:process.version,platform:process.platform,arch:process.arch,browser:null,state:null};
 let review=null,adapter;
 try{review=reviewFile(args.review)}catch(e){setupErrors.push({lane:"review",message:e.message})}
 try{if(args["browser-adapter"])adapter=JSON.parse(fs.readFileSync(args["browser-adapter"],"utf8"))}catch(e){setupErrors.push({lane:"browser-adapter",message:e.message})}
 try{const result=asGroups(await require("./state.cjs").runState({candidate:args.candidate,seed:args.seed,count:args.count}),"state");groups.push(...result.groups);environment.state=result.environment}catch(e){setupErrors.push({lane:"state",message:e.message})}
 try{const result=asGroups(await require("./browser.cjs").runBrowser({entry:args.entry,seed:args.seed,chromiumPath:args.chromium,adapter}),"browser");groups.push(...result.groups);environment.browser=result.environment}catch(e){setupErrors.push({lane:"browser",message:e.message})}
 try{if(trackedInputs.some(x=>hashFile(path.join(args.candidate,x))!==inputHashes[x]))setupErrors.push({lane:"integrity",message:"Candidate module changed during evaluation; freeze the submission and retry"});if(hashFile(args.entry)!==entrySha256)setupErrors.push({lane:"integrity",message:"Candidate HTML changed during evaluation; freeze the submission and retry"})}catch(e){setupErrors.push({lane:"integrity",message:"Cannot reread candidate HTML: "+e.message})}
 const criteria=score(groups,review),{total,hardFailed,pending,outcome}=decide(criteria,setupErrors);
 const report={format:"causal-maze-acceptance-v21",evaluatorVersion:21,rubricVersion,rubricSha256:hashFile(path.join(__dirname,"../docs/acceptance-rubric.json")),seed:args.seed,count:args.count,entrySha256,provenance,outcome,score:total,scoreMaximum:100,hardGateFailures:hardFailed,pending,environment,review,setupErrors,criteria,groups};
 try{fs.mkdirSync(args.out,{recursive:true});fs.writeFileSync(path.join(args.out,"report.json"),JSON.stringify(report,null,2)+"\n");fs.writeFileSync(path.join(args.out,"report.md"),markdown(report))}catch(e){console.error("Report write failed: "+e.message);return 2}
 console.log(`${outcome} ${total}/100; ${groups.flatMap(g=>g.checks).filter(c=>c.passed).length}/${groups.flatMap(g=>g.checks).length} evidence checks passed; hard gates: ${hardFailed.join(",")||"none failed"}; pending: ${pending.join(",")||"none"}`);
 if(setupErrors.length)for(const e of setupErrors)console.error(`${e.lane}: ${e.message}`);
 return outcome==="PASS"?0:outcome==="FAIL"?1:2;
}
if(require.main===module)main(process.argv.slice(2)).then(code=>process.exitCode=code,e=>{console.error(e.message);process.exitCode=2});
module.exports={score,decide,markdown,parseArgs,main};
