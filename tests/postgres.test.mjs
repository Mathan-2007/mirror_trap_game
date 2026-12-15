import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { generate } from '../src/engine.ts';
import { nativeServer } from '../server/http.mjs';
const url=process.env.TEST_DATABASE_URL;
test('PostgreSQL HTTP: verified results, duplicates, persistence, isolation, deletion', {skip:!url}, async()=>{
 const {openPostgresStore}=await import('../server/postgres.mjs');
 const store=await openPostgresStore(url),server=nativeServer(store,{adminToken:'test-only-token'});
 let cookie,otherCookie;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/api/`;
 try{
  const initial=await fetch(base+'stats');assert.equal(initial.status,200);cookie=initial.headers.get('set-cookie').split(';')[0];assert.equal((await initial.json()).records.length,0);
  const p=generate('hard','v2-'+randomUUID()),data={mode:'hard',seed:p.seed,runId:randomUUID(),seconds:12,actions:p.route.slice(1)};
  const post=(input)=>fetch(base+'results',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(input)});
  const first=await post(data);assert.equal(first.status,200);assert.equal((await first.json()).records[0].wins,1);
  assert.equal((await (await post(data)).json()).duplicate,true);
  assert.equal((await post({...data,runId:randomUUID(),actions:[p.goal]})).status,422);
  const other=await fetch(base+'stats');otherCookie=other.headers.get('set-cookie').split(';')[0];assert.equal((await other.json()).records.length,0);
  const reopened=await openPostgresStore(url);try{const player=await reopened.player(cookie.slice(11));assert.equal((await reopened.stats(player.id)).records[0].wins,1);}finally{await reopened.close();}
  assert.equal((await fetch(base+'admin/overview')).status,401);
  const overview=await fetch(base+'admin/overview',{headers:{Authorization:'Bearer test-only-token'}});
  assert.equal(overview.status,200);
  const summary=await overview.json();assert.equal(summary.completed,1);assert.equal(summary.visitors,2);
  assert.equal(summary.last30Days.length,1);assert.match(summary.last30Days[0].day,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(summary.last30Days[0].completed,1);
  assert.equal((await fetch(base+'player',{method:'DELETE',headers:{cookie}})).status,200);cookie=undefined;
 }finally{for(const c of [cookie,otherCookie])if(c)await fetch(base+'player',{method:'DELETE',headers:{cookie:c}}).catch(()=>{});await new Promise(r=>server.close(r));await store.close();}
});
