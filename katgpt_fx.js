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

  function starIn(el) {
    if (!el || reduce) return;
    const box = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: n => {
        for (let p = n.parentNode; p && p !== el; p = p.parentNode) if (SKIP.has(p.nodeName)) return NodeFilter.FILTER_REJECT;
        return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    let count = 0;
    const total = Math.min(MAX, nodes.reduce((a, n) => a + n.nodeValue.split(/\s+/).filter(Boolean).length, 0)) || 1;
    const spread = Math.min(1.4, 0.25 + total * 0.012); // segundos entre la primera y la última palabra
    for (const n of nodes) {
      if (count >= MAX) break;
      const frag = document.createDocumentFragment();
      for (const part of n.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part) || count >= MAX) { frag.appendChild(document.createTextNode(part)); continue; }
        const s = document.createElement("span");
        s.className = "kfxW"; s.textContent = part;
        // sale de un punto aleatorio de la pantalla (una "estrella") y viaja hasta su sitio
        const sx = Math.random() * innerWidth, sy = Math.random() * innerHeight;
        s.style.setProperty("--x", (sx - (box.left + box.width / 2)) * 0.6 + "px");
        s.style.setProperty("--y", (sy - (box.top + 20)) * 0.6 + "px");
        s.style.setProperty("--r", (Math.random() * 60 - 30) + "deg");
        s.style.setProperty("--w", (count / total * spread).toFixed(3) + "s");
        s.style.setProperty("--d", (0.55 + Math.random() * 0.35).toFixed(2) + "s");
        frag.appendChild(s); count++;
      }
      n.parentNode.replaceChild(frag, n);
    }
    // al terminar, deja el texto normal (copiar/seleccionar va perfecto)
    setTimeout(() => el.querySelectorAll(".kfxW").forEach(s => s.replaceWith(document.createTextNode(s.textContent))),
      (spread + 1.1) * 1000);
    if (el.normalize) setTimeout(() => el.normalize(), (spread + 1.2) * 1000);
  }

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
  return { starIn, gather, watch, done };
})();
