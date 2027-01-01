#!/usr/bin/env python3
"""Junta as partes de src/ numa só página e escreve a app em app/.

  python3 construir.py                         atualiza app/index.html e app/sw.js
  python3 construir.py --verificar             só confirma que app/ corresponde a src/
  python3 construir.py --partilha --para PASTA faz uma cópia da app com a partilha familiar ligada (precisa do servidor)
  python3 construir.py --privado DADOS --para PASTA  cópia com dados que não podem estar neste repositório (ver docs/COPIA-PRIVADA.md)

É entregue um único index.html de propósito: o telemóvel nunca fica com metade de uma versão e metade de outra.
"""
import argparse, datetime, hashlib, json, pathlib, re, shutil, sys

HERE = pathlib.Path(__file__).resolve().parent
SRC, APP = HERE / "src", HERE / "app"
VERSION = "20270101-v21"       # muda em cada versão: é o que diz aos telemóveis que há uma página nova
GENERATED = ("diretorio", "catalogos")
WORLD_PICTURES = "2026-12-31"     # a versão dos ficheiros de assets/wc26-bundles/ que uma cópia privada pode trazer
CONFIG = {"storeKey": "idolos-album", "sync": False, "language": "auto", "photos": True}

def read(path):
    return path.read_text(encoding="utf-8").strip()

def data(*paths):
    """JSON files (the later ones add to the first) as text that is safe inside a script of the page."""
    parts = [json.loads(read(p)) for p in paths if p]
    return safe({k: v for part in parts for k, v in part.items()} if len(parts) > 1 else parts[0])

def safe(value):
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return text.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")

def information():
    """The reviewed news: releases and events. The page carries a copy, and the same file is published on its own."""
    news, library = (json.loads(read(SRC / "dados" / n)) for n in ("comunidade.json", "biblioteca.json"))
    shown = ("id title startDate endDateInclusive datePrecision startTime endTime countryCode city venue organiser sourceURL capturedOn "
             "status calendarEligible verificationStatus").split()
    events = [{k: e[k] for k in shown} for e in news["events"] if e["publicationStatus"] == "reviewed" and e["verificationStatus"] == "organiser_verified"]
    releases = []
    for e in library["entries"]:
        if e["id"] not in news["releaseMarkets"]: continue
        status = e["release"]["status"]
        releases.append({"id": e["id"], "title": e["title"], "publisher": e["publisher"], "markets": news["releaseMarkets"][e["id"]],
            "release": {k: e["release"][k] for k in ("precision", "value")}, "source_url": e["source"]["url"], "checked_on": e["source"]["checkedOn"],
            "states": {"discovered": True, "publisher_confirmed": status != "unknown", "release_announced": status != "unknown", "released": status == "released",
                "checklist_complete": e["checklist"]["status"] == "ready" and not e["checklist"].get("waiting"), "images_verified": e["images"]["status"] == "ready", "importable": e["checklist"]["status"] == "ready" and e["catalogue"] is not None},
            "note": e["note"], "note_en": e["note_en"]})
    return {"schema_version": 1, "feed_id": "collectibles-uk-pt", "revision": news["contentRevision"], "generated_at": news["checkedOn"],
        "editorial_scope": ["GB", "PT"], "last_successful_source_check": news["checkedOn"], "collections": releases, "events": events}

PAGE = 60                       # collections in each file of the directory

