import { mkdirSync } from 'node:fs';
import { dirname,resolve } from 'node:path';
import { openStore } from './store.mjs';
import { handler,nativeServer } from './http.mjs';
const path=resolve(process.env.DB_PATH||'data/mirror-trap.sqlite');mkdirSync(dirname(path),{recursive:true});const store=openStore(path);const options={secure:process.env.COOKIE_SECURE==='true',origin:process.env.PUBLIC_ORIGIN||'',adminToken:process.env.ADMIN_TOKEN||''};const port=Number(process.env.PORT||4000);let server;
if(process.argv.includes('--native')){server=nativeServer(store,options).listen(port,'0.0.0.0',()=>console.log(`Mirror Trap API on :${port} (native HTTP)`));}else{const {default:express}=await import('express');const app=express();app.disable('x-powered-by');app.use(handler(store,options));server=app.listen(port,'0.0.0.0',()=>console.log(`Mirror Trap on :${port}`));}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{store.db.close();process.exit(0);}));
