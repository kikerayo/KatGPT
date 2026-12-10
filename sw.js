// KatGPT: guarda la app para que abra rápido y sin conexión (las respuestas sí necesitan internet).
// Siempre intenta bajar lo más nuevo primero, así la app se actualiza sola.
const CACHE = "katgpt-v24";
const FILES = ["./", "index.html", "katgpt_voice.js", "katgpt_md.js", "katgpt_files.js", "katgpt_logos.js", "katgpt_fx.js", "katgpt_plus.js", "katgpt_coder.js", "katgpt_orb.js", "katgpt_install.js", "katgpt_orb_sfx.mp3", "manifest.json", "icon.svg", "icon-192.png", "icon-512.png", "icon-180.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;  // la API va directa
  if (u.pathname.endsWith("version.json")) return;                        // nunca se guarda
  e.respondWith(fetch(e.request, {cache: "no-cache"}).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
