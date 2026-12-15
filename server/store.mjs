import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { generate, step, MODES } from '../src/engine.ts';
export class ApiError extends Error { constructor(status,message){super(message);this.status=status;} }
const hash=s=>createHash('sha256').update(s).digest('hex');
const modes=Object.keys(MODES);
export function validateResult(input){
  if(!input||typeof input!=='object'||!modes.includes(input.mode)||typeof input.seed!=='string'||!/^[a-zA-Z0-9-]{1,64}$/.test(input.seed)||typeof input.runId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(input.runId)||!Number.isInteger(input.seconds)||input.seconds<0||input.seconds>86400||!Array.isArray(input.actions)||input.actions.length>2000)throw new ApiError(400,'Invalid result');
  const {mode,seed,runId,seconds,actions}=input; const p=generate(mode,seed); let state=p.initial, moves=0,hints=0;const stack=[];
  for(const action of actions){if(state.p===p.goal)throw new ApiError(422,'Actions after completion');if(action==='undo'){if(!stack.length)throw new ApiError(422,'Invalid undo');state=stack.pop();}else if(action==='hint'){if(++hints>MODES[mode].hints)throw new ApiError(422,'Too many hints');}else if(Number.isInteger(action)){const next=step(p,state,action);if(!next)throw new ApiError(422,'Illegal move');stack.push(state);state=next;moves++;}else throw new ApiError(422,'Unknown action');}
  if(state.p!==p.goal)throw new ApiError(422,'Puzzle not completed');
  return {mode,seed,runId,seconds,moves,hints};
}
export function openStore(path){
 const db=new DatabaseSync(path); db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS puzzles(mode TEXT NOT NULL CHECK(mode IN ('easy','medium','hard')), seed TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(mode,seed));
 CREATE TABLE IF NOT EXISTS results(player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, run_id TEXT NOT NULL, mode TEXT NOT NULL, seed TEXT NOT NULL, moves INTEGER NOT NULL, seconds INTEGER NOT NULL, hints INTEGER NOT NULL, completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(player_id,run_id), FOREIGN KEY(mode,seed) REFERENCES puzzles(mode,seed));
 CREATE INDEX IF NOT EXISTS results_mode_seed ON results(mode,seed); CREATE INDEX IF NOT EXISTS results_completed ON results(completed_at);`);
 const player=token=>{if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)){const row=db.prepare('SELECT id FROM players WHERE token_hash=?').get(hash(token));if(row)return {id:row.id};}const fresh=randomBytes(32).toString('hex');return {id:Number(db.prepare('INSERT INTO players(token_hash) VALUES(?)').run(hash(fresh)).lastInsertRowid),token:fresh};};
 const stats=id=>({records:db.prepare('SELECT mode, COUNT(*) wins, MIN(moves) moves, MIN(seconds) seconds FROM results WHERE player_id=? GROUP BY mode').all(id),dailyWins:db.prepare("SELECT DISTINCT mode,seed FROM results WHERE player_id=? AND seed LIKE 'daily-%'").all(id),global:db.prepare('SELECT COUNT(*) completed, COUNT(DISTINCT player_id) players FROM results').get()});
 function complete(id,input){
  const {mode,seed,runId,seconds,moves,hints}=validateResult(input);
  db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT OR IGNORE INTO puzzles(mode,seed) VALUES(?,?)').run(mode,seed);const inserted=db.prepare('INSERT OR IGNORE INTO results(player_id,run_id,mode,seed,moves,seconds,hints) VALUES(?,?,?,?,?,?,?)').run(id,runId,mode,seed,moves,seconds,hints);db.exec('COMMIT');return {accepted:true,duplicate:inserted.changes===0, ...stats(id)};}catch(e){db.exec('ROLLBACK');throw e;}
 }
 const remove=id=>db.prepare('DELETE FROM players WHERE id=?').run(id);
 const overview=()=>({visitors:db.prepare('SELECT COUNT(*) count FROM players').get().count,completed:db.prepare('SELECT COUNT(*) count FROM results').get().count,byDifficulty:db.prepare('SELECT mode,COUNT(*) completed,COUNT(DISTINCT player_id) players FROM results GROUP BY mode').all(),last30Days:db.prepare("SELECT date(completed_at) day,COUNT(*) completed,COUNT(DISTINCT player_id) players FROM results WHERE completed_at>=datetime('now','-30 days') GROUP BY day ORDER BY day").all()});
 return {db,player,stats,complete,remove,overview};
}
