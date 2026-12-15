/// <reference types="vite/client" />
import React from 'react';
import './partner-ads.css';
import { adUnits, canLoadAd, type AdUnit } from './partner-ad-units.ts';
import { mountPartnerAd } from './partner-ad-loader.ts';
const KEY='mt-partner-ads-choice-v2';
type Choice='allow'|'decline'|null;
const live=()=>import.meta.env.PROD&&window.location.hostname==='mirror-trap.onrender.com';
const approved=import.meta.env.VITE_ADSTERRA_ENABLED!=='false';
const sides=import.meta.env.VITE_ADSTERRA_SIDES_ENABLED==='true';
function savedChoice():Choice{try{const v=localStorage.getItem(KEY);return v==='allow'||v==='decline'?v:localStorage.getItem('mt-partner-ads-choice-v1')==='decline'?'decline':null;}catch{return null;}}
function useMedia(query:string){const [matches,setMatches]=React.useState(()=>window.matchMedia(query).matches);React.useEffect(()=>{const m=window.matchMedia(query);const update=()=>setMatches(m.matches);m.addEventListener('change',update);update();return()=>m.removeEventListener('change',update);},[query]);return matches;}
function Banner({unit}:{unit:AdUnit}){
 const host=React.useRef<HTMLDivElement>(null);const [visible,setVisible]=React.useState(false);
 React.useEffect(()=>{setVisible(false);if(!host.current)return;return mountPartnerAd(host.current,unit,setVisible);},[unit]);
 return <div className={`partner-ads-placement ${visible?'is-visible':'is-pending'}`} style={{width:unit.width,maxWidth:'100%'}}>
  {visible&&<span className="partner-ads-label">Advertisement</span>}
  <div ref={host} className="partner-ads-content"/>
 </div>;
}
type Placement={type:'next';name:string;adBreakDone?:(info:{breakStatus:string})=>void};
type AdWindow=Window&{adsbygoogle?:unknown[];adBreak?:(p:Placement)=>void;adConfig?:(o:unknown)=>void};
function useCompletionAd(completedId:string|null){const previous=React.useRef(completedId);const lastRequest=React.useRef(-Infinity);const seen=React.useRef(new Set<string>());const enabled=import.meta.env.VITE_H5_ADS_ENABLED==='true';
 React.useEffect(()=>{if(!enabled||!live())return;const w=window as AdWindow;w.adsbygoogle=w.adsbygoogle||[];if(!w.adBreak)w.adBreak=(p)=>{w.adsbygoogle!.push(p);};if(!w.adConfig){w.adConfig=(o)=>{w.adsbygoogle!.push(o);};w.adConfig({preloadAdBreaks:'on'});}},[enabled]);
 React.useEffect(()=>{const prior=previous.current;previous.current=completedId;if(!enabled||!live()||!completedId||prior===completedId||seen.current.has(completedId))return;seen.current.add(completedId);const now=Date.now();if(now-lastRequest.current<120000)return;const w=window as AdWindow;if(typeof w.adBreak!=='function')return;lastRequest.current=now;try{w.adBreak({type:'next',name:'puzzle-completed',adBreakDone:({breakStatus})=>console.info('Mirror Trap game ad:',breakStatus)});}catch(e){console.warn('Game ad unavailable',e);}},[completedId,enabled]);}
export default function PartnerAds({completedId=null}:{completedId?:string|null}){const [choice,setChoice]=React.useState<Choice>(savedChoice);const [settings,setSettings]=React.useState(false);const [withdrawn,setWithdrawn]=React.useState(false);const desktop=useMedia('(min-width: 780px)');const mobileFits=useMedia('(min-width: 320px)');const railFits=useMedia('(min-width: 1120px)');useCompletionAd(completedId);
 const change=(v:Choice)=>{if(choice==='allow'&&v!=='allow')setWithdrawn(true);try{if(v===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,v);}catch{}setChoice(v);setSettings(false);};
 if(!live()||!approved)return null;
 const bottom=desktop?adUnits.desktop:mobileFits?adUnits.mobile:null;
 const available=Object.values(adUnits).some(canLoadAd);
 return <section className="partner-ads" aria-label="Partner advertising">
 {choice==='allow'&&!withdrawn&&<>{canLoadAd(bottom)&&<Banner key={bottom.key} unit={bottom}/>} {sides&&railFits&&<>{canLoadAd(adUnits.left)&&<aside className="partner-rail partner-rail-left"><Banner unit={adUnits.left}/></aside>}{canLoadAd(adUnits.right)&&<aside className="partner-rail partner-rail-right"><Banner unit={adUnits.right}/></aside>}</>}</>}
 {((choice===null&&available)||settings)&&<div className="partner-ads-choice"><p>Allow ads from Adsterra to support this free game? The ad provider may process device information and use cookies. <a href="/privacy.html">Privacy policy</a>.</p><div><button type="button" onClick={()=>change('allow')}>Allow partner ads</button><button type="button" onClick={()=>change('decline')}>No thanks</button></div></div>}
 {withdrawn&&<p className="partner-ads-notice">Partner ads are disabled. Reload when you finish this puzzle to stop scripts already loaded by the provider. <button type="button" onClick={()=>window.location.reload()}>Reload now</button></p>}
 {choice!==null&&!settings&&<button className="partner-ads-settings" type="button" onClick={()=>setSettings(true)}>Partner ad preferences</button>}
 </section>;}
