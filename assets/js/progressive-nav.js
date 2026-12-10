// AIRC v1.7: opt-in, same-origin navigation for audited public content only.
// Never fetch/cache authentication-dependent pages or execute fetched scripts.
const routes = new Set(['/','/about/','/conference/','/events/','/journal/','/leadership/','/news/','/photos/','/privacy-policy/','/publications/','/research/','/research2/','/researchers/']);
const route = p => p.replace(/\/index\.html$/, '/') .replace(/([^/])$/, '$1/');
const eligible = u => u.origin === location.origin && !u.search && routes.has(route(u.pathname));
const cache = new Map();
const TTL = 60000, LIMIT = 5;
const header = document.querySelector('body > header');
const metaSelector = 'meta[name="description"],meta[name="robots"],meta[name="author"],meta[name="theme-color"],meta[property^="og:"],meta[name^="twitter:"],link[rel="canonical"],script[type="application/ld+json"]';
let displayed = new URL(location.href), request, sequence = 0;
const scrolls = new Map();
// Ignore runtime year and session label when comparing footer content.
function footerKey(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('#currentYear').forEach(e => e.textContent = '');
  copy.querySelectorAll('[data-auth-nav]').forEach(e => {e.textContent = ''; e.removeAttribute('aria-label'); e.setAttribute('href','/join/');});
  return copy.outerHTML.replace(/>\s+</g,'><');
}
let currentFooterKey = document.querySelector('body > footer') ? footerKey(document.querySelector('body > footer')) : ''; 
function headerKey(node) {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('[aria-current]').forEach(e => e.removeAttribute('aria-current'));
  copy.querySelectorAll('.airc-nav-active').forEach(e => {e.classList.remove('airc-nav-active'); if (!e.className) e.removeAttribute('class');});
  copy.querySelectorAll('details[open]').forEach(e => e.removeAttribute('open'));
  // Compare DOM structure, not indentation or attribute order.
  function signature(el) {
    if (el.nodeType === 3) return el.textContent.trim().replace(/\s+/g,' ') || null;
    if (el.nodeType !== 1) return null;
    return [el.tagName,[...el.attributes].map(a=>[a.name,a.value]).sort((a,b)=>a[0].localeCompare(b[0])),[...el.childNodes].map(signature).filter(v=>v!==null)];
  }
  return JSON.stringify(signature(copy));
}
const shellKey = header ? headerKey(header) : '';
function closeMenus() { header.querySelectorAll('details[open]').forEach(e => e.open = false); }
function clearLoading() { document.documentElement.classList.remove('airc-nav-loading'); }
function cancel() { sequence++; request?.abort(); clearLoading(); }
function remember() {
  scrolls.set(displayed.href, [scrollX, scrollY]);
  if (scrolls.size > 60) scrolls.delete(scrolls.keys().next().value);
}
async function load(url, signal) {
  const key = route(url.pathname);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < TTL) { cache.delete(key); cache.set(key,hit); return hit.html; }
  const response = await fetch(key, {signal, credentials:'same-origin', headers:{Accept:'text/html'}});
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html') || !eligible(new URL(response.url)) || route(new URL(response.url).pathname) !== key) throw Error('Invalid navigation response');
  const html = await response.text();
  if (html.length > 300000) throw Error('Page too large for progressive navigation');
  cache.set(key,{html,time:Date.now()});
  while(cache.size > LIMIT) cache.delete(cache.keys().next().value);
  return html;
}
function parse(html) {
  const doc = new DOMParser().parseFromString(html,'text/html');
  const h = doc.querySelector('body > header'), f = doc.querySelector('body > footer'), m = doc.querySelector('body > main');
  if (!doc.body.hasAttribute('data-airc-progressive') || !h || !f || !m || headerKey(h) !== shellKey) throw Error('Incompatible page shell');
  // New scripts, styles or body widgets must be explicitly audited before opt-in.
  const allowedScripts = new Set(['https://cdn.tailwindcss.com','/assets/js/main.js','/assets/js/progressive-nav.js?v=180']);
  const localPreview = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const homeAlias = `if (location.pathname === "/index.html") history.replaceState(history.state, '', "/" + location.search + location.hash)`;
  for (const script of doc.scripts) {
    if (script.type === 'application/ld+json') continue;
    if (allowedScripts.has(script.getAttribute('src'))) continue;
    if (!script.hasAttribute('src') && script.textContent.trim() === homeAlias) continue;
    // Live Server injects a reload client into fetched HTML. Never execute/import it.
    if (localPreview && !script.hasAttribute('src') && /WebSocket/.test(script.textContent) && /\/ws/.test(script.textContent) && /live.?server|live reload|refreshCSS/i.test(script.textContent) && !script.closest('main,section,header,footer')) continue;
    throw Error('Unrecognized page script');
  }
  const styles = d => [...d.querySelectorAll('link[rel="stylesheet"]')].map(e=>e.getAttribute('href')).join('|');
  if (doc.querySelector('base,style') || styles(doc) !== styles(document)) throw Error('Incompatible styles');
  for (let node=f.nextElementSibling;node;node=node.nextElementSibling) if(node.tagName !== 'SCRIPT') throw Error('Unrecognized page widget');
  const content = [];
  for(let node = h.nextElementSibling; node && node !== f; node = node.nextElementSibling) {
    if (!['MAIN','SECTION'].includes(node.tagName) || node.querySelector('script,form,object,embed')) throw Error('Page requires normal navigation');
    // Preserve the existing, explicitly audited accreditation badge iframe.
    for (const frame of node.querySelectorAll('iframe')) {
      if (frame.getAttribute('src') !== 'https://www.raiuc.org/badge/RAIUC-2026-0P2F4M2V14' || frame.hasAttribute('srcdoc')) throw Error('Unrecognized embedded content');
    }
    content.push(node);
  }
  if (!content.includes(m)) throw Error('Missing page content');
  return {doc,h,f,content};
}
function updateActive(h) {
  // The audited public headers have identical markup apart from active states.
  const old = header.querySelectorAll('a,summary'), next = h.querySelectorAll('a,summary');
  old.forEach((el,i) => {
    const value = next[i].getAttribute('aria-current');
    if(value) el.setAttribute('aria-current',value); else el.removeAttribute('aria-current');
    el.classList.toggle('airc-nav-active',next[i].classList.contains('airc-nav-active'));
    if (!el.className) el.removeAttribute('class');
  });
  closeMenus();
}
function render(page,url,mode) {
  const {doc,h,f,content} = page;
  const footer = document.querySelector('body > footer');
  const fragment = document.createDocumentFragment();
  content.forEach(el => fragment.append(document.importNode(el,true)));
  // About has an additional CTA section outside main; preserve it as well.
  let node = header.nextSibling;
  while(node && node !== footer) { const next = node.nextSibling; node.remove(); node = next; }
  footer.before(fragment);
  const key = footerKey(f);
  if (key !== currentFooterKey) { footer.replaceWith(document.importNode(f,true)); currentFooterKey = key; }
  document.body.className = doc.body.className;
  document.documentElement.className = doc.documentElement.className;
  document.documentElement.lang = doc.documentElement.lang;
  document.title = doc.title;
  document.head.querySelectorAll(metaSelector).forEach(e => e.remove());
  doc.head.querySelectorAll(metaSelector).forEach(e => document.head.append(document.importNode(e,true)));
  updateActive(h);
  const main = document.querySelector('body > main');
  if (!main.id) main.id='airc-main';
  const skip = document.querySelector('.airc-skip');
  if(skip) skip.href = '#' + main.id;
  const year = document.getElementById('currentYear');
  if(year) year.textContent = new Date().getFullYear();
  if(mode === 'push') history.pushState({airc:true},'',url.href);
  displayed = new URL(location.href);
  
  // Focus and scroll immediately; avoid forced smooth scrolling during route changes.
  main.setAttribute('tabindex','-1');
  main.focus({preventScroll:true});
  const hash = url.hash;
  let target;
  if(hash) { try {target = document.getElementById(decodeURIComponent(hash.slice(1)));} catch {} }
  if(mode === 'pop' && scrolls.has(url.href)) { const [x,y] = scrolls.get(url.href); window.scrollTo({left:x,top:y,behavior:'instant'}); }
  else if(target) target.scrollIntoView({behavior:'instant'});
  else window.scrollTo({left:0,top:0,behavior:'instant'});
  document.dispatchEvent(new Event('airc:pagechange'));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && main.animate) main.animate([{opacity:0.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});
}
async function navigate(url, mode='push') {
  remember(); cancel(); const id = sequence;
  request = new AbortController(); const controller = request;
  const timeout = setTimeout(() => controller.abort(), 8000);
  closeMenus(); document.documentElement.classList.add('airc-nav-loading');
  try {
    const html = await load(url,controller.signal);
    if(id !== sequence) return;
    const page = parse(html);
    render(page,url,mode);
  } catch(error) {
    if(id !== sequence) return;
    console.warn('[AIRC navigation] Full-page fallback:', error.message);
    if(mode === 'pop') location.reload(); else location.assign(url.href);
  } finally { clearTimeout(timeout); if(id === sequence) clearLoading(); }
}
if (eligible(displayed) && header && history.pushState && window.fetch) {
  history.scrollRestoration = 'manual';
  document.addEventListener('click', e => {
    if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element)) return;
    const a = e.target.closest('a[href]');
    if(!a || a.hasAttribute('download') || (a.target && a.target !== '_self') || a.hasAttribute('data-no-progressive')) return;
    const url = new URL(a.href,location.href);
    if(!eligible(url) || route(url.pathname) === route(displayed.pathname)) { remember(); cancel(); return; }
    e.preventDefault(); navigate(url);
  });
  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    if(!eligible(url)) { location.reload(); return; }
    if(route(url.pathname) === route(displayed.pathname)) {
      remember(); cancel(); displayed = url;
      const saved = scrolls.get(url.href);
      if(saved) window.scrollTo({left:saved[0],top:saved[1],behavior:'instant'});
      else if(url.hash) { try { document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView({behavior:'instant'}); } catch {} }
      else window.scrollTo({left:0,top:0,behavior:'instant'});
      return;
    }
    navigate(url,'pop');
  });
  window.addEventListener('pagehide', () => {cancel();});
  window.addEventListener('hashchange', () => { if(route(location.pathname) === route(displayed.pathname)) displayed = new URL(location.href); });
}

// Public-only UI enhancement, independent of navigation fallback.
if (document.body.hasAttribute('data-airc-progressive')) import('./dynamic-ui.js?v=180').catch(error => console.warn('[AIRC UI]', error));

// CMS is loaded only when a public content slot is present.
function loadPublicCMS() {
  if (document.querySelector('[data-cms-copy],[data-cms-list]')) import('./cms-public.js?v=180').then(m=>m.refreshCMS()).catch(e=>console.warn('[AIRC CMS]',e));
}
document.addEventListener('airc:pagechange',loadPublicCMS);
loadPublicCMS();
