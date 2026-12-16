import {V3_BANK} from './engine-v3-bank.ts';
export type Mode = 'easy' | 'medium' | 'hard';
export const MODES = {easy:{n:5, walls:5, hints:3, label:'Easy', description:'Find your rhythm.', time:'1–2 min'}, medium:{n:7,walls:13,hints:2,label:'Medium',description:'Think a few moves ahead.',time:'2–5 min'},hard:{n:10,walls:30,hints:1,label:'Hard',description:'Make every move count.',time:'5+ min'}} as const;
export type Position = {p:number; walls:bigint};
export type Puzzle = {mode:Mode; seed:string; n:number; start:number; goal:number; initial:Position; route:number[]};
export const bit=(i:number)=>1n<<BigInt(i);
export const blocked=(s:Position,i:number)=>(s.walls&bit(i))!==0n;
export const opposite=(n:number,i:number)=>n*n-1-i;
export const neighbors=(n:number,i:number)=>{const r=Math.floor(i/n),c=i%n;return [r>0?i-n:-1,c<n-1?i+1:-1,r<n-1?i+n:-1,c>0?i-1:-1].filter(x=>x>=0)};
export const distance=(n:number,a:number,b:number)=>Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n);
export function step(puzzle:Pick<Puzzle,'n'|'start'|'goal'>,s:Position,to:number):Position|null {
  if(s.p===puzzle.goal||!neighbors(puzzle.n,s.p).includes(to)||blocked(s,to))return null;
  const m=opposite(puzzle.n,to);return {p:to,walls:m===puzzle.start||m===puzzle.goal||m===to?s.walls:s.walls^bit(m)};
}
function rng(seed:string){let h=2166136261;for(const ch of seed){h=Math.imul(h^ch.charCodeAt(0),16777619)}return ()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
function shuffle<T>(a:T[],r:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a;}
function generateLegacy(mode:Mode,seed:string):Puzzle{
  const cfg=MODES[mode],n=cfg.n,start=n*(n-1),goal=n-1,r=rng('mirror-v1:'+mode+':'+seed), base={n,start,goal};
  // Construct a simple route first. A random prefix introduces detours; BFS connects it to the exit.
  for(let attempt=0;attempt<60;attempt++){
    const route=[start];const used=new Set(route);let current=start;
    const prefix= Math.floor(r()*n* (mode==='hard'?1.8:1));
    for(let i=0;i<prefix;i++){const candidates=neighbors(n,current).filter(x=>!used.has(x)&&x!==goal);if(!candidates.length)break;current=candidates[Math.floor(r()*candidates.length)];route.push(current);used.add(current);}
    const queue=[current],parent=new Map<number,number>([[current,-1]]);for(let k=0;k<queue.length&&!parent.has(goal);k++){for(const v of shuffle(neighbors(n,queue[k]),r)){if(!used.has(v)&&!parent.has(v)){parent.set(v,queue[k]);queue.push(v);}}}
    if(!parent.has(goal))continue;const tail:number[]=[];for(let v=goal;v!==current;v=parent.get(v)!)tail.push(v);route.push(...tail.reverse());
    let parity=0n,walls=0n;const constrained=new Set([start,goal]);
    for(const to of route.slice(1)){constrained.add(to);if((parity&bit(to))!==0n)walls|=bit(to);const m=opposite(n,to);if(m!==start&&m!==goal&&m!==to)parity^=bit(m);}
    let count=Array.from({length:n*n},(_,i)=>i).filter(i=>(walls&bit(i))!==0n).length;
    if(count>cfg.walls)continue;
    for(const i of shuffle(Array.from({length:n*n},(_,i)=>i).filter(i=>!constrained.has(i)),r)){if(count>=cfg.walls)break;walls|=bit(i);count++;}
    if(count!==cfg.walls)continue;
    const puzzle={...base,mode,seed,initial:{p:start,walls},route};let s:Position|null=puzzle.initial;for(const to of route.slice(1)){s=s&&step(puzzle,s,to);if(!s)break;}if(s?.p===goal)return puzzle;
  }
  // Guaranteed fallback: a shortest route along two edges, with deterministically placed non-route walls.
  const route=[start];for(let p=start;p>0;p-=n)route.push(p-n);for(let p=1;p<=goal;p++)route.push(p);let walls=0n;for(const i of shuffle(Array.from({length:n*n},(_,i)=>i).filter(i=>!route.includes(i)),r).slice(0,cfg.walls))walls|=bit(i);return {...base,mode,seed,initial:{p:start,walls},route};
}
// Minimum number of initially blocked cells on ANY geometric start-to-exit path.
// Every legal solution must open at least this many distinct original walls.
export function requiredOpenings(p:Puzzle):number {
 const size=p.n*p.n, costs=Array<number>(size).fill(Infinity), done=new Set<number>();costs[p.start]=0;
 for(let k=0;k<size;k++){let u=-1;for(let i=0;i<size;i++)if(!done.has(i)&&(u<0||costs[i]<costs[u]))u=i;
  if(u<0||costs[u]===Infinity)break;if(u===p.goal)return costs[u];done.add(u);
  for(const v of neighbors(p.n,u))costs[v]=Math.min(costs[v],costs[u]+Number(blocked(p.initial,v)));
 }return costs[p.goal];
}
// Enumerate only distance-decreasing legal moves. If none reaches the exit,
// every solution must include a detour. Maximum depth is 18 on a 10x10 board.
export function hasDirectSolution(p:Puzzle):boolean {
 const seen=new Set<string>();
 function visit(s:Position):boolean{if(s.p===p.goal)return true;const k=`${s.p}:${s.walls}`;if(seen.has(k))return false;seen.add(k);
  for(const to of neighbors(p.n,s.p)){if(distance(p.n,to,p.goal)>=distance(p.n,s.p,p.goal))continue;const next=step(p,s,to);if(next&&visit(next))return true;}return false;}
 return visit(p.initial);
}
export const minimumOpenings={easy:0,medium:1,hard:2} as const;
function fromRoute(mode:Mode,seed:string,route:number[],mandatory:number[],r:()=>number):Puzzle|null{
 const {n,walls:budget}=MODES[mode],start=n*(n-1),goal=n-1,base={n,start,goal};
 let parity=0n,walls=0n;const constrained=new Set([start,goal]);
 for(const to of route.slice(1)){if(constrained.has(to)&&to!==goal)return null;constrained.add(to);if(parity&bit(to))walls|=bit(to);const m=opposite(n,to);if(m!==start&&m!==goal&&m!==to)parity^=bit(m);}
 for(const i of mandatory){if(constrained.has(i)&&!(walls&bit(i)))return null;walls|=bit(i);}
 let count=Array.from({length:n*n},(_,i)=>i).filter(i=>(walls&bit(i))!==0n).length;if(count>budget)return null;
 for(const i of shuffle(Array.from({length:n*n},(_,i)=>i).filter(i=>!constrained.has(i)&&!(walls&bit(i))),r)){if(count>=budget)break;walls|=bit(i);count++;}
 if(count!==budget)return null;
 const p:Puzzle={...base,mode,seed,initial:{p:start,walls},route};let state=p.initial;
 for(const to of route.slice(1)){const next=step(p,state,to);if(!next)return null;state=next;}
 return state.p===goal?p:null;
}
// Visit the reflected side of a solid barrier before crossing it. Rotate the
// barrier orientation by reflecting across the anti-diagonal (endpoints fixed).
function gateCandidate(mode: 'medium'|'hard',seed:string,r:()=>number,c:number,rows:number[],transpose:boolean):Puzzle|null{
 const n=MODES[mode].n,pivot=Math.floor(n/2),mc=n-1-c;
 const route=[n*(n-1)];let row=n-1,col=0;
 const walk=(rr:number,cc:number)=>{while(row!==rr||col!==cc){if(row!==rr)row+=Math.sign(rr-row);else col+=Math.sign(cc-col);route.push(row*n+col);}};
 walk(n-1,mc);walk(pivot,mc);walk(pivot,c);walk(0,c);walk(0,n-1);
 const transform=(i:number)=>transpose?(n-1-i%n)*n+n-1-Math.floor(i/n):i;
 return fromRoute(mode,seed,route.map(transform),rows.flatMap(rr=>Array.from({length:n},(_,cc)=>transform(rr*n+cc))),r);
}
function generateV2(mode:Mode,seed:string):Puzzle{
 const r=rng('mirror-v2:'+mode+':'+seed),n=MODES[mode].n;
 if(mode==='easy'){
  for(let i=0;i<24;i++){const p=generateLegacy(mode,seed+'-easy-'+i);if(p.route.length===2*n-1&&requiredOpenings(p)===0)return {...p,seed};}
  // A monotone edge path is a deterministic easy fallback with no required openings.
  const route=[n*(n-1)];for(let i=n*(n-2);i>=0;i-=n)route.push(i);for(let i=1;i<n;i++)route.push(i);
  const p=fromRoute(mode,seed,route,[],r);if(p)return p;
 }else{
  const rows=Array.from({length:Math.floor(n/2)-1},(_,i)=>i+1);
  const acceptable=(p:Puzzle|null):p is Puzzle=>!!p&&(mode==='medium'?requiredOpenings(p)===1&&hasDirectSolution(p):requiredOpenings(p)>=2&&!hasDirectSolution(p));
  for(let i=0;i<64;i++){
   const c=Math.floor(r()*n),selected=shuffle([...rows],r).slice(0,minimumOpenings[mode]);
   const p=gateCandidate(mode,seed,r,c,selected,r()<.5);
   if(acceptable(p))return p;
  }
  // A deterministic bounded fallback family; keep the original seed in returned puzzles.
  const fallback=rng('mirror-v2-verified-fallback:'+mode);
  for(let i=0;i<256;i++){const c=Math.floor(fallback()*n),selected=shuffle([...rows],fallback).slice(0,minimumOpenings[mode]);
   const p=gateCandidate(mode,seed,fallback,c,selected,fallback()<.5);if(acceptable(p))return p;
  }
 }
 throw new Error('Unable to construct a verified puzzle');
}
// V3: exact, bounded A* over (player, dynamic wall mask), not a static maze.
// Manhattan distance is admissible and consistent even when a move flips a wall.
// A budget exhaustion is explicitly different from proving no solution exists.
export type SolveResult={status:'solved';route:number[];expanded:number}|{status:'none'|'limit';expanded:number};
export function solveV3(p:Puzzle,maxMoves:number,limit=12000,avoidOriginalWalls=false):SolveResult {
 if(!Number.isInteger(maxMoves)||maxMoves<0||maxMoves>100)throw new Error('Invalid solver move bound');
 type Node={s:Position;g:number;parent:Node|null};
 const buckets:Node[][]=Array.from({length:maxMoves+1},()=>[]),n=p.n,goal=p.goal;
 const stateKey=(s:Position)=>s.walls*BigInt(n*n)+BigInt(s.p);
 const startH=distance(n,p.start,goal);if(startH>maxMoves)return {status:'none',expanded:0};
 const seen=new Map<bigint,number>([[stateKey(p.initial),0]]);
 buckets[startH].push({s:p.initial,g:0,parent:null});let expanded=0;
 for(let f=startH;f<=maxMoves;f++)while(buckets[f].length){
  const x=buckets[f].pop()!;if(x.g!==seen.get(stateKey(x.s)))continue;
  if(x.s.p===goal){const route:number[]=[];for(let t:Node|null=x;t;t=t.parent)route.push(t.s.p);return {status:'solved',route:route.reverse(),expanded};}
  if(expanded>=limit)return {status:'limit',expanded};expanded++;
  for(const to of neighbors(n,x.s.p)){
   if(avoidOriginalWalls&&blocked(p.initial,to))continue;
   const s=step(p,x.s,to);if(!s)continue;
   const g=x.g+1,h=g+distance(n,to,goal),k=stateKey(s);
   if(h>maxMoves||(seen.get(k)??Infinity)<=g)continue;
   seen.set(k,g);buckets[h].push({s,g,parent:x});
  }
 }
 return {status:'none',expanded};
}
export const V3_RULES={easy:{min:8,max:8,streak:2,quadrants:2,interior:1,turns:2,openings:0,far:0},medium:{min:12,max:16,streak:3,quadrants:4,interior:5,turns:3,openings:1,far:3},hard:{min:20,max:26,streak:4,quadrants:4,interior:12,turns:5,openings:2,far:5}} as const;
export function v3Shape(p:Puzzle):boolean{
 const n=p.n,cfg=V3_RULES[p.mode],wall=(i:number)=>blocked(p.initial,i);
 if(wall(p.start)||wall(p.goal)||neighbors(n,p.start).every(wall)||neighbors(n,p.goal).every(wall))return false;
 let inner=0,count=0;const quadrants=new Set<number>();
 for(let i=0;i<n*n;i++)if(wall(i)){count++;const r=Math.floor(i/n),c=i%n;quadrants.add(2*Number(r>=n/2)+Number(c>=n/2));if(r>0&&c>0&&r<n-1&&c<n-1)inner++;}
 if(count!==MODES[p.mode].walls||quadrants.size<cfg.quadrants||inner<cfg.interior)return false;
 for(let r=0;r<n;r++)for(let axis=0;axis<2;axis++){let streak=0;for(let c=0;c<n;c++){streak=wall(axis?c*n+r:r*n+c)?streak+1:0;if(streak>cfg.streak)return false;}}
 return true;
}
export function v3RouteQuality(p:Puzzle,route:number[]):boolean{
 const cfg=V3_RULES[p.mode],moves=route.length-1;
 if(moves<cfg.min||moves>cfg.max)return false;
 let turns=0;for(let i=2;i<route.length;i++)if(route[i]-route[i-1]!==route[i-1]-route[i-2])turns++;
 if(turns<cfg.turns)return false;
 const openings=new Set(route.filter(i=>blocked(p.initial,i)));
 if(p.mode==='easy')return openings.size===0;
 return openings.size>=cfg.openings&&[...openings].some(i=>distance(p.n,i,p.goal)>=cfg.far);
}
// Only accept an exact shortest route. For medium/hard also prove that no route
// of that length or shorter can avoid all initially blocked cells.
export function certifyV3(p:Puzzle,limit=12000):Puzzle|null{
 if(!v3Shape(p))return null;
 const cfg=V3_RULES[p.mode],solved=solveV3(p,cfg.max,limit);
 if(solved.status!=='solved'||!v3RouteQuality(p,solved.route))return null;
 if(p.mode!=='easy'&&solveV3(p,solved.route.length-1,limit,true).status!=='none')return null;
 return {...p,route:solved.route};
}
function generateV3(mode:Mode,seed:string):Puzzle{
 const r=rng('mirror-v3:'+mode+':'+seed),{n}=MODES[mode],start=n*(n-1),goal=n-1;
 const pool=V3_BANK[mode],entry=pool[Math.floor(r()*pool.length)];
 // The anti-diagonal is a true symmetry of the mirror rules and keeps both endpoints fixed.
 // On odd boards avoid it: it can change quadrant membership at the center line.
 const transform=n%2===0&&r()<.5?(i:number)=>(n-1-i%n)*n+n-1-Math.floor(i/n):(i:number)=>i;
 let walls=0n;const raw=BigInt('0x'+entry[0]);for(let i=0;i<n*n;i++)if(raw&bit(i))walls|=bit(transform(i));
 const fallback:Puzzle={mode,seed,n,start,goal,initial:{p:start,walls},route:entry[1].map(transform)};
 // Make new irregular layouts by swapping wall/open cells. Bounded exact solving
 // rejects shortcuts, invalid shapes, impossible puzzles and unproven candidates.
 // No full-row barriers and no deterministic placement near the finish.
 for(let attempt=0;attempt<3;attempt++){
  let mask=walls;const swaps=1+Math.floor(r()*3);
  for(let j=0;j<swaps;j++){
   const solid:number[]=[],empty:number[]=[];for(let i=0;i<n*n;i++)if(i!==start&&i!==goal){(mask&bit(i)?solid:empty).push(i);}
   mask^=bit(solid[Math.floor(r()*solid.length)])|bit(empty[Math.floor(r()*empty.length)]);
  }
  if(mask===walls)continue;
  const candidate={...fallback,initial:{p:start,walls:mask},route:[]};
  const accepted=certifyV3(candidate,6000);if(accepted)return accepted;
 }
 // Pre-certified pool guarantees a valid board even if all mutations fail.
 return fallback;
}

// Versioned seeds keep old shared links, queued submissions and stored results valid.
export function generate(mode:Mode,seed:string):Puzzle{return /^(v3-|daily-v3-)/.test(seed)?generateV3(mode,seed):/^(v2-|daily-v2-)/.test(seed)?generateV2(mode,seed):generateLegacy(mode,seed);}
export function shouldGenerateDifficulty(current:Mode,selected:Mode,daily:boolean){return current!==selected||!daily;}
const key=(s:Position)=>`${s.p}:${s.walls.toString(36)}`;
export function routeHint(p:Puzzle,s:Position):number|null{let cur=p.initial;for(const to of p.route.slice(1)){if(key(cur)===key(s))return to;const next=step(p,cur,to);if(!next)return null;cur=next;}return null;}
// Bounded best-first search, used only when the player has departed from the known solution.
export function findHint(p:Puzzle,s:Position,limit=12000):number|null{
 const known=routeHint(p,s);if(known!==null)return known;
 type Node={s:Position;first:number;g:number;f:number};const heap:Node[]=[];
 const push=(v:Node)=>{let i=heap.length;heap.push(v);while(i>0){const j=(i-1)>>1;if(heap[j].f<=v.f)break;heap[i]=heap[j];i=j;}heap[i]=v;};
 const pop=()=>{const top=heap[0],v=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=v.f)break;heap[i]=heap[j];i=j;}heap[i]=v;}return top;};
 const seen=new Map<string,number>([[key(s),0]]);push({s,first:-1,g:0,f:distance(p.n,s.p,p.goal)});
 for(let i=0;i<limit&&heap.length;i++){const node=pop();if(node.s.p===p.goal)return node.first<0?null:node.first;if(node.g>(seen.get(key(node.s))??Infinity))continue;for(const to of neighbors(p.n,node.s.p)){const next=step(p,node.s,to);if(!next)continue;const g=node.g+1,k=key(next);if((seen.get(k)??Infinity)<=g)continue;seen.set(k,g);push({s:next,first:node.first<0?to:node.first,g,f:g+distance(p.n,to,p.goal)*2});}}
 return null;
}
export function randomSeed(){return 'v3-'+Array.from(crypto.getRandomValues(new Uint32Array(2)),v=>v.toString(36)).join('-');}
export function dailySeed(){const date=new Date().toISOString().slice(0,10);return (date<'2026-12-17'?'daily-v2-':'daily-v3-')+date;}
export function parseChallenge(search:string):{mode:Mode;seed:string}|null{const q=new URLSearchParams(search),mode=q.get('mode'),seed=q.get('seed');return mode&&Object.hasOwn(MODES,mode)&&seed&&/^[a-zA-Z0-9-]{1,64}$/.test(seed)?{mode:mode as Mode,seed}:null;}
