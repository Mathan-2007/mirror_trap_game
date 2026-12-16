import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { ApiError } from './store.mjs';
import { createTrapWars } from './trap-wars.mjs';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.txt':'text/plain; charset=utf-8','.woff2':'font/woff2'};
const json=(res,status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
async function body(req){if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new ApiError(415,'Expected JSON');let size=0;const parts=[];for await(const chunk of req){size+=chunk.length;if(size>32768)throw new ApiError(413,'Body too large');parts.push(chunk);}try{return JSON.parse(Buffer.concat(parts).toString());}catch{throw new ApiError(400,'Malformed JSON');}}
export function handler(store,{dist=resolve('dist'),secure=false,origin='',adminToken=''}={}){const buckets=new Map(),war=createTrapWars();return async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");try{
 const u=new URL(req.url,'http://localhost');const method=req.method;
 if(u.pathname==='/api/health'&&method==='GET'){if(store.health)await store.health();return json(res,200,{ok:true});}
 if(u.pathname==='/api/trap-wars'){
  if(!['GET','POST'].includes(method))throw new ApiError(405,'Method not allowed');
  if(method==='POST'&&req.headers.origin){const expected=origin||`${secure?'https':'http'}://${req.headers.host}`;if(req.headers.origin!==expected)throw new ApiError(403,'Cross-origin request rejected');}
  const payload=method==='POST'?await body(req):undefined;
  const secret=/^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization||'')?.[1];
  try{return json(res,200,war({method,query:u.searchParams.get('code'),body:payload,secret,ip:req.socket.remoteAddress||'unknown'}));}
  catch(e){if(e.status)throw new ApiError(e.status,e.message);throw e;}
 }
 if(u.pathname.startsWith('/api/')){
  const now=Date.now(),ip=req.socket.remoteAddress||'unknown';if(buckets.size>5000){for(const [k,v] of buckets)if(v.until<now)buckets.delete(k);if(buckets.size>5000)buckets.clear();}let bucket=buckets.get(ip);if(!bucket||bucket.until<now){bucket={until:now+60000,n:0};buckets.set(ip,bucket);}if(++bucket.n>240)throw new ApiError(429,'Try again in a minute');
  if(!['GET','POST','DELETE'].includes(method))throw new ApiError(405,'Method not allowed');
  if(method!=='GET'&&req.headers.origin){const expected=origin||`${secure?'https':'http'}://${req.headers.host}`;if(req.headers.origin!==expected)throw new ApiError(403,'Cross-origin request rejected');}
  if(u.pathname==='/api/admin/overview'&&method==='GET'){if(!adminToken)throw new ApiError(404,'Not found');const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+adminToken);if(a.length!==b.length||!timingSafeEqual(a,b))throw new ApiError(401,'Unauthorized');return json(res,200,await store.overview());}
  if(!['/api/stats','/api/results','/api/player'].includes(u.pathname))throw new ApiError(404,'Not found');
  const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('mt_session='))?.slice(11);const p=await store.player(cookie);const flags=`Path=/; HttpOnly; SameSite=Lax${secure?'; Secure':''}`;if(p.token)res.setHeader('Set-Cookie',`mt_session=${p.token}; ${flags}; Max-Age=31536000`);
  if(u.pathname==='/api/stats'&&method==='GET')return json(res,200,await store.stats(p.id));
  if(u.pathname==='/api/results'&&method==='POST')return json(res,200,await store.complete(p.id,await body(req)));
  if(u.pathname==='/api/player'&&method==='DELETE'){await store.remove(p.id);res.setHeader('Set-Cookie',`mt_session=; ${flags}; Max-Age=0`);return json(res,200,{deleted:true});}
  throw new ApiError(405,'Method not allowed');
 }
 if(!['GET','HEAD'].includes(method))throw new ApiError(405,'Method not allowed');
 let path=resolve(dist,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!path.startsWith(resolve(dist)+sep))throw new ApiError(404,'Not found');try{if(!(await stat(path)).isFile())throw new Error();}catch{throw new ApiError(404,'Not found. Build the React frontend first.');}let bytes=await readFile(path);
 if(extname(path)==='.html'&&bytes.includes('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=')){
  const nonce=randomBytes(24).toString('base64');
  bytes=Buffer.from(bytes.toString('utf8').replace(/<script\b/g,`<script nonce="${nonce}"`));
  // Google's supported strict CSP allows the trusted loader's dynamic scripts.
  res.setHeader('Content-Security-Policy',`object-src 'none'; script-src 'nonce-${nonce}' 'unsafe-inline' 'unsafe-eval' 'strict-dynamic' https: http:; base-uri 'none'; frame-ancestors 'none'`);
 }
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':u.pathname.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'});res.end(method==='HEAD'?undefined:bytes);
 }catch(e){if(res.headersSent){res.end();return;}if(!(e instanceof ApiError))console.error(e);json(res,e.status||500,{error:e.status?e.message:'Internal server error'});}};}
export const nativeServer=(store,options)=>createServer(handler(store,options));
