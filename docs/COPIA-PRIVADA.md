# Fazer uma cópia privada

A edição pública não leva imagens de cartas nem nomes dos jogadores do Mundial. Quem tiver autorização para os usar pode juntá-los numa cópia sua, **sem os pôr neste repositório**.

```bash
python3 construir.py --privado ../os-meus-dados --para ../a-minha-copia
```

O programa recusa escrever uma cópia privada dentro deste repositório.

## O que vai na pasta dos dados

Só o `config.json` é obrigatório.

| Ficheiro | Para que serve |
| --- | --- |
| `config.json` | As definições da cópia, em baixo. |
| `cartas.json` | A lista Ídolos com o nome do ficheiro de imagem em `file`: `{"1": {"name": "…", "club": "…", "file": "1.jpg"}}`. Uma carta sem `file` aparece desenhada, com número e cores. |
| `nomes.json` | Os nomes do Mundial, 20 por seleção e pela ordem dos números: `{"POR": ["Emblema", "…"]}`. |
| `biblioteca.json` | A biblioteca de coleções desta cópia, em vez da pública. Serve para experimentar um catálogo completo que ainda não se pode publicar. |
| `catalogos/` | Listas completas desta cópia, com o mesmo nome das públicas (`cat_….json`) e, se for o caso, com nomes. Têm de corresponder à entrada da biblioteca. |
| `imagens.json` | Que álbuns têm fotografias e que coleções têm capa: `{"albums": {"cat_…": "2027-01-01"}, "covers": {"lib_…": "lib_….jpg"}}`. |
| `ingles.json` | Traduções extra para os textos que só existem nesses dados. |
| `novidades.json` | Novidades que só são verdade nessa cópia, por exemplo quantas fotografias traz. Aparecem a seguir às da app, em **Comunidade › Novidades da app**: `[{"id": "…", "date": "2027-01-01", "label": "Álbuns", "title": "…", "body": "…"}]`, com `label_en`, `title_en` e `body_en` para o inglês. |
| `ficheiros/` | Tudo o que se junta ao lado da página, por exemplo `assets/idolos-fronts/1.jpg` e `assets/wc26-bundles/POR.json` ([formato](MUNDIAL-IMAGES.md)). O Mundial só pede fotografias quando a pasta `assets/wc26-bundles/` existe aqui. As dos álbuns da biblioteca ficam em `assets/catalogos/<álbum>/<versão>/<secção>.json` e as capas em `assets/capas/`. |

## `config.json`

```json
{ "storeKey": "o-meu-album", "sync": false, "language": "auto", "photos": true }
```

| Campo | Valores |
| --- | --- |
| `storeKey` | O nome com que o álbum Ídolos fica guardado no telemóvel. **Nunca o mudes numa cópia já em uso:** o álbum pareceria vazio. |
| `sync` | `true` liga a partilha que se atualiza sozinha. Precisa do [servidor opcional](ARCHITECTURE.md). |
| `language` | `auto` segue o telemóvel; `pt` ou `en` fixam a língua inicial. Cada pessoa pode mudar no botão. |
| `photos` | `false` esconde as fotografias próprias das cartas. |

As cartas que faltam mostram a imagem esbatida e sem cor; as que tens aparecem a cores. O percurso [`43-copia-privada`](../tests/navegador/43-copia-privada.mjs) confirma tudo isto com nomes e imagens inventados.

**Imagens e nomes têm donos.** Ter os ficheiros não é ter autorização para os distribuir. Não publiques uma cópia com material de terceiros sem autorização escrita.
