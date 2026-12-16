import { randomBytes, randomInt } from 'node:crypto';
const N=6, SIZE=N*N, START=30, GOAL=5;
export const adjacent=(p)=>[p>=N?p-N:-1,p%N<N-1?p+1:-1,p<SIZE-N?p+N:-1,p%N>0?p-1:-1].filter(x=>x>=0);
export function reachable(p,walls){const seen=new Set([p]),q=[p];for(let i=0;i<q.length;i++){if(q[i]===GOAL)return true;for(const v of adjacent(q[i]))if(!walls.has(v)&&!seen.has(v)){seen.add(v);q.push(v);}}return false;}
function maze(){for(let i=0;i<100;i++){const w=new Set();while(w.size<8){const v=randomInt(SIZE);if(v!==START&&v!==GOAL)w.add(v);}if(reachable(START,w))return w;}return new Set([2,8,9,14,17,22,26,28]);}
function fail(status,message){throw Object.assign(new Error(message),{status});}
const codePattern=/^[A-F0-9]{8}$/;
const token=()=>randomBytes(24).toString('hex');
const nameOf=(v)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>20||/[\u0000-\u001f\u007f]/.test(v))fail(400,'Enter a nickname of 1–20 characters.');return v.trim();};
export function createTrapWars({clock=Date.now,makeMaze=maze,maxRooms=300}={}){
 const rooms=new Map(), limits=new Map();
 const limit=(key,max)=>{const now=clock();let b=limits.get(key);if(!b||b.until<=now){b={n:0,until:now+60000};limits.set(key,b);}if(++b.n>max)fail(429,'Too many requests. Try again shortly.');};
 const sweep=()=>{const now=clock();for(const [k,r] of rooms)if(now-r.touched>30*60000)rooms.delete(k);for(const [k,b] of limits)if(b.until<=now)limits.delete(k);};
 const player=name=>({name,token:token(),p:START,walls:new Set(),shield:true,pending:null,ready:false,wins:0});
 function finish(r,winner,reason){r.status='finished';r.winner=winner;r.reason=reason;r.deadline=null;if(winner!==null)r.players[winner].wins++;for(const p of r.players){p.pending=null;p.ready=false;}}
 function start(r){const w=makeMaze();for(const p of r.players){p.p=START;p.walls=new Set(w);p.shield=true;p.pending=null;p.ready=false;}r.match++;r.round=1;r.status='playing';r.winner=null;r.reason=null;r.deadline=clock()+45000;r.end=clock()+8*60000;r.events=[];}
 function expire(r){if(r.status!=='playing')return;const now=clock();if(now>=r.end){finish(r,null,'Match time expired.');return;}if(now>=r.deadline){const [a,b]=r.players;finish(r,a.pending&&!b.pending?0:b.pending&&!a.pending?1:null,'Round time expired.');}}
 function resolveRound(r){const ps=r.players;const chosen=ps.map(p=>p.pending);r.events=[];for(let i=0;i<2;i++){const p=ps[i];p.p=chosen[i].to;if(chosen[i].shield)p.shield=false;}
  for(let i=0;i<2;i++){const other=ps[1-i],m=SIZE-1-ps[i].p;let result='skipped';if(chosen[1-i].shield)result='shielded';else if(m!==START&&m!==GOAL&&m!==other.p){if(other.walls.has(m)){other.walls.delete(m);result='opened';}else{other.walls.add(m);if(reachable(other.p,other.walls))result='closed';else{other.walls.delete(m);result='protected';}}}r.events.push({from:i,tile:m,result});}
  for(const p of ps)p.pending=null;
  const won=ps.map(p=>p.p===GOAL);if(won.some(Boolean)){finish(r,won.every(Boolean)?null:won[0]?0:1,won.every(Boolean)?'Both escaped in the same round.':'Reached the exit.');return;}
  r.round++;r.deadline=clock()+45000;
 }
 function view(r,i){return {code:r.code,you:i,n:N,start:START,goal:GOAL,status:r.status,match:r.match,round:r.round,deadline:r.deadline,serverTime:clock(),winner:r.winner,reason:r.reason,events:r.events,players:r.players.map(p=>({name:p.name,p:p.p,walls:[...p.walls].sort((a,b)=>a-b),shield:p.shield,locked:!!p.pending,ready:p.ready,wins:p.wins}))};}
 function room(code){if(typeof code!=='string'||!codePattern.test(code))fail(400,'Invalid room code.');const r=rooms.get(code);if(!r)fail(404,'Room expired or not found.');return r;}
 function auth(r,secret){const i=typeof secret==='string'&&secret.length===48?r.players.findIndex(p=>p.token===secret):-1;if(i<0)fail(401,'Room session expired. Join again.');return i;}
 return function request({method,query,body,secret,ip='unknown'}){
  sweep();const a=body?.action;
  if(method==='POST'&&(a==='create'||a==='join')){if(limits.size>=3000&&!limits.has('lobby:'+ip))fail(503,'Server busy. Try again later.');limit('lobby:'+ip,30);const name=nameOf(body.name);
   if(a==='create'){if(rooms.size>=maxRooms)fail(503,'All rooms are busy. Try again later.');let code;do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));const r={code,players:[player(name)],status:'waiting',match:0,round:0,deadline:null,winner:null,reason:null,events:[],touched:clock()};rooms.set(code,r);return {token:r.players[0].token,state:view(r,0)};}
   const r=room(body.code);if(r.status!=='waiting'||r.players.length!==1)fail(409,'This room is full or has ended.');r.players.push(player(name));r.touched=clock();start(r);return {token:r.players[1].token,state:view(r,1)};
  }
  const r=room(method==='GET'?query:body?.code),i=auth(r,secret),p=r.players[i];limit('player:'+secret,120);r.touched=clock();expire(r);
  if(method==='GET')return {state:view(r,i)};
  if(method!=='POST')fail(405,'Method not allowed.');
  if(a==='move'){
   if(r.status!=='playing'||body.match!==r.match||body.round!==r.round)fail(409,'Round changed. Choose again.');
   if(p.pending)fail(409,'Your move is already locked.');if(!Number.isInteger(body.to)||!adjacent(p.p).includes(body.to)||p.walls.has(body.to))fail(400,'Choose an adjacent open tile.');
   if(typeof body.shield!=='boolean'||body.shield&&!p.shield)fail(400,'Shield unavailable.');p.pending={to:body.to,shield:body.shield};if(r.players.every(x=>x.pending))resolveRound(r);
  }else if(a==='rematch'){if(r.status!=='finished'||r.players.length!==2)fail(409,'Rematch unavailable.');p.ready=true;if(r.players.every(x=>x.ready))start(r);
  }else if(a==='leave'){if(r.status==='waiting'){rooms.delete(r.code);return {left:true};}if(r.status==='playing')finish(r,1-i,'Opponent left the match.');p.token='';r.status='closed';r.reason='Room closed by a player.';return {left:true};
  }else fail(400,'Unknown action.');
  return {state:view(r,i)};
 };
}
