# Verificação da versão 3.0

Registo histórico: os resultados da versão atual estão em [PROGRESS.md](../PROGRESS.md).

**Data:** 31 de dezembro de 2026 · app `20261231-v12`  
**SHA-256 de `app/index.html`:** `48f6a5254a7aeca84a75b3de770f4fe1457ebf11f812dee309eaecb52364ee38`

[Voltar ao projeto](../README.md) · [Versão 2.0](VERIFICATION.md)

## Resultados

| Verificação | Resultado |
| --- | --- |
| `python3 construir.py --verificar` | `app/` corresponde a `src/`. |
| Partes da app testadas sem navegador (`test:regressao`, `test:novidades`) | Todas passaram: 22 ficheiros. |
| Modo sem internet (`tests/service-worker.cjs`) | Passou. |
| Percursos no Chromium, edição pública | 42 passaram. Os 2 de partilha (16 e 32) não se aplicam a esta edição. |
| Percursos numa cópia com a partilha ligada e uma base de dados simulada | 44 passaram. |

O percurso 18 lê uma fotografia real do verso de uma carta, que não está no repositório. Sem ela, o próprio teste avisa e não verifica a leitura.

## Atualizar sem perder nada

Ensaio com uma página https, o modo sem internet verdadeiro e uma coleção inventada: abrir na versão 2.0, passar à 3.0, cortar a rede e voltar à 2.0.

- Os dados guardados ficaram iguais, letra por letra, e as quantidades também.
- Sem internet, a versão nova abriu com a coleção completa.
- Ao voltar atrás, a versão antiga abriu com tudo, incluindo o que se juntou na nova.

Numa cópia com imagens próprias, 313 imagens continuaram no telemóvel e nenhuma foi pedida outra vez.

## Fotografias e cópia completa

- Dois perfis de navegador diferentes: num, tirar fotografias e guardar tudo; no outro, vazio, repor. As fotografias ficaram iguais byte a byte.
- 252 fotografias deram um ficheiro de 28 MB, reposto por completo.
- Recusados sem mudar nada: ficheiro cortado, imagem que não é imagem, imagem cortada, código que não existe, coleção que não está no ficheiro, texto escondido.
- Falta de espaço para as fotografias, ou só para as quantidades: nada mudou.
- Página que morre entre gravar as fotografias e gravar as quantidades: ao abrir outra vez, está tudo como antes. Retirando a proteção, o teste falha, por isso verifica mesmo.

## Mudanças em testes que já existiam

Nenhuma verificação ficou mais fraca.

- **39** esperava o álbum em português quando se escolhia inglês. Agora toda a app muda, e o teste espera inglês.
- **33 e 35** esperam pelo fim da gravação em vez de um tempo fixo. As verificações são as mesmas.
- Alguns testes sem navegador carregam mais uma peça da app, que têm de conhecer.

## O que não foi verificado

- **Telemóveis físicos.** Nem Safari num iPhone, nem Chrome num Android. Os ecrãs foram simulados no Chromium.
- A leitura por fotografia em geral. O teste usa uma só fotografia.
- Os nomes e clubes da lista Ídolos contra uma fonte oficial.
- Catálogos completos dos três lançamentos em espera na biblioteca: por isso ainda não se podem juntar.
- O uso por muita gente ao mesmo tempo. Esta edição não tem servidor, e não foi feito nenhum teste de carga.
