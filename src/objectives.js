(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.Objectives=api})(globalThis,function(){
const same=(a,b)=>a.x===b.x&&a.y===b.y;
function eventMatches(e,rule){
 if(rule.kind==="doorOpened")return !e.doorsBefore[rule.gate]&&e.doorsAfter[rule.gate]===true;
 if(rule.kind==="readChange")return e.readChange===rule.value;
 if(rule.kind==="delayChange")return e.delayAfter!==e.usedDelay;
 if(rule.kind==="delayIncrease")return e.delayAfter>e.usedDelay;
 if(rule.kind==="delayDecrease")return e.delayAfter<e.usedDelay;
 throw Error("unknown event "+rule.kind);
}
function checks(s,target){
 const out=[];
 if(target.hero)out.push({kind:"hero",ok:same(s.hero,target.hero),label:"本体到达目标"});
 if(target.echo)out.push({kind:"echo",ok:same(s.echo,target.echo),label:"影子到达目标"});
 if(target.delay!==undefined)out.push({kind:"delay",ok:s.delay===target.delay,label:"延迟 = "+target.delay});
 for(const [gate,wanted] of Object.entries(target.doors||{}))out.push({kind:"gate",gate,ok:s.doors[gate]===wanted,label:"门 "+gate+" "+(wanted?"开启":"关闭")});
 for(const [plate,wanted] of Object.entries(target.powered||{}))out.push({kind:"powered",plate,ok:s.powered[plate]===wanted,label:"压力板 "+plate+" "+(wanted?"通电":"断电")});
 for(const rule of target.events||[])out.push({kind:"event",rule,ok:s.log.some(e=>eventMatches(e,rule)),label:rule.kind==="doorOpened"?"门 "+rule.gate+" 曾开启":rule.kind==="readChange"?"曾出现 "+rule.value:rule.kind==="delayIncrease"?"曾增加延迟":rule.kind==="delayDecrease"?"曾减少延迟":"曾改变延迟"});
 return out;
}
function won(s,target){return checks(s,target).every(c=>c.ok)}
function withinPar(s,target){return Number.isInteger(target.par)&&won(s,target)&&s.turn<=target.par}
const normalTarget=target=>({...target}),normalChecks=checks,normalWon=won;
return {checks,won,eventMatches,withinPar,normalTarget,normalChecks,normalWon};
});
