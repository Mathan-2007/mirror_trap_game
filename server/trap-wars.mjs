import {randomBytes,randomInt} from 'node:crypto';
export const N=7, SIZE=N*N, START=42, GOAL=6, TRAPS=3;
const corners=[START,GOAL];
export const adjacent=p=>[p>=N?p-N:-1,p%N<N-1?p+1:-1,p<SIZE-N?p+N:-1,p%N>0?p-1:-1].filter(x=>x>=0);
export function path(start,goal,walls){if(walls.has(start)||walls.has(goal))return null;const q=[start],parent=new Map([[start,-1]]);for(let i=0;i<q.length&&!parent.has(goal);i++)for(const v of adjacent(q[i]))if(!walls.has(v)&&!parent.has(v)){parent.set(v,q[i]);q.push(v);}if(!parent.has(goal))return null;const out=[];for(let p=goal;p!==-1;p=parent.get(p))out.push(p);return out.reverse();}
export const reachable=(p,walls,goal=GOAL)=>!!path(p,goal,walls);
// Symmetric scattered obstacles, two vertex-disjoint routes at the start.
export function maze(){for(let a=0;a<100;a++){const w=new Set();while(w.size<8){const v=randomInt(SIZE);if(corners.includes(v)||v===SIZE-1-v)continue;w.add(v);w.add(SIZE-1-v);}const p=path(START,GOAL,w);if(p&&p.length<=17&&path(START,GOAL,new Set([...w,...p.slice(1,-1)])))return w;}return new Set([9,11,15,17,31,33,37,39]);}
export function canPlace(walls,positions,tile){if(!Number.isInteger(tile)||tile<0||tile>=SIZE||walls.has(tile)||corners.includes(tile)||positions.includes(tile))return false;const next=new Set(walls);next.add(tile);return positions.every((p,i)=>reachable(p,next,corners[1-i]));}
function fail(status,message){throw Object.assign(new Error(message),{status});}
const codePattern=/^[A-F0-9]{8}$/;
const token=()=>randomBytes(24).toString('hex');
const nameOf=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>20||/[\u0000-\u001f\u007f]/.test(v))fail(400,'Enter a nickname of 1–20 characters.');return v.trim();};
export function createTrapWars({clock=Date.now,makeMaze=maze,maxRooms=300}={}){
 const rooms=new Map(),limits=new Map();
 const limit=(key,max)=>{const now=clock();if(!limits.has(key)&&limits.size>=3000)fail(503,'Server busy. Try again shortly.');let b=limits.get(key);if(!b||b.until<=now){b={n:0,until:now+60000};limits.set(key,b);}if(++b.n>max)fail(429,'Too many requests. Try again shortly.');};
 const sweep=()=>{const now=clock();for(const [k,r] of rooms)if(now-r.touched>30*60000)rooms.delete(k);for(const [k,b] of limits)if(b.until<=now)limits.delete(k);};
 const player=(name,i)=>({name,token:token(),p:corners[i],goal:corners[1-i],traps:TRAPS,moves:0,ready:false,wins:0});
 function finish(r,winner,reason){r.status='finished';r.winner=winner;r.reason=reason;r.deadline=null;if(winner!==null)r.players[winner].wins++;for(const p of r.players)p.ready=false;}
 function start(r){r.walls=new Set(makeMaze());r.trapOwners=new Map();for(const [i,p] of r.players.entries()){p.p=corners[i];p.goal=corners[1-i];p.traps=TRAPS;p.moves=0;p.ready=false;}r.match++;r.round=1;r.turn=(r.match-1)%2;r.status='playing';r.winner=null;r.reason=null;r.deadline=clock()+30000;r.end=clock()+8*60000;r.last=null;}
 function expire(r){if(r.status!=='playing')return;const now=clock();if(now>=r.end){finish(r,null,'Match time expired.');return;}if(now>=r.deadline)finish(r,1-r.turn,'Turn time expired.');}
 function view(r,i){const active=r.status==='playing'&&r.turn===i,p=r.players[i];return {version:2,code:r.code,you:i,n:N,status:r.status,match:r.match,round:r.round,turn:r.turn,deadline:r.deadline,serverTime:clock(),winner:r.winner,reason:r.reason,last:r.last,walls:[...r.walls].sort((a,b)=>a-b),traps:[...r.trapOwners].map(([tile,owner])=>({tile,owner})),moves:active?adjacent(p.p).filter(v=>!r.walls.has(v)):[],validTraps:active&&p.traps?Array.from({length:SIZE},(_,v)=>v).filter(v=>canPlace(r.walls,r.players.map(x=>x.p),v)):[],players:r.players.map(({name,p,goal,traps,moves,ready,wins})=>({name,p,goal,traps,moves,ready,wins}))};}
 function room(code){if(typeof code!=='string'||!codePattern.test(code))fail(400,'Invalid room code.');const r=rooms.get(code);if(!r)fail(404,'Room expired or not found.');return r;}
 function auth(r,secret){const i=typeof secret==='string'&&secret.length===48?r.players.findIndex(p=>p.token===secret):-1;if(i<0)fail(401,'Room session expired. Join again.');return i;}
 return function request({method,query,body,secret,ip='unknown'}){
  sweep();const a=body?.action;
  if(method==='POST'&&(a==='create'||a==='join')){limit('lobby:'+ip,30);const name=nameOf(body.name);
   if(a==='create'){if(rooms.size>=maxRooms)fail(503,'All rooms are busy. Try again later.');let code;do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));const r={code,players:[player(name,0)],walls:new Set(),trapOwners:new Map(),status:'waiting',match:0,round:0,turn:0,deadline:null,winner:null,reason:null,last:null,touched:clock()};rooms.set(code,r);return {token:r.players[0].token,state:view(r,0)};}
   const r=room(body.code);if(r.status!=='waiting'||r.players.length!==1)fail(409,'This room is full or has ended.');r.players.push(player(name,1));r.touched=clock();start(r);return {token:r.players[1].token,state:view(r,1)};
  }
  const r=room(method==='GET'?query:body?.code),i=auth(r,secret),p=r.players[i];limit('player:'+secret,120);r.touched=clock();expire(r);
  if(method==='GET')return {state:view(r,i)};
  if(method!=='POST')fail(405,'Method not allowed.');
  if(a==='move'||a==='trap'){
   if(r.status!=='playing'||body.match!==r.match||body.round!==r.round||r.turn!==i)fail(409,'Turn changed. Wait for your turn.');
   if(a==='move'){if(!Number.isInteger(body.to)||!adjacent(p.p).includes(body.to)||r.walls.has(body.to))fail(400,'Choose an adjacent open tile.');p.p=body.to;p.moves++;r.last={type:'move',player:i,tile:body.to};if(p.p===p.goal){finish(r,i,'Reached the opposite corner.');return {state:view(r,i)};}}
   else{if(!p.traps||!canPlace(r.walls,r.players.map(x=>x.p),body.to))fail(400,'Trap must leave both players an open path.');r.walls.add(body.to);r.trapOwners.set(body.to,i);p.traps--;r.last={type:'trap',player:i,tile:body.to};}
   r.round++;r.turn=1-i;r.deadline=Math.min(clock()+30000,r.end);
  }else if(a==='rematch'){if(r.status!=='finished'||r.players.length!==2)fail(409,'Rematch unavailable.');p.ready=true;if(r.players.every(x=>x.ready))start(r);
  }else if(a==='leave'){if(r.status==='waiting'){rooms.delete(r.code);return {left:true};}if(r.status==='playing')finish(r,1-i,'Opponent left the match.');p.token='';r.status='closed';r.reason='Room closed by a player.';return {left:true};
  }else fail(400,'Unknown action.');return {state:view(r,i)};
 };
}
