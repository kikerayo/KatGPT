/* KatGPT · modo voz (escritorio y móvil)
   El host define:
     KatVoice.transcribe = async (wavBase64) => texto     (opcional: si no hay, usa el reconocimiento del navegador)
     KatVoice.ask        = async (texto) => respuesta     (envía al chat y devuelve lo que contestó la IA)
*/
(function(){
const V = window.KatVoice = { transcribe:null, ask:null, active:false, muted:false,
  settings:{engine:"kat", gender:"mujer", voice:"", rate:1.05, pitch:1} };   // el host puede cambiar settings
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let state="idle", level=0, raf=0, stream=null, actx=null;

/* ---------- interfaz ---------- */
const css = `
#kv{position:fixed;inset:0;z-index:50;display:none;flex-direction:column;align-items:center;justify-content:center;
  background:radial-gradient(circle at 50% 45%,color-mix(in srgb,var(--accent,#8b5cf6) 22%,#05060f) 0%,#05060f 65%);color:#fff;
  font-family:"Segoe UI",system-ui,sans-serif;animation:kvIn .35s ease}
#kv.show{display:flex}
@keyframes kvIn{from{opacity:0;transform:scale(1.03)}to{opacity:1}}
#kvOrb{width:min(360px,80vw);height:min(360px,80vw)}
#kvState{font-size:20px;font-weight:700;margin-top:6px;letter-spacing:.5px}
#kvText{max-width:min(640px,88vw);text-align:center;color:#c9cbe8;margin-top:12px;min-height:48px;font-size:15px;line-height:1.5;
  max-height:22vh;overflow:auto}
#kvBtns{display:flex;gap:18px;margin-top:28px}
#kvBtns button{width:64px;height:64px;border-radius:50%;border:0;font-size:24px;cursor:pointer;color:#fff;
  background:rgba(255,255,255,.1);backdrop-filter:blur(6px);transition:transform .15s,background .2s}
#kvBtns button:hover{transform:scale(1.08);background:rgba(255,255,255,.18)}
#kvBtns #kvClose{background:#ef4444}
#kvBtns #kvMute.on{background:#f59e0b}
#kvTop{position:absolute;top:calc(env(safe-area-inset-top) + 16px);left:0;right:0;text-align:center;font-weight:800;letter-spacing:3px;font-size:13px}
#kvTop b{background:#ef4444;color:#fff;padding:3px 9px;border-radius:7px;margin-right:6px;animation:kvLive 1.6s infinite}
@keyframes kvLive{50%{opacity:.55}}
#kvCam{display:none;width:min(420px,86vw);aspect-ratio:3/4;max-height:44vh;object-fit:cover;border-radius:26px;
  border:3px solid var(--accent,#8b5cf6);box-shadow:0 0 40px var(--glow,rgba(139,92,246,.4));background:#000}
#kv.cam #kvCam{display:block}
#kv.cam #kvOrb{width:110px;height:110px;margin-top:-62px}
#kvBtns #kvCamBtn.on{background:#22c55e}
#kvFlip{display:none}#kv.cam #kvFlip{display:inline-block}
#kvHint{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 18px);font-size:12px;color:#8a8fc7;text-align:center;padding:0 16px}
.kvMic.rec{background:#ef4444 !important;color:#fff;animation:kvPulse 1s infinite}
@keyframes kvPulse{50%{box-shadow:0 0 0 8px rgba(239,68,68,.25)}}`;
document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);
document.body.insertAdjacentHTML("beforeend", `
<div id="kv"><div id="kvTop"><b>LIVE</b>KATGPT</div><video id="kvCam" autoplay playsinline muted></video><canvas id="kvOrb"></canvas><div id="kvState">Escuchando…</div><div id="kvText"></div>
 <div id="kvBtns"><button id="kvMute" title="Silenciar micrófono">🎙</button><button id="kvCamBtn" title="Cámara: KatGPT ve lo que le enseñas">📷</button><button id="kvFlip" title="Cambiar cámara">🔄</button><button id="kvGender" title="Cambiar voz (hombre / mujer)">👩</button><button id="kvSkip" title="Saltar / hablar ya">⏭</button><button id="kvClose" title="Salir del modo voz">✕</button></div>
 <div id="kvHint">Modo Live: habla normal, KatGPT te contesta en voz alta. Puedes interrumpirle hablando. Activa 📷 para que vea lo que le enseñas.</div></div>`);
const $=id=>document.getElementById(id);
$("kvClose").onclick=()=>V.stop();
const genderIcon=()=>{ $("kvGender").textContent = (V.settings.gender||"mujer")==="hombre" ? "🧔" : "👩"; };
$("kvGender").onclick=()=>{ V.settings.engine="kat"; V.settings.gender=(V.settings.gender||"mujer")==="mujer"?"hombre":"mujer"; genderIcon();
  V.onSettings && V.onSettings(V.settings); V.stopSpeaking(); V.speak(V.settings.gender==="hombre"?"Ahora hablo con voz de hombre.":"Ahora hablo con voz de mujer."); };
$("kvMute").onclick=()=>{ V.muted=!V.muted; $("kvMute").classList.toggle("on",V.muted); $("kvMute").textContent=V.muted?"🔇":"🎙";
  if(V.muted){ abortListen(); setState("idle","Micrófono en pausa"); } else loop(); };
$("kvSkip").onclick=()=>{ if(state==="speaking"){ V.stopSpeaking(); } else if(state==="listening"){ stopRec && stopRec(); } };

/* ---------- cámara ---------- */
let cam=null, facing="user";
async function camOn(){
  try{
    cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:960},height:{ideal:1280}}});
    $("kvCam").srcObject=cam; $("kvCam").style.transform=facing==="user"?"scaleX(-1)":"none";
    $("kv").classList.add("cam"); $("kvCamBtn").classList.add("on");
  }catch(e){ $("kvText").textContent="No pude abrir la cámara: "+(e.message||e); }
}
function camOff(){ if(cam){cam.getTracks().forEach(t=>t.stop());cam=null;} $("kv").classList.remove("cam"); $("kvCamBtn").classList.remove("on"); }
$("kvCamBtn").onclick=()=>cam?camOff():camOn();
$("kvFlip").onclick=async()=>{ facing=facing==="user"?"environment":"user"; camOff(); await camOn(); };
V.frame=function(){
  const v=$("kvCam"); if(!cam||!v.videoWidth) return null;
  const k=Math.min(1,768/Math.max(v.videoWidth,v.videoHeight)), c=document.createElement("canvas");
  c.width=Math.round(v.videoWidth*k); c.height=Math.round(v.videoHeight*k);
  c.getContext("2d").drawImage(v,0,0,c.width,c.height); return c.toDataURL("image/jpeg",.8);
};

