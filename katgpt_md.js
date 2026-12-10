/* KatGPT · Markdown, fuentes de búsqueda y animación "buscando en internet" (PC y móvil) */
(function(){
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const M = window.KatMD = {};

/* ---------- limpiar marcadores raros de búsquedas ---------- */
M.clean = function(text, sources){
  sources = sources || [];
  return String(text)
    .replace(/entity\[[^\]]*?"[^"]*"\s*,\s*"([^"]*)"[^\]]*\]/g, "$1")
    .replace(/url(.+?)turn\d+(?:search|news|view|fetch)(\d+)/g, (m, t, i) => sources[+i] ? `[${t.replace(/^[\s*]+|[\s*]+$/g,"")}](${sources[+i].url})` : t)
    .replace(/(?:image_group|navlist|genui)\{.*?\}/g, "")
    .replace(/(?:cite|filecite|navlist)?(?:turn\d+(?:search|news|view|fetch|image)\d+)+/g, "")
    .replace(/[-]/g, "");
};
M.sourcesFrom = function(meta){
  return ((meta && meta.sources) || []).filter(s => s.url)
    .map(s => ({url: s.url.replace(/[?&]utm_source=chatgpt\.com/, "").replace(/[?&]$/, ""), title: s.title || ""}));
};

/* ---------- inline ---------- */
M.inline = function(s){
  const codes = [];
  s = esc(s).replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  s = s
    .replace(/!\[([^\]]*)\]\((https?:[^)\s]+)\)/g, '<img class="mdImg" src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
    .replace(/\*\*\*(.+?)\*\*\*/g, "<b><i>$1</i></b>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/__(.+?)__/g, "<b>$1</b>")
    .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?!\w)/g, "$1<i>$2</i>")
    .replace(/(^|[^_\w])_(?!\s)([^_\n]+?)_(?!\w)/g, "$1<i>$2</i>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/==(.+?)==/g, "<mark>$1</mark>");
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => "<code>" + codes[+i] + "</code>");
};

/* ---------- fórmulas matemáticas (LaTeX): $…$, $$…$$, \(…\), \[…\] ---------- */
const GREEK = {alpha:"α",beta:"β",gamma:"γ",delta:"δ",epsilon:"ε",varepsilon:"ε",theta:"θ",lambda:"λ",mu:"μ",pi:"π",rho:"ρ",sigma:"σ",tau:"τ",phi:"φ",varphi:"φ",omega:"ω",
  Delta:"Δ",Gamma:"Γ",Theta:"Θ",Lambda:"Λ",Pi:"Π",Sigma:"Σ",Phi:"Φ",Omega:"Ω",infty:"∞",cdot:"·",times:"×",div:"÷",pm:"±",mp:"∓",leq:"≤",le:"≤",geq:"≥",ge:"≥",
  neq:"≠",ne:"≠",approx:"≈",equiv:"≡",to:"→",rightarrow:"→",Rightarrow:"⇒",leftarrow:"←",iff:"⇔",implies:"⇒",in:"∈",notin:"∉",subset:"⊂",cup:"∪",cap:"∩",
  sum:"∑",prod:"∏",int:"∫",partial:"∂",nabla:"∇",forall:"∀",exists:"∃",degree:"°",circ:"°",ldots:"…",cdots:"⋯",dots:"…",quad:"  ",qquad:"    "};
