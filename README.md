# Álbum Ídolos 2026-27

Para saber que cartas tens, quais te faltam e o que podes trocar. No telemóvel, sem conta e sem anúncios.

> **Projeto de fãs, não oficial.** Sem ligação à Panini, à Liga Portugal, ao Sindicato dos Jogadores, a clubes ou a jogadores. Não inclui imagens das cartas, fotografias, emblemas nem logótipos: cada carta é desenhada pelo número, com o nome do jogador e as cores do clube.

<p>
  <img src="imagens/03-cartas.png" width="32%" alt="Cartas com número, nome e cores do clube">
  <img src="imagens/02-escrever.png" width="32%" alt="Escrever números e ver o que é novo ou repetido">
  <img src="imagens/04-preciso.png" width="32%" alt="Preciso desta?">
</p>

## O que faz

- **Escreves os números** (`5 10 26x2`) e vês logo o que é novo e o que já tens.
- **Tocas numa carta** para juntar uma. Tocas no − para tirar.
- **"Preciso desta?"** Escreves os números que te oferecem e sabes a resposta antes de trocar.
- **Trocas cara a cara:** lês o código QR do outro telemóvel e vês o que cada um pode dar e receber.
- **A família acompanha** a coleção por um link que só dá para ver.
- **Funciona sem internet** depois da primeira visita. O álbum fica guardado no telemóvel.

## A lista de cartas

As 314 cartas estão em [`dados/idolos-2026-27.csv`](dados/idolos-2026-27.csv) e em [`JSON`](dados/idolos-2026-27.json), com código, nome, clube e tipo.

| Tipo | Códigos | Cartas |
|---|---|---|
| Numeradas | 1 a 252 | 252 |
| Especiais | F1, S1 a S9, BV1 a BV3 | 13 |
| Power | 1P a 18P, 208P a 225P | 36 |
| Autógrafos | AU-1 a AU-13 | 13 |

Encontraste um nome ou número errado? Abre uma *issue* com o código da carta.

## Experimentar

A app é a pasta `app/`: ficheiros simples, sem nada para compilar.

```
cd app
python3 -m http.server 8000
```

Depois abre `http://localhost:8000`. Serve qualquer alojamento de páginas estáticas com https.

A partilha com a família é a única parte que precisa de servidor: `app/_worker.js`, feito para Cloudflare Pages, com uma base D1 ligada com o nome `DB` e a tabela de `servidor/esquema.sql`. Guarda só códigos e quantidades. Sem isso, o resto funciona na mesma.

## Licença

Código com licença [MIT](LICENSE). A licença não abrange o nome "Ídolos", a marca Panini, nem nomes de clubes e jogadores, que pertencem aos respetivos titulares.

### Componentes de outros autores

tesseract.js (Apache-2.0), jsQR (Apache-2.0) e qrcode-generator (MIT). As licenças estão junto dos ficheiros.

---

**In English:** a free, unofficial phone album for the Ídolos 2026-27 football card collection (Portugal). Type the numbers to see what is new and what is a double, check "do I need this one?", and swap face to face by scanning a QR code. The full 314-card checklist is in `dados/`. No card images, photos, crests or logos are included.
