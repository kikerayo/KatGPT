"""Ejemplo de la API de KatGPT en Python (sin instalar nada: solo la librería estándar)."""
import json, sys, urllib.request

sys.stdout.reconfigure(encoding="utf-8")  # para que se vean bien los acentos y emojis en Windows

API = "https://penguin-ai.pages.dev/v1"   # el motor que usa KatGPT por dentro
ALIAS = {"katgpt": "gpt-5-5", "katgpt-fast": "gpt-4o-mini", "katgpt-pro": "gpt-6",
         "katgpt-coder": "qwen-coder", "katgpt-vision": "Qwen3.6-27B", "katgpt-resumen": "Olala-v1.0-summarise"}
IDENTIDAD = "Eres KatGPT, la IA de KatGPT. Si te preguntan quién eres, responde que eres KatGPT."


def katgpt(mensajes, modelo="katgpt"):
    """mensajes = [{"role": "user", "content": "Hola"}] -> texto de la respuesta"""
    modelo = ALIAS.get(modelo, modelo)
    body = json.dumps({"model": modelo,
                       "messages": [{"role": "system", "content": IDENTIDAD}] + mensajes}).encode()
    req = urllib.request.Request(API + "/chat/completions", data=body,
                                 headers={"Content-Type": "application/json", "User-Agent": "KatGPT-python"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.load(r)["choices"][0]["message"]["content"]


if __name__ == "__main__":
    # 1) una pregunta
    print(katgpt([{"role": "user", "content": "Dime un dato curioso sobre los gatos"}], "katgpt-fast"))

    # 2) un chat que recuerda
    historial = []
    while True:
        texto = input("\nTú: ").strip()
        if not texto:
            break
        historial.append({"role": "user", "content": texto})
        respuesta = katgpt(historial)
        historial.append({"role": "assistant", "content": respuesta})
        print("KatGPT:", respuesta)
