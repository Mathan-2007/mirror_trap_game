/// <reference types="vite/client" />
import React from 'react';
import './partner-ads.css';
const KEY='mt-partner-ads-choice-v1';
type Choice='allow'|'decline'|null;
function savedChoice():Choice{try{const value=localStorage.getItem(KEY);return value==='allow'||value==='decline'?value:null;}catch{return null;}}
function useAdSize(){const query=()=>window.matchMedia('(min-width: 780px)').matches;const [wide,setWide]=React.useState(query);React.useEffect(()=>{const m=window.matchMedia('(min-width: 780px)');const update=()=>setWide(m.matches);m.addEventListener('change',update);update();return()=>m.removeEventListener('change',update);},[]);return wide;}
function Frame({kind,width,height}:{kind:'desktop'|'mobile'|'native';width:number;height:number}){return <iframe title={`${kind} advertisement`} src={`/partner-ads/${kind}.html`} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" loading="lazy" width={width} height={height} referrerPolicy="strict-origin-when-cross-origin"/>;}
export default function PartnerAds(){const [choice,setChoice]=React.useState<Choice>(savedChoice);const [settings,setSettings]=React.useState(false);const wide=useAdSize();const enabled=import.meta.env.PROD&&window.location.hostname==='mirror-trap.onrender.com';const change=(value:Choice)=>{try{if(value===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,value);}catch{}setChoice(value);setSettings(false);};if(!enabled)return null;return <section className="partner-ads" aria-label="Partner advertising">
 {choice==='allow'&&<><div className="partner-ads-placement"><span className="partner-ads-label">Advertisement</span>{wide?<Frame key="desktop" kind="desktop" width={728} height={90}/>:<Frame key="mobile" kind="mobile" width={320} height={50}/>}</div>{wide&&<div className="partner-ads-placement"><span className="partner-ads-label">Advertisement</span><Frame kind="native" width={728} height={220}/></div>}</>}
 {(choice===null||settings)&&<div className="partner-ads-choice"><p>Allow ads from Adsterra to support this free game? The ad provider may process device information and use cookies. <a href="/privacy.html">Privacy policy</a>.</p><div><button type="button" onClick={()=>change('allow')}>Allow partner ads</button><button type="button" onClick={()=>change('decline')}>No thanks</button></div></div>}
 {choice!==null&&!settings&&<button className="partner-ads-settings" type="button" onClick={()=>setSettings(true)}>Partner ad preferences</button>}
 </section>;}
