# Verificação da publicação

**Data:** 30 de dezembro de 2026 · Europe/Lisbon  
**Versão da apresentação verificada:** [`c56a74b`](https://github.com/joaobranquinho81/idolos-album/commit/c56a74bcce1147d13393de2bd8c056b56970e48b)  
**Correções da app:** [`5de1f1c`](https://github.com/joaobranquinho81/idolos-album/commit/5de1f1c67277aa3e2ad92d1dfedc90b450056647)

[Apresentação pública](https://joaobranquinho81.github.io/idolos-album/) · [Abrir a app](https://joaobranquinho81.github.io/idolos-album/app/) · [Voltar ao projeto](../README.md)

## Publicação

O GitHub Pages foi ativado a partir de `main`, na raiz do repositório, com HTTPS. A [publicação da apresentação](https://github.com/joaobranquinho81/idolos-album/actions/runs/52832182743) terminou com sucesso. A descrição, o endereço do site e os tópicos `javascript`, `local-first`, `pwa` e `qr-code` foram guardados e confirmados no repositório.

Foram obtidas respostas HTTP 200 para 12 recursos: apresentação, app, CSS, JavaScript da apresentação, três capturas, CSV, JSON, service worker, manifesto e ícone de 192 px. Os bytes publicados correspondiam aos ficheiros locais verificados.

## Percursos executados no site público

Foi usada uma sessão de teste no Chrome da nuvem, com uma coleção inicialmente vazia. A janela observada tinha 1363 × 936 píxeis CSS. Não foi um teste num telemóvel físico.

| Percurso | Resultado observado |
| --- | --- |
| Abrir a app | Coleção vazia, 314 códigos e partilha familiar indisponível nesta edição. |
| Escrever `5 10 26x2` | Pré-visualização de quatro exemplares; gravação de três códigos distintos, quatro exemplares e uma repetida. |
| Recarregar a página | Quantidades preservadas. |
| Consultar `5 26 77` em **Preciso desta?** | 5 existente, 26 existente com uma repetida e 77 em falta. |
| Mostrar o QR da coleção | Código SVG gerado e visível. |
| Dar 26 e receber 77 | Pré-visualização correta; confirmação só disponível depois de marcar ambas as cartas; inventário atualizado para quatro códigos e quatro exemplares. |
| Consultar a cópia em texto | Códigos e quantidades correspondiam ao inventário observado. |
| Desfazer a troca e a adição de teste | Inventário regressou à coleção vazia inicial. |
| Apresentação em português e inglês | Conteúdo e rótulos mudaram; o botão inglês atualizou também o título e o endereço para `?lang=en`. |
| Navegação, perguntas e botão principal | Âncoras funcionaram; a resposta sobre partilha familiar abriu; **Abrir o meu álbum** levou à app. |
| Apresentação no ecrã observado | Hero e galeria inspecionados; quatro imagens carregadas; sem transbordo horizontal do documento. |

Não foi enviada nenhuma mensagem nem partilhada qualquer coleção durante os testes.

## Verificações locais

`node tests/service-worker.cjs` passou os sete grupos de verificação: sintaxe e, para três âmbitos distintos, preservação das caches existentes e não interceção de pedidos externos, pedidos à API ou pedidos POST. São testes com APIs de navegador simuladas em memória, sem rede.

O teste foi também executado com o service worker anterior, apenas em memória. Detetou a eliminação indevida da cache de outro projeto, demonstrando que cobre a regressão corrigida.

A sintaxe de `assets/site.js`, as ligações locais da documentação e a consistência CSV/JSON foram verificadas. A lista contém 314 códigos distintos: 252 numerados, 13 especiais, 36 Power e 13 autógrafos.

## Limites desta verificação

- Não foram executados testes em Safari de iPhone ou Chrome de Android físicos, nem um teste interativo a 390 × 844 píxeis CSS. As regras responsivas foram revistas no código; a inspeção visual executada foi em desktop.
- Não foi repetida a abertura com a rede realmente desligada. O teste em memória do service worker não substitui esse percurso.
- A leitura de fotografias, a precisão do OCR e a descodificação de uma imagem QR não foram testadas de ponta a ponta neste passe. A geração do QR foi testada.
- A cópia em texto foi observada; a reposição completa de uma cópia não foi exercitada neste passe.
- As contagens e a igualdade dos ficheiros de dados foram verificadas. Isso não constitui validação independente dos nomes e clubes contra uma fonte oficial.

O navegador Playwright local não estava instalado e a transferência do runtime oficial foi bloqueada por HTTP 403. Por isso, os percursos acima foram verificados no navegador da nuvem disponível, sem apresentar o trabalho como certificação de dispositivos.
