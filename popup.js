import {report} from './core.js';
const $=id=>document.getElementById(id);
let session=null, renderedId=null, edited=false, busy=false;
const command=async(kind,extra={})=>{
  const r=await chrome.runtime.sendMessage({kind,...extra});
  if(!r?.ok)throw new Error(r?.error||'无法连接扩展');
  return r.session;
};
function message(v){$('message').textContent=v||'';}
function render(s){
  session=s;
  if(s?.id!==renderedId){renderedId=s?.id;edited=!!s?.draft?.edited;for(const key of ['summary','expected','actual'])$(key).value=s?.draft?.[key]||'';if(edited)$('preview').value=s.draft.preview;}
  const rec=s?.status==='recording',done=s?.status==='finished';
  $('start').hidden=!!rec;$('stop').hidden=!rec;$('recording').hidden=!rec;$('results').hidden=!done;
  $('status').textContent=rec?'● 录制中':done?'已生成':'待录制';$('status').classList.toggle('live',!!rec);
  $('count').textContent=s?.events.length||0;
  $('errors').textContent=s?.events.filter(x=>['error','console-error','rejection'].includes(x.type)).length||0;
  const elapsed=s? Math.floor(((s.endedAt||Date.now())-s.startedAt)/1000):0;
  $('duration').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0');
  $('start').textContent=done?'● 开始新录制（替换旧报告）':'● 开始录制当前网页';
  if(done&&!edited)refreshPreview();
}
function refreshPreview(){if(!session)return;$('preview').value=report(session,{summary:$('summary').value,expected:$('expected').value,actual:$('actual').value});}
function persistDraft(){
  if(session?.status!=='finished')return;
  const draft={summary:$('summary').value,expected:$('expected').value,actual:$('actual').value,edited,preview:edited?$('preview').value:''};
  command('draft',{id:session.id,draft}).catch(e=>message(e.message));
}
async function act(fn){if(busy)return;busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;message('');try{await fn();}catch(e){message(e.message);}finally{for(const b of document.querySelectorAll('button'))b.disabled=false;busy=false;}}
$('start').addEventListener('click',()=>act(async()=>{if(session?.status==='finished'&&!confirm('开始新录制将替换现有报告。继续？'))return;render(await command('start'));}));
$('stop').addEventListener('click',()=>act(async()=>{render(await command('stop'));message('报告已生成。分享前检查敏感信息。');}));
$('addNote').addEventListener('click',()=>act(async()=>{const text=$('note').value.trim();if(!text)return;render(await command('note',{text}));$('note').value='';}));
for(const key of ['summary','expected','actual'])$(key).addEventListener('input',()=>{if(!edited)refreshPreview();persistDraft();});
$('preview').addEventListener('input',()=>{edited=true;persistDraft();});
$('copy').addEventListener('click',()=>act(async()=>{await navigator.clipboard.writeText($('preview').value);message('已复制 Markdown。');}));
$('download').addEventListener('click',()=>act(async()=>{const url=URL.createObjectURL(new Blob([$('preview').value],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='bug-blackbox-'+new Date().toISOString().slice(0,10)+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);message('已请求下载。');}));
$('clear').addEventListener('click',()=>act(async()=>{if(confirm('清空当前录制与报告？'))render(await command('clear'));}));
(async()=>{try{render(await command('get'));}catch(e){message(e.message);}})();
setInterval(async()=>{if(!busy&&session?.status==='recording'){try{render(await command('get'));}catch(e){message(e.message);}}},1000);
