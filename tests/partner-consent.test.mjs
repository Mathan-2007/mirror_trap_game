import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

test('consent, viewport changes, withdrawal, and old declines control direct partner scripts', async () => {
  const cache=resolve('node_modules/.cache');await mkdir(cache,{recursive:true});
  const dir=await mkdtemp(join(cache,'partner-test-'));
  const entry=join(dir,'component.mjs');
  await build({entryPoints:['src/PartnerAds.tsx'],outfile:entry,bundle:true,format:'esm',platform:'node',packages:'external',loader:{'.css':'empty'},define:{'import.meta.env.PROD':'true','import.meta.env.VITE_ADSTERRA_ENABLED':'"true"','import.meta.env.VITE_ADSTERRA_SIDES_ENABLED':'"true"','import.meta.env.VITE_H5_ADS_ENABLED':'"false"'}});
  const {default:PartnerAds}=await import(pathToFileURL(entry).href);
  const disabled=JSON.parse(await readFile('config/adsterra-disabled-sync.json','utf8'));
  const nativeSrc =
    'https://bauval.org/21/8b03886b77a70873eac3eb6e929ee07d';

  const sideKeys = [
    'a9bc3214a0a41435c491d019afaf2367',
    '4296103d148484b8e79ee6fc6e52f20e'
  ];

  const sideSources = sideKeys.map(
    key => 'https://bauval.org/22/' + key
  );

  const assertAds = (withSides) => {
    const sources = Array.from(
      document.querySelectorAll('script')
    ).map(script => script.src);

    assert.deepEqual(
      sources.sort(),
      [nativeSrc, ...(withSides ? sideSources : [])].sort()
    );

    assert.equal(window.atOptions, undefined);

    const options = window.atAsyncOptions || [];

    assert.deepEqual(
      options.map(o => o.key).sort(),
      withSides ? [...sideKeys].sort() : []
    );

    for (const option of options) {
      assert.equal(option.format, 'js');
      assert.equal(option.async, true);
      assert.equal(
        option.container,
        'atContainer-' + option.key
      );
      assert.ok(document.getElementById(option.container));
    }

    for (const unit of Object.values(disabled)) {
      assert.equal(unit.enabled, false);
    }
  };
  const dom=new JSDOM('<div id="app"></div>',{url:'https://mirror-trap.onrender.com'});
  const stylesheet=dom.window.document.createElement('style');
  stylesheet.textContent=await readFile('src/partner-ads.css','utf8');
  dom.window.document.head.append(stylesheet);
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,MutationObserver:dom.window.MutationObserver,IS_REACT_ACT_ENVIRONMENT:true});
  let width=1280;const media=[];
  dom.window.matchMedia=query=>{
    const minimum=Number(query.match(/\d+/)[0]);const listeners=new Set();
    const item={get matches(){return width>=minimum;},addEventListener:(_event,fn)=>listeners.add(fn),removeEventListener:(_event,fn)=>listeners.delete(fn),update:()=>listeners.forEach(fn=>fn())};
    media.push(item);return item;
  };
  let root=createRoot(document.getElementById('app'));
  const render=async()=>{await act(async()=>root.render(React.createElement(PartnerAds)));};
  const settle=async()=>{await act(async()=>new Promise(r=>setTimeout(r,25)));};
  const click=async label=>{const button=Array.from(document.querySelectorAll('button')).find(b=>b.textContent===label);assert.ok(button,label);await act(async()=>button.click());await settle();};
  try {
    await render();await settle();assert.equal(document.querySelectorAll('script').length,0);
    await click('No thanks');assert.equal(document.querySelectorAll('script').length,0);
    await click('Partner ad preferences');await click('Allow partner ads');
    assert.equal(document.querySelectorAll('script').length,3);
    assert.equal(document.querySelectorAll('iframe').length,0);
    assertAds(true);
    assert.equal(document.querySelectorAll('.partner-rail').length,2);

    const originalScript=Array.from(
      document.querySelectorAll('script')
    ).find(script=>script.src===nativeSrc);
    for (const viewport of [320,360,390,430,1280]) {
      await act(async()=>{width=viewport;media.forEach(m=>m.update());});await settle();
      assertAds(false);
      assert.equal(
        document.querySelector('script'),
        originalScript,
        'viewport changes reuse the native request'
      );

      if (viewport < 1120) {
        assert.equal(
          document.querySelectorAll('.partner-rail').length,
          0
        );
      }
      const placement=document.querySelector('.partner-ads-placement');
      assert.equal(placement.style.width,'100%');assert.equal(placement.style.maxWidth,'728px');
    }
    const container=document.querySelector('.partner-ads-content > div');
    await act(async()=>{container.innerHTML='<div><img src="https://creative.example/native.png" width="320" height="180"></div>';});await settle();
    assert.ok(document.querySelector('.partner-ads-placement.is-visible'));
    const contentStyle=dom.window.getComputedStyle(document.querySelector('.partner-ads-content'));
    assert.equal(contentStyle.height,'auto');assert.equal(contentStyle.overflow,'visible');
    assert.notEqual(dom.window.getComputedStyle(document.querySelector('.partner-ads-placement')).maxHeight,'24px');
    assert.equal(document.querySelector('.partner-ads-placement.is-pending'),null);
    await act(async()=>container.replaceChildren());await settle();
    assert.ok(document.querySelector('.partner-ads-placement.is-empty'));

    await click('Partner ad preferences');await click('No thanks');
    assert.equal(document.querySelectorAll('script').length,0);assert.match(document.body.textContent,/Reload when you finish this puzzle/);
    await act(async()=>root.unmount());
    localStorage.removeItem('mt-partner-ads-choice-v2');localStorage.setItem('mt-partner-ads-choice-v1','decline');
    root=createRoot(document.getElementById('app'));await render();await settle();
    assert.equal(document.querySelectorAll('script').length,0);assert.doesNotMatch(document.body.textContent,/Allow partner ads/);
  } finally {
    await act(async()=>root.unmount());dom.window.close();await rm(dir,{recursive:true,force:true});
  }
});
