import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountPartnerAd, hasAdContent } from '../src/partner-ad-loader.ts';
import { canLoadAd } from '../src/partner-ad-units.ts';

// Synthetic fixtures only; never contact an ad network during tests.
const key = 'a'.repeat(32);
const unit = { approved:true, key, src:`https://ads.example/${key}/invoke.js`, container:`container-${key}`, width:320, height:50, format:'native' };
const wait = () => new Promise(resolve => setTimeout(resolve, 20));
function page() {
  const dom = new JSDOM('<div id="host"></div>', { url:'https://mirror-trap.example' });
  globalThis.MutationObserver = dom.window.MutationObserver;
  return { dom, host:dom.window.document.getElementById('host') };
}

test('only approved native or exact JSAsync configurations can load', () => {
  assert.ok(canLoadAd(unit));
  for (const invalid of [null, {...unit,approved:false}, {...unit,format:'iframe'}, {...unit,src:'http://ads.example/'+key}, {...unit,container:'wrong'}, {...unit,format:'jsasync'}]) assert.equal(canLoadAd(invalid),false);
  const options={key,format:'js',async:true,container:'approved-banner',params:{}};
  assert.ok(canLoadAd({...unit,format:'jsasync',container:options.container,options}));
});

test('direct container loader waits for provider content, never wraps or reads frame documents', async () => {
  const {dom,host}=page();const visibility=[];
  try {
    const cleanup=mountPartnerAd(host,unit,v=>visibility.push(v));
    await wait();
    assert.equal(host.querySelectorAll('script').length,1);
    assert.equal(host.querySelectorAll('iframe').length,0);
    host.querySelector('script').dispatchEvent(new dom.window.Event('load'));
    assert.deepEqual(visibility,[false],'script load is not an ad render');
    const frame=dom.window.document.createElement('iframe');frame.src='https://creative.example/ad';frame.height='50';
    host.querySelector('#'+unit.container).append(frame);
    await wait();frame.dispatchEvent(new dom.window.Event('load'));
    assert.deepEqual(visibility,[false,true]);
    cleanup();assert.equal(host.children.length,0);
    const again=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    assert.equal(host.children.length,0,'no duplicate request after remount');again();
  } finally { dom.window.close(); }
});

test('cancelled effects do not request ads; empty and failed loaders still accept late content', async () => {
  const {dom,host}=page();const visibility=[];
  const timer=dom.window.setTimeout.bind(dom.window);
  dom.window.setTimeout=(fn,ms,...args)=>timer(fn,ms===15000?5:ms,...args);
  try {
    mountPartnerAd(host,unit,v=>visibility.push(v))();await wait();assert.equal(host.children.length,0);
    const cleanup=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    const container=host.querySelector('#'+unit.container);
    host.querySelector('script').dispatchEvent(new dom.window.Event('error'));await wait();
    assert.deepEqual(visibility,[false]);assert.ok(container.isConnected);
    const nested=dom.window.document.createElement('div');
    nested.innerHTML='<a href="https://creative.example"><span>Provider creative</span></a>';
    container.append(nested);await wait();await wait();
    assert.equal(visibility.at(-1),true);assert.equal(host.querySelectorAll('script').length,1);
    nested.remove();await wait();await wait();assert.equal(visibility.at(-1),false);
    cleanup();assert.equal(host.children.length,0);
  } finally { dom.window.close(); }
});

test('nested images, CSS backgrounds, srcdoc frames and changing styles are detected without frame access', async () => {
  const {dom,host}=page();const visibility=[];
  try {
    const cleanup=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    const container=host.querySelector('#'+unit.container);
    container.innerHTML='<div><div class="creative"></div></div>';
    await wait();assert.equal(visibility.at(-1),false,'empty nested wrappers do not count');
    const creative=container.querySelector('.creative');
    creative.style.backgroundImage='url(https://creative.example/image.png)';
    creative.style.height='180px';await wait();await wait();assert.equal(visibility.at(-1),true);
    creative.style.display='none';await wait();await wait();assert.equal(visibility.at(-1),false);
    creative.remove();
    const image=dom.window.document.createElement('img');image.src='https://creative.example/native.png';
    container.firstChild.append(image);await wait();await wait();assert.equal(visibility.at(-1),true);
    image.dispatchEvent(new dom.window.Event('error'));await wait();assert.equal(visibility.at(-1),false);
    image.remove();
    const frame=dom.window.document.createElement('iframe');frame.srcdoc='<p>Ad content</p>';
    Object.defineProperty(frame,'contentDocument',{get(){throw new Error('must not read iframe document');}});
    container.append(frame);await wait();await wait();assert.equal(visibility.at(-1),true);
    frame.remove();await wait();await wait();assert.equal(visibility.at(-1),false);
    container.innerHTML='<img width="1" height="1" src="https://creative.example/pixel"><script>tracking()</script>';
    assert.equal(hasAdContent(container),false,'tracking pixels and scripts are not ads');
    cleanup();
  } finally {dom.window.close();}
});

test('JSAsync uses independent queued options and cleans up on withdrawal', async () => {
  const {dom,host}=page();
  try {
    const options={key,format:'js',async:true,container:'approved-banner',params:{}};
    const cleanup=mountPartnerAd(host,{...unit,format:'jsasync',container:options.container,options},()=>{});
    await wait();assert.deepEqual(dom.window.atAsyncOptions,[options]);
    assert.equal(dom.window.atOptions,undefined,'must not use the shared iframe-sync global');
    cleanup();assert.deepEqual(dom.window.atAsyncOptions,[]);assert.equal(host.children.length,0);
  } finally { dom.window.close(); }
});

test('stylesheet-only late content is detected and cleanup stops observation', async () => {
  const {dom,host}=page();const visibility=[];
  try {
    const cleanup=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    const container=host.querySelector('#'+unit.container);
    container.innerHTML='<div class="late-creative"></div>';await wait();assert.equal(visibility.at(-1),false);
    const style=dom.window.document.createElement('style');
    style.textContent='.late-creative{height:180px;background-image:url(https://creative.example/late.png)}';
    dom.window.document.head.append(style);
    await new Promise(resolve=>setTimeout(resolve,1100));
    assert.equal(visibility.at(-1),true);assert.equal(host.querySelectorAll('script').length,1);
    cleanup();const count=visibility.length;
    container.innerHTML='<img src="https://creative.example/removed.png">';await wait();
    assert.equal(visibility.length,count);assert.equal(host.children.length,0);
  } finally {dom.window.close();}
});
