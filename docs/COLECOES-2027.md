# Coleções 2027: todas as coleções do Reino Unido e de Portugal

**Fontes consultadas até:** 1 de janeiro de 2027 · **App:** `20270101-v21`

A biblioteca mostra 96 coleções de cromos e cartas vendidas no Reino Unido ou em Portugal. Todas se procuram da mesma maneira e têm o mesmo cartão. As que têm a **lista principal confirmada** juntam-se logo, mesmo sem fotografias e mesmo que falte confirmar algum extra.

## Contas certas

| | Quantas |
| --- | ---: |
| Registos vistos em lojas, editoras e catálogos | 1 475 |
| Fora do âmbito: jogos de cartas e coleções sem edição no Reino Unido ou em Portugal | 1 253 |
| À espera de prova de venda num dos dois países | 62 |
| Aprovados, depois de juntar caixas, latas e saquetas à sua coleção | 160 |
| **Coleções na biblioteca** | **96** |
| Prontas para colecionar: 2 já incluídas e 37 listas | 39 |
| À espera da lista principal | 57 |
| Com fotografias na edição pública | 0 |

## Quando é que uma coleção fica pronta

A regra está em [`ferramentas/listas.mjs`](../ferramentas/listas.mjs) e é igual para todas, antigas e novas. Os números da coleção principal têm de estar todos, sem falhas, e de ter uma destas provas:

1. a lista da própria editora;
2. duas listas de sítios diferentes com exatamente os mesmos códigos;
3. uma lista completa com o total que a editora indica.

Os extras (limitadas, autógrafos, atualizações) contam à parte. Cada um só entra quando duas listas concordam no código e no nome, ou quando a editora indica quantos são. Os outros aparecem nos detalhes como **Ainda por confirmar** e não prendem a coleção principal. Um código em falta nunca é preenchido.

Quando os extras se confirmam, a lista sobe de revisão. Quem já tem o álbum vê **Rever atualização**: as quantidades, os repetidos e as reservas ficam iguais.

```bash
node ferramentas/listas.mjs listas.json    # diz quais passam, com que prova, e o que falta
```

## Prontas para colecionar

Além destas, a app já inclui Ídolos 2026–27 (314 códigos) e Mundial 2026 (980).

| Coleção | País | Principal + extras | Prova | Ainda por confirmar |
| --- | --- | ---: | --- | --- |
| Bluey: Funny Yummy | Os dois | 192 | Listas iguais | — |
| Dragon Ball Daima | Portugal | 207 + 7 | Listas iguais | Edições limitadas; Versões especiais |
| England Lionesses 2025 | Reino Unido | 160 | Listas iguais | — |
| FIFA 365 2025/26 Adrenalyn XL | Reino Unido | 452 + 1 | Listas iguais | Road to FIFA World Cup 26, 37 a 63 (27); Rising Star, Club 99 e Star Signing (78); Excellence e Momentum (62); Edições limitadas (208); XXL e Platinum (52); Autógrafos (33) |
| FIFA 365 2026 | Portugal | 524 | Listas iguais | — |
| FIFA 365 2027 | Os dois | 496 + 5 | Listas iguais | — |
| FIFA 365 2027 Adrenalyn XL | Os dois | 477 + 349 | Listas iguais | Momentum (7); Edições limitadas |
| FIFA World Cup 2026 Adrenalyn XL | Os dois | 630 + 314 | Listas iguais | Dream Ball Legends com autógrafo (24); XXL Hologram (3) |
| Formula 1 Turbo Attax 2026 | Reino Unido | 353 + 70 | Listas iguais | — |
| Futebol 2023/24 | Portugal | 477 | Listas iguais | Atualizações (bis) (38); Premium (10) |
| Futebol 2024/25 | Portugal | 486 + 42 | Listas iguais | — |
| Futebol 2025/26 | Portugal | 486 + 11 | Listas iguais | — |
| Harry Potter Always | Os dois | 210 + 46 | Listas iguais | Versões F (49); Edições limitadas (4) |
| Hello Kitty & Friends: Fun Together | Os dois | 209 + 6 | Listas iguais | Cartas F (9); Edições limitadas (3) |
| Hello Kitty & Friends: Photo Album | Reino Unido | 216 | Uma lista e o total da editora | — |
| Inside Out 2 | Reino Unido | 192 | Uma lista e o total da editora | — |
| Marvel Avengers: Doomsday | Reino Unido | 192 + 50 | Uma lista e o total da editora | Postais de edição limitada |
| Match Attax Extra UCC 2025/26 | Reino Unido | 319 + 89 | Listas iguais | Edições limitadas (5); Relíquias e autógrafos (39); Outras cartas especiais |
| Match Attax UCC 2025/26 | Reino Unido | 468 + 269 | Listas iguais | Cartas da revista (4) |
| Match Attax UCC 2026/27 | Reino Unido | 491 + 67 | Listas iguais | Carta de tática (1) |
| One Piece: The Great Age of Pirates | Reino Unido | 250 | Uma lista e o total da editora | Cartas douradas G (25); Cartas pretas B (5) |
| Panini Ballers 2026 | Reino Unido | 158 | Uma lista e o total da editora | Edições limitadas (15) |
| Panini EFL 2026/27 | Reino Unido | 772 + 12 | Listas iguais | Um cromo que a editora conta e nenhuma lista mostra (1); Edições limitadas (4) |
| Panini's Football: EFL 2025/26 | Reino Unido | 200 | Uma lista e o total da editora | Inserts (150); Autógrafos (180); Platinum Parola, Rewind e outras (100) |
| Paw Patrol: Search & Rescue | Reino Unido | 184 | Uma lista e o total da editora | — |
| Stitch & Angel: Stick With Us! | Os dois | 192 | Listas iguais | — |
| Stitch: Amazing Worlds | Reino Unido | 108 | Uma lista e o total da editora | Edições limitadas (6) |
| Stitch: Good Vibes | Reino Unido | 209 | Uma lista e o total da editora | Edições limitadas (9) |
| Stranger Things: The Hawkins Legends | Reino Unido | 198 | Uma lista e o total da editora | Edições limitadas (10) |
| Topps Premier League 2026/27 | Reino Unido | 563 | Listas iguais | — |
| Toy Story 5 | Reino Unido | 192 | Uma lista e o total da editora | — |
| Women's EURO 2025 | Reino Unido | 308 | Listas iguais | — |
| Women's Super League 2024/25 | Reino Unido | 397 | Uma lista e o total da editora | — |
| Women's Super League 2025/26 | Reino Unido | 511 | Listas iguais | — |
| Women's Super League 2026/27 | Reino Unido | 545 | Listas iguais | — |
| Zootropolis 2 | Reino Unido | 204 | Uma lista e o total da editora | — |
| Ídolos 2025-26 | Portugal | 252 + 44 | Listas iguais | — |

