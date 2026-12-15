import {readFileSync,writeFileSync} from 'node:fs';
const appPath='src/App.tsx', serverPath='server/http.mjs';
let app=readFileSync(appPath,'utf8'),server=readFileSync(serverPath,'utf8');
const oldApp='<PartnerAds/>', newApp='<PartnerAds completedId={run.won?run.runId:null}/>';
const oldServer="['desktop.html','mobile.html','native.html']",newServer="['desktop.html','mobile.html','native.html','left.html','right.html']";
function patch(s,a,b){if(s.includes(b))return s;if(s.split(a).length!==2)throw Error('Unexpected source version; no patch applied. Ask Codex to merge the update.');return s.replace(a,b);}
app=patch(app,oldApp,newApp);server=patch(server,oldServer,newServer);
writeFileSync(appPath,app);writeFileSync(serverPath,server);console.log('Ad layout hook and side-frame allowlist updated. Existing security policy preserved.');
