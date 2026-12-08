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
  return { starIn, gather };
})();
