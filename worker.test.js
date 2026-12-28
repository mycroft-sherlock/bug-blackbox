import test from 'node:test';
import assert from 'node:assert/strict';
const events={};
const hook=name=>({addListener(fn){events[name]=fn;}});
let state={}, tab={id:9,url:'https://example.test/a?private=1'}, injections=[];
globalThis.chrome={
  storage:{session:{async get(k){return {[k]:structuredClone(state[k])};},async set(x){Object.assign(state,structuredClone(x));},async remove(k){delete state[k];}}},
  action:{async setBadgeText(){},async setBadgeBackgroundColor(){}},
  scripting:{async executeScript(x){injections.push(x);}},
  tabs:{async query(){return [tab];},onUpdated:hook('updated'),onRemoved:hook('removed')},
  runtime:{id:'extension',onMessage:hook('message')},
  alarms:{create:async()=>{},clear:async()=>{},onAlarm:hook('alarm')}
};
await import('./worker.js');
const send=(m,sender={id:'extension'})=>new Promise(resolve=>{events.message(m,sender,resolve);});
test('worker handles recording, scope, notes, navigation, stop and clear',async()=>{
  const r=await send({kind:'start'});assert.ok(r.ok);const key=r.session.id;
  assert.equal(injections.length,2);assert.equal(r.session.events[0].url,'https://example.test/a');
  await send({kind:'event',key,event:{type:'click'}},{tab:{id:8},frameId:0});
  await send({kind:'event',key,event:{type:'click'}},{tab:{id:9},frameId:1});
  await send({kind:'event',key:'wrong',event:{type:'click'}},{tab:{id:9},frameId:0});
  await send({kind:'event',key,event:{type:'click',selector:'button:nth-of-type(1)'}},{tab:{id:9},frameId:0});
  assert.equal((await send({kind:'get'})).session.events.length,2);
  assert.equal((await send({kind:'stop'},{id:'extension',tab:{id:9}})).ok,false);
  assert.ok((await send({kind:'note',text:'clicked submit'})).ok);
  events.updated(9,{status:'loading'},tab);events.updated(9,{status:'complete'},tab);
  let s=(await send({kind:'get'})).session;
  assert.equal(s.events.at(-1).type,'navigation');
  events.updated(9,{url:'https://other.test/private'}, {id:9,url:'https://other.test/private'});
  s=(await send({kind:'get'})).session;
  assert.equal(s.status,'finished');assert.equal(s.events.at(-1).type,'stop');
  assert.equal((await send({kind:'clear'})).session,null);
});
