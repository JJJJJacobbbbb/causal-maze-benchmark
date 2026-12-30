const LEVELS=[
 {id:"shadow",name:"接力开门",en:"The Shadow Relay",subtitle:"影子压力板",description:"让影子走进侧边压力板，掩护你穿过门。",map:["#########","#H..A...#","#..a#...#","#########"],initialDelay:3,gates:{A:{plates:["a"],mode:"all"}},plates:{a:"shadow"},delays:{},target:{par:8,hero:{x:5,y:1},echo:{x:3,y:2},doors:{A:true}}},
 {id:"cable",name:"穿线供电",en:"Live Junction",subtitle:"线缆压力板",description:"让线缆穿过中央压力板，两端分别到达目标。",map:["#########","#H..#...#","#..aA...#","#...#...#","#########"],initialDelay:4,gates:{A:{plates:["a"],mode:"all"}},plates:{a:"cable"},delays:{},target:{par:7,hero:{x:5,y:2},echo:{x:2,y:3},doors:{A:true},powered:{a:true}}},
 {id:"network",name:"正负接力",en:"Switch Relay",subtitle:"增减延迟",description:"调节延迟，让三种压力板同时有效。",map:["##########","#H++abAcB#","###.-#####","##########"],initialDelay:1,gates:{A:{plates:["a","b"],mode:"all"},B:{plates:["c"],mode:"all"}},plates:{a:"shadow",b:"cable",c:"body"},delays:{"+":1,"-":-1},target:{par:9,hero:{x:7,y:1},echo:{x:4,y:1},delay:3,doors:{A:true,B:true},powered:{a:true,b:true,c:true}}}
];
if(typeof module==="object")module.exports=LEVELS;