/* ---------- interrumpir hablando (barge-in) ---------- */
let bargeStop=null;
async function watchBargeIn(){
  try{
    const {stream,actx}=await getMic(); const src=actx.createMediaStreamSource(stream), an=actx.createAnalyser();
    an.fftSize=1024; src.connect(an); const buf=new Float32Array(an.fftSize); let loud=0, on=true;
    bargeStop=()=>{ on=false; try{src.disconnect()}catch{} };
    const t0=performance.now();
    (function chk(){ if(!on) return; an.getFloatTimeDomainData(buf); let s=0; for(const v of buf) s+=v*v; const rms=Math.sqrt(s/buf.length);
      if(performance.now()-t0>700 && rms>0.09){ if(++loud>6){ V.stopSpeaking(); bargeStop(); return; } } else loud=0;
      requestAnimationFrame(chk); })();
  }catch{}
}

function setState(s,label){ state=s; $("kvState").textContent=label; }

/* ---------- orbe animado ---------- */
function drawOrb(t){
  const c=$("kvOrb"), dpr=devicePixelRatio||1, W=c.clientWidth, H=c.clientHeight;
  if(c.width!==W*dpr){ c.width=W*dpr; c.height=H*dpr; }
  const x=c.getContext("2d"); x.setTransform(dpr,0,0,dpr,0,0); x.clearRect(0,0,W,H);
  const cs=getComputedStyle(document.documentElement);
  const a1=cs.getPropertyValue("--accent").trim()||"#8b5cf6", a2=cs.getPropertyValue("--accent2").trim()||"#22d3ee";
  const cx=W/2, cy=H/2, T=t/1000;
  let amp = state==="listening" ? 0.08+level*1.8 : state==="speaking" ? 0.12+0.1*Math.abs(Math.sin(T*9))*Math.abs(Math.sin(T*3.3)) : state==="thinking" ? 0.05 : 0.03;
  amp=Math.min(amp,.45);
  const R=W*0.27;
  // halo
  const g=x.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.9); g.addColorStop(0,a1+"88"); g.addColorStop(1,"transparent");
  x.fillStyle=g; x.beginPath(); x.arc(cx,cy,R*1.9,0,7); x.fill();
  // capas de la burbuja
  for(let L=0;L<3;L++){
    x.beginPath();
    for(let i=0;i<=120;i++){
      const an=i/120*Math.PI*2;
      const n=Math.sin(an*3+T*(1.3+L*.4))*.5+Math.sin(an*5-T*(2+L*.3))*.3+Math.sin(an*2+T*.7+L)*.2;
      const r=R*(1+amp*n*(1-L*.25))*(1-L*.12);
      const px=cx+Math.cos(an)*r, py=cy+Math.sin(an)*r; i?x.lineTo(px,py):x.moveTo(px,py);
    }
    const gg=x.createLinearGradient(cx-R,cy-R,cx+R,cy+R);
    gg.addColorStop(0,L%2?a2:a1); gg.addColorStop(1,L%2?a1:a2);
    x.fillStyle=gg; x.globalAlpha=L?0.45:0.9; x.shadowColor=a1; x.shadowBlur=40; x.fill();
  }
  x.globalAlpha=1; x.shadowBlur=0;
  // anillo giratorio cuando piensa
  if(state==="thinking"){
    x.strokeStyle="#fff"; x.lineWidth=3; x.lineCap="round";
    x.beginPath(); x.arc(cx,cy,R*1.35,T*4,T*4+1.4); x.stroke();
    x.globalAlpha=.4; x.beginPath(); x.arc(cx,cy,R*1.35,T*4+Math.PI,T*4+Math.PI+.8); x.stroke(); x.globalAlpha=1;
  }
  // brillo
  x.fillStyle="rgba(255,255,255,.25)"; x.beginPath(); x.ellipse(cx-R*.3,cy-R*.35,R*.28,R*.16,-.6,0,7); x.fill();
  if(V.active) raf=requestAnimationFrame(drawOrb);
}

