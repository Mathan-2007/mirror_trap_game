import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,MODES,step,blocked,solveV3,v3Shape,v3RouteQuality,V3_RULES, type Mode} from '../src/engine.ts';
import {V3_BANK} from '../src/engine-v3-bank.ts';
for(const mode of Object.keys(MODES) as Mode[]){
 test(`v3 ${mode}: validate every frozen fallback`,()=>{
  const n=MODES[mode].n,start=n*(n-1),goal=n-1;
  for(const [mask,route] of V3_BANK[mode]){
   const p={mode,n,start,goal,seed:'fallback-test',initial:{p:start,walls:BigInt('0x'+mask)},route:[...route]};
   assert.ok(v3Shape(p));assert.ok(v3RouteQuality(p,p.route));let s=p.initial;
   for(const to of p.route.slice(1)){const next=step(p,s,to);assert.ok(next);s=next;}assert.equal(s.p,goal);
   const exact=solveV3(p,V3_RULES[mode].max);assert.equal(exact.status,'solved');if(exact.status==='solved')assert.equal(exact.route.length,p.route.length);
   if(mode!=='easy')assert.equal(solveV3(p,p.route.length-1,12000,true).status,'none');
  }
 });
 test(`v3 ${mode}: 250 new puzzles, shortest paths, diversity and seed replay`,()=>{
  const masks=new Set<bigint>();
  for(let i=0;i<250;i++){
   const p=generate(mode,`v3-test-${i}`);masks.add(p.initial.walls);assert.ok(v3Shape(p));assert.ok(v3RouteQuality(p,p.route));
   let s=p.initial;for(const to of p.route.slice(1)){const next=step(p,s,to);assert.ok(next);s=next;}assert.equal(s.p,p.goal);
   assert.equal(blocked(s,p.start),false);assert.equal(blocked(s,p.goal),false);
   assert.deepEqual(generate(mode,p.seed),p);
   const shortest=solveV3(p,V3_RULES[mode].max);assert.equal(shortest.status,'solved');if(shortest.status==='solved')assert.equal(shortest.route.length,p.route.length);
   if(mode!=='easy')assert.equal(solveV3(p,p.route.length-1,12000,true).status,'none');
  }
  assert.ok(masks.size>=160,`Only ${masks.size} distinct masks`);console.log(`${mode}: ${masks.size}/250 distinct boards`);
 });
}
