const MAX_LINES = 500;

function captureScript(channel) {
  return `<script>(function(){
var channel=${JSON.stringify(channel)};var count=0;
function fmt(v){if(typeof v==='string')return v;if(v instanceof Error)return v.name+': '+v.message;
try{var seen=[];return JSON.stringify(v,function(k,x){if(typeof x==='object'&&x!==null){if(seen.indexOf(x)>=0)return '[Circular]';seen.push(x);}
if(typeof x==='function')return 'ƒ '+(x.name||'anonymous')+'()';if(x===undefined)return 'undefined';return x;})}catch(e){return String(v);}}
function send(level,args){count++;if(count>${MAX_LINES})return;
var text=count===${MAX_LINES}?'[输出过多，后续内容已省略]':Array.prototype.map.call(args,fmt).join(' ');
parent.postMessage({channel:channel,level:level,text:text},'*');}
['log','info','warn','error','debug'].forEach(function(level){var orig=console[level];
console[level]=function(){send(level==='debug'?'log':level,arguments);return orig&&orig.apply(console,arguments);};});
window.addEventListener('error',function(e){send('error',[(e.error&&e.error.name?e.error.name+': ':'')+e.message+(e.lineno?' (第 '+e.lineno+' 行)':'')]);});
window.addEventListener('unhandledrejection',function(e){send('error',['Uncaught (in promise) '+fmt(e.reason)]);});
})();<\/script>`;
}

const escapeScript = (code) => code.replace(/<\/(script)/gi, '<\\/$1');

export function buildSrcdoc(lang, code, channel) {
  const capture = captureScript(channel);
  const base = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">';
  if (lang === 'js') {
    return `<!doctype html><html><head>${base}${capture}<style>body{font-family:sans-serif;color:#888;padding:8px}</style></head><body><script>\n${escapeScript(code)}\n<\/script></body></html>`;
  }
  if (lang === 'css') {
    return `<!doctype html><html><head>${base}${capture}<style>\n${code}\n</style></head><body><h1>标题</h1><p class="intro">这是一个段落。</p><div class="box">盒子</div></body></html>`;
  }
  if (/<head[\s>]/i.test(code)) return code.replace(/<head([^>]*)>/i, `<head$1>${capture}`);
  return `<!doctype html><html><head>${base}${capture}</head><body>\n${code}\n</body></html>`;
}

export function newChannel() {
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