Nesta edição, as listas têm códigos e secções, sem nomes. Duas listas iguais podem ter a mesma origem. Nenhuma foi ainda comparada com uma caderneta na mão.

### Mundial 2026 Adrenalyn XL

- **Principal:** 1 a 630, com os mesmos códigos em cinco listas. A Panini UK também indica 630.
- **Reino Unido e Portugal:** a coleção principal é a mesma. A edição nórdica (631 a 648) vende-se na Escandinávia e ficou de fora.
- **À parte:** Upgrade Edition (U01 a U48), Final Teams Set (FTS01 a FTS80 e 2 limitadas), Dream Ball Legends (DB01 a DB24), Momentum (M1 a M4), limitadas, Premium, Premium Gold e XXL.
- **PDF oficial da Panini UK:** o servidor recusou a leitura automática. Falta comparar com ele.

### Porque as outras ainda esperam

- **Disney Stitch 2024:** a editora indica 192 cromos e a única lista tem 186.
- **EFL 2025/26, cromos:** a única lista mostra metades de cromos duplos sem dizer quais ficam juntas.
- **Asterix, PDC Top Flight 2027 e Hello Kitty 50:** há uma só lista e a editora não indica o total.
- **The Red Devils 2026/27:** sai a 27 de janeiro de 2027.
- **As restantes:** ainda não apareceu uma lista completa com os códigos impressos.

## Como se evitam repetições

- **Coleções.** Cada uma tem um identificador fixo. Cromos e Adrenalyn são coleções diferentes; uma caixa ou uma lata não é. `construir.py` recusa dois identificadores ou dois álbuns iguais.
- **Registos já vistos.** [`ferramentas/registo.json`](../ferramentas/registo.json) guarda a chave, a impressão digital e a decisão de cada um. Ler outra vez as mesmas fontes não acrescenta nada.
- **Avisos.** Cada passo de uma coleção (anunciada, lançada, pronta) avisa uma só vez. Mudar um preço, uma data ou um texto não avisa.
- **Juntar.** Dois toques, dois separadores abertos ou uma cópia reposta duas vezes dão sempre um só álbum, com as mesmas quantidades.

```bash
node ferramentas/registo.mjs observacoes.json            # mostra o que é novo
node ferramentas/registo.mjs observacoes.json --gravar   # e guarda-o
```

Um registo novo fica sempre por decidir. Nenhum programa aprova coleções.

## Como está feito

| Local | O que tem |
| --- | --- |
| `src/dados/biblioteca.json` | As 12 coleções que vêm com a página e funcionam sempre |
| `src/dados/diretorio.json` | As outras 84. A app pede-as em páginas de 60 ao abrir a biblioteca |
| `src/dados/catalogos/` | Uma lista por ficheiro. Só é pedida quando alguém toca em **Adicionar** |

A app confirma cada lista com a sua entrada antes de mostrar a revisão. Uma lista que falta, falha ou não corresponde não muda nada. Sem internet ficam as últimas listas boas.

**Juntar uma coleção nova:** passa as listas encontradas por `listas.mjs`, põe o resultado em `catalogos/`, muda a entrada para `ready` com `file`, `id`, `revision`, a prova (`evidence`) e o que falta (`waiting`), e corre `construir.py`. Uma correção aumenta `revision` e mantém o `id`.

## Fotografias

A edição pública não leva imagens de cromos, porque não há autorização das editoras. Uma [cópia privada](COPIA-PRIVADA.md) pode juntá-las: em falta aparecem esbatidas, as que tens aparecem a cores.

O resultado de cada prova está em [PROGRESS.md](../PROGRESS.md).
