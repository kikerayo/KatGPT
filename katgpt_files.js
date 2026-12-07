/* KatGPT · adjuntos: fotos, vídeos, PDF y archivos de texto/código (PC y móvil) */
(function () {
  "use strict";
  const F = window.KatFiles = {};
  const MAX_FILES = 6, MAX_TEXT = 60000;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|jsonc|xml|yaml|yml|toml|ini|cfg|conf|log|html?|css|scss|js|mjs|cjs|jsx|ts|tsx|py|java|kt|c|h|cpp|hpp|cs|go|rs|rb|php|lua|sh|bat|ps1|sql|gd|gdshader|svelte|vue|swift|dart|r|m|mcmeta|properties|gradle|env\.example|srt|vtt)$/i;

  F.MAX_FILES = MAX_FILES;
  F.accept = "image/*,video/*,application/pdf,.txt,.md,.csv,.json,.xml,.yaml,.yml,.toml,.ini,.log,.html,.htm,.css,.js,.mjs,.jsx,.ts,.tsx,.py,.java,.kt,.c,.h,.cpp,.cs,.go,.rs,.rb,.php,.lua,.sh,.bat,.ps1,.sql,.gd,.vue,.swift,.dart,.srt,.vtt,.properties,.gradle";

  const size = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB";
  const mmss = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
  F.size = size;

  function canvasOf(src, maxSide) {
    const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
    const k = Math.min(1, maxSide / Math.max(w0, h0));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function loadImage(url) {
    return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("No pude abrir la imagen")); i.src = url; });
  }

  async function readImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      return {
        kind: "imagen", name: file.name || "foto.jpg", size: file.size,
        images: [canvasOf(img, 1280).toDataURL("image/jpeg", 0.85)],
        thumb: canvasOf(img, 180).toDataURL("image/jpeg", 0.75),
      };
    } finally { URL.revokeObjectURL(url); }
  }

  /* vídeo: saca fotogramas repartidos y los junta en una sola imagen con la hora de cada uno */
  async function readVideo(file, onProgress) {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
    v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
    v.src = url;
    try {
      await new Promise((ok, bad) => {
        v.onloadedmetadata = ok; v.onerror = () => bad(new Error("Este formato de vídeo no se puede abrir aquí. Prueba con MP4 o WEBM."));
        setTimeout(() => bad(new Error("El vídeo tardó demasiado en abrirse")), 20000);
        v.load();
      });
      if (!isFinite(v.duration) || v.duration <= 0) { v.currentTime = 1e9; await new Promise(r => setTimeout(r, 400)); }
      const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 10;
      const n = dur < 6 ? 4 : dur < 30 ? 6 : 9;
      const times = Array.from({ length: n }, (_, i) => Math.min(dur - 0.05, (dur * (i + 0.5)) / n));
      const frames = [];
      for (let i = 0; i < n; i++) {
        await new Promise((ok) => { const done = () => { v.removeEventListener("seeked", done); ok(); }; v.addEventListener("seeked", done); v.currentTime = times[i]; setTimeout(done, 4000); });
        frames.push(canvasOf(v, 480));
        onProgress && onProgress(Math.round(((i + 1) / n) * 100));
      }
      // hoja de contactos: 2 o 3 columnas, cada fotograma con su número y su hora
      const cols = n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
      const fw = frames[0].width, fh = frames[0].height, pad = 6;
      const sheet = document.createElement("canvas");
      sheet.width = cols * fw + (cols + 1) * pad; sheet.height = rows * fh + (rows + 1) * pad;
      const g = sheet.getContext("2d");
      g.fillStyle = "#111"; g.fillRect(0, 0, sheet.width, sheet.height);
      frames.forEach((fr, i) => {
        const x = pad + (i % cols) * (fw + pad), y = pad + Math.floor(i / cols) * (fh + pad);
        g.drawImage(fr, x, y);
        const label = `${i + 1} · ${mmss(times[i])}`;
        g.font = `bold ${Math.max(14, Math.round(fh / 12))}px system-ui,sans-serif`;
        const tw = g.measureText(label).width;
        g.fillStyle = "rgba(0,0,0,.7)"; g.fillRect(x + 6, y + 6, tw + 14, Math.max(22, Math.round(fh / 12) + 10));
        g.fillStyle = "#fff"; g.fillText(label, x + 13, y + 6 + Math.max(16, Math.round(fh / 12)));
      });
      return {
        kind: "video", name: file.name || "video.mp4", size: file.size, duration: dur,
        images: [sheet.toDataURL("image/jpeg", 0.8)],
        thumb: canvasOf(frames[0], 180).toDataURL("image/jpeg", 0.75),
        text: `Vídeo "${file.name}" (${mmss(dur)}). Te paso ${n} fotogramas en una sola imagen, en orden de izquierda a derecha y de arriba abajo; cada uno lleva su número y el momento del vídeo (${times.map(mmss).join(", ")}). No tienes el audio.`,
      };
    } finally { URL.revokeObjectURL(url); v.removeAttribute("src"); }
  }

  /* PDF: saca el texto con pdf.js; si es escaneado (sin texto), manda las primeras páginas como imagen */
  let pdfjs = null;
  async function readPdf(file, onProgress) {
    if (!pdfjs) {
      pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
    }
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = Math.min(doc.numPages, 60);
    let text = "";
    for (let i = 1; i <= pages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent();
      text += `\n--- página ${i} ---\n` + tc.items.map(it => it.str + (it.hasEOL ? "\n" : " ")).join("");
      onProgress && onProgress(Math.round((i / pages) * 100));
      if (text.length > MAX_TEXT) break;
    }
    const out = { kind: "pdf", name: file.name, size: file.size, pages: doc.numPages };
    if (text.replace(/--- página \d+ ---|\s/g, "").length > 10) {
      out.text = text.slice(0, MAX_TEXT) + (text.length > MAX_TEXT || doc.numPages > pages ? "\n…(el PDF sigue, lo corté por largo)" : "");
    } else {
      out.images = [];
      for (let i = 1; i <= Math.min(3, doc.numPages); i++) {
        const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1.6 });
        const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
        await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
        out.images.push(canvasOf(c, 1400).toDataURL("image/jpeg", 0.82));
      }
      out.text = `PDF "${file.name}" escaneado (sin texto): te paso ${out.images.length} página(s) como imagen.`;
    }
    return out;
  }

  async function readText(file) {
    let t = await file.text();
    const cut = t.length > MAX_TEXT;
    if (cut) t = t.slice(0, MAX_TEXT);
    return { kind: "archivo", name: file.name, size: file.size, text: t + (cut ? "\n…(archivo cortado por largo)" : "") };
  }

  /** Lee un File y devuelve el adjunto listo: {kind, name, size, text?, images?, thumb?} */
  F.read = async function (file, onProgress) {
    const type = file.type || "", name = file.name || "";
    if (type.startsWith("image/") && !/svg/.test(type)) return readImage(file);
    if (type.startsWith("video/") || /\.(mp4|webm|mov|m4v|mkv|ogv)$/i.test(name)) return readVideo(file, onProgress);
    if (type === "application/pdf" || /\.pdf$/i.test(name)) return readPdf(file, onProgress);
    if (type.startsWith("text/") || /json|xml|javascript|yaml|svg/.test(type) || TEXT_EXT.test(name)) return readText(file);
    if (file.size < 2_000_000) {  // último intento: ¿es texto aunque no lo diga?
      const t = await file.slice(0, 4000).text();
      if (!/[\u0000-\u0008\u000e-\u001f]/.test(t)) return readText(file);
    }
    const ext = (name.match(/\.[^.]+$/) || ["este tipo"])[0];
    throw new Error(`Todavía no sé leer archivos ${ext}. Prueba con fotos, vídeos, PDF o texto/código.`);
  };

  const FENCE = String.fromCharCode(96).repeat(3);
  /** Texto que se le pasa a la IA con lo que hay en los adjuntos */
  F.promptText = function (atts) {
    return atts.map(a => {
      if (a.kind === "imagen") return `[Imagen adjunta: ${a.name}]`;
      if (a.kind === "video") return `[Vídeo adjunto] ${a.text}`;
      if (a.kind === "pdf") return `[PDF adjunto: ${a.name}, ${a.pages} páginas]\n${a.text}`;
      return `[Archivo adjunto: ${a.name}]\n${FENCE}\n${a.text}\n${FENCE}`;
    }).join("\n\n");
  };
  F.allImages = atts => atts.flatMap(a => a.images || []);
  /** Lo que se guarda en el chat (sin las imágenes grandes) */
  F.meta = atts => atts.map(a => ({ kind: a.kind, name: a.name, size: a.size, thumb: a.thumb || null, duration: a.duration || null, pages: a.pages || null }));

  const ICON = { imagen: "🖼️", video: "🎬", pdf: "📕", archivo: "📄" };
  F.icon = k => ICON[k] || "📎";
  /** Fichas encima de la caja de texto (antes de enviar) */
  F.chipsHTML = function (atts, loading) {
    return atts.map((a, i) => `<div class="kfChip ${a.kind}">
      ${a.thumb ? `<img src="${a.thumb}">` : `<span class="ic">${F.icon(a.kind)}</span>`}
      ${a.kind === "video" ? `<span class="play">▶</span>` : ""}
      <div class="t"><b>${esc(a.name)}</b><small>${a.kind === "video" ? mmss(a.duration) + " · " : a.kind === "pdf" ? a.pages + " pág · " : ""}${size(a.size)}</small></div>
      <button class="x" data-i="${i}" title="Quitar">✕</button></div>`).join("") +
      (loading ? `<div class="kfChip load"><span class="spin"></span><div class="t"><b>${esc(loading.name)}</b><small>${loading.pct != null ? "Leyendo… " + loading.pct + "%" : "Leyendo…"}</small></div></div>` : "");
  };
  /** Adjuntos dentro de la burbuja del mensaje */
  F.bubbleHTML = function (files) {
    if (!files || !files.length) return "";
    return `<div class="kfMsg">${files.map(a => a.thumb
      ? `<div class="kfPic ${a.kind}" title="${esc(a.name)}"><img src="${a.thumb}">${a.kind === "video" ? `<span class="play">▶</span><span class="dur">${mmss(a.duration)}</span>` : ""}</div>`
      : `<div class="kfDoc"><span>${F.icon(a.kind)}</span><div><b>${esc(a.name)}</b><small>${a.pages ? a.pages + " pág · " : ""}${size(a.size || 0)}</small></div></div>`).join("")}</div>`;
  };

  /**
   * Conecta el 📎, arrastrar y soltar, y pegar (Ctrl+V).
   * opts: {button, drop, paste, chips, onChange(atts), onError(msg)}
   */
  F.bind = function (opts) {
    const st = { atts: [], loading: null };
    const input = document.createElement("input");
    input.type = "file"; input.multiple = true; input.accept = F.accept; input.style.display = "none";
    document.body.appendChild(input);
    const render = () => { opts.chips.innerHTML = F.chipsHTML(st.atts, st.loading); opts.chips.classList.toggle("show", !!(st.atts.length || st.loading)); opts.onChange && opts.onChange(st.atts); };
    async function add(files) {
      for (const f of files) {
        if (st.atts.length >= MAX_FILES) { opts.onError && opts.onError(`Máximo ${MAX_FILES} adjuntos por mensaje`); break; }
        st.loading = { name: f.name || "archivo", pct: null }; render();
        try { st.atts.push(await F.read(f, p => { st.loading.pct = p; render(); })); }
        catch (e) { opts.onError && opts.onError(e.message || String(e)); }
        st.loading = null; render();
      }
    }
    opts.button.addEventListener("click", () => input.click());
    input.addEventListener("change", () => { add([...input.files]); input.value = ""; });
    opts.chips.addEventListener("click", e => { const b = e.target.closest(".x"); if (b) { st.atts.splice(+b.dataset.i, 1); render(); } });
    if (opts.drop) {
      let n = 0;
      opts.drop.addEventListener("dragenter", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { n++; opts.drop.classList.add("kfDrag"); e.preventDefault(); } });
      opts.drop.addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
      opts.drop.addEventListener("dragleave", () => { if (--n <= 0) { n = 0; opts.drop.classList.remove("kfDrag"); } });
      opts.drop.addEventListener("drop", e => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); n = 0; opts.drop.classList.remove("kfDrag"); add([...e.dataTransfer.files]); });
    }
    if (opts.paste) opts.paste.addEventListener("paste", e => {
      const fs = [...(e.clipboardData ? e.clipboardData.files : [])];
      if (fs.length) { e.preventDefault(); add(fs); }
    });
    return {
      get atts() { return st.atts; },
      get busy() { return !!st.loading; },
      take() { const a = st.atts.slice(); st.atts = []; render(); return a; },
      add,
    };
  };

  /* estilos */
  const css = document.createElement("style");
  css.textContent = `
.kfChips{display:none;gap:8px;flex-wrap:wrap;padding:0 4px 10px}
.kfChips.show{display:flex}
.kfChip{position:relative;display:flex;align-items:center;gap:9px;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:6px 30px 6px 6px;max-width:240px;animation:kfIn .25s}
.kfChip img{width:42px;height:42px;object-fit:cover;border-radius:8px;flex:none}
.kfChip .ic{width:42px;height:42px;display:grid;place-items:center;font-size:22px;background:rgba(255,255,255,.05);border-radius:8px;flex:none}
.kfChip .play{position:absolute;left:20px;top:50%;transform:translateY(-50%);color:#fff;font-size:12px;text-shadow:0 0 6px #000}
.kfChip .t{min-width:0}.kfChip b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kfChip small{color:var(--dim);font-size:11.5px}
.kfChip .x{position:absolute;right:5px;top:5px;width:20px;height:20px;border-radius:50%;background:rgba(0,0,0,.35);color:var(--text);font-size:10px;display:grid;place-items:center;border:0;cursor:pointer}
.kfChip.load{padding-right:12px}
.kfChip .spin{width:22px;height:22px;margin:10px;border-radius:50%;border:3px solid var(--border);border-top-color:var(--accent);animation:kfSpin .8s linear infinite}
.kfMsg{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;justify-content:flex-end}
.kfPic{position:relative;border-radius:12px;overflow:hidden;line-height:0}
.kfPic img{width:120px;height:120px;object-fit:cover}
.kfPic .play{position:absolute;inset:0;display:grid;place-items:center;font-size:26px;color:#fff;text-shadow:0 0 10px #000;line-height:1}
.kfPic .dur{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.65);color:#fff;font-size:11px;padding:2px 6px;border-radius:6px;line-height:1.4}
.kfDoc{display:flex;align-items:center;gap:9px;background:rgba(0,0,0,.18);border-radius:12px;padding:8px 12px;max-width:260px}
.kfDoc span{font-size:22px}.kfDoc b{display:block;font-size:13px;word-break:break-all}.kfDoc small{opacity:.7;font-size:11.5px}
.kfDrag{outline:2px dashed var(--accent);outline-offset:-8px;background-image:linear-gradient(rgba(139,92,246,.08),rgba(139,92,246,.08))}
@keyframes kfIn{from{transform:scale(.85);opacity:0}}
@keyframes kfSpin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(css);
})();
