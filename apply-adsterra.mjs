import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
// Run from the Mirror Trap project root after extracting this update.
const serverPath=resolve('server/http.mjs'), privacyPath=resolve('public/privacy.html');
let server=readFileSync(serverPath,'utf8'), privacy=readFileSync(privacyPath,'utf8');
const anchor=" if(extname(path)==='.html'&&bytes.includes(";
const guard="const adFramePaths = ['desktop.html','mobile.html','native.html']";
if(!server.includes(guard)){
 if(server.split(anchor).length!==2)throw new Error('Unexpected HTTP handler version. No edits made. Ask Codex to apply this patch while preserving existing CSP.');
 server=server.replace(anchor,` // Allow framing only for the three isolated ad documents.
 const adFramePaths = ['desktop.html','mobile.html','native.html'].map(name=>resolve(dist,'partner-ads',name));
 if(adFramePaths.includes(path)){
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Content-Security-Policy',"sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src https: data:; script-src https: 'unsafe-inline'; style-src https: 'unsafe-inline'; img-src https: data: blob:; frame-src https:; connect-src https:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'");
  res.setHeader('X-Robots-Tag','noindex, nofollow');
 }
 else if(extname(path)==='.html'&&bytes.includes(`);
}
const privacyMarker='<h2>Adsterra advertising</h2>';
if(!privacy.includes(privacyMarker)){
 const anchor='<a class="play" href="index.html">';
 if(privacy.split(anchor).length!==2)throw new Error('Unexpected privacy policy version. No edits made.');
 privacy=privacy.replace(anchor,`${privacyMarker}<p>If you choose Allow partner ads on the game page, isolated advertising frames load third-party advertising from Adsterra. Its services may process your IP address, device and browser information, ad interactions, and cookies or similar technologies. You can withdraw this choice using Partner ad preferences on the game page. This setting controls Adsterra ads only, not Google advertising. For more information see <a href="https://adsterra.com/privacy-policy/">Adsterra’s privacy policy</a>.</p>${anchor}`);
}
writeFileSync(serverPath,server);writeFileSync(privacyPath,privacy);
console.log('Ad frame security headers and privacy notice updated. Existing Google setup preserved.');
