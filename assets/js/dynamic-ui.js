// AIRC v1.7.1: public UI only; no requests, timers, polling or dependencies.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const header = document.querySelector('body > header');
const progress = document.createElement('div');
progress.className = 'airc-reading-progress';
progress.setAttribute('aria-hidden','true');
const topButton = document.createElement('button');
topButton.type = 'button';
topButton.className = 'airc-back-top';
topButton.setAttribute('aria-label','Back to top');
topButton.textContent = '↑';
topButton.hidden = true;
document.body.append(progress,topButton);
let observer, frame = 0;
const animations = new Set();
const seen = new WeakSet();
function animate(el, frames, opts) {
  if (motion.matches || !el.animate) return;
  const a = el.animate(frames,opts);
  animations.add(a);
  a.finished.catch(()=>{}).finally(()=>animations.delete(a));
}
function update() {
  frame = 0;
  const max = Math.max(0, root.scrollHeight - innerHeight);
  progress.style.transform = `scaleX(${max ? Math.min(1,Math.max(0,scrollY/max)) : 0})`;
  root.classList.toggle('airc-scrolled',scrollY > 18);
  topButton.hidden = scrollY < 480;
  if(header) root.style.setProperty('--airc-header-height',`${header.offsetHeight}px`);
}
function schedule() { if (!frame) frame = requestAnimationFrame(update); }
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule,{passive:true});
const resize = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null;
resize?.observe(document.body);
if(header) resize?.observe(header);
topButton.addEventListener('click',()=>window.scrollTo({top:0,behavior:motion.matches?'instant':'smooth'}));
function reveal(el, delay=0) {
  if(seen.has(el)) return;
  seen.add(el);
  if(el.matches('[data-airc-live-text]')) {
    return;
  } else {
    animate(el,[{opacity:.15,transform:'translateY(24px)'},{opacity:1,transform:'translateY(0)'}],{duration:540,delay,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
  }
}

// AIRC lightweight continuous typewriter

let typewriterTimer;
let typewriterObserver;
let typewriterElement;
let typewriterVisible = false;
let typewriterIndex = 0;
let typewriterDeleting = false;
let typewriterText = "";

function runTypewriter() {
    clearTimeout(typewriterTimer);

    if (
        !typewriterElement ||
        !typewriterElement.isConnected ||
        !typewriterVisible ||
        document.hidden ||
        motion.matches
    ) {
        typewriterElement?.classList.remove('is-running');
        return;
    }

    typewriterElement.classList.add('is-running');

    const output = typewriterElement.querySelector(
        '.airc-typewriter-output'
    );

    output.textContent = typewriterText.slice(
        0, typewriterIndex
    );

    let delay = 45;

    if (!typewriterDeleting &&
        typewriterIndex === typewriterText.length) {

        typewriterDeleting = true;
        delay = 2500;

    } else if (typewriterDeleting &&
               typewriterIndex === 0) {

        typewriterDeleting = false;
        delay = 600;

    } else {

        typewriterIndex += typewriterDeleting ? -1 : 1;
        delay = typewriterDeleting ? 18 : 45;

    }

    typewriterTimer = setTimeout(runTypewriter, delay);
}

function setupTypewriter() {
    clearTimeout(typewriterTimer);
    typewriterObserver?.disconnect();

    typewriterElement?.classList.remove(
        'is-typing', 'is-running'
    );

    typewriterElement = document.querySelector(
        '[data-airc-typewriter]'
    );

    typewriterVisible = false;
    typewriterIndex = 0;
    typewriterDeleting = false;

    if (
        !typewriterElement ||
        motion.matches ||
        !('IntersectionObserver' in window)
    ) return;

    typewriterText = typewriterElement.querySelector(
        '.airc-typewriter-original'
    ).textContent.trim();

    typewriterElement.querySelector(
        '.airc-typewriter-output'
    ).textContent = "";

    typewriterElement.classList.add('is-typing');

    typewriterObserver = new IntersectionObserver(
        entries => {
            if (entries[0].target !== typewriterElement)
                return;

            typewriterVisible = entries[0].isIntersecting;
            runTypewriter();
        },
        { threshold: 0 }
    );

    typewriterObserver.observe(typewriterElement);
}

document.addEventListener(
    'visibilitychange', runTypewriter
);

function setup() {
  setupTypewriter();
  observer?.disconnect();
  for(const a of animations) a.cancel();
  root.classList.add('airc-ui-ready');
  update();
  if(motion.matches || !('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(entries => {
    let index=0;
    for(const entry of entries) if(entry.isIntersecting) {
      observer.unobserve(entry.target);
      reveal(entry.target,Math.min(index++*65,195));
    }
  },{threshold:0,rootMargin:'0px 0px -24px 0px'});
  const main = document.querySelector('body > main');
  if(!main) return;
  // More independent blocks than v1.7, but avoid nested or very large animated containers.
  const candidates = [...document.querySelectorAll('body > main section h2, body > main section h3, body > main .airc-card, body > main .airc-editorial-entry, body > main .airc-principles-grid > div, body > main section .grid > div, body > main section article, body > main section .flex > div, body > main section p, body > section > .airc-container')];
  const targets = new Set();
  for(const el of candidates) {
    if(el.closest('form,[aria-live], [data-airc-live-text]') || el.closest('.airc-hero')) continue;
    const r=el.getBoundingClientRect();
    if(r.height<12 || r.height>Math.min(innerHeight*.8,650) || r.width<70) continue;
    targets.add(el);
  }
  for(const el of targets) {
    let parent=el.parentElement, nested=false;
    while(parent && parent!==main) { if(targets.has(parent)){nested=true;break;} parent=parent.parentElement; }
    if(nested) continue;
    const r=el.getBoundingClientRect();
    if(r.top>=innerHeight-35) observer.observe(el);
    else if(r.bottom>0) seen.add(el);
  }
  for(const el of main.querySelectorAll('[data-airc-live-text]')) {
    const r=el.getBoundingClientRect();
    if(r.bottom>0 && r.top<innerHeight) reveal(el); else observer.observe(el);
  }
}
motion.addEventListener?.('change',setup);
document.addEventListener('airc:pagechange',setup);
document.addEventListener('airc:cms-typewriter',setupTypewriter);
setup();