/* ---------- micrófono + detección de silencio ---------- */
let stopRec=null, abortRec=null;
async function getMic(){
  if(!stream){ stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
  if(!actx) actx=new (window.AudioContext||window.webkitAudioContext)();
  if(actx.state==="suspended") await actx.resume();
  return {stream, actx};
}
function recordUntilSilence(maxMs=25000){
  return new Promise(async (resolve,reject)=>{
    try{
      const {stream,actx}=await getMic();
      const src=actx.createMediaStreamSource(stream), proc=actx.createScriptProcessor(4096,1,1);
      const chunks=[]; let spoke=false, lastVoice=performance.now(), t0=performance.now(), done=false, noise=0.01;
      const finish=(cancel)=>{ if(done) return; done=true; proc.disconnect(); src.disconnect(); level=0; stopRec=abortRec=null;
        resolve(cancel||!spoke?null:{pcm:concat(chunks),rate:actx.sampleRate}); };
      stopRec=()=>finish(false); abortRec=()=>finish(true);
      proc.onaudioprocess=e=>{
        const d=e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
        let s=0; for(let i=0;i<d.length;i++) s+=d[i]*d[i]; const rms=Math.sqrt(s/d.length);
        level=level*.6+Math.min(1,rms*6)*.4;
        const now=performance.now();
        if(now-t0<500) noise=Math.max(noise,rms*1.6);         // calibra ruido de fondo
        if(rms>Math.max(0.02,noise)){ spoke=true; lastVoice=now; }
        if((spoke && now-lastVoice>1300) || now-t0>maxMs) finish(false);
        if(!spoke && now-t0>12000) finish(true);              // nadie habló
      };
      src.connect(proc); proc.connect(actx.destination);
    }catch(err){ reject(err); }
  });
}
function concat(arr){ let n=0; arr.forEach(a=>n+=a.length); const o=new Float32Array(n); let k=0; arr.forEach(a=>{o.set(a,k);k+=a.length;}); return o; }
function toWav16k(pcm,rate){
  const ratio=rate/16000, n=Math.floor(pcm.length/ratio), buf=new ArrayBuffer(44+n*2), v=new DataView(buf);
  const W=(o,s)=>{for(let i=0;i<s.length;i++) v.setUint8(o+i,s.charCodeAt(i));};
  W(0,"RIFF"); v.setUint32(4,36+n*2,true); W(8,"WAVE"); W(12,"fmt "); v.setUint32(16,16,true); v.setUint16(20,1,true);
  v.setUint16(22,1,true); v.setUint32(24,16000,true); v.setUint32(28,32000,true); v.setUint16(32,2,true); v.setUint16(34,16,true);
  W(36,"data"); v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){ const s=Math.max(-1,Math.min(1,pcm[Math.floor(i*ratio)])); v.setInt16(44+i*2,s<0?s*0x8000:s*0x7fff,true); }
  let bin=""; const b=new Uint8Array(buf); for(let i=0;i<b.length;i+=0x8000) bin+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));
  return btoa(bin);
}

