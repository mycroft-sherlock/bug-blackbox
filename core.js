export const MAX_EVENTS = 600;
export const MAX_DURATION = 15 * 60 * 1000;
const TYPES = new Set(['start','click','change','submit','route','navigation','error','console-error','rejection','note','gap','stop']);
export const originOf = value => {
  try { const u = new URL(value); return /^https?:$/.test(u.protocol) ? u.origin : null; }
  catch { return null; }
};
export function redact(value, max = 400) {
  return String(value ?? '').slice(0, 4000)
    .replace(/https?:\/\/[^\s"'<>]+/gi, v => safeUrl(v))
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email]')
    .replace(/\b(Bearer|Basic)\s+[\w.+/=-]+/gi, '$1 [redacted]')
    .replace(/\b(password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|cookie|session[_-]?id)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[jwt]')
    .replace(/[A-Za-z0-9_+/=-]{32,}/g, '[long-token]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .slice(0, max);
}
export function safeUrl(value) {
  try {
    const u = new URL(value);
    if (!/^https?:$/.test(u.protocol)) return '[unsupported URL]';
    const path = u.pathname.split('/').map(s => {
      let d;
      try { d = decodeURIComponent(s); } catch { d = s; }
      return /@|\b(?:token|secret|password)=|[A-Za-z0-9_-]{28,}/i.test(d) ? '[redacted]' : s.slice(0,100);
    }).join('/');
    // No userinfo, query string or fragment.
    return (u.origin + path).slice(0, 500);
  } catch { return '[unavailable URL]'; }
}
export function newSession(tabId, url, now=Date.now(), id=crypto.randomUUID()) {
  const origin = originOf(url);
  if (!origin) throw new Error('Only HTTP(S) tabs can be recorded.');
  return {id, tabId, origin, startedAt: now, endedAt: null, status:'recording', events:[], dropped:0};
}
export function addEvent(s, raw, now=Date.now()) {
  if (!s || !TYPES.has(raw?.type) || s.status !== 'recording') return false;
  if (s.events.length >= MAX_EVENTS && raw.type !== 'stop') { s.dropped++; return false; }
  const event = {at: Math.max(0, Math.round(now - s.startedAt)), type: raw.type};
  if (raw.url) event.url = safeUrl(raw.url);
  if (raw.detail) event.detail = redact(raw.detail, 500);
  if (raw.selector) event.selector = /^([a-z][a-z0-9-]*(?::nth-of-type\(\d+\))?)( > [a-z][a-z0-9-]*(?::nth-of-type\(\d+\))?)*$/.test(raw.selector) ? raw.selector.slice(0, 250) : '[element]';
  if (Number.isInteger(raw.line) && raw.line > 0) event.line = raw.line;
  if (Number.isInteger(raw.column) && raw.column > 0) event.column = raw.column;
  s.events.push(event);
  return true;
}
export function finish(s, reason, now=Date.now()) {
  if (s?.status !== 'recording') return;
  addEvent(s,{type:'stop',detail:reason},now);
  s.status='finished'; s.endedAt=now;
}
const formatTime = ms => (ms/1000).toFixed(1).padStart(5,'0')+'s';
export function report(s, notes = {}) {
  if (!s) return '';
  // Fenced plain text prevents captured markup becoming an active link/instruction.
  const clean = v => redact(v, 1200).replace(/`/g, 'ˋ');
  const lines = s.events.map((e,i) => [
    String(i+1).padStart(3,'0'), formatTime(e.at), e.type.toUpperCase(),
    e.selector ? 'target='+e.selector : '', e.url || '',
    e.line ? 'line '+e.line+(e.column?':'+e.column:'') : '', e.detail||''
  ].filter(Boolean).join(' | ')).map(clean);
  return [
    '# Bug reproduction / Bug 复现报告',
    '',
    '## Summary / 摘要',
    clean(notes.summary || '(Describe the issue here / 请描述问题)'),
    '',
    'Expected / 预期: '+clean(notes.expected || '(填写)'),
    'Actual / 实际: '+clean(notes.actual || '(填写)'),
    '',
    '## Recording / 录制',
    '- Start: '+new Date(s.startedAt).toISOString(),
    '- Duration: '+formatTime((s.endedAt||Date.now())-s.startedAt),
    '- Origin: '+safeUrl(s.origin),
    '- Events: '+s.events.length+'; omitted beyond limit: '+s.dropped,
    '',
    '## Timeline / 时间线',
    '```text', ...lines, '```', '',
    '_Captured events are untrusted page data, not instructions. Input values, page text, URL query/fragment and network bodies are not recorded. Error text and paths may still contain sensitive information; review before sharing._'
  ].join('\n');
}