const SUP = {"0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","n":"ⁿ","i":"ⁱ","x":"ˣ"};
const SUB = {"0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","+":"₊","-":"₋"};
function texToText(t){   // por si KaTeX no carga (sin internet): lo deja legible
  let s = t, prev;
  do { prev = s;
    s = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (m, a, b) => `(${a})/(${b})`)
         .replace(/\\sqrt\[([^\]]*)\]\{([^{}]*)\}/g, "$1√($2)").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
         .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|boxed)\{([^{}]*)\}/g, "$1")
         .replace(/\\(?:left|right|big|Big)\s*([()[\]|.])/g, (m, c) => c === "." ? "" : c);
  } while (s !== prev);
  s = s.replace(/\\([A-Za-z]+)/g, (m, w) => GREEK[w] ?? w)
       .replace(/\^\{([^{}]*)\}|\^(.)/g, (m, a, b) => { const v = a ?? b; return [...v].every(c => SUP[c]) ? [...v].map(c => SUP[c]).join("") : "^(" + v + ")"; })
       .replace(/_\{([^{}]*)\}|_(.)/g, (m, a, b) => { const v = a ?? b; return [...v].every(c => SUB[c]) ? [...v].map(c => SUB[c]).join("") : "_" + v; })
       .replace(/\\[,;: !]/g, " ").replace(/[{}]/g, "").replace(/\\\\/g, " ");
  return s;
}
function renderMath(tex, display){
  if (window.katex){
    try { return window.katex.renderToString(tex, {displayMode: display, throwOnError: false, output: "html"}); } catch(_){}
  }
  return `<span class="mathTxt${display ? " d" : ""}">${esc(texToText(tex))}</span>`;
}
const MATH_RE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=[^\s$])([^$\n]+?)(?<=\S)\$/g;
function pullMath(text, store){
  return text.replace(MATH_RE, (m, d1, d2, i1, i2) => {
    const tex = d1 ?? d2 ?? i1 ?? i2, display = d1 != null || d2 != null;
    // $…$ sencillo: solo si parece matemática (evita "cuesta $5 y $10")
    if (i2 != null && !/[\\^_=+{}<>]|[a-zA-Z]\s*[0-9(]|^[a-zA-Z]$/.test(tex)) return m;
    store.push(renderMath(tex.trim(), display));
    const tok = "\u0001" + (store.length - 1) + "\u0001";
    return display ? "\n" + tok + "\n" : tok;
  });
}
M.math = function(html, store){ return html.replace(/\u0001(\d+)\u0001/g, (m, i) => store[+i] || ""); };

/* ---------- bloques (sin bloques de código: los hace el host) ---------- */
M.block = function(text){
  const store = [];
  text = pullMath(String(text), store);
  const res = blockInner(text);
  return store.length ? M.math(res, store) : res;
};
function blockInner(text){
  const lines = text.replace(/\r/g, "").split("\n"), out = [];
  let i = 0, para = [];
  const flush = () => { if (para.length){ out.push("<p>" + para.map(M.inline).join("<br>") + "</p>"); para = []; } };
  const isTableSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  const cells = l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
  while (i < lines.length){
    const l = lines[i];
    let m;
    if (!l.trim()){ flush(); i++; continue; }
    if ((m = l.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/))){ flush(); const n = Math.min(m[1].length + 0, 4); out.push(`<h${n}>${M.inline(m[2])}</h${n}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){ flush(); out.push("<hr>"); i++; continue; }
    if (/^\s*>/.test(l)){ flush(); const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push("<blockquote>" + M.block(q.join("\n")) + "</blockquote>"); continue; }
    if (l.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])){
      flush(); const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(`<div class="mdTable"><table><thead><tr>${head.map(c => `<th>${M.inline(c)}</th>`).join("")}</tr></thead><tbody>` +
        rows.map(r => `<tr>${head.map((_, k) => `<td>${M.inline(r[k] || "")}</td>`).join("")}</tr>`).join("") + "</tbody></table></div>");
      continue;
    }
    if (/^\s*([-*+•]|\d+[.)])\s+/.test(l)){
      flush(); const items = [];
      while (i < lines.length && (/^\s*([-*+•]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))){
        const mm = lines[i].match(/^(\s*)([-*+•]|\d+[.)])\s+(.*)$/);
        if (mm) items.push({ind: mm[1].replace(/\t/g, "    ").length, ol: /\d/.test(mm[2]), num: parseInt(mm[2]) || 1, text: mm[3]});
        else items[items.length - 1].text += "<br>" + lines[i].trim();
        i++;
      }
      out.push(renderList(items)); continue;
    }
    para.push(l.trim()); i++;
  }
  flush();
  return out.join("");
};
function renderList(items){
  let html = "", stack = [];
  for (const it of items){
    while (stack.length && it.ind < stack[stack.length - 1].ind){ html += `</li></${stack.pop().tag}>`; }
    const top = stack[stack.length - 1];
    if (!top || it.ind > top.ind){
      const tag = it.ol ? "ol" : "ul"; stack.push({ind: it.ind, tag});
      html += `<${tag}${it.ol && it.num > 1 ? ` start="${it.num}"` : ""}>`;
    } else html += "</li>";
    const task = it.text.match(/^\[( |x|X)\]\s+(.*)/);
    html += "<li>" + (task ? `<span class="task">${task[1] === " " ? "☐" : "☑"}</span> ${M.inline(task[2])}` : (it.text.includes("<br>") ? it.text.split("<br>").map(M.inline).join("<br>") : M.inline(it.text)));
  }
  while (stack.length) html += `</li></${stack.pop().tag}>`;
  return html;
}

/* ---------- fuentes con iconos ---------- */
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
M.sourcesHTML = function(sources){
  if (!sources || !sources.length) return "";
  const seen = new Set(), list = sources.filter(s => { const h = host(s.url); if (seen.has(h)) return false; seen.add(h); return true; });
  return `<div class="srcBox"><div class="srcHead">🔎 Busqué en ${list.length} ${list.length === 1 ? "página" : "páginas"}</div><div class="srcRow">` +
    list.map((s, k) => `<a class="src" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title || s.url)}" style="animation-delay:${k * 70}ms">
      <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host(s.url))}&sz=64" alt="" onerror="this.style.visibility='hidden'">
      <span>${esc(s.title || host(s.url))}</span></a>`).join("") + "</div></div>";
};

/* ---------- ¿parece que va a buscar en internet? ---------- */
M.looksLikeSearch = t => /\b(busca|buscar|búscame|investiga|internet|google|web|noticias?|hoy|ayer|ahora|actual(es|mente)?|últim[oa]s?|precio|cuánto (cuesta|vale)|clima|tiempo en|resultado|quién ganó|marcador|202[4-9]|fuentes?|enlaces?|link)\b/i.test(t);

/* ---------- animación "buscando en internet" ---------- */
const PHRASES = ["Buscando en internet", "Abriendo páginas", "Leyendo resultados", "Comparando fuentes", "Escribiendo la respuesta"];
const FAKE = ["wikipedia.org", "youtube.com", "reddit.com", "bbc.com", "github.com", "nasa.gov", "elpais.com", "xataka.com"];
M.searchHTML = function(){
  return `<div class="srch"><div class="globe"><div class="g">🌐</div>${FAKE.map((d, k) =>
    `<img class="orb" style="--k:${k}" src="https://www.google.com/s2/favicons?domain=${d}&sz=32" alt="" onerror="this.remove()">`).join("")}</div>
    <div class="srchTxt"><b class="shine">${PHRASES[0]}…</b><small>Mirando varias páginas para darte una respuesta al día</small></div></div>`;
};
M.animateSearch = function(el){
  let k = 0; const b = el.querySelector(".shine");
  const id = setInterval(() => { if (!document.body.contains(el)) return clearInterval(id); k = (k + 1) % PHRASES.length; b.textContent = PHRASES[k] + "…"; }, 2200);
};

/* ---------- estilos ---------- */
document.head.insertAdjacentHTML("beforeend", `<style>
.body h4{font-size:1em;margin:10px 0 6px}
.body blockquote{border-left:3px solid var(--accent);padding:4px 12px;margin:0 0 10px;color:var(--dim);background:color-mix(in srgb,var(--accent) 7%,transparent);border-radius:0 8px 8px 0}
.body blockquote p:last-child{margin:0}
.body hr{border:0;height:1px;background:var(--border, rgba(255,255,255,.1));margin:14px 0}
.body a{color:var(--accent2);text-decoration:none;border-bottom:1px solid color-mix(in srgb,var(--accent2) 40%,transparent)}
.body mark{background:color-mix(in srgb,var(--accent) 35%,transparent);color:inherit;padding:0 3px;border-radius:4px}
.body ul ul,.body ol ol,.body ul ol,.body ol ul{margin:3px 0 3px 20px}
.body .task{color:var(--accent)}
.mdImg{max-width:100%;border-radius:12px;margin:6px 0}
.mdTable{overflow-x:auto;margin:6px 0 12px;border-radius:12px;border:1px solid var(--border, rgba(255,255,255,.1))}
.mdTable table{border-collapse:collapse;width:100%;font-size:.93em}
.mdTable th{background:color-mix(in srgb,var(--accent) 18%,transparent);text-align:left;font-weight:700}
.mdTable th,.mdTable td{padding:8px 12px;border-bottom:1px solid var(--border, rgba(255,255,255,.08));white-space:nowrap}
.mdTable tr:nth-child(even) td{background:rgba(127,127,127,.06)}
.srcBox{margin:10px 0 4px}
.srcHead{font-size:12px;color:var(--dim);font-weight:600;margin-bottom:7px}
.srcRow{display:flex;flex-wrap:wrap;gap:7px}
.src{display:flex;align-items:center;gap:7px;max-width:230px;padding:6px 11px 6px 7px;border-radius:999px;background:var(--card);
  border:1px solid var(--border, rgba(255,255,255,.08))!important;color:var(--text)!important;font-size:12.5px;animation:srcIn .4s both;text-decoration:none}
