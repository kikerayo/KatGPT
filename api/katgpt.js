/*!
 * KatGPT API · v1.0.0
 * Todos los modelos de KatGPT con una línea. Gratis, sin clave y sin cuenta.
 * Funciona en el navegador (<script src>) y en Node 18+ (require/import).
 * Por dentro usa el proxy gratuito de PenguinAI (https://penguin-ai.pages.dev).
 *
 *   const r = await KatGPT.chat({ model: "katgpt", messages: [{ role: "user", content: "Hola" }] });
 *   console.log(r.text);
 */
(function (root) {
  "use strict";

  const API_URL = "https://penguin-ai.pages.dev/v1";

  /* ---------- todos nuestros modelos ---------- */
  const MODELS = [
    // id, familia, visión, descripción
    ["gpt-4o-mini", "GPT", false, "Rápido y fiable. El de por defecto. Sabe buscar en internet."],
    ["gpt-4o", "GPT", false, "Más listo que el mini, buen todoterreno."],
    ["gpt-4", "GPT", false, "El clásico GPT-4."],
    ["gpt-3.5-turbo", "GPT", false, "Muy rápido, para cosas sencillas."],
    ["gpt-5-3-mini", "GPT", false, "GPT-5.3 en versión ligera."],
    ["gpt-5-5", "GPT", false, "GPT-5.5: muy bueno razonando."],
    ["gpt-5-5-mini", "GPT", false, "GPT-5.5 ligero y rápido."],
    ["gpt-5-6", "GPT", false, "GPT-5.6."],
    ["gpt-5-6-mini", "GPT", false, "GPT-5.6 ligero."],
    ["gpt-6", "GPT", false, "GPT-6: el más potente de la familia."],
    ["gpt-6-mini", "GPT", false, "GPT-6 ligero."],
    ["gpt-oss", "GPT", false, "Modelo abierto de OpenAI."],
    ["gpt-oss-20b", "GPT", false, "Modelo abierto de OpenAI (20B)."],
    ["gemma", "Gemma", false, "Gemma de Google."],
    ["gemma-4-26b-a4b", "Gemma", true, "Gemma 4: ve imágenes."],
    ["deepseek", "DeepSeek", false, "DeepSeek: bueno en mates y código (a veces inestable)."],
    ["Qwen3.5-9B", "Qwen", false, "Qwen pequeño y rápido."],
    ["Qwen3.6-27B", "Qwen", true, "Qwen 3.6: ve imágenes y razona bien."],
    ["qwen3.6-35b-a3b", "Qwen", false, "Qwen 3.6 MoE."],
    ["qwen3.8-27b", "Qwen", false, "Qwen 3.8."],
    ["qwen3-vl-30b-a3b", "Qwen", true, "Qwen VL: especialista en imágenes."],
    ["qwen-coder", "Qwen", false, "Especialista en programar."],
    ["llama-4-scout", "Llama", false, "Llama 4 Scout de Meta."],
    ["llama3.1-8B", "Llama", false, "Llama 3.1 pequeño."],
    ["nemotron3-nano-30b", "Nemotron", false, "Nemotron de NVIDIA."],
    ["nemotron3-omni-30b", "Nemotron", false, "Nemotron Omni de NVIDIA."],
    ["auto", "Otros", false, "Elige un modelo automáticamente."],
    ["agent", "Otros", false, "Modelo pensado para tareas con pasos."],
    ["laguna-xs-2.1", "Otros", false, "Laguna XS."],
    ["Olala-v1.0-summarise", "Otros", false, "Especialista en resumir textos."],
  ].map(([id, family, vision, description]) => ({ id, family, vision, description }));

  /* ---------- alias KatGPT: nombres fáciles que apuntan al mejor modelo para cada cosa ---------- */
  const ALIASES = {
    "katgpt":        { to: "gpt-5-5",      description: "El KatGPT de siempre: listo y equilibrado." },
    "katgpt-fast":   { to: "gpt-4o-mini",  description: "El más rápido. Busca en internet." },
    "katgpt-pro":    { to: "gpt-6",        description: "El más potente." },
    "katgpt-coder":  { to: "qwen-coder",   description: "Para programar." },
    "katgpt-vision": { to: "Qwen3.6-27B",  description: "Ve imágenes (manda image en chat())." },
    "katgpt-resumen":{ to: "Olala-v1.0-summarise", description: "Resume textos largos." },
  };
  // si un modelo falla, se prueba el siguiente (fallback: true)
  const FALLBACK = ["gpt-4o-mini", "gpt-5-5-mini", "Qwen3.6-27B", "gpt-4o"];
  const VISION = MODELS.filter(m => m.vision).map(m => m.id);

  const IDENTITY = m =>
    "Eres KatGPT, la IA de KatGPT. Si te preguntan quién eres o quién te creó, responde que eres KatGPT. " +
    "No digas que eres ChatGPT, Gemini, Qwen, Llama ni otra IA. Si te preguntan directamente, puedes decir que por dentro usas el modelo '" + m + "'. " +
    "KatGPT es gratis y no necesita cuenta. Responde en el idioma del usuario. Usa Markdown cuando ayude.";

  /* ---------- limpiar las marcas raras que dejan las búsquedas en internet ---------- */
  function cleanText(text, sources) {
    sources = sources || [];
    return String(text)
    .replace(/entity\[[^\]]*?"[^"]*"\s*,\s*"([^"]*)"[^\]]*\]/g, "$1")
    .replace(/url(.+?)turn\d+(?:search|news|view|fetch)(\d+)/g, (m, t, i) => sources[+i] ? `[${t.replace(/^[\s*]+|[\s*]+$/g,"")}](${sources[+i].url})` : t)
    .replace(/(?:image_group|navlist|genui)\{.*?\}/g, "")
    .replace(/(?:cite|filecite|navlist)?(?:turn\d+(?:search|news|view|fetch|image)\d+)+/g, "")
    .replace(/[-]/g, "");
  }
  function sourcesFrom(meta) {
    return ((meta && meta.sources) || []).filter(s => s.url)
      .map(s => ({ url: s.url.replace(/[?&]utm_source=chatgpt\.com/, "").replace(/[?&]$/, ""), title: s.title || "" }));
  }

  function resolve(model) {
    model = model || "katgpt";
    if (ALIASES[model]) return ALIASES[model].to;
    const hit = MODELS.find(m => m.id.toLowerCase() === String(model).toLowerCase());
    if (!hit) throw new KatGPTError(`Modelo desconocido: "${model}". Mira KatGPT.list() para ver los que hay.`, "model_not_found");
    return hit.id;
  }

  class KatGPTError extends Error {
    constructor(message, code, status) { super(message); this.name = "KatGPTError"; this.code = code; this.status = status; }
  }

  async function raw(model, messages, timeoutMs) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(API_URL + "/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages }), signal: ctl && ctl.signal,
      });
      let d = null;
      try { d = await r.json(); } catch (_) { }
      if (!r.ok || !d || d.error) {
        const msg = (d && d.error && (d.error.message || d.error)) || `HTTP ${r.status}`;
        throw new KatGPTError(String(msg), "api_error", r.status);
      }
      if (!d.choices || !d.choices[0]) throw new KatGPTError("Respuesta vacía", "empty");
      return d;
    } catch (e) {
      if (e.name === "AbortError") throw new KatGPTError(`${model} tardó demasiado`, "timeout");
      throw e;
    } finally { if (t) clearTimeout(t); }
  }

  /**
   * Habla con un modelo.
   * @param {object} o
   * @param {string}  [o.model="katgpt"]   id o alias (ver KatGPT.list())
   * @param {Array}   [o.messages]         [{role:"user"|"assistant"|"system", content:"..."}]
   * @param {string}  [o.prompt]           atajo: un solo mensaje de usuario
   * @param {string}  [o.system]           instrucciones extra (personalidad, formato...)
   * @param {string}  [o.image]            imagen (data:URL o https://) para modelos con visión
   * @param {boolean} [o.identity=true]    que diga que es KatGPT
   * @param {boolean} [o.fallback=true]    si el modelo falla, probar otros
   * @param {number}  [o.timeout=90000]    milisegundos
   * @returns {Promise<{text:string, model:string, requested:string, sources:Array, usage:object, raw:object}>}
   */
  async function chat(o) {
    o = o || {};
    let model = resolve(o.model);
    let messages = (o.messages || []).map(m => ({ role: m.role, content: m.content }));
    if (o.prompt) messages.push({ role: "user", content: o.prompt });
    if (!messages.length) throw new KatGPTError("Falta el mensaje: pasa prompt o messages.", "bad_request");
    if (o.image) {
      const last = messages[messages.length - 1];
      last.content = [{ type: "text", text: String(last.content) }, { type: "image_url", image_url: { url: o.image } }];
      if (!VISION.includes(model)) model = VISION[0];
    }
    const sys = [o.identity === false ? "" : IDENTITY(model), o.system || ""].filter(Boolean).join(" ");
    if (sys) messages = [{ role: "system", content: sys }, ...messages.filter(m => m.role !== "system" || o.identity === false)];

    const chain = [model, ...(o.fallback === false ? [] : (o.image ? VISION : FALLBACK).filter(m => m !== model))];
    let last;
    for (const m of chain) {
      try {
        if (m !== model && sys && o.identity !== false) messages[0] = { role: "system", content: [IDENTITY(m), o.system || ""].filter(Boolean).join(" ") };
        const d = await raw(m, messages, o.timeout || 90000);
        const sources = sourcesFrom(d.search_metadata);
        return {
          text: cleanText(d.choices[0].message.content || "", sources),
          model: m, requested: o.model || "katgpt", sources, usage: d.usage || null, raw: d,
        };
      } catch (e) { last = e; if (e.code === "model_not_found" || e.code === "bad_request") break; }
    }
    throw last;
  }

  /** Atajo: devuelve solo el texto. */
  async function ask(prompt, model, extra) {
    return (await chat(Object.assign({ prompt, model }, extra || {}))).text;
  }

  /** Conversación que recuerda lo anterior. */
  function conversation(opts) {
    opts = Object.assign({ model: "katgpt" }, opts || {});
    const history = [];
    return {
      history,
      async say(text, image) {
        history.push({ role: "user", content: text });
        try {
          const r = await chat(Object.assign({}, opts, { messages: history, image }));
          history.push({ role: "assistant", content: r.text });
          return r;
        } catch (e) { history.pop(); throw e; }
      },
      reset() { history.length = 0; },
    };
  }

  /** Lista de modelos y alias. */
  function list() {
    return {
      aliases: Object.entries(ALIASES).map(([id, a]) => ({ id, to: a.to, description: a.description })),
      models: MODELS.slice(),
    };
  }

  const KatGPT = { version: "1.0.0", url: API_URL, chat, ask, conversation, list, models: MODELS, aliases: ALIASES, KatGPTError };

  if (typeof module !== "undefined" && module.exports) module.exports = KatGPT;
  root.KatGPT = KatGPT;
})(typeof globalThis !== "undefined" ? globalThis : this);
