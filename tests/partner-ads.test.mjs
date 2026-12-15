import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountPartnerAd } from '../src/partner-ad-loader.ts';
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
    assert.deepEqual(visibility,[],'script load is not an ad render');
    const frame=dom.window.document.createElement('iframe');frame.src='https://creative.example/ad';frame.height='50';
    host.querySelector('#'+unit.container).append(frame);
    await wait();frame.dispatchEvent(new dom.window.Event('load'));
    assert.deepEqual(visibility,[true]);
    cleanup();assert.equal(host.children.length,0);
    const again=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    assert.equal(host.children.length,0,'no duplicate request after remount');again();
  } finally { dom.window.close(); }
});

test('cancelled effects do not request ads; failed and timed-out slots collapse', async () => {
  const {dom,host}=page();const visibility=[];
  try {
    mountPartnerAd(host,unit,v=>visibility.push(v))();await wait();assert.equal(host.children.length,0);
    const cleanup=mountPartnerAd(host,unit,v=>visibility.push(v));await wait();
    host.querySelector('script').dispatchEvent(new dom.window.Event('error'));
    assert.equal(host.querySelector('#'+unit.container),null);assert.deepEqual(visibility,[false]);cleanup();
  } finally { dom.window.close(); }
  const next=page();const timer=next.dom.window.setTimeout.bind(next.dom.window);
  next.dom.window.setTimeout=(fn,ms,...args)=>timer(fn,ms===15000?5:ms,...args);
  try {
    const cleanup=mountPartnerAd(next.host,unit,v=>visibility.push(v));await wait();
    assert.equal(next.host.children.length,0);assert.equal(visibility.at(-1),false);cleanup();
  } finally { next.dom.window.close(); }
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
