// Functions are injected directly by chrome.scripting. Keep them self-contained.
export function installContent(key) {
  const slot = '__bugBlackboxContentV1';
  if (globalThis[slot]?.key === key) return;
  globalThis[slot]?.stop();
  const abort = new AbortController();
  const send = e => {
    try { chrome.runtime.sendMessage({kind:'event',key,event:e}).catch(()=>{}); } catch {}
  };
  const selector = el => {
    const p = []; let n = el;
    for (let i=0; n instanceof Element && i<5; i++,n=n.parentElement) {
      const name=n.localName.toLowerCase();
      if (!/^[a-z][a-z0-9-]*$/.test(name)) break;
      let index=1;
      for (let x=n.previousElementSibling;x;x=x.previousElementSibling) if (x.localName===n.localName) index++;
      p.unshift(name+':nth-of-type('+index+')');
    }
    return p.join(' > ');
  };
  const target = e => {
    const el=e.composedPath().find(v=>v instanceof Element);
    return el?.closest('button,a,input,select,textarea,[role="button"],[contenteditable]') || el;
  };
  const opts={capture:true,signal:abort.signal};
  for (const type of ['click','change','submit']) {
    document.addEventListener(type,e=>{
      if (!e.isTrusted) return;
      const el=target(e);
      if (!el) return;
      // Never access value, innerText, href, key, name, ID, class or attributes containing user data.
      send({type,selector:selector(el),detail:type==='change'?'Field changed (value omitted)':undefined});
    },opts);
  }
  window.addEventListener('message', e=>{
    if(e.source!==window || e.data?.__bugBlackbox!==key) return;
    const x=e.data.event;
    if(!x || !['route','error','console-error','rejection'].includes(x.type)) return;
    send({type:x.type, url:typeof x.url==='string'?x.url:undefined,
      detail:typeof x.detail==='string'?x.detail.slice(0,1000):undefined,
      line:x.line,column:x.column});
  },{signal:abort.signal});
  globalThis[slot]={key,stop(){abort.abort();delete globalThis[slot];}};
}
export function installMain(key) {
  const slot='__bugBlackboxMainV1';
  if(globalThis[slot]?.key===key) return;
  globalThis[slot]?.stop();
  const abort=new AbortController();
  const emit=e=>{
    try { window.postMessage({__bugBlackbox:key,event:e}, location.origin); } catch {}
  };
  const str = x => typeof x==='string'?x.slice(0,1000): x instanceof Error?String(x.message).slice(0,1000):'[non-string value omitted]';
  window.addEventListener('error',e=>{
    if(e instanceof ErrorEvent) emit({type:'error',detail:str(e.message),url:e.filename,line:e.lineno,column:e.colno});
  },{signal:abort.signal});
  window.addEventListener('unhandledrejection',e=>emit({type:'rejection',detail:str(e.reason)}),{signal:abort.signal});
  const route=()=>emit({type:'route',url:location.href});
  const originals={};
  for (const method of ['pushState','replaceState']) {
    const original=history[method];
    const wrapped=function(...args){const result=Reflect.apply(original,this,args);route();return result;};
    try { history[method]=wrapped; originals[method]={original,wrapped}; } catch {}
  }
  window.addEventListener('popstate',route,{signal:abort.signal});
  window.addEventListener('hashchange',route,{signal:abort.signal});
  const oldError=console.error;
  const errorWrapper=function(...args){
    emit({type:'console-error',detail:args.slice(0,3).map(str).join(' | ')});
    return Reflect.apply(oldError,this,args);
  };
  try { console.error=errorWrapper; } catch {}
  globalThis[slot]={key,stop(){
    abort.abort();
    for(const [method,x] of Object.entries(originals)) if(history[method]===x.wrapped) history[method]=x.original;
    if(console.error===errorWrapper) console.error=oldError;
    delete globalThis[slot];
  }};
}
export function stopContent(){globalThis.__bugBlackboxContentV1?.stop();}
export function stopMain(){globalThis.__bugBlackboxMainV1?.stop();}
