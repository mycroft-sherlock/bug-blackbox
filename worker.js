import {addEvent,finish,newSession,originOf,MAX_DURATION} from './core.js';
import {installContent,installMain,stopContent,stopMain} from './capture.js';

const STORE='blackbox', ALARM='blackbox-stop';
let chain=Promise.resolve();
const serial=fn=>{const run=chain.then(fn);chain=run.catch(()=>{});return run;};
const load=async()=> (await chrome.storage.session.get(STORE))[STORE] || null;
const save=s=>chrome.storage.session.set({[STORE]:s});
async function badge(s) {
  try { await chrome.action.setBadgeText({text:s?.status==='recording'?'REC':''});
    await chrome.action.setBadgeBackgroundColor({color:'#b91c1c'}); } catch {}
}
async function install(s) {
  const target={tabId:s.tabId};
  await chrome.scripting.executeScript({target,func:installContent,args:[s.id]});
  await chrome.scripting.executeScript({target,world:'MAIN',func:installMain,args:[s.id]});
}
async function uninstall(s) {
  for(const [func,world] of [[stopMain,'MAIN'],[stopContent,'ISOLATED']]){
    try {await chrome.scripting.executeScript({target:{tabId:s.tabId},world,func});}catch{}
  }
}
async function end(s,reason) {
  finish(s,reason);await save(s);await chrome.alarms.clear(ALARM);await badge(s);await uninstall(s);return s;
}
async function current() {
  const s=await load();
  if(s?.status==='recording'&&Date.now()-s.startedAt>=MAX_DURATION) return end(s,'15-minute limit reached');
  return s;
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(!m || typeof m.kind!=='string') return false;
  serial(async()=>{
    let s=await current();
    // Event ingestion is scoped to the tab, top frame and session. Page events are untrusted.
    if(m.kind==='event'){
      if(s?.status==='recording' && sender.tab?.id===s.tabId && sender.frameId===0 && m.key===s.id) {
        addEvent(s,m.event);await save(s);
      }
      return {ok:true};
    }
    // UI commands must come from our extension, never a page/content script.
    if(sender.tab || sender.id!==chrome.runtime.id) return {ok:false,error:'Not an extension UI'};
    switch(m.kind){
      case 'get':return {ok:true,session:s};
      case 'start':{
        if(s?.status==='recording') throw new Error('Stop the existing recording first.');
        const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
        if(!tab?.id || !originOf(tab.url)) throw new Error('Open an HTTP(S) web page first.');
        const next=newSession(tab.id,tab.url);
        addEvent(next,{type:'start',url:tab.url});
        try {await install(next);} catch(e) {await uninstall(next);throw new Error('This page cannot be recorded. Try a normal website.');}
        await save(next);await chrome.alarms.create(ALARM,{when:next.startedAt+MAX_DURATION});await badge(next);return {ok:true,session:next};
      }
      case 'stop':if(s?.status==='recording')s=await end(s,'Stopped by user');return {ok:true,session:s};
      case 'note':if(s?.status==='recording'){addEvent(s,{type:'note',detail:m.text});await save(s);}return {ok:true,session:s};
      case 'draft':{
        if(s?.status==='finished'&&s.id===m.id){
          const d=m.draft||{};
          s.draft={summary:String(d.summary||'').slice(0,500),expected:String(d.expected||'').slice(0,500),actual:String(d.actual||'').slice(0,500),edited:!!d.edited,preview:String(d.preview||'').slice(0,500000)};
          await save(s);
        }
        return {ok:true,session:s};
      }
      case 'clear':if(s?.status==='recording')await end(s,'Discarded');await chrome.storage.session.remove(STORE);await badge(null);return {ok:true,session:null};
      default:return {ok:false,error:'Unknown command'};
    }
  }).then(respond,e=>respond({ok:false,error:e?.message||'Unexpected error'}));
  return true;
});
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if(!change.url&&!change.status) return;
  serial(async()=>{
    const s=await current();
    if(s?.status!=='recording'||s.tabId!==id)return;
    const url=change.url||tab.url;
    if(url&&originOf(url)!==s.origin){await end(s,'Left the authorized website; recording stopped');return;}
    if(change.status==='loading'){addEvent(s,{type:'gap',detail:'Reload/navigation; early page events may be missed'});await save(s);}
    if(change.status==='complete'){
      try {await install(s);addEvent(s,{type:'navigation',url});await save(s);}
      catch {await end(s,'Page could not be reattached');}
    }
  }).catch(()=>{});
});
chrome.tabs.onRemoved.addListener(id=>serial(async()=>{
  const s=await current();if(s?.status==='recording'&&s.tabId===id)await end(s,'Recorded tab closed');
}).catch(()=>{}));

chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===ALARM)serial(current).catch(()=>{});});
