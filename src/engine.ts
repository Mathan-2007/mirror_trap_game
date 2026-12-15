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
// Versioned seeds keep old shared links, queued submissions and stored results valid.
export function generate(mode:Mode,seed:string):Puzzle{return /^(v2-|daily-v2-)/.test(seed)?generateV2(mode,seed):generateLegacy(mode,seed);}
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
export function randomSeed(){return 'v2-'+Array.from(crypto.getRandomValues(new Uint32Array(2)),v=>v.toString(36)).join('-');}
export function dailySeed(){return 'daily-v2-'+new Date().toISOString().slice(0,10);}
export function parseChallenge(search:string):{mode:Mode;seed:string}|null{const q=new URLSearchParams(search),mode=q.get('mode'),seed=q.get('seed');return mode&&Object.hasOwn(MODES,mode)&&seed&&/^[a-zA-Z0-9-]{1,64}$/.test(seed)?{mode:mode as Mode,seed}:null;}
