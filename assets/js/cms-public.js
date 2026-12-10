// Published content only. Anonymous REST calls never carry a user's access token.
const endpoint='https://tuwtxghojyodqbruwttz.supabase.co/rest/v1/cms_published';
const key='sb_publishable_7bDBFZB4VhJ5Wv2RW4wNhQ_Jr-U5bxE';
const cache=new Map(); let generation=0, pending;
function safeLink(value){try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}}
function node(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
export async function refreshCMS(){
 const id=++generation; pending?.abort();
 const main=document.querySelector('body > main'); if(!main)return;
 const slots=[...main.querySelectorAll('[data-cms-copy]')], list=main.querySelector('[data-cms-list]');
 if(!slots.length&&!list)return;
 const kind=list?.dataset.cmsList||'copy'; const keys=slots.map(e=>e.dataset.cmsCopy);
 const q=new URLSearchParams({select:'key,kind,title,body,link_url,event_date,published_at',kind:`eq.${kind}`,order:'event_date.desc.nullslast,published_at.desc',limit:'100'});
 if(keys.length)q.set('key',`in.(${keys.join(',')})`);
 const url=endpoint+'?'+q; let rows;const hit=cache.get(url);
 try{
  if(hit&&Date.now()-hit.time<60000)rows=hit.rows;
  else{const controller=new AbortController();pending=controller;const timeout=setTimeout(()=>controller.abort(),5000);
   try{const res=await fetch(url,{headers:{apikey:key},signal:controller.signal,credentials:'omit'});if(!res.ok)throw Error(`CMS ${res.status}`);rows=await res.json();if(!Array.isArray(rows))return;}finally{clearTimeout(timeout);}
   cache.set(url,{rows,time:Date.now()});if(cache.size>6)cache.delete(cache.keys().next().value);
  }
  if(id!==generation||!main.isConnected)return;
  let typewriterChanged=false;
  for(const slot of slots){const row=rows.find(x=>x.key===slot.dataset.cmsCopy);if(row&&typeof row.body==='string'&&row.body.trim()&&slot.textContent.trim()!==row.body){slot.textContent=row.body;if(slot.classList.contains('airc-typewriter-original'))typewriterChanged=true;}}
  if(typewriterChanged)document.dispatchEvent(new Event('airc:cms-typewriter'));
  if(list&&rows.length){const items=list.querySelector('[data-cms-items]');const fragment=document.createDocumentFragment();for(const row of rows){const article=node('article','','airc-editorial-entry');if(row.event_date)article.append(node('p',row.event_date,'text-sm text-gray-500'));article.append(node('h3',row.title,'text-xl font-bold'));const body=node('p',row.body,'airc-cms-body');article.append(body);const link=safeLink(row.link_url);if(link){const a=node('a','More information →');a.href=link;a.target='_blank';a.rel='noopener noreferrer';article.append(a);}fragment.append(article);}items.replaceChildren(fragment);list.hidden=false;main.querySelectorAll('[data-cms-empty]').forEach(e=>e.hidden=true);}
 }catch(e){if(e.name!=='AbortError')console.warn('[AIRC CMS] Using existing static content:',e.message);}
}
