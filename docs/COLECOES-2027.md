# Coleções 2027: todas as coleções do Reino Unido e de Portugal

**Fontes consultadas até:** 1 de janeiro de 2027 · **App:** `20270101-v15`

A biblioteca mostra 96 coleções de cromos e cartas vendidas no Reino Unido ou em Portugal. Todas se procuram da mesma maneira e têm o mesmo cartão. As que têm a lista completa juntam-se logo, mesmo sem fotografias.

## Contas certas

| | Quantas |
| --- | ---: |
| Registos vistos em lojas, editoras e catálogos | 1 475 |
| Fora do âmbito: jogos de cartas e coleções sem edição no Reino Unido ou em Portugal | 1 253 |
| À espera de prova de venda num dos dois países | 64 |
| Aprovados, depois de juntar caixas, latas e saquetas à sua coleção | 158 |
| **Coleções na biblioteca** | **96** |
| Prontas para colecionar: 2 já incluídas e 7 listas novas | 9 |
| À espera da lista completa | 87 |
| Com fotografias na edição pública | 0 |

## Prontas para colecionar

| Coleção | País | Códigos | Prova |
| --- | --- | ---: | --- |
| Ídolos 2026–27 | Portugal | 314 | Já incluída |
| Mundial 2026 | Os dois | 980 | Já incluída |
| FIFA 365 2027, cromos | Os dois | 496 + 5 | Quatro listas iguais; os 5 Momentum, duas |
| Futebol 2025/26 | Portugal | 486 + 11 | Total da Panini Portugal e três listas |
| Ídolos 2025–26 | Portugal | 252 + 44 | Três listas iguais |
| FIFA 365 2026 | Portugal | 524 | Duas listas portuguesas iguais |
| Topps Premier League 2026/27 | Reino Unido | 563 | Total da Topps e duas listas |
| Women's Super League 2026/27 | Reino Unido | 545 | Total da Panini UK e duas listas |
| Women's EURO 2025 | Reino Unido | 308 | Total da Topps e duas listas |

Nesta edição, as sete listas novas têm códigos e secções, sem nomes de jogadores.

Duas listas iguais podem ter a mesma origem. Nenhuma foi ainda comparada com uma caderneta na mão.

### Porque estas ainda esperam

- **Panini EFL 2026/27:** a EFL fala em 789 cromos e as listas somam 788. Falta explicar um.
- **Futebol 2024/25:** duas listas têm 528 códigos e a editora indica 477.
- **FIFA 365 2027 Adrenalyn XL:** as listas encontradas têm 785 e 829 códigos.
- **The Red Devils 2026/27:** sai a 27 de janeiro de 2027.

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
| `src/dados/catalogos/` | Uma lista completa por ficheiro. Só é pedida quando alguém toca em **Adicionar** |

A app confirma cada lista com a sua entrada antes de mostrar a revisão. Uma lista que falta, falha ou não corresponde não muda nada. Sem internet ficam as últimas listas boas.

**Juntar uma coleção nova:** põe a lista em `catalogos/`, muda a entrada para `ready` com `file`, `id` e `revision`, e corre `construir.py`. Uma correção aumenta `revision` e mantém o `id`.

## Fotografias

A edição pública não leva imagens de cromos, porque não há autorização das editoras. Uma [cópia privada](COPIA-PRIVADA.md) pode juntá-las: em falta aparecem esbatidas, as que tens aparecem a cores.

O resultado de cada prova está em [PROGRESS.md](../PROGRESS.md).
