// Static art demonstration only; intentionally no playable state, rule implementation or solution.
const byId=id=>document.getElementById(id);
byId("chapters").textContent=LEVELS.map(level=>level.en).join(" · ");
const sprite=(name,label)=>'<img src="assets/'+name+'.svg" alt="'+label+'">';
const kit=[["hero","You"],["echo","Shadow"],["overlap","Overlap"],["door-closed","◆ gate (closed)"],["door-open","◆ gate (open)"],["door-circle-closed","● gate (closed)"],["door-circle-open","● gate (open)"],["plate-inactive","Cable: open"],["plate-active","Cable: connected"],["plate-shadow-off","Shadow: off"],["plate-shadow-on","Shadow: on"],["plate-body-off","Body: off"],["plate-body-on","Body: on"],["delay-plus","Delay +1"],["delay-minus","Delay −1"],["wall","Wall"],["floor","Floor"],["target-hero","Your target"],["target-echo","Shadow target"]];
byId("assets").innerHTML=kit.map(([n,l])=>'<div class="asset">'+sprite(n,l)+'<span>'+l+'</span></div>').join("");
// Hand-arranged art-only sample; unrelated to any provided puzzle, no movement or logic.
const art=[["wall","wall","wall","wall","wall","wall","wall"],["wall","echo","plate-active","floor","door-open","delay-plus","wall"],["wall","door-circle-closed","delay-minus","hero","plate-shadow-off","plate-body-off","wall"],["wall","wall","wall","wall","wall","wall","wall"]];
const plateLabels=["Cable","Shadow","Body"];
const pathTiles={"1,1":"path-start","2,1":"path-h","3,1":"path-turn","3,2":"path-end"},plateTiles={"2,1":[0,"cable"],"4,2":[1,"shadow"],"5,2":[2,"body"]};
byId("demo").innerHTML=art.map((row,y)=>row.map((n,x)=>{const key=x+","+y,p=plateTiles[key];return '<div class="tile '+(n==="wall"?"wall ":"")+(pathTiles[key]||"")+'">'+(n==="wall"||n==="floor"?"":sprite(n,n))+'</div>'}).join("")).join("");
// Separate static target motif, not derived from an actual level or solution.
const targetArt=[["wall","wall","wall","wall","wall","wall","wall"],["wall","floor","plate-active","target-echo","door-open","delay-plus","wall"],["wall","door-circle-closed","delay-minus","floor","plate-body-off","target-hero","wall"],["wall","wall","wall","wall","wall","wall","wall"]];
byId("target-mini").innerHTML=targetArt.flat().map(n=>'<div class="tile '+(n==="wall"?"wall":n==="plate-active"?"local-contact":"")+'">'+(n==="wall"||n==="floor"?"":sprite(n,n))+'</div>').join("");
// TODO: implement candidate interactions, draw actual map and targets, complete history and target panels.
// TODO: keep all important controls in the first phone viewport, and always show distinct target miniature, allow folding target/history.
