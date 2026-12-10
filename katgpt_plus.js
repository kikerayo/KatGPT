/* KatGPT Plus (móvil): 🎨 crear imágenes, 🔎 investigación profunda y 📝 Canvas.
   Usa lo que ya hay en index.html: ask(), msgEl(), CUR, saveChats(), md(), esc(), ktoast(), scrollDown(), CFG. */
window.KatPlus = (() => {
  const IMG_MODELS = ["sana", "flux-2-klein-9b", "stable-diffusion-xl-base-v10"];
  const HELPER = "gpt-4o-mini";          // rápido y sabe buscar en internet
  const MODES = {
    img:      { icon: "🎨", name: "Crear imagen",            hint: "Describe la imagen que quieres…" },
    research: { icon: "🔎", name: "Investigación profunda",  hint: "¿Qué quieres que investigue a fondo?" },
    canvas:   { icon: "📝", name: "Canvas",                  hint: "¿Qué escribimos o programamos en el canvas?" },
  };
  let mode = null;

  /* ---------- estilos ---------- */
  const css = document.createElement("style");
  css.textContent = `
#plusMenu{position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom) + 78px);z-index:14;background:var(--panel);border:1px solid rgba(255,255,255,.1);
  border-radius:18px;padding:6px;box-shadow:0 18px 50px rgba(0,0,0,.45);display:none;min-width:250px}
#plusMenu.on{display:block;animation:kfxPop .35s cubic-bezier(.2,1.3,.4,1) both}
#plusMenu button{display:flex;gap:12px;align-items:center;width:100%;padding:12px;border-radius:12px;text-align:left;font-size:15px;color:var(--text);background:none;border:0}
#plusMenu button:hover{background:var(--card)} #plusMenu small{display:block;color:var(--dim);font-size:12px}
#plusMenu .i{font-size:22px}
#modeChip{display:none;margin:0 0 6px 6px}#modeChip.on{display:inline-flex}
#modeChip span{display:inline-flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--accent) 22%,transparent);color:var(--text);
  border:1px solid color-mix(in srgb,var(--accent) 60%,transparent);border-radius:999px;padding:5px 8px 5px 12px;font-size:13px;font-weight:600}
#modeChip button{background:none;border:0;color:var(--dim);font-size:15px;padding:0 4px}
.kpImg{margin-top:8px;border-radius:16px;overflow:hidden;max-width:min(420px,100%);background:var(--card)}
.kpImg img{display:block;width:100%;min-height:120px}
.kpImg .bar{display:flex;gap:8px;padding:8px}.kpImg .bar a,.kpImg .bar button{flex:1;text-align:center;background:var(--card);border-radius:10px;padding:8px;font-size:13px;color:var(--text);text-decoration:none;border:0}
.kpSteps{margin:6px 0 2px;padding:0;list-style:none;font-size:13.5px}
.kpSteps li{padding:3px 0;color:var(--dim)}.kpSteps li.on{color:var(--text)}.kpSteps li.ok{color:var(--dim)}
.kpSteps li::before{content:"○ ";color:var(--accent)}.kpSteps li.on::before{content:"◐ "}.kpSteps li.ok::before{content:"✓ "}
.kpCanvasCard{display:flex;align-items:center;gap:10px;margin-top:8px;background:var(--card);border-radius:14px;padding:12px;border:1px solid color-mix(in srgb,var(--accent) 40%,transparent);cursor:pointer}
.kpCanvasCard b{display:block}.kpCanvasCard small{color:var(--dim)}
#canvasP{position:fixed;inset:0;z-index:13;background:var(--bg);display:none;flex-direction:column}
#canvasP.on{display:flex;animation:kfxPop .35s cubic-bezier(.2,1.3,.4,1) both}
#canvasP header{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top) + 10px) 12px 10px;border-bottom:1px solid rgba(255,255,255,.08)}
#canvasP header b{flex:1;font-size:16px}#canvasP header button{background:var(--card);border:0;color:var(--text);border-radius:10px;padding:8px 10px;font-size:13px}
#canvasT{flex:1 1 auto;width:100%;height:auto !important;max-height:none !important;min-height:0;resize:none;border:0;outline:0;background:transparent;color:var(--text);padding:16px;font:15px/1.6 ui-monospace,Consolas,monospace}
#canvasAsk{display:flex;gap:8px;padding:10px 12px calc(env(safe-area-inset-bottom) + 10px);border-top:1px solid rgba(255,255,255,.08)}
#canvasAsk input{flex:1;background:var(--card);border:0;border-radius:14px;padding:12px;color:var(--text);font-size:15px}
#canvasAsk button{background:var(--accent);border:0;color:#fff;border-radius:14px;padding:0 16px;font-size:16px}
#canvasT.flash{animation:kpFlash 1s}
@keyframes kpFlash{0%{background:color-mix(in srgb,var(--accent) 25%,transparent)}100%{background:transparent}}`;
  document.head.appendChild(css);

  /* ---------- interfaz: botón ＋, menú, chip del modo y panel del canvas ---------- */
  function mount() {
    const att = document.getElementById("attBtn");
    if (!att || document.getElementById("plusBtn")) return;
    att.insertAdjacentHTML("beforebegin", `<button class="cbtn" id="plusBtn" aria-label="Herramientas">＋</button>`);
    document.getElementById("kfChips").insertAdjacentHTML("beforebegin", `<div id="modeChip"><span></span></div>`);
    document.body.insertAdjacentHTML("beforeend", `
      <div id="plusMenu">${Object.entries(MODES).map(([k, m]) =>
        `<button onclick="KatPlus.setMode('${k}')"><span class="i">${m.icon}</span><span>${m.name}<small>${
          { img: "Dibuja lo que le pidas", research: "Busca muchas veces y te hace un informe con fuentes", canvas: "Un documento o código que editáis juntos" }[k]}</small></span></button>`).join("")}
        <button onclick="KatOrb.open()"><span class="i">🔮</span><span>KatOrb<small>Tu asistente de voz, como Siri</small></span></button>
        <button onclick="KatCoder.open()"><span class="i">✻</span><span>Coder <b style="font-size:10px;color:var(--accent)">EXPERIMENTAL</b><small>Programa, ejecuta Python/JS y usa GitHub</small></span></button>
        <button onclick="document.getElementById('plusMenu').classList.remove('on');KatVoice.start()"><span class="i">🌀</span><span>Modo Live<small>Habla con KatGPT en voz alta</small></span></button></div>
      <div id="canvasP"><header><b>📝 Canvas</b><button onclick="KatPlus.copyCanvas()">Copiar</button><button onclick="KatPlus.closeCanvas()">Cerrar</button></header>
        <textarea id="canvasT" spellcheck="false" placeholder="Aquí aparecerá el documento o el código…"></textarea>
        <div id="canvasAsk"><input id="canvasQ" placeholder="Pídele un cambio al canvas…"><button onclick="KatPlus.askCanvas()">➤</button></div></div>`);
    document.getElementById("plusBtn").onclick = e => { e.stopPropagation(); document.getElementById("plusMenu").classList.toggle("on"); };
    document.addEventListener("click", e => { if (!e.target.closest("#plusMenu,#plusBtn")) document.getElementById("plusMenu").classList.remove("on"); });
    document.getElementById("canvasT").oninput = () => { if (CUR) { CUR.canvas = document.getElementById("canvasT").value; saveChats(); } };
    document.getElementById("canvasQ").onkeydown = e => { if (e.key === "Enter") askCanvas(); };
  }
  function setMode(k) {
    mode = mode === k ? null : k;
    document.getElementById("plusMenu").classList.remove("on");
    const chip = document.getElementById("modeChip");
    chip.classList.toggle("on", !!mode);
    chip.firstElementChild.innerHTML = mode ? `${MODES[mode].icon} ${MODES[mode].name} <button onclick="KatPlus.setMode(null)">✕</button>` : "";
    const inp = document.getElementById("input");
    inp.placeholder = mode ? MODES[mode].hint : "Escribe a KatGPT…"; inp.focus();
    if (mode === "canvas") openCanvas();
  }

  /* ---------- piezas que se pintan dentro de los mensajes ---------- */
  function extraHTML(m) {
    let h = "";
    if (m.image) h += `<div class="kpImg"><img src="${esc(m.image)}" alt="${esc(m.prompt || "imagen")}" loading="lazy" onerror="this.alt='No se pudo cargar la imagen';this.style.minHeight='40px'">
      <div class="bar"><a href="${esc(m.image)}" target="_blank" rel="noopener" download="katgpt.jpg">⬇ Guardar</a><button onclick="KatPlus.again(this)">🔁 Otra</button></div></div>`;
    if (m.canvasCard) h += `<div class="kpCanvasCard" onclick="KatPlus.openCanvas()"><span style="font-size:24px">📝</span><span><b>${esc(m.canvasCard)}</b><small>Toca para abrir el canvas</small></span></div>`;
    return h;
  }

  /* ---------- utilidades ---------- */
  function startMsg(text, atts) {
    const inp = document.getElementById("input"); inp.value = ""; autosize();
    if (!CUR.messages.length) document.getElementById("list").innerHTML = "";
    const u = { role: "user", content: text };
    CUR.messages.push(u); document.getElementById("list").appendChild(msgEl(u));
    if (CUR.title === "Nuevo chat") CUR.title = (MODES[mode] ? MODES[mode].icon + " " : "") + text.slice(0, 38);
    CUR.updated = Date.now(); CHATS = [CUR, ...CHATS.filter(c => c !== CUR)]; saveChats(); renderList();
    const t = document.createElement("div"); t.className = "msg ai";
    t.innerHTML = `<div class="av">🐱</div><div class="body"><div class="who">KatGPT</div><div class="kpLive">…</div></div>`;
    document.getElementById("list").appendChild(t); scrollDown(); try { KatFX.gather(t); } catch (_) {}
    return t;
  }
  function finish(t, m) {
    CUR.messages.push(m); saveChats(); t.remove();
    document.getElementById("list").appendChild(msgEl(m)); scrollDown();
  }
  const live = (t, html) => { const el = t.querySelector(".kpLive"); if (el) el.innerHTML = html; scrollDown(); };
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tardó demasiado")), ms))]);
  async function quick(prompt, sys, model) {
    const msgs = (sys ? [{ role: "system", content: sys }] : []).concat([{ role: "user", content: prompt }]);
    try { return await within(ask(model || HELPER, msgs), 60000); } catch (e) { return await within(ask("gpt-5-5-mini", msgs), 60000); }
  }

  /* ---------- 🎨 imágenes ---------- */
  async function makeImage(desc) {
    // la IA convierte la petición en un buen prompt en inglés (los modelos de imagen lo entienden mejor)
    let prompt = desc;
    try {
      const r = await quick(desc, "Convert the user's image request into ONE detailed English prompt for an image generator " +
        "(subject, style, lighting, composition). Reply with the prompt only, no quotes, max 60 words.");
      if (r.text && r.text.length < 600) prompt = r.text.trim().replace(/^["']|["']$/g, "");
    } catch (_) {}
    let last;
    for (const m of IMG_MODELS) {
      try {
        const r = await fetch(API + "/images/generations", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: m, prompt }) });
        const d = await r.json();
        const url = d && d.data && d.data[0] && (d.data[0].url || (d.data[0].b64_json && "data:image/png;base64," + d.data[0].b64_json));
        if (url) return { url, prompt, model: m };
        last = new Error((d.error && d.error.message) || "HTTP " + r.status);
      } catch (e) { last = e; }
    }
    throw last || new Error("ningún modelo de imagen respondió");
  }
  async function runImage(text, t) {
    live(t, "🎨 Pensando la imagen…");
    const r = await makeImage(text);
    live(t, "🎨 Dibujando…");
    // espera a que cargue para que no salga en blanco
    await new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = r.url; setTimeout(ok, 60000); });
    finish(t, { role: "assistant", content: "¡Aquí tienes! 🎨", image: r.url, prompt: r.prompt });
  }
  async function again(btn) {
    const src = btn.closest(".kpImg").querySelector("img").getAttribute("src");
    const m = CUR.messages.find(x => x.image === src) || {};
    btn.textContent = "…"; btn.disabled = true;
    try {
      const r = await makeImage(m.prompt || "a cute cat");
      const n = { role: "assistant", content: "Otra versión 🎨", prompt: r.prompt,
        image: r.url + (r.url.includes("?") ? "&" : "?") + "seed=" + Math.floor(Math.random() * 1e6) };
      CUR.messages.push(n); saveChats(); document.getElementById("list").appendChild(msgEl(n)); scrollDown();
    } catch (e) { ktoast("🎨 No se pudo", e.message); }
    btn.textContent = "🔁 Otra"; btn.disabled = false;
  }

  /* ---------- 🔎 investigación profunda ---------- */
  async function runResearch(text, t) {
    const steps = ["Planear qué buscar"];
    const draw = (cur, extra) => live(t, `<b>🔎 Investigando…</b><ul class="kpSteps">${steps.map((s, i) =>
      `<li class="${i < cur ? "ok" : i === cur ? "on" : ""}">${esc(s)}</li>`).join("")}</ul>${extra || ""}`);
    draw(0);
    let qs = [];
    try {
      const r = await quick(text, "Eres un planificador de investigación. Devuelve SOLO un JSON: una lista de 4 a 6 búsquedas CORTAS (máximo 8 palabras cada una) y distintas " +
        "(en el idioma más útil para encontrar buenas fuentes) que juntas respondan a fondo la pregunta. Ejemplo: [\"...\",\"...\"]");
      qs = JSON.parse((r.text.match(/\[[\s\S]*\]/) || ["[]"])[0]).filter(x => typeof x === "string").slice(0, 6);
    } catch (_) {}
    if (!qs.length) qs = [text];
    steps.push(...qs.map(q => "Buscar: " + q), "Escribir el informe");
    const notes = [], sources = [];
    // busca de 3 en 3 a la vez
    let done = 0;
    const one = async i => {
      try {
        const r = await quick(`Busca en internet y resume con datos concretos (cifras, fechas, nombres): ${qs[i]}`,
          "Eres un investigador. Busca en internet y responde con hechos concretos y verificables. Sé conciso.");
        notes[i] = `## ${qs[i]}
${r.text.slice(0, 1800)}`;
        for (const s of r.sources || []) if (!sources.some(x => x.url === s.url)) sources.push(s);
      } catch (e) { notes[i] = `## ${qs[i]}
(no se pudo buscar)`; }
      done++; draw(1 + done, `<small style="color:var(--dim)">${sources.length} fuentes encontradas</small>`);
    };
    draw(1);
    for (let i = 0; i < qs.length; i += 3) await Promise.all(qs.slice(i, i + 3).map((_, k) => one(i + k)));
    draw(steps.length - 1, `<small style="color:var(--dim)">${sources.length} fuentes · escribiendo…</small>`);
    const list = sources.slice(0, 25).map((s, i) => `[${i + 1}] ${s.title || s.url} — ${s.url}`).join("\n");
    const sys = IDENTITY(CFG.model) + " Ahora escribes un INFORME DE INVESTIGACIÓN completo en Markdown, en el idioma del usuario: " +
      "título, resumen corto, secciones con encabezados, datos concretos y una conclusión. Cita las fuentes como [n] usando la lista numerada. No inventes datos.";
    const body = `Pregunta: ${text}\n\nNotas de la investigación:\n${notes.join("\n\n")}\n\nFuentes:\n${list}`;
    let r = null;
    for (const mdl of [...new Set([CFG.model, "gpt-5-5", "gpt-4o"])]) {
      try { r = await within(ask(mdl, [{ role: "system", content: sys }, { role: "user", content: body }]), 90000); if (r.text) break; } catch (_) {}
    }
    if (!r || !r.text) throw new Error("ninguna IA pudo escribir el informe");
    const m = { role: "assistant", content: r.text };
    if (sources.length) m.sources = sources.slice(0, 25);
    finish(t, m);
  }

  /* ---------- 📝 canvas ---------- */
  const CANVAS_SYS = " Estás en modo CANVAS: el usuario y tú editáis un documento (texto o código) que se ve en un panel aparte. " +
    "Cuando cambies o crees el documento, devuelve el documento COMPLETO dentro de un bloque ```canvas\n...\n``` " +
    "y fuera del bloque solo una frase corta diciendo qué cambiaste. Si solo te hacen una pregunta, responde sin bloque.";
  function openCanvas() { const p = document.getElementById("canvasP"); document.getElementById("canvasT").value = (CUR && CUR.canvas) || ""; p.classList.add("on"); }
  function closeCanvas() { document.getElementById("canvasP").classList.remove("on"); }
  function copyCanvas() { navigator.clipboard.writeText(document.getElementById("canvasT").value).then(() => ktoast("📋 Copiado", "")); }
  async function runCanvas(text, t) {
    live(t, "📝 Trabajando en el canvas…");
    const doc = CUR.canvas || "";
    const hist = CUR.messages.slice(-10, -1).map(x => ({ role: x.role, content: x.content || "" }));
    const msgs = [{ role: "system", content: IDENTITY(CFG.model) + CANVAS_SYS }, ...hist,
      { role: "user", content: (doc ? `Documento actual del canvas:\n\`\`\`canvas\n${doc}\n\`\`\`\n\n` : "(El canvas está vacío)\n\n") + text }];
    const r = await ask(CFG.model, msgs);
    const mm = r.text.match(/```canvas[^\n]*\n([\s\S]*?)```/) || r.text.match(/```[a-z0-9]*\n([\s\S]*?)```/i);
    const say = r.text.replace(/```[\s\S]*?```/g, "").trim();
    const m = { role: "assistant", content: say || (mm ? "Listo, mira el canvas 📝" : r.text) };
    if (mm) {
      CUR.canvas = mm[1].replace(/\n$/, "");
      m.canvasCard = "Canvas actualizado (" + CUR.canvas.split("\n").length + " líneas)";
      const ta = document.getElementById("canvasT"); ta.value = CUR.canvas; ta.classList.remove("flash"); void ta.offsetWidth; ta.classList.add("flash");
    }
    finish(t, m);
  }
  function askCanvas() {
    const q = document.getElementById("canvasQ"); const v = q.value.trim(); if (!v) return;
    q.value = ""; if (mode !== "canvas") setMode("canvas");
    closeCanvas(); run(v).then(() => openCanvas());
  }

  /* ---------- entrada: send() llama aquí cuando hay un modo puesto ---------- */
  async function run(text) {
    if (busy) return null;
    const m = mode;
    busy = true; document.getElementById("send").disabled = true;
    const t = startMsg(text);
    try {
      if (m === "img") await runImage(text, t);
      else if (m === "research") await runResearch(text, t);
      else await runCanvas(text, t);
    } catch (e) {
      t.remove(); document.getElementById("list").appendChild(msgEl({ role: "assistant", content: "No pude hacerlo ahora mismo: " + e.message + ". Prueba otra vez." }, true)); scrollDown();
    } finally { busy = false; document.getElementById("send").disabled = false; }
    return true;
  }
  return { mount, setMode, get mode() { return mode; }, run, extraHTML, again, openCanvas, closeCanvas, copyCanvas, askCanvas };
})();