/* ---------- reconocimiento del navegador (móvil) ---------- */
let rec=null;
function browserListen(){
  return new Promise((resolve)=>{
    rec=new SR(); rec.lang="es-ES"; rec.interimResults=true; rec.continuous=false;
    let final=""; level=.15;
    rec.onresult=e=>{ let t=""; for(const r of e.results) t+=r[0].transcript; final=t; $("kvText").textContent=t; level=.3+Math.random()*.3; };
    rec.onerror=()=>{}; rec.onend=()=>{ level=0; rec=null; resolve(final.trim()||null); };
    stopRec=()=>rec&&rec.stop(); abortRec=()=>{ final=""; rec&&rec.abort(); };
    rec.start();
  });
}

/* ---------- escuchar (cualquier método) ---------- */
V.listen = async function(){
  if (V.transcribe){
    const r = await recordUntilSilence(); if(!r) return null;
    const prevState=state; setState("thinking","Entendiendo…");
    return (await V.transcribe(toWav16k(r.pcm,r.rate))||"").trim()||null;
  }
  if (SR) return await browserListen();
  throw new Error("Este dispositivo no tiene reconocimiento de voz");
};
function abortListen(){ abortRec && abortRec(); }

/* ---------- hablar ---------- */
function clean(t){
  return t.replace(/```[\s\S]*?```/g," (te dejé el código en el chat) ").replace(/`([^`]+)`/g,"$1")
    .replace(/[*_#>|]/g,"").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu,"").trim();
}
function pickVoice(){
  const vs=speechSynthesis.getVoices();
  const chosen=V.settings.voice && vs.find(v=>v.voiceURI===V.settings.voice);
  if(chosen) return chosen;
  return vs.find(v=>/es[-_]/i.test(v.lang)&&/natural|online|google/i.test(v.name)) || vs.find(v=>/^es/i.test(v.lang)) || null;
}
/* ---------- voces KatGPT (neuronales, funcionan dentro de la app, no dependen del dispositivo) ---------- */
V.KAT_VOICES = { hombre:{id:"es_MX-ald-medium", name:"Ald · hombre"}, mujer:{id:"es_MX-claude-high", name:"Claude · mujer"} };
let ttsLib=null, katAudio=null, speakToken=0;
async function lib(){
  if(!ttsLib) ttsLib = await import("https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm");
  return ttsLib;
}
V.katReady = async function(gender){ try{ return (await (await lib()).stored()).includes(V.KAT_VOICES[gender].id); }catch{ return false; } };
V.katDownload = async function(gender, onProgress){
  const t = await lib(), id = V.KAT_VOICES[gender].id;
  await t.download(id, p => onProgress && p.total && onProgress(Math.round(p.loaded*100/p.total)));
};
V.stopSpeaking = function(){ speakToken++; if(katAudio){ katAudio.pause(); katAudio=null; } if(window.speechSynthesis) speechSynthesis.cancel(); };
async function speakKat(parts){
  const t = await lib(), id = V.KAT_VOICES[V.settings.gender||"mujer"].id, my = ++speakToken;
  // va generando la siguiente frase mientras suena la actual
  const synth = s => t.predict({text:s, voiceId:id});
  let pending = synth(parts[0]);
  for (let i=0;i<parts.length;i++){
    const wav = await pending; if(my!==speakToken) return;
    if (i+1<parts.length) pending = synth(parts[i+1]);
    await new Promise(r=>{
      const a = katAudio = new Audio(URL.createObjectURL(wav));
      a.playbackRate = +V.settings.rate||1; a.preservesPitch = true;
      a.onended = a.onerror = () => { URL.revokeObjectURL(a.src); r(); };
      a.play().catch(r);
    });
    if(my!==speakToken) return;
  }
}
/* voces neurales de internet (el host da V.tts(texto, genero, velocidad) -> mp3 base64) */
async function speakNeural(parts){
  const my = ++speakToken, g = V.settings.gender||"mujer", rate = +V.settings.rate||1;
  const synth = s => V.tts(s, g, rate);
  let pending = synth(parts[0]);
  for (let i=0;i<parts.length;i++){
    const b64 = await pending; if(my!==speakToken) return;
    if (!b64) throw new Error("sin audio");
    if (i+1<parts.length) pending = synth(parts[i+1]);
    await new Promise(r=>{
      const a = katAudio = new Audio("data:audio/mpeg;base64,"+b64);
      a.onended = a.onerror = r; a.play().catch(r);
    });
    if(my!==speakToken) return;
  }
}
function speakSystem(parts, solo){
  return new Promise(res=>{
    let i=0; const voice=pickVoice(), my=++speakToken;
    const next=()=>{ if(i>=parts.length||my!==speakToken||(!solo&&!V.active)) return res();
      const u=new SpeechSynthesisUtterance(parts[i++].trim()); u.lang=voice?voice.lang:"es-ES"; if(voice) u.voice=voice; u.rate=+V.settings.rate||1; u.pitch=+V.settings.pitch||1;
      u.onend=next; u.onerror=next; speechSynthesis.speak(u); };
    speechSynthesis.cancel(); next();
  });
}
V.speak = async function(text){
  V.stopSpeaking();
  const raw = clean(text).match(/[^.!?\n]+[.!?]*/g)||[];
  // junta frases cortas para que suene más natural
  const parts=[]; for(const p of raw.map(s=>s.trim()).filter(Boolean)){ if(parts.length && parts[parts.length-1].length<60) parts[parts.length-1]+=" "+p; else parts.push(p); }
  if(!parts.length) return;
  if (V.tts){
    try { await speakNeural(parts); return; }
    catch(e){ console.warn("Voz neural no disponible:", e); }
  }
  if ((V.settings.engine||"kat")==="kat"){
    try { await speakKat(parts); return; }
    catch(e){ console.warn("Voz KatGPT no disponible, uso la del dispositivo:", e); }
  }
  return speakSystem(parts, !V.active);
};
V.speak_old = function(text){
  return new Promise(res=>{
    const parts=clean(text).match(/[^.!?\n]+[.!?]*/g)||[]; if(!parts.length) return res();
    let i=0; const voice=pickVoice();
    const solo=!V.active; const next=()=>{ if(i>=parts.length||(!solo&&!V.active)) return res();
      const u=new SpeechSynthesisUtterance(parts[i++].trim()); u.lang=voice?voice.lang:"es-ES"; if(voice) u.voice=voice; u.rate=+V.settings.rate||1; u.pitch=+V.settings.pitch||1;
      u.onend=next; u.onerror=next; speechSynthesis.speak(u); };
    speechSynthesis.cancel(); next();
  });
};
if (window.speechSynthesis) speechSynthesis.onvoiceschanged=()=>{};

/* ---------- bucle conversación ---------- */
let looping=false;
async function loop(){
  if(looping) return; looping=true;
  try{
    while(V.active && !V.muted){
      setState("listening","Escuchando…"); $("kvText").textContent="";
      let text;
      try{ text=await V.listen(); }catch(e){ setState("idle","No puedo usar el micrófono"); $("kvText").textContent=e.message||String(e); break; }
      if(!V.active||V.muted) break;
      if(!text){ continue; }
      $("kvText").textContent="“"+text+"”";
      const img=V.frame();
      setState("thinking", img?"Mirando…":"Pensando…");
      let reply;
      try{ reply=(await V.ask(text, img))||""; }catch(e){ reply="Uy, esa IA no respondió. Prueba con otra."; }
      if(!V.active) break;
      if(!V.tts && (V.settings.engine||"kat")==="kat" && !(await V.katReady(V.settings.gender||"mujer"))){
        setState("thinking","Descargando voz…");
        try{ await V.katDownload(V.settings.gender||"mujer", p=>$("kvState").textContent="Descargando voz… "+p+"%"); }catch{}
      }
      setState("speaking","Hablando…"); $("kvText").textContent=clean(reply).slice(0,400);
      if(!V.transcribe) { await V.speak(reply); }            // móvil: el micro del navegador no puede escuchar a la vez
      else { watchBargeIn(); await V.speak(reply); bargeStop&&bargeStop(); }
    }
  } finally { looping=false; }
}
V.start = function(){
  if(V.active) return; V.active=true; V.muted=false; $("kvMute").classList.remove("on"); $("kvMute").textContent="🎙";
  genderIcon(); $("kv").classList.add("show"); raf=requestAnimationFrame(drawOrb); loop();
};
V.stop = function(){
  V.active=false; camOff(); abortListen(); V.stopSpeaking(); cancelAnimationFrame(raf); $("kv").classList.remove("show");
  if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; }
};

/* ---------- dictado con el botón del micro ---------- */
V.dictate = async function(btn, input){
  if(btn.classList.contains("rec")){ stopRec&&stopRec(); return; }
  btn.classList.add("rec");
  try{
    const t = await V.listen();
    if(t){ input.value=(input.value?input.value+" ":"")+t; input.dispatchEvent(new Event("input")); input.focus(); }
  }catch(e){ alert(e.message||e); }
  finally{ btn.classList.remove("rec"); if(stream && !V.active){ stream.getTracks().forEach(t=>t.stop()); stream=null; } }
};
})();