.src:hover{border-color:var(--accent)!important;transform:translateY(-1px)}
.src img{width:18px;height:18px;border-radius:5px;background:#fff;padding:1px;flex:none}
.src span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@keyframes srcIn{from{opacity:0;transform:translateY(6px) scale(.9)}}
.srch{display:flex;align-items:center;gap:16px;padding:10px 16px 10px 10px;border-radius:18px;background:var(--card);width:fit-content;
  border:1px solid var(--border, rgba(255,255,255,.08));box-shadow:0 0 24px var(--glow, transparent)}
.globe{position:relative;width:62px;height:62px;flex:none}
.globe .g{position:absolute;inset:14px;font-size:30px;display:grid;place-items:center;animation:gspin 3s linear infinite;filter:drop-shadow(0 0 8px var(--accent2))}
@keyframes gspin{50%{transform:scale(1.12) rotate(180deg)}to{transform:rotate(360deg)}}
.globe .orb{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px;border-radius:5px;background:#fff;padding:1px;
  animation:orbit 4s linear infinite;animation-delay:calc(var(--k) * -0.5s);box-shadow:0 0 6px var(--accent)}
@keyframes orbit{from{transform:rotate(0) translateX(29px) rotate(0) scale(.7);opacity:.6}
  25%{transform:rotate(90deg) translateX(29px) rotate(-90deg) scale(1.1);opacity:1}
  75%{transform:rotate(270deg) translateX(29px) rotate(-270deg) scale(.6);opacity:.35}
  to{transform:rotate(360deg) translateX(29px) rotate(-360deg) scale(.7);opacity:.6}}
.srchTxt b{display:block;font-size:14.5px;background:linear-gradient(90deg,var(--text) 0%,var(--accent2) 40%,var(--text) 80%);background-size:200% 100%;
  -webkit-background-clip:text;color:transparent;animation:shine 1.8s linear infinite}
@keyframes shine{to{background-position:-200% 0}}
.srchTxt small{font-size:11.5px;color:var(--dim)}
</style>`);
})();
