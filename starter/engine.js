// Unimplemented candidate interface only; no game or solution logic included.
(function(root){const ACT={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0],W:[0,0]};
function parse(spec){throw Error("TODO: validate and index the fixed map")}
function initial(level,options={}){throw Error("TODO: initial deterministic state")}
function step(level,state,action,options={}){throw Error("TODO: old-state body movement, actual position history, shadow/cable and aggregate-before-clamp relative switch/gate settlement")}
function tile(level,p){throw Error("TODO")}
function same(a,b){throw Error("TODO")}
function detect(level,hero,echo,cable,options={}){throw Error("TODO")}
function displacement(old,next){throw Error("TODO")}
function historyTrail(state,level){throw Error("TODO")}
function actionAt(history,index){throw Error("TODO: optional attempted input accessor")}
const api={ACT,parse,initial,step,tile,same,detect,displacement,historyTrail,actionAt};
if(typeof module==="object")module.exports=api;else root.Causal=api;})(globalThis);