def library(private=None):
    """The library in the page, and the files beside it: the directory in small pages and one file for each complete list.
    Everything is checked here, so a list that does not match its entry never reaches a phone."""
    own = lambda name: private / name if private and (private / name).exists() else SRC / "dados" / name
    short, rest = (json.loads(read(own(n))) for n in ("biblioteca.json", "diretorio.json"))
    lists = {p.stem: p for folder in (SRC / "dados" / "catalogos", private and private / "catalogos") if folder and folder.is_dir() for p in sorted(folder.glob("cat_*.json"))}
    entries, files, used = short["entries"] + rest["entries"], {}, set()
    for what, seen in (("identificador", [e["id"] for e in entries]), ("álbum", [tuple(str(e.get(k)).casefold() for k in ("title", "publisher", "season", "format", "edition", "market")) for e in entries])):
        twice = sorted({str(x) for x in seen if seen.count(x) > 1})
        if twice: sys.exit("Biblioteca: " + what + " repetido: " + ", ".join(twice))
    for e in entries:
        ref = e["catalogue"]
        if not ref or "file" not in ref: continue
        d = json.loads(read(lists[ref["id"]])) if ref["id"] in lists else sys.exit("Falta a lista " + ref["id"])
        base = {s["id"] for s in d["sections"] if s["kind"] == "base"}
        total = sum(c["section"] in base for c in d["cards"])
        said = [ref["file"], ref["id"], ref["revision"], e["checklist"]["baseTotal"], e["checklist"]["optionalTotal"], e["checklist"]["sourceURL"]] + [e[k] for k in ("title", "publisher", "season", "edition", "market")]
        real = ["catalogos/" + d["id"] + ".json", d["id"], d["revision"], total, len(d["cards"]) - total, d["source"]["url"]] + [d[k] for k in ("title", "publisher", "season", "edition", "market")]
        if said != real or len({c["code"] for c in d["cards"]}) != len(d["cards"]): sys.exit("A lista " + ref["id"] + " não corresponde à entrada " + e["id"])
        if d["id"] in used: sys.exit("A lista " + d["id"] + " está em duas entradas")
        used.add(d["id"])
        if e["checklist"].get("evidence") not in ("publisher", "two_lists", "list_and_total"): sys.exit("Falta dizer o que confirma a lista de " + e["id"])
        files[ref["file"]] = json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n"
    pages = []
    for i in range(0, len(rest["entries"]), PAGE):
        text = json.dumps({"schemaVersion": 1, "updatedOn": rest["updatedOn"], "entries": rest["entries"][i:i + PAGE]}, ensure_ascii=False, separators=(",", ":")) + "\n"
        pages.append("pagina-%d-%s.json" % (i // PAGE + 1, hashlib.sha256(text.encode()).hexdigest()[:12]))
        files["diretorio/" + pages[-1]] = text
    files["diretorio/indice.json"] = json.dumps({"schemaVersion": 1, "updatedOn": rest["updatedOn"], "total": len(rest["entries"]), "pages": pages}) + "\n"
    facts = {"entry": {e.get("builtInId") or e["catalogue"]["id"]: e["id"] for e in entries if e.get("builtInId") or e["catalogue"]}, "list": json.loads(read(SRC / "dados" / "listas-oficiais.json"))}
    for entry, link in facts["list"].items():
        if entry not in facts["entry"].values() or not re.fullmatch(r"https://[a-z0-9.-]+/[^\s\"<>]+", link): sys.exit("Lista oficial sem coleção pronta ou com endereço inválido: " + entry)
    return short, files, facts

def fill(text, place, content):
    assert text.count(place) == 1, place
    return text.replace(place, content)

def own_news(path):
    """As novidades de uma cópia privada. Uma entrada errada parava a Comunidade inteira, por isso para aqui."""
    news = json.loads(read(path))
    if not isinstance(news, list): sys.exit("novidades.json: tem de ser uma lista de novidades")
    for n, x in enumerate(news, 1):
        if not isinstance(x, dict) or not all(isinstance(x.get(k), str) and x[k].strip() for k in ("id", "date", "label", "title", "body")):
            sys.exit(f"novidades.json: a novidade {n} precisa de id, date, label, title e body")
        try: good = datetime.date.fromisoformat(x["date"]).isoformat() == x["date"]
        except ValueError: good = False
        if not good: sys.exit(f"novidades.json: a data da novidade {n} tem de ser um dia que existe, como 2027-01-01")
    return news


def page(config, short, facts, private=None):
    script = "\n\n".join(read(p) for p in sorted((SRC / "js").glob("*.js")))
    written = "const CONFIG = { %s };" % ", ".join(k + ": " + json.dumps(config[k]) for k in CONFIG)
    script, n = re.subn(r"const CONFIG = \{[^}]*\};", lambda m: written, script)
    assert n == 1
    own = lambda name: private and (private / name).is_file() and private / name
    data_folder = SRC / "dados"
    for place, path in (("CARTAS", own("cartas.json") or data_folder / "idolos.json"), ("INGLES", (data_folder / "ingles.json", own("ingles.json"))),
                        ("COMUNIDADE_IDIOMAS", data_folder / "comunidade-traducoes.json")):
        script = fill(script, "{/*" + place + "*/}", data(*path) if isinstance(path, tuple) else data(path))
    script = fill(script, "{/*BIBLIOTECA*/}", safe(short))
    script = fill(script, "{/*ALBUNS*/}", safe(facts))
    script = fill(script, "{/*IMAGENS*/}", data(own("imagens.json")) if own("imagens.json") else "{}")
    script = fill(script, "{/*INFORMACAO*/}", safe(information()))
    world = private and (private / "ficheiros" / "assets" / "wc26-bundles").is_dir()
    script = fill(script, "{/*IMAGENS_MUNDIAL*/}", safe({"version": WORLD_PICTURES} if world else {}))
    community = {k: json.loads(read(data_folder / "comunidade.json"))[k] for k in ("sources", "updates")}
    if own("novidades.json"): community["updates"] = community["updates"] + own_news(own("novidades.json"))   # o que só é verdade nessa cópia
    script = fill(script, "{/*COMUNIDADE*/}", safe(community))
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
    short, beside, facts = library(a.privado)
    worker = fill((SRC / "sw.js").read_text(encoding="utf-8").replace("{{VERSAO}}", VERSION), "/*BIBLIOTECA*/", ", ".join(json.dumps(n) for n in sorted(beside)))
    files = {"index.html": page(config, short, facts, a.privado), "sw.js": worker, **beside,
        "feeds/uk-pt.json": json.dumps(information(), ensure_ascii=False, indent=1) + "\n"}
    if a.verificar:
        old = [n for n, text in files.items() if not (APP / n).is_file() or (APP / n).read_text(encoding="utf-8") != text]
        old += [str(p.relative_to(APP)) for folder in GENERATED for p in (APP / folder).glob("*") if str(p.relative_to(APP)) not in files]
        sys.exit("Desatualizado: " + ", ".join(old) + ". Corre python3 construir.py" if old else print("app/ corresponde a src/"))
    target = a.para or APP
    if a.para: shutil.copytree(APP, target, dirs_exist_ok=True)
    if a.privado and (a.privado / "ficheiros").is_dir(): shutil.copytree(a.privado / "ficheiros", target, dirs_exist_ok=True)
    for folder in GENERATED:                                     # lists of an earlier build that no longer exist
        for p in (target / folder).glob("*.json"):
            if folder + "/" + p.name not in files: p.unlink()
    for name, text in files.items():
        (target / name).parent.mkdir(exist_ok=True)
        (target / name).write_text(text, encoding="utf-8")
    print("App pronta em " + str(target))

main()
