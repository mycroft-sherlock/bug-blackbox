import test from 'node:test';
import assert from 'node:assert/strict';
import {newSession,addEvent,finish,report,safeUrl,redact,MAX_EVENTS,originOf} from './core.js';
test('only HTTP(S) origins; strips credentials, query and fragment',()=>{
  assert.equal(originOf('chrome://extensions'),null);
  assert.throws(()=>newSession(1,'chrome://extensions'));
  assert.equal(safeUrl('https://user:pass@example.org/form?token=secret#private'),'https://example.org/form');
  assert.equal(safeUrl('https://example.org/users/test%40example.org'),'https://example.org/users/[redacted]');
});
test('common secrets filtered; no accidental URL query leak',()=>{
  const x=redact('Failed https://test.com/a?secret=abc#fragment after user@example.com password=hunter2 Bearer ABC123');
  for(const s of ['secret=abc','fragment','user@example.com','hunter2','ABC123'])assert.ok(!x.includes(s),x);
  assert.match(x,/password=\[redacted\]/);
});
test('strict event types, time, allowed selector, no raw attributes or values',()=>{
  const s=newSession(2,'https://e.test/',100,'t');
  assert.equal(addEvent(s,{type:'unknown'},120),false);
  addEvent(s,{type:'click',selector:'html:nth-of-type(1) > button:nth-of-type(2)',value:'private',url:'https://e.test/form?x=secret'},200);
  addEvent(s,{type:'change',selector:'#user@example.com',value:'password'},300);
  assert.equal(s.events[0].at,100);assert.equal(s.events[0].url,'https://e.test/form');
  assert.equal(s.events[1].selector,'[element]');
  assert.ok(!JSON.stringify(s.events).includes('private'));
});
test('bounded log preserves stop point',()=>{
  const s=newSession(2,'https://e.test',100,'t');
  for(let i=0;i<MAX_EVENTS+2;i++)addEvent(s,{type:'click'},200+i);
  assert.equal(s.events.length,MAX_EVENTS);assert.equal(s.dropped,2);
  finish(s,'Stopped',2000);assert.equal(s.events.length,MAX_EVENTS+1);
  assert.equal(addEvent(s,{type:'click'},2100),false);
  assert.equal(s.events.at(-1).type,'stop');
});
test('report chronological, editable fields, fenced page data, redacted errors',()=>{
  const s=newSession(2,'https://e.test',100,'t');
  addEvent(s,{type:'error',detail:'Unexpected ``` password=secret',line:10},200);
  finish(s,'Stopped',300);
  const r=report(s,{summary:'Broken form',expected:'Success',actual:'Failure'});
  assert.match(r,/Broken form/);assert.match(r,/Expected \/ 预期: Success/);assert.match(r,/ERROR.*line 10/);
  assert.ok(!r.includes('password=secret'));
  assert.equal(r.match(/```/g).length,2);
});
