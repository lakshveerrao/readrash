/* ReadRash engine — voice-powered pseudo-3D bike racing. One file, no dependencies. */
(function(){
"use strict";

/* ================= shared data ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const IN_VIEWER = !!(window.claude && typeof window.claude.use === "function");
const VOICE_OK = !!SR && !IN_VIEWER;
// Fast voice (beta) runs the recogniser inside the page: needs a mic, WebAssembly and workers (iPhone and Firefox included)
const FAST_OK = !IN_VIEWER && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly && window.Worker && (window.AudioContext || window.webkitAudioContext));

const LEAGUES = {
  little: { name:"Little riders", paces:[20,24,28], demo:34, blurb:"Picture words, ages 4 to 6" },
  rookie: { name:"Rookie", paces:[34,42,50],  demo:70,  blurb:"Short words, friendly rivals" },
  pro:    { name:"Pro",    paces:[60,72,84],  demo:106, blurb:"Longer lines, faster riders" },
  legend: { name:"Legend", paces:[90,104,118],demo:140, blurb:"Big words, no mercy" }
};

const RACES = [
  { t:"Harbour Run", bridge:false,
    rookie:"The sun is up. The sea is blue. A small boat goes out to fish. The man in the boat waves at me. I wave back and ride on.",
    pro:"Every morning, the fishing boats leave the harbour before sunrise. By noon they return with silver fish, and the whole beach becomes a busy market full of shouting sellers and hungry seagulls.",
    legend:"The Konkan coastline stretches for hundreds of kilometres, where rocky cliffs give way to quiet beaches and ancient forts guard the harbours. Centuries ago, powerful navies sailed these waters, defending the coast against ships from distant kingdoms." },
  { t:"Backwater Bend", bridge:true,
    rookie:"I see a big crab on the sand. It runs to the side. Click, click go its claws. It hides in a hole and I laugh.",
    pro:"Our grandmother lives in a small house with a red tiled roof near the backwaters. When the tide comes in, the water rises right up to her garden, and tiny fish swim between the coconut trees.",
    legend:"Mangrove forests grow where rivers meet the sea, their tangled roots rising from the water like the legs of enormous spiders. These forests protect the shore from storms and shelter countless crabs, fish, and migrating birds." },
  { t:"Ferry Crossing", bridge:true,
    rookie:"We ride onto the big ferry. A goat stands next to me. The ferry goes slow on the river. The goat eats my map! I just laugh.",
    pro:"The ferry across the river only leaves when it is completely full. People squeeze in with bicycles, baskets of vegetables, and sometimes even a goat that refuses to stand still.",
    legend:"Engineers who built the railway along this coast faced extraordinary challenges, digging dozens of tunnels through solid rock and constructing towering bridges across deep valleys. Today, trains glide past waterfalls and rivers that once seemed impossible to cross." },
  { t:"Monsoon Ghat", bridge:false,
    rookie:"The rain comes fast. Drip, drop, splash! The road is wet and the palm trees dance. I put on my coat and ride home.",
    pro:"During the monsoon, the hills turn bright green and waterfalls appear everywhere. Riders slow down on the slippery roads, but nobody can resist stopping for hot tea and spicy bhajis.",
    legend:"When the monsoon arrives, dark clouds roll in from the Arabian Sea and the first heavy raindrops strike the dusty ground. Within weeks, rivers swell, paddy fields shimmer with water, and the entire landscape explodes with life." },
  { t:"Turtle Beach", bridge:true,
    rookie:"A baby turtle comes out of the sand. It is so small. It walks to the sea, step by step. A big wave comes and the turtle swims away.",
    pro:"Rohan found an old map inside a bottle that washed up on the beach. It showed a lighthouse, three palm trees, and a large red cross marked beside a rock shaped like a turtle.",
    legend:"Olive ridley turtles return to certain beaches every winter, crawling ashore at night to bury their eggs in the warm sand. Weeks later, thousands of hatchlings scramble toward the waves, guided only by the shimmer of moonlight on the water." }
];

const ADJ = ["Turbo","Rapid","Zippy","Mighty","Swift","Blazing","Cosmic","Thunder","Rocket","Nitro","Lucky","Brave","Jolly","Speedy","Golden","Silver","Super","Hyper","Flying","Daring","Clever","Funky","Jumbo","Fearless"];
const NOUN = ["Mango","Tiger","Falcon","Cheetah","Coconut","Comet","Panther","Crab","Turtle","Monsoon","Pepper","Lassi","Samosa","Dolphin","Eagle","Bolt","Wheelie","Kite","Lion","Peacock","Jalebi","Cyclone","Gecko","Rider"];
function randomName(){ const r=a=>a[Math.floor(Math.random()*a.length)]; return r(ADJ)+r(NOUN)+String(10+Math.floor(Math.random()*90)); }

const RIVALS = [
  {name:"ZIPPY",jacket:"#2f9bf0",helmet:"#0d4f96",paint:"#ffd23f",lane:-.66},
  {name:"TARA", jacket:"#ff4f9a",helmet:"#fff4e2",paint:"#7a2cbf",lane:.66},
  {name:"BABLU",jacket:"#36b862",helmet:"#1b1b22",paint:"#e0392b",lane:-.66}];
const ME = {jacket:"#ff6a1a",helmet:"#ffd23f",paint:"#1b1b22",accent:"#ff6a1a",num:7};

const TH = { // Konkan Coast, bright morning
  sky:["#3d9be0","#9fd6f4","#e6f6fa"], fog:"#d6eef2", sun:"#fffbe6",
  ridge:["#a7c7cf","#7fa98b","#5d8f5a"],
  grass:["#86b84a","#7cad44"], shoulder:"#b5603e", sand:["#ecd9a8","#e6d19c"], sea:["#2a8dbd","#2f97c6"], foam:"#f4fbfb",
  road:["#5a5962","#56555e"], rumble:["#fff6e8","#d7402f"], lane:"#f7f2e6", deck:["#8d8a86","#878480"]
};
/* circuits: one palette + one set of roadside things each. Konkan is the original; the others unlock with Rash Points. */
const CIRCUITS={
  konkan:{ name:"Konkan Coast", rp:0, th:{...TH, water:null, clouds:10, rain:false},
    left:[["palm","palm2"],4,"boat",11], right:[["palm","palm2","mango","palm","banyan"],["bush","laterite","bush"]], big:["house",37], marks:{300:["lighthouse",-2.6],850:["fort",4.2]},
    ads:["READRASH","RASH GP","READ FAST","GOA 120 KM","RATNAGIRI 45","CHAI ₹10","HORN OK PLEASE"], curve:1, hill:1 },
  desert:{ name:"Rajasthan Desert", rp:1000, th:{ sky:["#e8873f","#f6c27a","#fbe6bd"], fog:"#f4dcb4", sun:"#fff1cc", ridge:["#e2b979","#d39b5c","#b97a45"],
      grass:["#e3c07e","#dcb673"], shoulder:"#c98a4f", sand:["#f0d49a","#e9cb8c"], sea:["#d9a45c","#d29b52"], foam:"#f3dfb3", water:["#c9935a","#c18a52"],
      road:["#6a5f5a","#655a55"], rumble:["#fff6e8","#c0392b"], lane:"#f7f2e6", deck:["#a08c76","#988470"], clouds:3, rain:false },
    left:[["dune","khejri","dune"],5,"camel",13], right:[["khejri","scrub","khejri","chhatri"],["scrub","dune","scrub"]], big:["haveli",31], marks:{300:["dfort",-3.2],700:["chhatri",3.2]},
    ads:["READRASH","JAISALMER 60","THAR EXPRESS","CHAI ₹10","CAMEL SAFARI","HORN OK PLEASE"], curve:.7, hill:.6 },
  ghats:{ name:"Western Ghats", rp:2000, th:{ sky:["#6f8a96","#b7c8c8","#dfe7e3"], fog:"#d3ddd9", sun:"#f4f6ee", ridge:["#93ab9c","#56806a","#2f5c45"],
      grass:["#4f8a3c","#487f36"], shoulder:"#8f4a32", sand:["#a8553a","#9e4f35"], sea:["#3f6b4a","#3a6545"], foam:"#c9c2b4", water:["#4d8fae","#4787a5"],
      road:["#4f4e57","#4b4a53"], rumble:["#fff6e8","#e0b020"], lane:"#f7f2e6", deck:["#7d7a76","#767370"], clouds:16, rain:true },
    left:[["evergreen","fern","evergreen"],3,"monkey",17], right:[["evergreen","banyan","evergreen","fern"],["fern","rockwall","fern"]], big:["falls",41], marks:{250:["falls",-2.8],600:["falls",3.4]},
    ads:["READRASH","MAHABALESHWAR 22","DRIVE SLOW","GHAT ROAD","CHAI ₹10","MONKEYS AHEAD"], curve:1.45, hill:1.35 } };
let CIRCUIT="konkan";
function setCircuit(c){ if(!CIRCUITS[c]) c="konkan"; CIRCUIT=c; for(const k of Object.keys(TH)) delete TH[k]; Object.assign(TH,CIRCUITS[c].th); if(!TH.water) TH.water=TH.sea; }
CIRCUITS.konkan.th={...TH, water:null, clouds:10, rain:false}; TH.water=TH.sea; TH.clouds=10; TH.rain=false;

/* ================= matching ================= */
const ONES=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
function n2w(n){ if(n<20) return ONES[n]; if(n<100) return TENS[Math.floor(n/10)]+(n%10?ONES[n%10]:""); if(n<1000) return ONES[Math.floor(n/100)]+"hundred"+(n%100?n2w(n%100):""); return String(n); }
const HOMO=[["their","there","theyre"],["to","two","too"],["for","four","fore"],["sun","son"],["see","sea"],["by","buy","bye"],["no","know"],["right","write"],["hear","here"],["ate","eight"],["one","won"],["blue","blew"],["new","knew"],["road","rode"],["tail","tale"],["sail","sale"],["whole","hole"],["night","knight"],["red","read"],["meet","meat"],["week","weak"],["grey","gray"],["ok","okay"],["harbour","harbor"],["kilometres","kilometers"],["claws","clause"],["tide","tied"],["waves","waives"],["ferry","fairy"],["bhajis","bhaji","bhajji","bajji","bhajjis","bajjis"],["olive","olives"],["ridley","ridleys","riddle"]];
const FILLER=new Set(["um","uh","umm","erm","hmm","ah","er","uhh","mm"]);
const norm=s=>{ s=String(s).toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]/g,""); return /^\d+$/.test(s)?n2w(+s):s; };
function lev(a,b){ const m=a.length,n=b.length; if(!m) return n; if(!n) return m; let p=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){ const c=[i]; for(let j=1;j<=n;j++) c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1)); p=c; } return p[n]; }
const homo=(a,b)=>HOMO.some(g=>g.includes(a)&&g.includes(b));
function sim(h,w){ if(h===w||homo(h,w)) return 1; return 1-lev(h,w)/Math.max(h.length,w.length); }
const OK=.7, UNCLEAR=.4;
function isMatch(h,w){ if(sim(h,w)>=OK) return true; return w.length<=4&&h[0]===w[0]&&lev(h,w)<=1&&h.length>1; }

/* ================= voice (one recogniser for the whole page) ================= */
/* Voice: one recogniser that heals itself. Chrome ends sessions on silence, network blips, tab switches and
   sometimes just stalls; every one of those paths leads back to listening. States: off|starting|listening|retry|blocked|nomic|offline */
