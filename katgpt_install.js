/* En el móvil, KatGPT solo funciona instalado en la pantalla de inicio (como una app).
   Si se abre desde el navegador, enseña cómo instalarlo. En el PC no hace nada. */
(() => {
  const ua = navigator.userAgent;
  const IOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const ANDROID = /Android/i.test(ua);
  const PHONE = IOS || ANDROID || (/Mobi/i.test(ua) && navigator.maxTouchPoints > 0);
  const installed = matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
  if (!PHONE || installed || /[?&]noinstall/.test(location.search)) return;

  let deferred = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; const b = document.getElementById("kiBtn"); if (b) b.style.display = "block"; });
  addEventListener("appinstalled", () => { const t = document.getElementById("kiTxt"); if (t) t.innerHTML = "<b>¡Instalada! 🎉</b><br>Ábrela desde el icono de KatGPT en tu pantalla de inicio."; });

  const css = document.createElement("style");
  css.textContent = `#kInstall{position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 20%,#2a1b4d,#07060f 70%);color:#fff;
  display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:30px 26px calc(env(safe-area-inset-bottom) + 30px);font-family:system-ui,-apple-system,sans-serif}
#kInstall img{width:96px;height:96px;border-radius:24px;box-shadow:0 12px 40px #8b5cf655;margin-bottom:18px}
#kInstall h1{font-size:24px;margin:0 0 8px}#kInstall p{opacity:.8;font-size:15px;line-height:1.5;margin:0 0 20px;max-width:340px}
#kInstall ol{text-align:left;font-size:15.5px;line-height:1.6;background:#ffffff12;border-radius:16px;padding:14px 16px 14px 38px;margin:0 0 18px;max-width:340px}
#kInstall .ico{display:inline-block;background:#ffffff22;border-radius:6px;padding:0 6px}
#kiBtn{display:none;background:#8b5cf6;border:0;color:#fff;font-size:17px;font-weight:700;border-radius:14px;padding:14px 26px}
#kInstall .arrow{position:fixed;bottom:calc(env(safe-area-inset-bottom) + 6px);left:50%;transform:translateX(-50%);font-size:30px;animation:kiB 1.2s infinite}
@keyframes kiB{50%{transform:translate(-50%,8px)}}`;
  document.head.appendChild(css);
  const steps = IOS
    ? `<ol><li>Toca <span class="ico">⬆︎ Compartir</span> abajo en Safari</li><li>Baja y toca <b>«Añadir a pantalla de inicio»</b></li><li>Toca <b>Añadir</b> y abre KatGPT desde su icono 🐱</li></ol>
       <p style="font-size:13px">Si usas Chrome en iPhone: toca <span class="ico">⬆︎</span> arriba a la derecha → «Añadir a pantalla de inicio».</p>`
    : `<ol><li>Toca el botón <b>Instalar</b> de abajo</li><li>O abre el menú <span class="ico">⋮</span> del navegador → <b>«Instalar aplicación»</b> / «Añadir a pantalla de inicio»</li><li>Abre KatGPT desde su icono 🐱</li></ol>`;
  const show = () => {
    if (document.getElementById("kInstall")) return;
    document.body.insertAdjacentHTML("beforeend", `<div id="kInstall"><img src="icon-192.png" alt="">
      <h1>Instala KatGPT 🐱</h1><p id="kiTxt">En el móvil, KatGPT funciona como una app: instálalo en tu pantalla de inicio (es gratis y no ocupa casi nada).</p>
      ${steps}<button id="kiBtn">📲 Instalar KatGPT</button>${IOS ? '<div class="arrow">⬇︎</div>' : ""}</div>`);
    const b = document.getElementById("kiBtn");
    if (deferred) b.style.display = "block";
    b.onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; b.style.display = "none"; };
  };
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", show) : show();
})();
