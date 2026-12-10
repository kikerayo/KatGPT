/* KatGPT Coder para móvil (EXPERIMENTAL): un agente de programación tipo Claude Code dentro del navegador.
   Proyectos virtuales guardados en el móvil, herramientas reales (leer, escribir, editar, buscar, plan, ejecutar Python/JS,
   artefactos, investigar, consultar/delegar a IAs potentes, preguntar, GitHub), comandos / y exportar a .zip.
   Usa lo de index.html: askRaw(), ask(), CFG, esc(), md(), ktoast(). */
window.KatCoder = (() => {
  const LS = "kat_coder_v1";
  const STRONG = ["gpt-6", "gpt-5-5", "claude-sonnet-3.5", "gemini-2.5-pro"];   // de más a menos potente
  const TOP = ["katmega", "opus 5.5", "fable", "gpt-6"];
  // siempre sube de nivel; si ya es de las más potentes, ella misma (nunca pide ayuda a una peor)
  const strongFor = m => { const l = String(m).toLowerCase(); return TOP.includes(l) ? m : STRONG.map(x => x.toLowerCase()).includes(l) && l === STRONG[0] ? m : STRONG[0]; };
  const peerFor = m => String(m).toLowerCase() === "gpt-6" ? "claude-sonnet-3.5" : "gpt-6";
  const TOOLS = "escribir|editar|buscar|plan|leer|listar|ejecutar|memoria|subagente|artefacto|investigar|preguntar|github|consultar|delegar|borrar";
  const TOOL_RE = () => new RegExp("```(" + TOOLS + ")[ \\t]*([^\\n]*)\\n([\\s\\S]*?)```", "g");
  const REFUSE = /no hay (ninguna |una )?herramienta|no (está|están|tengo) disponibles?|no voy a afirmar|en esta sesi[oó]n no|no (tengo|dispongo de|cuento con) (disponible )?(una |ninguna )?(herramienta|acceso)|no puedo (acceder|abrir|leer|modificar|crear|escribir|ejecutar|ver|hacer)|p[eé]ga(lo|me|melo)? aqu[ií]|as an ai|i (can't|cannot|don't have)/i;
  const ICON = { escribir: "✏️ Escribir", editar: "✏️ Editar", buscar: "🔍 Buscar", plan: "📋 Plan", leer: "📖 Leer", listar: "📂 Listar",
    ejecutar: "▶ Ejecutar", memoria: "🧠 Memoria", subagente: "🤖 Subagente", artefacto: "▶ Artefacto", investigar: "🔎 Investigar",
    preguntar: "❓ Pregunta", github: "🐙 GitHub", consultar: "🧠 Consultar IA potente", delegar: "🚀 Delegar a IA potente", borrar: "🗑️ Borrar" };
  const SLASH = {
    "/init": "Analiza este proyecto (estructura, tecnologías, cómo se usa) y crea KATGPT.md con un resumen útil para futuras sesiones.",
    "/review": "Revisa el código buscando bugs, problemas de seguridad y mejoras. Dame una lista priorizada con archivo:línea. NO cambies nada.",
    "/plan": "NO cambies archivos. Investiga y escribe un plan detallado con 'plan' para lo que pide el usuario y pregúntale con 'preguntar' si lo aprueba.",
    "/bug": "Reproduce el bug que describe el usuario, encuentra la causa, arréglalo y comprueba que ya no pasa.",
    "/feature": "Haz un plan e implementa la función nueva que pide el usuario siguiendo el estilo del proyecto. Pruébala.",
    "/test": "Crea tests para lo más importante del proyecto y ejecútalos con 'ejecutar'. Arregla lo que falle.",
    "/refactor": "Mejora la estructura del código sin cambiar lo que hace. Comprueba que sigue funcionando.",
    "/optimizar": "Busca lo lento y optimízalo sin cambiar el resultado. Explica cada mejora.",
    "/docs": "Documenta el proyecto: README.md claro y comentarios en las funciones importantes.",
    "/explicar": "Explícame cómo funciona este proyecto. No cambies nada.",
    "/web": "Haz un artefacto (web completa en un solo archivo, bonita y moderna) con lo que pide el usuario, y guárdala también como index.html.",
    "/seguridad": "Revisión de seguridad del proyecto. Lista priorizada. NO cambies nada.",
    "/todos": "Lista los TODO y FIXME del proyecto (archivo:línea). No cambies nada.",
  };
  const SLASH_EXTRA = { "/deshacer": "Deshace los cambios de la última tarea", "/compactar": "Resume la conversación", "/memoria": "Lo que recuerda del proyecto",
    "/zip": "Descarga el proyecto en .zip", "/limpiar": "Borra la conversación (no los archivos)", "/ayuda": "Lista de comandos" };
  const PROMPT = `MODO AGENTE DE CÓDIGO (KatGPT Coder en el móvil). Trabajas en un PROYECTO VIRTUAL guardado en el móvil del usuario y usas herramientas.
IMPORTANTE: las herramientas YA ESTÁN HABILITADAS y son REALES. KatGPT las ejecuta y te devuelve el resultado. SÍ tienes acceso a los archivos del proyecto.
NUNCA digas que no puedes acceder a los archivos ni pidas que te peguen código: usa las herramientas.
Para usar una herramienta escribe un bloque EXACTAMENTE así (puedes poner varios en un mensaje):
\`\`\`listar .
\`\`\`
\`\`\`leer ruta/archivo.py
\`\`\`
\`\`\`escribir ruta/archivo.py
contenido COMPLETO del archivo
\`\`\`
\`\`\`editar ruta/archivo.py
<<<
texto exacto que hay ahora
===
texto nuevo
>>>
\`\`\`
\`\`\`buscar texto
\`\`\`
\`\`\`borrar ruta/archivo
\`\`\`
\`\`\`plan
[x] hecho
[>] ahora
[ ] pendiente
\`\`\`
\`\`\`ejecutar main.py
\`\`\`
\`\`\`memoria
Dato clave del proyecto (se guarda en KATGPT.md)
\`\`\`
\`\`\`artefacto Título
<!DOCTYPE html> ...web COMPLETA en un archivo que el usuario verá funcionando...
\`\`\`
\`\`\`investigar pregunta para buscar en internet
\`\`\`
\`\`\`preguntar
¿Pregunta para el usuario?
- opción 1
- opción 2
\`\`\`
\`\`\`consultar
Pregunta difícil para una IA más potente
\`\`\`
\`\`\`delegar nombre
Tarea completa que hará una IA más potente
\`\`\`
\`\`\`subagente nombre
Tarea para un ayudante (varios trabajan a la vez)
\`\`\`
\`\`\`github repos
\`\`\`
Reglas:
- Rutas relativas con /. 'escribir' = archivo entero. 'editar' = cambiar un trozo exacto. Lee antes de cambiar.
- 'ejecutar' corre archivos .py (Python de verdad, en el navegador; sin internet ni pip salvo paquetes puros) o .js (JavaScript). Te da la salida.
  También puedes poner código directo: \`\`\`ejecutar python\\nprint(1)\\n\`\`\` o \`\`\`ejecutar js\\nconsole.log(1)\\n\`\`\`.
- 'plan' en tareas de varios pasos; actualízalo al acabar cada paso.
- 'github': repos · clonar dueño/repo · subir mensaje · crear nombre · issues dueño/repo · issue dueño/repo título (cuerpo debajo).
- 'consultar' y 'delegar': si te atascas o un error se repite 2 veces, pide ayuda a una IA más potente o pásale la tarea.
- Dentro de un archivo no uses tres comillas invertidas seguidas.
- Tras tus herramientas recibes [herramientas] con los resultados. Cuando acabes, responde SIN bloques con un resumen corto.`;

  /* ---------- estado ---------- */
  let ST = load(), busy = false, stop = false, pendingAsk = null;
  function load() { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (_) { return null; } }
  function blank(name) { return { name, files: {}, sha: {}, repo: "", chat: [], undo: null }; }
  if (!ST || !ST.projects) ST = { cur: "Mi proyecto", projects: { "Mi proyecto": blank("Mi proyecto") }, gh: "" };
  const P = () => ST.projects[ST.cur];
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(ST)); } catch (e) { ktoast("⚠️ Sin espacio", "El proyecto es demasiado grande para el móvil"); } };
  const $ = id => document.getElementById(id);
  const norm = p => String(p || "").trim().replace(/^\.?\/+/, "").replace(/\\/g, "/").replace(/\/+$/, "");

  /* ---------- estilos + panel ---------- */
  const css = document.createElement("style");
  css.textContent = `
#kcP{position:fixed;inset:0;z-index:15;background:#141413;color:#f0eee6;display:none;flex-direction:column;font-family:ui-monospace,Consolas,monospace}
#kcP.on{display:flex}
#kcP header{display:flex;align-items:center;gap:6px;padding:calc(env(safe-area-inset-top) + 8px) 10px 8px;border-bottom:1px solid #ffffff14}
#kcP header .t{flex:1;min-width:0;display:flex;flex-direction:column}#kcP header .t b{color:#d97757;font-size:15px}
#kcP header select{background:none;border:0;color:#aaa;font-size:12px;font-family:inherit;max-width:100%;padding:0}
#kcP header button,#kcFiles header button{background:#262624;border:0;color:#f0eee6;border-radius:9px;padding:7px 9px;font-size:14px}
#kcLog{flex:1;overflow-y:auto;padding:12px 12px 20px;font-size:13.5px;line-height:1.5}
#kcLog .u{background:#262624;border-radius:10px;padding:8px 10px;margin:12px 0 8px;color:#ccc}#kcLog .u::before{content:"> ";color:#d97757;font-weight:700}
#kcLog .a{margin:6px 0;font-family:system-ui,sans-serif;font-size:14.5px}#kcLog .a p{margin:4px 0}#kcLog .a pre{white-space:pre-wrap}
#kcLog .tool{margin:4px 0 4px 4px;border-left:2px solid #d97757;padding-left:9px}
#kcLog .tool b{color:#f0eee6}#kcLog .tool .arg{color:#999}#kcLog .tool .res{color:#8a8a85;white-space:pre-wrap;max-height:130px;overflow:hidden;font-size:12px;cursor:pointer}
#kcLog .tool .res.full{max-height:none}#kcLog .st{color:#d97757;font-size:12.5px;margin:6px 0;animation:kcPulse 1.2s infinite}
@keyframes kcPulse{50%{opacity:.45}}
#kcLog .plan{background:#1f1e1c;border-radius:10px;padding:8px 10px;margin:6px 0}#kcLog .plan div{color:#aaa}#kcLog .plan .ok{color:#6b6b66;text-decoration:line-through}#kcLog .plan .on{color:#fff}
#kcLog .art{background:#262624;border:1px solid #d9775766;border-radius:12px;padding:10px;margin:6px 0;cursor:pointer;font-family:system-ui}
#kcLog .welcome{color:#aaa;font-size:13px}#kcLog .welcome b{color:#d97757}#kcLog .welcome .k{color:#fff;background:#262624;border-radius:5px;padding:0 5px}
#kcLog .askc{background:#262624;border-radius:12px;padding:10px;margin:8px 0;font-family:system-ui}#kcLog .askc button{margin:4px 4px 0 0;background:#d97757;border:0;color:#fff;border-radius:9px;padding:7px 10px}
#kcBar{display:flex;gap:8px;padding:8px 10px calc(env(safe-area-inset-bottom) + 8px);border-top:1px solid #ffffff14;position:relative}
#kcIn{flex:1;background:#262624;border:1px solid #ffffff1f;border-radius:12px;color:#fff;padding:10px;font:15px system-ui;resize:none;max-height:140px}
#kcBar button{background:#d97757;border:0;color:#fff;border-radius:12px;padding:0 15px;font-size:17px}
#kcSlash{position:absolute;bottom:100%;left:10px;right:10px;background:#1f1e1c;border:1px solid #ffffff1f;border-radius:12px;max-height:45vh;overflow:auto;display:none}
#kcSlash.on{display:block}#kcSlash div{padding:9px 12px;font-size:13px;color:#ccc}#kcSlash b{color:#d97757;margin-right:8px}
#kcFiles,#kcView,#kcArt{position:fixed;inset:0;z-index:16;background:#141413;display:none;flex-direction:column;color:#f0eee6;font-family:ui-monospace,Consolas,monospace}
#kcFiles.on,#kcView.on,#kcArt.on{display:flex}
#kcFiles header,#kcView header,#kcArt header{display:flex;gap:6px;align-items:center;padding:calc(env(safe-area-inset-top) + 8px) 10px 8px;border-bottom:1px solid #ffffff14}
#kcFiles header b,#kcView header b,#kcArt header b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#kcView header button,#kcArt header button{background:#262624;border:0;color:#f0eee6;border-radius:9px;padding:7px 9px}
#kcFL{flex:1;overflow:auto;padding:6px}#kcFL div{padding:10px;border-radius:9px;display:flex;gap:8px;font-size:13.5px}#kcFL div:active{background:#262624}
#kcFL small{margin-left:auto;color:#777}
#kcVT{flex:1;background:none;border:0;color:#e8e6dc;padding:12px;font:13px/1.5 ui-monospace,Consolas,monospace;resize:none;outline:0;white-space:pre;overflow:auto}
#kcArt iframe{flex:1;border:0;background:#fff}`;
  document.head.appendChild(css);

  function mount() {
    if ($("kcP")) return;
    document.body.insertAdjacentHTML("beforeend", `
<div id="kcP"><header><button onclick="KatCoder.close()">✕</button><div class="t"><b>✻ KatGPT Coder <small style="color:#888;font-weight:400">experimental</small></b>
  <select id="kcProj" onchange="KatCoder.switchProj(this.value)"></select></div>
  <button onclick="KatCoder.files()" title="Archivos">📁</button><button onclick="KatCoder.menu()" title="Más">⋯</button></header>
 <div id="kcLog"></div>
 <div id="kcBar"><div id="kcSlash"></div><textarea id="kcIn" rows="1" placeholder="Dile al Coder qué hacer…  ( / = comandos)"></textarea><button id="kcSend" onclick="KatCoder.send()">➤</button></div></div>
<div id="kcFiles"><header><button onclick="KatCoder.closeFiles()">←</button><b>📁 Archivos</b>
  <button onclick="KatCoder.newFile()">＋</button><button onclick="KatCoder.importFiles()">⬆</button><button onclick="KatCoder.zip()">⬇ zip</button></header><div id="kcFL"></div></div>
<div id="kcView"><header><button onclick="KatCoder.closeView()">←</button><b id="kcVN"></b><button onclick="KatCoder.runView()">▶</button><button onclick="KatCoder.delView()">🗑</button><button onclick="KatCoder.saveView()">💾</button></header>
  <textarea id="kcVT" spellcheck="false"></textarea></div>
<div id="kcArt"><header><button onclick="document.getElementById('kcArt').classList.remove('on')">←</button><b id="kcAN"></b></header><iframe id="kcAF" sandbox="allow-scripts allow-forms allow-modals allow-popups"></iframe></div>`);
    const inp = $("kcIn");
    inp.oninput = () => { inp.style.height = "auto"; inp.style.height = inp.scrollHeight + "px"; slash(); };
    inp.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer:coarse)").matches) { e.preventDefault(); send(); } };
  }
  function slash() {
    const v = $("kcIn").value, pop = $("kcSlash");
    if (!/^\/\S*$/.test(v)) return pop.classList.remove("on");
    const all = { ...Object.fromEntries(Object.entries(SLASH).map(([k, d]) => [k, d.split(/[.:]/)[0]])), ...SLASH_EXTRA };
    const list = Object.entries(all).filter(([k]) => k.startsWith(v.toLowerCase()));
    if (!list.length) return pop.classList.remove("on");
    pop.innerHTML = list.map(([k, d]) => `<div data-c="${k}"><b>${k}</b>${esc(d.slice(0, 70))}</div>`).join("");
    pop.querySelectorAll("div").forEach(d => d.onclick = () => { $("kcIn").value = d.dataset.c + " "; pop.classList.remove("on"); $("kcIn").focus(); });
    pop.classList.add("on");
  }

  /* ---------- abrir / proyectos ---------- */
  function open() {
    mount(); $("kcP").classList.add("on"); projSel(); draw();
    try { document.getElementById("plusMenu").classList.remove("on"); } catch (_) {}
  }
  function close() { $("kcP").classList.remove("on"); }
  function projSel() {
    $("kcProj").innerHTML = Object.keys(ST.projects).map(n => `<option ${n === ST.cur ? "selected" : ""}>${esc(n)}</option>`).join("")
      + `<option value="__new">＋ Proyecto nuevo…</option>`;
  }
  function switchProj(v) {
    if (v === "__new") {
      const n = (prompt("Nombre del proyecto nuevo:") || "").trim();
      if (n && !ST.projects[n]) { ST.projects[n] = blank(n); ST.cur = n; }
    } else ST.cur = v;
    save(); projSel(); draw();
  }
  function menu() {
    const o = prompt("¿Qué quieres hacer?\n1 = Conectar GitHub (token)\n2 = Clonar un repo de GitHub\n3 = Descargar el proyecto en .zip\n4 = Renombrar proyecto\n5 = Borrar este proyecto\n6 = Borrar la conversación", "");
    if (o === "1") { const t = prompt("Token de GitHub (permiso repo). Se crea en github.com/settings/tokens", ST.gh || ""); if (t !== null) { ST.gh = t.trim(); save(); ktoast("🐙 GitHub", ST.gh ? "Token guardado" : "Desconectado"); } }
    else if (o === "2") { const r = prompt("Repo a clonar (dueño/repo):"); if (r) sendText("```github clonar " + r.trim() + "\n```", true); }
    else if (o === "3") zip();
    else if (o === "4") { const n = (prompt("Nuevo nombre:", ST.cur) || "").trim(); if (n && !ST.projects[n]) { ST.projects[n] = { ...P(), name: n }; delete ST.projects[ST.cur]; ST.cur = n; save(); projSel(); } }
    else if (o === "5") { if (confirm("¿Borrar el proyecto «" + ST.cur + "» y todos sus archivos?")) { delete ST.projects[ST.cur]; ST.cur = Object.keys(ST.projects)[0] || "Mi proyecto"; ST.projects[ST.cur] = ST.projects[ST.cur] || blank(ST.cur); save(); projSel(); draw(); } }
    else if (o === "6") { P().chat = []; save(); draw(); }
  }

  /* ---------- dibujar la conversación ---------- */
  function welcome() {
    return `<div class="welcome"><b>✻ Bienvenido a KatGPT Coder</b> (experimental)<br><br>
    Programo en un proyecto guardado en tu móvil: creo y edito archivos, ejecuto <b>Python</b> y <b>JavaScript</b> de verdad, hago webs que ves al momento,
    busco en internet, uso tu <b>GitHub</b> y, si me atasco, pido ayuda a una IA más potente.<br><br>
    Prueba: <span class="k">haz un juego de la serpiente</span> · <span class="k">/init</span> · <span class="k">/web una calculadora bonita</span><br>
    📁 = ver y editar archivos · ⋯ = GitHub, zip y proyectos</div>`;
  }
  function toolHTML(k, arg, body, res) {
    if (k === "plan") return `<div class="plan">${body.trim().split("\n").map(l => { const m = l.match(/^\s*\[(x|>| )\]\s*(.*)/i);
      return m ? `<div class="${m[1].toLowerCase() === "x" ? "ok" : m[1] === ">" ? "on" : ""}">${m[1].toLowerCase() === "x" ? "✓" : m[1] === ">" ? "◐" : "○"} ${esc(m[2])}</div>` : ""; }).join("")}</div>`;
    if (k === "artefacto") return `<div class="art" onclick="KatCoder.art(this)" data-t="${esc(arg)}">▶ <b>${esc(arg || "Artefacto")}</b><br><small>Toca para verlo funcionando</small><template>${esc(body)}</template></div>`;
    return `<div class="tool"><b>${ICON[k] || k}</b><span class="arg">(${esc((arg || body.split("\n")[0] || "").slice(0, 60))})</span>
      ${res != null ? `<div class="res" onclick="this.classList.toggle('full')">⎿ ${esc(String(res).slice(0, 3000))}</div>` : ""}</div>`;
  }
  function msgHTML(m) {
    if (m.role === "user") return m.tool ? "" : `<div class="u">${esc(m.content)}</div>`;
    let i = 0, out = "", rx = TOOL_RE(), x;
    const res = m.results || [];
    const txt = m.content;
    let last = 0;
    while ((x = rx.exec(txt))) {
      const before = txt.slice(last, x.index).trim();
      if (before) out += `<div class="a">${md(before)}</div>`;
      out += toolHTML(x[1], x[2].trim(), x[3], res[i++]);
      last = rx.lastIndex;
    }
    const after = txt.slice(last).trim();
    if (after) out += `<div class="a">${md(after)}</div>`;
    return out;
  }
  function draw() {
    const L = $("kcLog"); if (!L) return;
    L.innerHTML = P().chat.length ? P().chat.map(msgHTML).join("") : welcome();
    L.scrollTop = L.scrollHeight;
  }
  function status(t) {
    let s = $("kcLog").querySelector(".st");
    if (!t) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement("div"); s.className = "st"; $("kcLog").appendChild(s); }
    s.textContent = "✻ " + t; $("kcLog").scrollTop = $("kcLog").scrollHeight;
  }

  /* ---------- archivos ---------- */
  function files() {
    const fs = P().files, names = Object.keys(fs).sort();
    $("kcFL").innerHTML = names.length ? names.map(n => `<div onclick="KatCoder.view('${encodeURIComponent(n)}')">📄 ${esc(n)}<small>${(fs[n].length / 1024).toFixed(1)} KB</small></div>`).join("")
      : `<div style="color:#888">Proyecto vacío. Pídele al Coder que cree algo, pulsa ＋ o ⬆ para subir archivos.</div>`;
    $("kcFiles").classList.add("on");
  }
  function closeFiles() { $("kcFiles").classList.remove("on"); }
  let viewing = null;
  function view(n) { viewing = decodeURIComponent(n); $("kcVN").textContent = viewing; $("kcVT").value = P().files[viewing] || ""; $("kcView").classList.add("on"); }
  function closeView() { $("kcView").classList.remove("on"); files(); }
  function saveView() { P().files[viewing] = $("kcVT").value; save(); ktoast("💾 Guardado", viewing); }
  function delView() { if (confirm("¿Borrar " + viewing + "?")) { delete P().files[viewing]; save(); closeView(); } }
  async function runView() {
    saveView();
    if (/\.html?$/i.test(viewing)) return showArt(viewing, inlineHTML(viewing));
    const r = await runFile(viewing); alert(r.slice(0, 3000));
  }
  function newFile() { const n = norm(prompt("Nombre del archivo (ej: main.py):")); if (n) { P().files[n] = P().files[n] || ""; save(); view(encodeURIComponent(n)); } }
  function importFiles() {
    const i = document.createElement("input"); i.type = "file"; i.multiple = true;
    i.onchange = async () => {
      let n = 0;
      for (const f of i.files) { if (f.size > 400000) continue; P().files[norm(f.webkitRelativePath || f.name)] = await f.text(); n++; }
      save(); files(); ktoast("⬆ Subidos", n + " archivos");
    };
    i.click();
  }
  // web del proyecto con sus .css/.js metidos dentro (para la vista previa)
  function inlineHTML(path) {
    const fs = P().files, dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
    return (fs[path] || "").replace(/<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi, (m, h) => fs[norm(dir + h)] != null ? `<style>${fs[norm(dir + h)]}</style>` : m)
      .replace(/<script([^>]*)src=["']([^"']+\.js)["']([^>]*)><\/script>/gi, (m, a, h, b) => fs[norm(dir + h)] != null ? `<script${a}${b}>${fs[norm(dir + h)]}<\/script>` : m);
  }
  function showArt(t, html) { $("kcAN").textContent = t; $("kcAF").srcdoc = html; $("kcArt").classList.add("on"); }
  function art(el) { showArt(el.dataset.t || "Artefacto", el.querySelector("template").innerHTML.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")); }

  /* ---------- .zip (sin librerías) ---------- */
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip() {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    const u16 = v => [v & 255, (v >> 8) & 255], u32 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
    for (const [name, txt] of Object.entries(P().files)) {
      const nb = enc.encode(name), data = enc.encode(txt), c = crc32(data);
      const head = [...u32(0x04034b50), ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
      parts.push(new Uint8Array(head), nb, data);
      cen.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0), ...u32(c), ...u32(data.length), ...u32(data.length),
        ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += head.length + nb.length + data.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), n = Object.keys(P().files).length;
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(n), ...u16(n), ...u32(cs), ...u32(off), ...u16(0)]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([...parts, ...cen, end], { type: "application/zip" }));
    a.download = ST.cur.replace(/[^\w-]+/g, "_") + ".zip"; a.click();
  }

  /* ---------- ejecutar: Python (Pyodide) y JavaScript (worker) ---------- */
  let pyP = null;
  function pyodide() {
    if (!pyP) pyP = new Promise((ok, ko) => {
      const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
      s.onload = () => loadPyodide().then(ok, ko); s.onerror = () => { pyP = null; ko(new Error("no se pudo cargar Python (¿sin internet?)")); };
      document.head.appendChild(s);
    });
    return pyP;
  }
  async function runPy(code) {
    status("Cargando Python (la primera vez tarda un poco)…");
    const py = await pyodide();
    // el proyecto se copia al disco virtual de Python para que pueda importar y leer sus archivos
    for (const [n, t] of Object.entries(P().files)) {
      const parts = n.split("/"); let d = "/proyecto";
      try { py.FS.mkdir(d); } catch (_) {}
      for (const p of parts.slice(0, -1)) { d += "/" + p; try { py.FS.mkdir(d); } catch (_) {} }
      py.FS.writeFile("/proyecto/" + n, t);
    }
    let out = "";
    py.setStdout({ batched: s => out += s + "\n" }); py.setStderr({ batched: s => out += s + "\n" });
    try {
      await py.runPythonAsync(`import os, sys\nos.chdir('/proyecto')\nif '/proyecto' not in sys.path: sys.path.insert(0, '/proyecto')\nfor _m in [m for m in sys.modules if getattr(sys.modules[m], '__file__', '') and str(sys.modules[m].__file__).startswith('/proyecto')]: del sys.modules[_m]`);
      await Promise.race([py.runPythonAsync(code), new Promise((_, ko) => setTimeout(() => ko(new Error("tardó más de 60 s")), 60000))]);
      return (out.trim() || "(sin salida)") + "\n(código 0)";
    } catch (e) { return (out + "\n" + String(e.message || e).split("\n").slice(-8).join("\n")).trim() + "\n(error)"; }
  }
  function runJS(code) {
    return new Promise(ok => {
      const src = `const __o=[];const __f=(...a)=>__o.push(a.map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" "));
console={log:__f,info:__f,warn:__f,error:__f};onmessage=async()=>{try{await (async()=>{${code}\n})();postMessage({o:__o.join("\\n"),c:0})}catch(e){__o.push(String(e));postMessage({o:__o.join("\\n"),c:1})}}`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      const t = setTimeout(() => { w.terminate(); ok("ERROR: tardó más de 20 s"); }, 20000);
      w.onmessage = e => { clearTimeout(t); w.terminate(); ok((e.data.o || "(sin salida)") + `\n(código ${e.data.c})`); };
      w.onerror = e => { clearTimeout(t); w.terminate(); ok("ERROR: " + e.message); };
      w.postMessage(0);
    });
  }
  async function runFile(arg, body) {
    const a = norm(arg).split(/\s+/)[0] || "";
    if (/^(python|py)$/i.test(a)) return runPy(body || "");
    if (/^(js|javascript|node)$/i.test(a)) return runJS(body || "");
    const f = a.replace(/^(python3?|node)\s+/i, "");
    const name = norm(arg.replace(/^(python3?|py|node)\s+/i, "").split(/\s+/)[0]);
    if (P().files[name] == null) return "ERROR: no existe " + name;
    if (/\.py$/i.test(name)) return runPy(P().files[name]);
    if (/\.m?js$/i.test(name)) return runJS(P().files[name]);
    if (/\.html?$/i.test(name)) { showArt(name, inlineHTML(name)); return "Abierta la vista previa de " + name; }
    return "Solo puedo ejecutar .py, .js y .html en el móvil.";
  }

  /* ---------- GitHub (API, sin git) ---------- */
  async function gh(method, path, data) {
    if (!ST.gh) throw new Error("No hay GitHub conectado. El usuario debe poner su token en ⋯ → 1.");
    const r = await fetch("https://api.github.com" + path, { method, headers: { Authorization: "Bearer " + ST.gh, Accept: "application/vnd.github+json" },
      body: data ? JSON.stringify(data) : undefined });
    const t = await r.text(); if (!r.ok) throw new Error("GitHub " + r.status + ": " + t.slice(0, 200));
    return t ? JSON.parse(t) : {};
  }
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  const unb64 = s => decodeURIComponent(escape(atob(s.replace(/\n/g, ""))));
  async function github(arg, body) {
    const [op, ...rest] = arg.trim().split(/\s+/);
    const p = P();
    if (op === "yo") { const u = await gh("GET", "/user"); return "Conectado como " + u.login; }
    if (op === "repos") return (await gh("GET", "/user/repos?sort=updated&per_page=40")).map(r => r.full_name + (r.private ? " 🔒" : "")).join("\n");
    if (op === "issues") return (await gh("GET", `/repos/${rest[0]}/issues?state=open`)).map(i => `#${i.number} ${i.title}`).join("\n") || "Sin issues";
    if (!confirm("El Coder quiere usar tu GitHub:\n\ngithub " + arg + "\n\n¿Lo permites?")) return "El usuario NO dio permiso.";
    if (op === "clonar") {
      const repo = rest[0], info = await gh("GET", `/repos/${repo}`), br = info.default_branch;
      const tree = (await gh("GET", `/repos/${repo}/git/trees/${br}?recursive=1`)).tree.filter(x => x.type === "blob" && x.size < 300000 &&
        !/\.(png|jpe?g|gif|ico|webp|mp[34]|wav|ogg|zip|exe|dll|jar|pdf|woff2?|ttf|otf|bin|pyc)$/i.test(x.path)).slice(0, 150);
      const name = repo.split("/")[1];
      ST.projects[name] = blank(name); ST.cur = name; const np = ST.projects[name]; np.repo = repo; np.branch = br;
      let n = 0;
      for (const f of tree) {
        status(`Clonando ${repo}… ${++n}/${tree.length}`);
        try { const b = await gh("GET", `/repos/${repo}/git/blobs/${f.sha}`); np.files[f.path] = unb64(b.content); np.sha[f.path] = f.sha; } catch (_) {}
      }
      np.chat = [...p.chat];
      save(); projSel();
      return `Clonado ${repo} (${Object.keys(np.files).length} archivos de texto) en el proyecto «${name}». Ya trabajas sobre él.`;
    }
    if (op === "crear") {
      const r = await gh("POST", "/user/repos", { name: rest[0], private: /privado|private/i.test(rest.slice(1).join(" ")), auto_init: true });
      p.repo = r.full_name; p.branch = r.default_branch || "main"; p.sha = {}; save();
      return "Repo creado: " + r.html_url + ". Usa 'github subir' para subir los archivos.";
    }
    if (op === "subir") {
      if (!p.repo) return "ERROR: este proyecto no está unido a ningún repo. Usa 'github crear nombre' o clona uno.";
      const msg = rest.join(" ") || body.trim() || "Cambios hechos con KatGPT Coder";
      const br = p.branch || "main";
      const ref = await gh("GET", `/repos/${p.repo}/git/ref/heads/${br}`);
      const base = await gh("GET", `/repos/${p.repo}/git/commits/${ref.object.sha}`);
      const items = Object.entries(p.files).map(([path, content]) => ({ path, mode: "100644", type: "blob", content }));
      const tree = await gh("POST", `/repos/${p.repo}/git/trees`, { tree: items });
      const c = await gh("POST", `/repos/${p.repo}/git/commits`, { message: msg, tree: tree.sha, parents: [base.sha] });
      await gh("PATCH", `/repos/${p.repo}/git/refs/heads/${br}`, { sha: c.sha });
      return `Subido a ${p.repo} (${br}): ${items.length} archivos · commit ${c.sha.slice(0, 7)} «${msg}»`;
    }
    if (op === "issue") { const r = await gh("POST", `/repos/${rest[0]}/issues`, { title: rest.slice(1).join(" "), body: body.trim() }); return "Issue creado: " + r.html_url; }
    return "Orden de github desconocida: " + op;
  }

  /* ---------- herramientas ---------- */
  function undoSave(p, path) { if (p.undo && !(path in p.undo.files)) p.undo.files[path] = p.files[path] ?? null; }
  async function tool(k, arg, body, model) {
    const p = P(), path = norm(arg || body.split("\n")[0]);
    if (k === "listar") {
      const pre = path && path !== "." ? path + "/" : "";
      const ns = Object.keys(p.files).filter(n => n.startsWith(pre)).sort();
      return ns.length ? ns.map(n => `${n} (${p.files[n].length} caracteres)`).join("\n") : "(el proyecto está vacío: crea los archivos con 'escribir')";
    }
    if (k === "leer") { if (p.files[path] == null) return "ERROR: no existe " + path; return p.files[path].split("\n").map((l, i) => `${i + 1}\t${l}`).join("\n").slice(0, 40000); }
    if (k === "escribir") { undoSave(p, path); p.files[path] = body.replace(/\n$/, ""); save(); return `Escrito ${path} (${p.files[path].length} caracteres)`; }
    if (k === "borrar") { if (p.files[path] == null) return "ERROR: no existe " + path; undoSave(p, path); delete p.files[path]; save(); return "Borrado " + path; }
    if (k === "editar") {
      if (p.files[path] == null) return "ERROR: no existe " + path;
      let t = p.files[path], n = 0; const rx = /<<<\n([\s\S]*?)\n===\n([\s\S]*?)\n?>>>/g; let m;
      const errs = [];
      while ((m = rx.exec(body))) { if (t.includes(m[1])) { t = t.replace(m[1], () => m[2]); n++; } else errs.push(m[1].slice(0, 60)); }
      if (!n) return "ERROR: no encontré el texto a cambiar. Lee el archivo y copia el trozo exacto." + (errs.length ? "\nNo encontrado: " + errs[0] : "");
      undoSave(p, path); p.files[path] = t; save();
      return `Editado ${path} (${n} cambio${n > 1 ? "s" : ""})` + (errs.length ? `\nOJO: ${errs.length} trozo(s) no encontrados` : "");
    }
    if (k === "buscar") {
      const q = (arg || body).trim().toLowerCase(), out = [];
      for (const [n, t] of Object.entries(p.files)) t.split("\n").forEach((l, i) => { if (l.toLowerCase().includes(q) && out.length < 80) out.push(`${n}:${i + 1}: ${l.trim().slice(0, 150)}`); });
      return out.join("\n") || "Sin resultados";
    }
    if (k === "plan") return "Plan actualizado";
    if (k === "memoria") { undoSave(p, "KATGPT.md"); p.files["KATGPT.md"] = (p.files["KATGPT.md"] || "# Memoria del proyecto\n") + "\n- " + body.trim(); save(); return "Guardado en KATGPT.md"; }
    if (k === "artefacto") return "Artefacto mostrado al usuario";
    if (k === "ejecutar") return await runFile(arg, body);
    if (k === "investigar") {
      const r = await askRaw("gpt-4o-mini", [{ role: "system", content: "Busca en internet y responde con datos concretos y actuales. Incluye código si aplica." }, { role: "user", content: body.trim() || arg }]);
      return r.text.slice(0, 7000) + (r.sources && r.sources.length ? "\n\nFuentes:\n" + r.sources.slice(0, 6).map(s => "- " + s.url).join("\n") : "");
    }
    if (k === "preguntar") {
      const lines = (body.trim() || arg).split("\n").map(s => s.trim()).filter(Boolean);
      return "El usuario respondió: " + await askUser(lines[0], lines.slice(1).filter(l => /^[-*•]/.test(l)).map(l => l.replace(/^[-*•]\s*/, "")));
    }
    if (k === "github") return await github(arg, body);
    if (k === "consultar") {
      const big = strongFor(model) !== model ? strongFor(model) : peerFor(model);
      const ctx = p.chat.slice(-10).map(m => m.role + ": " + String(m.content).slice(0, 1000)).join("\n");
      const r = await askRaw(big, [{ role: "system", content: "Eres una IA experta que ayuda a otra IA agente atascada programando. Da un consejo concreto (pasos, código, causa del error). En español." },
        { role: "user", content: "Contexto:\n" + ctx + "\n\nSU PREGUNTA:\n" + (body.trim() || arg) }]);
      return "Respuesta de " + big + ":\n" + r.text.slice(0, 6000);
    }
    if (k === "delegar" || k === "subagente") return await sub(k === "delegar" ? strongFor(model) : model, arg || "ayudante", body);
    return "Herramienta desconocida";
  }
  async function sub(model, name, task) {
    const msgs = [{ role: "system", content: PROMPT + "\nERES UN AYUDANTE: haz SOLO esta tarea y al acabar responde sin bloques con un resumen de lo que hiciste. No uses 'subagente', 'delegar' ni 'preguntar'." },
      { role: "user", content: task }];
    for (let i = 0; i < 25 && !stop; i++) {
      status(`${name} (${model}) · paso ${i + 1}`);
      const r = (await askRaw(model, msgs)).text;
      msgs.push({ role: "assistant", content: r });
      const ts = [...r.matchAll(TOOL_RE())].filter(t => !["subagente", "delegar", "preguntar"].includes(t[1]));
      if (!ts.length) return `(${model}) ` + r.slice(0, 4000);
      const out = [];
      for (const t of ts) { let res; try { res = await tool(t[1], t[2].trim(), t[3], model); } catch (e) { res = "ERROR: " + e.message; } out.push(`### ${t[1]} ${t[2].trim()}\n${res}`); }
      msgs.push({ role: "user", content: "[herramientas]\n" + out.join("\n\n") });
    }
    return "Llegó al límite de pasos.";
  }
  function askUser(q, opts) {
    return new Promise(ok => {
      const d = document.createElement("div"); d.className = "askc";
      d.innerHTML = `❓ <b>${esc(q || "¿?")}</b><br>${opts.map((o, i) => `<button data-i="${i}">${esc(o)}</button>`).join("")}
        <div style="display:flex;gap:6px;margin-top:6px"><input style="flex:1;background:#141413;border:1px solid #444;color:#fff;border-radius:8px;padding:8px" placeholder="o escribe tu respuesta"><button>➤</button></div>`;
      const done = a => { d.remove(); ok(a || "(sin respuesta)"); };
      d.querySelectorAll("button[data-i]").forEach(b => b.onclick = () => done(opts[+b.dataset.i]));
      const inp = d.querySelector("input"); d.querySelector("div button").onclick = () => done(inp.value);
      inp.onkeydown = e => { if (e.key === "Enter") done(inp.value); };
      $("kcLog").appendChild(d); $("kcLog").scrollTop = 1e9;
    });
  }

  /* ---------- el agente ---------- */
  function sendText(t, raw) { $("kcIn").value = t; send(raw); }
  async function send() {
    if (busy) { stop = true; status("Parando…"); return; }
    const text = $("kcIn").value.trim(); if (!text) return;
    $("kcIn").value = ""; $("kcIn").style.height = "auto"; $("kcSlash").classList.remove("on");
    const p = P(), word = text.startsWith("/") ? text.split(/\s+/)[0].toLowerCase() : "";
    if (word === "/ayuda") { p.chat.push({ role: "user", content: text }, { role: "assistant", content: "**Comandos**\n" + Object.keys(SLASH).concat(Object.keys(SLASH_EXTRA)).map(k => "- `" + k + "`").join("\n") }); save(); return draw(); }
    if (word === "/zip") return zip();
    if (word === "/limpiar") { p.chat = []; save(); return draw(); }
    if (word === "/memoria") { p.chat.push({ role: "user", content: text }, { role: "assistant", content: p.files["KATGPT.md"] || "Aún no recuerdo nada. Usa /init." }); save(); return draw(); }
    if (word === "/deshacer") {
      const u = p.undo; let out = "No hay nada que deshacer.";
      if (u && Object.keys(u.files).length) { for (const [n, old] of Object.entries(u.files)) { if (old == null) delete p.files[n]; else p.files[n] = old; } out = "↩️ Deshecho: " + Object.keys(u.files).join(", "); p.undo = null; }
      p.chat.push({ role: "user", content: text }, { role: "assistant", content: out }); save(); return draw();
    }
    if (word === "/compactar") {
      status("Compactando…");
      try { const r = await askRaw(CFG.model, [{ role: "system", content: "Resume esta conversación de programación: objetivo, decisiones, archivos y lo que falta. Máx 20 líneas." },
        { role: "user", content: p.chat.map(m => m.role + ": " + String(m.content).slice(0, 1500)).join("\n").slice(-50000) }]);
        p.chat = [{ role: "user", content: "[resumen de lo anterior]\n" + r.text, tool: true }, { role: "assistant", content: "🗜️ Conversación compactada:\n\n" + r.text }]; }
      catch (e) { ktoast("No se pudo", e.message); }
      save(); return draw();
    }
    const task = SLASH[word] ? SLASH[word] + (text.slice(word.length).trim() ? " Detalles: " + text.slice(word.length).trim() : "") : text;
    p.chat.push({ role: "user", content: text }); p.undo = { files: {} }; save(); draw();
    busy = true; stop = false; $("kcSend").textContent = "⏹";
    const first = CFG.model; let model = first;
    const hist = p.chat.slice(0, -1).filter(m => m.role === "assistant" || !m.tool).slice(-30).map(m => ({ role: m.role, content: String(m.content).slice(0, 8000) }));
    const msgs = [{ role: "system", content: PROMPT + "\nProyecto: " + ST.cur + (p.repo ? " (GitHub: " + p.repo + ")" : "") + (p.files["KATGPT.md"] ? "\n\nMEMORIA DEL PROYECTO (KATGPT.md):\n" + p.files["KATGPT.md"].slice(0, 4000) : "") },
      ...hist, { role: "user", content: task },
      // así ve desde el principio que sus herramientas funcionan
      { role: "assistant", content: "```listar .\n```" }, { role: "user", content: "[herramientas]\n### listar .\n" + await tool("listar", ".", "", model) + "\n\n(Tus herramientas funcionan de verdad. Sigue con la tarea usando los bloques.)" }];
    let nudges = 0, fails = 0;
    try {
      for (let step = 0; step < 60 && !stop; step++) {
        status(`${model} trabajando · paso ${step + 1}`);
        let r;
        try { r = (await ask(model, msgs)).text; }
        catch (e) { if (model === strongFor(first)) throw e; model = strongFor(first); status(`${first} falló, sigue ${model}…`); continue; }
        const ts = [...r.matchAll(TOOL_RE())];
        if (!ts.length && nudges < 2 && (REFUSE.test(r) || step === 0 || /herramienta|entorno|habilit|bloques/i.test(r) || (r.length < 600 && /(voy a|primero|necesito|puedo) .{0,40}(revisar|leer|ver|crear|hacer)/i.test(r)))) {
          nudges++; msgs.push({ role: "assistant", content: r }, { role: "user", content: "[herramientas]\nNo usaste herramientas. SÍ tienes acceso al proyecto: usa los bloques ahora." });
          if (nudges === 2 && model !== strongFor(first)) model = strongFor(first);
          continue;
        }
        const am = { role: "assistant", content: r, results: [] };
        p.chat.push(am); msgs.push({ role: "assistant", content: r }); save(); draw(); status(`${model} trabajando…`);
        if (!ts.length) break;
        const out = [];
        // subagentes y delegados trabajan a la vez
        const res = await Promise.all(ts.map(async t => {
          if (!["subagente", "delegar"].includes(t[1])) return null;
          try { return await tool(t[1], t[2].trim(), t[3], model); } catch (e) { return "ERROR: " + e.message; }
        }));
        for (let i = 0; i < ts.length; i++) {
          if (stop) break;
          if (res[i] == null) { try { res[i] = await tool(ts[i][1], ts[i][2].trim(), ts[i][3], model); } catch (e) { res[i] = "ERROR: " + e.message; } }
          am.results[i] = res[i]; out.push(`### ${ts[i][1]} ${ts[i][2].trim()}\n${res[i]}`);
          save(); draw(); status(`${model} trabajando…`);
        }
        const errs = out.filter(o => /\nERROR|\(error\)/.test(o)).length;
        fails = errs && errs === out.length ? fails + 1 : 0;
        if (fails >= 3 && model !== strongFor(first)) { model = strongFor(first); fails = 0; out.push("### aviso\nVarios fallos seguidos: ahora sigue una IA más potente. Revisa el problema desde cero."); }
        const fb = "[herramientas]\n" + out.join("\n\n");
        msgs.push({ role: "user", content: fb }); p.chat.push({ role: "user", content: fb, tool: true });
        if (msgs.length > 40) msgs.splice(4, msgs.length - 30);   // la memoria no crece sin fin
      }
    } catch (e) { p.chat.push({ role: "assistant", content: "⚠️ No pude seguir: " + e.message }); }
    if (stop) p.chat.push({ role: "assistant", content: "⏹ Parado." });
    busy = false; stop = false; $("kcSend").textContent = "➤"; save(); draw();
    if (model !== first) ktoast("🧠 Ayuda", `${first} pidió ayuda a ${model}`);
  }

  return { open, close, send, files, closeFiles, view, closeView, saveView, delView, runView, newFile, importFiles, zip, art, menu, switchProj,
    _tool: tool, _state: () => ST };
})();
