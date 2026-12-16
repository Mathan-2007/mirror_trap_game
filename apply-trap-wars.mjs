import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const files=['src/App.tsx','server/http.mjs'];
for(const p of [...files,'src/TrapWars.tsx','server/trap-wars.mjs'])if(!existsSync(p))throw new Error('Run from existing Mirror Trap project root: missing '+p);
let [app,http]=files.map(p=>readFileSync(p,'utf8'));
if(app.includes("import TrapWars from './TrapWars.tsx';")||http.includes("import { createTrapWars } from './trap-wars.mjs';")){if(app.includes("import TrapWars from './TrapWars.tsx';")&&http.includes("import { createTrapWars } from './trap-wars.mjs';")){console.log('Trap Wars already integrated.');process.exit(0);}throw new Error('Partial integration found; inspect git diff before retrying.');}
function replace(s,old,next){if(s.split(old).length!==2)throw new Error('Unexpected source structure: '+old.slice(0,100));return s.replace(old,next);}
app=replace(app,"import PartnerAds from './PartnerAds.tsx';","import PartnerAds from './PartnerAds.tsx';\nimport TrapWars from './TrapWars.tsx';");
app=replace(app,'type State={server:','type State={war:boolean;server:');
app=replace(app,"this.state={server:null,syncStatus:","this.state={war:new URLSearchParams(location.search).has('war'),server:null,syncStatus:");
app=replace(app,"if(!document.hidden&&this.state.panel==='game'&&!this.state.welcome)","if(!document.hidden&&!this.state.war&&this.state.panel==='game'&&!this.state.welcome)");
app=replace(app,"key=(e:KeyboardEvent)=>{if(this.state.panel", "key=(e:KeyboardEvent)=>{if(this.state.war||this.state.panel");
app=replace(app,'render(){const {run,mode,best,theme,','render(){const {war,run,mode,best,theme,');
const header='<header className="top"><div className="mode-tabs"><button className={daily?\'active\':\'\'} onClick={()=>{if(!daily)this.start(mode,true);else this.panel(\'game\');}}><Icon name="calendar" size={18}/> Daily</button><button className={!daily?\'active\':\'\'} onClick={()=>{if(daily)this.start(mode,false);else this.panel(\'game\');}}><span className="infinity">∞</span> Unlimited</button></div></header>';
app=replace(app,header,`<header className="top"><div className="mode-tabs"><button className={!war&&daily?'active':''} onClick={()=>{this.exitWar();if(!daily)this.start(mode,true);else this.panel('game');}}><Icon name="calendar" size={18}/> Daily</button><button className={!war&&!daily?'active':''} onClick={()=>{this.exitWar();if(daily)this.start(mode,false);else this.panel('game');}}><span className="infinity">∞</span> Unlimited</button><button className={'tw-tab '+(war?'active':'')} onClick={()=>this.setState({war:true})}>⚔ Trap Wars</button></div></header>`);
app=replace(app,' render(){const {war,',' exitWar=()=>{if(!this.state.war)return;const u=new URL(location.href);u.searchParams.delete(\'war\');history.replaceState(null,\'\',u);this.setState({war:false});};\n render(){const {war,');
app=replace(app,' <main className="game-shell"><nav',' {war?<TrapWars/>:<main className="game-shell"><nav');
app=replace(app,' </main><PartnerAds completedId={run.won?run.runId:null}/>',' </main>}<PartnerAds completedId={!war&&run.won?run.runId:null}/>');
app=replace(app,"onClick={()=>{this.panel('help');window.scrollTo({top:0,behavior:'auto'});}}","onClick={()=>{this.exitWar();this.panel('help');window.scrollTo({top:0,behavior:'auto'});}}");
http=replace(http,"import { ApiError } from './store.mjs';","import { ApiError } from './store.mjs';\nimport { createTrapWars } from './trap-wars.mjs';");
http=replace(http,'const buckets=new Map();return async(req,res)=>','const buckets=new Map(),war=createTrapWars();return async(req,res)=>');
http=replace(http," if(u.pathname.startsWith('/api/')){",` if(u.pathname==='/api/trap-wars'){
  if(!['GET','POST'].includes(method))throw new ApiError(405,'Method not allowed');
  if(method==='POST'&&req.headers.origin){const expected=origin||\`\${secure?'https':'http'}://\${req.headers.host}\`;if(req.headers.origin!==expected)throw new ApiError(403,'Cross-origin request rejected');}
  const payload=method==='POST'?await body(req):undefined;
  const secret=/^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization||'')?.[1];
  try{return json(res,200,war({method,query:u.searchParams.get('code'),body:payload,secret,ip:req.socket.remoteAddress||'unknown'}));}
  catch(e){if(e.status)throw new ApiError(e.status,e.message);throw e;}
 }
 if(u.pathname.startsWith('/api/')){`);
for(const [p,s] of [[files[0],app],[files[1],http]])writeFileSync(p,s);
console.log('Trap Wars integrated into the existing app and HTTP server.');
