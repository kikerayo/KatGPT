/* KatFX: las letras de la respuesta llegan volando desde las estrellas del fondo.
   KatFX.starIn(el)  -> anima las palabras de un mensaje recién llegado
   KatFX.gather(el)  -> mientras la IA piensa, chispas que vuelan del fondo hacia la burbuja */
window.KatFX = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = document.createElement("style");
  css.textContent = `
.kfxW{display:inline-block;opacity:0;will-change:transform,opacity,filter;
  animation:kfxIn var(--d,.7s) cubic-bezier(.2,.8,.25,1) forwards;animation-delay:var(--w,0s)}
@keyframes kfxIn{
  0%{opacity:0;transform:translate(var(--x),var(--y)) scale(.15) rotate(var(--r));filter:blur(6px) brightness(2.2)}
  35%{opacity:.9;text-shadow:0 0 12px #fff,0 0 22px var(--accent,#8b5cf6)}
  100%{opacity:1;transform:none;filter:none;text-shadow:none}}
.kfxSpark{position:fixed;left:0;top:0;width:3px;height:3px;border-radius:50%;background:#fff;pointer-events:none;z-index:50;
  box-shadow:0 0 6px #fff,0 0 12px var(--accent,#8b5cf6)}`;
  document.head.appendChild(css);

  const SKIP = new Set(["PRE", "CODE", "SCRIPT", "STYLE", "SVG", "IMG", "TEXTAREA", "INPUT", "BUTTON"]);
  const MAX = 350;

  /* ---------- estilos de animación de texto (menú ✨ Animaciones) ---------- */
  const STYLES = {
    estrellas: { n: "Estrellas", i: "✨", d: "Las letras llegan volando desde las estrellas" },
    squish:    { n: "Squish", i: "🫠", d: "Se aplastan y rebotan como gelatina" },
    agujero:   { n: "Agujero negro", i: "🕳️", d: "Un agujero negro escupe las letras" },
    barrer:    { n: "Barrer", i: "🧹", d: "Una escoba barre las palabras a su sitio" },
    explosion: { n: "Explosión", i: "💥", d: "Estallan desde el centro con chispas" },
    temblar:   { n: "Temblar", i: "🫨", d: "Aparecen temblando como un terremoto" },
    rainbow:   { n: "Rainbow", i: "🌈", d: "Entran cambiando por todos los colores" },
    custom:    { n: "Custom", i: "🎛️", d: "Diséñala tú: dirección, giro, tamaño…" },
    ninguna:   { n: "Ninguna", i: "⏸️", d: "Sin animación de texto" },
  };
  const DEF_CUSTOM = { from: "abajo", dist: 60, rot: 0, scale: 0.5, blur: 4, dur: 0.6, glow: "#8b5cf6", bounce: true };
  let PREF = { style: "estrellas", custom: { ...DEF_CUSTOM } };
  try { const o = JSON.parse(localStorage.getItem("kat_anim") || "{}"); PREF = { style: o.style || "estrellas", custom: { ...DEF_CUSTOM, ...(o.custom || {}) } }; } catch (_) {}
  const savePref = () => localStorage.setItem("kat_anim", JSON.stringify(PREF));

  const css3 = document.createElement("style");
  css3.textContent = `
.kfxW.squish{transform-origin:50% 100%;animation-name:kfxSquish;animation-timing-function:ease-out}
@keyframes kfxSquish{0%{opacity:0;transform:translateY(-18px) scale(1.6,.15)}40%{opacity:1;transform:scale(.7,1.45)}
  65%{transform:scale(1.2,.8)}82%{transform:scale(.93,1.08)}100%{opacity:1;transform:none}}
.kfxW.agujero{animation-name:kfxHole;animation-timing-function:cubic-bezier(.2,1.4,.4,1)}
@keyframes kfxHole{0%{opacity:0;transform:translate(var(--x),var(--y)) scale(0) rotate(-540deg);filter:blur(4px) brightness(.2)}
  30%{opacity:1;filter:brightness(1.8);text-shadow:0 0 14px #a855f7}100%{opacity:1;transform:none;filter:none;text-shadow:none}}
.kfxHole{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;pointer-events:none;z-index:50;
  background:radial-gradient(circle,#000 38%,transparent 40%),conic-gradient(from 0deg,#a855f7,#ec4899,#f59e0b,#38bdf8,#a855f7);
  box-shadow:0 0 30px #a855f7,0 0 60px #000 inset;animation:kfxSpin .5s linear infinite}
@keyframes kfxSpin{to{transform:rotate(360deg)}}
.kfxW.barrer{animation-name:kfxSweep;animation-timing-function:cubic-bezier(.2,.9,.3,1)}
@keyframes kfxSweep{0%{opacity:0;transform:translateX(-70px) skewX(-35deg);filter:blur(3px)}60%{opacity:1;transform:translateX(6px) skewX(8deg)}100%{opacity:1;transform:none;filter:none}}
.kfxBroom{position:fixed;font-size:30px;pointer-events:none;z-index:50;filter:drop-shadow(0 0 8px #fff8)}
.kfxW.explosion{animation-name:kfxBoom;animation-timing-function:cubic-bezier(.15,1.2,.35,1)}
@keyframes kfxBoom{0%{opacity:0;transform:translate(var(--x),var(--y)) scale(2.6) rotate(var(--r));filter:blur(5px);color:#fde047;text-shadow:0 0 18px #f97316}
  35%{opacity:1;color:#fb923c;text-shadow:0 0 12px #ef4444}100%{opacity:1;transform:none;filter:none;color:inherit;text-shadow:none}}
.kfxFlash{position:fixed;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;pointer-events:none;z-index:50;
  background:radial-gradient(circle,#fff,#fde047 30%,#f97316 55%,transparent 70%)}
.kfxW.temblar{animation-name:kfxShake;animation-timing-function:linear}
@keyframes kfxShake{0%{opacity:0;transform:translate(0,0)}10%{opacity:1;transform:translate(-5px,3px) rotate(-6deg)}20%{transform:translate(5px,-3px) rotate(5deg)}
  30%{transform:translate(-4px,-2px) rotate(-4deg)}40%{transform:translate(4px,2px) rotate(3deg)}55%{transform:translate(-2px,1px) rotate(-2deg)}
  70%{transform:translate(2px,-1px) rotate(1deg)}85%{transform:translate(-1px,0)}100%{opacity:1;transform:none}}
.kfxW.rainbow{animation-name:kfxRainbow;animation-timing-function:ease-out}
@keyframes kfxRainbow{0%{opacity:0;transform:translateY(12px) scale(.8);color:hsl(var(--h) 95% 65%)}
  20%{opacity:1;color:hsl(calc(var(--h) + 60) 95% 65%);text-shadow:0 0 10px hsl(calc(var(--h) + 60) 95% 60%)}
  40%{transform:none;color:hsl(calc(var(--h) + 140) 95% 65%)}60%{color:hsl(calc(var(--h) + 220) 95% 65%)}
  80%{color:hsl(calc(var(--h) + 300) 95% 65%);text-shadow:0 0 8px hsl(calc(var(--h) + 300) 95% 60%)}100%{opacity:1;transform:none;color:inherit;text-shadow:none}}
.kfxW.custom{animation-name:kfxCustom}
@keyframes kfxCustom{0%{opacity:0;transform:translate(var(--x),var(--y)) scale(var(--s)) rotate(var(--r));filter:blur(var(--b))}
  40%{opacity:1;text-shadow:0 0 12px var(--c)}100%{opacity:1;transform:none;filter:none;text-shadow:none}}
#kfxMenu{position:fixed;inset:0;z-index:300;background:#0008;display:none;place-items:center;backdrop-filter:blur(4px)}
#kfxMenu.on{display:grid}
#kfxMenu .kb{width:min(560px,94vw);max-height:90vh;overflow:auto;background:var(--panel,var(--bg,#1b1b2b));color:var(--text,#eee);
  border:1px solid #ffffff1a;border-radius:18px;padding:16px;box-shadow:0 20px 60px #0009;animation:kfxPop .35s cubic-bezier(.2,1.3,.4,1) both}
#kfxMenu h3{margin:0 0 4px;font-size:18px}#kfxMenu .sub{opacity:.65;font-size:13px;margin-bottom:12px}
#kfxMenu .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#kfxMenu .st{all:unset;cursor:pointer;display:flex;gap:9px;align-items:center;padding:10px;border-radius:12px;background:var(--card,#ffffff12);border:2px solid transparent}
#kfxMenu .st.on{border-color:var(--accent,#8b5cf6);background:color-mix(in srgb,var(--accent,#8b5cf6) 18%,transparent)}
#kfxMenu .st .ic{font-size:22px}#kfxMenu .st b{display:block;font-size:13.5px}#kfxMenu .st small{opacity:.6;font-size:11px;line-height:1.25}
#kfxMenu .prev{margin:12px 0;padding:14px;border-radius:12px;background:var(--card,#ffffff12);min-height:52px;font-size:15px;line-height:1.5}
#kfxMenu .cust{display:none;grid-template-columns:1fr 1fr;gap:8px 12px;font-size:12.5px;margin-bottom:10px}
#kfxMenu .cust.on{display:grid}#kfxMenu .cust label{display:flex;flex-direction:column;gap:3px;opacity:.9}
#kfxMenu .cust select,#kfxMenu .cust input{background:var(--card,#ffffff12);color:inherit;border:1px solid #ffffff22;border-radius:8px;padding:5px}
#kfxMenu .row{display:flex;gap:8px;justify-content:flex-end}
#kfxMenu .row button{border:0;border-radius:10px;padding:9px 16px;cursor:pointer;font-weight:600;background:var(--card,#ffffff18);color:inherit}
#kfxMenu .row .go{background:var(--accent,#8b5cf6);color:#fff}
#kfxMenu .kfxT,#kfxMenu #kfxUp{border:0;border-radius:8px;padding:6px 10px;cursor:pointer;background:var(--accent,#8b5cf6);color:#fff;font-weight:600;font-size:12px}
@media(max-width:480px){#kfxMenu .grid{grid-template-columns:repeat(3,1fr);gap:6px}#kfxMenu .st{flex-direction:column;gap:2px;padding:8px 4px;text-align:center}#kfxMenu .st small{display:none}#kfxMenu .st b{font-size:12px}}`;
  document.head.appendChild(css3);

  function fxAt(cls, x, y, keyframes, ms, html) {
    const d = document.createElement("div"); d.className = cls; if (html) d.textContent = html;
    d.style.left = x + "px"; d.style.top = y + "px"; document.body.appendChild(d);
    const a = d.animate(keyframes, { duration: ms, easing: "ease-out", fill: "forwards" }); a.onfinish = () => d.remove();
    return d;
  }
  function sparks(x, y, n) {
    for (let k = 0; k < n; k++) {
      const d = document.createElement("div"); d.className = "kfxSpark"; document.body.appendChild(d);
      const ang = Math.random() * Math.PI * 2, r = 40 + Math.random() * 120;
      d.style.background = ["#fde047", "#fb923c", "#ef4444", "#fff"][k % 4];
      d.animate([{ transform: `translate(${x}px,${y}px) scale(1.6)`, opacity: 1 },
                 { transform: `translate(${x + Math.cos(ang) * r}px,${y + Math.sin(ang) * r}px) scale(.3)`, opacity: 0 }],
        { duration: 500 + Math.random() * 400, easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => d.remove();
    }
  }

  function starIn(el, forced) {
    const style = forced || PREF.style;
    if (!forced) msgSound();
    if (!el || reduce || style === "ninguna") return;
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + Math.min(box.height / 2, 60);
    const C = PREF.custom;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        for (let p = n.parentNode; p && p !== el; p = p.parentNode) if (SKIP.has(p.nodeName)) return NodeFilter.FILTER_REJECT;
        return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0;
    const total = Math.min(MAX, nodes.reduce((a, n) => a + n.nodeValue.split(/\s+/).filter(Boolean).length, 0)) || 1;
    const spread = Math.min(1.4, 0.25 + total * 0.012) * (style === "explosion" ? 0.35 : style === "barrer" ? 0.8 : 1);
    const baseDur = style === "custom" ? +C.dur : style === "temblar" ? 0.7 : style === "rainbow" ? 1.1 : 0.7;
    for (const n of nodes) {
      if (count >= MAX) break;
      const frag = document.createDocumentFragment();
      for (const part of n.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part) || count >= MAX) { frag.appendChild(document.createTextNode(part)); continue; }
        const s = document.createElement("span");
        s.className = "kfxW" + (style === "estrellas" ? "" : " " + style); s.textContent = part;
        let x = 0, y = 0;
        if (style === "estrellas") {
          x = (Math.random() * innerWidth - cx) * 0.6; y = (Math.random() * innerHeight - (box.top + 20)) * 0.6;
        } else if (style === "agujero" || style === "explosion") {
          x = (cx - box.left) - (box.width * (count / total)); y = -30 + Math.random() * 20; // desde el centro
          x = (Math.random() - 0.5) * 30 + (style === "agujero" ? 0 : 0); y = (Math.random() - 0.5) * 30;
        } else if (style === "custom") {
          const d = +C.dist, dirs = { arriba: [0, -d], abajo: [0, d], izquierda: [-d, 0], derecha: [d, 0], centro: [0, 0] };
          [x, y] = C.from === "estrellas" ? [(Math.random() * innerWidth - cx) * 0.6, (Math.random() * innerHeight - box.top) * 0.6] : (dirs[C.from] || [0, d]);
          s.style.setProperty("--s", C.scale); s.style.setProperty("--b", C.blur + "px"); s.style.setProperty("--c", C.glow);
          s.style.animationTimingFunction = C.bounce ? "cubic-bezier(.2,1.5,.4,1)" : "cubic-bezier(.2,.8,.25,1)";
        }
        s.style.setProperty("--x", x + "px"); s.style.setProperty("--y", y + "px");
        s.style.setProperty("--r", (style === "custom" ? +C.rot : Math.random() * 60 - 30) + "deg");
        s.style.setProperty("--h", Math.floor(count * 23 % 360));
        s.style.setProperty("--w", (count / total * spread).toFixed(3) + "s");
        s.style.setProperty("--d", (baseDur + Math.random() * 0.3).toFixed(2) + "s");
        frag.appendChild(s); count++;
      }
      n.parentNode.replaceChild(frag, n);
    }
    // efectos extra según el estilo
    if (style === "agujero" || style === "explosion") {
      // las palabras salen del centro del mensaje: recalcula el desplazamiento real de cada una
      el.querySelectorAll(".kfxW").forEach(w => {
        const r = w.getBoundingClientRect();
        w.style.setProperty("--x", (cx - (r.left + r.width / 2)) + "px");
        w.style.setProperty("--y", (cy - (r.top + r.height / 2)) + "px");
      });
    }
    if (style === "agujero") {
      fxAt("kfxHole", cx, cy, [{ transform: "scale(0) rotate(0)", opacity: 0 }, { transform: "scale(1.3) rotate(360deg)", opacity: 1, offset: .15 },
        { transform: "scale(1) rotate(1080deg)", opacity: 1, offset: .85 }, { transform: "scale(0) rotate(1440deg)", opacity: 0 }], (spread + 0.9) * 1000);
    } else if (style === "explosion") {
      fxAt("kfxFlash", cx, cy, [{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(9)", opacity: 0 }], 550);
      sparks(cx, cy, 26);
    } else if (style === "barrer") {
      fxAt("kfxBroom", box.left - 30, box.top + 4, [{ transform: "translateX(0) rotate(-20deg)", opacity: 0 }, { opacity: 1, offset: .1 },
        { transform: `translateX(${box.width * .5}px) rotate(15deg)`, offset: .5 }, { transform: `translateX(${box.width + 20}px) rotate(-15deg)`, opacity: 0 }],
        (spread + 0.6) * 1000, "🧹");
    }
    // al terminar, deja el texto normal (copiar/seleccionar va perfecto)
    const end = (spread + baseDur + 0.6) * 1000;
    setTimeout(() => el.querySelectorAll(".kfxW").forEach(s => s.replaceWith(document.createTextNode(s.textContent))), end);
    if (el.normalize) setTimeout(() => el.normalize(), end + 100);
  }

  /* ---------- 🔊 sonidos: toques, envíos y mensajes ---------- */
  const SOUNDS = {
    burbuja: { n: "Burbuja", i: "🫧" }, cristal: { n: "Cristal", i: "🔔" }, suave: { n: "Click suave", i: "🖱️" },
    retro: { n: "Retro 8-bit", i: "👾" }, gatito: { n: "Gatito", i: "🐱" },
    custom: { n: "Custom", i: "🎛️" }, archivo: { n: "Mi sonido", i: "📁" }, off: { n: "Silencio", i: "🔇" },
  };
  const DEF_SND = { pick: "burbuja", vol: 0.5, custom: { wave: "sine", freq: 660, dur: 0.12, slide: 1.5 }, file: "", fileName: "" };
  let SND = { ...DEF_SND };
  try { const o = JSON.parse(localStorage.getItem("kat_sfx") || "{}"); SND = { ...DEF_SND, ...o, custom: { ...DEF_SND.custom, ...(o.custom || {}) } }; } catch (_) {}
  const saveSnd = () => { try { localStorage.setItem("kat_sfx", JSON.stringify(SND)); } catch (e) { alert("No cabe ese sonido, prueba uno más corto"); } };
  let AC = null, fileBuf = null, fileSrc = "";
  const ac = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
  // tono sintetizado: onda, frecuencia, duración, cuánto sube/baja
  function tone(c, wave, f, dur, slide, vol, t0 = 0) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = wave; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  // kind: tap (toque), send (enviar), msg (llega un mensaje)
  const PITCH = { tap: 1, send: 1.25, msg: 0.8 };
  async function playSfx(kind = "tap", cfg = SND) {
    if (cfg.pick === "off" || !cfg.vol) return;
    let c; try { c = ac(); if (c.state === "suspended") await c.resume(); } catch (_) { return; }
    const v = cfg.vol * 0.35, k = PITCH[kind] || 1;
    switch (cfg.pick) {
      case "burbuja": tone(c, "sine", 380 * k, 0.11, 2.6, v); break;
      case "cristal": tone(c, "sine", 1568 * k, 0.35, 1, v * .7); tone(c, "sine", 2093 * k, 0.28, 1, v * .35, .02); break;
      case "suave": tone(c, "triangle", 900 * k, 0.04, 0.5, v * .9); break;
      case "retro": tone(c, "square", 523 * k, 0.06, 1, v * .45); tone(c, "square", 784 * k, 0.07, 1, v * .45, .06); break;
      case "gatito": tone(c, "sawtooth", 700 * k, 0.09, 1.6, v * .25); tone(c, "sine", 1100 * k, 0.16, 0.55, v * .6, .07); break;
      case "custom": { const C = cfg.custom; tone(c, C.wave, +C.freq * k, +C.dur, +C.slide, v); break; }
      case "archivo": {
        if (!cfg.file) return;
        try {
          if (fileSrc !== cfg.file) { const ab = await (await fetch(cfg.file)).arrayBuffer(); fileBuf = await c.decodeAudioData(ab); fileSrc = cfg.file; }
          const b = c.createBufferSource(), g = c.createGain(); b.buffer = fileBuf; b.playbackRate.value = k; g.gain.value = cfg.vol;
          b.connect(g).connect(c.destination); b.start();
        } catch (_) {}
      }
    }
  }
  // cada toque en algo interactivo suena; enviar con Enter suena distinto
  let lastTap = 0;
  addEventListener("pointerdown", e => {
    const t = e.target.closest && e.target.closest("button,a,.chip,.chatItem,.opt,.st,input[type=checkbox],select,[onclick],summary,label");
    if (!t || Date.now() - lastTap < 60) return; lastTap = Date.now();
    const send = t.id === "send" || t.id === "sendBtn" || /enviar|send/i.test(t.title || "") || t.classList.contains("send");
    playSfx(send ? "send" : "tap");
  }, true);
  addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && e.target && e.target.matches && e.target.matches("textarea,#input,#prompt")) playSfx("send");
  }, true);
  let lastMsg = 0;
  const msgSound = () => { if (Date.now() - lastMsg > 250) { lastMsg = Date.now(); playSfx("msg"); } };

  /* ---------- menú ✨ Animaciones ---------- */
  const SAMPLE = "¡Miau! Así llegarán las respuestas de KatGPT a tu chat ✨ Prueba otro estilo.";
  function openMenu() {
    let m = document.getElementById("kfxMenu");
    if (!m) { m = document.createElement("div"); m.id = "kfxMenu"; m.onclick = e => { if (e.target === m) closeMenu(); }; document.body.appendChild(m); }
    const draft = { style: PREF.style, custom: { ...PREF.custom } };
    const C = draft.custom;
    const sd = { ...SND, custom: { ...SND.custom } };
    const opt = (k, v, l) => `<option value="${v}"${C[k] == v ? " selected" : ""}>${l}</option>`;
    m.innerHTML = `<div class="kb"><h3>✨ Animaciones y sonidos</h3><div class="sub">Elige cómo aparece el texto de las respuestas.</div>
      <div class="grid">${Object.entries(STYLES).map(([k, v]) => `<button class="st${k === draft.style ? " on" : ""}" data-k="${k}"><span class="ic">${v.i}</span><span><b>${v.n}</b><small>${v.d}</small></span></button>`).join("")}</div>
      <div class="prev" id="kfxPrev">${SAMPLE}</div>
      <div class="cust${draft.style === "custom" ? " on" : ""}" id="kfxCust">
        <label>Desde<select data-c="from">${opt("from", "abajo", "⬇ Abajo")}${opt("from", "arriba", "⬆ Arriba")}${opt("from", "izquierda", "⬅ Izquierda")}${opt("from", "derecha", "➡ Derecha")}${opt("from", "centro", "⏺ Centro")}${opt("from", "estrellas", "✨ Estrellas")}</select></label>
        <label>Distancia: <span>${C.dist}</span>px<input type="range" min="0" max="300" data-c="dist" value="${C.dist}"></label>
        <label>Giro: <span>${C.rot}</span>°<input type="range" min="-720" max="720" step="15" data-c="rot" value="${C.rot}"></label>
        <label>Tamaño inicial: <span>${C.scale}</span>×<input type="range" min="0" max="3" step="0.1" data-c="scale" value="${C.scale}"></label>
        <label>Desenfoque: <span>${C.blur}</span>px<input type="range" min="0" max="15" data-c="blur" value="${C.blur}"></label>
        <label>Duración: <span>${C.dur}</span>s<input type="range" min="0.2" max="2.5" step="0.1" data-c="dur" value="${C.dur}"></label>
        <label>Color del brillo<input type="color" data-c="glow" value="${C.glow}"></label>
        <label>Rebote<select data-c="bounce">${opt("bounce", "true", "Sí")}${opt("bounce", "false", "No")}</select></label>
      </div>
      <h3 style="margin-top:14px">🔊 Sonidos</h3><div class="sub">Suenan al tocar botones, al enviar y cuando llega un mensaje.</div>
      <div class="grid" id="kfxSnd">${Object.entries(SOUNDS).map(([k, v]) => `<button class="st${k === sd.pick ? " on" : ""}" data-s="${k}"><span class="ic">${v.i}</span><span><b>${v.n}</b></span></button>`).join("")}</div>
      <div class="cust on" style="margin-top:10px"><label>Volumen: <span>${Math.round(sd.vol * 100)}</span>%<input type="range" min="0" max="1" step="0.05" data-v="vol" value="${sd.vol}"></label>
        <label>Probar<span style="display:flex;gap:6px"><button type="button" class="kfxT" data-t="tap">Toque</button><button type="button" class="kfxT" data-t="send">Enviar</button><button type="button" class="kfxT" data-t="msg">Mensaje</button></span></label></div>
      <div class="cust${sd.pick === "custom" ? " on" : ""}" id="kfxSndC">
        <label>Onda<select data-sc="wave">${["sine", "triangle", "square", "sawtooth"].map(w => `<option${sd.custom.wave === w ? " selected" : ""} value="${w}">${{ sine: "Suave", triangle: "Flauta", square: "Retro", sawtooth: "Zumbido" }[w]}</option>`).join("")}</select></label>
        <label>Tono: <span>${sd.custom.freq}</span>Hz<input type="range" min="80" max="2500" step="10" data-sc="freq" value="${sd.custom.freq}"></label>
        <label>Duración: <span>${sd.custom.dur}</span>s<input type="range" min="0.03" max="0.8" step="0.01" data-sc="dur" value="${sd.custom.dur}"></label>
        <label>Deslizar: <span>${sd.custom.slide}</span>×<input type="range" min="0.3" max="3" step="0.1" data-sc="slide" value="${sd.custom.slide}"></label>
      </div>
      <div class="cust${sd.pick === "archivo" ? " on" : ""}" id="kfxSndF"><label style="grid-column:1/-1">Sube tu sonido (mp3, wav, ogg · máx. 600 KB)
        <span style="display:flex;gap:8px;align-items:center"><button type="button" id="kfxUp">📁 Subir sonido</button><small id="kfxFn">${sd.fileName ? "🎵 " + sd.fileName : "Ninguno todavía"}</small></span>
        <input type="file" id="kfxFile" accept="audio/*" style="display:none"></label></div>
      <div class="row"><button onclick="KatFX.closeMenu()">Cancelar</button><button class="go" id="kfxSave">Guardar</button></div></div>`;
    const prev = () => {
      const p = m.querySelector("#kfxPrev"); p.textContent = SAMPLE;
      const keep = PREF; PREF = draft; starIn(p); PREF = keep;
    };
    m.querySelectorAll(".st").forEach(b => b.onclick = () => {
      draft.style = b.dataset.k; m.querySelectorAll(".st").forEach(x => x.classList.toggle("on", x === b));
      m.querySelector("#kfxCust").classList.toggle("on", draft.style === "custom"); prev();
    });
    m.querySelectorAll("[data-c]").forEach(inp => inp.oninput = () => {
      let v = inp.value; if (inp.dataset.c === "bounce") v = v === "true";
      C[inp.dataset.c] = v; const sp = inp.parentNode.querySelector("span"); if (sp) sp.textContent = v;
      clearTimeout(m._t); m._t = setTimeout(prev, 250);
    });
    m.querySelectorAll("[data-s]").forEach(b => b.onclick = () => {
      sd.pick = b.dataset.s; m.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x === b));
      m.querySelector("#kfxSndC").classList.toggle("on", sd.pick === "custom"); m.querySelector("#kfxSndF").classList.toggle("on", sd.pick === "archivo");
      if (sd.pick === "archivo" && !sd.file) m.querySelector("#kfxFile").click(); else setTimeout(() => playSfx("msg", sd), 80);
    });
    m.querySelectorAll("[data-v],[data-sc]").forEach(inp => inp.oninput = () => {
      if (inp.dataset.v) sd.vol = +inp.value; else sd.custom[inp.dataset.sc] = inp.dataset.sc === "wave" ? inp.value : +inp.value;
      const sp = inp.parentNode.querySelector("span"); if (sp) sp.textContent = inp.dataset.v ? Math.round(sd.vol * 100) : inp.value;
      clearTimeout(m._s); m._s = setTimeout(() => playSfx("tap", sd), 120);
    });
    m.querySelectorAll(".kfxT").forEach(b => b.onclick = e => { e.stopPropagation(); setTimeout(() => playSfx(b.dataset.t, sd), 90); });
    m.querySelector("#kfxUp").onclick = () => m.querySelector("#kfxFile").click();
    m.querySelector("#kfxFile").onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 600 * 1024) { alert("Ese sonido pesa mucho (máx. 600 KB). Usa uno más corto."); return; }
      const r = new FileReader(); r.onload = () => { sd.file = r.result; sd.fileName = f.name; sd.pick = "archivo";
        m.querySelector("#kfxFn").textContent = "🎵 " + f.name; m.querySelectorAll("[data-s]").forEach(x => x.classList.toggle("on", x.dataset.s === "archivo"));
        m.querySelector("#kfxSndF").classList.add("on"); playSfx("msg", sd); }; r.readAsDataURL(f);
    };
    m.querySelector("#kfxSave").onclick = () => { PREF = draft; savePref(); SND = sd; saveSnd(); closeMenu(); };
    m.classList.add("on"); setTimeout(prev, 200);
  }
  function closeMenu() { const m = document.getElementById("kfxMenu"); if (m) m.classList.remove("on"); }

  function gather(el) {
    if (!el || reduce || el._kfx) return;
    el._kfx = setInterval(() => {
      if (!el.isConnected) { clearInterval(el._kfx); return; }
      const b = el.getBoundingClientRect();
      if (!b.width) return;
      const d = document.createElement("div"); d.className = "kfxSpark";
      document.body.appendChild(d);
      const sx = Math.random() * innerWidth, sy = Math.random() * innerHeight * 0.85;
      const tx = b.left + 30 + Math.random() * Math.min(80, b.width), ty = b.top + b.height / 2;
      d.animate([{ transform: `translate(${sx}px,${sy}px) scale(.6)`, opacity: 0 },
                 { opacity: 1, offset: .3 },
                 { transform: `translate(${tx}px,${ty}px) scale(1.4)`, opacity: 0 }],
        { duration: 700 + Math.random() * 500, easing: "cubic-bezier(.5,0,.75,0)" }).onfinish = () => d.remove();
    }, 90);
  }
  /* ---------- animaciones generales (casi todo se mueve un poco) ---------- */
  const css2 = document.createElement("style");
  css2.textContent = reduce ? "" : `
button,.chip,.opt,.chatItem,.pill,#mPick,.emojis button,.colors button{transition:transform .18s cubic-bezier(.3,1.6,.5,1),background .2s,box-shadow .25s,opacity .2s}
button:hover:not(:disabled),.chip:hover,.chatItem:hover,.opt:hover{transform:translateY(-1px) scale(1.03)}
button:active:not(:disabled),.chip:active,.chatItem:active,.opt:active{transform:scale(.94)}
.chatItem,.opt,#mMenu button,.chip,.memItem{animation:kfxSlide .45s cubic-bezier(.2,.8,.25,1) both}
.chatItem:nth-child(2){animation-delay:.03s}.chatItem:nth-child(3){animation-delay:.06s}.chatItem:nth-child(4){animation-delay:.09s}
.chatItem:nth-child(5){animation-delay:.12s}.chatItem:nth-child(n+6){animation-delay:.15s}
.chip:nth-child(2){animation-delay:.08s}.chip:nth-child(3){animation-delay:.16s}.chip:nth-child(4){animation-delay:.24s}
#mMenu.on,.sheet.show,#katNews.on .kn,.modalBg .box,#modal .box,#auth .card,.toast{animation:kfxPop .4s cubic-bezier(.2,1.3,.4,1) both}
#hello .big,#hello h1,#hello p{animation:kfxRise .7s cubic-bezier(.2,.8,.25,1) both}
#hello h1{animation-delay:.08s}#hello p{animation-delay:.16s}
.kfxPending{opacity:0}
@keyframes kfxSlide{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
@keyframes kfxPop{from{opacity:0;transform:scale(.92) translateY(8px)}to{opacity:1;transform:none}}
@keyframes kfxRise{from{opacity:0;transform:translateY(18px);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}`;
  document.head.appendChild(css2);

  /* ---------- al deslizar: cada mensaje que entra en pantalla llega desde las estrellas ---------- */
  let io = null;
  function seen(entries) {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const m = e.target; io.unobserve(m);
      m.classList.remove("kfxPending");
      if (m.dataset.kfx) continue;
      m.dataset.kfx = "1";
      starIn(m.querySelector(".body") || m);
    }
  }
  function watch(list) {
    if (!list || reduce || !("IntersectionObserver" in window)) return;
    io = io || new IntersectionObserver(seen, { threshold: 0.12 });
    const add = n => {
      if (!(n instanceof Element)) return;
      const ms = n.matches(".msg,.tLine") ? [n] : n.querySelectorAll(".msg,.tLine");
      ms.forEach(m => { if (m.id === "typing" || m.dataset.kfx) return; m.classList.add("kfxPending"); io.observe(m); });
    };
    [...list.children].forEach(add);
    new MutationObserver(ms => ms.forEach(x => x.addedNodes.forEach(add))).observe(list, { childList: true });
  }
  // marca un mensaje como ya animado (para no animarlo dos veces)
  function done(m) { if (m) { m.dataset.kfx = "1"; m.classList.remove("kfxPending"); if (io) io.unobserve(m); } }
  return { starIn, gather, watch, done, openMenu, closeMenu, STYLES, SOUNDS, playSfx, get style() { return PREF.style; } };
})();
