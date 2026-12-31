#!/usr/bin/env python3
"""Junta as partes de src/ numa só página e escreve a app em app/.

  python3 construir.py                         atualiza app/index.html e app/sw.js
  python3 construir.py --verificar             só confirma que app/ corresponde a src/
  python3 construir.py --partilha --para PASTA faz uma cópia da app com a partilha familiar ligada (precisa do servidor)
  python3 construir.py --privado DADOS --para PASTA  cópia com dados que não podem estar neste repositório (ver docs/COPIA-PRIVADA.md)

É entregue um único index.html de propósito: o telemóvel nunca fica com metade de uma versão e metade de outra.
"""
import argparse, json, pathlib, re, shutil, sys

HERE = pathlib.Path(__file__).resolve().parent
SRC, APP = HERE / "src", HERE / "app"
VERSION = "20261231-v13"       # muda em cada versão: é o que diz aos telemóveis que há uma página nova
CONFIG = {"storeKey": "idolos-album", "sync": False, "language": "auto", "photos": True}

def read(path):
    return path.read_text(encoding="utf-8").strip()

def data(*paths):
    """JSON files (the later ones add to the first) as text that is safe inside a script of the page."""
    parts = [json.loads(read(p)) for p in paths if p]
    text = json.dumps({k: v for part in parts for k, v in part.items()} if len(parts) > 1 else parts[0], ensure_ascii=False, separators=(",", ":"))
    return text.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

def fill(text, place, content):
    assert text.count(place) == 1, place
    return text.replace(place, content)

def page(config, private=None):
    script = "\n\n".join(read(p) for p in sorted((SRC / "js").glob("*.js")))
    written = "const CONFIG = { %s };" % ", ".join(k + ": " + json.dumps(config[k]) for k in CONFIG)
    script, n = re.subn(r"const CONFIG = \{[^}]*\};", lambda m: written, script)
    assert n == 1
    own = lambda name: private and (private / name).is_file() and private / name
    data_folder = SRC / "dados"
    for place, path in (("CARTAS", own("cartas.json") or data_folder / "idolos.json"), ("INGLES", (data_folder / "ingles.json", own("ingles.json"))),
                        ("COMUNIDADE", data_folder / "comunidade.json"), ("COMUNIDADE_IDIOMAS", data_folder / "comunidade-traducoes.json"),
                        ("BIBLIOTECA", own("biblioteca.json") or data_folder / "biblioteca.json")):
        script = fill(script, "{/*" + place + "*/}", data(*path) if isinstance(path, tuple) else data(path))
    script = fill(script, "{/*NOMES*/}", data(own("nomes.json")) if own("nomes.json") else "{}")
    body = read(SRC / "pagina.html")
    for place, name in (("COMUNIDADE", "comunidade.html"), ("CONCLUIR", "concluir.html"), ("BIBLIOTECA", "biblioteca.html")):
        body = fill(body, "<!--" + place + "-->", read(SRC / name))
    style = "\n".join(read(p) for p in sorted((SRC / "css").glob("*.css")))
    return "\n".join([read(SRC / "cabeca.html"), "<style>", style, "</style>", "</head>", body,
        "<script>", "{", script, "}", "</script>",
        "<script>", read(SRC / "sem-internet.js"), "</script>", "</body>", "</html>", ""])

def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("--verificar", action="store_true")
    ask.add_argument("--partilha", action="store_true")
    ask.add_argument("--privado", type=pathlib.Path)
    ask.add_argument("--para", type=pathlib.Path)
    a = ask.parse_args()
    if (a.partilha or a.privado) and not a.para: ask.error("esta cópia precisa de --para: app/ é sempre a edição pública")
    config = dict(CONFIG, sync=a.partilha)
    if a.privado:
        given = json.loads(read(a.privado / "config.json"))
        if set(given) - set(CONFIG): sys.exit("config.json tem campos desconhecidos: " + ", ".join(sorted(set(given) - set(CONFIG))))
        config = dict(config, **given)
        if a.para.resolve().is_relative_to(HERE): sys.exit("Uma cópia privada nunca é escrita dentro deste repositório")
    files = {"index.html": page(config, a.privado), "sw.js": (SRC / "sw.js").read_text(encoding="utf-8").replace("{{VERSAO}}", VERSION)}
    if a.verificar:
        old = [n for n, text in files.items() if (APP / n).read_text(encoding="utf-8") != text]
        sys.exit("Desatualizado: " + ", ".join(old) + ". Corre python3 construir.py" if old else print("app/ corresponde a src/"))
    target = a.para or APP
    if a.para: shutil.copytree(APP, target, dirs_exist_ok=True)
    if a.privado and (a.privado / "ficheiros").is_dir(): shutil.copytree(a.privado / "ficheiros", target, dirs_exist_ok=True)
    for name, text in files.items(): (target / name).write_text(text, encoding="utf-8")
    print("App pronta em " + str(target))

main()
