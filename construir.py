#!/usr/bin/env python3
"""Junta as partes de src/ numa só página e escreve a app em app/.

  python3 construir.py                         atualiza app/index.html e app/sw.js
  python3 construir.py --verificar             só confirma que app/ corresponde a src/
  python3 construir.py --partilha --para PASTA faz uma cópia da app com a partilha familiar ligada (precisa do servidor)

É entregue um único index.html de propósito: o telemóvel nunca fica com metade de uma versão e metade de outra.
"""
import argparse, json, pathlib, re, shutil, sys

HERE = pathlib.Path(__file__).resolve().parent
SRC, APP = HERE / "src", HERE / "app"
VERSION = "20261231-v11-catalogue-library"       # Reviewed candidate; does not publish the family app

def read(path):
    return path.read_text(encoding="utf-8").strip()

def page(sharing):
    script = "\n\n".join(read(p) for p in sorted((SRC / "js").glob("*.js")))
    config = 'const CONFIG = { storeKey: "idolos-album", sync: %s };' % str(sharing).lower()
    script, n = re.subn(r"const CONFIG = \{[^}]*\};", lambda m: config, script)
    cards = json.dumps(json.loads(read(SRC / "dados" / "idolos.json")), ensure_ascii=False, separators=(",", ":"))
    assert n == 1 and script.count("{/*CARTAS*/}") == 1
    community = json.dumps(json.loads(read(SRC / "dados" / "comunidade.json")), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    assert script.count("{/*COMUNIDADE*/}") == 1
    script = script.replace("{/*COMUNIDADE*/}", community)
    translations = json.dumps(json.loads(read(SRC / "dados" / "comunidade-traducoes.json")), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    assert script.count("{/*COMUNIDADE_IDIOMAS*/}") == 1
    script = script.replace("{/*COMUNIDADE_IDIOMAS*/}", translations)
    library = json.dumps(json.loads(read(SRC / "dados" / "biblioteca.json")), ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    assert script.count("{/*BIBLIOTECA*/}") == 1
    script = script.replace("{/*BIBLIOTECA*/}", library)
    body = read(SRC / "pagina.html")
    assert body.count("<!--COMUNIDADE-->") == 1
    body = body.replace("<!--COMUNIDADE-->", read(SRC / "comunidade.html"))
    assert body.count("<!--CONCLUIR-->") == 1
    body = body.replace("<!--CONCLUIR-->", read(SRC / "concluir.html"))
    assert body.count("<!--BIBLIOTECA-->") == 1
    body = body.replace("<!--BIBLIOTECA-->", read(SRC / "biblioteca.html"))
    style = "\n".join(read(p) for p in sorted((SRC / "css").glob("*.css")))
    return "\n".join([read(SRC / "cabeca.html"), "<style>", style, "</style>", "</head>", body,
        "<script>", "{", script.replace("{/*CARTAS*/}", cards), "}", "</script>",
        "<script>", read(SRC / "sem-internet.js"), "</script>", "</body>", "</html>", ""])

def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("--verificar", action="store_true")
    ask.add_argument("--partilha", action="store_true")
    ask.add_argument("--para", type=pathlib.Path)
    a = ask.parse_args()
    if a.partilha and not a.para: ask.error("--partilha precisa de --para: a app publicada em app/ não tem servidor")
    files = {"index.html": page(a.partilha), "sw.js": (SRC / "sw.js").read_text(encoding="utf-8").replace("{{VERSAO}}", VERSION)}
    if a.verificar:
        old = [n for n, text in files.items() if (APP / n).read_text(encoding="utf-8") != text]
        sys.exit("Desatualizado: " + ", ".join(old) + ". Corre python3 construir.py" if old else print("app/ corresponde a src/"))
    target = a.para or APP
    if a.para: shutil.copytree(APP, target, dirs_exist_ok=True)
    for name, text in files.items(): (target / name).write_text(text, encoding="utf-8")
    print("App pronta em " + str(target))

main()