const Voice = {
  ok: VOICE_OK, finals:0, silent:0, heard:false, rec:null, handler:null, want:false, live:false, starting:false, startedAt:0, lastEvt:0, lastRes:0, speechAt:0, fails:0, netFails:0, timer:0, dog:0,
  status:"off", onDenied:null, onState:null, onStatus:null,
  /* On-device recognition (newer Chrome): the speech never leaves the device, so there's no network round trip and words
     land sooner. If the language pack is installed we use it, and we bias it towards the words on screen. Anything that
     isn't supported falls back quietly to the normal cloud recogniser. */
  local:null, localState:"unknown", localBad:false, phrases:null, phraseBad:false, installing:false,
  async probe(){ const S=window.SpeechRecognition; if(!this.ok||!S||typeof S.available!=="function"){ this.localState="none"; return; }
    for(const lang of ["en-IN","en-US"]){ try{ const st=await S.available({langs:[lang],processLocally:true});
      if(st==="available"){ this.localState="available"; this.local=lang; return; }
      if(st==="downloadable"||st==="downloading"){ this.localState=st; this.localLang=lang; return; } }catch(e){} }
    this.localState="none"; },
  _install(){ const S=window.SpeechRecognition; if(this.localState!=="downloadable"||this.installing||!S||typeof S.install!=="function") return; this.installing=true;
    try{ S.install({langs:[this.localLang],processLocally:true}).then(ok=>{ this.installing=false; if(ok){ this.localState="available"; this.local=this.localLang; } }).catch(()=>{ this.installing=false; }); }catch(e){ this.installing=false; } },
  // words on screen right now: the on-device recogniser listens out for these
  setPhrases(list){ if(this.fast&&window.RRFast) window.RRFast.setPhrases(list); const u=[...new Set((list||[]).map(w=>String(w).replace(/[^A-Za-z' -]/g,"").trim()).filter(Boolean))].slice(0,120), key=u.join("|");
    if(key===this._pkey) return; this._pkey=key; this.phrases=u;
    if(this.local&&!this.localBad&&!this.phraseBad&&this.live&&this.want){ this._new(); this.live=false; this.starting=false; this._later(30); } },
  _set(st,info){ if(this.status===st&&!info) return; this.status=st; this.onStatus&&this.onStatus(st,info); },
  _new(){
    if(this.rec){ const o=this.rec; o.onstart=o.onend=o.onerror=o.onresult=o.onaudiostart=o.onsoundstart=o.onspeechstart=null; try{ o.abort(); }catch(e){} }
    const r=new SR(); r.lang="en-IN"; r.continuous=true; r.interimResults=true; r.maxAlternatives=1; r._local=false;
    if(this.local&&!this.localBad){ try{ r.processLocally=true; r.lang=this.local; r._local=true;
      if(this.phrases&&this.phrases.length&&!this.phraseBad&&window.SpeechRecognitionPhrase) r.phrases=this.phrases.map(p=>new SpeechRecognitionPhrase(p,3)); }catch(e){ this.phraseBad=true; } }
    const touch=()=>{ this.lastEvt=performance.now(); };
    // readrash.com/...?voicelog : prints every recogniser event with its timing, to see where any delay comes from
    const LOG=/[?&]voicelog/.test(location.search), T0=performance.now(), lg=(k,x)=>{ if(!LOG) return; const t=Math.round(performance.now()-T0); (window.__voiceLog=window.__voiceLog||[]).push([t,k,x||""]); console.log(`[voice] ${String(t).padStart(6)}ms ${k} ${x||""}`); };
    if(LOG&&typeof r.addEventListener==="function"){ r.addEventListener("start",()=>lg("start",(r._local?"on-device ":"cloud ")+r.lang)); r.addEventListener("end",()=>lg("end")); r.addEventListener("speechstart",()=>lg("speech-start")); r.addEventListener("speechend",()=>lg("speech-end"));
      r.addEventListener("error",e=>lg("error",e.error)); r.addEventListener("result",e=>{ for(let i=e.resultIndex;i<e.results.length;i++) lg(e.results[i].isFinal?"FINAL":"live",`#${i} "${e.results[i][0].transcript}"`); }); }
    r.onaudiostart=r.onsoundstart=touch; r.onspeechstart=()=>{ touch(); this.speechAt=performance.now(); if(this.rec===r) this.heard=true; };
    r.onstart=()=>{ if(this.rec!==r) return; touch(); this.heard=false; this.live=true; this.starting=false; this.fails=0; this._set("listening"); this.onState&&this.onState(true); this.handler&&this.handler({reset:true}); };
    r.onresult=e=>{ if(this.rec!==r) return; touch(); this.lastRes=performance.now(); this.netFails=0;
      for(let i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal){ this.finals++; if(!this.heard&&!(this.speechAt&&performance.now()-this.speechAt<10000)) this.silent++; } this.handler&&this.handler(e); };
    r.onerror=e=>{ if(this.rec!==r) return; const er=e.error;
      if((er==="language-not-supported"&&r._local)||er==="phrases-not-supported"){ if(er==="phrases-not-supported") this.phraseBad=true; else this.localBad=true; this._new(); this.live=false; this.starting=false; this._later(60); return; }
      if(er==="not-allowed"||er==="service-not-allowed"){ this.want=false; this._set("blocked"); this.onDenied&&this.onDenied(er); }
      else if(er==="audio-capture"){ this.fails++; this._set("nomic"); }
      else if(er==="network"){ this.netFails++; this.fails++; this._set("offline"); }
      /* no-speech, aborted: normal, onend restarts */ };
    r.onend=()=>{ if(this.rec!==r) return; this.live=false; this.starting=false; this.onState&&this.onState(false);
      if(this.want){ if(this.status==="listening") this._set("retry"); this._later(this.fails?150:0); } else if(this.status!=="blocked") this._set("off"); };
    this.rec=r;
  },
  _later(ms){ clearTimeout(this.timer); this.timer=setTimeout(()=>this._kick(), ms+Math.min(this.fails,6)*300); },
  _kick(){
    if(!this.ok||!this.want||this.live||this.starting) return;
    if(!this.rec) this._new();
    this.starting=true; this.startedAt=performance.now();
    try{ this.rec.start(); }
    catch(e){ this.starting=false; this.fails++; this._new(); this._later(250); }
  },
  _watch(){
    if(this.dog) return;
    this.dog=setInterval(()=>{ if(!this.want) return; const t=performance.now();
      if(this.starting&&t-this.startedAt>2500){ this.starting=false; this.fails++; this._new(); this._kick(); }      // start never came back
      else if(!this.live&&!this.starting) this._kick();                                                           // ended and not restarted
      else if(this.live&&(t-this.lastEvt>10000||(this.speechAt>this.lastRes&&t-this.speechAt>4000))){ this.lastEvt=t; this.speechAt=0; try{ this.rec.abort(); }catch(e){ this._new(); this.live=false; this._kick(); } } // stalled: recycle
    },1000);
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&this.want){ this.fails=0; this._kick(); } });
    window.addEventListener("online",()=>{ if(this.want){ this.fails=0; this._kick(); } });
  },
  /* Fast voice: same calls, handled by assets/fastvoice.js (loaded the first time it's switched on) */
  fast:false, _loadSubs:[], onLoad(p){ this._loadSubs.forEach(f=>{ try{ f(p); }catch(e){} }); },
  /* mode: "auto" (default) | "fast" | "chrome". Auto: Fast voice once its model is ready on this device, Chrome's voice
     while it downloads, Fast voice straight away where Chrome's voice doesn't exist (iPhone, Firefox). */
  mode:"auto",
  setFast(on,keep=true){ this.mode=on?"fast":"chrome"; this.fast=!!on&&FAST_OK; this.ok=this.fast||VOICE_OK; if(keep) try{ localStorage.setItem("rr.fastVoice",JSON.stringify(this.fast)); }catch(e){} if(this.fast) this._fastLib(); return this.fast; },
  autoOn(){ return this.mode==="auto"&&FAST_OK; },
  fastReady(){ return !!(window.RRFast&&window.RRFast.ready&&window.RRFast.ready()); },
  // pick the engine for the race that's starting (called from start)
  _pick(){ if(this.mode!=="auto") return; this.fast=FAST_OK&&(this.fastReady()||!VOICE_OK); this.ok=this.fast||VOICE_OK; },
  // start the one-time download quietly in the background, unless the connection or the phone is too small for it
  warm(){ if(!this.autoOn()||this._warmed) return; this._warmed=true;
    const c=navigator.connection||{}, slow=c.saveData||/(^|-)2g$/.test(c.effectiveType||""), small=navigator.deviceMemory&&navigator.deviceMemory<2;
    let busy=0; try{ busy=+localStorage.getItem("rr.fastBusy")||0; }catch(e){}
    if(busy>=2&&VOICE_OK){ try{ localStorage.setItem("rr.fastVoice","false"); }catch(e){} this.mode="chrome"; return; } // the model never finished loading twice in a row (likely too heavy for this phone): stay on Chrome's voice
    if((slow||small)&&VOICE_OK) return;
    const go=()=>this._fastLib().then(F=>F.load()).catch(()=>{});
    (window.requestIdleCallback||(f=>setTimeout(f,1200)))(go,{timeout:2500}); },
  _fastLib(){ if(window.RRFast) return Promise.resolve(window.RRFast); if(!this._fl) this._fl=new Promise((ok,no)=>{ const s=document.createElement("script"); s.src="assets/fastvoice.js?v=20261230a"; s.onload=()=>ok(window.RRFast); s.onerror=no; document.head.appendChild(s); }); return this._fl; },
  _viaFast(fn){ if(!this.fast) return false; if(this.rec&&this.live){ try{ this.rec.abort(); }catch(e){} } this._fastLib().then(F=>fn(F)).catch(()=>this._set("offline")); return true; },
  start(handler){ this._pick(); if(this._viaFast(F=>F.start(handler))) return; if(!this.ok) return; this.handler=handler; this.want=true; this._watch(); this._install();
    if(this.local&&!this.localBad&&this.rec&&!this.rec._local){ this._new(); this.live=false; this.starting=false; }
    if(this.live){ handler({reset:true}); return; }
    if(this.status!=="blocked") this._set("starting"); this._kick(); },
  // called from a tap: a fresh recogniser inside a user gesture clears most stuck states
  restart(){ if(this._viaFast(F=>F.restart())) return; if(!this.ok) return; this.want=true; this.fails=0; this.netFails=0; this.live=false; this.starting=false; this._watch(); this._set("starting"); this._new(); this._kick(); },
  use(handler){ if(this.fast&&window.RRFast){ window.RRFast.use(handler); return; } this.handler=handler; if(this.live&&handler) handler({reset:true}); },
  stop(){ if(this.fast&&window.RRFast) window.RRFast.stop(); this.want=false; clearTimeout(this.timer); if(this.rec){ try{ this.rec.stop(); }catch(e){} } }
};
if(VOICE_OK) Voice.probe();
try{ const v=localStorage.getItem("rr.fastVoice"); if(v!==null) Voice.setFast(JSON.parse(v),false); }catch(e){}
if(Voice.mode==="auto"&&FAST_OK&&!VOICE_OK){ Voice.fast=true; Voice.ok=true; }


/* mic status on screen: label, error text, a Restart button, and the little dot/chip in the race toolbar */
const MIC_MSG={ starting:"Starting microphone…", listening:"Listening", retry:"Reconnecting…", off:"Microphone off",
  blocked:"Microphone is blocked. Click the icon at the left of the address bar, set Microphone to Allow, then tap Restart mic.",
  nomic:"No microphone found. Plug one in or pick it in your sound settings, then tap Restart mic.",
  offline:"Can't reach the speech service. Check your internet. Brave and some browsers block it, so use Chrome or Edge." };
function bindMic(el){ let slowT=0;
  const paint=st=>{ const on=st==="listening", bad=st==="blocked"||st==="nomic"||st==="offline";
    if(el.dot) el.dot.classList.toggle("on",on); if(el.state) el.state.classList.toggle("on",on);
    if(el.label) el.label.textContent=bad?"Mic problem":MIC_MSG[st]||"";
    if(el.err){ el.err.hidden=!bad; if(bad) el.err.textContent=MIC_MSG[st]; }
    if(el.heard&&Voice.want&&(st==="retry"||st==="starting")&&!(el.isDemo&&el.isDemo())) el.heard.textContent="Mic reconnecting… say it again";
    if(el.chip&&!(el.isDemo&&el.isDemo())) el.chip.textContent=on?"Voice":st==="retry"||st==="starting"?"Mic…":bad?"Mic off":"Voice";
    clearTimeout(slowT); if(el.fix){ el.fix.hidden=!bad; if(!on&&!bad) slowT=setTimeout(()=>{ if(Voice.status!=="listening"&&Voice.want) el.fix.hidden=false; },3500); } };
  Voice.onStatus=paint; Voice.onState=null;
  Voice._loadSubs.push(p=>{ if(el.label&&Voice.status==="starting") el.label.textContent=p<1?`Getting fast voice ready… ${Math.round(p*100)}%`:"Starting microphone…"; });
  if(el.fix) el.fix.onclick=()=>{ el.fix.hidden=true; Voice.restart(); };
  paint(Voice.status); }

/* ================= errors from the field ================= */
// A game error is sent once (what failed, where, which browser) so problems on players' devices can be fixed.
const ERR_SENT=new Set();
function reportErr(where,e){ const m=String(e&&e.message||e).slice(0,200), key=where+"|"+m; if(ERR_SENT.has(key)) return; ERR_SENT.add(key);
  try{ console.error("[ReadRash] "+where+":",e); }catch(x){}
  if(IN_VIEWER||ERR_SENT.size>8) return;
  try{ fetch("/api/err",{method:"POST",headers:{"content-type":"application/json"},keepalive:true,body:JSON.stringify({w:where,m,s:String(e&&e.stack||"").slice(0,600),p:location.pathname,ua:navigator.userAgent.slice(0,160)})}).catch(()=>{}); }catch(x){} }
window.addEventListener("error",ev=>reportErr("page",ev.error||ev.message));
window.addEventListener("unhandledrejection",ev=>reportErr("promise",ev.reason));

/* ================= sound ================= */
const Sound = { ac:null, on:true, eng:null, _bus:null,
  bus(){ if(!this._bus){ this._bus=this.ac.createGain(); this._bus.connect(this.ac.destination); } return this._bus; },
  tap(){ this.wake(); if(!this.ac) return null; const d=this.ac.createMediaStreamDestination(); this.bus().connect(d); return d; },
  wake(){ if(!this.ac){ try{ this.ac=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} } if(this.ac&&this.ac.state==="suspended") this.ac.resume(); },
  tone(f,dur,type="square",vol=.07,slide=0){ const ac=this.ac; if(!this.on||!ac) return; const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t); if(slide) o.frequency.exponentialRampToValueAtTime(Math.max(40,f+slide),t+dur);
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.connect(g).connect(this.bus()); o.start(t); o.stop(t+dur+.02); },
  noise(dur,vol=.25){ const ac=this.ac; if(!this.on||!ac) return; const len=Math.floor(ac.sampleRate*dur),b=ac.createBuffer(1,len,ac.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2); const s=ac.createBufferSource(),g=ac.createGain(); g.gain.value=vol; s.buffer=b; s.connect(g).connect(this.bus()); s.start(); },
  engineOn(){ const ac=this.ac; if(!ac||this.eng) return; const o=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();
    o.type="sawtooth"; o2.type="square"; o.frequency.value=45; o2.frequency.value=22; f.type="lowpass"; f.frequency.value=420; g.gain.value=this.on&&!this.quiet?.02:0;
    o.connect(f); o2.connect(f); f.connect(g).connect(this.bus()); o.start(); o2.start(); this.eng={o,o2,g}; },
  engineOff(){ if(this.eng){ try{ this.eng.o.stop(); this.eng.o2.stop(); }catch(e){} this.eng=null; } },
  setOn(v){ this.on=v; if(this.eng) this.eng.g.gain.value=v&&!this.quiet?.02:0; },
  // while the mic is open the engine hum goes silent: phone and laptop mics pick it up and the speech service then hears
  // a constant noise, so words come back later and less accurately. Short sound effects stay.
  setQuiet(v){ this.quiet=v; if(this.eng) this.eng.g.gain.value=this.on&&!v?.02:0; }
};

/* ================= sprite cache (painted once, drawn as images) ================= */
const CACHE={};
function mk(w,h){ const c=document.createElement("canvas"); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h)); return c; }
function hexA(hex,a){ const n=parseInt(hex.slice(1),16); return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`; }
function shade(hex,amt){ const n=parseInt(hex.slice(1),16); let r=n>>16,g=(n>>8)&255,b=n&255;
  const f=amt<0?0:255, t=Math.abs(amt); r=Math.round(r+(f-r)*t); g=Math.round(g+(f-g)*t); b=Math.round(b+(f-b)*t); return "#"+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1); }
function rr(g,x,y,w,h,r){ g.beginPath(); if(g.roundRect&&r) g.roundRect(x,y,w,h,r); else g.rect(x,y,w,h); }
/* Pre-drawn canvases can be wiped by the phone when memory runs low (Chrome drops a canvas's pixels and the drawing
   silently goes blank: a missing bike). Once drawn, each one is turned into an ImageBitmap, which isn't dropped. */
function freeze(c,done){ if(!window.createImageBitmap) return; try{ createImageBitmap(c).then(bm=>{ if(bm&&bm.width) done(bm); }).catch(()=>{}); }catch(e){} }
function sprite(key,aspect,size,paint){
  if(CACHE[key]) return CACHE[key];
  const h=size, w=Math.round(h*aspect), c=mk(w,h), g=c.getContext("2d");
  g.translate(w/2,h); paint(g,h/100,w,h);
  const S=CACHE[key]={c,aspect}; freeze(c,bm=>{ S.c=bm; });
  return S;
}
function tools(g,u){
  return {
    P:(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x*u,y*u):g.moveTo(x*u,y*u));g.closePath();g.fill();},
    R:(x,y,w,h,col,r=0)=>{g.fillStyle=col;rr(g,x*u,y*u,w*u,h*u,r*u);g.fill();},
    E:(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x*u,y*u,Math.max(.5,rx*u),Math.max(.5,ry*u),0,0,7);g.fill();},
    L:(pts,col,wd)=>{g.strokeStyle=col;g.lineWidth=wd*u;g.lineCap="round";g.lineJoin="round";g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x*u,y*u):g.moveTo(x*u,y*u));g.stroke();},
    T:(txt,x,y,sz,col,font="'Racing Sans One','Arial Black',sans-serif")=>{g.fillStyle=col;g.font=`${sz*u}px ${font}`;g.textAlign="center";g.textBaseline="middle";g.fillText(txt,x*u,y*u);}
  };
}
// sport bike and rider are separate sprites so a crash can throw the rider off the bike. Same frame: origin at the rear tyre's contact point, 130 units tall
// Sport bike seen from behind and a rider in a racing tuck. Separate sprites (crashes throw the rider off), one frame:
// origin at the rear tyre's contact patch, 130 units tall, everything kept inside it.
function bikeOnly(o){
  return sprite("bk3"+o.paint+(o.accent||""),1.05,300,(g,u0)=>{
    const u=u0*100/130, {P,R,E,L}=tools(g,u), paint=o.paint, acc=o.accent||"#fff4e2";
    // swingarm arms and the chain run (behind the tyre)
    P([[-15,-26],[-11,-26],[-15,-42],[-19,-42]],"#2a2a31"); P([[15,-26],[11,-26],[15,-42],[19,-42]],"#33333b");
    // fat rear tyre (rounded profile), contact patch flat on the road
    const tg=g.createLinearGradient(-16*u,0,16*u,0); tg.addColorStop(0,"#040405"); tg.addColorStop(.3,"#25252b"); tg.addColorStop(.55,"#3b3b43"); tg.addColorStop(.8,"#1c1c21"); tg.addColorStop(1,"#040405");
    g.fillStyle=tg; rr(g,-14.5*u,-42*u,29*u,42*u,12*u); g.fill();
    g.fillStyle="rgba(255,255,255,.07)"; rr(g,-6*u,-40*u,4*u,38*u,2*u); g.fill();
    // hugger
    P([[-17,-38],[17,-38],[14,-46],[-14,-46]],shade(paint,-.55));
    // underslung exhaust can, angled up on the right
    g.save(); g.translate(17*u,-44*u); g.rotate(-.45); g.scale(.72,.72);
    const eg=g.createLinearGradient(0,-6*u,0,6*u); eg.addColorStop(0,"#6b717a"); eg.addColorStop(.45,"#f4f6f9"); eg.addColorStop(1,"#4d525a");
    g.fillStyle=eg; rr(g,-4*u,-6*u,26*u,12*u,5*u); g.fill(); g.fillStyle="#141418"; g.beginPath(); g.ellipse(22*u,0,3*u,5.5*u,0,0,7); g.fill(); g.restore();
    // number-plate hanger with indicators
    R(-2,-60,4,12,"#1b1b22"); R(-10,-52,20,7,"#ffd23f",1); g.fillStyle="#1b1b22"; g.font=`bold ${3.4*u}px Verdana`; g.textAlign="center"; g.textBaseline="middle"; g.fillText("MH 07",0,-48.4*u);
    L([[-9,-55],[-17,-56]],"#1b1b22",1.6); L([[9,-55],[17,-56]],"#1b1b22",1.6); E(-18,-56,2.8,2,"#ffb000"); E(18,-56,2.8,2,"#ffb000");
    // side fairings either side of the rider's knees
    P([[-34,-60],[-22,-60],[-19,-90],[-28,-92]],shade(paint,-.35)); P([[22,-60],[34,-60],[28,-92],[19,-90]],shade(paint,.12));
    P([[-34,-66],[-30,-66],[-26,-86],[-29,-86]],acc);
    // high, narrow tail with the LED light underneath
    P([[-15,-60],[15,-60],[11,-76],[-11,-76]],paint); P([[-15,-60],[-9,-60],[-7,-76],[-11,-76]],shade(paint,-.3)); P([[10,-60],[15,-60],[11,-76],[8,-76]],shade(paint,.3));
    P([[-3,-60],[3,-60],[2,-76],[-2,-76]],acc);
    g.save(); g.shadowColor="#ff2020"; g.shadowBlur=9*u; R(-10,-63,20,3.6,"#ff3030",2); g.restore(); R(-7,-62.4,14,1.2,"#ffc0b0",1);
    // wing mirrors on the fairing and a sliver of screen
    E(-37,-96,6,3.2,"#1b1b22"); E(37,-96,6,3.2,"#1b1b22"); E(-38,-97,2.6,1,"rgba(255,255,255,.55)"); E(36,-97,2.6,1,"rgba(255,255,255,.55)");
    L([[-30,-93],[-34,-95]],"#1b1b22",1.8); L([[30,-93],[34,-95]],"#1b1b22",1.8);
    g.fillStyle="rgba(40,60,80,.55)"; g.beginPath(); g.ellipse(0,-100*u,20*u,7*u,0,Math.PI,0); g.fill();
  });
}
function riderOnly(o,look=0){
  return sprite("rd3"+o.jacket+o.helmet+(o.num||"")+look,1.05,300,(g,u0)=>{
    const u=u0*100/130, {P,R,E}=tools(g,u), jk=o.jacket, leg="#1d2436";
    // boots on high rear-sets: we see heels and soles
    R(-31,-58,10,11,"#0c0c0f",3); R(21,-58,10,11,"#0c0c0f",3); R(-31,-49,10,2.4,"#3a3a42",1); R(21,-49,10,2.4,"#3a3a42",1);
    // shins rise forward to knees tucked against the tank
    P([[-29,-57],[-22,-57],[-24,-74],[-31,-73]],leg); P([[22,-57],[29,-57],[31,-73],[24,-74]],shade(leg,-.2));
    E(-29,-71,3.4,3,"#e8e4dc"); E(29,-71,3.4,3,"#e8e4dc");
    // thighs back to the hips (foreshortened), seat of the leathers on the tail
    P([[-30,-76],[-14,-74],[-16,-82],[-28,-82]],shade(leg,.1)); P([[30,-76],[14,-74],[16,-82],[28,-82]],shade(leg,-.12));
    g.fillStyle=shade(leg,-.05); g.beginPath(); g.ellipse(0,-79*u,17*u,7*u,0,0,7); g.fill();
    R(-16,-80,4,7,jk); R(12,-80,4,7,jk);
    // leaned-forward back: short and wide from behind
    const jg=g.createLinearGradient(-26*u,0,26*u,0); jg.addColorStop(0,shade(jk,-.4)); jg.addColorStop(.3,jk); jg.addColorStop(.62,shade(jk,.16)); jg.addColorStop(1,shade(jk,-.45));
    g.fillStyle=jg; g.beginPath(); g.moveTo(-17*u,-82*u); g.lineTo(17*u,-82*u); g.quadraticCurveTo(26*u,-90*u,25*u,-99*u); g.quadraticCurveTo(14*u,-104*u,0,-104*u); g.quadraticCurveTo(-14*u,-104*u,-25*u,-99*u); g.quadraticCurveTo(-26*u,-90*u,-17*u,-82*u); g.closePath(); g.fill();
    g.strokeStyle="rgba(0,0,0,.55)"; g.lineWidth=1.1*u; g.stroke();
    R(-17,-85,34,2.4,shade(jk,-.45));
    // helmet tucked low between the shoulders: lower half hidden behind the back hump
    const hy=-105-Math.abs(look)*2, hx=look*4;
    g.save(); g.translate(hx*u,0);
    const hg=g.createRadialGradient(-5*u,(hy-7)*u,2*u,0,hy*u,15*u); hg.addColorStop(0,shade(o.helmet,.5)); hg.addColorStop(.55,o.helmet); hg.addColorStop(1,shade(o.helmet,-.5));
    g.fillStyle=hg; g.beginPath(); g.ellipse(0,hy*u,13*u,12*u,0,0,7); g.fill(); g.strokeStyle="#111"; g.lineWidth=1.2*u; g.stroke();
    g.save(); g.beginPath(); g.ellipse(0,hy*u,13*u,12*u,0,0,7); g.clip(); R(-2.6-look*3,hy-14,5.2,28,o.jacket===o.helmet?"#fff":jk);
    if(look){ const vg=g.createLinearGradient(look*4*u,0,look*14*u,0); vg.addColorStop(0,"#1a2230"); vg.addColorStop(1,"#3d6a8c"); g.fillStyle=vg; g.beginPath(); g.ellipse(look*12*u,(hy+1)*u,6*u,6.5*u,0,0,7); g.fill(); g.fillStyle="rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(look*12.5*u,(hy-2)*u,1.6*u,3*u,0,0,7); g.fill(); }
    g.restore();
    P([[-5,hy-10],[5,hy-10],[3,hy-14],[-3,hy-14]],shade(o.helmet,-.35));
    g.strokeStyle="rgba(255,255,255,.65)"; g.lineWidth=1.7*u; g.beginPath(); g.ellipse(0,hy*u,9.5*u,8.5*u,0,Math.PI*1.12,Math.PI*1.45); g.stroke();
    g.restore();
    // back protector hump in front of the helmet's lower half, shoulders, number
    g.fillStyle=shade(jk,-.14); g.beginPath(); g.ellipse(0,-94*u,13*u,10*u,0,0,7); g.fill();
    g.fillStyle="rgba(255,255,255,.12)"; g.beginPath(); g.ellipse(-4*u,-97*u,4.5*u,4*u,-.2,0,7); g.fill();
    E(-21,-98,7.5,5.5,shade(jk,.22)); E(21,-98,7.5,5.5,shade(jk,-.12));
    R(-7.5,-94,15,10,"#fff4e2",3); g.fillStyle="#1b1b22"; g.font=`bold ${7.5*u}px 'Racing Sans One','Arial Black',sans-serif`; g.textAlign="center"; g.textBaseline="middle"; g.fillText(String(o.num||"7"),0,-88.6*u);
  });
}
// ---- painted rider sprites, 4 base kits. Frames: 0 upright, 1 tuck, 2 lean right, 3 lean left, 4 arm out right, 5 crashed bike, 6 (unused body crop),
//      7 look left, 8 look right, 9 rider tumbling, 10 rider sliding, 11 arm out left, 12 fist pump
const RIDER_META={"orange":[{"x":0,"y":0,"w":217,"h":360,"ax":106.7,"ay":360.0},{"x":219,"y":0,"w":190,"h":308,"ax":89.0,"ay":308.0},{"x":411,"y":0,"w":242,"h":323,"ax":62.9,"ay":323.0},{"x":655,"y":0,"w":228,"h":323,"ax":154.6,"ay":323.0},{"x":885,"y":0,"w":321,"h":360,"ax":105.8,"ay":360.0,"hx":320,"hy":67},{"x":1208,"y":0,"w":268,"h":196,"ax":134.0,"ay":196.0},{"x":1478,"y":0,"w":148,"h":133,"ax":74.0,"ay":106.4},{"x":1628,"y":0,"w":213,"h":360,"ax":104.4,"ay":360.0},{"x":1843,"y":0,"w":190,"h":360,"ax":87.1,"ay":360.0},{"x":2035,"y":0,"w":311,"h":296,"ax":155.5,"ay":183.5},{"x":2348,"y":0,"w":248,"h":178,"ax":124.0,"ay":160.2},{"x":2598,"y":0,"w":285,"h":344,"ax":182.7,"ay":344.0,"hx":0,"hy":37},{"x":2885,"y":0,"w":190,"h":392,"ax":97.7,"ay":392.0}],"teal":[{"x":0,"y":0,"w":218,"h":360,"ax":103.7,"ay":360.0},{"x":220,"y":0,"w":203,"h":314,"ax":95.0,"ay":314.0},{"x":425,"y":0,"w":233,"h":304,"ax":61.7,"ay":304.0},{"x":660,"y":0,"w":233,"h":305,"ax":161.5,"ay":305.0},{"x":895,"y":0,"w":300,"h":363,"ax":99.7,"ay":363.0,"hx":299,"hy":91},{"x":1197,"y":0,"w":289,"h":163,"ax":144.5,"ay":163.0},{"x":1488,"y":0,"w":149,"h":133,"ax":74.5,"ay":106.4},{"x":1639,"y":0,"w":211,"h":360,"ax":101.2,"ay":360.0},{"x":1852,"y":0,"w":208,"h":359,"ax":97.8,"ay":359.0},{"x":2062,"y":0,"w":298,"h":288,"ax":149.0,"ay":178.6},{"x":2362,"y":0,"w":253,"h":208,"ax":126.5,"ay":187.2},{"x":2617,"y":0,"w":287,"h":352,"ax":179.2,"ay":352.0,"hx":0,"hy":64},{"x":2906,"y":0,"w":206,"h":406,"ax":100.8,"ay":406.0}],"blue":[{"x":0,"y":0,"w":211,"h":360,"ax":103.8,"ay":360.0},{"x":213,"y":0,"w":213,"h":317,"ax":104.3,"ay":317.0},{"x":428,"y":0,"w":228,"h":309,"ax":66.8,"ay":309.0},{"x":658,"y":0,"w":221,"h":309,"ax":143.0,"ay":309.0},{"x":881,"y":0,"w":290,"h":360,"ax":104.5,"ay":360.0,"hx":289,"hy":100},{"x":1173,"y":0,"w":298,"h":183,"ax":149.0,"ay":183.0},{"x":1473,"y":0,"w":144,"h":133,"ax":72.0,"ay":106.4},{"x":1619,"y":0,"w":211,"h":360,"ax":104.0,"ay":360.0},{"x":1832,"y":0,"w":209,"h":360,"ax":101.7,"ay":360.0},{"x":2043,"y":0,"w":294,"h":314,"ax":147.0,"ay":194.7},{"x":2339,"y":0,"w":285,"h":192,"ax":142.5,"ay":172.8},{"x":2626,"y":0,"w":294,"h":358,"ax":188.9,"ay":358.0,"hx":0,"hy":57},{"x":2922,"y":0,"w":206,"h":400,"ax":103.0,"ay":400.0}],"red":[{"x":0,"y":0,"w":218,"h":360,"ax":107.8,"ay":360.0},{"x":220,"y":0,"w":189,"h":308,"ax":92.8,"ay":308.0},{"x":411,"y":0,"w":263,"h":319,"ax":74.7,"ay":319.0},{"x":676,"y":0,"w":239,"h":319,"ax":162.2,"ay":319.0},{"x":917,"y":0,"w":325,"h":360,"ax":106.9,"ay":360.0,"hx":324,"hy":70},{"x":1244,"y":0,"w":299,"h":207,"ax":149.5,"ay":207.0},{"x":1545,"y":0,"w":149,"h":133,"ax":74.5,"ay":106.4},{"x":1696,"y":0,"w":217,"h":360,"ax":106.9,"ay":360.0},{"x":1915,"y":0,"w":212,"h":359,"ax":103.1,"ay":359.0},{"x":2129,"y":0,"w":331,"h":330,"ax":165.5,"ay":204.6},{"x":2462,"y":0,"w":282,"h":211,"ax":141.0,"ay":189.9},{"x":2746,"y":0,"w":297,"h":357,"ax":185.1,"ay":357.0,"hx":0,"hy":55},{"x":3045,"y":0,"w":209,"h":415,"ax":102.9,"ay":415.0}]};
const RIDER_V="20261024d", RIDER_FULL={"orange":[3077,392],"teal":[3114,406],"blue":[3130,400],"red":[3256,415]}, RIDER_IMG={}, SKIN_CACHE={}, KEEP={};
const SKINS={ME:["orange",0,1],ZIPPY:["blue",-18,1],TARA:["blue",110,1],BABLU:["teal",-45,1],MEENA:["blue",40,1],CHOTU:["teal",-145,1],
  RAJU:["teal",0,1],PINKY:["teal",145,1],SONU:["blue",0,1],GUDDU:["teal",-95,1],BUNTY:["red",0,1],MOTU:["blue",0,.18]};
function skinFor(ro){ if(ro===ME||ro.me) return SKINS.ME; if(ro.skin) return ro.skin; return SKINS[ro.name]||["blue",0,.18]; }
// phones get a half-size set (~110 KB a kit); your own orange kit loads first
function seeded(str){ let h=1779033703^str.length; for(let i=0;i<str.length;i++){ h=Math.imul(h^str.charCodeAt(i),3432918353); h=h<<13|h>>>19; }
  return ()=>{ h=Math.imul(h^h>>>16,2246822507); h=Math.imul(h^h>>>13,3266489909); h^=h>>>16; return (h>>>0)/4294967296; }; }
function riderSmall(){ try{ return Math.min(window.innerWidth,1200)*Math.min(1.75,window.devicePixelRatio||1)<1150; }catch(e){ return false; } }
function riderImg(base){ let im=RIDER_IMG[base]; if(!im){ if(typeof Image==="undefined") return null; im=new Image(); im._fh=RIDER_FULL[base][1]; im.decoding="async"; if(base==="orange") try{ im.fetchPriority="high"; }catch(e){}
    im.onload=()=>{ let d=0; for(const k in SKINS) if(SKINS[k][0]===base&&(SKINS[k][1]||SKINS[k][2]!==1)) setTimeout(()=>tintSkin(SKINS[k]),40+(d++)*30); };
    im.src="assets/riders/"+base+(riderSmall()?"-s":"")+".webp?v="+RIDER_V; RIDER_IMG[base]=im; }
  return im.complete&&im.naturalWidth?im:null; }
// pixels that keep their colour whatever the tint: the red tail light and the gold suspension
function keepMask(base,im){ if(KEEP[base]) return KEEP[base]; const cv=document.createElement("canvas"); cv.width=im.naturalWidth; cv.height=im.naturalHeight; const g=cv.getContext("2d",{willReadFrequently:true}); g.drawImage(im,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height), p=d.data;
  for(let i=0;i<p.length;i+=4){ if(!p[i+3]) continue; const r=p[i], gg=p[i+1], b=p[i+2], mx=Math.max(r,gg,b), mn=Math.min(r,gg,b); let keep=false;
    if(mx===r&&mx-mn>28){ const hh=60*(gg-b)/(mx-mn); keep=(mx-mn>60&&Math.abs(hh)<11)||(gg>b&&hh>27&&hh<64); }
    if(!keep) p[i+3]=0; }
  g.putImageData(d,0,0); return KEEP[base]=cv; }
function hueMat(deg){ const a=deg*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  return [.213+c*.787-s*.213,.715-c*.715-s*.715,.072-c*.072+s*.928,.213-c*.213+s*.143,.715+c*.285+s*.140,.072-c*.072-s*.283,.213-c*.213-s*.787,.715-c*.715+s*.715,.072+c*.928+s*.072]; }
function tintSkin(sk){ const key=sk.join("|"); if(SKIN_CACHE[key]) return; const im=riderImg(sk[0]); if(!im) return;
  try{ const cv=document.createElement("canvas"); cv.width=im.naturalWidth; cv.height=im.naturalHeight; cv._fh=im._fh; const g=cv.getContext("2d"), f=`hue-rotate(${sk[1]}deg) saturate(${sk[2]})`;
    g.filter=f;
    if(g.filter===f){ g.drawImage(im,0,0); g.filter="none"; }   // GPU path (Chrome, Edge, Firefox)
    else { g.drawImage(im,0,0); const d=g.getImageData(0,0,cv.width,cv.height), p=d.data, m=hueMat(sk[1]), sat=sk[2];   // pixel path elsewhere
      for(let i=0;i<p.length;i+=4){ if(!p[i+3]) continue; const r=p[i], gg=p[i+1], b=p[i+2];
        let R=m[0]*r+m[1]*gg+m[2]*b, G=m[3]*r+m[4]*gg+m[5]*b, B=m[6]*r+m[7]*gg+m[8]*b;
        if(sat!==1){ const Lm=.2126*R+.7152*G+.0722*B; R=Lm+(R-Lm)*sat; G=Lm+(G-Lm)*sat; B=Lm+(B-Lm)*sat; } p[i]=R; p[i+1]=G; p[i+2]=B; }
      g.putImageData(d,0,0); }
    g.drawImage(keepMask(sk[0],im),0,0); SKIN_CACHE[key]=cv; freeze(cv,bm=>{ bm._fh=cv._fh; if(bm._fh) SKIN_CACHE[key]=bm; }); }catch(e){ SKIN_CACHE[key]=im; } }
// what to draw for a kit right now: its tinted sheet, or the plain sheet for a moment while the tint is made
function skinCanvas(sk){ const key=sk.join("|"), c=SKIN_CACHE[key]; if(c) return c; const im=riderImg(sk[0]); if(!im) return null;
  if(!sk[1]&&sk[2]===1) return SKIN_CACHE[key]=im; tintSkin(sk); return SKIN_CACHE[key]||im; }
// paint one frame of a kit into a canvas (homepage art): waits for the sheet and its tint
function paintRider(canvas,who,fi,o){ o=o||{}; const sk=Array.isArray(who)?who:SKINS[who]||SKINS.ME, key=sk.join("|"); let tries=0;
  const draw=()=>{ const SC=skinCanvas(sk); if(!SC||!SKIN_CACHE[key]){ if(tries++<200) setTimeout(draw,100); return; }
    const f=RIDER_META[sk[0]][fi||0], k=(SC.naturalHeight||SC.height)/SC._fh, g=canvas.getContext("2d"), W=canvas.width, H=canvas.height, fill=o.fill||.96;
    const sc=Math.min(H*fill/f.h,W*fill/f.w); g.clearRect(0,0,W,H); g.save(); g.translate(W/2,H); if(o.flip) g.scale(-1,1);
    g.drawImage(SC,f.x*k,f.y*k,f.w*k,f.h*k,-f.w*sc/2,-f.h*sc,f.w*sc,f.h*sc); g.restore(); };
  draw(); }
// the power shield: a glowing energy dome, one pre-rendered canvas per strength (1 to 3 bars), drawn as an image each frame
const SHIELD_SPR={};
// painted shield frames: 0 weak, 1 medium, 2 full, 3 impact (ripple on the right), 4 shattering; cx/cy = rim centre in the frame
const SHIELD_META={"rw": 236.2, "rh": 360.0, "frames": [{"x": 0, "w": 261, "h": 385, "cx": 125.3, "cy": 193.7}, {"x": 263, "w": 270, "h": 398, "cx": 133.9, "cy": 198.0}, {"x": 535, "w": 270, "h": 431, "cx": 136.8, "cy": 219.6}, {"x": 807, "w": 295, "h": 437, "cx": 126.0, "cy": 224.6}, {"x": 1104, "w": 304, "h": 410, "cx": 128.2, "cy": 205.9}]}; let SHIELD_IMG=null;
function shieldImg(){ if(!SHIELD_IMG&&typeof Image!=="undefined"){ SHIELD_IMG=new Image(); SHIELD_IMG.decoding="async"; SHIELD_IMG.src="assets/shield.webp?v=2"; } return SHIELD_IMG&&SHIELD_IMG.complete&&SHIELD_IMG.naturalWidth?SHIELD_IMG:null; }
function shieldSprite(lv){ if(SHIELD_SPR[lv]) return SHIELD_SPR[lv];
  const c=mk(280,360), g=c.getContext("2d"), cx=140, cy=180, rx=104, ry=146, col=["","62,193,211","70,205,240","120,230,255"][lv], A=[0,.55,.8,1][lv];
  // outer glow grows with strength
  g.save(); g.shadowColor=`rgba(${col},${.35*lv})`; g.shadowBlur=6+lv*9; g.strokeStyle=`rgba(${col},${.35+lv*.2})`; g.lineWidth=1.5+lv*1.1; g.beginPath(); g.ellipse(cx,cy,rx-1,ry-1,0,0,7); g.stroke(); g.restore();
  // edge-heavy fill: clear in the middle so the rider reads, bright at the rim
  const gr=g.createRadialGradient(0,0,rx*.35,0,0,rx);
  gr.addColorStop(0,`rgba(${col},0)`); gr.addColorStop(.7,`rgba(${col},${.02*A+.01})`); gr.addColorStop(.92,`rgba(${col},${.16*A+.04})`); gr.addColorStop(1,`rgba(${col},${.4*A+.06})`);
  g.save(); g.translate(cx,cy); g.scale(1,ry/rx); g.fillStyle=gr; g.beginPath(); g.arc(0,0,rx,0,7); g.fill(); g.restore();
  // honeycomb only around the rim, on its own layer
  const hc=mk(280,360), h=hc.getContext("2d"); h.strokeStyle=`rgba(${col},${.25+lv*.15})`; h.lineWidth=1.1;
  const sz=12; for(let row=0, y=0; y<380; row++, y+=sz*1.5) for(let x=(row%2)*sz*.866; x<300; x+=sz*1.732){ h.beginPath(); for(let i=0;i<6;i++){ const a=Math.PI/3*i+Math.PI/6; h.lineTo(x+Math.cos(a)*sz*.9,y+Math.sin(a)*sz*.9); } h.closePath(); h.stroke(); }
  h.globalCompositeOperation="destination-in"; h.save(); h.translate(cx,cy); h.scale(1,ry/rx); const m=h.createRadialGradient(0,0,rx*.55,0,0,rx); m.addColorStop(0,"rgba(0,0,0,0)"); m.addColorStop(.85,`rgba(0,0,0,${.35*A})`); m.addColorStop(1,`rgba(0,0,0,${.7*A})`); h.fillStyle=m; h.beginPath(); h.arc(0,0,rx,0,7); h.fill(); h.restore();
  g.drawImage(hc,0,0);
  g.strokeStyle=`rgba(${col},${.5+lv*.15})`; g.lineWidth=1+lv*.6; g.beginPath(); g.ellipse(cx,cy,rx-1,ry-1,0,0,7); g.stroke();
  g.strokeStyle=`rgba(240,254,255,${.25+lv*.2})`; g.lineWidth=1.5+lv; g.beginPath(); g.ellipse(cx,cy,rx-5,ry-5,0,Math.PI*1.1,Math.PI*1.42); g.stroke();
  return SHIELD_SPR[lv]=c; }
/* Paint shop (Level 3, 450 Rash Points): your bike and leathers in another colour. Kept on the device. */
const PAINTS=[{id:"rash",name:"Rash Orange",sk:["orange",0,1]},{id:"jalebi",name:"Jalebi Gold",sk:["orange",22,1.15]},{id:"mango",name:"Raw Mango",sk:["orange",62,1]},
  {id:"red",name:"Racing Red",sk:["red",0,1]},{id:"teal",name:"Monsoon Teal",sk:["teal",0,1]},{id:"peacock",name:"Peacock",sk:["teal",-30,1.25]},
  {id:"blue",name:"Night Blue",sk:["blue",0,1]},{id:"purple",name:"Royal Purple",sk:["blue",40,1.1]},{id:"pink",name:"Gulabi Pink",sk:["teal",145,1]},{id:"stealth",name:"Stealth",sk:["blue",0,.12]}];
const PAINT_RP=450;
function applyPaint(){ try{ const p=PAINTS.find(x=>x.id===Store.get("paint","rash")), rp=(Rider.cached()||{}).rp||0; SKINS.ME=(p&&rp>=PAINT_RP)?p.sk:PAINTS[0].sk; }catch(e){ SKINS.ME=PAINTS[0].sk; } return SKINS.ME; }
function preloadRiders(){ applyPaint(); riderImg(SKINS.ME[0]); setTimeout(()=>{ for(const b in RIDER_META) riderImg(b); },60); }
function drawWeapon(c,type,u){ // drawn in hand space: hand at 0,0, weapon points along +x
  if(type==="book"){ c.fillStyle="#1d2f5a"; rr(c,-4*u,-11*u,26*u,22*u,2*u); c.fill(); c.fillStyle="#f3ead6"; c.fillRect(20*u,-9*u,3*u,18*u); c.fillStyle="#d9a520"; c.fillRect(2*u,-11*u,3*u,22*u); c.fillRect(8*u,-3*u,9*u,2.5*u); }
  else if(type==="coconut"){ c.fillStyle="#6b4423"; c.beginPath(); c.arc(6*u,0,8.5*u,0,7); c.fill(); c.strokeStyle="#4a2e16"; c.lineWidth=1.2*u; for(let i=0;i<5;i++){ c.beginPath(); c.moveTo(1*u,(-6+i*3)*u); c.lineTo(11*u,(-5+i*3)*u); c.stroke(); } }
  else { c.fillStyle="#f2ede2"; rr(c,-2*u,-4.5*u,36*u,9*u,3*u); c.fill(); c.fillStyle="#a8a2b0"; for(let i=1;i<5;i++) c.fillRect((2+i*6)*u,-4.5*u,1.4*u,9*u); c.fillStyle="#e0392b"; c.fillRect(27*u,-4.5*u,5*u,9*u); }
}
const PAINT={
  palm:[.9,260,(g,u)=>{ const {E}=tools(g,u); g.strokeStyle="#7a5532"; g.lineWidth=5*u; g.lineCap="round"; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(10*u,-50*u,3*u,-88*u); g.stroke();
    g.strokeStyle="#5e4026"; g.lineWidth=1.2*u; for(let i=1;i<9;i++){ const t=i/9, x=2*(1-t)*t*10+t*t*3, y=-88*t; g.beginPath(); g.moveTo((x-2.6)*u,y*u); g.lineTo((x+2.6)*u,(y-1)*u); g.stroke(); }
    const leaf=(a,len,col)=>{ g.save(); g.translate(3*u,-88*u); g.rotate(a); g.fillStyle=col; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(len*.45*u,-12*u,len*u,6*u); g.quadraticCurveTo(len*.5*u,-3*u,0,2*u); g.fill(); g.restore(); };
    [-2.9,-2.3,-1.7,-.9,-.3,.4].forEach((a,i)=>leaf(a,38,i%2?"#2f6b2f":"#3f8a3a")); [-2.6,-1.3,0].forEach(a=>leaf(a,30,"#4d9f45"));
    E(1,-86,3,3,"#6b4a22"); E(6,-85,3,3,"#5c3f1c"); }],
  palm2:[.8,260,(g,u)=>{ g.scale(-1,1); PAINT.palm[2](g,u); }],
  mango:[1.25,200,(g,u)=>{ const {E,R}=tools(g,u); R(-5,-40,10,40,"#6b4a2e"); E(0,-62,50,30,"#2a5f2a"); E(-24,-72,28,22,"#336f30"); E(22,-74,30,22,"#336f30"); E(0,-86,30,16,"#3f8238");
    [[-30,-58],[-12,-50],[14,-56],[30,-64],[-4,-70],[20,-80],[-22,-80]].forEach(([x,y])=>E(x,y,3.4,4.2,"#f6b81f")); }],
  house:[1.55,170,(g,u)=>{ const {R,P,E}=tools(g,u); E(0,0,72,5,"rgba(0,0,0,.18)");
    R(-62,-10,124,10,"#a8553a"); R(-58,-56,116,48,"#f3e6c9"); R(-58,-56,116,6,"rgba(0,0,0,.06)");
    P([[-72,-54],[72,-54],[46,-92],[-46,-92]],"#b8432b"); for(let i=0;i<9;i++){ const y=-56-i*4.2; g.strokeStyle="rgba(80,20,10,.35)"; g.lineWidth=1*u; g.beginPath(); g.moveTo((-70+i*2.8)*u,y*u); g.lineTo((70-i*2.8)*u,y*u); g.stroke(); }
    P([[-46,-92],[46,-92],[40,-96],[-40,-96]],"#8e2f1d");
    [-44,-16,16,44].forEach(x=>R(x-3,-52,6,44,"#e6d6b4")); R(-12,-40,24,32,"#6b3b22",2); R(-46,-40,18,14,"#3a7ca5",2); R(28,-40,18,14,"#3a7ca5",2); R(-1,-40,2,32,"#4c2a18"); }],
  boat:[1.8,90,(g,u)=>{ const {P,R,L}=tools(g,u); P([[-80,-30],[80,-30],[62,0],[-62,0]],"#2f6fa8"); P([[-80,-30],[80,-30],[78,-24],[-78,-24]],"#e0392b"); P([[-62,0],[62,0],[70,-10],[-70,-10]],"#1d4f7c");
    R(-20,-52,40,22,"#f3e6c9",2); R(-20,-56,40,6,"#b8432b"); L([[0,-56],[0,-98]],"#5a3a22",3); P([[0,-98],[34,-90],[0,-82]],"#ff7a1a"); P([[0,-80],[-22,-74],[0,-68]],"#ffd23f"); }],
  lighthouse:[.6,300,(g,u)=>{ const {P,R,E}=tools(g,u); P([[-40,0],[-30,-14],[30,-18],[44,0]],"#6d6457"); P([[-16,-14],[16,-14],[10,-82],[-10,-82]],"#f6f3ec");
    [-28,-52].forEach(y=>P([[-15+(-y-14)*.07,y],[15-(-y-14)*.07,y],[14-(-y-4)*.07,y-10],[-14+(-y-4)*.07,y-10]],"#e0392b"));
    R(-13,-90,26,8,"#2b2a33"); R(-9,-98,18,8,"#fff2b0"); P([[-12,-98],[12,-98],[0,-106]],"#e0392b"); }],
  fort:[2.6,150,(g,u)=>{ const {R,P}=tools(g,u); R(-120,-50,240,50,"#a9573b"); for(let x=-120;x<120;x+=16) R(x,-58,10,8,"#a9573b");
    R(-40,-80,80,80,"#9c4f34"); for(let x=-40;x<40;x+=14) R(x,-88,9,8,"#9c4f34"); R(-10,-40,20,40,"#4a2a1c",8);
    for(let y=-46;y<0;y+=9) for(let x=-118+((y/9)%2?8:0);x<118;x+=16) R(x,y,14,1,"rgba(60,20,10,.25)"); P([[30,-80],[46,-80],[46,-96]],"#ff7a1a"); }],
  banyan:[1.3,240,(g,u)=>{ const {E,R}=tools(g,u); R(-6,-45,12,45,"#6b4a2e"); for(let i=-3;i<=3;i++){ g.strokeStyle="#5c3f26"; g.lineWidth=1.2*u; g.beginPath(); g.moveTo(i*9*u,-48*u); g.lineTo(i*10*u,0); g.stroke(); }
    E(0,-62,58,26,"#2f6b2f"); E(-28,-72,30,22,"#3a7d36"); E(26,-74,32,22,"#3a7d36"); E(0,-84,34,18,"#4a9443"); }],
  bush:[1.6,120,(g,u)=>{ const {E}=tools(g,u); E(-40,-30,40,30,"#4f7f35"); E(30,-36,44,36,"#5e9440"); E(0,-24,70,24,"#466f30"); E(10,-50,20,12,"#6fa94c"); }],
  rock:[1.5,90,(g,u)=>{ const {P}=tools(g,u); P([[-60,0],[-52,-60],[-10,-90],[40,-80],[62,-30],[58,0]],"#f4efe6"); P([[-30,-75],[-10,-90],[14,-86],[-8,-70]],"#1b1b22"); P([[30,-82],[40,-80],[62,-30],[48,-36]],"#1b1b22"); }],
  laterite:[1.7,80,(g,u)=>{ const {P}=tools(g,u); P([[-70,0],[-60,-50],[-20,-80],[30,-74],[66,-36],[70,0]],"#9c4a2f"); P([[-60,-50],[-20,-80],[0,-60],[-40,-34]],"#b85d3d"); }],
  post:[.28,64,(g,u)=>{ const {R}=tools(g,u); R(-12,-100,24,100,"#f4f1ea"); R(-12,-100,24,26,"#1b1b22"); R(-7,-64,14,12,"#ff3b2f",2); R(4,-100,8,100,"rgba(0,0,0,.12)"); }],
  rail:[1.3,60,(g,u)=>{ const {R}=tools(g,u); R(-65,-100,130,16,"#e8e4dc"); R(-65,-60,130,10,"#e8e4dc"); R(-62,-100,12,100,"#d4cfc4"); R(50,-100,12,100,"#d4cfc4"); R(-65,-86,130,4,"rgba(0,0,0,.12)"); }],
  pole:[.55,260,(g,u)=>{ const {R,E}=tools(g,u); R(-3,-100,6,100,"#6b5440"); R(-26,-92,52,4,"#5a4634"); [-22,-8,8,22].forEach(x=>E(x,-94,2.2,3,"#e7e2d6")); }],
  mile:[.55,110,(g,u)=>{ const {R,E}=tools(g,u); E(0,0,24,4,"rgba(0,0,0,.25)"); R(-20,-70,40,70,"#f6f3ec"); E(0,-70,20,22,"#ffd23f"); R(-20,-74,40,8,"#ffd23f"); R(10,-70,10,70,"rgba(0,0,0,.08)"); }],
  stall:[1.5,190,(g,u)=>{ const {R,P,T,E}=tools(g,u); E(0,0,64,5,"rgba(0,0,0,.2)"); R(-56,-44,112,44,"#3e7c4a",3); R(-50,-40,100,30,"#ffcf7a",2);
    P([[-66,-50],[66,-50],[56,-74],[-56,-74]],"#e0392b"); for(let i=-60;i<60;i+=16) P([[i,-50],[i+8,-50],[i+6,-74],[i-2,-74]],"#fff4e2");
    R(-46,-94,92,20,"#1b1b22",3); T("CHAI ₹10",0,-84,13,"#ffd23f"); [-30,-10,10,30].forEach(x=>E(x,-26,6,8,"#f6b81f")); }],
  auto:[.95,190,(g,u)=>{ const {R,E,T}=tools(g,u); E(0,0,46,5,"rgba(0,0,0,.28)"); R(-40,-16,10,16,"#0d0d10",3); R(30,-16,10,16,"#0d0d10",3);
    R(-42,-56,84,42,"#1e1e22",4); R(-42,-26,84,6,"#111"); g.fillStyle="#ffd23f"; g.beginPath(); g.moveTo(-44*u,-56*u); g.lineTo(44*u,-56*u); g.quadraticCurveTo(46*u,-96*u,0,-98*u); g.quadraticCurveTo(-46*u,-96*u,-44*u,-56*u); g.fill();
    R(-34,-88,68,22,"#2a2a30",6); R(-30,-85,60,6,"rgba(255,255,255,.12)",3); R(-36,-38,12,7,"#ff3030",2); R(24,-38,12,7,"#ff3030",2); R(-14,-50,28,10,"#f6f3ec",2); T("MH 08",0,-45,7,"#1b1b22","bold Verdana,sans-serif"); T("SOUND HORN",0,-31,5,"#ffd23f","bold Verdana,sans-serif"); }],
  cow:[1.05,160,(g,u)=>{ const {R,E,L}=tools(g,u); E(0,0,42,5,"rgba(0,0,0,.25)"); [-28,-12,6,20].forEach(x=>{ R(x,-36,9,36,"#ece6da",3); R(x,-6,9,6,"#3a3335"); });
    E(0,-58,40,30,"#f4efe4"); E(-16,-62,11,9,"#3a3335"); E(18,-50,9,8,"#3a3335"); E(0,-94,13,11,"#f4efe4");
    L([[-8,-101],[-20,-112]],"#c9b48a",3.5); L([[8,-101],[20,-112]],"#c9b48a",3.5); L([[0,-42],[6,-22],[8,-10]],"#3a3335",2.2); E(8,-9,3,4,"#3a3335"); }],
  truck:[.95,300,(g,u)=>{ const {R,T,E}=tools(g,u); E(0,0,50,4,"rgba(0,0,0,.28)"); R(-46,-14,14,14,"#0d0d10",3); R(32,-14,14,14,"#0d0d10",3);
    R(-48,-100,96,90,"#e8732c",3); R(-44,-96,88,8,"#2f9e5b"); R(-44,-28,88,8,"#2f9e5b"); R(-44,-86,88,56,"#ffd23f");
    for(let i=0;i<6;i++) R(-44+i*16,-28,8,8,"#e0392b"); R(-42,-20,12,6,"#ff3030",2); R(30,-20,12,6,"#ff3030",2);
    T("HORN",0,-74,12,"#c0262d"); T("OK",0,-60,12,"#1f6fb0"); T("PLEASE",0,-46,12,"#c0262d"); }],
  bus:[.95,280,(g,u)=>{ const {R,E,T}=tools(g,u); E(0,0,50,4,"rgba(0,0,0,.28)"); R(-46,-12,14,12,"#0d0d10",3); R(32,-12,14,12,"#0d0d10",3);
    R(-48,-100,96,90,"#c7362b",5); R(-48,-60,96,8,"#ffd23f"); R(-42,-94,84,28,"#26303a",3); R(-38,-90,76,6,"rgba(255,255,255,.15)",2);
    R(-42,-24,14,7,"#ff3030",2); R(28,-24,14,7,"#ff3030",2); T("KONKAN EXPRESS",0,-42,7.5,"#fff4e2","bold Verdana,sans-serif"); }],
  nitro:[.8,120,(g,u)=>{ const {R,E,T}=tools(g,u); E(0,0,34,5,"rgba(0,0,0,.25)"); const bg=g.createLinearGradient(-30*u,0,30*u,0); bg.addColorStop(0,"#0d5fa8"); bg.addColorStop(.45,"#3ec1d3"); bg.addColorStop(1,"#0d4f96");
    g.fillStyle=bg; rr(g,-30*u,-92*u,60*u,88*u,14*u); g.fill(); R(-30,-62,60,14,"#ffd23f"); R(-12,-100,24,10,"#1b1b22",3); T("N",0,-30,30,"#fff4e2"); }],
  bookpick:[1,110,(g,u)=>{ const {R,E}=tools(g,u); E(0,0,40,5,"rgba(0,0,0,.25)"); R(-36,-34,72,30,"#1d2f5a",4); R(-34,-30,68,4,"#f3ead6"); R(-36,-62,64,28,"#7a2cbf",4); R(-32,-58,58,4,"#f3ead6"); R(-30,-88,60,26,"#e0392b",4); R(-26,-84,52,4,"#f3ead6"); R(-10,-80,4,14,"#ffd23f"); }],
  coco:[1,110,(g,u)=>{ const {E}=tools(g,u); E(0,0,34,5,"rgba(0,0,0,.25)"); E(-14,-26,24,24,"#6b4423"); E(16,-30,26,26,"#7a4f29"); E(0,-60,26,26,"#5c3a1d"); E(4,-66,5,4,"#3a2412"); E(-6,-62,4,3,"#3a2412"); }],
  barrel:[.6,110,(g,u)=>{ const {R,E}=tools(g,u); E(0,0,30,4,"rgba(0,0,0,.25)"); const bg=g.createLinearGradient(-28*u,0,28*u,0); bg.addColorStop(0,"#c84f12"); bg.addColorStop(.4,"#ff7a2a"); bg.addColorStop(1,"#a83e0c");
    g.fillStyle=bg; rr(g,-28*u,-96*u,56*u,96*u,8*u); g.fill(); R(-28,-72,56,14,"rgba(255,244,226,.92)"); R(-28,-40,56,14,"rgba(255,244,226,.92)"); E(0,-96,28,6,"#e05a12"); }],
  /* Rajasthan desert */
  dune:[2.6,110,(g,u)=>{ const {P}=tools(g,u); P([[-130,0],[-90,-40],[-30,-78],[20,-70],[80,-36],[130,0]],"#e7bf7c"); P([[-30,-78],[20,-70],[80,-36],[130,0],[30,0]],"#d3a25e");
    g.strokeStyle="rgba(160,100,40,.35)"; g.lineWidth=1.2*u; for(let i=0;i<4;i++){ g.beginPath(); g.moveTo((-100+i*20)*u,(-12-i*14)*u); g.quadraticCurveTo((-60+i*22)*u,(-26-i*14)*u,(-20+i*24)*u,(-14-i*14)*u); g.stroke(); } }],
  khejri:[1.2,220,(g,u)=>{ const {E,L}=tools(g,u); L([[0,0],[2,-30],[-4,-52]],"#5e4630",6); L([[2,-34],[18,-56]],"#5e4630",4); L([[-2,-44],[-22,-60]],"#5e4630",3.5);
    E(-24,-66,26,12,"#6f8f45"); E(20,-62,28,13,"#7b9a4c"); E(-2,-78,34,14,"#86a556"); E(10,-70,20,9,"#647f3c"); }],
  scrub:[1.7,70,(g,u)=>{ const {E}=tools(g,u); E(-30,-18,30,18,"#9a9a55"); E(20,-22,36,22,"#8a8c4b"); E(0,-12,60,12,"#7f8045"); E(-8,-34,14,8,"#a8a862"); }],
  camel:[1.25,190,(g,u)=>{ const {E,L,R,P}=tools(g,u); E(0,0,46,5,"rgba(0,0,0,.22)"); [-26,-14,14,26].forEach(x=>L([[x,-40],[x+(x<0?-2:2),-2]],"#a4733f",6));
    E(0,-52,36,16,"#c08a4e"); E(0,-70,18,16,"#c08a4e"); R(-22,-64,44,10,"#c0392b",2); R(-22,-60,44,3,"#ffd23f");
    L([[30,-56],[44,-82],[50,-88]],"#c08a4e",10); E(54,-88,10,6,"#b47f45"); E(-34,-50,4,10,"#9b6b38"); P([[-36,-44],[-40,-30],[-34,-30]],"#4a2e16"); }],
  chhatri:[.9,230,(g,u)=>{ const {R,E,P}=tools(g,u); R(-46,-10,92,10,"#d7a868"); R(-42,-16,84,6,"#c8955a");
    [-36,-12,12,36].forEach(x=>R(x-4,-62,8,46,"#e3b678")); R(-44,-68,88,8,"#c8955a");
    g.fillStyle="#e8bd7f"; g.beginPath(); g.moveTo(-40*u,-68*u); g.quadraticCurveTo(-38*u,-104*u,0,-106*u); g.quadraticCurveTo(38*u,-104*u,40*u,-68*u); g.fill(); E(0,-108,4,6,"#c8955a"); P([[-2,-112],[2,-112],[0,-122]],"#c8955a"); }],
  haveli:[1.5,190,(g,u)=>{ const {R,E}=tools(g,u); E(0,0,72,5,"rgba(0,0,0,.18)"); R(-66,-90,132,90,"#e9b768"); R(-66,-90,132,8,"#d49e52");
    for(let i=0;i<4;i++){ const x=-54+i*30; R(x,-76,20,24,"#b85d3d",8); R(x+2,-72,16,18,"#3d6f8e",6); R(x-2,-50,24,4,"#a6542f"); }
    R(-12,-40,24,40,"#6b3b22",10); for(let i=0;i<10;i++) R(-64+i*13.4,-98,8,8,"#d49e52"); R(-62,-40,40,3,"#a6542f"); R(22,-40,40,3,"#a6542f"); }],
  dfort:[2.8,170,(g,u)=>{ const {R,E}=tools(g,u); R(-130,-50,260,50,"#d39b5c"); for(let x=-130;x<130;x+=16) R(x,-58,10,8,"#d39b5c");
    [-90,0,90].forEach(x=>{ R(x-22,-92,44,92,"#c88d50"); E(x,-92,22,8,"#c88d50"); for(let k=-22;k<22;k+=11) R(x+k,-102,7,8,"#c88d50"); });
    R(-10,-36,20,36,"#5a3420",10); for(let y=-46;y<0;y+=9) for(let x=-128+((y/9)%2?8:0);x<128;x+=16) R(x,y,14,1,"rgba(90,50,20,.22)"); }],
  /* Western Ghats */
  evergreen:[.8,270,(g,u)=>{ const {R,P}=tools(g,u); R(-4,-24,8,24,"#4a3322"); P([[-36,-20],[36,-20],[0,-60]],"#1f5a37"); P([[-30,-44],[30,-44],[0,-82]],"#256a40"); P([[-22,-66],[22,-66],[0,-100]],"#2f7a49"); P([[0,-100],[22,-66],[6,-70]],"rgba(0,0,0,.14)"); }],
  fern:[1.6,80,(g,u)=>{ g.lineCap="round"; for(let i=-4;i<=4;i++){ g.strokeStyle=i%2?"#3f8a3a":"#4f9c44"; g.lineWidth=4*u; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(i*12*u,-60*u,i*20*u,(-40+Math.abs(i)*6)*u); g.stroke(); } }],
  rockwall:[1.8,110,(g,u)=>{ const {P}=tools(g,u); P([[-90,0],[-86,-70],[-40,-96],[30,-90],[86,-60],[90,0]],"#5f5a55"); P([[-86,-70],[-40,-96],[-20,-60],[-60,-40]],"#77716a"); P([[-90,-4],[90,-4],[90,0],[-90,0]],"#3f6b3a"); P([[-40,-96],[30,-90],[10,-84],[-30,-88]],"#4b8a3f"); }],
  falls:[1.1,330,(g,u)=>{ const {P,R,E}=tools(g,u); P([[-60,0],[-56,-90],[-20,-100],[30,-98],[58,-80],[60,0]],"#4f4b47"); P([[-56,-90],[-20,-100],[30,-98],[58,-80],[40,-84],[-30,-92]],"#3f7a3a");
    const w=g.createLinearGradient(0,-96*u,0,0); w.addColorStop(0,"#e8f6fb"); w.addColorStop(1,"#bfe4f0"); g.fillStyle=w; g.beginPath(); g.moveTo(-12*u,-96*u); g.lineTo(10*u,-96*u); g.lineTo(18*u,0); g.lineTo(-20*u,0); g.fill();
    g.strokeStyle="rgba(255,255,255,.7)"; g.lineWidth=1.2*u; for(let i=-2;i<=2;i++){ g.beginPath(); g.moveTo(i*4*u,-94*u); g.lineTo(i*7*u,-2*u); g.stroke(); } E(0,-2,30,6,"rgba(240,250,252,.85)"); }],
  monkey:[.9,110,(g,u)=>{ const {E,L}=tools(g,u); E(0,0,30,4,"rgba(0,0,0,.22)"); L([[14,-24],[34,-30],[38,-60]],"#8a7a68",4); E(0,-30,18,20,"#9a8a76"); E(0,-60,13,12,"#9a8a76"); E(0,-58,8,7,"#3a3034"); E(-3,-60,1.6,1.6,"#fff"); E(3,-60,1.6,1.6,"#fff");
    L([[-10,-14],[-12,-2]],"#8a7a68",5); L([[10,-14],[12,-2]],"#8a7a68",5); }],
  barrier:[1.3,60,(g,u)=>{ const {R}=tools(g,u); R(-65,-100,130,40,"#f4f1ea"); for(let i=0;i<6;i++) R(-65+i*24,-100,12,40,"#1b1b22"); R(-60,-60,10,60,"#9a958c"); R(50,-60,10,60,"#9a958c"); }]
};
function boardSprite(text){ return sprite("board"+text,1.7,170,(g,u)=>{ const {R,T}=tools(g,u); R(-56,-58,5,58,"#3a3640"); R(51,-58,5,58,"#3a3640"); R(-82,-100,164,46,"#1b1b22",3);
  const hot=text==="READRASH"||text==="RIDE RASH"; R(-79,-97,158,40,hot?"#ff6a1a":"#ffd23f",2);
  T(text,0,-77,text.length>12?11:text.length>9?14:18,hot?"#fff4e2":"#1b1b22"); }); }
function getSprite(t,sp){ if(t==="board") return boardSprite(sp.text); const d=PAINT[t]; return sprite(t,d[0],d[1],d[2]); }
const WH={bookpick:240,coco:220,nitro:260,post:150,rail:200,palm:2000,palm2:1900,mango:1300,house:900,boat:520,lighthouse:2600,fort:1500,banyan:1600,bush:300,rock:170,laterite:220,pole:1600,mile:240,board:1100,stall:800,auto:440,cow:340,truck:900,bus:900,barrel:220,bike:440,dune:700,khejri:1500,scrub:260,camel:700,chhatri:1700,haveli:1200,dfort:1700,evergreen:2300,fern:320,rockwall:600,falls:3000,monkey:230,barrier:200};

/* ================= road geometry ================= */
const SEG=200, RW=2000, CAMH=900, camDepth=1/Math.tan(50*Math.PI/180), playerZ=CAMH*camDepth;
const START_Z=20*SEG, RACE_LEN=320*SEG, FINISH_Z=START_Z+RACE_LEN;
function buildRoad(seed,withBridge,drawN){
  const segs=[]; let s0=seed*7919+13; const rnd=()=>(s0=(s0*16807)%2147483647)/2147483647; rnd(); rnd();
  const lastY=()=>segs.length?segs[segs.length-1].p2.wy:0;
  const add=(c,y)=>{ const n=segs.length; segs.push({i:n,curve:c,p1:{wz:n*SEG,wy:lastY()},p2:{wz:(n+1)*SEG,wy:y},sprites:[],band:Math.floor(n/3)%2,clip:0,bridge:false}); };
  const easeIn=(a,b,p)=>a+(b-a)*p*p, easeIO=(a,b,p)=>a+(b-a)*(-Math.cos(p*Math.PI)/2+.5);
  const road=(e,h,l,c,rise)=>{ const y0=lastY(), y1=y0+rise*SEG, tot=e+h+l;
    for(let i=0;i<e;i++) add(easeIn(0,c,i/e),easeIO(y0,y1,i/tot));
    for(let i=0;i<h;i++) add(c,easeIO(y0,y1,(e+i)/tot));
    for(let i=0;i<l;i++) add(easeIO(c,0,i/l),easeIO(y0,y1,(e+h+i)/tot)); };
  road(0,40,0,0,0);
  const need=FINISH_Z/SEG+drawN+60;
  while(segs.length<need){ const e=10+Math.floor(rnd()*20), h=15+Math.floor(rnd()*35), l=10+Math.floor(rnd()*20);
    const c=rnd()<.25?0:(rnd()<.5?-1:1)*(1.5+rnd()*3.5), rise=(rnd()<.5?-1:1)*(4+rnd()*10); road(e,h,l,c,rise); }
  // bridge set piece (flat, straight-ish, water both sides)
  const bStart=withBridge?Math.floor((START_Z+RACE_LEN*(.35+rnd()*.3))/SEG):-1, bLen=46;
  if(withBridge){ const y=segs[bStart].p1.wy; for(let i=bStart;i<bStart+bLen;i++){ const s=segs[i]; s.bridge=true; s.curve*=.25; s.p1.wy=y; s.p2.wy=y; } }
  const ads=["READRASH","RIDE RASH","READ FAST","GOA 120 KM","RATNAGIRI 45","NO WORD LEFT BEHIND","HORN OK PLEASE"];
  segs.forEach((s,i)=>{
    if(s.bridge){ s.sprites.push({t:"rail",off:-1.16}); s.sprites.push({t:"rail",off:1.16}); if(i%14===0) s.sprites.push({t:"boat",off:(i%28?-1:1)*(2.6+rnd()*2.5)}); return; }
    const nearBridge=withBridge&&i>bStart-3&&i<bStart+bLen+3;
    if(i%2===0){ s.sprites.push({t:"post",off:-1.13}); s.sprites.push({t:"post",off:1.13}); }
    if(nearBridge) return;
    // sea side (left): beach palms + boats on the water
    if(i%4===0) s.sprites.push({t:rnd()<.5?"palm":"palm2",off:-(1.45+rnd()*.5)});
    if(i%11===7) s.sprites.push({t:"boat",off:-(2.9+rnd()*3.2)});
    if(i%23===11) s.sprites.push({t:"rock",off:-(1.35+rnd()*.3)});
    // land side (right)
    if(i%3===0) s.sprites.push({t:["palm","palm2","mango","palm","banyan"][Math.floor(rnd()*5)],off:1.55+rnd()*1.6});
    if(i%7===3) s.sprites.push({t:["bush","laterite","bush"][Math.floor(rnd()*3)],off:1.32+rnd()*.4});
    if(i%13===5) s.sprites.push({t:"pole",off:1.42});
    if(i%29===14) s.sprites.push({t:"house",off:2.2+rnd()*.9});
    if(i%47===20) s.sprites.push({t:"board",off:1.95,text:ads[Math.floor(i/47)%ads.length]});
    if(i%61===40) s.sprites.push({t:"stall",off:1.85});
    if(i%137===90) s.sprites.push({t:"fort",off:4.2});
    if(i%173===60) s.sprites.push({t:"lighthouse",off:-2.6});
  });
  for(let k=1;k<10;k++){ const i=Math.floor((START_Z+RACE_LEN*k/10)/SEG); if(!segs[i].bridge) segs[i].sprites.push({t:"mile",off:1.25,text:String(10-k)}); }
  segs[Math.floor(START_Z/SEG)+14].gantry="START";
  segs[Math.floor(FINISH_Z/SEG)].gantry="FINISH";
  return segs;
}
const ridges=[0,1,2].map(l=>Array.from({length:64},(_,i)=>.32+.28*Math.sin(i*.7+l*2.1)+.22*Math.sin(i*1.9+l)+.09*Math.sin(i*4.1+l*3)));

/* ================= Rash GP: lap racing on a circuit, words on overhead signs ================= */
const GP = {
  ROWS:10, ROW_GAP:95, FIRST:45, OPEN:.74, LANES:[-.66,0,.66], LAP_SEGS:1000, START:40*SEG, LAPS:[2,3,5],
  lg:{ rookie:{vMax:6000}, pro:{vMax:9500}, legend:{vMax:14000} } // full speed = one sign every 3.2s / 2s / 1.4s
};
GP.LAP_LEN=GP.LAP_SEGS*SEG;
/* How forgiving each level is. Rivals ride slower than before (pace = share of their full speed), reading right builds
   speed faster, a miss or a wrong word costs less, signs can be read from further away, rivals attack less often,
   and only Legend riders can knock you off your bike. */
GP.ease={ rookie:{pace:.45,gain:.2,miss:.12,wrong:.06,decay:.016,aggr:.35,down:99,shield:2},
          pro:   {pace:.68,gain:.17,miss:.15,wrong:.08,decay:.02,aggr:.6,down:3,shield:1},
          legend:{pace:.82,gain:.14,miss:.18,wrong:.1,decay:.024,aggr:.85,down:2,shield:1} };
GP.OPEN=.95;
Object.values(GP.lg).forEach(l=>l.vMin=l.vMax*.32);
// Sprint words, three tiers per level: lap 1 uses tier 1, the final lap tier 3 (words get tougher every lap)
const WORDPOOL = {
  rookie:[
    "cat dog bat hat map cup bus box fox pig hen egg jam bag bed pen mud bug log pot mop fan van jet net wig cap kit lid lip hop hug jug rug fun gum bun cub tub web yak zip ram ant ox owl cow toy zoo hut nut pin tin fin rat cot dot tap pan sad leg peg kid fig gas hot wet big six ten jog dig sip wax rib cab pop mix sock hit nod",
    "fish frog duck milk ball kite tree leaf rock sand ship boat star moon rain snow wind fire cake rice corn lamp drum bell kick jump swim clap spin sing gift shoe ring tent lake pond goat lion bird nest crab shell desk book door hand foot bread grape lemon apple mango park farm hill bike train truck chair table clock smile happy funny jelly candy pizza juice horse sheep chick mouse cheese cloud storm grass plant beach wave brush paint glass spoon green black white brown queen",
    "rabbit puppy kitten monkey tiger zebra rocket robot cookie window garden yellow purple orange teacher pencil basket button carrot doctor farmer turtle parrot jacket helmet ladder hammer candle bucket muffin pancake popcorn rainbow dragon pirate castle wizard planet magnet picnic pocket puddle bubble giggle cupcake football balloon sister brother tickle penguin spider dinner jungle river forest pillow",
  ],
  pro:[
    "whisper pencil garden blanket dolphin pumpkin thunder ladder candle bucket basket button pirate castle comet marble jacket engine tunnel island cricket racket trophy circus pebble puzzle riddle sandwich cupboard sailor captain monster shadow mirror lantern camel beetle mountain ocean biscuit juggle wobble gallop whistle twinkle zigzag hammock suitcase backpack keyboard scooter seashell starfish treasure compass cabbage noodle waffle yogurt goggles",
    "lightning chocolate butterfly sunflower elephant octopus giraffe lighthouse waterfall skateboard helicopter battery spaceship motorbike cereal banana coconut tomato volcano kangaroo dinosaur umbrella telephone computer hospital library gorilla bicycle cucumber detective vegetable potato magician newspaper hamburger crocodile photograph holiday adventure tornado medicine alphabet carnival skeleton gymnastics instrument dentist dragonfly ladybug snowflake fireworks sunglasses playground toothbrush cardboard highway",
    "caterpillar watermelon calculator alligator avocado macaroni harmonica escalator thermometer motorcycle binoculars accordion ambulance astronaut submarine parachute xylophone microphone pineapple strawberry grasshopper porcupine dictionary cauliflower marshmallow trampoline octagon pyramid telescope hurricane mosquito tambourine chimpanzee flamingo armadillo dandelion lollipop stethoscope cinnamon broccoli spaghetti buffalo saxophone kaleidoscope",
  ],
  legend:[
    "enormous dangerous beautiful curious gigantic remarkable adventure telescope microscope hurricane avalanche crocodile alligator satellite champion tournament volunteer marathon parachute submarine symphony atmosphere migration wilderness generous delicious ambitious courageous mischievous fortunate tremendous important library galaxy cathedral comedian volcano festival molecule orchestra calendar elegant ferocious hilarious horizon passenger energy gravity oxygen history mystery pyramid skeleton cinema detective inventor explorer skyscraper",
    "mysterious incredible magnificent invisible impossible necessary particular spectacular temperature celebration exploration conversation caterpillar rhinoceros photographer geography technology thermometer accelerate fascinating ridiculous independent interesting navigation constellation tarantula environment helicopter calculator observation astronomy biography democracy diameter anaconda harmonica binoculars hibernation evaporate electronic ingredient original material delivery discovery emergency",
    "extraordinary electricity hippopotamus encyclopedia responsibility opportunity civilization determination unbelievable enthusiastic architecture engineering mathematics laboratory phenomenon refrigerator personality anniversary curiosity university veterinarian pronunciation consideration communication imagination vocabulary investigation biodiversity international photosynthesis accidentally sophisticated revolutionary microorganism appreciation extraterrestrial multiplication cooperation mathematician disappointment abbreviation circumference",
  ],
};
Object.keys(WORDPOOL).forEach(k=>WORDPOOL[k]=WORDPOOL[k].map(t=>t.split(/\s+/).filter(Boolean)));
const CHARS=[ // in-game characters fill the grid when there aren't enough real ghost runs yet
  {name:"ZIPPY",jacket:"#2f9bf0",helmet:"#0d4f96",paint:"#ffd23f"},{name:"TARA",jacket:"#ff4f9a",helmet:"#fff4e2",paint:"#7a2cbf"},
  {name:"BABLU",jacket:"#36b862",helmet:"#1b1b22",paint:"#e0392b"},{name:"MEENA",jacket:"#9b59ff",helmet:"#ffd23f",paint:"#1b1b22"},
  {name:"CHOTU",jacket:"#ffb000",helmet:"#e0392b",paint:"#2f6fa8"},{name:"RAJU",jacket:"#00b8a9",helmet:"#fff4e2",paint:"#1b1b22"},
  {name:"PINKY",jacket:"#ff7ab8",helmet:"#7a2cbf",paint:"#fff4e2"},{name:"SONU",jacket:"#5d6bff",helmet:"#1b1b22",paint:"#ffd23f"},
  {name:"GUDDU",jacket:"#8bc34a",helmet:"#2f6fa8",paint:"#e0392b"},{name:"BUNTY",jacket:"#ff5a36",helmet:"#1b1b22",paint:"#fff4e2"},
  {name:"MOTU",jacket:"#c0a060",helmet:"#fff4e2",paint:"#2f9e5b"}];
const GHOST_KIT=[{jacket:"#3ec1d3",helmet:"#fff4e2",paint:"#3ec1d3",skin:["blue",-40,.9]},{jacket:"#3ec1d3",helmet:"#1b1b22",paint:"#3ec1d3",skin:["teal",0,1]}];
function buildGPRoad(laps,drawN){ const C=CIRCUITS[CIRCUIT];
  // one lap of curves, hills and landmarks; every lap repeats it so the circuit is recognisable
  let s0=4242; const rnd=()=>(s0=(s0*16807)%2147483647)/2147483647; rnd();
  const lap=[]; const add=(c,y)=>lap.push({curve:c,y});
  const easeIn=(a,b,p)=>a+(b-a)*p*p, easeIO=(a,b,p)=>a+(b-a)*(-Math.cos(p*Math.PI)/2+.5);
  let yNow=0;
  const road=(e,h,l,c,rise)=>{ const y0=yNow, y1=y0+rise*SEG, tot=e+h+l;
    for(let i=0;i<e;i++) add(easeIn(0,c,i/e),easeIO(y0,y1,(i+1)/tot));
    for(let i=0;i<h;i++) add(c,easeIO(y0,y1,(e+i+1)/tot));
    for(let i=0;i<l;i++) add(easeIO(c,0,i/l),easeIO(y0,y1,(e+h+i+1)/tot)); yNow=y1; };
  road(0,40,0,0,0);
  while(lap.length<GP.LAP_SEGS-300){ const e=12+Math.floor(rnd()*20), h=20+Math.floor(rnd()*40), l=12+Math.floor(rnd()*20);
    const c=(rnd()<.2?0:(rnd()<.5?-1:1)*(1.8+rnd()*3.6))*C.curve; let rise=(rnd()<.5?-1:1)*(5+rnd()*12)*C.hill; if(yNow>1600) rise=-Math.abs(rise); if(yNow<-1600) rise=Math.abs(rise); road(e,h,l,c,rise); }
  road(30,0,30,0,-yNow/SEG); // come back down to level
  while(lap.length<GP.LAP_SEGS) add(0,0); // flat home straight
  lap.length=GP.LAP_SEGS;
  for(let i=GP.LAP_SEGS-120;i<GP.LAP_SEGS-55;i++) lap[i].bridge=true; // backwater bridge on the home straight
  const pre=Math.floor(GP.START/SEG), total=pre+laps*GP.LAP_SEGS+drawN+80, segs=[];
  const ads=C.ads;
  for(let n=0;n<total;n++){
    const k=n<pre?-1:(n-pre)%GP.LAP_SEGS, L=k<0?{curve:0,y:0}:lap[k], prevY=n?segs[n-1].p2.wy:0;
    const s={i:n,curve:L.curve,p1:{wz:n*SEG,wy:prevY},p2:{wz:(n+1)*SEG,wy:L.y},sprites:[],band:Math.floor(n/3)%2,clip:0,bridge:!!L.bridge};
    const kk=k<0?n+997:k, r=((kk*2654435761)>>>0)/4294967296, r2=((kk*40503+7)>>>0)%1000/1000;
    if(s.bridge){ s.sprites.push({t:"rail",off:-1.16},{t:"rail",off:1.16}); if(CIRCUIT==="konkan"&&kk%14===0) s.sprites.push({t:"boat",off:(kk%28?-1:1)*(2.6+r*2.5)}); }
    else {
      if(n%2===0) s.sprites.push(CIRCUIT==="ghats"&&kk%6===0?{t:"barrier",off:-1.13}:{t:"post",off:-1.13},{t:"post",off:1.13});
      if(kk%C.left[1]===0){ const L=C.left[0]; s.sprites.push({t:L[Math.floor(r*L.length)],off:-(1.45+r2*.5)}); }
      if(kk%C.left[3]===7) s.sprites.push({t:C.left[2],off:-(CIRCUIT==="konkan"?2.9+r*3.2:1.7+r*1.4)});
      if(kk%3===0){ const R=C.right[0]; s.sprites.push({t:R[Math.floor(r*R.length)],off:1.55+r2*1.6}); }
      if(kk%7===3){ const R=C.right[1]; s.sprites.push({t:R[Math.floor(r2*R.length)],off:1.32+r*.4}); }
      if(kk%13===5) s.sprites.push({t:"pole",off:1.42});
      if(kk%C.big[1]===14) s.sprites.push({t:C.big[0],off:2.2+r*.9});
      if(kk%53===20) s.sprites.push({t:"board",off:1.95,text:ads[Math.floor(kk/53)%ads.length]});
      if(k===200||k===720) s.sprites.push({t:"stall",off:1.85});
      const mk2=C.marks[k]; if(mk2) s.sprites.push({t:mk2[0],off:mk2[1]});
    }
    segs.push(s);
  }
  const startSeg=pre;
  segs[startSeg].gantry="START";
  for(let L=1;L<laps;L++) segs[startSeg+L*GP.LAP_SEGS].gantry=L===laps-1?"FINAL LAP":"LAP "+(L+1);
  segs[startSeg+laps*GP.LAP_SEGS].gantry="FINISH";
  return segs;
}
function shuffled(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function botSplits(lg,laps,h){ const L=GP.lg[lg], out=[]; let t=1400; for(let i=0;i<laps;i++){ const v=(L.vMin+(L.vMax-L.vMin)*h)*(.96+Math.random()*.08); t+=GP.LAP_LEN/v*1000; out.push(Math.round(t)); } return out; }

/* Redline word packs: one group of words per pack, three levels each. Read them as fast as you can, like a rap. */
const PACKS={
  animals:{name:"Animals",tag:"Roar through the zoo",
    rookie:"cat dog cow pig hen fox bat rat owl bee ant yak duck goat lion bear deer frog fish crab seal wolf mole hawk swan crow moth toad mule lamb calf mouse horse tiger zebra camel snake sheep shark whale eagle goose koala panda otter llama hippo rhino",
    pro:"monkey rabbit turtle donkey parrot peacock dolphin penguin giraffe leopard cheetah buffalo gorilla octopus lobster pigeon falcon beaver ferret badger walrus jaguar lizard salmon spider beetle cobra python squirrel hamster kitten puppy pelican ostrich raccoon mongoose hedgehog sparrow vulture panther reindeer antelope tortoise jellyfish",
    legend:"elephant crocodile kangaroo flamingo chimpanzee hippopotamus rhinoceros porcupine armadillo chameleon salamander orangutan woodpecker hummingbird caterpillar grasshopper dragonfly butterfly scorpion alligator anaconda wolverine centipede millipede albatross barracuda kingfisher nightingale cockatoo stingray seahorse starfish tarantula iguana platypus meerkat wildebeest hyena gazelle mosquito ladybird pangolin"},
  food:{name:"Food",tag:"Snack at top speed",
    rookie:"egg jam pie bun rice milk cake corn bean pear plum fig lime kiwi date nut tea soup salt toast bread honey apple mango grape melon lemon peach berry chips pizza pasta curry dosa idli roti dal chai lassi ghee sugar candy fudge jelly",
    pro:"banana orange papaya guava cherry tomato potato carrot cabbage onion garlic ginger pepper biscuit muffin cookie pancake noodles samosa paneer biryani pickle yogurt butter cheese waffle donut popcorn coconut pumpkin spinach lettuce peanut almond cashew walnut raisin vanilla custard jalebi laddoo halwa kulfi sandwich",
    legend:"pineapple watermelon strawberry blueberry raspberry pomegranate grapefruit avocado cauliflower broccoli cucumber eggplant zucchini mushroom asparagus artichoke cinnamon cardamom coriander turmeric saffron chocolate marshmallow lollipop spaghetti macaroni lasagna burrito croissant cheesecake pistachio hazelnut tangerine apricot nectarine blackberry butterscotch gingerbread cappuccino smoothie omelette porridge"},
  sport:{name:"Sport",tag:"Cricket, goals and medals",
    rookie:"bat ball run out wide six four over bowl pad cap net pitch catch field stump bail toss team win game play goal kick hoop puck ski swim jump race gym golf polo shot hit score coach match spin pace slip lap",
    pro:"wicket bouncer yorker googly boundary century umpire captain batsman bowler fielder innings appeal review helmet gloves spinner seamer opener partner stadium trophy medal tennis hockey cricket football racket shuttle kabaddi archery boxing cycling sprint relay javelin hurdle player keeper maiden",
    legend:"tournament championship semifinal scoreboard partnership declaration nightwatchman substitution commentator spectator gymnastics badminton basketball volleyball wrestling weightlifting marathon decathlon triathlon skateboarding snowboarding goalkeeper midfielder defender striker referee penalty Olympics athlete stopwatch dismissal delivery bowling batting fielding wicketkeeper"},
  space:{name:"Space",tag:"Launch past the moon",
    rookie:"sun moon star sky ray dust rock ring dark beam ship crew fuel jet hot cold glow gas ice dome dish lens map mars earth venus pluto comet orbit alien solar lunar probe rover crater flare blast storm cloud night light power shine space",
    pro:"planet rocket galaxy meteor nebula saturn jupiter mercury neptune capsule shuttle station gravity eclipse sunrise sunset cosmos stellar launch module visor orbiter quasar pulsar crescent zenith horizon radar signal antenna oxygen engine thruster voyager explorer mission beacon cosmic lander",
    legend:"astronaut telescope satellite constellation supernova universe atmosphere spacecraft spacesuit observatory microgravity cosmonaut interstellar asteroid hemisphere meteorite galactic countdown trajectory equinox solstice celestial planetarium andromeda photon wormhole magnetic radiation exoplanet spectrum horizon luminous propulsion"},
  india:{name:"India",tag:"Goa to the Himalaya",
    rookie:"Goa Pune Agra Ooty Puri Delhi Surat Kota Patna Leh Diu Mumbai Kochi Mysore Shimla Manali Ranchi Indore Bhopal Nagpur Jaipur Kanpur Assam Bihar Kerala Punjab Sikkim Ganga Yamuna Tamil Konkan Kashmir Ajmer Hampi Alwar Bundi Karnal Rohtak Panipat Bhuj",
    pro:"Chennai Kolkata Lucknow Amritsar Udaipur Jodhpur Jaisalmer Bikaner Mangalore Madurai Nashik Rajkot Gwalior Raipur Dehradun Rishikesh Haridwar Darjeeling Gangtok Shillong Guwahati Srinagar Ladakh Gujarat Odisha Tripura Manipur Mizoram Nagaland Haryana Himalaya Malabar Deccan Narmada Godavari Kaveri Krishna Varanasi",
    legend:"Hyderabad Ahmedabad Bengaluru Visakhapatnam Thiruvananthapuram Puducherry Bhubaneswar Coimbatore Vijayawada Aurangabad Chandigarh Gandhinagar Jamshedpur Meghalaya Uttarakhand Chhattisgarh Maharashtra Karnataka Telangana Rajasthan Jharkhand Arunachal Lakshadweep Andaman Kanyakumari Rameswaram Mahabalipuram Kurukshetra Brahmaputra Sundarbans Kaziranga Ernakulam Tirunelveli"},
  dinos:{name:"Dinosaurs",tag:"Stomp through time",
    rookie:"dino egg claw tail bone fang horn roar stomp nest rock fern swamp lava cave tooth spike scale wing beak jaw leg foot run hunt herd big huge king dig mud tar ash ice age neck back hide fight chomp crash smash bite",
    pro:"raptor fossil dinosaur predator skeleton volcano meteor jungle hatchling triassic jurassic carnivore herbivore armour crest frill claws scales feather roaring stomping thunder ancient extinct museum digger hammer canyon desert lagoon glacier mammoth crocodile turtle beetle dragonfly asteroid footprint giant monster",
    legend:"tyrannosaurus triceratops stegosaurus brachiosaurus velociraptor diplodocus ankylosaurus spinosaurus parasaurolophus iguanodon allosaurus archaeopteryx pteranodon plesiosaurus mosasaurus megalodon cretaceous palaeontologist excavation sedimentary prehistoric herbivorous carnivorous paleontology ichthyosaur compsognathus gallimimus oviraptor apatosaurus carnotaurus"},
  sea:{name:"Sea",tag:"Dive with the dolphins",
    rookie:"sea wave fish crab reef sand ship boat sail shell pearl kelp tide surf swim dive fin gill eel ray seal cod tuna squid clam salt foam deep blue bay cove dock net hook buoy mast oar raft gull sub isle",
    pro:"dolphin octopus jellyfish seahorse starfish lobster oyster coral current harbour lighthouse anchor captain sailor pirate treasure island lagoon shipwreck submarine whirlpool seaweed plankton turtle penguin walrus pelican albatross barnacle mermaid compass voyage breeze tsunami trident snorkel goggles flipper surfboard",
    legend:"hammerhead barracuda swordfish narwhal manatee cuttlefish anemone nautilus crustacean archipelago peninsula mangrove estuary bioluminescent hydrothermal continental leviathan expedition navigation oceanographer catamaran schooner galleon kraken stingray whitecap undertow riptide sandbank coastline phytoplankton aquarium"},
  build:{name:"Build",tag:"Blocks, bricks and tools",
    rookie:"block brick stone wood plank door wall roof tower bridge axe saw nail rope glass lamp torch chest key gate path road sand dirt clay coal iron gold gem tool pick spade bed table chair fence ladder stair craft build mine",
    pro:"hammer shovel pickaxe lantern furnace cobble timber staircase window chimney castle fortress village workshop crafting mineral diamond emerald quartz copper bronze crystal tunnel cavern bucket anvil lever button carpet pillow cabinet garden harvest blueprint scaffold marble granite trapdoor",
    legend:"architecture construction engineering foundation skyscraper suspension excavator bulldozer wheelbarrow blacksmith carpentry masonry obsidian sandstone terracotta stalactite stalagmite amethyst cathedral observatory aqueduct battlement drawbridge portcullis greenhouse windmill waterwheel enchanted fortification"},
  colours:{name:"Colours",tag:"Shapes and shades",
    rookie:"red blue pink gold grey black white green brown tan teal navy lime rose ruby jade mint plum rust sand snow cream peach coral amber ivory olive lilac dot line ring cube cone star oval kite heart arrow box",
    pro:"orange yellow purple violet silver maroon indigo crimson scarlet copper bronze khaki beige saffron emerald charcoal lavender circle square oblong sphere prism spiral crescent diamond pyramid triangle rainbow golden sapphire topaz pearl magenta cobalt mustard",
    legend:"turquoise vermilion chartreuse aquamarine burgundy periwinkle tangerine fuchsia ultramarine cerulean mahogany magnolia champagne terracotta cylinder hexagon pentagon octagon parallelogram trapezium rhombus rectangle hemisphere semicircle quadrilateral tetrahedron ellipse polygon heptagon decagon cuboid crimson"}
};
for(const k in PACKS) for(const lg of ["rookie","pro","legend"]) PACKS[k][lg]=PACKS[k][lg].split(" ");
/* Daily Ride: one pack and one word order a day, the same for every rider (the day turns over at midnight India time) */
function dayKey(t=Date.now()){ const d=new Date(t+5.5*3600e3); return d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate(); }
function dailyPack(k=dayKey()){ const ks=Object.keys(PACKS), y=Math.floor(k/10000), m=Math.floor(k/100)%100, d=k%100; const n=Math.round(Date.UTC(y,m-1,d)/864e5); return ks[((n*5)%ks.length+ks.length)%ks.length]; }
/* Little riders (ages 4 to 6): short words you can see. Each word comes with its picture, one at a time. */
const LITTLE={
  animals:{name:"Animals",pic:"🐶",words:"cat:🐱 dog:🐶 cow:🐮 pig:🐷 hen:🐔 fox:🦊 owl:🦉 bee:🐝 ant:🐜 duck:🦆 goat:🐐 lion:🦁 bear:🐻 frog:🐸 fish:🐟 crab:🦀 wolf:🐺 bat:🦇 mouse:🐭 horse:🐴 tiger:🐯 zebra:🦓 snake:🐍 shark:🦈 whale:🐳 panda:🐼 monkey:🐵 rabbit:🐰 bird:🐦 sheep:🐑"},
  food:{name:"Food",pic:"🍎",words:"egg:🥚 pie:🥧 cake:🍰 corn:🌽 milk:🥛 rice:🍚 nut:🥜 tea:🍵 apple:🍎 mango:🥭 grape:🍇 lemon:🍋 peach:🍑 pear:🍐 bread:🍞 honey:🍯 pizza:🍕 candy:🍬 cherry:🍒 banana:🍌 carrot:🥕 cookie:🍪 cheese:🧀 soup:🍲 melon:🍈 kiwi:🥝 jam:🍓 bun:🍔 ice:🧊 chips:🍟"},
  things:{name:"Things",pic:"🚗",words:"sun:☀️ moon:🌙 star:⭐ car:🚗 bus:🚌 bike:🚲 boat:⛵ ball:⚽ hat:🎩 key:🔑 bell:🔔 book:📖 tree:🌳 rain:🌧️ snow:❄️ fire:🔥 house:🏠 kite:🪁 drum:🥁 gift:🎁 cup:☕ bed:🛏️ shoe:👟 sock:🧦 box:📦 pen:🖊️ door:🚪 clock:⏰ train:🚆 rocket:🚀"}
};
const LITTLE_N=12;
for(const k in LITTLE) LITTLE[k].words=LITTLE[k].words.split(" ").map(x=>{ const i=x.indexOf(":"); return [x.slice(0,i),x.slice(i+1)]; });

/* Redline: a straight, flat drag strip with walls, a start tree and distance boards */
function buildDragRoad(drawN){
  const segs=[], need=Math.floor(FINISH_Z/SEG)+drawN+80;
  for(let n=0;n<need;n++) segs.push({i:n,curve:0,p1:{wz:n*SEG,wy:0},p2:{wz:(n+1)*SEG,wy:0},sprites:[],band:Math.floor(n/3)%2,clip:0,bridge:false});
  const ads=["REDLINE","READ FASTER","REV HIGHER","READRASH","NO BRAKES","HORN OK PLEASE"];
  segs.forEach((s,i)=>{ const r=((i*2654435761)>>>0)/4294967296;
    if(i%2===0){ s.sprites.push({t:"barrier",off:-1.14},{t:"barrier",off:1.14}); }
    if(i%4===0) s.sprites.push({t:r<.5?"palm":"palm2",off:-(1.7+r*.6)});
    if(i%4===2) s.sprites.push({t:["palm","palm2","mango","palm"][Math.floor(r*4)],off:1.75+r*1.2});
    if(i%9===4) s.sprites.push({t:"pole",off:1.5});
    if(i%31===12) s.sprites.push({t:"board",off:2.05,text:ads[Math.floor(i/31)%ads.length]});
    if(i%31===27) s.sprites.push({t:"board",off:-2.05,text:ads[(Math.floor(i/31)+3)%ads.length]});
    if(i%41===20) s.sprites.push({t:"house",off:3+r});
    if(i%11===6) s.sprites.push({t:"boat",off:-(3.2+r*2.5)}); });
  for(let k=1;k<4;k++){ const i=Math.floor((START_Z+RACE_LEN*k/4)/SEG); segs[i].sprites.push({t:"mile",off:1.25,text:String(k*100)},{t:"mile",off:-1.25,text:String(k*100)}); }
  segs[Math.floor(START_Z/SEG)+4].gantry="START";
  segs[Math.floor(FINISH_Z/SEG)].gantry="FINISH";
  return segs;
}

/* ================= the race ================= */
function create(o){
  preloadRiders();
  const cv=o.canvas, ctx=cv.getContext("2d",{alpha:false});
  const ui=o.ui||{}; const $u=k=>ui[k]||null;
  const attract=!!o.attract;
  let league=o.league||"pro", raceIdx=o.race||0, autopilot=attract, apWpm=LEAGUES[league].demo;
  let DRAW=attract?130:160, quality=1;
  let segs=[], words=[], keys=[], idx=0, fails=0, status=[], spans=[], trouble=new Set(), acts=[];
  let phase="idle", t0=0, now=0, finishT=null, lights=0, apNext=0, running=true, raf=0;
  let correctCount=0, attemptCount=0, streak=0, lastProgressT=0, swipes=0, dodges=0, readT=[];
  const P={z:START_Z,target:START_Z,v:0,x:0,lean:0,state:"ride",until:0,boostUntil:0,swipeT:-9999,swipeDir:1,copUntil:0,crashT:0};
  let riders=[], obstacles=[], skyOff=0, lastSwipeIdx=-9, lastSwipeT=-9999, tilt=0, shakeAmt=0, parts=[], bursts=[];
  let W=900,H=450,HY=180,CX=450,dpr=1,skyC=null,vignC=null;
  const listeners={};
  const emit=(k,v)=>{ if(k==="finish"&&v&&!v.stopped&&!autopilot&&!little&&!v.rescue) Missed.add(v.trouble); (listeners[k]||[]).forEach(f=>f(v)); };

  /* ---------- Rash GP: word lanes + a pack that fights back ---------- */
  const gp=o.mode==="gp", redline=o.mode==="redline", little=!!o.little; let muteUntil=0, rlPics=[];
  /* ---------- Redline: read a pack of words like a rap; every word kicks the throttle ---------- */
  // speed follows your reading rate over the last couple of seconds (not each word as Chrome delivers it), so its
  // half-second recognition gaps and 2-3 word bursts don't make the bike stall and lurch. KICK/DECAY only move the rev needle.
  const RL={D:780,K:72,WIN:1.6,UP:3.2,DOWN:1.1,KICK:.45,DECAY:2.2,GEARS:[0,45,90,140,190,240,999]};
  let rl={pack:"animals",seed:"",dist:0,v:0,p:0,gear:1,rpm:0,top:0,shiftT:-9999,launch:null,first:null,trace:[],traceT:0,ghost:null,ghostRider:null,miss:0,boost:0,lastGear:1,blipT:-9999};
  let gpLaps=3, rows=[], gpObs=[], gpNitro=[], rivals=[], heat=.4, lapIdx=0, splits=[], gpMissed=0, gpWrong=0, lastPlace=12;
  let gaps=[], shieldBuilt=0, gpSeed="", zapTold=false, custom=null, ghosts=[], track=[], trackT=0, floats=[], atkTold=false, defTold=false, shieldTold=false, crackTold=false, playerAtkCD=0, shieldCharge=0, kos=0, hitsTaken=0, blocks=0, atkTarget=null, projs=[], comment=null, lastRivalAtk=-9999, leaderName="";
  let posCand={p:12,t:0}, draft=0, slingUntil=-99999, blockedMsgT=-9999, duelT=-9999, posFlash=null, crashes=0, duelsWon=0, duelsLost=0;
  let VREF=RACE_LEN/4.6, HUD0=START_Z, HUDLEN=RACE_LEN, FINZ=FINISH_Z;
  const LANE_X=GP.LANES;
  const SAY_PASS=["See ya!","Catch me!","Too slow!","Bye bye!"], SAY_LOSE=["Nooo!","Hey!","No way!","Come back!"];
  function nextPending(){ for(const r of rows){ if(r.state===0&&r.z>P.z+80) return r; } return null; }
  function curRow(){ const r=nextPending(); if(r&&r.z-P.z<=GP.ROW_GAP*SEG*GP.OPEN){ if(r.openT==null&&phase==="race") r.openT=now; return r; } return null; }
  function nextRow(r){ const i=rows.indexOf(r); return i>=0?rows[i+1]||null:null; }
  function laneCenterOf(x){ let b=0; LANE_X.forEach((lx,i)=>{ if(Math.abs(x-lx)<Math.abs(x-LANE_X[b])) b=i; }); return b; }
  function loadGP(lg,laps,gh,cust,seed,circ){
    if((circ||"konkan")!==CIRCUIT||TH.sky!==CIRCUITS[CIRCUIT].th.sky){ setCircuit(circ||"konkan"); fogCache.clear(); rainC=null; if(skyC) buildSky(); }
    gpSeed=String(seed||Math.random().toString(36).slice(2,10));
    custom=cust&&cust.words&&cust.words.length?cust:null; track=[]; trackT=0;
    ghosts=(gh||[]).filter(g=>g&&g.track&&g.track.length>2).map((g,i)=>({name:g.name,track:g.track,kit:g.kit||{...GHOST_KIT[i%2],name:g.name},z:GP.START-2800,x:LANE_X[1],lane:1,done:false}));
    league=lg; gpLaps=laps; apWpm=LEAGUES[lg].demo; const L=GP.lg[lg]; VREF=L.vMax; HUD0=GP.START; HUDLEN=laps*GP.LAP_LEN; FINZ=GP.START+HUDLEN;
    segs=buildGPRoad(laps,DRAW);
    // words: three per gantry (easy / medium / hard), getting tougher lap by lap; no repeats in a race
    const GR=seeded("gp:"+lg+":"+gpSeed), gshuf=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(GR()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    const tiers=WORDPOOL[lg], bags=tiers.map(t=>gshuf(t)), used=new Set();
    const draw=t=>{ t=Math.max(0,Math.min(2,t)); for(const d of [0,-1,1,-2,2]){ const b=bags[Math.max(0,Math.min(2,t+d))]; while(b.length){ const w=b.pop(); if(!used.has(w)){ used.add(w); return w; } } } return gshuf(tiers[t])[0]; };
    rows=[]; gpObs=[]; gpNitro=[];
    const CR=custom?seeded(String(custom.seed||"x")):Math.random, cshuf=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(CR()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    let cq=[]; const ckeys=new Set(custom?custom.words.map(norm):[]); let fbag=[];
    const filler=()=>{ for(let n=0;n<400;n++){ if(!fbag.length) fbag=cshuf(tiers[0].concat(lg==="rookie"?[]:tiers[1].filter(w=>w.length<=6))); const w=fbag.pop(); if(!ckeys.has(norm(w))&&!used.has(w)){ used.add(w); if(used.size>200) used.clear(); return w; } } return "go"; };
    const traffic=["auto","barrel","cow","truck","auto","barrel","bus"];
    for(let lap=0;lap<laps;lap++){ const f=laps===1?0:lap/(laps-1)*(laps===2?1.5:2);
      for(let k=0;k<GP.ROWS;k++){ let words3=[], content=["clear","clear","clear"];
        if(custom){ // a made race: one of the maker's words on the NITRO lane, two easy fillers; same layout for everyone (seeded)
          if(!cq.length) cq=cshuf(custom.words); const w=cq.pop(); const perm=cshuf([0,1,2]);
          words3[perm[0]]=w; content[perm[0]]="nitro"; words3[perm[1]]=filler(); words3[perm[2]]=filler();
          if(CR()<.6) content[perm[1]]="traffic"; else if(CR()<.35) content[perm[1]]=CR()<.55?"book":"coconut"; }
        else { const base=Math.min(2,Math.floor(f)+(GR()<f-Math.floor(f)?1:0));
        const ws=[draw(base-1),draw(base),draw(base+1)].sort((a,b)=>a.length-b.length); // easy, medium, hard
        const perm=gshuf([0,1,2]);
        perm.forEach((lane,d)=>{ words3[lane]=ws[d]; });
        const easyLane=perm[0], hardLane=perm[2], midLane=perm[1];
        if(k>0||lap>0){ if(GR()<.7) content[easyLane]="traffic"; if(GR()<.65) content[hardLane]="nitro"; if(content[easyLane]!=="traffic"&&GR()<.35) content[midLane]="traffic"; else if(GR()<.32) content[midLane]=GR()<.55?"book":"coconut"; } }
        const z=GP.START+lap*GP.LAP_LEN+(GP.FIRST+k*GP.ROW_GAP)*SEG;
        const r={z,lap,k,words:words3,keys:words3.map(norm),content,state:0,chosen:-1,t:0}; rows.push(r);
        content.forEach((c,lane)=>{ if(c==="traffic") gpObs.push({z:z+GP.ROW_GAP*SEG*.18,lane,type:traffic[(k+lane+lap)%traffic.length],hit:false});
                                  if(c==="nitro"||c==="book"||c==="coconut") gpNitro.push({z:z+GP.ROW_GAP*SEG*.1,lane,kind:c,taken:false}); });
      } }
    words=rows.flatMap(r=>r.words); keys=words.map(norm); if(!attract) Voice.setPhrases(words); status=[]; trouble=new Set(); acts=[]; idx=0;
    correctCount=0; attemptCount=0; streak=0; gpMissed=0; gpWrong=0; crashes=0; kos=0; hitsTaken=0; blocks=0; shieldCharge=0; floats=[]; shieldBuilt=0; gaps=[]; zapTold=false; atkTold=false; defTold=false; shieldTold=false; crackTold=false; atkTarget=null; projs=[]; comment=null; lastRivalAtk=-9999; leaderName=""; heat=.4; lapIdx=0; splits=[]; finishT=null; lights=0; draft=0; slingUntil=0; posFlash=null;
    Object.assign(P,{z:GP.START-2800,target:0,v:0,x:0,vx:0,lane:1,lean:0,state:"ride",until:0,boostUntil:0,swipeT:-9999,copUntil:0,shield:GP.ease[lg].shield,shieldFlashT:-9999,weapon:{type:"paper",uses:Infinity},downT:-9999,downDir:1});
    // the pack: in-game riders with personalities; everyone lines up ahead of you
    const crew=shuffled(CHARS), styles=["sprinter","closer","blocker","steady"];
    const skills=shuffled([1,.97,.93,.88,.84,.8,.76,.72,.68,.62,.56]);
    const NUMS=[2,3,4,5,6,8,9,11,12,14,21];
    rivals=crew.slice(0,11).map((c,k)=>({name:c.name,kit:{...c,num:NUMS[k],accent:c.helmet},style:skills[k]>=.97?"closer":styles[k%4],skill:skills[k],
      pack:k<6, base:k<6?[-900,-350,250,700,1200,1700][k]:(k%2?-1:1)*(2600+Math.random()*5000), ph:Math.random()*6,
      z:GP.START-2800+(Math.floor(k/2)+1)*540, v:0, lane:k%3, x:LANE_X[k%3], lastRow:-1, side:0, sayT:-9999, say:null, knockT:-99999, knockDir:1, swipeT:-9999, lean:0, vx:0, attack:null, atkCD:4000+Math.random()*6000, down:null, slowUntil:0}));
    rivals.forEach(r=>{ r.maxShield=1+(r.skill>.9?2:r.skill>.75?1:0); r.shield=r.maxShield; r.shieldT=0; r.weapon=r.style==="blocker"||r.style==="closer"?"book":"paper"; });
    riders=[]; obstacles=[]; skyOff=0; parts=[]; bursts=[]; shakeAmt=0; phase="idle"; lastPlace=12;
    setText("timeChip","0.0s"); setText("wpmChip","0 wpm"); setText("posTxt","12th / 12"); gpUI(true);
  }
  function gpPlace(){ let p=1; rivals.forEach(r=>{ if(r.finishT!=null?(finishT==null||r.finishT<finishT):r.z>P.z) p++; }); return p; }
  let uiKey="", barTick=0;
  function laneTag(r,lane){ const c=r.content[lane]; if(c==="nitro") return ["NITRO","n"]; if(c==="traffic") return ["TRAFFIC","t"]; if(c==="book") return ["DICTIONARY","w"]; if(c==="coconut") return ["COCONUT","w"];
    const rv=rivals.find(v=>v.lane===lane&&v.z>r.z&&v.z<r.z+GP.ROW_GAP*SEG*.8&&v.finishT==null); return rv?[rv.name,"r"]:["CLEAR","c"]; }
  function gpUI(force){
    const r=phase==="race"?nextPending():null, open=!!(r&&r===curRow()), box=$u("lanes");
    if(box){ box.classList.toggle("locked",!!r&&!open); const key=(r?r.z+"|"+r.state+"|"+open:"none")+"|"+P.lane+"|"+phase;
      if(force||key!==uiKey){ uiKey=key; const kids=box.children;
        for(let i=0;i<3;i++){ const el=kids[i]; if(!el) continue; const wEl=el.querySelector("b"), tEl=el.querySelector("i");
          if(r){ wEl.textContent=r.words[i]; wEl.style.fontSize=""; const cw=el.clientWidth-10; if(cw>0&&wEl.scrollWidth>cw){ const f=parseFloat(getComputedStyle(wEl).fontSize); wEl.style.fontSize=Math.max(11,f*cw/wEl.scrollWidth)+"px"; } const [tg,cl]=laneTag(r,i); tEl.textContent=tg; tEl.className="tag-"+cl; }
          else { wEl.textContent=phase==="done"?"FINISH!":phase==="race"?"…":i===1?"Get ready":"·"; tEl.textContent=""; tEl.className=""; }
          el.classList.toggle("here",i===P.lane); } } }
    const bar=$u("signBar"); if(bar&&(force||++barTick%3===0)){ const f=r&&open?Math.max(0,Math.min(1,(r.z-P.z)/(GP.ROW_GAP*SEG*GP.OPEN))):0; bar.style.width=(f*100).toFixed(1)+"%"; }
    setText("lapTxt",`${Math.min(gpLaps,lapIdx+1)}/${gpLaps}`);
    const sh=$u("shield"), sk=P.shield+"|"+shieldCharge; if(sh&&sh._v!==sk){ const up=sh._s!=null&&P.shield>sh._s, dn=sh._s!=null&&P.shield<sh._s; sh._v=sk; sh._s=P.shield;
      [...sh.children].forEach((c,i)=>{ c.classList.toggle("on",i<P.shield); c.classList.toggle("half",i===P.shield&&shieldCharge>0); });
      if(up||dn){ sh.classList.remove("up","dn"); void sh.offsetWidth; sh.classList.add(up?"up":"dn"); }
      const nx=$u("shieldNext"); if(nx) nx.textContent=P.shield>=3?"Full · read clean to keep it":`Read ${2-shieldCharge} more right`; }
    setText("weaponTxt",P.weapon.type==="book"?`Dictionary ×${P.weapon.uses}`:P.weapon.type==="coconut"?"Coconut":"Newspaper");
  }
  function say(rv,list){ if(now-rv.sayT<3500) return; rv.sayT=now; rv.say=list[Math.floor(Math.random()*list.length)]; }
  function chooseLane(r,lane){
    const early=Math.max(0,Math.min(1,(r.z-P.z)/(GP.ROW_GAP*SEG*GP.OPEN)));
    r.state=1; r.chosen=lane; r.t=now; P.lane=lane; if(r.openT!=null) gaps.push(Math.round(now-r.openT)); emit("read",{word:r.words[lane],lane,kind:r.content[lane]}); correctCount++; attemptCount++; streak++; chargeShield();
    heat=Math.min(1,heat+GP.ease[league].gain+.16*early);
    if(draft>=1.2&&now>slingUntil+5000){ slingUntil=now+1300; draft=0; pop("SLINGSHOT!",650,"go"); Sound.tone(300,.35,"sawtooth",.05,600); }
    Sound.tone(620+Math.min(8,streak%10)*40,.07,"square",.035);
    if(streak%10===0){ P.boostUntil=now+2200; shakeAmt=5; pop("NITRO!",700,"go"); Sound.tone(220,.5,"sawtooth",.05,500); }
    gpUI(true);
  }
  function talk(t){ comment={txt:t,t:now}; }
  function chargeShield(){ if(P.shield>=3){ shieldCharge=0; return; } shieldCharge++; if(shieldCharge>=2){ shieldCharge=0; P.shield++; P.shieldUpT=now; Sound.tone(1040,.08,"triangle",.05,200); shieldBuilt++;
    if(P.shield===3) talk("Full energy from clean reading! Hits bounce back now."); else if(!shieldTold){ shieldTold=true; talk("Your reading filled an energy bar! Every 2 words read right adds one."); } } }
  function crackShield(why){ const lost=shieldCharge>0||P.shield>0; shieldCharge=0; if(P.shield>0){ P.shield--; P.shieldFlashT=now; }
    if(lost){ if(!crackTold){ crackTold=true; talk(why==="wrong"?"Wrong word drained your energy. Read carefully to fill it back.":"Missed a sign, so your energy dropped. Read every sign to fill it back."); } } }
  function floatTxt(t,c){ floats.push({t,c,at:now}); if(floats.length>4) floats.shift(); }
  function playerDown(dir,why){ if(P.state==="down") return; P.state="down"; P.downT=now; P.until=now+2000; P.downDir=dir||1; P.v*=.3; heat*=.6; streak=0; shakeAmt=18; P.bump=4;
    Sound.noise(.4,.35); sparks(26,CX,H-12); atkTarget=null; talk(why||"Down! Back on the bike!"); }
  function knockRider(rv,dir){ rv.down={t:now,dir}; rv.attack=null; rv.v*=.3; rv.slowUntil=now+6000; if(atkTarget===rv) atkTarget=null; }
  function hitPower(){ const w=P.weapon.type; return (w==="book"?2:1)+(P.v>GP.lg[league].vMax*.9?1:0)+(streak>=8?1:0); }
  function landHit(rv,power){
    if(rv.down) return;
    const dir=Math.sign(rv.x-P.x)||1;
    shakeAmt=10; bursts.push({x:rv._sx!=null?rv._sx:CX+dir*W*.22,y:rv._sy!=null?rv._sy:H*.6,t:0,dir});
    if(power>rv.shield){ knockRider(rv,dir); kos++; pop("KNOCKOUT!",700,"go"); Sound.noise(.18,.4); Sound.tone(140,.2,"square",.07,-60); talk(`${rv.name} is down!`); say(rv,["Aaargh!","Noooo!","Not again!"]); heat=Math.min(1,heat+.08); }
    else { rv.shield=Math.max(0,rv.shield-1); rv.shieldT=now; rv.v*=.8; rv.knockT=now; rv.knockDir=dir; pop("HIT!",500,"go"); Sound.tone(220,.12,"square",.06,-60); say(rv,["Ouch!","Is that all?","Hey!"]); }
  }
  function playerAttack(rv){
    const w=P.weapon.type, dir=Math.sign(rv.x-P.x)||1; P.swipeT=now; P.swipeDir=dir; rv.attack=null; chargeShield();
    if(w==="coconut"){ projs.push({rv,t0:now,dur:520}); P.swipeDir=rv.x>=P.x?1:-1; Sound.tone(500,.12,"triangle",.05,-200); }
    else landHit(rv,hitPower());
    if(P.weapon.uses!==Infinity&&--P.weapon.uses<=0){ P.weapon={type:"paper",uses:Infinity}; }
    rv.atkWord=null; atkTarget=null; playerAtkCD=now+2600;
  }
  function rivalStrike(rv){
    rv.swipeT=now; rv.attack=null; rv.atkCD=now+6500+Math.random()*4500;
    const dz=rv.z-P.z, dx=Math.abs(rv.x-P.x);
    if(P.state==="down"||Math.abs(dz)>560||dx>1.3){ say(rv,["Missed!","Grr!"]); return; }
    const power=(rv.weapon==="book"?2:1)+(rv.v>P.v*1.08?1:0), dir=Math.sign(P.x-rv.x)||1;
    if(P.shield>0){ // the shield takes the hit and shocks the attacker: the more bars, the harder it bites back
      const lv=P.shield; P.shield=Math.max(0,P.shield-1); P.shieldFlashT=now; P.shieldHit={t:now,dir:-dir,lv,broke:P.shield===0}; blocks++;
      Sound.tone(1300,.1,"square",.05,-500); Sound.noise(.08,.15); shakeAmt=6+lv*2;
      if(lv>=3){ knockRider(rv,-dir); kos++; pop("SHOCKED!",700,"go"); Sound.tone(180,.4,"sawtooth",.06,-120); say(rv,["Aaargh!","Zzzap!","Ouch!"]); talk(`Full energy! ${rv.name} is knocked off the bike!`); }
      else if(lv===2){ rv.knockT=now; rv.knockDir=-dir; rv.v*=.5; rv.stunUntil=now+1600; rv.shield=Math.max(0,(rv.shield||0)-1); rv.vx+=-dir*3; pop("ZAPPED!",600,"go"); say(rv,["Ow!","It bites!","Zzt!"]); talk(`${rv.name} gets zapped by your energy!`); }
      else { rv.knockT=now; rv.knockDir=-dir; rv.v*=.72; rv.stunUntil=now+900; pop("BLOCKED!",600,"go"); say(rv,["What?!","Bounced!","No way!"]); talk(lv===1&&!zapTold?(zapTold=true,"Blocked! 2 or 3 energy bars hit back harder."):`Shield blocks ${rv.name}!`); }
      }
    else { hitsTaken++; P.bump=3; bursts.push({x:CX+dir*-W*.06,y:H*.62,t:0,dir});
      if(power>=GP.ease[league].down) playerDown(dir,`${rv.name} knocks you down!`);
      else { P.state="skid"; P.until=now+650; P.v*=.72; heat=Math.max(0,heat-.12); shakeAmt=10; pop("HIT!",500); Sound.noise(.15,.3); }
      say(rv,["Gotcha!","Take that!","Ha!"]); }
  }
  function gpJudge(h,final,last){
    if(phase!=="race") return 0;
    if(!h||FILLER.has(h)) return 1;
    const hit=k=>isMatch(h,k)||(!final&&last&&k.length>=5&&h.length>=Math.max(4,Math.ceil(k.length*.6))&&k.startsWith(h));
    if(atkTarget&&atkTarget.atkKey&&hit(atkTarget.atkKey)){ playerAttack(atkTarget); return 1; }
    const r=curRow(); if(!r) return 1;
    for(let i=0;i<3;i++) if(hit(r.keys[i])){ chooseLane(r,i); return 1; }
    let lastOk=null; for(const x of rows) if(x.state===1) lastOk=x; if(lastOk&&lastOk.chosen>=0&&sim(h,lastOk.keys[lastOk.chosen])>=.8) return 1; // repeating the last word
    if(!final) return 0;
    gpWrong++; attemptCount++; heat=Math.max(0,heat-GP.ease[league].wrong); streak=0; crackShield("wrong");
    P.state="skid"; P.until=now+420; shakeAmt=6; pop("WRONG!",450); Sound.tone(300,.18,"triangle",.05,-120);
    return 1;
  }
  function updateGP(dt){
    const L=GP.lg[league], finalLap=lapIdx>=gpLaps-1;
    if(phase==="race"||phase==="done") now=performance.now()-t0;
    if(phase==="race"&&finishT==null){ while(now>=trackT){ track.push(Math.round((P.z-GP.START)/10)*3+P.lane); trackT+=250; } }
    if(phase==="race"||phase==="done") for(const g of ghosts){ const t=g.track, i=now/250, a=Math.floor(i), dec=v=>({z:GP.START+Math.floor(v/3)*10,l:((v%3)+3)%3});
      if(a>=t.length-1){ const e=dec(t.at(-1)); g.z=e.z; g.lane=e.l; g.done=true; } else { const p=dec(t[a]), q=dec(t[a+1]); g.z=p.z+(q.z-p.z)*(i-a); g.lane=q.l; }
      g.x+=(LANE_X[g.lane]-g.x)*Math.min(1,dt*5); }
    if(phase==="race"){
      // demo rider: picks the best lane like a good player would
      if(autopilot){ const r=curRow(); if(r&&now>=apNext){ const score=i=>(r.content[i]==="nitro"?3:r.content[i]==="traffic"?-9:1)-(rivals.some(v=>v.lane===i&&v.z>P.z&&v.z<r.z+3000)?1.5:0)+Math.random()*.5;
          if(Math.random()<.05) gpJudge("zzzz",true,false); else { let b=0; for(let i=1;i<3;i++) if(score(i)>score(b)) b=i; chooseLane(r,b); } apNext=now+(60000/apWpm)*(.8+Math.random()*.5); }
        if(atkTarget&&atkTarget.atkWord&&now-atkTarget.atkT>700&&Math.random()<dt*1.5) playerAttack(atkTarget); }
      heat=Math.max(0,heat-GP.ease[league].decay*dt);
      let tv=L.vMin+(L.vMax-L.vMin)*heat; if(P.boostUntil>now) tv*=1.3; if(slingUntil>now) tv*=1.12;
      if(P.state==="skid"){ if(now<P.until) tv*=.55; else P.state="ride"; }
      if(P.state==="crash"){ if(now<P.until) tv*=.25; else P.state="ride"; }
      if(P.state==="down"){ if(now<P.until) tv=now-P.downT<1500?0:L.vMin*.4; else { P.state="ride"; talk("Back in the race!"); } }
      // stuck behind a rider in your lane: you can't ride through them, switch lanes to pass
      let blockedBy=null, draftOn=false;
      for(const rv of rivals){ if(rv.finishT!=null) continue; const dz=rv.z-P.z, same=Math.abs(rv.x-P.x)<.34;
        if(same&&dz>0&&dz<1500) draftOn=true;
        if(same&&dz>0&&dz<420&&rv.v<tv) blockedBy=rv; }
      if(blockedBy){ tv=Math.min(tv,blockedBy.v*.98); P.blockedFor=(P.blockedFor||0)+dt; if(P.blockedFor>.7&&now-blockedMsgT>7000){ blockedMsgT=now; talk("Blocked! Read another lane to pass"); say(blockedBy,["Ha ha!","My lane!","Go around!"]); } }
      if(!blockedBy) P.blockedFor=0;
      draft=draftOn&&now>slingUntil+5000?Math.min(1.2,draft+dt*.8):Math.max(0,draft-dt*.6);
      P.v+=(tv-P.v)*Math.min(1,dt*(tv>P.v?1.8:2.8)); if(blockedBy) P.z=Math.min(P.z+P.v*dt,blockedBy.z-300); else P.z+=P.v*dt;
      // gantry passed without reading: stay in your lane, lose speed
      for(const r of rows){ if(r.z>P.z+80) break; if(r.state===0){ r.state=-1; r.t=now; gpMissed++; streak=0; crackShield("missed"); heat=Math.max(0,heat-GP.ease[league].miss); r.words.forEach(w=>trouble.add(words.indexOf(w))); pop("MISSED!",450,"small"); Sound.tone(180,.2,"sawtooth",.04,-60); } }
      const myLane=laneCenterOf(P.x);
      for(const ob of gpObs){ if(ob.hit) continue; const dz=ob.z-P.z; if(dz<-300) { ob.hit=true; continue; }
        if(dz<160&&dz>-120&&Math.abs(P.x-LANE_X[ob.lane])<.3){ ob.hit=true; crashes++; P.z=Math.max(P.z,ob.z+260); pop("BONK!",650); playerDown(P.x>=LANE_X[ob.lane]?1:-1,`Smashed into the ${ob.type==="cow"?"cow":ob.type==="auto"?"auto":ob.type==="bus"?"bus":ob.type==="truck"?"truck":"barrel"}!`); } }
      for(const nz of gpNitro){ if(nz.taken) continue; const dz=nz.z-P.z; if(dz<-300){ nz.taken=true; continue; }
        if(dz<200&&dz>-150&&Math.abs(P.x-LANE_X[nz.lane])<.32&&P.state!=="down"){ nz.taken=true;
          if(nz.kind==="book"){ P.weapon={type:"book",uses:3}; pop("DICTIONARY!",650,"go"); talk("Dictionary in hand: heavy hits!"); Sound.tone(330,.2,"square",.05,200); }
          else if(nz.kind==="coconut"){ P.weapon={type:"coconut",uses:1}; pop("COCONUT!",650,"go"); talk("Coconut ready: hit the rider ahead!"); Sound.tone(330,.2,"square",.05,200); }
          else { P.boostUntil=now+2400; heat=Math.min(1,heat+.1); shakeAmt=4; pop("NITRO!",600,"go"); Sound.tone(260,.45,"sawtooth",.05,520); } } }
      const d=P.z-GP.START, lapNow=Math.floor(d/GP.LAP_LEN);
      while(lapNow>lapIdx&&lapIdx<gpLaps){ splits.push(Math.round(now)); lapIdx++;
        if(lapIdx===gpLaps-1) talk("Final lap. It's tight!");
        if(lapIdx<gpLaps){ pop(lapIdx===gpLaps-1?"FINAL LAP! TOUGHEST WORDS":"LAP "+(lapIdx+1)+" · TOUGHER WORDS",1400,"go lap"); Sound.tone(880,.2,"square",.05); } }
      if(d>=gpLaps*GP.LAP_LEN&&finishT==null){ finishT=Math.round(now); finish(false); }
      setText("timeChip",(now/1000).toFixed(1)+"s");
      const mins=now/60000; setText("wpmChip",(mins>.05?Math.round(correctCount/mins):0)+" wpm");
      // your attack: a rider alongside (or, with a coconut, the rider ahead) carries a word; read it to strike
      const coco=P.weapon.type==="coconut";
      const valid=rv=>rv&&!rv.down&&rv.finishT==null&&(coco?(rv.z-P.z>250&&rv.z-P.z<3200):(Math.abs(rv.z-P.z)<460&&Math.abs(rv.x-P.x)>.28&&Math.abs(rv.x-P.x)<1.3));
      if(atkTarget&&!valid(atkTarget)){ if(now-atkTarget.atkT>900){ atkTarget.atkWord=null; atkTarget=null; } }
      if(!atkTarget&&P.state!=="down"&&now>playerAtkCD){ let best=null; for(const rv of rivals) if(valid(rv)&&(!best||Math.abs(rv.z-P.z)<Math.abs(best.z-P.z))) best=rv;
        if(best){ const cr=curRow(), tier=WORDPOOL[league][Math.max(0,Math.min(2,lapIdx-1))], cands=tier.filter(w=>w.length<=7&&!(cr&&cr.words.includes(w)));
          const w=cands[Math.floor(Math.random()*cands.length)]||"go"; best.atkWord=w; best.atkKey=norm(w); best.atkT=now; atkTarget=best; if(!atkTold){ atkTold=true; talk(`Read “${w}” to hit ${best.name}!`); } } }
      // rivals attack: wind up (red !) then strike; your shield decides what happens
      for(const rv of rivals){
        if(rv.attack){ if(rv.down||rv.finishT!=null){ rv.attack=null; continue; } if(now-rv.attack.t0>1300) rivalStrike(rv); continue; }
        if(rv.down||rv.finishT!=null||P.state==="down"||now<rv.atkCD||now<4000) continue;
        const dz=rv.z-P.z, dx=Math.abs(rv.x-P.x), aggr=({blocker:.9,closer:finalLap?1.1:.45,sprinter:.55,steady:.3}[rv.style]||.4)*GP.ease[league].aggr;
        if(!rv.hunt&&Math.abs(dz)<2400&&now-lastRivalAtk>2500&&!rivals.some(o=>o.hunt)&&Math.random()<aggr*dt*.7){ rv.hunt=now+5500; say(rv,["Coming for you!","Hey, wait up!","Gotcha soon!"]); }
        if(rv.hunt&&now>rv.hunt){ rv.hunt=0; rv.atkCD=now+5000; }
        if(Math.abs(dz)>400||dx<.28||dx>1.25||now-lastRivalAtk<2500) continue;
        if(Math.random()<(rv.hunt?3:aggr)*dt){ rv.hunt=0; rv.attack={t0:now}; lastRivalAtk=now; if(!defTold){ defTold=true; talk(P.shield>0?`${rv.name} is coming for you. Your energy will block it.`:`${rv.name} is coming! Read words right to fill your energy.`); } say(rv,["Take this!","Watch out!","Here I come!","You're mine!"]); Sound.tone(440,.08,"square",.04); }
      }
      projs=projs.filter(pr=>{ if(now-pr.t0<pr.dur) return true; if(!pr.rv.down) landHit(pr.rv,9); return false; });
      // who's leading: the commentator calls lead changes
      { let lead=P, lz=P.z; for(const rv of rivals) if(rv.finishT==null&&rv.z>lz){ lead=rv; lz=rv.z; } const nm=lead===P?"YOU":lead.name;
        if(nm!==leaderName&&now>3000){ talk(nm==="YOU"?"You take the lead!":`${nm} leads!`); } leaderName=nm; }
    } else if(phase==="done"){ const stopZ=FINZ+60*SEG, room=stopZ-P.z; P.v+=((room>0?Math.min(L.vMin*.8,room*1.2):0)-P.v)*Math.min(1,dt*1.5); P.z=Math.min(stopZ,P.z+P.v*dt); }
    if(phase==="race"||phase==="done"){
      for(const rv of rivals){
        const vs=L.vMin+(L.vMax-L.vMin)*rv.skill*GP.ease[league].pace;
        let vt;
        if(phase==="done"){ vt=vs; }
        else if(finalLap){ const err=(P.z+rv.base*.6)-rv.z, band=Math.max(-.15*L.vMax,Math.min(.15*L.vMax,err*.25)); vt=vs*(rv.style==="closer"?1.06:1)*.7+(P.v+band)*.3; }
        else { const off=rv.base+(rv.pack?650*Math.sin(now/6500+rv.ph):1200*Math.sin(now/9000+rv.ph));
          const err=(P.z+off)-rv.z, band=Math.max(-.4*L.vMax,Math.min(.4*L.vMax,err*(rv.pack?.9:.45)));
          vt=(P.v+band)*.78+vs*.22; if(rv.style==="sprinter"&&lapIdx===0) vt*=1.04; }
        if((rv.hunt||rv.attack)&&!rv.down&&phase==="race"&&P.state!=="down"){ const want=P.z+(rv.z>P.z?140:-140); vt=P.v+Math.max(-.35*L.vMax,Math.min(.35*L.vMax,(want-rv.z)*1.3));
          const adj=[P.lane-1,P.lane+1].filter(i=>i>=0&&i<3&&!gpObs.some(ob=>ob.lane===i&&ob.z>rv.z&&ob.z-rv.z<1500)); if(adj.length&&!adj.includes(rv.lane)) rv.lane=adj[0]; }
        if(now<(rv.stunUntil||0)) vt*=.55;
        if(rv.down){ if(now-rv.down.t<1900) vt=now-rv.down.t<1300?0:L.vMin*.4; else rv.down=null; }
        else if(now<rv.slowUntil&&!finalLap) vt=Math.min(vt,(vs+P.v)*.5);
        if(rv.maxShield&&rv.shield<rv.maxShield&&now-rv.shieldT>6000){ rv.shield++; rv.shieldT=now; }
        // riders can't pass through you either: stuck behind you in your lane
        if(Math.abs(rv.x-P.x)<.34&&P.z-rv.z>0&&P.z-rv.z<380&&vt>P.v) vt=P.v*.98;
        const lead=rivals.find(o=>o!==rv&&o.lane===rv.lane&&o.z>rv.z&&o.z-rv.z<300);
        if(lead){ const free=[0,1,2].filter(i=>i!==rv.lane&&!rivals.some(o=>o!==rv&&o.lane===i&&Math.abs(o.z-rv.z)<320)&&!gpObs.some(ob=>ob.lane===i&&ob.z>rv.z&&ob.z-rv.z<1400));
          if(free.length&&Math.random()<dt*3) rv.lane=free[Math.floor(Math.random()*free.length)]; else vt=Math.min(vt,lead.v); }
        rv.v+=((rv.down?vt:Math.max(L.vMin*.5,vt))-rv.v)*Math.min(1,dt*(rv.down?4:1.6)); rv.z=Math.min(FINZ+70*SEG,rv.z+rv.v*dt);
        if(lead&&rv.lane===lead.lane&&rv.z>lead.z-260) rv.z=lead.z-260;
        if(rv.finishT==null&&rv.z-GP.START>=gpLaps*GP.LAP_LEN) rv.finishT=Math.round(now);
        // lane choice at each gantry: dodge traffic, like nitro, blockers cut in front of you
        const ri=rows.findIndex(r=>r.z>rv.z); const rowIdx=ri<0?rows.length:ri;
        if(rowIdx!==rv.lastRow){ rv.lastRow=rowIdx; const r=rows[rowIdx]; if(r){ const sc=i=>(r.content[i]==="traffic"?-9:r.content[i]==="nitro"?(custom?-3:1.2):0)+Math.random()*1.4; // in a made race the NITRO lane belongs to the reader: rivals keep out so duels are fair
            let b=rv.lane; for(let i=0;i<3;i++) if(sc(i)>sc(b)) b=i;
            if(!custom&&rv.style==="blocker"&&rv.z>P.z&&rv.z-P.z<1600&&r.content[P.lane]!=="traffic") b=P.lane;
            rv.lane=b; } }
        // traffic sitting in its lane: riders swerve around it
        for(const ob of gpObs){ const dz=ob.z-rv.z; if(dz>0&&dz<1200&&ob.lane===rv.lane){ rv.lane=[0,1,2].find(i=>i!==ob.lane&&!gpObs.some(o=>o.lane===i&&Math.abs(o.z-ob.z)<200))??rv.lane; } }
        if(!rv.down){ rv.vx+=((LANE_X[rv.lane]-rv.x)*22-rv.vx*8.5)*Math.min(dt,.05); rv.x+=rv.vx*Math.min(dt,.05); }
        rv.lean+=((Math.max(-.45,Math.min(.45,rv.vx*.42)))-rv.lean)*Math.min(1,dt*8);
        if(!rv.down&&phase==="race"){ const lz=rv.z-P.z, lx=rv.x-P.x; if(lz>-700&&lz<120&&Math.abs(lx)>.35&&Math.abs(lx)<1.5){ P.lookDir=Math.sign(lx); P.lookUntil=now+500; } }
        // side by side contact: bikes bump and bounce apart
        if(!rv.down&&P.state!=="down"&&phase==="race"){ const dz=rv.z-P.z, dx=rv.x-P.x; if(Math.abs(dz)<230&&Math.abs(dx)<.3){ const d=Math.sign(dx)||1, zap=P.shield>=2; rv.vx+=d*(zap?3.6:2.2); P.vx-=d*(zap?.7:1.4); P.bump=2; shakeAmt=Math.max(shakeAmt,5);
          if(now-(rv.bumpT||0)>700){ rv.bumpT=now; if(zap){ rv.v*=.82; rv.knockT=now; rv.knockDir=d; P.shieldFlashT=now; P.shieldHit={t:now,dir:d,lv:P.shield,broke:false}; Sound.tone(1500,.06,"square",.04,-600); say(rv,["Zzt!","Ow, it stings!","Hot!"]); } else { Sound.noise(.06,.18); say(rv,["Oi!","Watch it!","Move!"]); } } } }
        // overtakes trigger taunts
        const side=Math.sign(rv.z-P.z); if(phase==="race"&&rv.side&&side!==rv.side&&Math.abs(rv.z-P.z)<1500){ if(side>0) say(rv,SAY_PASS); else { say(rv,SAY_LOSE); Sound.noise(.08,.06); } }
        rv.side=side; if(rv.say&&now-rv.sayT>1300) rv.say=null;
      }
      if(phase==="race"){ const pl=gpPlace(); setText("posTxt",ord(pl)+" / 12");
        if(pl!==posCand.p){ posCand={p:pl,t:now}; }
        else if(pl!==lastPlace&&now-posCand.t>450&&now>2500){ posFlash={txt:`P${lastPlace} → P${pl}`,good:pl<lastPlace,t:now}; Sound.tone(pl<lastPlace?990:330,.07,"square",.035); lastPlace=pl; } }
    }
    gpUI();
  }
  function drawRow(x,y,w,S,r,isNow){
    const ht=S*1350*W/2; if(ht<4) return;
    const pw=Math.max(1.5,w*.03), top=y-ht, bh=ht*.24;
    ctx.fillStyle="#2b2a33"; ctx.fillRect(x-w*1.2-pw/2,top,pw,ht); ctx.fillRect(x+w*1.2-pw/2,top,pw,ht); ctx.fillRect(x-w*1.2,top-bh*.18,w*2.4,bh*.18);
    for(let i=0;i<3;i++){
      const cx=x+LANE_X[i]*w, bw=w*.6;
      const chosen=r.state===1&&r.chosen===i, faded=r.state===1&&!chosen, missed=r.state===-1;
      const col=chosen?"#36b862":missed?"#e0392b":faded?"#8f8a96":isNow?"#fff4e2":"#d8d2c6";
      ctx.fillStyle="#1b1b22"; rr(ctx,cx-bw/2-2,top-2,bw+4,bh+4,5); ctx.fill();
      ctx.fillStyle=col; rr(ctx,cx-bw/2,top,bw,bh,4); ctx.fill();
      const tg=r.content[i]; if(isNow&&bh>10){ ctx.fillStyle=tg==="nitro"?"#ffd23f":tg==="traffic"?"#e0392b":"#3ec1d3"; ctx.fillRect(cx-bw/2,top+bh-bh*.14,bw,bh*.14); }
      const txt=(chosen?"✓ ":"")+r.words[i];
      let fs=bh*.56; ctx.font=`bold ${fs}px 'Atkinson Hyperlegible', Verdana, sans-serif`; const tw=ctx.measureText(txt).width; if(tw>bw*.92){ fs*=bw*.92/tw; ctx.font=`bold ${fs}px 'Atkinson Hyperlegible', Verdana, sans-serif`; }
      if(fs>=4){ ctx.fillStyle=chosen||missed?"#fff":faded?"#d8d2c6":"#1b1b22"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,cx,top+bh*.47); }
      if(isNow&&i===P.lane&&bh>12){ ctx.strokeStyle="#ffd23f"; ctx.lineWidth=3; rr(ctx,cx-bw/2-6,top-6,bw+12,bh+12,8); ctx.stroke(); }
    }
  }
  function bubble(x,y,txt,h){ const fs=Math.max(11,Math.min(18,h*.13)); ctx.font=`bold ${fs}px 'Atkinson Hyperlegible', Verdana, sans-serif`; const tw=ctx.measureText(txt).width+14;
    x=Math.max(tw/2+4,Math.min(W-tw/2-4,x)); ctx.fillStyle="#fff"; ctx.strokeStyle="#1b1b22"; ctx.lineWidth=2; rr(ctx,x-tw/2,y-fs*1.7,tw,fs*1.7,8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-5,y); ctx.lineTo(x+5,y); ctx.lineTo(x,y+7); ctx.closePath(); ctx.fill(); ctx.fillStyle="#1b1b22"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,x,y-fs*.85); }
  function drawGPHud(){
    floats=floats.filter(f=>now-f.at<1100); for(const f of floats){ const k=(now-f.at)/1100, fs=Math.round(Math.max(16,Math.min(26,W*.026)));
      ctx.globalAlpha=Math.min(1,(1-k)*2.2); ctx.font=`italic ${fs}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.lineWidth=4; ctx.strokeStyle="#1b1b22"; const y=H*.5-k*H*.12; ctx.strokeText(f.t,CX,y); ctx.fillStyle=f.c; ctx.fillText(f.t,CX,y); ctx.globalAlpha=1; }
    for(const pr of projs){ const k=Math.min(1,(now-pr.t0)/pr.dur), sx=CX+(P.swipeDir||1)*20, sy=H*.62, tx=pr.rv._sx!=null?pr.rv._sx:CX, ty=pr.rv._sy!=null?pr.rv._sy:H*.5;
      const x=sx+(tx-sx)*k, y=sy+(ty-sy)*k-Math.sin(k*Math.PI)*H*.18, r=Math.max(5,18*(1-k*.7));
      ctx.fillStyle="#6b4423"; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); ctx.strokeStyle="#3a2412"; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(x,y,r*.6,k*12,k*12+2); ctx.stroke(); }
    if(comment&&now-comment.t<2300&&phase==="race"){ const a=Math.min(1,(2300-(now-comment.t))/300); ctx.globalAlpha=a; const f=Math.round(Math.max(13,Math.min(18,W*.02)));
      ctx.font=`bold ${f}px 'Atkinson Hyperlegible', Verdana, sans-serif`; const tw=ctx.measureText(comment.txt).width+26, cy2=H-f-30;
      ctx.fillStyle="rgba(15,13,20,.8)"; rr(ctx,W/2-tw/2,cy2,tw,f+14,10); ctx.fill(); ctx.fillStyle="#ff6a1a"; ctx.fillRect(W/2-tw/2+8,cy2+5,3,f+4);
      ctx.fillStyle="#fff4e2"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(comment.txt,W/2+4,cy2+(f+14)/2); ctx.globalAlpha=1; }
    // gaps to the riders around you
    const ahead=rivals.filter(r=>r.z>P.z&&r.finishT==null).sort((a,b)=>a.z-b.z)[0], behind=rivals.filter(r=>r.z<=P.z&&r.finishT==null).sort((a,b)=>b.z-a.z)[0];
    const v=Math.max(P.v,1500); const fs=Math.round(Math.max(12,Math.min(16,W*.018)));
    ctx.font=`bold ${fs}px 'Atkinson Hyperlegible', Verdana, sans-serif`; ctx.textBaseline="middle";
    const cy=W<600?36+Math.round(Math.max(28,W*.05))+34:34;
    const chip=(txt,x,col,align)=>{ const tw=ctx.measureText(txt).width+16; const x0=align==="right"?x-tw:x; ctx.fillStyle="rgba(15,13,20,.72)"; rr(ctx,x0,cy,tw,fs+12,8); ctx.fill(); ctx.fillStyle=col; ctx.textAlign="left"; ctx.fillText(txt,x0+8,cy+(fs+12)/2); };
    const gapTxt=dz=>{ const t=dz/v; return t<.1?"side by side":t.toFixed(1)+"s"; };
    if(phase==="race"&&W>=600){ if(ahead) chip(`▲ ${ahead.name} ${gapTxt(ahead.z-P.z)}`,W/2+6,"#ffd23f","left"); if(behind) chip(`▼ ${behind.name} ${gapTxt(P.z-behind.z)}`,W/2-6,"#fff4e2","right"); }
    if(draft>=1.2&&phase==="race"&&W>=600){ const t="SLIPSTREAM · READ TO SLINGSHOT"; const tw=ctx.measureText(t).width+16; ctx.fillStyle=draft>=1.2?"#3ec1d3":"rgba(15,13,20,.72)"; rr(ctx,W/2-tw/2,cy+fs+18,tw,fs+10,8); ctx.fill(); ctx.fillStyle=draft>=1.2?"#1b1b22":"#9fe6ef"; ctx.textAlign="center"; ctx.fillText(t,W/2,cy+fs+18+(fs+10)/2); }
    if(posFlash&&now-posFlash.t<1100){ const k=(now-posFlash.t)/1100; ctx.globalAlpha=1-k*k; ctx.font=`italic ${Math.round(Math.max(22,W*.034))}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="left"; ctx.textBaseline="top";
      const yy=W<600?cy+fs+20:36+Math.round(Math.max(28,W*.05))+6; ctx.lineWidth=5; ctx.strokeStyle="#1b1b22"; ctx.strokeText(posFlash.txt,16,yy); ctx.fillStyle=posFlash.good?"#3cff6a":"#ff6a5a"; ctx.fillText(posFlash.txt,16,yy); ctx.globalAlpha=1; }
  }

  /* ---------- text + UI ---------- */
  const lastTxt={};
  function setText(k,v){ const el=$u(k); if(!el) return; if(lastTxt[k]!==v){ lastTxt[k]=v; el.textContent=v; } }
  let popTimer=null;
  function pop(txt,ms=800,cls=""){ emit("pop",txt); const p=$u("pop"); if(!p) return; p.className="pop "+cls; p.textContent=txt; clearTimeout(popTimer); if(ms) popTimer=setTimeout(()=>{p.textContent="";},ms); }
  function renderVeil(){ const p=$u("para"); if(!p) return; p.innerHTML=""; const v=document.createElement("span"); v.className="veil";
    words.slice(0,40).forEach(w=>{const i=document.createElement("i"); i.style.width=Math.min(140,w.length*12+10)+"px"; v.appendChild(i);}); p.appendChild(v); }
  function renderPara(){ if(redline){ renderTicker(); return; } const p=$u("para"); if(!p) return; p.innerHTML=""; spans=[];
    p.classList.toggle("long",words.length>45); p.scrollTop=0;
    words.forEach(w=>{const s=document.createElement("span"); s.className="w"; s.textContent=w; spans.push(s); p.appendChild(s); p.appendChild(document.createTextNode(" "));}); paintWords(); }
  function paintWords(from=0){ for(let i=Math.max(0,from);i<spans.length;i++){ let c="w";
    if(i<idx) c+=status[i]==="miss"?" done miss":" done"; else if(i===idx){ c+=" cur"; if(acts[i]) c+=" act-"+acts[i].type; } if(spans[i].className!==c) spans[i].className=c; }
    if(redline){ tickerMove(); return; }
    // long passages: a three-line window that follows the word you're on
    const p=$u("para"), s=spans[Math.min(idx,spans.length-1)]; if(p&&s&&words.length>45){ const lh=s.offsetHeight||30, t=Math.max(0,s.offsetTop-lh*.9); if(Math.abs(p.scrollTop-t)>4) p.scrollTop=t; } }
  function shakeWord(i){ const s=spans[i]; if(!s) return; s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake"); }
  const zOfWord=k=>START_Z+(k/words.length)*RACE_LEN;
  let lastArc=-1,lastNitro=-1;
  function dashUpdate(kmh){
    setText("kmh",String(kmh));
    const arc=$u("arc"); if(arc){ const a=Math.round(Math.min(100,kmh/260*100)); if(a!==lastArc){ lastArc=a; arc.setAttribute("stroke-dasharray",a+" 100"); } }
    const nb=$u("nitroBar"); if(nb){ const n=phase==="race"?streak%10:0; if(n!==lastNitro){ lastNitro=n; nb.style.width=(n*10)+"%"; setText("streakTxt",n+"/10"); } }
    const nw=$u("nitroWrap"); if(nw) nw.classList.toggle("full",P.boostUntil>now&&phase==="race");
  }

  /* ---------- judging ---------- */
  function advance(asMiss){
    status[idx]=asMiss?"miss":"ok"; if(asMiss||fails>0) trouble.add(idx); if(!asMiss) correctCount++;
    const a=acts[idx]; if(a&&a.type==="dodge") a.ob.cleared=true; if(a&&a.type==="swipe") a.r.bound=-1;
    const was=idx; idx++; fails=0; lastProgressT=now; if(!asMiss){ readT.push(now); if(readT.length>12) readT.shift(); } P.target=Math.max(P.target,zOfWord(idx)); paintWords(was);
  }
  function sparks(n,x,y){ for(let i=0;i<n;i++) parts.push({x,y,vx:(Math.random()-.5)*520,vy:-Math.random()*380-60,life:1,k:"spark"}); }
  function dust(n,x,y){ for(let i=0;i<n;i++) parts.push({x,y,vx:(Math.random()-.5)*160,vy:-Math.random()*60,life:1,k:"dust",r:4+Math.random()*8}); }
  function crash(label){ P.state="crash"; P.until=now+950; P.crashT=now; P.v*=.15; streak=0; shakeAmt=16; pop(label,700); Sound.noise(.35,.32); sparks(26,CX,H-12); }
  function skid(label){ P.state="skid"; P.until=now+520; P.z=Math.max(START_Z,P.z-260); P.v*=.4; streak=0; shakeAmt=7; pop(label,600); Sound.tone(500,.2,"triangle",.05,-300); dust(10,CX,H-8); }
  function siren(){ [0,300,600].forEach(d=>setTimeout(()=>{Sound.tone(880,.14,"triangle",.04); setTimeout(()=>Sound.tone(660,.14,"triangle",.04),150);},d)); }
  function cop(){ P.copUntil=now+3500; pop("GRAMMAR COP!",800,"small"); siren(); }
  function judge(h,next,final,last){
    if(phase!=="race"||idx>=words.length) return 0;
    if(!h||FILLER.has(h)) return 1;
    const w=keys[idx];
    if(isMatch(h,w)){ ok(); return 1; }
    if(next&&sim(h+next,w)>=.75){ ok(); return 2; }
    if(!final&&last&&w.length>=5&&h.length>=Math.max(4,Math.ceil(w.length*.6))&&w.startsWith(h)){ ok(); return 1; }
    if(idx>0&&sim(h,keys[idx-1])>=.8) return 1;
    for(let k=1;k<=2&&idx+k<words.length;k++){
      if(sim(h,keys[idx+k])>=.8&&keys[idx+k].length>=2){
        const allShort=keys.slice(idx,idx+k).every(s=>s.length<=3);
        if(!final&&!allShort) return 0;
        for(let j=0;j<k;j++) advance(!allShort);
        if(!allShort) cop();
        ok(); return 1;
      }
    }
    if(!final) return 0;
    attemptCount++; fails++; shakeWord(idx);
    const a=acts[idx];
    if(fails>=3){ advance(true); cop(); return 1; }
    if(a&&a.type==="dodge"){ crash("BONK!"); Sound.tone(440,.12,"square",.05); setTimeout(()=>Sound.tone(440,.18,"square",.05),160); }
    else if(a&&a.type==="swipe") skid("SWIPED!");
    else sim(h,w)>=UNCLEAR ? skid("SKID!") : crash("CRASH!");
    return 1;
    function ok(){
      attemptCount++; const a=acts[idx], fixed=fails>0; advance(false); streak++;
      if(P.state==="ride") P.v=Math.max(P.v,Math.min(RACE_LEN/(P.boostUntil>now?3:4.6),(P.target-P.z)*3.4)); // the bike moves the moment the word lands
      if(a&&a.type==="swipe") doSwipe(a.r);
      else if(a&&a.type==="dodge"){ dodges++; Sound.tone(700,.08,"square",.04,200); Sound.noise(.15,.08); }
      if(fixed){ P.boostUntil=now+1100; if(!a) pop("NICE SAVE!",600); }
      else if(streak%10===0){ P.boostUntil=now+2000; shakeAmt=5; pop("NITRO!",700,"go"); Sound.tone(220,.5,"sawtooth",.05,500); }
    }
  }
  function doSwipe(r){ swipes++; P.swipeT=now; lastSwipeIdx=idx; lastSwipeT=now; r.knockDir=Math.sign(r.x)||1; P.swipeDir=r.knockDir; r.stunUntil=now+1700; r.knockT=now; r.penalty+=3;
    shakeAmt=9; bursts.push({x:CX+r.knockDir*W*.26,y:H*.6,t:0,dir:r.knockDir}); pop("SWIPE!",600,"go"); Sound.noise(.12,.35); Sound.tone(160,.15,"square",.06,-80); }

  /* ---------- voice hookup for the race ---------- */
  let consumed=[];
  // would this heard word move the race on right now? (no side effects)
  function wants(h,last){ if(phase!=="race"||!h) return false; const pre=k=>last&&k.length>=5&&h.length>=Math.max(4,Math.ceil(k.length*.6))&&k.startsWith(h);
    if(redline) return idx<keys.length&&(isMatch(h,keys[idx])||pre(keys[idx])||(last&&keys[idx].length>=4&&h.length>=3&&h.length>=Math.ceil(keys[idx].length*.45)&&keys[idx].startsWith(h)));
    if(gp){ if(atkTarget&&atkTarget.atkKey&&(isMatch(h,atkTarget.atkKey)||pre(atkTarget.atkKey))) return true; const r=curRow(); return !!r&&r.keys.some(k=>isMatch(h,k)||pre(k)); }
    return idx<keys.length&&(isMatch(h,keys[idx])||pre(keys[idx])); }
  // every word already taken from the voice, newest last. Chrome on Android often starts each new result by repeating
  // what it already sent ("cat" → "cat dog" → "cat dog cow" as three results); without this the game re-read those old
  // words against the next one, stalled, and made the reader say words again.
  let hist=[];
  const take=t=>{ hist.push(t); if(hist.length>40) hist.shift(); };
  function repeatedLead(toks){ let best=0;
    for(let L=Math.min(toks.length,hist.length);L>=1;L--){ let ok=true; for(let i=0;i<L;i++) if(sim(toks[i],hist[hist.length-L+i])<.75){ ok=false; break; } if(ok){ best=L; break; } }
    // a word repeated on purpose (the next word really is the same as the last one) is still read
    return best&&!wants(toks[0],false)?best:0; }
  function voiceHandler(e){
    if(e.reset){ consumed=[]; hist=[]; return; }
    let shown="";
    for(let r=e.resultIndex;r<e.results.length;r++){ const res=e.results[r], txt=res[0].transcript; shown=txt;
      let toks=txt.trim().split(/\s+/).map(norm).filter(Boolean);
      if(e.fast&&toks.includes("unk")){ const oov=window.RRFast.oov(), want=gp?(curRow()||{keys:[]}).keys.find(k=>oov.has(k)):keys[idx]&&oov.has(keys[idx])?keys[idx]:null; toks=toks.map(t=>t==="unk"?(want||"zzunk"):t); }
      if(phase!=="race"){ for(let k=consumed[r]||0;k<toks.length;k++) take(toks[k]); consumed[r]=toks.length; continue; }
      let c=consumed[r];
      if(c==null){ c=repeatedLead(toks); }
      else if(c>toks.length) c=toks.length;
      const c0=c;
      while(c<toks.length){ const lastTok=!res.isFinal&&c===toks.length-1; const used=gp?gpJudge(toks[c],res.isFinal,lastTok):redline?rlJudge(toks[c],toks[c+1],res.isFinal,lastTok):judge(toks[c],toks[c+1],res.isFinal,lastTok);
        if(used){ c+=used; continue; }
        // No lag on a misheard word: Chrome only sends a "final" at a pause, so one wrong word in the live (interim) text
        // used to hold everything after it until the reader stopped. If a later word in the live text is the one we
        // want, skip the stray word and carry on straight away.
        let j=-1; for(let k=c+1;k<=Math.min(c+3,toks.length-1);k++) if(wants(toks[k],!res.isFinal&&k===toks.length-1)){ j=k; break; }
        if(j<0) break; c=j; }
      for(let k=c0;k<c;k++) take(toks[k]);
      consumed[r]=c; }
    if(shown) setText("heard","Heard: "+(e.shown||shown));
  }

  /* ---------- Redline ---------- */
  function loadRL(pack,lg,seed,ghost,custom){
    if(little){ rl.pack=LITTLE[pack]?pack:"animals"; league="little"; apWpm=LEAGUES.little.demo; }
    else { rl.pack=PACKS[pack]?pack:"animals"; league=LEAGUES[lg]&&lg!=="little"?lg:"pro"; apWpm=LEAGUES[league].demo*1.35; }
    rl.seed=String(seed||Math.random().toString(36).slice(2,10)).replace(/[^a-z0-9]/g,"").slice(0,16)||"x";
    const R=seeded("rl:"+rl.pack+":"+league+":"+rl.seed), sh=a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(R()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
    const src=Array.isArray(custom)&&custom.length?custom.slice(0,60):little?LITTLE[rl.pack].words.map(x=>x[0]):PACKS[rl.pack][league]; let list=[];
    // one full pack before any word comes round again, and never a repeat within 20 words
    while(list.length<140){ const b=sh(src); for(let i=0;i<b.length;i++){ const back=list.slice(-20); if(back.includes(b[i])){ const j=b.findIndex((w,k)=>k>i&&!back.includes(w)); if(j>0) [b[i],b[j]]=[b[j],b[i]]; } list.push(b[i]); } }
    words=list.slice(0,little?LITTLE_N:140); keys=words.map(norm); if(little){ const m=new Map(LITTLE[rl.pack].words); rlPics=words.map(w=>m.get(w)||""); } if(!attract) Voice.setPhrases(words.slice(0,100)); status=words.map(()=>"todo"); trouble=new Set(); acts=new Array(words.length).fill(null);
    idx=0; fails=0; readT=[]; correctCount=0; attemptCount=0; streak=0; finishT=null; lights=0; obstacles=[]; parts=[]; bursts=[]; shakeAmt=0; skyOff=0;
    VREF=RACE_LEN*(300/3.6)/RL.D; HUD0=START_Z; HUDLEN=RACE_LEN; FINZ=FINISH_Z;
    segs=buildDragRoad(DRAW);
    Object.assign(P,{z:START_Z,target:START_Z,v:0,x:-.42,vx:0,lean:0,state:"ride",until:0,boostUntil:0,swipeT:-9999,copUntil:0});
    Object.assign(rl,{dist:0,v:0,p:0,gear:1,rpm:0,top:0,shiftT:-9999,launch:null,first:null,trace:[],traceT:0,miss:0,boost:0,hits:[]});
    rl.custom=!!(Array.isArray(custom)&&custom.length);
    rl.ghost=ghost&&Array.isArray(ghost.trace)&&ghost.trace.length>2?ghost:null;
    riders=rl.ghost?[{name:String(rl.ghost.name||"GHOST").toUpperCase().slice(0,16),x:.42,lane:.42,z:START_Z,jacket:"#7ff0ff",helmet:"#e8fbff",paint:"#2aa7c0",accent:"#7ff0ff",skin:["teal",-10,1.15],ghostly:true,knockT:-99999,knockDir:1,bound:-1,finishT:null,sp:0}]:[];
    rl.ghostRider=riders[0]||null;
    phase="idle"; setText("heard",""); setText("timeChip","0.0s"); setText("wpmChip","0 wpm"); renderTicker(); drawDial();
  }
  function rlHit(){
    attemptCount++; advance(false); streak++; rl.hits.push(now);
    if(rl.first==null){ rl.first=now; rl.launch=now<900?"perfect":now<1700?"good":"late";
      if(rl.launch==="perfect"){ rl.v+=22; rl.p+=.35; shakeAmt=6; pop("PERFECT LAUNCH!",800,"go"); Sound.noise(.2,.2); } else if(rl.launch==="good") pop("GOOD LAUNCH",600); }
    rl.p=Math.min(1.6,rl.p+RL.KICK);
    if(streak%12===0){ rl.boost=now+1600; P.boostUntil=now+1600; shakeAmt=5; pop("NITRO!",650,"go"); Sound.tone(220,.45,"sawtooth",.05,500); }
    if(autopilot) Sound.tone(260+rl.rpm*420,.045,"square",.022,90);
  }
  function littleJudge(h,next,final){
    if(phase!=="race"||idx>=words.length) return 0;
    if(!h||FILLER.has(h)||performance.now()<muteUntil) return 1;    // the game's own "hear it" voice doesn't count
    const w=keys[idx];
    if(isMatch(h,w)){ rlHit(); return 1; }
    if(next&&sim(h+next,w)>=.75){ rlHit(); return 2; }
    if(idx>0&&sim(h,keys[idx-1])>=.8) return 1;
    if(!final) return 0;
    attemptCount++; fails++; trouble.add(idx); shakeWord(idx); pop(fails>=2?"LISTEN!":"TRY AGAIN!",520,"small"); Sound.tone(330,.12,"triangle",.04,60);
    return 1; }
  function rlSkip(){ rl.miss++; advance(true); }
  function rlJudge(h,next,final,last){
    if(little) return littleJudge(h,next,final);
    if(phase!=="race"||idx>=words.length) return 0;
    if(!h||FILLER.has(h)) return 1;
    const w=keys[idx];
    if(isMatch(h,w)){ rlHit(); return 1; }
    if(next&&sim(h+next,w)>=.75){ rlHit(); return 2; }
    // speed game: take a word the moment its first sounds show up in the live text ("pengu" for penguin)
    if(!final&&last&&w.length>=4&&h.length>=3&&h.length>=Math.ceil(w.length*.45)&&w.startsWith(h)){ rlHit(); return 1; }
    // two words run together ("catdog", "sea horse" style splits are handled above)
    if(idx+1<words.length&&h.length>=6&&sim(h,w+keys[idx+1])>=.8){ rlHit(); rlHit(); return 1; }
    if(idx>0&&sim(h,keys[idx-1])>=.8) return 1;
    // skipped a word or two to keep the flow: keep going, the skipped ones count as missed
    for(let k=1;k<=2&&idx+k<words.length;k++) if(keys[idx+k].length>=3&&sim(h,keys[idx+k])>=.8){ if(!final&&last) return 0; for(let j=0;j<k;j++) rlSkip(); rlHit(); return 1; }
    if(!final) return 0;
    attemptCount++; fails++; shakeWord(idx); streak=0;
    rl.p=0; rl.v*=.93; P.bump=1; pop("BOG!",420,"small"); Sound.tone(140,.2,"sawtooth",.05,-60);
    if(fails>=2) rlSkip();
    return 1;
  }
  function updateRL(dt){
    if(phase==="race"){ now=performance.now()-t0;
      if(autopilot&&idx<words.length&&now>=apNext){ const w=keys[idx]; rlJudge(w,null,true,false); apNext=now+(60000/apWpm)*(.75+Math.random()*.5)*(w.length>7?1.35:1); }
      rl.p-=rl.p*Math.min(1,RL.DECAY*dt);
      while(rl.hits.length&&rl.hits[0]<now-(RL.WIN+1.4)*1000) rl.hits.shift();
      // the speech service hands words over up to a second late: hold the pace through that gap instead of letting the
      // bike sag every time it goes quiet for a moment. Only a real stop (1.2s with no new word) lets the speed drop.
      const lastHit=rl.hits.length?rl.hits[rl.hits.length-1]:null, end=lastHit!=null&&now-lastHit<1200?Math.min(now,lastHit+350):now;
      const win=rl.first==null?RL.WIN:Math.max(.6,Math.min(RL.WIN,(end-rl.first)/1000+.35)), rate=rl.hits.filter(t=>t>=end-win*1000&&t<=end).length/win;
      if(little){ // every word read zooms the bike one stretch on, then it waits for the next word: no speed to keep up
        const tgt=RL.D*idx/words.length, gap=tgt-rl.dist, tv=gap>.3?Math.max(60,Math.min(rl.boost>now?240:200,gap*3.4)):0;
        rl.v=Math.max(0,rl.v+(tv-rl.v)*Math.min(1,dt*(tv>rl.v?5:3))); rl.dist=Math.min(tgt,rl.dist+rl.v/3.6*dt); if(gap<=.3&&idx>=words.length) rl.dist=RL.D; }
      else { const tv=Math.min(320,RL.K*rate*(rl.boost>now?1.3:1)); rl.v=Math.max(0,rl.v+(tv-rl.v)*Math.min(1,dt*(tv>rl.v?RL.UP:RL.DOWN)));
      rl.dist+=rl.v/3.6*dt; } rl.top=Math.max(rl.top,rl.v);
      while(now>=rl.traceT){ rl.trace.push(Math.round(rl.dist*10)); rl.traceT+=100; }
      if(rl.dist>=RL.D&&finishT==null){ finishT=now; finish(false); }
      setText("timeChip",(now/1000).toFixed(1)+"s"); const mins=now/60000; setText("wpmChip",(mins>.05?Math.round(correctCount/mins):0)+" wpm");
    } else if(phase==="done"){ now=performance.now()-t0; rl.p=0; rl.v=Math.max(0,rl.v-rl.v*dt*.9); rl.dist+=rl.v/3.6*dt; }
    else now=0;
    // gearbox: up through six gears as the speed climbs; the rev needle drops on each shift
    const G=RL.GEARS; let g=rl.gear; while(g<6&&rl.v>=G[g]) g++; while(g>1&&rl.v<G[g-1]-6) g--;
    if(g>rl.gear&&phase==="race"){ rl.shiftT=performance.now(); Sound.noise(.05,.1); Sound.tone(520,.06,"square",.03,-200); }
    rl.gear=g; const lo=G[g-1], hi=g<6?G[g]:300, fr=Math.max(0,Math.min(1,(rl.v-lo)/(hi-lo)));
    const tr=Math.min(1,.14+.7*fr+.2*Math.min(1,rl.p)); rl.rpm+=(tr-rl.rpm)*Math.min(1,dt*16);
    P.z=START_Z+rl.dist/RL.D*RACE_LEN; P.target=P.z; P.v=rl.v/3.6*RACE_LEN/RL.D;
    const gr=rl.ghostRider; if(gr&&rl.ghost){ const t=rl.ghost.trace, i=now/100, a=Math.floor(i), pz=gr.z;
      const d=a>=t.length-1?t[t.length-1]/10:(t[a]+(t[a+1]-t[a])*(i-a))/10;
      gr.z=START_Z+Math.min(d,RL.D+60)/RL.D*RACE_LEN; gr.sp=phase==="race"?Math.min(1.2,Math.max(0,gr.z-pz)/Math.max(dt,1e-3)/VREF):0;
      if(gr.finishT==null&&d>=RL.D) gr.finishT=rl.ghost.ms; }
  }
  // the words sit in lines like song lyrics; the line you're on stays at the top and the block slides up as you finish each line,
  // so two or three lines are always waiting below and fast readers never have to stop for the screen
  let tickTrack=null;
  function renderTicker(){ const t=$u("ticker"); if(!t) return; t.innerHTML=""; spans=[]; tickTrack=null;
    if(phase!=="race"){ const v=document.createElement("div"); v.className="tk-veil"; v.textContent=(little?LITTLE:PACKS)[rl.pack].name+" · words appear on GO"; t.appendChild(v); return; }
    const tr=document.createElement("div"); tr.className="tk-track"; t.appendChild(tr); tickTrack=tr; tickY=-1;
    words.forEach(w=>{ const s=document.createElement("span"); s.className="w"; s.textContent=w; spans.push(s); tr.appendChild(s); }); paintWords(); }
  let tickY=-1;
  function tickerMove(){ const s=spans[Math.min(idx,spans.length-1)]; if(!tickTrack||!s) return;
    const y=s.offsetTop; if(y!==tickY){ tickY=y; tickTrack.style.transform=`translateY(${-y}px)`; } }
  // the big dial: speed needle, rev ring, gear, shift lights
  function drawDial(){ const c=$u("dial"); if(!c) return;
    const bw=c.clientWidth, bh=c.clientHeight; if(!bw||!bh) return; const d=Math.min(2,window.devicePixelRatio||1), w=Math.round(bw*d), h=Math.round(bh*d);
    if(c.width!==w||c.height!==h){ c.width=w; c.height=h; }
    const tn=performance.now(), dk=[Math.round(rl.v),Math.round(rl.rpm*68),rl.gear,tn-rl.shiftT<420,rl.rpm>.9&&phase==="race"&&Math.floor(tn/80)%2,rl.boost>now&&phase==="race",w,h].join("|");
    if(dk===drawDial.k) return; drawDial.k=dk; // only repaint the dial when something on it changed
    const g=c.getContext("2d"); g.clearRect(0,0,w,h);
    const R=Math.min(w/2,h/2.1)*.97, cx=w/2, cy=h-R*1.02, a0=Math.PI*.78, sw=Math.PI*1.44, A=t=>a0+sw*t, pt=(a,r)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r];
    g.fillStyle="#141118"; g.beginPath(); g.arc(cx,cy,R,0,7); g.fill(); g.strokeStyle="#000"; g.lineWidth=R*.04; g.stroke();
    const N=34, lit=rl.rpm*N;
    for(let i=0;i<N;i++){ const t=i/N, red=t>=.82; g.strokeStyle=i<lit?(red?"#ff3b2f":t>.6?"#ffd23f":"#3ec1d3"):(red?"#4a1714":"#2c2832"); g.lineWidth=R*.11; g.beginPath(); g.arc(cx,cy,R*.87,A(t),A((i+.72)/N)); g.stroke(); }
    g.textAlign="center"; g.textBaseline="middle";
    for(let s=0;s<=300;s+=20){ const a=A(s/300), big=s%60===0, [x1,y1]=pt(a,R*.74), [x2,y2]=pt(a,R*(big?.63:.68)); g.strokeStyle=big?"#e9e1d3":"#7d7588"; g.lineWidth=big?R*.028:R*.014;
      g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); if(big){ const [x,y]=pt(a,R*.51); g.fillStyle="#cfc6b8"; g.font=`${Math.round(R*.1)}px 'Racing Sans One',sans-serif`; g.fillText(String(s),x,y); } }
    const lights=[.5,.6,.7,.78,.86], hot=rl.rpm>.9&&phase==="race", blink=Math.floor(tn/80)%2===0;
    lights.forEach((th,i)=>{ const x=cx+(i-2)*R*.14, y=cy-R*.27, on=hot?blink:rl.rpm>=th, col=hot?"#ff3b2f":i<2?"#3cff6a":i<4?"#ffd23f":"#ff3b2f";
      g.fillStyle=on?col:"#3a3542"; g.beginPath(); g.arc(x,y,R*.052,0,7); g.fill(); if(on){ g.fillStyle="rgba(255,255,255,.45)"; g.beginPath(); g.arc(x-R*.015,y-R*.015,R*.017,0,7); g.fill(); } });
    const sv=Math.min(300,rl.v), na=A(sv/300), [nx,ny]=pt(na,R*.72), [bx,by]=pt(na+Math.PI,R*.12);
    g.strokeStyle="#ff6a1a"; g.lineCap="round"; g.lineWidth=R*.05; g.beginPath(); g.moveTo(bx,by); g.lineTo(nx,ny); g.stroke(); g.lineCap="butt";
    g.fillStyle="#2c2832"; g.beginPath(); g.arc(cx,cy,R*.1,0,7); g.fill(); g.fillStyle="#ff6a1a"; g.beginPath(); g.arc(cx,cy,R*.05,0,7); g.fill();
    const nit=rl.boost>now&&phase==="race";
    g.fillStyle=nit?"#7ff0ff":"#fff4e2"; g.font=`italic ${Math.round(R*.34)}px 'Racing Sans One',sans-serif`; g.fillText(String(Math.round(rl.v)),cx,cy+R*.34);
    g.fillStyle="#9a92a6"; g.font=`bold ${Math.round(R*.075)}px Verdana,sans-serif`; g.fillText(nit?"NITRO":"KM/H",cx,cy+R*.55);
    const fl=tn-rl.shiftT<420, bxw=R*.56, bxh=R*.2; g.fillStyle=fl?"#ffd23f":"#26222d"; rr(g,cx-bxw/2,cy+R*.76-bxh/2,bxw,bxh,R*.05); g.fill();
    g.fillStyle=fl?"#1b1b22":"#ffd23f"; g.font=`italic ${Math.round(R*.15)}px 'Racing Sans One',sans-serif`; g.fillText("GEAR "+rl.gear,cx,cy+R*.77);
  }
  function rlHUD(){ const fs=Math.round(Math.max(24,W*.042)), left=Math.max(0,Math.round((RL.D-rl.dist)*402/RL.D));
    ctx.textBaseline="top"; ctx.lineWidth=5; ctx.strokeStyle="#1b1b22";
    ctx.font=`italic ${fs}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="left"; const t1=left+" m"; ctx.strokeText(t1,16,34); ctx.fillStyle="#fff4e2"; ctx.fillText(t1,16,34);
    const gr=rl.ghostRider; if(gr&&phase!=="idle"){ const gapM=Math.round((P.z-gr.z)/RACE_LEN*402), t2=(gapM>=0?"+":"")+gapM+" m";
      ctx.textAlign="right"; ctx.strokeText(t2,W-16,34); ctx.fillStyle=gapM>=0?"#3cff6a":"#ff8a7a"; ctx.fillText(t2,W-16,34);
      ctx.font=`${Math.round(fs*.42)}px 'Racing Sans One','Arial Black',sans-serif`; const t3="vs "+gr.name; ctx.lineWidth=4; ctx.strokeText(t3,W-16,34+fs*1.02); ctx.fillStyle="#fff4e2"; ctx.fillText(t3,W-16,34+fs*1.02); }
    const st=performance.now()-rl.shiftT; if(st<650&&phase==="race"){ const a=st<380?1:1-(st-380)/270; ctx.globalAlpha=a; ctx.textAlign="center"; ctx.font=`italic ${Math.round(fs*1.05)}px 'Racing Sans One','Arial Black',sans-serif`;
      const t4=["","1ST","2ND","3RD","4TH","5TH","6TH"][rl.gear]+" GEAR"; ctx.lineWidth=6; ctx.strokeText(t4,W/2,H*.2-st*.03); ctx.fillStyle="#ffd23f"; ctx.fillText(t4,W/2,H*.2-st*.03); ctx.globalAlpha=1; }
  }

  /* ---------- race setup ---------- */
  function placeObstacles(){
    obstacles=[]; const types=["auto","cow","truck","bus","barrel","auto","cow"]; let k=4, n=0;
    while(k<words.length-2){ const side=n%2?-.68:.68, z=zOfWord(k)+(RACE_LEN/words.length)*.62;
      const s=segs[Math.floor(z/SEG)]; const type=s&&s.bridge&&types[n%types.length]==="cow"?"auto":types[n%types.length];
      const ob={k,type,z,side,cleared:false}; obstacles.push(ob); acts[k]={type:"dodge",ob}; n++; k+=5+((k*7)%4); }
  }
  function loadText(text,lg,ghost){ o.text=text; o.ghost=ghost||null; load(lg,0); }
  function load(lg,ri){
    league=lg; raceIdx=ri; apWpm=LEAGUES[league].demo;
    const R=RACES[raceIdx]; segs=buildRoad(raceIdx+1,R.bridge,DRAW);
    const text=o.text||R[league]; words=text.split(/\s+/).filter(Boolean); keys=words.map(norm); if(!attract) Voice.setPhrases(words);
    status=words.map(()=>"todo"); trouble=new Set(); acts=new Array(words.length).fill(null);
    idx=0; fails=0; readT=[]; correctCount=0; attemptCount=0; streak=0; swipes=0; dodges=0; finishT=null; lights=0;
    Object.assign(P,{z:START_Z,target:START_Z,v:0,x:0,lean:0,state:"ride",until:0,boostUntil:0,swipeT:-9999,copUntil:0});
    const paces=LEAGUES[league].paces; lastSwipeIdx=-9; lastSwipeT=-9999;
    riders=RIVALS.map((r,i)=>({...r,z:START_Z+(i===2?520:260),z0:(i===2?520:260),x:r.lane,pace:paces[i],penalty:0,stunUntil:0,knockT:-99999,knockDir:1,bound:-1,finishT:null,wob:Math.random()*6}));
    if(o.ghost&&o.ghost.ms){ const g=riders[2]; g.name=String(o.ghost.name||"GHOST").toUpperCase().slice(0,16); g.skin=["blue",0,.18]; g.ghost=true; g.pace=(1-g.z0/RACE_LEN)*words.length*60/(o.ghost.ms/1000); }
    placeObstacles(); skyOff=0; parts=[]; bursts=[]; shakeAmt=0; phase="idle";
    setText("heard",""); setText("timeChip","0.0s"); setText("wpmChip","0 wpm"); setText("posTxt","–");
    renderVeil();
  }
  function countdown(){
    Sound.wake(); Sound.engineOn(); phase="countdown";
    ["3","2","1"].forEach((t,i)=>setTimeout(()=>{ if(phase!=="countdown") return; lights=i+1; pop(t,0); Sound.tone(440,.15,"square",.06); },i*700));
    setTimeout(()=>{ if(phase!=="countdown") return; lights=4; pop(redline?"GO!":"RASH!",650,"go"); Sound.tone(880,.35,"square",.07); go(); },2100);
  }
  function go(){ Voice.finals=0; Voice.silent=0; phase="race"; t0=performance.now(); now=0; lastProgressT=0; apNext=600; renderPara(); if(gp){ gpUI(true); if(!attract) talk("Read a word to ride into its lane!"); } emit("go"); }
  function placeOf(){ let p=1; riders.forEach(r=>{ if(r.finishT!=null ? (finishT==null||r.finishT<finishT) : r.z>P.z) p++; }); return p; }
  function finish(stopped){
    if(phase==="done") return;
    phase="done"; if(!stopped&&finishT!=null) P.target=FINZ+3000;
    if(redline){ const tot=Math.round(finishT??now), secs=tot/1000;
      const res={mode:"redline",chk:{finals:Voice.finals,silent:Voice.silent,gaps:[],auto:autopilot},stopped:!!stopped,pack:rl.pack,league,seed:rl.seed,timeMs:tot,top:Math.round(rl.top),
        correct:correctCount,missed:rl.miss,attempts:attemptCount,words:idx,wpm:Math.round(correctCount/(secs/60)||0),acc:attemptCount?Math.round(correctCount/attemptCount*100):0,
        launch:rl.launch,rescue:rl.custom,read:words.slice(0,idx).filter((w,i)=>status[i]==="ok"&&!trouble.has(i)),trace:rl.trace.slice(),trouble:[...new Set(words.filter((w,i)=>trouble.has(i)))].slice(0,12),
        ghost:rl.ghost?{name:rl.ghost.name,ms:rl.ghost.ms,beat:finishT!=null&&tot<rl.ghost.ms}:null};
      if(!stopped) [523,659,784,1046].forEach((f,i)=>setTimeout(()=>Sound.tone(f,.18,"square",.06),i*110));
      setTimeout(()=>Sound.engineOff(),1500); emit("finish",res); return; }
    if(gp){ gpUI(true); const tot=finishT??Math.round(now), lapTimes=splits.map((t,i)=>t-(i?splits[i-1]:0)), place=finishT!=null?gpPlace():null;
      const missedRows=rows.filter(r=>r.state===-1), signsN=rows.length;
      const res={mode:"gp",chk:{finals:Voice.finals,silent:Voice.silent,gaps:gaps.slice(0,80),auto:autopilot},seed:gpSeed,track:track.slice(),custom:custom?{seed:custom.seed}:null,stopped:!!stopped,place,timeMs:tot,splits:splits.slice(),lapTimes,best:lapTimes.length?Math.min(...lapTimes):null,signs:signsN,correct:correctCount,wrong:gpWrong,missed:gpMissed,
        crashes,kos,blocks,hitsTaken,shieldBuilt,acc:signsN?Math.round(correctCount/signsN*100):0,wpm:Math.round(correctCount/(tot/60000)||0),
        trouble:[...new Set(missedRows.map(r=>r.words[r.content.indexOf("nitro")>=0?r.content.indexOf("nitro"):1]))].slice(0,12),league,laps:gpLaps,
        podium:[{name:"YOU",t:finishT,me:true},...rivals.map(r=>({name:r.name,t:r.finishT??(Math.round(now)+Math.round((GP.START+gpLaps*GP.LAP_LEN-r.z)/Math.max(r.v,1)*1000))}))].sort((a,b)=>(a.t??1e12)-(b.t??1e12))};
      if(place&&place<=3) [523,659,784,1046].forEach((f,i)=>setTimeout(()=>Sound.tone(f,.18,"square",.06),i*110));
      setTimeout(()=>Sound.engineOff(),1500); emit("finish",res);
      if(attract) setTimeout(()=>{ if(!running) return; loadGP(league,gpLaps,[]); lights=4; go(); },2600); return; }
    const secs=(finishT??now)/1000, place=finishT!=null?placeOf():null;
    const res={ chk:{finals:Voice.finals,silent:Voice.silent,gaps:[],auto:autopilot}, stopped:!!stopped, place, timeMs:Math.round(finishT??now), words:words.length, correct:correctCount, attempts:attemptCount,
      wpm:Math.round(correctCount/(secs/60)||0), acc:attemptCount?Math.round(correctCount/attemptCount*100):0, swipes, dodges,
      trouble:[...new Set(words.filter((w,i)=>trouble.has(i)).map(w=>w.replace(/[^A-Za-z0-9'’-]/g,"")))],
      podium:[{name:"YOU",t:finishT,me:true},...riders.map(r=>({name:r.name,t:r.finishT}))].sort((a,b)=>(a.t??1e12)-(b.t??1e12)),
      league, race:raceIdx };
    if(place===1) [523,659,784,1046].forEach((f,i)=>setTimeout(()=>Sound.tone(f,.18,"square",.06),i*110));
    else if(place) [392,330].forEach((f,i)=>setTimeout(()=>Sound.tone(f,.22,"triangle",.07),i*180));
    setTimeout(()=>Sound.engineOff(),1500);
    emit("finish",res);
    if(attract) setTimeout(()=>{ if(!running) return; load(league,(raceIdx+1)%RACES.length); lights=4; go(); },2600);
  }

  /* ---------- simulation ---------- */
  const segAt=z=>segs[Math.max(0,Math.min(segs.length-1,Math.floor(z/SEG)))];
  const roadY=z=>{ const s=segAt(z), p=(z%SEG)/SEG; return s.p1.wy+(s.p2.wy-s.p1.wy)*p; };
  function update(dt){
    if(gp){ updateGP(dt); }
    else if(redline){ updateRL(dt); }
    else if(phase==="race"){
      now=performance.now()-t0; const total=words.length;
      if(autopilot&&idx<total&&now>=apNext){ const w=keys[idx]; judge(w,null,true,false); apNext=now+(60000/apWpm)*(.55+Math.random()*.7)*(w.length>6?1.25:1); }
      riders.forEach(r=>{
        if(r.finishT!=null) return;
        const prog=Math.max(0,(r.pace/60*(now/1000)-r.penalty+Math.sin(now/1300+r.wob)*.6)/total);
        const tz=START_Z+r.z0+prog*RACE_LEN;
        if(now-r.knockT<1000){ const k=(now-r.knockT)/1000; r.z=P.z+600-k*520; }
        else if(r.bound>=0&&r.bound===idx){ const bz=P.z+600; r.z+=(bz-r.z)*Math.min(1,dt*3); }
        else if(now>r.stunUntil){ const nv=Math.max(0,tz-r.z); r.z+=Math.min(nv,RACE_LEN/4*dt); }
        if(r.z>=FINISH_Z) r.finishT=now;
        const want=r.bound>=0?Math.sign(r.lane)*.34:r.lane;
        if(now-r.knockT>1000) r.x+=(want-r.x)*Math.min(1,dt*2.5);
      });
      if(idx<total-1&&idx>=2&&!acts[idx]&&idx-lastSwipeIdx>=4&&now-lastSwipeT>2000){
        const r=riders.find(r=>r.bound<0&&r.finishT==null&&now>r.stunUntil+600&&r.z-P.z>-300&&r.z-P.z<2600);
        if(r){ acts[idx]={type:"swipe",r}; r.bound=idx; paintWords(idx); if(autopilot) apNext=Math.max(apNext,now+900); }
      }
      { const a=acts[idx]; if(autopilot&&a&&a.type==="dodge"&&a.ob.z-P.z>2600) apNext=Math.max(apNext,now+120); }
      if((P.state==="crash"||P.state==="skid")&&now>P.until) P.state="ride";
      // keep rolling at your reading pace while the speech service catches up (up to most of one word ahead), so the
      // bike doesn't stop and start between words; it settles if you really stop
      if(P.state==="ride"&&idx<total&&readT.length>=2){ const span=(readT[readT.length-1]-readT[0])/1000, rate=span>0?(readT.length-1)/span:0, since=(now-lastProgressT)/1000;
        if(rate>0&&since<2){ let tz=zOfWord(idx+Math.min(1.6,since*rate)); const ob=obstacles.find(o=>!o.cleared&&o.z>P.z); if(ob) tz=Math.min(tz,ob.z-RACE_LEN/words.length*.35);
          P.target=Math.max(P.target,tz); } }
      if(P.state==="ride"){
        const vmax=RACE_LEN/(P.boostUntil>now?3:4.6), gap=P.target-P.z, want=Math.min(vmax,Math.max(0,gap*3.4));
        P.v+=(want-P.v)*Math.min(1,dt*7.5); P.z=Math.min(P.target,P.z+P.v*dt);
      } else P.v*=Math.pow(.2,dt);
      if(idx>=total&&P.z>=FINISH_Z-1&&finishT==null){ finishT=now; finish(false); }
      setText("timeChip",(now/1000).toFixed(1)+"s");
      const mins=now/60000; setText("wpmChip",(mins>.05?Math.round(correctCount/mins):0)+" wpm");
      setText("posTxt",ord(placeOf())+" / 4");
    } else if(phase==="done"&&finishT!=null){
      P.v=Math.max(0,P.v-P.v*dt*.8); if(P.z<FINZ+2500) P.z+=Math.max(600,P.v)*dt;
    } else if(phase==="countdown"||phase==="idle"){ now=0; }
    if(gp&&(phase==="countdown"||phase==="idle")) now=0;
    let tx=gp?LANE_X[P.lane]:redline?-.42:0; obstacles.forEach(ob=>{ const d=ob.z-P.z; if(ob.cleared&&d<1500&&d>-500) tx=ob.side; });
    // steering has weight: a spring pulls the bike to its line, the rider leans with sideways speed and with the curve
    P.vx=P.vx||0; P.vx+=((tx-P.x)*34-P.vx*10.5)*Math.min(dt,.05); P.x+=P.vx*Math.min(dt,.05);
    const s=segAt(P.z), sp=P.v/VREF;
    const leanT=Math.max(-.55,Math.min(.55,P.vx*.42+s.curve*sp*.075));
    P.lean+=(leanT-P.lean)*Math.min(1,dt*9);
    P.bump=(P.bump||0)*Math.pow(.02,dt); P.bob=Math.sin(performance.now()/38)*Math.min(1,sp)*1.1+P.bump*Math.sin(performance.now()/22);
    tilt+=((-s.curve*sp*.013)-tilt)*Math.min(1,dt*4);
    skyOff+=s.curve*sp*dt*.012; skyOff=Math.max(-1.2,Math.min(1.2,skyOff));
    shakeAmt*=Math.pow(.02,dt);
    if(phase==="race"&&P.state==="ride"&&P.v>VREF*.55&&Math.random()<dt*(redline?6:28)) dust(1,CX+(Math.random()-.5)*20,H-6);
    parts.forEach(p=>{ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=(p.k==="spark"?900:-20)*dt; p.life-=dt*(p.k==="spark"?1.6:1.4); if(p.k==="dust") p.r+=dt*14; });
    parts=parts.filter(p=>p.life>0);
    bursts.forEach(b=>b.t+=dt); bursts=bursts.filter(b=>b.t<.5);
    if(redline) drawDial(); else dashUpdate(gp?Math.round(P.v/VREF*210):Math.min(260,Math.round(P.v*.03)));
    if(Sound.eng){ const f=redline?48+rl.rpm*150+rl.gear*6:40+P.v*.011; Sound.eng.o.frequency.value=f; Sound.eng.o2.frequency.value=f*.5; }
  }

  /* ---------- rendering ---------- */
  function resize(){
    const r=cv.getBoundingClientRect(); W=Math.max(280,Math.round(r.width));
    if(o.fill){ H=Math.max(200,Math.round(r.height)); } else { H=Math.round(Math.max(230,Math.min(480,W*.53))); cv.style.height=H+"px"; }
    const maxPx=attract?1.25:1.75; dpr=Math.min(quality>0?maxPx:1,window.devicePixelRatio||1);
    if(attract&&W*dpr>1600) dpr=1600/W;
    cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); HY=Math.round(H*(o.horizon||.4)); CX=Math.round(W*(o.cx&&W>760?o.cx:.5));
    buildSky(); buildVignette(); freeze(skyC,bm=>{ if(bm.width===skyC.width) skyC=bm; }); freeze(vignC,bm=>{ if(bm.width===vignC.width) vignC=bm; });
  }
  function buildSky(){
    const w=Math.round(W*1.6), h=Math.round(HY+H*.25); skyC=mk(w,h); const g=skyC.getContext("2d");
    const gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,TH.sky[0]); gr.addColorStop(.6,TH.sky[1]); gr.addColorStop(1,TH.sky[2]); g.fillStyle=gr; g.fillRect(0,0,w,h);
    let s=9; const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let i=0;i<(TH.clouds??10);i++){ const x=rnd()*w, y=h*(.1+rnd()*.38), sc=22+rnd()*34; g.fillStyle=TH.rain?"rgba(236,240,240,.85)":"rgba(255,255,255,.8)";
      for(let j=0;j<5;j++){ g.beginPath(); g.ellipse(x+(j-2)*sc*.8,y+Math.sin(j)*sc*.2,sc,sc*.45,0,0,7); g.fill(); } g.fillStyle="rgba(200,225,240,.5)"; g.beginPath(); g.ellipse(x,y+sc*.25,sc*2,sc*.22,0,0,7); g.fill(); }
  }
  let rainC=null;
  function drawRain(){ if(!rainC||rainC.width!==W){ rainC=mk(W,H); const g=rainC.getContext("2d"); g.strokeStyle="rgba(225,235,240,.32)"; g.lineWidth=1.2; let sd=7; const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
      for(let i=0;i<Math.round(W*H/2600);i++){ const x=rn()*W, y=rn()*H, l=8+rn()*14; g.beginPath(); g.moveTo(x,y); g.lineTo(x-l*.25,y+l); g.stroke(); } }
    const off=(performance.now()*.9)%H; ctx.drawImage(rainC,0,off-H); ctx.drawImage(rainC,0,off); }
  function buildVignette(){ vignC=mk(W,H); const g=vignC.getContext("2d"); const gr=g.createRadialGradient(W/2,H*.55,Math.min(W,H)*.35,W/2,H*.55,Math.max(W,H)*.75);
    gr.addColorStop(0,"rgba(0,0,0,0)"); gr.addColorStop(1,"rgba(10,20,30,.28)"); g.fillStyle=gr; g.fillRect(0,0,W,H); }
  const fogCache=new Map();
  function fogC(hex,f){ const lv=Math.min(15,Math.floor(f*16)); const key=hex+lv; let v=fogCache.get(key); if(v) return v;
    const a=parseInt(hex.slice(1),16), b=parseInt(TH.fog.slice(1),16), t=lv/16*.9;
    const m=(x,y)=>Math.round(x+(y-x)*t); v=`rgb(${m(a>>16,b>>16)},${m((a>>8)&255,(b>>8)&255)},${m(a&255,b&255)})`; fogCache.set(key,v); return v; }
  function project(p,camX,camY,camZ){ const cz=p.wz-camZ; p.cz=cz; p.s=camDepth/cz; p.x=CX+p.s*(-camX)*W/2; p.y=HY+p.s*(camY-p.wy)*(H-HY); p.w=p.s*RW*W/2; }
  function quad(x1,y1,w1,x2,y2,w2,c){ y1+=1; ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(x1-w1,y1); ctx.lineTo(x2-w2,y2); ctx.lineTo(x2+w2,y2); ctx.lineTo(x1+w1,y1); ctx.closePath(); ctx.fill(); }
  function band(a1,b1,y1,a2,b2,y2,c){ y1+=1; ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(a1,y1); ctx.lineTo(a2,y2); ctx.lineTo(b2,y2); ctx.lineTo(b1,y1); ctx.closePath(); ctx.fill(); }
  function drawSky(){
    ctx.drawImage(skyC,-W*.3-skyOff*W*.25,-H*.12,skyC.width,skyC.height);
    const sx=W*.72-skyOff*W*.2, sy=HY*.32, sr=HY*.12;
    const gl=ctx.createRadialGradient(sx,sy,sr*.5,sx,sy,sr*3.5); gl.addColorStop(0,hexA(TH.sun,.6)); gl.addColorStop(1,hexA(TH.sun,0)); ctx.fillStyle=gl; ctx.fillRect(sx-sr*4,sy-sr*4,sr*8,sr*8);
    ctx.fillStyle=TH.sun; ctx.beginPath(); ctx.arc(sx,sy,sr,0,7); ctx.fill();
    // sea to the horizon on the left, Sahyadri hills on the right
    const edge=Math.max(-W*.1,Math.min(W*.75,W*.42-skyOff*W*.6));
    ctx.fillStyle=TH.sea[1]; ctx.fillRect(-W,HY-3,W*3,6);
    ctx.fillStyle="rgba(255,255,255,.55)"; ctx.fillRect(-W,HY-3,W*3,1);
    [[.25,.5],[.5,.38],[.85,.24]].forEach(([par,hgt],l)=>{
      ctx.fillStyle=TH.ridge[l]; ctx.beginPath(); const x0=edge+l*W*.04; ctx.moveTo(x0,HY+2); const step=W/18, off=skyOff*W*par;
      for(let i=0;i<30;i++){ const xx=x0+i*step-((off%step)+step)%step; if(xx<x0) continue; const k=(((Math.floor((i*step+off)/step))%64)+64)%64; const ramp=Math.min(1,(xx-x0)/(W*.18)); ctx.lineTo(xx,HY-ridges[l][k]*HY*hgt*ramp); }
      ctx.lineTo(W*1.4,HY+2); ctx.closePath(); ctx.fill(); });
  }
  let maxyRoad=0;
  function drawRoad(){
    const camZ=P.z-playerZ, camY=CAMH+roadY(P.z), camXw=P.x*RW;
    const base=Math.max(0,Math.min(segs.length-DRAW-1,Math.floor(camZ/SEG))), pct=(camZ%SEG)/SEG; let dx=-(segs[base].curve*pct), x=0, maxy=H;
    const L0=-W*.5, R0=W*1.5;
    for(let n=0;n<DRAW;n++){ const s=segs[base+n]; if(!s) break;
      project(s.p1,camXw-x,camY,camZ); project(s.p2,camXw-x-dx,camY,camZ); x+=dx; dx+=s.curve; s.clip=maxy;
      s.vis=!(s.p1.cz<=camDepth||s.p2.y>=s.p1.y||s.p2.y>=maxy);
      if(!s.vis) continue;
      const {x:x1,y:y1,w:w1}=s.p1, {x:x2,y:y2,w:w2}=s.p2, b=s.band, f=Math.pow(n/DRAW,1.5);
      if(s.bridge){
        ctx.fillStyle=fogC(TH.water[b],f); ctx.fillRect(L0,y2,R0-L0,y1-y2+1);
        if(n%4===0){ ctx.fillStyle="rgba(255,255,255,.25)"; ctx.fillRect(x1-w1*3.2,y1-1,w1*.7,1.5); ctx.fillRect(x1+w1*2.4,y1-1,w1*.6,1.5); }
        quad(x1,y1,w1*1.22,x2,y2,w2*1.22,fogC(TH.deck[b],f));
      } else {
        ctx.fillStyle=fogC(TH.grass[b],f); ctx.fillRect(L0,y2,R0-L0,y1-y2+1);
        band(L0,x1-w1*2.25,y1,L0,x2-w2*2.25,y2,fogC(TH.sea[b],f));
        band(x1-w1*2.25,x1-w1*1.3,y1,x2-w2*2.25,x2-w2*1.3,y2,fogC(TH.sand[b],f));
        band(x1-w1*2.25,x1-w1*2.12,y1,x2-w2*2.25,x2-w2*2.12,y2,fogC(TH.foam,f));
        if(n%5===0){ ctx.fillStyle="rgba(255,255,255,.22)"; ctx.fillRect(x1-w1*(3.2+(s.i%3)*.6),y1-1,w1*.5,1.5); }
        quad(x1,y1,w1*1.32,x2,y2,w2*1.32,fogC(TH.shoulder,f));
      }
      quad(x1,y1,w1*1.12,x2,y2,w2*1.12,fogC(TH.rumble[b],f));
      quad(x1,y1,w1,x2,y2,w2,fogC(TH.road[b],f));
      if(b){ const l1=w1/42,l2=w2/42, lc=fogC(TH.lane,f); quad(x1-w1/3,y1,l1,x2-w2/3,y2,l2,lc); quad(x1+w1/3,y1,l1,x2+w2/3,y2,l2,lc); }
      quad(x1-w1*.97,y1,w1/60,x2-w2*.97,y2,w2/60,fogC(TH.lane,f)); quad(x1+w1*.97,y1,w1/60,x2+w2*.97,y2,w2/60,fogC(TH.lane,f));
      if(s.gantry){ const hgt=Math.max(2,(y1-y2)*.6); for(let c=0;c<10;c++){ const cw=(w1*2)/10; ctx.fillStyle=c%2?"#1b1b22":"#fff4e2"; ctx.fillRect(x1-w1+c*cw,y1-hgt,cw+1,hgt); } }
      maxy=y2;
    }
    maxyRoad=maxy; return base;
  }
  function clipBelow(y){ ctx.save(); ctx.beginPath(); ctx.rect(-W,-H,W*3,y+H); ctx.clip(); }
  function drawSprites(base){
    const dyn={};
    const put=(z,d)=>{ const i=Math.floor(z/SEG); (dyn[i]=dyn[i]||[]).push(Object.assign(d,{pct:(z%SEG)/SEG})); };
    obstacles.forEach(ob=>put(ob.z,{t:ob.type,ob}));
    riders.forEach(r=>{ if(!(r.ghostly&&r.z<P.z-150)) put(r.z,{t:"rider",r}); });
    if(gp){ const cr=nextPending(), crOpen=cr&&cr===curRow(), far=P.z+DRAW*SEG, near=P.z-500;
      rows.forEach(r=>{ if(r.z>near&&r.z<far) put(r.z,{t:"row",r,isNow:r===cr&&crOpen}); });
      gpObs.forEach(ob=>{ if(ob.z>near&&ob.z<far) put(ob.z,{t:ob.type,gob:ob}); });
      gpNitro.forEach(nz=>{ if(!nz.taken&&nz.z>near&&nz.z<far) put(nz.z,{t:nz.kind==="book"?"bookpick":nz.kind==="coconut"?"coco":"nitro",nz}); });
      rivals.forEach(rv=>{ if(rv.z>P.z-700&&rv.z<far) put(rv.z,{t:"rival",rv}); });
      ghosts.forEach(g=>{ if(g.z>P.z-400&&g.z<far) put(g.z,{t:"ghost",g}); }); }
    for(let n=DRAW-1;n>=1;n--){ const s=segs[base+n]; if(!s||s.p1.cz<=camDepth) continue;
      const sc=s.p1.s, far=n/DRAW, alpha=far>.7?1-(far-.7)/.3*.8:1;
      if(alpha<1) ctx.globalAlpha=alpha;
      if(s.gantry) drawGantry(s,s.gantry);
      for(const sp of s.sprites){
        const h=sc*WH[sp.t]*W/2; if(h<1.5) continue;
        const S=getSprite(sp.t,sp), w=h*S.aspect, X=s.p1.x+sc*sp.off*RW*W/2, Y=s.p1.y;
        if(X+w<-W*.3||X-w>W*1.3) continue;
        const clip=Y>s.clip; if(clip) clipBelow(s.clip);
        ctx.drawImage(S.c,X-w/2,Y-h,w,h);
        if(sp.t==="mile"&&h>22){ ctx.fillStyle="#1b1b22"; ctx.font=`bold ${Math.round(h*.24)}px Verdana,sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(sp.text,X,Y-h*.4); }
        if(clip) ctx.restore();
      }
      const list=dyn[s.i]; if(list) for(const d of list){
        const X0=s.p1.x+(s.p2.x-s.p1.x)*d.pct, Y=s.p1.y+(s.p2.y-s.p1.y)*d.pct, S=s.p1.s+(s.p2.s-s.p1.s)*d.pct, wpx=S*RW*W/2;
        const clip=Y>s.clip; if(clip) clipBelow(s.clip);
        if(d.t==="row"){ drawRow(X0,Y,wpx,S,d.r,d.isNow); }
        else if(d.gob||d.nz){ const lx=d.gob?d.gob.lane:d.nz.lane, h=S*WH[d.t]*W/2; if(h>=1.5){ const Sp=getSprite(d.t,{}), w=h*Sp.aspect, xx=X0+LANE_X[lx]*wpx;
            if(d.nz){ const pulse=1+.08*Math.sin(performance.now()/120); glow(xx,Y-h*.5,h*1.1*pulse,d.nz.kind==="nitro"?"rgba(62,193,211,.45)":"rgba(255,210,63,.45)"); }
            ctx.drawImage(Sp.c,xx-w/2,Y-h,w,h); } }
        else if(d.t==="ghost"){ const g=d.g, h=S*WH.bike*W/2; if(h>2){ ctx.save(); ctx.globalAlpha=.5; drawRider(X0+g.x*wpx,Y,h,g.kit,0,{spin:2,tuck:1}); ctx.restore();
            if(h>26){ const f=Math.max(10,Math.min(14,11*h/130)); ctx.font=`${f}px 'Racing Sans One','Arial Black',sans-serif`; const tx="GHOST · "+g.name, tw=ctx.measureText(tx).width+12;
              ctx.fillStyle="rgba(62,193,211,.92)"; rr(ctx,X0+g.x*wpx-tw/2,Y-h*1.12-9,tw,18,9); ctx.fill(); ctx.fillStyle="#0b2a30"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(tx,X0+g.x*wpx,Y-h*1.12); } } }
        else if(d.t==="rival"){ const rv=d.rv, h=S*WH.bike*W/2; if(h>2){ let rot=0; const kt=now-rv.knockT;
            if(kt<600){ rot=Math.sin(kt/600*Math.PI)*.35*rv.knockDir; }
            const sk=now-rv.swipeT, swing=sk<420?sk/420:0, xx=X0+rv.x*wpx, sdir=Math.sign(P.x-rv.x)||1;
            const windup=rv.attack?Math.min(1,(now-rv.attack.t0)/1300):0;
            const down=rv.down?{k:(now-rv.down.t)/1900,dir:rv.down.dir}:null;
            rv._sx=xx; rv._sy=Y-h*.6;
            const isTarget=rv===atkTarget&&rv.atkWord&&phase==="race";
            drawRider(xx,Y,h,rv.kit,rot,{name:rv.name,lean:rv.lean||0,word:isTarget?rv.atkWord:null,wordColor:P.weapon.type==="coconut"?"#a0632d":"#ff6a1a",swing,sdir,windup,weapon:rv.weapon,
              spin:Math.min(2.4,rv.v/VREF*2),tuck:Math.min(1,rv.v/VREF*.9),bob:Math.sin(performance.now()/40+rv.ph)*1.2,down,shield:0,fist:rv.finishT!=null&&now-rv.finishT<3000&&rivals.filter(o=>o.finishT!=null&&o.finishT<rv.finishT).length+(finishT!=null&&finishT<rv.finishT?1:0)<3,look:(rv.hunt||rv.attack)&&!windup?(Math.sign(P.x-rv.x)||0):0});
            if(rv.say&&!isTarget&&!windup&&h>(W<600?40:26)) bubble(xx,Y-h*1.32,rv.say,h); } }
        else if(d.t==="rider"){ const r=d.r; let xo=r.x, rot=0; const kt=now-r.knockT; if(r.ghostly){ ctx.save(); const gh=S*WH.bike*W/2; glow(X0+r.x*wpx,Y-gh*.45,gh*.95,"rgba(127,240,255,.4)"); ctx.globalAlpha*=.72; }
          if(kt<1000){ const k=Math.sin(kt/1000*Math.PI/2); xo=r.x+k*.24*r.knockDir; rot=k*1.25*r.knockDir; }
          else if(kt<1700){ const k=1-(kt-1000)/700; xo=r.x+k*.24*r.knockDir; rot=k*1.25*r.knockDir; }
          const h=S*WH.bike*W/2;
          drawRider(X0+xo*wpx,Y,h,r,rot,r.ghostly?{name:r.name,tag:true,tuck:Math.min(1,r.sp||0),spin:(r.sp||0)*2,bob:0}:{name:r.name,word:r.bound>=0&&r.bound===idx&&phase==="race"?words[idx]:null,knock:kt<1700,lean:(r.lane-r.x)*.3});
          if(r.ghostly) ctx.restore();
        } else { const ob=d.ob, h=S*WH[d.t]*W/2; if(h>=1.5){ const Sp=getSprite(d.t,{}), w=h*Sp.aspect; ctx.drawImage(Sp.c,X0+ob.side*0-w/2,Y-h,w,h);
            if(!ob.cleared&&acts[ob.k]&&ob.k===idx&&phase==="race") wordSign(X0,Y-h*1.08,h,words[ob.k],"#3ec1d3"); } }
        if(clip) ctx.restore();
      }
      if(alpha<1) ctx.globalAlpha=1;
    }
  }
  function glow(x,y,r,col){ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,col); g.addColorStop(1,"rgba(0,0,0,0)"); ctx.globalCompositeOperation="lighter"; ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); ctx.globalCompositeOperation="source-over"; }
  function wordSign(x,y,h,text,col){
    const fs=Math.max(14,Math.min(32,h*.24)); ctx.font=`bold ${fs}px 'Atkinson Hyperlegible', Verdana, sans-serif`; const tw=ctx.measureText(text).width+fs*.9;
    const ax=x; x=Math.max(tw/2+6,Math.min(W-tw/2-6,x)); y=Math.max(fs*1.5+8,y)+Math.sin(performance.now()/160)*2;
    ctx.fillStyle="#1b1b22"; rr(ctx,x-tw/2-3,y-fs*1.5-3,tw+6,fs*1.5+6,8); ctx.fill();
    ctx.fillStyle=col; rr(ctx,x-tw/2,y-fs*1.5,tw,fs*1.5,6); ctx.fill();
    ctx.fillStyle="#1b1b22"; ctx.beginPath(); ctx.moveTo(x-7,y+2); ctx.lineTo(x+7,y+2); ctx.lineTo(Math.max(x-20,Math.min(x+20,ax)),y+11); ctx.fill();
    ctx.fillStyle=col==="#ff6a1a"?"#fff":"#1b1b22"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y-fs*.73);
  }
  function drawGantry(s,label){
    const {x,y,w}=s.p1, ht=s.p1.s*1700*W/2, pw=Math.max(2,w*.045);
    ctx.fillStyle="#2b2a33"; ctx.fillRect(x-w*1.25-pw/2,y-ht,pw,ht); ctx.fillRect(x+w*1.25-pw/2,y-ht,pw,ht);
    const bh=ht*.2; ctx.fillStyle=label==="FINISH"?"#ff6a1a":"#1b1b22"; ctx.fillRect(x-w*1.25,y-ht,w*2.5,bh);
    ctx.fillStyle="#fff4e2"; for(let c=0;c<16;c++) if(c%2) ctx.fillRect(x-w*1.25+c*w*2.5/16,y-ht+bh,w*2.5/16,bh*.18);
    ctx.fillStyle=label==="FINISH"?"#fff4e2":"#ffd23f"; ctx.font=`${Math.max(8,bh*.7)}px 'Racing Sans One', 'Arial Black', sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(label==="START"?"READRASH":label,x,y-ht+bh*.52);
    if(label==="START"&&lights>0&&(phase!=="race"||now<900)){ const lr=bh*.32;
      for(let i=0;i<3;i++){ const lx=x+(i-1)*lr*3, ly=y-ht-lr*1.6; ctx.fillStyle="#111"; ctx.beginPath(); ctx.arc(lx,ly,lr*1.2,0,7); ctx.fill();
        const on=lights===4?"#3cff6a":(i<lights?"#ff2d2d":"#3a1010"); ctx.fillStyle=on; ctx.beginPath(); ctx.arc(lx,ly,lr,0,7); ctx.fill(); if(lights===4||i<lights) glow(lx,ly,lr*3,lights===4?"rgba(60,255,106,.5)":"rgba(255,45,45,.5)"); } }
  }
  function drawRider(x,y,h,ro,rot,opt){
    const u=h/130, tn=performance.now(); let B,RD,w;
    ctx.fillStyle="rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x,y,28*u,5.5*u,0,0,7); ctx.fill();
    const SK=skinFor(ro), SC=opt.plain?null:skinCanvas(SK);
    if(opt.down){ if(SC) drawDownImg(x,y,h,SK[0],SC,opt.down); else drawDown(x,y,h,ro,opt.down); return; }
    if(SC) bodyImg(x,y,h,rot,opt,SK[0],SC,tn); else {
    B=bikeOnly(ro); RD=riderOnly(ro,opt.look||0); w=h*B.aspect;
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot+(opt.lean||0));
    const bob=(opt.bob||0)*u, tk=(opt.tuck||0)*6*u;
    ctx.drawImage(B.c,-w/2,-h+bob*.3,w,h);
    if(opt.spin){ ctx.save(); rr(ctx,-11.5*u,-39.5*u,23*u,39*u,9*u); ctx.clip(); ctx.fillStyle="rgba(0,0,0,.5)"; const off=(tn*opt.spin*.03)%7; for(let i=-1;i<7;i++) ctx.fillRect(-11.5*u,(-39+i*7+off)*u,23*u,2*u); ctx.restore(); }
    const ln=Math.max(-.5,Math.min(.5,(opt.lean||0)+(opt.down?0:rot))), ho=ln*22*u;
    // knee out on the inside of a hard corner
    if(Math.abs(ln)>.16){ const kd=Math.sign(ln), ke=Math.min(1,(Math.abs(ln)-.16)/.2), kx=kd*(30+ke*13)*u+ho, ky=-66*u+bob;
      ctx.fillStyle="#1d2436"; ctx.beginPath(); ctx.moveTo(kd*22*u+ho,-78*u+bob); ctx.lineTo(kx,ky-4*u); ctx.lineTo(kx,ky+4*u); ctx.lineTo(kd*24*u+ho,-60*u+bob); ctx.fill();
      ctx.fillStyle="#f4f1ea"; ctx.strokeStyle="#111"; ctx.lineWidth=1*u; ctx.beginPath(); ctx.ellipse(kx,ky,4.6*u,5.4*u,0,0,7); ctx.fill(); ctx.stroke(); }
    ctx.drawImage(RD.c,-w/2+ho,-h+tk+bob,w,h);
    // arms: both hands on the clip-ons unless winding up or swinging
    const sy=(-98*u)+tk+bob, grip=-90*u+bob*.3;
    const arm=(sx,ex,ey,mx,my)=>{ ctx.lineCap="round"; ctx.lineJoin="round"; ctx.strokeStyle="#111"; ctx.lineWidth=9.5*u; ctx.beginPath(); ctx.moveTo(sx*u+ho,sy); ctx.lineTo(mx+ho*.5,my); ctx.lineTo(ex,ey); ctx.stroke();
      ctx.strokeStyle=ro.jacket; ctx.lineWidth=7*u; ctx.stroke(); ctx.fillStyle="#141418"; ctx.beginPath(); ctx.arc(ex,ey,4.6*u,0,7); ctx.fill(); };
    const sd=opt.sdir||1, sw=opt.swing||0, wu=opt.windup||0, wpn=opt.weapon||"paper";
    if(sw>0||wu>0){
      // free arm stays on the bar
      arm(-sd*22,-sd*29*u,grip,-sd*29*u,sy+7*u);
      let hx,hy,ang;
      if(sw>0){ const k=sw; hx=sd*(16+k*48)*u; hy=sy+(-26+k*30)*u; ang=sd>0?(-1.9+k*2.1):(Math.PI+1.9-k*2.1); }
      else { hx=sd*(12-wu*2)*u; hy=sy-(18+wu*10)*u; ang=sd>0?(-2.2-wu*.4):(Math.PI+2.2+wu*.4); }
      arm(sd*20,hx,hy,sd*30*u,(sy+hy)/2-4*u);
      ctx.save(); ctx.translate(hx,hy); ctx.rotate(ang); drawWeapon(ctx,wpn,u); ctx.restore();
      if(sw>.2&&sw<.9){ ctx.strokeStyle="rgba(255,255,255,.55)"; ctx.lineWidth=3*u; ctx.beginPath(); ctx.arc(sd*10*u,sy-6*u,44*u,sd>0?-1.6:Math.PI-0.6,sd>0?-1.6+sw*1.2:Math.PI-0.6+sw*1.2); ctx.stroke(); }
    } else { arm(-22,-29*u,grip,-29*u,sy+7*u); arm(22,29*u,grip,29*u,sy+7*u); }
    if(opt.nitro){ const fl=8+Math.random()*14; const fx=26*u, fy=-17*u; const fg=ctx.createLinearGradient(fx,fy,fx,fy+fl*1.8*u); fg.addColorStop(0,"#fff6c0"); fg.addColorStop(.4,"#ffb020"); fg.addColorStop(1,"rgba(255,80,20,0)");
      ctx.fillStyle=fg; ctx.beginPath(); ctx.moveTo(fx-6*u,fy); ctx.lineTo(fx+6*u,fy); ctx.lineTo(fx+1*u,fy+fl*1.8*u); ctx.fill(); }
    if(opt.shield>0){ const fl=opt.shieldFlash||0, a=.18+opt.shield*.12+fl*.5;
      ctx.strokeStyle=`rgba(${fl>0?"255,255,255":"62,193,211"},${Math.min(1,a+.25)})`; ctx.lineWidth=(1.5+opt.shield*1.2+fl*4)*u;
      ctx.beginPath(); ctx.ellipse(0,-70*u,52*u,76*u,0,0,7); ctx.stroke();
      ctx.fillStyle=`rgba(62,193,211,${.04+opt.shield*.03+fl*.25})`; ctx.fill();
      ctx.strokeStyle=`rgba(255,255,255,${.25+fl*.5})`; ctx.lineWidth=1.2*u; ctx.beginPath(); ctx.ellipse(0,-70*u,52*u,76*u,0,Math.PI*1.1+((tn/600)%(Math.PI*2)),Math.PI*1.45+((tn/600)%(Math.PI*2))); ctx.stroke(); }
    ctx.restore(); }
    if(opt.knock){ const hx=x+Math.sin(rot)*120*u, hy=y-Math.cos(rot)*120*u; ctx.fillStyle="#ffd23f"; ctx.font=`${Math.max(10,16*u)}px sans-serif`; ctx.textAlign="center"; ctx.fillText("★ ★",hx,hy-16*u); }
    if(opt.windup>0&&h>18){ const r=Math.max(8,12*u), bx=x, by=y-h*1.16; ctx.fillStyle="#e0392b"; ctx.beginPath(); ctx.arc(bx,by,r*(1+.15*Math.sin(tn/60)),0,7); ctx.fill(); ctx.fillStyle="#fff"; ctx.font=`bold ${r*1.4}px Verdana,sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("!",bx,by+1); }
    else if(opt.name&&(h>30||opt.tag)&&!opt.word&&!opt.knock){ ctx.font=`${Math.max(9,Math.min(14,11*u))}px 'Racing Sans One','Arial Black',sans-serif`; const tw=ctx.measureText(opt.name).width+10;
      ctx.fillStyle=ro.jacket; rr(ctx,x-tw/2,y-h*1.12-8,tw,16,8); ctx.fill(); ctx.fillStyle="#1b1b22"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(opt.name,x,y-h*1.12); }
    if(opt.word) wordSign(x,y-h*1.08,Math.max(h,70),opt.word,opt.wordColor||"#ff6a1a");
  }
  // painted sprite: pick the frame for the moment, then weapon, nitro and shield on top
  function shieldFx(u,opt,tn){
    { const hit=opt.shieldHit, ht=hit?(tn-t0-hit.t):1e9; if(!hit||ht>260||hit.broke) return; const e=ht/260, sd=hit.dir||1;
      ctx.save(); ctx.translate(sd*30*u,-62*u); ctx.strokeStyle=`rgba(160,240,255,${1-e})`; ctx.lineWidth=2.2*u*(1-e*.6);
      for(let i=0;i<7;i++){ const a=(i/7-.5)*2.2+(sd<0?Math.PI:0), r1=(6+e*14)*u, r2=(14+e*30)*u; ctx.beginPath(); ctx.moveTo(Math.cos(a)*r1,Math.sin(a)*r1); ctx.lineTo(Math.cos(a)*r2,Math.sin(a)*r2); ctx.stroke(); }
      ctx.restore(); return; }
    const hit=opt.shieldHit, ht=hit?(tn-t0-hit.t):1e9;
    if(!(opt.shield>0)&&!(hit&&hit.broke&&ht<500)) return;
    const SI=shieldImg();
    if(SI){ const lv=Math.max(1,Math.min(3,opt.shield||hit.lv)), fl=opt.shieldFlash||0, sc=96*u/SHIELD_META.rw, pulse=1+.01*Math.sin(tn/170);
      let fi=lv-1, al=1, flip=false;
      if(hit&&hit.broke&&ht<500){ fi=4; al=1-ht/500; flip=(hit.dir||1)<0; }
      else if(hit&&ht<420){ fi=3; flip=(hit.dir||1)<0; }
      const f=SHIELD_META.frames[fi];
      ctx.save(); ctx.translate(0,-74*u); ctx.scale(pulse*(flip?-1:1),pulse);
      ctx.globalAlpha=al; ctx.drawImage(SI,f.x,0,f.w,f.h,-f.cx*sc,-f.cy*sc,f.w*sc,f.h*sc);
      if(fl>0&&fi<4){ ctx.globalCompositeOperation="lighter"; ctx.globalAlpha=fl*.45; ctx.drawImage(SI,f.x,0,f.w,f.h,-f.cx*sc,-f.cy*sc,f.w*sc,f.h*sc); }
      ctx.restore(); return; }
    const lv=Math.max(1,Math.min(3,opt.shield||hit.lv)), Sp=shieldSprite(lv), k=52*u/104, fl=opt.shieldFlash||0, pulse=1+.012*Math.sin(tn/180);
    ctx.save(); ctx.translate(0,-70*u); ctx.scale(pulse,pulse);
    if(opt.shield>0){ ctx.globalAlpha=1; ctx.drawImage(Sp,-140*k,-180*k+4*k,280*k,360*k); }
    if(fl>0){ ctx.globalAlpha=fl*.3; ctx.fillStyle="#e9fdff"; ctx.beginPath(); ctx.ellipse(0,4*k,104*k,146*k,0,0,7); ctx.fill(); }
    ctx.globalAlpha=1;
    // a bright arc sweeping round the rim
    ctx.strokeStyle=`rgba(230,252,255,${.35+lv*.15})`; ctx.lineWidth=(1.4+lv*.6)*u; const a0=(tn/(700-lv*120))%(Math.PI*2);
    ctx.beginPath(); ctx.ellipse(0,4*k,103*k,145*k,0,a0,a0+.7); ctx.stroke();
    if(hit&&ht<450){ const e=ht/450, side=hit.dir||1; ctx.strokeStyle=`rgba(255,255,255,${1-e})`; ctx.lineWidth=(3+hit.lv*1.5)*u*(1-e);
      for(let r=0;r<2;r++){ ctx.beginPath(); ctx.ellipse(side*70*k,4*k,(18+e*60+r*14)*k,(30+e*90+r*20)*k,0,0,7); ctx.stroke(); } }
    if(hit&&hit.broke&&ht<500){ const e=ht/500; ctx.strokeStyle=`rgba(140,235,255,${1-e})`; ctx.lineWidth=2*u;
      for(let i=0;i<10;i++){ const a=i/10*Math.PI*2, r1=(104+e*70)*k, r2=(104+e*110)*k; ctx.beginPath(); ctx.moveTo(Math.cos(a)*r1,Math.sin(a)*r1*1.4); ctx.lineTo(Math.cos(a+.15)*r2,Math.sin(a+.15)*r2*1.4); ctx.stroke(); } }
    ctx.restore(); }
  function _oldShieldFx(u,opt,tn){ if(!(opt.shield>0)) return; const fl=opt.shieldFlash||0, a=.18+opt.shield*.12+fl*.5;
    ctx.strokeStyle=`rgba(${fl>0?"255,255,255":"62,193,211"},${Math.min(1,a+.25)})`; ctx.lineWidth=(1.5+opt.shield*1.2+fl*4)*u;
    ctx.beginPath(); ctx.ellipse(0,-66*u,54*u,74*u,0,0,7); ctx.stroke();
    ctx.fillStyle=`rgba(62,193,211,${.04+opt.shield*.03+fl*.25})`; ctx.fill();
    ctx.strokeStyle=`rgba(255,255,255,${.25+fl*.5})`; ctx.lineWidth=1.2*u; ctx.beginPath(); ctx.ellipse(0,-66*u,54*u,74*u,0,Math.PI*1.1+((tn/600)%(Math.PI*2)),Math.PI*1.45+((tn/600)%(Math.PI*2))); ctx.stroke(); }
  function blit(SC,f,sc,dy){ const k=(SC.naturalHeight||SC.height)/SC._fh; ctx.drawImage(SC,f.x*k,f.y*k,f.w*k,f.h*k,-f.ax*sc,-f.ay*sc+(dy||0),f.w*sc,f.h*sc); }
  function bodyImg(x,y,h,rot,opt,base,SC,tn){
    const M=RIDER_META[base], u=h/130, sc=125*u/360, bob=(opt.bob||0)*u*.6;
    const sd=opt.sdir||1, sw=opt.swing||0, wu=opt.windup||0, ln=(opt.lean||0)+rot;
    let fi=0, r2=rot+(opt.lean||0), flip=false;
    if(Math.abs(rot)>.8){ fi=5; r2=0; }
    else if(sw>0||wu>0){ fi=sd<0?11:4; }
    else if(opt.fist){ fi=12; r2=0; }
    else if(ln>.1){ fi=2; r2=ln-.28; } else if(ln<-.1){ fi=3; r2=ln+.28; }
    else if(opt.look) fi=opt.look<0?7:8;
    else if((opt.tuck||0)>.55) fi=1;
    r2=Math.max(-.25,Math.min(.25,r2)); if(fi<2||fi>3) r2=Math.max(-.12,Math.min(.12,r2));
    const f=M[fi];
    ctx.save(); ctx.translate(x,y); ctx.rotate(r2);
    ctx.save(); if(flip) ctx.scale(-1,1); blit(SC,f,sc,bob);
    if(fi===4||fi===11){ const m=fi===4?1:-1, hx=(f.hx-f.ax)*sc, hy=(f.hy-f.ay)*sc+bob, wpn=opt.weapon||"paper";
      const ang=sw>0?(-1.9+sw*2.3):(-1.5-wu*.9);
      ctx.save(); ctx.translate(hx-m*4*u,hy+2*u); ctx.scale(m,1); ctx.rotate(ang); drawWeapon(ctx,wpn,u*1.15);
      if(sw>.2&&sw<.9){ ctx.rotate(-ang); ctx.strokeStyle="rgba(255,255,255,.6)"; ctx.lineWidth=3*u; ctx.beginPath(); ctx.arc(0,0,40*u,-1.9+sw*1.2,-1.9+sw*2.3); ctx.stroke(); }
      ctx.restore(); }
    ctx.restore();
    if(opt.nitro&&fi<2){ const fl=10+Math.random()*16, fx=19*u, fy=-40*u+bob; const fg=ctx.createRadialGradient(fx,fy,1,fx,fy,fl*u);
      fg.addColorStop(0,"rgba(255,250,210,.95)"); fg.addColorStop(.35,"rgba(255,170,40,.75)"); fg.addColorStop(1,"rgba(255,80,20,0)");
      ctx.fillStyle=fg; ctx.beginPath(); ctx.arc(fx,fy,fl*u,0,7); ctx.fill(); }
    shieldFx(u,opt,tn);
    ctx.restore(); }
  function drawDownImg(x,y,h,base,SC,d){
    const M=RIDER_META[base], u=h/130, sc=125*u/360, k=Math.max(0,Math.min(1,d.k)), dir=d.dir||1, tn=performance.now();
    if(k<.62){ const e=k/.62, bx=dir*(e*34)*u;
      ctx.save(); ctx.translate(x+bx,y); if(dir<0) ctx.scale(-1,1); blit(SC,M[5],sc*.95); ctx.restore();
      const air=Math.min(1,e/.55), rx=dir*(30+(1-Math.pow(1-e,2))*110)*u;
      if(e<.55){ const ry=-Math.sin(air*Math.PI)*46*u; ctx.save(); ctx.translate(x+bx+rx,y+ry-30*u); ctx.rotate(dir*(air*2.2-.4)); if(dir<0) ctx.scale(-1,1); blit(SC,M[9],sc*.85); ctx.restore(); }
      else { ctx.save(); ctx.translate(x+bx+rx,y); ctx.rotate(dir*.08*Math.sin(tn/50)); blit(SC,M[10],sc*.85); ctx.restore(); }
      if(k<.5){ ctx.fillStyle="#ffd23f"; ctx.font=`${Math.max(10,16*u)}px sans-serif`; ctx.textAlign="center"; ctx.fillText("★ ★",x+bx+rx,y-90*u); } }
    else { ctx.save(); ctx.globalAlpha=Math.floor(tn/90)%2?.35:1; ctx.translate(x,y); blit(SC,M[0],sc); ctx.restore(); } }
  // crash: the bike slides on its side, the rider tumbles away, then runs back and remounts
  function drawDown(x,y,h,ro,d){
    const B=bikeOnly(ro), RD=riderOnly(ro), w=h*B.aspect, u=h/130, k=Math.max(0,Math.min(1,d.k)), dir=d.dir||1;
    let bRot, bx; if(k<.55){ const e=k/.55; bRot=dir*1.4*Math.min(1,e*3); bx=dir*e*24*u; } else { const e=(k-.55)/.45; const ee=e*e*(3-2*e); bRot=dir*1.4*(1-ee); bx=dir*24*u*(1-ee); }
    ctx.save(); ctx.translate(x+bx,y); ctx.rotate(bRot); ctx.drawImage(B.c,-w/2,-h,w,h); ctx.restore();
    let rx,ry,rr2,sc=1;
    if(k<.55){ const e=k/.55; rx=dir*(30+e*95)*u; ry=-Math.sin(e*Math.PI)*45*u; rr2=dir*e*7.5; sc=.92; }
    else { const e=(k-.55)/.45; rx=dir*125*u*(1-e); ry=-Math.abs(Math.sin(e*Math.PI*4))*5*u; rr2=0; sc=.92+.08*e; }
    ctx.save(); ctx.translate(x+bx+rx,y+ry-60*u); ctx.rotate(rr2); ctx.scale(sc,sc); ctx.drawImage(RD.c,-w/2,-h+60*u,w,h); ctx.restore();
    if(k<.5){ ctx.fillStyle="#ffd23f"; ctx.font=`${Math.max(10,16*u)}px sans-serif`; ctx.textAlign="center"; ctx.fillText("★ ★",x+bx+rx,y+ry-110*u); }
  }
  function drawPlayer(plain){
    const h=redline?Math.min(camDepth/playerZ*WH.bike*W/2*1.05,H*.56):camDepth/playerZ*WH.bike*W/2*(o.fill?.7:.84)*(H<300&&o.fill?H/300:1), x=CX, y=H-4;
    let rot=P.lean;
    if(P.state==="crash"){ const k=Math.min(1,(now-P.crashT)/220); rot=1.2*k*(P.crashT%2?1:-1); }
    if(P.state==="skid") rot+=Math.sin(now/40)*.3;
    const sk=now-P.swipeT, swing=sk<420?sk/420:0, sp=Math.min(1.3,P.v/VREF);
    const down=P.state==="down"?{k:(now-P.downT)/2000,dir:P.downDir||1}:null;
    if(down&&down.k<.45&&Math.random()<.6) sparks(1,x+(P.downDir||1)*20,H-8);
    drawRider(x,y,h,ME,rot,{plain,nitro:P.boostUntil>now&&phase==="race",swing,sdir:P.swipeDir,weapon:gp?P.weapon.type:"paper",
      shield:gp&&phase==="race"?P.shield:0,shieldHit:gp?P.shieldHit:null,shieldFlash:Math.max(0,1-(now-(P.shieldFlashT||-9999))/380),look:gp&&P.lookUntil>now&&!swing&&P.state==="ride"?P.lookDir:0,fist:finishT!=null&&now-finishT<3500&&(gp?gpPlace():placeOf())<=3,tuck:Math.min(1,sp*.9),spin:phase==="idle"||phase==="countdown"?0:sp*2,bob:P.bob||0,down});
    if(P.state==="crash"){ ctx.fillStyle="#ffd23f"; ctx.font="22px sans-serif"; ctx.textAlign="center"; ctx.fillText("★  ★",x+Math.sin(now/120)*10,y-h*.9); }
    if(P.copUntil>now&&phase==="race"){ const cx=W*.84, ch=h*.95;
      drawRider(cx,H-6,ch,{jacket:"#26355a",helmet:"#fff4e2",paint:"#fff4e2"},Math.sin(now/200)*.05,{});
      const on=Math.floor(now/120)%2; glow(cx-10,H-ch*1.02,ch*.25,on?"rgba(255,40,40,.7)":"rgba(40,110,255,.7)"); glow(cx+10,H-ch*1.02,ch*.25,on?"rgba(40,110,255,.7)":"rgba(255,40,40,.7)");
      ctx.font=`${Math.max(11,ch*.1)}px 'Racing Sans One','Arial Black',sans-serif`; ctx.fillStyle="#fff4e2"; ctx.textAlign="center"; ctx.fillText("GRAMMAR COP",cx,H-ch*1.18); }
  }
  function drawFX(){
    const sp=P.v/VREF, boost=P.boostUntil>now&&phase==="race";
    if(sp>.55&&phase!=="idle"){ const n=boost?26:14, a0=boost?.55:.28*Math.min(1,(sp-.55)*3);
      ctx.strokeStyle=`rgba(255,250,235,${a0})`; ctx.lineWidth=boost?2.2:1.4; ctx.beginPath();
      const t=performance.now()/1000;
      for(let i=0;i<n;i++){ const a=(i/n)*Math.PI*2+i*1.7, ph=((t*(boost?3.2:2)+i*.37)%1), r0=W*(.18+ph*.55), r1=r0+W*(.05+ph*.12)*(boost?1.6:1);
        const cx=CX, cy=HY+(H-HY)*.15, ca=Math.cos(a), sa=Math.sin(a)*.6; if(cy+sa*r0<HY-10) continue;
        ctx.moveTo(cx+ca*r0,cy+sa*r0); ctx.lineTo(cx+ca*r1,cy+sa*r1); }
      ctx.stroke(); }
    for(const p of parts){ if(p.k==="spark"){ ctx.strokeStyle=`rgba(255,${200},60,${p.life})`; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(p.x,p.y); ctx.lineTo(p.x-p.vx*.03,p.y-p.vy*.03); ctx.stroke(); }
      else { ctx.fillStyle=`rgba(230,205,160,${p.life*.45})`; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,7); ctx.fill(); } }
    for(const b of bursts){ const k=b.t/.5, r=30+k*60; ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(-.2*b.dir); ctx.globalAlpha=1-k;
      ctx.fillStyle="#ffd23f"; ctx.strokeStyle="#1b1b22"; ctx.lineWidth=4; ctx.beginPath(); for(let i=0;i<16;i++){ const rr2=i%2?r*.55:r, an=i/16*Math.PI*2; ctx.lineTo(Math.cos(an)*rr2,Math.sin(an)*rr2*.75); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle="#e0392b"; ctx.font=`${Math.round(r*.55)}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText("WHAP!",0,2); ctx.restore(); }
    if(boost){ ctx.fillStyle="rgba(255,120,30,.07)"; ctx.fillRect(-W,-H,W*3,H*3); }
  }
  function drawHUD(){
    if(o.hud===false) return;
    const x0=18, x1=W-18, y=18;
    ctx.fillStyle="rgba(15,13,20,.55)"; rr(ctx,x0-8,y-10,x1-x0+16,20,10); ctx.fill();
    ctx.fillStyle="rgba(255,244,226,.35)"; ctx.fillRect(x0,y-1.5,x1-x0-14,3);
    for(let i=0;i<3;i++) for(let j=0;j<2;j++){ ctx.fillStyle=(i+j)%2?"#1b1b22":"#fff4e2"; ctx.fillRect(x1-12+i*4,y-4+j*4,4,4); }
    const px=z=>x0+Math.max(0,Math.min(1,(z-HUD0)/HUDLEN))*(x1-x0-14);
    riders.forEach(r=>{ ctx.fillStyle="#111"; ctx.beginPath(); ctx.arc(px(r.z),y,6.5,0,7); ctx.fill(); ctx.fillStyle=r.jacket; ctx.beginPath(); ctx.arc(px(r.z),y,4.6,0,7); ctx.fill(); });
    if(gp) rivals.forEach(g=>{ ctx.fillStyle="#111"; ctx.beginPath(); ctx.arc(px(g.z),y,5,0,7); ctx.fill(); ctx.fillStyle=g.kit.jacket; ctx.beginPath(); ctx.arc(px(g.z),y,3.4,0,7); ctx.fill(); });
    if(gp) for(let L=1;L<gpLaps;L++){ ctx.fillStyle="rgba(255,244,226,.7)"; ctx.fillRect(px(GP.START+L*GP.LAP_LEN)-1,y-6,2,12); }
    ctx.fillStyle="#111"; ctx.beginPath(); ctx.arc(px(P.z),y,8.5,0,7); ctx.fill(); ctx.fillStyle="#ff6a1a"; ctx.beginPath(); ctx.arc(px(P.z),y,6.5,0,7); ctx.fill();
    if(redline){ if(phase==="race"||phase==="done") rlHUD(); return; }
    if(phase==="race"||phase==="done"){ const p=gp?gpPlace():placeOf(), fs=Math.round(Math.max(28,W*.05));
      ctx.font=`italic ${fs}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="left"; ctx.textBaseline="top";
      ctx.lineWidth=5; ctx.strokeStyle="#1b1b22"; ctx.strokeText(ord(p),16,36); ctx.fillStyle=p===1?"#ffd23f":"#fff4e2"; ctx.fillText(ord(p),16,36);
      const bw=ctx.measureText(ord(p)).width; ctx.font=`${Math.round(fs*.42)}px 'Racing Sans One','Arial Black',sans-serif`; const tot=gp?"/ 12":"/ 4"; ctx.strokeText(tot,22+bw,36+fs*.48); ctx.fillStyle="#fff4e2"; ctx.fillText(tot,22+bw,36+fs*.48);
      if(gp){ const lt=`LAP ${Math.min(gpLaps,lapIdx+1)}/${gpLaps}`; ctx.font=`italic ${Math.round(fs*.8)}px 'Racing Sans One','Arial Black',sans-serif`; ctx.textAlign="right"; ctx.lineWidth=5; ctx.strokeText(lt,W-16,36); ctx.fillStyle=lapIdx>=gpLaps-1?"#ffd23f":"#fff4e2"; ctx.fillText(lt,W-16,36); } }
  }
  let last=performance.now(), ema=16, frames=0;
  // One frame. The next frame is booked first and every step is guarded: a failure in one part (seen on one laptop:
  // the bike never drew and the clock froze at 0.0s) can no longer stop the whole race. Failures are reported once.
  function step(name,f){ try{ return f(); }catch(e){ reportErr(name,e); return undefined; } }
  function loop(t){
    raf=0; if(!running) return; raf=requestAnimationFrame(loop);
    const raw=t-last, dt=Math.min(.05,raw/1000); last=t; step("update",()=>update(dt));
    if(phase==="race"){ ema=ema*.95+raw*.05; frames++; } if(quality>0&&frames>150&&ema>26){ quality=0; DRAW=attract?90:110; resize(); }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const shx=(Math.random()-.5)*shakeAmt, shy=(Math.random()-.5)*shakeAmt*.6;
    ctx.save(); ctx.translate(CX+shx,H+shy); ctx.rotate(tilt); ctx.translate(-CX,-H);
    step("sky",drawSky); const base=step("road",drawRoad); if(base!=null) step("sprites",()=>drawSprites(base));
    ctx.save(); const ok=step("player",()=>{ drawPlayer(); return 1; }); ctx.restore();
    if(!ok){ ctx.save(); step("player-plain",()=>drawPlayer(true)); ctx.restore(); }
    step("fx",drawFX);
    ctx.restore();
    if(TH.rain) step("rain",drawRain);
    step("vignette",()=>ctx.drawImage(vignC,0,0,W,H));
    step("hud",()=>{ drawHUD(); if(gp&&o.hud!==false) drawGPHud(); });
    if(listeners.frame) step("frame",()=>emit("frame",cv));
  }
  function resume(){ if(running&&raf) return; running=true; last=performance.now(); if(phase==="race") t0=performance.now()-now; raf=requestAnimationFrame(loop); }
  function pause(){ running=false; if(raf) cancelAnimationFrame(raf); raf=0; }

  const onResize=()=>resize(); window.addEventListener("resize",onResize);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ for(const k in CACHE) delete CACHE[k]; });
  if(gp) loadGP(league,o.laps||3,[]); else if(redline) loadRL(o.pack||"animals",league); else load(league,raceIdx); resize(); raf=requestAnimationFrame(loop);
  if(attract){ lights=4; go(); }

  return {
    load:(lg,ri)=>{ o.text=null; o.ghost=null; load(lg,ri); }, loadText, loadGP, loadRL, rlInfo:()=>({idx,top:Math.round(rl.top),fails,phase,dist:rl.dist,v:rl.v,n:words.length,word:words[idx]||"",pic:rlPics[idx]||"",next:words[idx+1]||"",nextPic:rlPics[idx+1]||""}), rlWords:()=>words.slice(), mute:ms=>{ muteUntil=Math.max(muteUntil,performance.now()+ms); }, countdown, finish:()=>{ finishT=null; finish(true); },
    listen:()=>{ Sound.setQuiet(true); Voice.use(voiceHandler); }, voiceHandler,
    setAutopilot:(on,wpm)=>{ autopilot=on; if(wpm) apWpm=wpm; if(on) Sound.setQuiet(false); },
    on:(k,f)=>{ (listeners[k]=listeners[k]||[]).push(f); },
    row:()=>{ if(!gp||phase!=="race") return null; const r=nextPending(); return r?{w:r.words,c:r.content,tags:[0,1,2].map(i=>laneTag(r,i)),id:r.z,open:r.z-P.z<=GP.ROW_GAP*SEG*GP.OPEN,lane:P.lane}:null; },
    pause, resume, resize,
    pose:(x,y,h,kit,rot,opt)=>drawRider(x,y,h,kit==="me"?ME:kit,rot,opt),
    // for race videos: the last words read, the word now, the next ones (Rash GP: the sign's three words)
    caption:()=>{ if(phase!=="race"&&phase!=="done") return null;
      if(gp){ const fin=rows.filter(r=>r.state!==0).slice(-3); const r=curRow();
        return { n:fin.length, done:fin.map(x=>({w:x.state===1?x.words[x.chosen]:x.words[x.content.indexOf("nitro")>=0?x.content.indexOf("nitro"):1],ok:x.state===1})), choices:phase==="race"&&r?r.words:null, next:[] }; }
      const a=Math.max(0,idx-(redline?3:2)); return { n:idx, done:words.slice(a,idx).map((w,i)=>({w:w.replace(/[^A-Za-z'’-]/g,""),ok:status[a+i]!=="miss"})), cur:phase==="race"?words[idx]||null:null, next:words.slice(idx+1,idx+(redline?3:2)).map(w=>w.replace(/[^A-Za-z'’-]/g,"")) }; },
    state:()=>({rl:redline?{dist:rl.dist,v:rl.v,p:rl.p,gear:rl.gear,rpm:rl.rpm,top:rl.top,miss:rl.miss,launch:rl.launch,ghost:rl.ghostRider?Math.round(rl.ghostRider.z):null}:null,gp:gp?{shield:P.shield,weapon:P.weapon.type,kos,blocks,hitsTaken,pstate:P.state,atk:atkTarget&&atkTarget.atkWord?{word:atkTarget.atkWord,name:atkTarget.name}:null,attacks:rivals.filter(r=>r.attack).length,downs:rivals.filter(r=>r.down).length,rows:rows.map(r=>({words:r.words,content:r.content,st:r.state,chosen:r.chosen,lap:r.lap,z:r.z})),lane:P.lane,lap:lapIdx,place:gpPlace(),heat,missed:gpMissed,wrong:gpWrong,crashes,v:P.v,z:P.z,draft,rivals:rivals.map(r=>({n:r.name,z:Math.round(r.z),lane:r.lane}))}:null,phase,idx,total:words.length,P:{...P},place:placeOf(),swipes,dodges,ema,quality,acts:acts.map(a=>a?a.type:null),riders:riders.map(r=>({name:r.name,z:Math.round(r.z),bound:r.bound})),words:[...words]}),
    judgeWord:(w,final=true,last=false)=>judge(norm(w),null,final,last)
  };
}
const ord=n=>n+(["th","st","nd","rd"][(n%100-20)%10]||["th","st","nd","rd"][n%100]||"th");

/* ================= progress (stored on this device) ================= */
const Store = {
  get(k,d){ try{ const v=localStorage.getItem("rr."+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem("rr."+k,JSON.stringify(v)); }catch(e){} }
};
function stars(lg){ const s=Store.get("stars."+lg,null); return Array.isArray(s)&&s.length===RACES.length?s:RACES.map(()=>0); }
function saveStars(lg,ri,n){ const s=stars(lg); if(n>s[ri]){ s[ri]=n; Store.set("stars."+lg,s); } return s; }
function nickname(){ let n=Store.get("name",null); if(!n||!/^[A-Za-z]+\d{2}$/.test(n)){ n=randomName(); Store.set("name",n); } return n; }

/* ================= rider: secret device key, Rash Points, the unlock ladder ================= */
// keep rp thresholds in sync with LEVELS in functions/_lib/rr.js; live:false = coming in a later phase
const LADDER=[
  {rp:0,    items:[["Rash GP, Story races and all three reading levels",1],["Race any link a friend sends you",1],["Rematch: best of 3",1],["Redline: the solo drag race",1]]},
  {rp:150,  items:[["Make a race from 10 to 20 of your own words",1],["Duel a friend with a link",1]]},
  {rp:450,  items:[["Paint shop: pick your bike's colours",1],["See which words your friends missed",1]]},
  {rp:1000, items:[["Up to 30 words in a race",1],["Group links for up to 10 riders",1],["Rajasthan Desert circuit",1]]},
  {rp:2000, items:[["Passages: your own story race",1],["Western Ghats circuit",1]]},
  {rp:3500, items:[["Private live room for 2 to 4 friends",0],["Decoder event",0]]},
  {rp:5000, items:[["Race links last 30 days",1],["Live rooms of 6",0],["Mumbai Night circuit",0]]},
  {rp:8000, items:[["Group links for up to 50 riders",1],["Run a cup",0],["Ladakh Pass circuit",0]]} ];
const levelOf=rp=>{ let l=1; LADDER.forEach((s,i)=>{ if(rp>=s.rp) l=i+1; }); return l; };
const Rider={ _me:null,
  key(){ let k=Store.get("riderKey",null); if(typeof k!=="string"||!/^[a-z2-7]{20,40}$/.test(k)){ const A="abcdefghijklmnopqrstuvwxyz234567"; k=Array.from(crypto.getRandomValues(new Uint8Array(26)),x=>A[x%32]).join(""); Store.set("riderKey",k); } return k; },
  setKey(k){ k=String(k||"").toLowerCase().replace(/[^a-z2-7]/g,""); if(k.length<20||k.length>40) return false; Store.set("riderKey",k); Store.set("adoptName",true); this._me=null; return true; },
  async me(){ try{ const r=await fetch("/api/me",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({key:this.key(),name:Store.get("adoptName",false)?null:nickname()})});
      if(!r.ok) throw 0; const j=await r.json(); this._me=j; if(j.name){ Store.set("name",j.name); Store.set("adoptName",false); } Store.set("rpCache",{rp:j.rp,level:j.level}); (j.made||[]).slice().reverse().forEach(m=>{ if(!this.made().includes(m.code)) this.addMade(m.code); }); return j; }catch(e){ return null; } },
  cached(){ return this._me||Store.get("rpCache",null); },
  made(){ return Store.get("madeRaces",[]); }, addMade(c){ const l=this.made().filter(x=>x!==c); l.unshift(c); Store.set("madeRaces",l.slice(0,40)); } };
function esc(t){ return String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
// results card: RP just earned, the level bar, and anything that unlocked
function rpPanel(el,rp,rider){ if(!el) return; if(!rp||!rider){ el.hidden=true; return; } el.hidden=false;
  const lv=rider.level, cur=LADDER[lv-1].rp, nxt=LADDER[lv]?LADDER[lv].rp:null, pct=nxt?Math.round((rider.rp-cur)/(nxt-cur)*100):100;
  const ups=[]; for(let l=rp.levelBefore+1;l<=rp.level;l++) LADDER[l-1].items.forEach(([t,live])=>{ if(live) ups.push(t); });
  const nextLive=nxt?LADDER[lv].items.find(x=>x[1])||LADDER[lv].items[0]:null;
  el.innerHTML=`<div class="rpb-top"><div class="rpb-gain">+${rp.gained}<small> Rash Points</small></div><div class="rpb-lv">Level ${lv}</div></div>
    <div class="rpb-parts">${rp.parts.filter(p=>p[1]>0).map(p=>`<span>${esc(p[0])} <b>+${p[1]}</b></span>`).join("")}</div>
    <div class="rpb-bar"><i style="width:${Math.max(3,Math.min(100,pct))}%"></i></div>
    <div class="rpb-next">${nxt?`${rider.rp} / ${nxt} RP · next: ${esc(nextLive[0])}${nextLive[1]?"":" (coming soon)"}`:`${rider.rp} RP · every unlock is yours`}</div>
    ${ups.length?`<div class="rpb-up"><b>Unlocked!</b> ${ups.map(esc).join(" · ")}${ups.some(t=>/Make a race/.test(t))?' <a href="make.html">Make one now →</a>':""}</div>`:""}`;
  if(ups.length) Sound.tone(784,.12,"square",.05), setTimeout(()=>Sound.tone(1046,.18,"square",.05),130); }
// share a made race: the phone's share sheet, else WhatsApp / copy
function raceLink(code){ return location.origin+"/r/"+code; }
async function shareRace(text,url){ try{ if(navigator.share){ await navigator.share({text,url}); ev("share_link"); return "shared"; } }catch(e){ if(e&&e.name==="AbortError") return "cancel"; }
  try{ await navigator.clipboard.writeText(text+" "+url); ev("share_copy"); return "copied"; }catch(e){ return "none"; } }

// count a moment that matters for growth (link opened, shared, challenge made); no personal data
function ev(k){ try{ if(IN_VIEWER) return; const b=JSON.stringify({k}); if(navigator.sendBeacon) navigator.sendBeacon("/api/ev",new Blob([b],{type:"application/json"})); else fetch("/api/ev",{method:"POST",headers:{"content-type":"application/json"},body:b,keepalive:true}); }catch(e){} }
// a 1080x1350 results picture for WhatsApp status / stories: your painted rider, the result, the link
async function shareCard(o){
  const W=1080, H=1350, c=document.createElement("canvas"); c.width=W; c.height=H; const g=c.getContext("2d");
  try{ if(document.fonts&&document.fonts.load) await Promise.race([document.fonts.load("italic 80px 'Racing Sans One'"),new Promise(r=>setTimeout(r,1200))]); }catch(e){}
  for(let i=0;i<40&&!skinCanvas(SKINS.ME);i++) await new Promise(r=>setTimeout(r,100));
  const sky=g.createLinearGradient(0,0,0,H*.55); sky.addColorStop(0,"#2f7fd0"); sky.addColorStop(1,"#bfe7f7"); g.fillStyle=sky; g.fillRect(0,0,W,H*.55);
  g.fillStyle="#6f9e74"; g.beginPath(); g.moveTo(0,H*.55); for(let x=0;x<=W;x+=30) g.lineTo(x,H*.55-60-Math.sin(x*.012)*40-Math.sin(x*.031)*18); g.lineTo(W,H*.55); g.fill();
  g.fillStyle="#2a8dbd"; g.fillRect(0,H*.55-6,W*.4,8);
  g.fillStyle="#57565f"; g.beginPath(); g.moveTo(W*.46,H*.55); g.lineTo(W*.54,H*.55); g.lineTo(W*1.05,H); g.lineTo(-W*.05,H); g.fill();
  g.fillStyle="#86b84a"; g.beginPath(); g.moveTo(0,H*.55); g.lineTo(W*.46,H*.55); g.lineTo(-W*.05,H); g.lineTo(0,H); g.fill(); g.beginPath(); g.moveTo(W,H*.55); g.lineTo(W*.54,H*.55); g.lineTo(W*1.05,H); g.lineTo(W,H); g.fill();
  g.fillStyle="#f7f2e6"; for(let k=0;k<7;k++){ const t=k/7, y=H*.55+(H*.45)*t*t, h=10+t*60, w=4+t*16; g.fillRect(W/2-w/2,y,w,h); }
  const shade=g.createLinearGradient(0,0,0,H); shade.addColorStop(0,"rgba(12,10,16,.82)"); shade.addColorStop(.42,"rgba(12,10,16,.15)"); shade.addColorStop(.7,"rgba(12,10,16,0)"); shade.addColorStop(1,"rgba(12,10,16,.9)"); g.fillStyle=shade; g.fillRect(0,0,W,H);
  { const sg=g.createRadialGradient(W*.8,H*.2,10,W*.8,H*.2,150); sg.addColorStop(0,"rgba(255,246,200,.95)"); sg.addColorStop(.45,"rgba(255,220,120,.55)"); sg.addColorStop(1,"rgba(255,200,80,0)"); g.fillStyle=sg; g.beginPath(); g.arc(W*.8,H*.2,150,0,7); g.fill(); }
  const SC=skinCanvas(SKINS.ME); if(SC){ const f=RIDER_META[SKINS.ME[0]][o.win?12:0], k=(SC.naturalHeight||SC.height)/SC._fh, sc=640/f.h; g.drawImage(SC,f.x*k,f.y*k,f.w*k,f.h*k,W/2-f.ax*sc,H*.93-f.ay*sc,f.w*sc,f.h*sc); }
  const disp="'Racing Sans One','Arial Black',sans-serif";
  g.textBaseline="alphabetic"; g.textAlign="left";
  g.font=`italic 64px ${disp}`; g.fillStyle="#fff4e2"; g.fillText("READ",64,120); g.fillStyle="#ff6a1a"; g.fillText("RASH",64+g.measureText("READ").width,120);
  { const lw=g.measureText("READRASH").width+64+26; g.fillStyle="#ff6a1a"; g.fillRect(lw,74,6,52); g.font=`italic 50px ${disp}`; g.fillStyle="#fff4e2"; g.fillText("Read to ride.",lw+24,118); }
  g.font="700 30px Verdana,sans-serif"; g.fillStyle="#ffd23f"; g.fillText(String(o.kicker||"").toUpperCase(),66,190);
  g.font=`italic 150px ${disp}`; g.fillStyle="#fff4e2"; let big=String(o.big||""); while(g.measureText(big).width>W-120&&big.length>3) g.font=`italic ${parseInt(g.font.match(/\d+/)[0])-10}px ${disp}`; g.fillText(big,60,340);
  g.font=`italic 64px ${disp}`; g.fillStyle="#ff6a1a"; g.fillText(String(o.line||""),64,420);
  const st=o.stats||[]; st.forEach(([lab,val],i)=>{ const x=64+i*(W-128)/st.length, y=H-230;
    g.fillStyle="rgba(255,248,236,.95)"; const bw=(W-128)/st.length-16; g.beginPath(); if(g.roundRect) g.roundRect(x,y,bw,120,18); else g.rect(x,y,bw,120); g.fill();
    g.fillStyle="#1b1b22"; g.font=`italic 54px ${disp}`; g.textAlign="center"; g.fillText(String(val),x+bw/2,y+66); g.font="700 22px Verdana,sans-serif"; g.fillStyle="#6b6476"; g.fillText(String(lab).toUpperCase(),x+bw/2,y+100); g.textAlign="left"; });
  g.fillStyle="#ffd23f"; g.font=`italic 46px ${disp}`; g.textAlign="center"; g.fillText(String(o.cta||"Beat me on ReadRash"),W/2,H-70);
  g.fillStyle="#fff4e2"; g.font="700 30px Verdana,sans-serif"; g.fillText(String(o.url||"readrash.com").replace(/^https?:\/\//,""),W/2,H-26); g.textAlign="left";
  const blob=await new Promise(r=>c.toBlob(r,"image/png")); const file=new File([blob],"readrash.png",{type:"image/png"});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:o.text?o.text+(o.url?" "+o.url:""):undefined}); ev("share_image"); return "shared"; } }catch(e){ if(e&&e.name==="AbortError") return "cancel"; }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="readrash.png"; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },2000); ev("share_image"); return "saved"; }

/* ================= face cam: the player's camera in a bubble. A plain <video> the browser composites itself:
   zero cost to the game. Camera only (never the mic), never uploaded, never stored. ================= */
const FaceCam={ stream:null, vid:null, mode:"off",
  async start(vid,mode){ this.vid=vid; this.mode=mode||"on";
    if(!this.stream){ try{ this.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:360},height:{ideal:360},frameRate:{ideal:30,max:30}},audio:false}); }
      catch(e){ this.stream=null; return e&&e.name==="NotAllowedError"?"blocked":"none"; } }
    vid.srcObject=this.stream; vid.muted=true; vid.playsInline=true; try{ await vid.play(); }catch(e){} return "ok"; },
  stop(){ if(this.stream){ this.stream.getTracks().forEach(t=>t.stop()); this.stream=null; } if(this.vid) this.vid.srcObject=null; this.mode="off"; },
  live(){ return !!(this.stream&&this.vid&&this.vid.readyState>=2); } };
/* ================= Record my race: the race canvas + face bubble + game sound (+ voice where safe) into one clip.
   One drawImage per frame while recording, at most 960px wide, 30fps. Saved only on the player's device. ================= */
const Recorder={ rec:null, chunks:[], cv:null, g:null, off:null, mic:null, endCard:null, t0:0, blob:null, type:"",
  pick(){ for(const m of ["video/mp4;codecs=avc1,mp4a.40.2","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]) if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m)) return m; return ""; },
  ok(){ return !!(window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&this.pick()); },
  async start(ctl,game,opts){ if(this.rec) return; opts=opts||{}; this.blob=null; this.endCard=null;
    const cv=document.createElement("canvas"), k=Math.min(1,854/game.width); cv.width=Math.round(game.width*k/2)*2; cv.height=Math.round(game.height*k/2)*2;
    // every video: the race on top, a panel underneath with the face, the words being read and (Redline) the speedometer,
    // so the words never cover the race and the race never covers the words
    this.roadH=cv.height; this.panel=Math.round(Math.max(cv.width*9/16-cv.height,cv.height*.34)/2)*2; cv.height+=this.panel;
    this.cv=cv; this.g=cv.getContext("2d"); this.opts=opts; const tracks=[...cv.captureStream(30).getVideoTracks()];
    Sound.wake(); const snd=Sound.ac; const mix=Sound.ac&&Sound.ac.createMediaStreamDestination?Sound.ac.createMediaStreamDestination():null;
    if(snd&&mix){ Sound.bus().connect(mix);
      if(opts.voice&&!/Android/i.test(navigator.userAgent)){ try{ this.mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); const src=Sound.ac.createMediaStreamSource(this.mic), gn=Sound.ac.createGain(); gn.gain.value=1.4; src.connect(gn).connect(mix); }catch(e){ this.mic=null; } }
      tracks.push(...mix.stream.getAudioTracks()); }
    this.type=this.pick(); this.chunks=[];
    this.rec=new MediaRecorder(new MediaStream(tracks),{mimeType:this.type,videoBitsPerSecond:1500000});
    this.rec.ondataavailable=e=>{ if(e.data&&e.data.size) this.chunks.push(e.data); };
    this.rec.start(1000); this.t0=performance.now();
    if(!ctl._recHook){ ctl._recHook=true; ctl.on("frame",c=>{ if(this.rec) this.frame(c); }); } },
  frame(src){ const tn=performance.now(); if(tn-(this.lastF||0)<30) return; this.lastF=tn; const g=this.g, W=this.cv.width, H=this.cv.height, P=this.panel, RH=this.roadH; g.drawImage(src,0,0,W,RH);
    if(P){ const gr=g.createLinearGradient(0,RH,0,H); gr.addColorStop(0,"#1d1a22"); gr.addColorStop(1,"#121016"); g.fillStyle=gr; g.fillRect(0,RH,W,P); g.fillStyle="#000"; g.fillRect(0,RH,W,3); }
    const fc=this.opts.face&&FaceCam.live()?FaceCam.vid:null, r=Math.round(P?P*.36:Math.min(W,H)*.17), cx=Math.round(W*.04+r), cy=Math.round(P?RH+P*.5:H-r-H*.16);
    if(fc){ // the face is re-cut 15 times a second into a small round tile, then pasted every frame
      if(!this.ft||this.ft.width!==2*r) { this.ft=document.createElement("canvas"); this.ft.width=this.ft.height=2*r; this.ftT=0; }
      if(tn-this.ftT>62){ this.ftT=tn; const fg=this.ft.getContext("2d"), vw=fc.videoWidth, vh=fc.videoHeight, s=Math.max(2*r/vw,2*r/vh); fg.clearRect(0,0,2*r,2*r); fg.save(); fg.beginPath(); fg.arc(r,r,r,0,7); fg.clip();
        fg.translate(r,r); if(this.opts.mirror!==false) fg.scale(-1,1); fg.drawImage(fc,-vw*s/2,-vh*s/2,vw*s,vh*s); fg.restore(); }
      g.drawImage(this.ft,cx-r,cy-r);
      if(FaceCam.mode==="helmet"){ if(!this.vz||this.vz.width!==2*r){ const v=document.createElement("canvas"); v.width=v.height=2*r; drawVisor(v.getContext("2d"),r,r,r); this.vz=v; } g.drawImage(this.vz,cx-r,cy-r); }
      g.lineWidth=Math.max(3,r*.09); g.strokeStyle=this.opts.ring||"#ff6a1a"; g.beginPath(); g.arc(cx,cy,r,0,7); g.stroke(); }
    const f=Math.round(H*.05);
    if(this.opts.caption&&!this.endCard) this.words(g,W,H,this.opts.caption(),tn,P?{y:RH+P*.5,big:Math.min(1.5,P/H/.17),left:fc?cx+r+W*.02:W*.03,right:W*(this.opts.dial?.76:.97)}:null);
    if(this.opts.dial&&this.opts.dial.width){ const d=this.opts.dial, dh=Math.round(P?P*.86:H*.4), dw=Math.round(dh*d.width/d.height); g.drawImage(d,W-dw-Math.round(W*.02),P?RH+(P-dh)/2:H-dh-Math.round(f*1.8),dw,dh); }
    g.font=`italic ${f}px 'Racing Sans One','Arial Black',sans-serif`; g.textBaseline="top"; g.textAlign="right";
    const tag="Read to ride.", tw=g.measureText(tag).width, lw=g.measureText("READRASH").width, x=W-f*.6, y=(P?RH:H)-f*1.5;
    g.fillStyle="rgba(0,0,0,.45)"; g.fillRect(x-tw-lw-f*1.4,y-f*.25,tw+lw+f*1.6,f*1.5);
    g.fillStyle="#fff4e2"; g.fillText(tag,x,y); g.fillStyle="#ff6a1a"; g.fillText("RASH",x-tw-f*.5,y); g.fillStyle="#fff4e2"; g.fillText("READ",x-tw-f*.5-g.measureText("RASH").width,y);
    if(this.endCard){ const e=this.endCard, a=Math.min(1,(performance.now()-e.t)/350); g.fillStyle=`rgba(12,10,16,${.72*a})`; g.fillRect(0,0,W,H); g.globalAlpha=a; g.textAlign="center"; g.textBaseline="middle";
      g.fillStyle="#ffd23f"; g.font=`italic ${Math.round(H*.08)}px 'Racing Sans One','Arial Black',sans-serif`; g.fillText(e.kicker||"",W/2,H*.3);
      g.fillStyle="#fff4e2"; g.font=`italic ${Math.round(H*.2)}px 'Racing Sans One','Arial Black',sans-serif`; g.fillText(e.big||"",W/2,H*.5);
      g.fillStyle="#ff6a1a"; g.font=`italic ${Math.round(H*.07)}px 'Racing Sans One','Arial Black',sans-serif`; g.fillText(e.line||"",W/2,H*.68);
      g.fillStyle="#fff4e2"; g.font=`700 ${Math.round(H*.045)}px Verdana,sans-serif`; g.fillText(e.url||"readrash.com",W/2,H*.82); g.globalAlpha=1; } },
  /* karaoke strip at the top of the video: the words just read (green tick, red if missed), the word being read now in a
     big yellow pill, the next ones waiting. A word that's just been read pops. */
  words(g,W,H,c,tn,box){ if(!c) return; const S=Math.round(H*.064*(box?box.big:1)), s=Math.round(S*.62), y=Math.round(box?box.y:H*.205), F=sz=>`700 ${sz}px 'Atkinson Hyperlegible',Verdana,sans-serif`;
    const key=c.done.length?c.done[c.done.length-1].w+"|"+c.n:""; if(key!==this.capKey){ this.capKey=key; this.capT=tn; }
    const pop=Math.max(0,1-(tn-(this.capT||0))/350);
    const items=[]; c.done.forEach((d,i)=>items.push({t:d.w,sz:s,col:d.ok?"#7dff9b":"#ff8a7a",tick:d.ok?"✓":"✗",fresh:i===c.done.length-1}));
    if(c.cur) items.push({t:c.cur,sz:S,col:"#1b1b22",pill:"#ffd23f"}); else if(c.choices) c.choices.forEach(w=>items.push({t:w,sz:Math.round(S*.62),col:"#1b1b22",pill:"#fff4e2"}));
    (c.next||[]).forEach(w=>items.push({t:w,sz:s,col:"rgba(255,244,226,.75)"}));
    if(!items.length) return;
    const gap=Math.round(S*.45); let tot=0; items.forEach(it=>{ g.font=F(it.sz); it.w=g.measureText(it.t+(it.tick?" "+it.tick:"")).width+(it.pill?it.sz*.7:0); tot+=it.w+gap; }); tot-=gap;
    const L=box?box.left:W*.03, R=box?box.right:W*.97;
    // keep the word being read in view: if the row is too long, slide it so the current word sits about a third in
    let x=Math.max(L,L+(R-L-tot)/2); if(tot>R-L){ let before=0; for(const it of items){ if(it.pill) break; before+=it.w+gap; } x=Math.min(L,L+(R-L)*.3-before); }
    const bh=Math.round(S*1.55);
    if(!box){ g.fillStyle="rgba(12,10,16,.62)"; rr(g,Math.max(0,x-S*.5),y-bh/2,Math.min(W,tot+S),bh,bh/2); g.fill(); }
    g.save(); g.beginPath(); g.rect(L-S*.3,y-bh,R-L+S*.6,bh*2); g.clip();
    g.textBaseline="middle"; g.textAlign="left";
    for(const it of items){ const k=it.fresh?1+pop*.35:1; g.save(); g.translate(x+it.w/2,y); g.scale(k,k); g.font=F(it.sz);
      if(it.pill){ g.fillStyle=it.pill; rr(g,-it.w/2,-it.sz*.72,it.w,it.sz*1.44,it.sz*.3); g.fill(); g.fillStyle=it.col; g.fillText(it.t,-it.w/2+it.sz*.35,it.sz*.04); }
      else { g.fillStyle=it.col; g.fillText(it.t+(it.tick?" "+it.tick:""),-it.w/2,0); }
      g.restore(); x+=it.w+gap; }
    g.restore();
  },
  async finish(card){ if(!this.rec) return null; if(card){ this.endCard={...card,t:performance.now()}; await new Promise(r=>setTimeout(r,2600)); }
    const rec=this.rec; const done=new Promise(r=>rec.onstop=r); rec.stop(); await done; this.rec=null;
    if(this.mic){ this.mic.getTracks().forEach(t=>t.stop()); this.mic=null; }
    this.blob=new Blob(this.chunks,{type:this.type.split(";")[0]}); return this.blob; },
  cancel(){ if(this.rec){ try{ this.rec.stop(); }catch(e){} this.rec=null; } if(this.mic){ this.mic.getTracks().forEach(t=>t.stop()); this.mic=null; } },
  fileName(){ const d=new Date(), p=n=>String(n).padStart(2,"0"); return `readrash-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${this.blob.type.includes("mp4")?"mp4":"webm"}`; },
  canShare(){ try{ return !!(this.blob&&navigator.canShare&&navigator.canShare({files:[new File([this.blob],this.fileName(),{type:this.blob.type})]})); }catch(e){ return false; } },
  // Save: asks where to put it when the browser can (Chrome and Edge on computers); otherwise it goes to Downloads
  async save(){ if(!this.blob) return "none"; const name=this.fileName(), ext=name.split(".").pop(), mime=this.blob.type||"video/"+ext;
    if(window.showSaveFilePicker){ try{ const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:"Race video",accept:{[mime]:["."+ext]}}]});
        const w=await h.createWritable(); await w.write(this.blob); await w.close(); ev("save_video"); return "picked"; }
      catch(e){ if(e&&e.name==="AbortError") return "cancel"; } }
    const a=document.createElement("a"); a.href=URL.createObjectURL(this.blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },3000); ev("save_video"); return "saved"; },
  async share(text){ if(!this.blob) return "none"; try{ await navigator.share({files:[new File([this.blob],this.fileName(),{type:this.blob.type})],text}); ev("share_video"); return "shared"; }catch(e){ return e&&e.name==="AbortError"?"cancel":"fail"; } } };
// helmet mode: a tinted racing visor across the eyes, mouth stays visible so you can see the reading
function drawVisor(g,cx,cy,r){ g.save(); g.beginPath(); g.arc(cx,cy,r,0,7); g.clip();
  const gr=g.createLinearGradient(cx-r,cy-r*.5,cx+r,cy+r*.1); gr.addColorStop(0,"rgba(20,30,48,.93)"); gr.addColorStop(.6,"rgba(40,70,110,.9)"); gr.addColorStop(1,"rgba(20,30,48,.93)");
  g.fillStyle=gr; g.beginPath(); g.moveTo(cx-r,cy-r*.62); g.quadraticCurveTo(cx,cy-r*.78,cx+r,cy-r*.62); g.lineTo(cx+r,cy+r*.02); g.quadraticCurveTo(cx,cy+r*.18,cx-r,cy+r*.02); g.closePath(); g.fill();
  g.strokeStyle="rgba(255,255,255,.45)"; g.lineWidth=r*.06; g.beginPath(); g.moveTo(cx-r*.6,cy-r*.42); g.quadraticCurveTo(cx-r*.1,cy-r*.52,cx+r*.15,cy-r*.45); g.stroke();
  g.fillStyle="#ffd23f"; g.fillRect(cx-r,cy-r*.98,r*2,r*.3); g.restore(); }

/* shared race extras for every game page: face cam toggle, Record my race, the face bubble reacting to the race, the clip card */
function mountExtras(o){ const $=id=>document.getElementById(id), isDemo=o.isDemo||(()=>false);
  let camMode=Store.get("faceCam","off"); if(!["off","on","helmet"].includes(camMode)) camMode="off";
  let recOn=!!Store.get("recRace",false)&&Recorder.ok(), clip=null, fxT=0;
  if(!Recorder.ok()) $("recTog").closest(".ex").hidden=true;
  const ft=$("fastTog"), fm=$("fastMsg");
  if(ft){ if(!FAST_OK) ft.closest(".ex").hidden=true;
    const on=()=>Voice.fast||Voice.autoOn(), pf=()=>ft.setAttribute("aria-checked",String(on())); pf();
    const idle=()=>Voice.fastReady()?"On: hears you instantly. Runs on your device.":Voice.autoOn()?"Getting ready in the background. Until then, Chrome's voice.":on()?"Downloading once…":"Off. Uses Chrome's voice.";
    if(fm) fm.textContent=idle();
    Voice._loadSubs.push(p=>{ if(fm) fm.textContent=p<1?`Downloading once… ${Math.round(p*100)}%`:"On: hears you instantly. Runs on your device."; });
    ft.onclick=()=>{ Voice.setFast(!on(),!o.onFast); pf(); if(o.onFast) o.onFast(Voice.fast); if(fm) fm.textContent=idle();
      if(Voice.fast) Voice._fastLib().then(F=>F.load()).catch(()=>{ if(fm) fm.textContent="Couldn't download. Check your internet."; }); }; }
  Voice.warm();
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||IN_VIEWER) $("camPick").closest(".ex").hidden=true;
  const paint=()=>{ $("camPick").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.c===camMode))); $("recTog").setAttribute("aria-checked",String(recOn)); };
  $("camPick").querySelectorAll("button").forEach(b=>b.onclick=()=>{ camMode=b.dataset.c; Store.set("faceCam",camMode); paint(); if(camMode==="off"){ FaceCam.stop(); $("faceCam").hidden=true; } });
  $("recTog").onclick=()=>{ recOn=!recOn; Store.set("recRace",recOn); paint(); };
  o.ctl.on("pop",t=>{ const el=$("faceCam"); if(el.hidden) return; t=String(t).toUpperCase();
    const cls=/NITRO|SLINGSHOT|RASH!/.test(t)?"nitro":/KNOCKOUT|SHOCKED|ZAPPED|BLOCKED|SWIPE!|NICE SAVE|COCONUT|DICTIONARY/.test(t)?"good":/WRONG|HIT!|CRASH|BONK|SKID|SWIPED|MISSED|GRAMMAR/.test(t)?"bad":"";
    if(!cls) return; el.classList.remove("good","nitro","bad"); void el.offsetWidth; el.classList.add(cls); clearTimeout(fxT); fxT=setTimeout(()=>el.classList.remove(cls),900); });
  $("clipBtn").textContent="Save video";
  let shareBtn=$("clipShare"); if(!shareBtn){ shareBtn=document.createElement("button"); shareBtn.id="clipShare"; shareBtn.className="btn sm ghost"; shareBtn.textContent="Share"; shareBtn.hidden=true; $("clipBtn").after(shareBtn); }
  $("clipBtn").onclick=async()=>{ const how=await Recorder.save(); $("clipMsg").textContent=how==="picked"?"Saved.":how==="saved"?"Saved to your Downloads folder.":""; };
  shareBtn.onclick=async()=>{ const how=await Recorder.share(o.shareText?o.shareText():"Watch me race on ReadRash!"); $("clipMsg").textContent=how==="shared"?"Shared!":how==="fail"?"Couldn't share here. Save it, then share it from your gallery.":""; };
  window.addEventListener("pagehide",()=>{ FaceCam.stop(); Recorder.cancel(); });
  paint();
  return {
    async camUp(){ if(camMode==="off"||isDemo()){ $("faceCam").hidden=true; return; } const r=await FaceCam.start($("faceVid"),camMode); $("faceCam").hidden=r!=="ok"; $("faceCam").classList.toggle("helmet",camMode==="helmet"); },
    recStart(){ if(!recOn||isDemo()||Recorder.rec) return; Recorder.start(o.ctl,o.canvas,{face:camMode!=="off",voice:true,dial:o.dial||null,caption:()=>o.ctl.caption()}).then(()=>{ $("recChip").hidden=!Recorder.rec; }).catch(()=>{}); },
    finish(res,card){ if(!Recorder.rec){ clip=null; return; } if(!card||res.stopped){ Recorder.cancel(); $("recChip").hidden=true; clip=null; return; }
      clip=Recorder.finish(card).then(b=>{ $("recChip").hidden=true; return b; }); },
    showClip(){ if(!clip){ $("clipBox").hidden=true; return; } $("clipBox").hidden=false; $("clipBtn").disabled=true; $("clipHead").textContent="Making your clip…"; $("clipMsg").textContent="";
      clip.then(b=>{ if(!b||!b.size){ $("clipBox").hidden=true; return; } $("clipHead").textContent=`Your race video is ready (${Math.max(1,Math.round(b.size/1e6))} MB)`; $("clipBtn").disabled=false; $("clipShare").hidden=!Recorder.canShare(); }); },
    get on(){ return camMode!=="off"; } }; }

/* tricky words: every word a rider stumbled on, kept on this device for a Rescue Run (newest first, up to 40) */
const TINY=new Set("the and they them then than that this with was were are you your for but not she her his him its our out who has had have from into".split(" "));
const Missed={ list(){ const m=Store.get("tricky",[]); return Array.isArray(m)?m.filter(x=>Array.isArray(x)&&typeof x[0]==="string"):[]; },
  add(ws){ if(!Array.isArray(ws)||!ws.length) return; let m=this.list(); for(const raw of ws){ const w=String(raw).replace(/[^A-Za-z'’-]/g,""); if(w.length<3||TINY.has(w.toLowerCase())) continue; const i=m.findIndex(x=>x[0].toLowerCase()===w.toLowerCase()); const n=i>=0?m[i][1]+1:1; if(i>=0) m.splice(i,1); m.unshift([w,n]); } Store.set("tricky",m.slice(0,40)); },
  // read right twice in one Rescue Run and a word is rescued: off the list
  rescue(ws){ const c={}; for(const w of ws||[]){ const k=String(w).toLowerCase(); c[k]=(c[k]||0)+1; } const m=this.list().filter(x=>(c[x[0].toLowerCase()]||0)<2); Store.set("tricky",m); return m; },
  words(){ return this.list().map(x=>x[0]); } };
/* end of a race: where to ride next (Rescue Run, today's Daily Ride) and, for kids who came from formykid.org, where to leave a heart */
function endNudge(el,o={}){ if(!el) return; const n=Missed.words().length, out=[];
  if(o.rescue!==false&&n>=4) out.push(`<a class="btn sm ghost" href="redline.html?rescue=1">🛟 Rescue Run: your ${n} tricky words</a>`);
  if(o.daily!==false) out.push(`<a class="btn sm ghost" href="redline.html?daily=1">🗓️ Today's Daily Ride</a>`);
  if(Store.get("fmk",false)) out.push(`<a class="fmk" href="https://formykid.org/#pick-readrash" target="_blank" rel="noopener">❤️ Loving ReadRash? Give it a heart on For my kid</a>`);
  el.innerHTML=out.join(""); el.hidden=!out.length; }
// kids arriving from formykid.org: remembered so the finish screens can say where to leave a heart
try{ if(document.referrer&&/(^|\.)formykid\.org$/.test(new URL(document.referrer).hostname)&&!IN_VIEWER){ Store.set("fmk",true); ev("from_fmk"); } }catch(e){}
window.ReadRash = { create, FAST_OK, PACKS, LITTLE, Missed, endNudge, dayKey, dailyPack, CIRCUITS, PAINTS, PAINT_RP, applyPaint, Voice, bindMic, mountExtras, FaceCam, Recorder, drawVisor, ev, shareCard, Rider, LADDER, levelOf, rpPanel, raceLink, shareRace, esc, Sound, LEAGUES, RACES, ADJ, NOUN, randomName, VOICE_OK, IN_VIEWER, Store, stars, saveStars, nickname, norm, sim, ord,
  paintRider:(c,w,f,o)=>{ preloadRiders(); paintRider(c,w,f,o); },
  paintSprite(canvas,t,opt={}){ const g=canvas.getContext("2d"), h=canvas.height; g.clearRect(0,0,canvas.width,canvas.height); const list=t==="bike"?[bikeOnly(opt.rider||ME),riderOnly(opt.rider||ME)]:[getSprite(t,opt)]; for(const S of list){ const w=h*S.aspect; g.drawImage(S.c,(canvas.width-w)/2,0,w,h); } } };
})();
