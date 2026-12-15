import type { Mode } from './engine.ts';
export type Action=number|'undo'|'hint';
export type Result={runId:string;mode:Mode;seed:string;seconds:number;actions:Action[]};
export type ServerStats={records:{mode:Mode;wins:number;moves:number;seconds:number}[];dailyWins:{mode:Mode;seed:string}[];global:{completed:number;players:number}};
const KEY='mt-server-pending-v1';
function load():Result[]{try{const p=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(p)?p:[];}catch{return [];}}
let pending=load();
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(pending));}catch{}};
async function request<T>(path:string,init?:RequestInit):Promise<T>{const r=await fetch('/api/'+path,{...init,credentials:'same-origin',headers:{'Content-Type':'application/json',...init?.headers},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Object.assign(new Error('Server request failed'),{status:r.status});return r.json() as Promise<T>;}
let active:Promise<ServerStats>|null=null;
export function enqueue(result:Result){if(!pending.some(r=>r.runId===result.runId)){pending.push(result);persist();}}
export function synchronize():Promise<ServerStats>{if(active)return active;active=(async()=>{let stats=await request<ServerStats>('stats');while(pending.length){const result=pending[0];try{stats=await request<ServerStats>('results',{method:'POST',body:JSON.stringify(result)});}catch(e){const status=(e as {status?:number}).status;if(status===400||status===422){pending=pending.filter(r=>r.runId!==result.runId);persist();continue;}throw e;}pending=pending.filter(r=>r.runId!==result.runId);persist();}return stats;})().finally(()=>{active=null;});return active;}
export async function deleteServerData(){if(active)await active.catch(()=>{});await request('player',{method:'DELETE'});pending=[];persist();}
