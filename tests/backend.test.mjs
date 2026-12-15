import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generate } from '../src/engine.ts';
import { openStore } from '../server/store.mjs';
import { nativeServer } from '../server/http.mjs';
test('API: anonymous sessions, verified completions, persistence, isolation and deletion',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'mirror-'));const path=join(dir,'db.sqlite');let store=openStore(path);const server=nativeServer(store,{adminToken:'test-only-token'});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/api/';
 try{const initial=await fetch(url+'stats');const cookie=initial.headers.get('set-cookie').split(';')[0];assert.match(cookie,/mt_session=[a-f0-9]{64}/);assert.equal((await initial.json()).global.completed,0);
 const post=(data,headers={})=>fetch(url+'results',{method:'POST',headers:{cookie,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
 for(const mode of ['easy','medium','hard']){const p=generate(mode,'daily-2026-12-15');const result={mode,seed:p.seed,runId:'example-run-id-'+mode,seconds:12,actions:[p.route[1],'undo','hint',...p.route.slice(1)]};let r=await post(result);assert.equal(r.status,200);let data=await r.json();assert.equal(data.accepted,true);assert.equal(data.records.find(x=>x.mode===mode).moves,p.route.length);assert.equal(data.records.find(x=>x.mode===mode).wins,1);r=await post(result);assert.equal((await r.json()).duplicate,true);assert.equal((await post({...result,runId:'another-example-id-'+mode,actions:[p.goal]})).status,422);}
 for(const mode of ['easy','medium','hard']){const p=generate(mode,'daily-v2-2026-12-15');const response=await post({mode,seed:p.seed,runId:'v2-example-run-'+mode,seconds:25,actions:p.route.slice(1)});assert.equal(response.status,200);assert.equal((await response.json()).accepted,true);}
 const other=await (await fetch(url+'stats')).json();assert.equal(other.records.length,0);assert.equal(other.global.completed,6);assert.equal((await fetch(url+'admin/overview')).status,401);assert.equal((await fetch(url+'admin/overview',{headers:{Authorization:'Bearer test-only-token'}})).status,200);assert.equal((await post({}, {Origin:'https://example.org'})).status,403);
 const before=await (await fetch(url+'stats',{headers:{cookie}})).json();assert.equal(before.dailyWins.length,6);const reopened=openStore(path);const id=reopened.player(cookie.slice(11)).id;assert.equal(reopened.stats(id).global.completed,6);reopened.db.close();
 const deletion=await fetch(url+'player',{method:'DELETE',headers:{cookie}});assert.equal(deletion.status,200);const after=await (await fetch(url+'stats',{headers:{cookie}})).json();assert.equal(after.records.length,0);assert.equal(after.global.completed,0);
 }finally{await new Promise(r=>server.close(r));store.db.close();rmSync(dir,{recursive:true,force:true});}
});
