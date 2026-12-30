const E=require(process.env.CAUSAL_ENGINE||"../src/engine"),O=require(process.env.CAUSAL_OBJECTIVES||"../src/objectives"),levels=require(process.env.CAUSAL_LEVELS||"../src/levels");
const ACTIONS="RDLUW";
function stateKey(s,m){
 const latest=s.positions.slice(-5);
 const evidence=(m.target.events||[]).map(r=>s.log.some(e=>O.eventMatches(e,r)));
 // Exact finite quotient: absolute read indices do not affect play once normalized by elapsed time.
 // At most four historical positions and the current position can be consulted.
 return JSON.stringify([latest,s.echo,s.delay,s.doors,s.powered,s.turn-(s.last?.read??0),s.last===null,evidence]);
}
function solve(raw,disabled,opts={}){
 const m=E.parse(raw),maxDepth=opts.maxDepth??Math.max(28,(m.target.par??12)+12),options={disableShadow:disabled==="shadow",disableCable:disabled==="cable",endpointCable:disabled==="endpointOnly",disableDelay:disabled==="delay",disablePlus:disabled==="plus",disableMinus:disabled==="minus",disableDoors:disabled==="gate"};
 let queue=[{s:E.initial(m,options),path:""}],expanded=0,head=0,depthPruned=false;
 const seen=new Set([stateKey(queue[0].s,m)]);
 while(head<queue.length){
  const node=queue[head++],{s,path}=node;expanded++;
  if(O.won(s,m.target))return {reachable:true,expanded,unique:seen.size,path,trace:s.log,state:s,exhaustive:false,maxDepth};
  if(s.turn>=maxDepth){depthPruned=true;continue}
  for(const a of (opts.actions||ACTIONS)){
   const n=E.step(m,s,a,options),key=stateKey(n,m);
   if(seen.has(key))continue;seen.add(key);queue.push({s:n,path:path+a});
  }
  if(head>2000){queue=queue.slice(head);head=0}
 }
 return {reachable:false,expanded,unique:seen.size,exhaustive:!depthPruned,maxDepth};
}
if(require.main===module){for(const m of levels){let r=solve(m);console.log(m.id,r.reachable,r.path,r.expanded,"par",m.target.par);if(!r.reachable)continue;for(const v of ["shadow","cable","endpointOnly","delay","plus","minus","gate"])console.log("disabled "+v,solve(m,v).reachable)}}
module.exports=solve;
