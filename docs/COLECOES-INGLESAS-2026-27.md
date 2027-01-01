# Coleções inglesas 2026/27: Premier League e EFL

**Data:** 31 de dezembro de 2026 · **Estado nessa data:** em preparação, sem botão para adicionar. **Desde a versão 3.4 as duas estão prontas para colecionar:** ver [Coleções 2027](COLECOES-2027.md).

## O que está confirmado

| | Topps Premier League 2026/27 | Panini EFL 2026/27 |
| --- | --- | --- |
| Produto | Cromos, coleção oficial | Cromos, coleção oficial |
| Total da caderneta | 563 | 772 (Panini) |
| Listas comparadas | Duas listas de colecionadores | Duas listas de colecionadores |
| Códigos iguais nas duas | 563 de 563 | 770 de 772; os outros dois ficaram resolvidos, em baixo |
| Nomes diferentes | 5, todos erros de escrita | 3, todos erros de escrita |
| Conferida com a caderneta | Não | Não |

As listas com os nomes não estão neste repositório: falta confirmar se podem ser publicadas.

## EFL: porque aparecem três totais

| Parte | Cromos |
| --- | ---: |
| Números 1 a 676 | 676 |
| League Two: um emblema por clube | 24 |
| League Two: cromos duplos | 72 |
| **Caderneta** | **772** |
| Exclusivos da revista Strike-It (`SI01` a `SI12`) | 12 |
| Edições limitadas | 4 |
| **Listas de colecionadores** | **788** |
| Anúncio da EFL | 789 |

Falta explicar um cromo entre 788 e 789. As quatro edições limitadas ficam de fora, porque as duas listas lhes dão códigos diferentes. Juntam-se depois, numa revisão nova, sem mexer nas quantidades.

## Cromos duplos da League Two

Cada cromo serve dois clubes e tem duas metades, por exemplo `678a` e `746a`. Na app é **um só cromo**, com o código `678a-746a`:

- escrever qualquer das metades encontra-o;
- conta uma vez, e tem uma só quantidade para trocas e cópias;
- duas metades iguais em cromos diferentes são recusadas;
- uma atualização da lista não pode mudar o significado de uma metade.

Uma das listas repetia `694b` e `751a`, e não tinha `695b` nem `715a`. A outra tem os 72 pares sem repetições, com os mesmos jogadores. Ficou `694b-715a` e `695b-699a`.

No ficheiro do catálogo, as metades vão no campo opcional `aliases`:

```json
{ "code": "678a-746a", "aliases": ["678a", "746a"], "section": "duplos", "name": "…", "club": "…" }
```

## Fotografias

Não há fotografias autorizadas de nenhuma das duas. A app mostra o número desenhado: apagado quando falta, com cor quando o tens. Cada pessoa pode juntar a fotografia do seu próprio cromo. Não se usam caras inventadas nem imagens de outra época.

## O que falta para as abrir a todos

1. Conferir os códigos com uma caderneta de cada coleção, e ver como vem impresso um cromo duplo.
2. Confirmar que as listas de nomes podem ser publicadas.
3. Ter imagens com autorização, ou decidir sair só com números.
4. Experimentar num iPhone e num Android.

## Fontes

- [Topps: cromos da Premier League](https://uk.topps.com/pages/topps-premier-league-stickers)
- [EFL: anúncio da coleção](https://www.efl.com/news/2026/november/18/get-stuck-in--efl-s-official-panini-sticker-collection-returns-for-2026-27/)
- [Panini UK: folha do produto EFL](https://panini-clickdistribution.co.uk/products/efl-2026-27-sticker-collection)
