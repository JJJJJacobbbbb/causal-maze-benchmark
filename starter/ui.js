// Static art demonstration only; intentionally no playable state, rule implementation or solution.
const byId=id=>document.getElementById(id);
byId("chapters").textContent=LEVELS.map(level=>level.name).join(" · ");
const sprite=(name,label)=>'<img src="assets/'+name+'.svg" alt="'+label+'">';
const kit=[["hero","你"],["echo","影子"],["overlap","人物重合"],["door-closed","◆ 门关闭"],["door-open","◆ 门开启"],["door-circle-closed","● 门关闭"],["door-circle-open","● 门开启"],["plate-inactive","线缆板：断开"],["plate-active","线缆板：接通"],["plate-shadow-off","影子板：未触发"],["plate-shadow-on","影子板：已触发"],["plate-body-off","本体板：未触发"],["plate-body-on","本体板：已触发"],["delay-plus","延迟+1"],["delay-minus","延迟−1"],["wall","墙"],["floor","地砖"],["target-hero","你的目标"],["target-echo","影子目标"]];
byId("assets").innerHTML=kit.map(([n,l])=>'<div class="asset">'+sprite(n,l)+'<span>'+l+'</span></div>').join("");
// Hand-arranged art-only sample; unrelated to any provided puzzle, no movement or logic.
const art=[["wall","wall","wall","wall","wall","wall","wall"],["wall","echo","plate-active","floor","door-open","delay-plus","wall"],["wall","door-circle-closed","delay-minus","hero","plate-shadow-off","plate-body-off","wall"],["wall","wall","wall","wall","wall","wall","wall"]];
const plateLabels=["缆线板","影子板","本体板"];
const pathTiles={"1,1":"path-start","2,1":"path-h","3,1":"path-turn","3,2":"path-end"},plateTiles={"2,1":[0,"cable"],"4,2":[1,"shadow"],"5,2":[2,"body"]};
byId("demo").innerHTML=art.map((row,y)=>row.map((n,x)=>{const key=x+","+y,p=plateTiles[key];return '<div class="tile '+(n==="wall"?"wall ":"")+(pathTiles[key]||"")+'">'+(n==="wall"||n==="floor"?"":sprite(n,n))+'</div>'}).join("")).join("");
// Separate static target motif, not derived from an actual level or solution.
const targetArt=[["wall","wall","wall","wall","wall","wall","wall"],["wall","floor","plate-active","target-echo","door-open","delay-plus","wall"],["wall","door-circle-closed","delay-minus","floor","plate-body-off","target-hero","wall"],["wall","wall","wall","wall","wall","wall","wall"]];
byId("target-mini").innerHTML=targetArt.flat().map(n=>'<div class="tile '+(n==="wall"?"wall":n==="plate-active"?"local-contact":"")+'">'+(n==="wall"||n==="floor"?"":sprite(n,n))+'</div>').join("");
// TODO: implement candidate interactions, draw actual map and targets, complete history and target panels.
// TODO: keep all important controls in the first phone viewport, and always show distinct target miniature, allow folding target/history.
