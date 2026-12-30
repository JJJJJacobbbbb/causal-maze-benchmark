'use strict';
// Buyer-only normalization of equivalent published browser interface representations.
// It does not modify candidate state, controls, geometry, gameplay, or scoring.
const {isDeepStrictEqual}=require('node:util');
function fail(message,actual,expected){const e=new Error(message);e.actual=actual;e.expected=expected;throw e}
function terminalAction({levelIndex,levelCount,nextVisible,replayVisible}){
 if(!Number.isInteger(levelIndex)||!Number.isInteger(levelCount)||levelIndex<0||levelIndex>=levelCount)fail('invalid terminal level index',levelIndex,'valid zero-based level index');
 if(levelIndex<levelCount-1){
  if(nextVisible===true)return 'terminalNext';
  fail('missing visible terminalNext for nonfinal level',{nextVisible,replayVisible},'visible Next control');
 }
 // On the final level, "Play again" is Replay. The reference historically
 // exposes it via terminalNext; both are valid semantic adapter representations.
 if(replayVisible===true)return 'terminalReplay';
 if(nextVisible===true)return 'terminalNext';
 fail('missing visible final Replay control',{nextVisible,replayVisible},'visible final Replay (terminalReplay or legacy terminalNext alias)');
}
const has=(o,k)=>Object.hasOwn(o,k);
function normalizeContacts(value){
 if(!Array.isArray(value))fail('target local cable contacts must be an array',value,'array');
 const seen=new Set(),out=[];
 for(const item of value){
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.tag!=='string'||!item.tag.trim())fail('invalid target local contact tag',item,'contact with nonempty tag');
  // A declared indicator is a required powered contact, never a disconnected or unknown marker.
  for(const k of ['connected','active','powered'])if(has(item,k)&&item[k]!==true)fail('target local cable contact explicitly not active: '+k,item,true);
  const flat=has(item,'x')||has(item,'y'),nested=has(item,'position');
  if(!flat&&!nested)fail('target local cable contact missing coordinates',item,'x/y or position:{x,y}');
  const point=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0;
  if(flat&&!point(item))fail('invalid flat target contact coordinates',item,'nonnegative integer x/y');
  if(nested&&!point(item.position))fail('invalid nested target contact coordinates',item,'position with nonnegative integer x/y');
  if(flat&&nested&&(item.x!==item.position.x||item.y!==item.position.y))fail('conflicting target contact coordinate aliases',item,'identical x/y and position');
  // Reject explicit route claims, even when embedded in a single contact.
  for(const obj of [item,...(nested?[item.position]:[])])for(const k of ['trailEdges','trailChains','cable','path','forecast','solution','route'])if(has(obj,k)&&!(Array.isArray(obj[k])&&obj[k].length===0))fail('target contact exposes invented future route in '+k,obj[k],undefined);
  const {x,y}=flat?item:item.position,k=JSON.stringify([item.tag,x,y]);
  if(seen.has(k))fail('duplicate target local cable contact',item,'unique tag and coordinates');
  seen.add(k);out.push({tag:item.tag,x,y});
 }
 return out.sort((a,b)=>(a.tag<b.tag?-1:a.tag>b.tag?1:0)||a.x-b.x||a.y-b.y);
}
function normalizeTargetContacts(meta,wanted){
 const a=has(meta,'localCableContacts'),b=has(meta,'targetCableContacts');
 if(!a&&!b)fail('target local required cable contacts missing',undefined,'contact array');
 const contacts=normalizeContacts(a?meta.localCableContacts:meta.targetCableContacts);
 if(a&&b&&!isDeepStrictEqual(contacts,normalizeContacts(meta.targetCableContacts)))fail('conflicting target local contact array aliases',meta.targetCableContacts,contacts);
 const expected=normalizeContacts(wanted);
 if(!isDeepStrictEqual(contacts,expected))fail('target local required cable contacts',contacts,expected);
 return contacts;
}
module.exports={terminalAction,normalizeContacts,normalizeTargetContacts};
