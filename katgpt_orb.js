/* KatOrb para el móvil: el asistente de voz tipo Siri, dentro de la app.
   Una isla negra crece desde arriba (donde está el notch del móvil), sale la burbuja de cristal, te escucha
   y se convierte en una onda de luz que te contesta con voz. El dibujo es el mismo que el de KatGPT para PC. */
window.KatOrb = (() => {
  const LS = "kat_orb";
  let CFG = Object.assign({ tint: "arcoiris", size: 1, sound: true, continuo: false, voz: "kat", tono: 0, velocidad: 0 },
    (() => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (_) { return {}; } })());
  const saveCfg = () => localStorage.setItem(LS, JSON.stringify(CFG));
  let cv, cx, cap, W = 0, H = 0, DPR = 1;
  let phase = "off", t0 = 0, level = 0, target = 0, analyser = null, buf = null, pop = 0, fake = 0;
  const now = () => performance.now() / 1000;
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  function setPhase(p) { phase = p; t0 = now(); }

/* ---------------- dibujo ---------------- */
  const TINTS = {
    arcoiris: [[255, 170, 90], [120, 190, 255], [255, 255, 255]],
    hielo:    [[150, 220, 255], [90, 150, 255], [235, 248, 255]],
    rosa:     [[255, 120, 200], [170, 120, 255], [255, 235, 250]],
    fuego:    [[255, 120, 40], [255, 200, 80], [255, 245, 220]],
    menta:    [[90, 255, 190], [80, 180, 255], [235, 255, 248]],
    blanco:   [[255, 255, 255], [220, 230, 255], [255, 255, 255]],
  };
  const col = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  
  
  function streak(x, y, w, h, t, a) {   // la línea de luz dentro de la burbuja
    const T = TINTS[CFG.tint] || TINTS.arcoiris;
    cx.save(); cx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 3; k++) {
      const off = (k - 1) * 1.4, ph = t * 2.2 + k;
      const g = cx.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, col(T[k], 0)); g.addColorStop(.5, col(T[k], a * (k === 2 ? .95 : .55))); g.addColorStop(1, col(T[k], 0));
      cx.fillStyle = g; cx.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, px = x - w + 2 * w * u, s = Math.sin(u * Math.PI);
        cx.lineTo(px, y + off - h * s * (0.6 + 0.4 * Math.sin(ph + u * 4))); }
      for (let i = 40; i >= 0; i--) { const u = i / 40, px = x - w + 2 * w * u, s = Math.sin(u * Math.PI);
        cx.lineTo(px, y + off + h * 0.35 * s * (0.6 + 0.4 * Math.cos(ph + u * 3))); }
      cx.fill();
    }
    cx.restore();
  }
  
  function bubble(x, y, r, t, alpha) {  // burbuja de cristal con borde irisado
    const T = TINTS[CFG.tint] || TINTS.arcoiris;
    cx.save();
    const halo = cx.createRadialGradient(x, y, r * .6, x, y, r * 2.2);
    halo.addColorStop(0, `rgba(255,255,255,${.05 * alpha})`); halo.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = halo; cx.beginPath(); cx.arc(x, y, r * 2.2, 0, 7); cx.fill();
    const body = cx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
    body.addColorStop(0, `rgba(255,255,255,${.03 * alpha})`); body.addColorStop(.8, `rgba(255,255,255,${.015 * alpha})`); body.addColorStop(1, `rgba(255,255,255,${.12 * alpha})`);
    cx.fillStyle = body; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
    cx.globalCompositeOperation = "lighter"; cx.lineWidth = Math.max(.8, r * .014); cx.filter = "blur(.4px)";
    [[T[0], -1.2, .35], [T[1], 1.2, .4], [[255, 255, 255], 0, .45]].forEach(([c, dx, a]) => {
      cx.strokeStyle = col(c, a * alpha); cx.beginPath(); cx.arc(x + dx, y + dx * .5, r - 1, 0, 7); cx.stroke(); });
    cx.filter = "blur(1px)"; cx.strokeStyle = `rgba(255,255,255,${.25 * alpha})`; cx.lineWidth = r * .03;   // brillo de arriba
    cx.beginPath(); cx.arc(x, y, r * .82, Math.PI * 1.15, Math.PI * 1.45); cx.stroke();
    cx.filter = "none"; cx.restore();
    streak(x, y, r * .62, r * (.13 + level * .25), t, alpha);
  }
  
  function wave(x, y, w, amp, t, alpha) {  // la onda de luz (cuando habla)
    const T = TINTS[CFG.tint] || TINTS.arcoiris;
    cx.save(); cx.globalCompositeOperation = "lighter";
    // amp llega como "cuánto se mueve"; el grosor real de la lente es proporcional al ancho (como en tu vídeo)
    const A = w * (.13 + Math.min(1, amp / 50) * .14);
    // un "lazo" de luz: centro que ondula + grosor que respira; varias capas cruzándose
    const ribbon = (ph, thick, color, a, dy, g0) => {
      const c = u => y + dy + Math.pow(Math.sin(u * Math.PI), 1.3) * A * .45 * Math.sin(u * 6.28 * .9 + t * 1.3 + ph);
      const h = u => Math.pow(Math.sin(u * Math.PI), 1.8) * A * thick * (.55 + .45 * Math.sin(t * 1.9 + ph * 1.7 + u * 3.5));
      cx.beginPath();
      for (let i = 0; i <= 64; i++) { const u = i / 64; cx.lineTo(x - w + 2 * w * u, c(u) - h(u)); }
      for (let i = 64; i >= 0; i--) { const u = i / 64; cx.lineTo(x - w + 2 * w * u, c(u) + h(u) * .8); }
      cx.closePath();
      const g = cx.createLinearGradient(x - w, 0, x + w, 0);
      g.addColorStop(0, col(color, 0)); g.addColorStop(g0, col(color, a)); g.addColorStop(1 - g0 * .6, col(color, a * .8)); g.addColorStop(1, col(color, 0));
      cx.fillStyle = g; cx.fill();
    };
    // 1) neblina grande y suave (el halo de tu vídeo)
    const haze = cx.createRadialGradient(x, y, 0, x, y, w * 1.05);
    haze.addColorStop(0, `rgba(255,255,255,${.16 * alpha})`); haze.addColorStop(.5, `rgba(255,255,255,${.05 * alpha})`); haze.addColorStop(1, "rgba(255,255,255,0)");
    cx.save(); cx.translate(x, y); cx.scale(1, .7); cx.translate(-x, -y); cx.fillStyle = haze; cx.fillRect(x - w * 1.1, y - w * 1.1, w * 2.2, w * 2.2); cx.restore();
    cx.filter = `blur(${w * .09}px)`; ribbon(0, 1.6, [255, 255, 255], .22 * alpha, 0, .3);
    // 2) bordes de color: copias teñidas un poco desplazadas que solo asoman por arriba y por abajo
    cx.filter = `blur(${w * .018}px)`;
    ribbon(0, 1.02, T[0], .55 * alpha, -A * .08, .25); ribbon(0, 1.02, T[1], .6 * alpha, A * .08, .25);
    ribbon(2.1, .8, T[1], .4 * alpha, -A * .07, .3); ribbon(2.1, .8, T[0], .4 * alpha, A * .07, .3);
    // 3) cuerpo blanco: dos lazos que se cruzan
    cx.filter = `blur(${w * .012}px)`;
    cx.globalCompositeOperation = "source-over";
    ribbon(0, .92, [205, 208, 215], .22 * alpha, 0, .3); ribbon(2.1, .72, [225, 228, 235], .2 * alpha, 0, .35);
    cx.globalCompositeOperation = "lighter"; cx.filter = `blur(${w * .006}px)`;
    ribbon(1.0, .16, [255, 255, 255], .75 * alpha, 0, .3); ribbon(3.1, .1, [255, 250, 240], .5 * alpha, 0, .35);   // filos brillantes
    // 4) núcleo muy brillante que se pasea
    cx.filter = `blur(${w * .05}px)`;
    const kx = x + Math.sin(t * 1.1) * w * .18;
    const core = cx.createRadialGradient(kx, y, 0, kx, y, w * .5);
    core.addColorStop(0, `rgba(255,255,255,${.55 * alpha})`); core.addColorStop(.35, `rgba(255,255,255,${.18 * alpha})`); core.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = core; cx.beginPath(); cx.ellipse(kx, y, w * .38, A * .4, 0, 0, 7); cx.fill();
    cx.filter = "none";
    cx.restore();
  }
  
  
  /* ---------- la isla (tamaño animado según la fase) ---------- */
  const ISLE = { notch: [.34, 34], drop: [.72, 230], listen: [.72, 230], think: [.94, 300], speak: [.94, 300], leave: [.34, 34], off: [0, 0] };
  let iw = 0, ih = 0;
  function island(dt) {
    const [fw, h] = ISLE[phase] || [0, 0], tw = Math.min(W * fw, 460 * (fw > .5 ? 1 : .5)), th = phase === "off" ? 0 : h * CFG.size;
    const k = 1 - Math.pow(.0009, dt);
    iw += ((phase === "leave" && now() - t0 > .45 ? 0 : tw) - iw) * k; ih += ((phase === "leave" && now() - t0 > .45 ? 0 : th) - ih) * k;
    if (iw < 2 || ih < 2 || IOS) return;   // en iPhone no se dibuja: ya tiene su Dynamic Island de verdad
    const x = (W - iw) / 2, y = TOP, r = Math.min(ih / 2, 38);
    cx.fillStyle = "#000"; cx.beginPath();
    cx.moveTo(x + r, y); cx.arcTo(x + iw, y, x + iw, y + ih, r); cx.arcTo(x + iw, y + ih, x, y + ih, r); cx.arcTo(x, y + ih, x, y, r); cx.arcTo(x, y, x + iw, y, r);
    cx.fill();
    cx.save(); cx.beginPath(); cx.rect(x, y, iw, ih); cx.clip();
  }
  let TOP = 8, last = now();
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function frame() {
    requestAnimationFrame(frame);
    if (!cv) return;
    const t = now(), dt = Math.min(.05, t - last), e = t - t0; last = t;
    cx.clearRect(0, 0, W, H);
    if (phase === "off" && iw < 2) return;
    if (analyser) { analyser.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += ((v - 128) / 128) ** 2; target = Math.min(1, Math.sqrt(s / buf.length) * 4.5); }
    else target = phase === "think" ? .35 + .25 * Math.sin(t * 5) : phase === "speak" ? fake * (.6 + .4 * Math.abs(Math.sin(t * 9))) : fake || .12;
    level += (target - level) * .2;
    const clipped = (island(dt), !IOS && iw >= 2 && ih >= 2);
    const S = CFG.size, R = 34 * S, cyB = TOP + ih * .45, ww = Math.min(iw * .42, 170 * S);
    if (phase === "notch") { if (e > .45) setPhase("drop"); }
    else if (phase === "drop") { const p = ease(e / .6); bubble(W / 2, (IOS ? TOP * .45 : TOP + 10) + (cyB - (IOS ? TOP * .45 : TOP + 10)) * p, R * (.35 + .65 * p), t, Math.min(1, p * 2)); if (e > .6) setPhase(afterDrop); }
    else if (phase === "listen") bubble(W / 2, cyB + Math.sin(t * 2) * 2, R * (1 + level * .35), t, 1);
    else if (phase === "think") {
      const p = ease(e / .55);
      if (e < .55) { bubble(W / 2, cyB, R * (1 + 1.6 * p), t, 1 - p * .3); wave(W / 2, cyB, ww * p * .8, 10 * p, t, p * .6); }
      else { pop = Math.min(1, (e - .55) / .25); if (pop < 1) bubble(W / 2, cyB, R * 2.6 * (1 + pop * .3), t, (1 - pop) * .7); wave(W / 2, cyB, ww * (.8 + .2 * pop), 10 + 10 * level, t, .7 + .3 * pop); }
    }
    else if (phase === "speak") wave(W / 2, cyB, ww, 20 + 30 * level, t, 1);
    else if (phase === "leave") { const p = ease(e / .5); if (e < .3) wave(W / 2, cyB, ww * (1 - p), 10 * (1 - p), t, 1 - p); bubble(W / 2, cyB - (cyB - TOP) * p, R * (1 - p * .7), t, 1 - p);
      if (e > .9) { setPhase("off"); close(true); } }
    if (clipped) cx.restore();
  }
  let afterDrop = "listen";

  /* ---------- montaje ---------- */
  function mount() {
    if (document.getElementById("korb")) return;
    const st = document.createElement("style");
    st.textContent = `#korb{position:fixed;inset:0;z-index:40;display:none;background:linear-gradient(#000 0,rgba(0,0,0,.75) 360px,rgba(0,0,0,.45));backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
#korb.on{display:block}#korb canvas{position:absolute;inset:0;width:100%;height:100%}
#korbCap{position:absolute;left:6%;right:6%;top:calc(env(safe-area-inset-top) + 330px);text-align:center;color:#fff;font:16px/1.4 system-ui;text-shadow:0 1px 8px #000;opacity:0;transition:opacity .3s}
#korbCap.on{opacity:1}#korbCap small{display:block;font-size:12.5px;opacity:.7;margin-bottom:4px}
#korbBtns{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 26px);display:flex;justify-content:center;gap:14px}
#korbBtns button{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);color:#fff;border-radius:999px;padding:11px 18px;font-size:15px;backdrop-filter:blur(8px)}
#korbSet{position:absolute;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 84px);background:#141414ee;border:1px solid #ffffff22;border-radius:18px;padding:14px;color:#fff;font:14px system-ui;display:none}
#korbSet.on{display:block}#korbSet label{display:block;margin:8px 0 3px;opacity:.8;font-size:13px}#korbSet select,#korbSet input[type=range]{width:100%}
#korbSet select{background:#262626;color:#fff;border:0;border-radius:10px;padding:9px}#korbSet .ck{display:flex;gap:8px;align-items:center;margin-top:10px}`;
    document.head.appendChild(st);
    document.body.insertAdjacentHTML("beforeend", `<div id="korb"><canvas></canvas><div id="korbCap"></div>
      <div id="korbSet"><b>🔮 KatOrb</b>
        <label>Voz</label><select id="koVoz"><option value="kat">KatGPT (neural, la más bonita)</option><option value="sistema">La del móvil</option></select>
        <label>Tono <span id="koTonoV"></span></label><input type="range" id="koTono" min="-3" max="4" step="1">
        <label>Velocidad <span id="koVelV"></span></label><input type="range" id="koVel" min="-3" max="4" step="1">
        <label>Color de la luz</label><select id="koTint"><option value="arcoiris">Arcoíris</option><option value="blanco">Blanco</option><option value="hielo">Hielo</option><option value="rosa">Rosa galaxia</option><option value="menta">Menta</option><option value="fuego">Fuego</option></select>
        <label>Tamaño <span id="koSizeV"></span></label><input type="range" id="koSize" min="0.8" max="1.3" step="0.1">
        <div class="ck"><input type="checkbox" id="koSound"> Sonido al aparecer</div>
        <div class="ck"><input type="checkbox" id="koCont"> Conversación seguida</div></div>
      <div id="korbBtns"><button id="korbCfg">⚙️</button><button id="korbX">✕ Cerrar</button></div></div>`);
    const o = document.getElementById("korb");
    cv = o.querySelector("canvas"); cx = cv.getContext("2d"); cap = document.getElementById("korbCap");
    const fit = () => { DPR = devicePixelRatio || 1; W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      TOP = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sat")) || 0) + 8; };
    document.documentElement.style.setProperty("--sat", "env(safe-area-inset-top)");
    addEventListener("resize", fit); fit();
    // la altura real del notch: se mide con un elemento de prueba
    const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top);width:1px;visibility:hidden";
    document.body.appendChild(probe); TOP = probe.getBoundingClientRect().height + 6; probe.remove();
    document.getElementById("korbX").onclick = () => { stopFlag = true; stopSpeak(); if (phase !== "off") setPhase("leave"); };
    document.getElementById("korbCfg").onclick = () => document.getElementById("korbSet").classList.toggle("on");
    const bind = (id, key, conv, lab) => { const el = document.getElementById(id);
      if (el.type === "checkbox") el.checked = !!CFG[key]; else el.value = CFG[key];
      const upd = () => { CFG[key] = el.type === "checkbox" ? el.checked : conv(el.value); saveCfg(); lab && (document.getElementById(lab).textContent = (CFG[key] > 0 ? "+" : "") + CFG[key]); };
      el.oninput = el.onchange = upd; lab && (document.getElementById(lab).textContent = (CFG[key] > 0 ? "+" : "") + CFG[key]); };
    bind("koVoz", "voz", String); bind("koTono", "tono", Number, "koTonoV"); bind("koVel", "velocidad", Number, "koVelV");
    bind("koTint", "tint", String); bind("koSize", "size", Number, "koSizeV"); bind("koSound", "sound"); bind("koCont", "continuo");
    requestAnimationFrame(frame);
  }
  function caption(main, small) { cap.innerHTML = (small ? `<small>${esc(small)}</small>` : "") + esc(main || ""); cap.classList.toggle("on", !!(main || small)); }
  function close(done) { if (done) { document.getElementById("korb").classList.remove("on"); document.getElementById("korbSet").classList.remove("on"); caption(""); running = false; } }

  /* ---------- escuchar: reconocimiento de voz del móvil ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function listen() {
    return new Promise(res => {
      if (!SR) { caption("Este móvil no tiene reconocimiento de voz 😿"); return res(null); }
      rec = new SR(); rec.lang = "es-ES"; rec.interimResults = true; rec.continuous = false;
      let fin = ""; fake = .15;
      rec.onresult = e => { let t = ""; for (const r of e.results) t += r[0].transcript; fin = t; caption(t, "Tú"); fake = .35 + Math.random() * .4; setTimeout(() => fake = .15, 180); };
      rec.onerror = () => {}; rec.onend = () => { fake = 0; rec = null; res(fin.trim() || null); };
      try { rec.start(); } catch (_) { res(null); }
    });
  }

  /* ---------- hablar: voz neural KatGPT (si está descargada) o la del móvil ---------- */
  let audioEl = null, actx = null;
  function stopSpeak() { if (audioEl) { audioEl.pause(); audioEl = null; } if (window.speechSynthesis) speechSynthesis.cancel(); if (rec) try { rec.abort(); } catch (_) {} }
  const clean = t => String(t).replace(/```[\s\S]*?```/g, " ").replace(/[*_#>`|]/g, "").replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "").trim();
  async function speak(text) {
    text = clean(text); if (!text) return;
    if (CFG.voz === "kat" && window.KatVoice && await KatVoice.katReady("mujer").catch(() => false)) {
      try {
        const t = await import("https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm");
        const wav = await t.predict({ text, voiceId: KatVoice.KAT_VOICES.mujer.id });
        actx = actx || new AudioContext(); if (actx.state === "suspended") await actx.resume();
        const a = audioEl = new Audio(URL.createObjectURL(wav));
        a.preservesPitch = false; a.playbackRate = 1 + CFG.tono * .03 + CFG.velocidad * .05;   // tono un poco más alto = más dulce
        const src = actx.createMediaElementSource(a);
        analyser = actx.createAnalyser(); analyser.fftSize = 1024; buf = new Uint8Array(analyser.fftSize); src.connect(analyser); analyser.connect(actx.destination);
        await new Promise(ok => { a.onended = a.onerror = ok; a.play().catch(ok); });
        analyser = null; return;
      } catch (_) { analyser = null; }
    }
    await new Promise(ok => {                         // voz del móvil
      if (!window.speechSynthesis) return ok();
      const vs = speechSynthesis.getVoices(), v = vs.find(x => /^es/i.test(x.lang) && /female|mujer|paulina|monica|helena|google/i.test(x.name)) || vs.find(x => /^es/i.test(x.lang));
      const u = new SpeechSynthesisUtterance(text); u.lang = v ? v.lang : "es-ES"; if (v) u.voice = v;
      u.pitch = 1.1 + CFG.tono * .08; u.rate = 1 + CFG.velocidad * .1;
      u.onboundary = () => { fake = .5 + Math.random() * .5; setTimeout(() => fake = .2, 140); };
      fake = .3; u.onend = u.onerror = () => { fake = 0; ok(); }; speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
  }

  /* ---------- pensar: la IA (respuestas cortas para voz) ---------- */
  const hist = [];
  async function think(text) {
    const me = (window.ME && ME.name) ? ` El usuario se llama ${ME.name}.` : "";
    const sys = "Eres KatOrb, el asistente de voz de KatGPT en el móvil (como Siri)." + me +
      " Responde en 1 a 3 frases cortas, naturales y cálidas, para decirlas EN VOZ ALTA: sin listas, sin markdown, sin emojis ni código. Si necesitas datos actuales, búscalos." +
      " Si te piden abrir una web o buscar en Google/YouTube/Maps, añade al final una línea exacta: [[abrir: https://...]].";
    hist.push({ role: "user", content: text });
    const msgs = [{ role: "system", content: sys }, ...hist.slice(-10)];
    // nunca quedarse pensando para siempre: 20 s máximo por intento, y si no, otra IA más rápida
    const tmo = (pr, ms) => Promise.race([pr, new Promise((_, no) => setTimeout(() => no(new Error("tardó demasiado")), ms))]);
    let r;
    try { r = await tmo(askOnce("gpt-5-5", msgs), 20000); }
    catch (_) { caption("Un segundo…", "Pensando"); r = await tmo(askOnce("gpt-6", msgs), 25000); }
    const acts = [...r.text.matchAll(/\[\[abrir:\s*(.+?)\]\]/g)].map(m => m[1].trim());
    const said = r.text.replace(/\[\[abrir:.*?\]\]/g, "").trim();
    hist.push({ role: "assistant", content: said });
    return { said, acts };
  }

  /* ---------- la conversación ---------- */
  const sfx = new Audio("katgpt_orb_sfx.mp3"); sfx.volume = .7;
  let running = false, stopFlag = false;
  async function open() {
    mount();
    try { document.getElementById("plusMenu").classList.remove("on"); } catch (_) {}
    if (running) return;
    running = true; stopFlag = false; iw = ih = 0;
    document.getElementById("korb").classList.add("on");
    if (CFG.sound) { sfx.currentTime = 0; sfx.play().catch(() => {}); }
    afterDrop = "listen"; setPhase("notch"); caption("", "Te escucho…");
    try {
      await new Promise(r => setTimeout(r, 1000));
      for (let turn = 0; turn < (CFG.continuo ? 6 : 1) && !stopFlag; turn++) {
        if (turn) { setPhase("listen"); caption("", "¿Algo más?"); }
        const said = await listen();
        if (!said || stopFlag) { if (!said && !stopFlag && !turn) { caption("No te escuché 😿"); await new Promise(r => setTimeout(r, 1200)); } break; }
        setPhase("think"); caption(said, "Tú");
        const ans = await think(said);
        if (stopFlag) break;
        setPhase("speak"); caption(ans.said, "KatGPT");
        await speak(ans.said);
        if (ans.acts[0]) { window.open(ans.acts[0], "_blank"); break; }
      }
    } catch (e) { caption("Ups: " + (e.message || e)); await new Promise(r => setTimeout(r, 1800)); }
    if (phase !== "leave" && phase !== "off") setPhase("leave");
  }
  return { open, _cfg: () => CFG };
})();
