# Verificação da versão 2.0

Este é o registo histórico da versão publicada. O candidato do ramo de revisão tem [resultados e limites próprios](PR-V2-VERIFICATION.md).

**Data:** 31 de dezembro de 2026  
**Versão verificada:** [`6daf770`](https://github.com/joaobranquinho81/idolos-album/commit/6daf770) · app `20261231-v6`

[Apresentação](https://joaobranquinho81.github.io/idolos-album/) · [Abrir a app](https://joaobranquinho81.github.io/idolos-album/app/) · [Voltar ao projeto](../README.md)

## Percursos automáticos

São 36 percursos no Chromium, em ecrãs com tamanho de telemóvel e com coleções de exemplo.

| Onde correram | Resultado |
| --- | --- |
| App publicada | 34 passaram, incluindo a leitura de uma fotografia real do verso de uma carta (que não está no repositório). |
| Partilha familiar | Os outros 2 passaram numa cópia com a partilha ligada e uma base de dados simulada em memória. A app publicada não tem partilha. |
| Modo sem internet | `node tests/service-worker.cjs`: 7 verificações passaram. |

Sem a fotografia, o percurso da leitura é saltado e o próprio teste avisa.

O que os percursos cobrem: juntar e tirar cartas, escrever números, gravações que falham, dois separadores abertos, dados danificados, sair logo a seguir a um toque, trocas completas entre dois telemóveis por QR, coleções separadas, cópia completa e reposição, procura por nome, cartas prometidas e ecrãs de 320 a 412 píxeis de largura.

## No site público

| Verificação | Resultado |
| --- | --- |
| Ficheiros | 11 ficheiros publicados iguais, byte a byte, aos do repositório. |
| Abrir a app pela apresentação | 314 cartas, sem erros e sem pedidos a outros sites. |
| Juntar cartas, cortar a rede e recarregar | A coleção abriu com as mesmas quantidades, e a lista de coleções também. |
| Apresentação a 360, 390, 768 e 1280 píxeis, em português e inglês | Sem nada fora do ecrã, todas as imagens carregadas. |

## Passar da versão 1.0 para a 2.0

Um álbum de exemplo criado na versão 1.0 foi aberto na 2.0 no mesmo endereço local: os dados guardados ficaram exatamente iguais e o total também.

## O que não foi verificado

- Telemóveis físicos: nem Safari num iPhone, nem Chrome num Android. Os ecrãs foram simulados.
- A precisão da leitura por fotografia em geral. O teste usa uma só fotografia; confirma sempre os números.
- Os nomes e clubes da lista Ídolos contra uma fonte oficial. As contagens foram verificadas: 252 numeradas, 13 especiais, 36 Power e 13 autógrafos.
