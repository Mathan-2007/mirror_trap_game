import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore} from '../server/store.mjs';
import {generate} from '../src/engine.ts';
test('V3 puzzles are accepted by the shared backend result validator',async()=>{
 const store=await openStore(':memory:');try{const player=await store.player();for(const mode of ['easy','medium','hard']){const p=generate(mode,'v3-backend-check');const result=await store.complete(player.id,{mode,seed:p.seed,runId:'v3-test-backend-'+mode,seconds:25,actions:p.route.slice(1)});assert.equal(result.accepted,true);}assert.equal((await store.stats(player.id)).global.completed,3);}finally{if(store.close)await store.close();else store.db.close();}
});
