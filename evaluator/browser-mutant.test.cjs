'use strict';
// Buyer-side evaluator self-test. Mutates a disposable copy of the reference,
// never a candidate's files; the mutant must remain playable but violate R07.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{runBrowser}=require('./browser.cjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
function args(argv){const out={entry:path.resolve(__dirname,'../dist/Causal-Maze.html'),seed:12345,chromium:process.env.CHROMIUM_PATH,out:null};for(let i=0;i<argv.length;i+=2){const k=argv[i].slice(2),v=argv[i+1];if(!['entry','seed','chromium','out'].includes(k)||v===undefined)throw new Error('Use --entry FILE --seed INT --chromium FILE --out FILE');out[k]=k==='seed'?Number(v):path.resolve(v)}return out}
(async()=>{
 const a=args(process.argv.slice(2)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'causal-ui-mutant-'));
 try{
  const reference=fs.readFileSync(a.entry,'utf8'),marker='if(state&&i===levelIndex&&!reset)return;';
  assert.equal(reference.split(marker).length,2,'Expected a single reference level-selection guard');
  const mutant=reference.replace(marker,'if(state)reset=true;');
  const entry=path.join(tmp,'reset-on-tab-mutant.html');fs.writeFileSync(entry,mutant);
  const result=await runBrowser({entry,seed:a.seed,chromiumPath:a.chromium});
  const groups=result.groups??result,r07=groups.find(g=>g.id==='R07'),failure=r07?.checks.find(c=>!c.passed);
  assert.ok(r07&&!r07.passed&&failure,'R07 mutation escaped detection');
  assert.ok(/same.level click reset/i.test(failure.error||''),'Unexpected R07 failure: '+failure.error);
  assert.ok(groups.filter(g=>g.id!=='R07').every(g=>g.passed),'Mutation should not fail unrelated criteria');
  const report={kind:'buyer-evaluator-negative-control',mutation:'Every level selection resets an existing session',referenceSha256:hash(reference),mutantSha256:hash(mutant),seed:a.seed,expectedFailedGroup:'R07',observedFailedGroups:groups.filter(g=>!g.passed).map(g=>g.id),passed:true,environment:result.environment,groups};
  if(a.out){fs.mkdirSync(path.dirname(a.out),{recursive:true});fs.writeFileSync(a.out,JSON.stringify(report,null,2)+'\n')}
  console.log('PASS: disposable reset-on-tab mutant rejected exactly by R07; other groups pass.');
  console.log(JSON.stringify({referenceSha256:report.referenceSha256,mutantSha256:report.mutantSha256,seed:a.seed,failed:report.observedFailedGroups,repro:failure.repro,error:failure.error},null,2));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
