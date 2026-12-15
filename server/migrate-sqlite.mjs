import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { openPostgresStore } from './postgres.mjs';
const path=process.env.DB_PATH||'data/mirror-trap.sqlite';
if(!process.env.DATABASE_URL||!existsSync(path))throw new Error('Set DATABASE_URL and provide the existing SQLite file via DB_PATH.');
const sqlite=new DatabaseSync(path,{readOnly:true});
let store;
try{
 sqlite.exec('BEGIN');
 const players=sqlite.prepare('SELECT * FROM players').all();
 const puzzles=sqlite.prepare('SELECT * FROM puzzles').all();
 const results=sqlite.prepare('SELECT * FROM results').all();
 sqlite.exec('COMMIT');
 store=await openPostgresStore(process.env.DATABASE_URL);
 const client=await store.pool.connect();
 const ids=new Map();
 try{
  await client.query('BEGIN');
  for(const p of players){const {rows}=await client.query('INSERT INTO players(token_hash,created_at) VALUES($1,$2) ON CONFLICT(token_hash) DO UPDATE SET token_hash=EXCLUDED.token_hash RETURNING id',[p.token_hash,p.created_at.replace(' ','T')+'Z']);ids.set(p.id,rows[0].id);}
  for(const p of puzzles)await client.query('INSERT INTO puzzles(mode,seed,created_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[p.mode,p.seed,p.created_at.replace(' ','T')+'Z']);
  let inserted=0;
  for(const r of results){const result=await client.query('INSERT INTO results(player_id,run_id,mode,seed,moves,seconds,hints,completed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',[ids.get(r.player_id),r.run_id,r.mode,r.seed,r.moves,r.seconds,r.hints,r.completed_at.replace(' ','T')+'Z']);inserted+=result.rowCount;}
  await client.query('COMMIT');console.log(`Imported or matched ${players.length} players, ${puzzles.length} puzzles; inserted ${inserted} of ${results.length} results.`);
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
}finally{sqlite.close();if(store)await store.close();}
