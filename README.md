# Coleções 2027

**Todas as tuas coleções no telemóvel. A próxima troca à vista.** Em português e em inglês.

Uma app gratuita para colecionadores: regista o que tens, vê o que te falta e combina trocas cara a cara com um código QR. Sem conta, sem anúncios e sem instalar nada de uma loja. Inclui a coleção portuguesa Ídolos 2026–27, o Mundial 2026 e uma biblioteca com 96 coleções de Portugal e do Reino Unido, e podes criar as tuas.

**[Abrir a app →](https://joaobranquinho81.github.io/idolos-album/app/)** · [Conhecer o projeto](https://joaobranquinho81.github.io/idolos-album/) · [Guia de utilização](docs/USAGE.md) · [Colaborar com marcas](#colaborar-com-marcas) · [English](#in-english)

> **Projeto independente, não oficial.** Sem ligação à Panini, à FIFA, à Liga Portugal, ao Sindicato dos Jogadores, a clubes ou a jogadores. A versão pública usa números, nomes e cores; não distribui imagens das cartas, fotografias, emblemas ou logótipos oficiais.

<p>
  <img src="imagens/01-album.png" width="24%" alt="Abertura da app: 91 de 314 cartas, as últimas em leque e a estante com os álbuns">
  <img src="imagens/05-trocar.png" width="24%" alt="Modo de troca: repetidas a destacar, com duas cartas a dar e duas a receber">
  <img src="imagens/10-biblioteca.png" width="24%" alt="Biblioteca com 96 coleções, por país e por ano">
  <img src="imagens/09-copia.png" width="24%" alt="Cópia de segurança de todas as coleções num ficheiro">
</p>

*Ecrãs de demonstração. Cada pessoa começa com a sua própria coleção vazia.*

## O que foi conseguido

O objetivo é simples: **ser a melhor app gratuita para quem coleciona e troca cartas e cromos.** Em vez de o prometer, mostramos o que já faz e como o confirmar.

| Resultado | Como se confirma |
| --- | --- |
| **Várias coleções na mesma app**, sem misturar nada: Ídolos 2026–27 (314 cartas), Mundial 2026 (980 cromos) e as que cada pessoa criar. | Toca no título da app. |
| **Troca completa entre dois telemóveis só com códigos QR**, com lista de entrega antes de confirmar. | [Guia: combinar uma troca](docs/USAGE.md#combinar-uma-troca) |
| **Um toque junta uma carta**, e o toque fica guardado mesmo que se feche a página logo a seguir. | Teste [`36-sair-logo`](tests/navegador/36-sair-logo.mjs) |
| **Cópia completa num ficheiro**, com as tuas fotografias, pré-visualização, reposição exata noutro telemóvel e forma de voltar atrás. Um ficheiro estragado é recusado sem mexer no álbum. | Testes [`33-copia-completa`](tests/navegador/33-copia-completa.mjs) e [`42-copia-com-fotografias`](tests/navegador/42-copia-com-fotografias.mjs) |
| **Toda a app em português e inglês**, sem textos esquecidos. | Testes [`40-ingles`](tests/navegador/40-ingles.mjs) e [`ingles.cjs`](tests/novidades/ingles.cjs) |
| **Um plano para acabar o álbum:** o que falta, as repetidas livres e as secções mais perto do fim. | Teste [`37-concluir`](tests/navegador/37-concluir.mjs) |
| **Privacidade por construção:** a coleção fica no telemóvel. Sem contas, sem publicidade e sem ferramentas de análise. | O código está todo aqui. |
| **Funciona sem internet** depois da primeira visita. | [Registo de verificação](docs/VERIFICATION-3.0.md) |
| **96 coleções do Reino Unido e de Portugal para procurar**, 39 já prontas para colecionar. | [Coleções 2027](docs/COLECOES-2027.md) |
| **56 percursos automáticos** no navegador, além do teste do modo sem internet. | [`tests/`](tests/) |
| **Sem custos de servidor** nesta edição: são só ficheiros estáticos. | [Arquitetura](docs/ARCHITECTURE.md) |

Os limites também estão escritos: a [verificação](docs/VERIFICATION-3.0.md) diz o que ainda não foi testado em telemóveis físicos.

## Começar em três passos

1. **Junta as tuas cartas.** Escreve `5 10 26x2` e toca em **Juntar**: uma carta 5, uma 10 e duas 26. Também podes tocar nas cartas da grelha.
2. **Confirma o que te falta.** Em **Preciso?**, escreve os números que te estão a oferecer ou o nome de um jogador.
3. **Faz a troca.** Em **Trocar**, toca nas repetidas que dás e nas cartas que recebes, ou lê o QR da outra pessoa.

## O que podes fazer

| Ferramenta | Para que serve |
| --- | --- |
| Várias coleções | Mudar de coleção no título, ou juntar outra com um nome e um total. Cada uma tem o seu álbum, histórico e trocas. |
| Introdução por números | Registar várias cartas de uma vez: `26x2`, `10-15`, `S3 AU-2`, ou `POR 5 10` no Mundial. |
| Grelha de cartas | Juntar com um toque, tirar com **−**, ver a carta em grande deixando o dedo em cima. |
| Procurar pelo nome | Encontrar as cartas de um jogador, com ou sem acentos. Procurar nunca junta cartas. Só no Ídolos. |
| Trocas por QR ou texto | Destacar as repetidas, comparar listas, rever e confirmar. Um autógrafo só é proposto por outro autógrafo. |
| Prometidas | Guardar uma repetida para alguém. Sai da lista de trocas até ser entregue. |
| Concluir este álbum | Ver o que falta, por secção, e copiar a lista para pedir. |
| Biblioteca de coleções | Ver 96 coleções por ano e por país, procurar, e juntar as que têm a lista principal confirmada. Consultar nunca junta uma coleção. |
| Comunidade | Encontros de trocas verificados, com calendário e favoritos guardados no telemóvel. |
| Entre amigos | Nas cópias com partilha: uma tabela do álbum com quem te deu o link, as trocas possíveis e uma proposta para enviar. |
| As tuas fotografias | Pôr a tua fotografia em cada carta. Fica só no telemóvel e vai na cópia completa. |
| Cópias de segurança | Todas as coleções num ficheiro, ou uma só numa mensagem de texto. |
| Histórico | Consultar e desfazer movimentos. |
| Leitura por fotografia | Propor números a partir do verso das cartas Ídolos, no próprio telemóvel. Confirmas sempre antes de adicionar. |
| Acesso sem internet | Reabrir o álbum depois da primeira visita completa. |

O **link familiar que se atualiza sozinho** existe no código, mas está desligado nesta edição porque precisa de um servidor. Quem quiser pode ligá-lo na sua própria instalação: ver [Arquitetura e alojamento](docs/ARCHITECTURE.md).

### Ainda não existe

Procurar parceiros de troca pelo mundo, proteção de trocas por correio, contas de loja e pagamentos **não estão disponíveis**. São ideias para o futuro, que precisam de regras de segurança e de testes próprios antes de aparecerem na app.

## Colaborar com marcas

**O projeto está aberto a colaborar com qualquer marca:** editoras de cromos e cartas, clubes, ligas, federações, lojas, eventos e outras marcas ligadas ao desporto ou às coleções.

| O que a marca pode trazer | O que o projeto já tem |
| --- | --- |
| Lista oficial de uma coleção, com códigos e nomes | Uma app onde várias coleções convivem, com regras próprias para cada uma |
| Autorização para usar imagens, nomes e logótipos | Um álbum preparado para mostrar imagens, hoje sem nenhuma por respeito pelos direitos |
| Uma nova coleção, campanha ou encontro de trocas | Trocas cara a cara por QR, pensadas para o recreio, a loja ou o evento |
| Requisitos de privacidade, acessibilidade ou marca | Código aberto que pode ser revisto, sem recolha de dados nesta edição |

Também faz sentido uma edição própria, com as cores e a coleção da marca. Qualquer uso de imagens ou marcas depende sempre de autorização escrita de quem tem os direitos, e uma colaboração será sempre identificada como tal. Hoje não existe nenhuma parceria ou patrocínio.

**[Propor uma colaboração →](https://github.com/joaobranquinho81/idolos-album/issues/new?template=colaboracao.yml)** As mensagens no GitHub são públicas: descreve só a ideia geral e deixa um contacto profissional. Os pormenores combinam-se depois em privado.

## Os teus dados

A coleção e o histórico ficam no armazenamento local do navegador. Esta edição não envia o inventário para nenhum serviço. Limpar os dados do navegador, mudar de telemóvel ou abrir a app noutro navegador mostra um álbum diferente.

**Faz uma cópia antes de mudar de navegador, telemóvel ou endereço da app.** Em **Cópia de segurança e histórico**, **Guardar tudo** cria um ficheiro com todas as coleções, o histórico e as cartas prometidas, incluindo os nomes que escreveste. Guarda-o num local teu.

Os botões de WhatsApp só abrem o serviço quando os escolhes. O alojamento e os sites externos têm as suas próprias condições.

## Lista de cartas

A lista Ídolos 2026–27 do projeto contém **314 códigos distintos**, com código, nome, clube e tipo. Está disponível em [CSV](dados/idolos-2026-27.csv) e [JSON](dados/idolos-2026-27.json).

| Tipo | Códigos | Registos |
| --- | --- | ---: |
| Numeradas | `1` a `252` | 252 |
| Especiais | `F1`, `S1` a `S9`, `BV1` a `BV3` | 13 |
| Power | `1P` a `18P`, `208P` a `225P` | 36 |
| Autógrafos | `AU-1` a `AU-13` | 13 |
| **Total** | | **314** |

Encontraste um erro? [Abre uma issue](https://github.com/joaobranquinho81/idolos-album/issues/new) com o código, a correção proposta e uma referência que a sustente. Esta é uma lista mantida pelo projeto, não uma publicação oficial do titular da coleção.

O **Mundial 2026** tem os 980 códigos da coleção, por seleção e número (`POR 5`), sem nomes nem imagens de jogadores.

## Como foi construída

**HTML, CSS e JavaScript**, sem frameworks. O código está dividido em partes pequenas em [`src/`](src/), por assunto, e um programa curto junta-as numa só página:

- **Guardar primeiro no telemóvel.** A utilização principal não depende de contas nem de uma base de dados.
- **Uma só página entregue.** O telemóvel nunca fica com metade de uma versão antiga e metade de uma nova.
- **Uma interface comum para cada tipo de coleção.** Juntar uma coleção não obriga a mexer no resto da app.
- **Histórico de movimentos.** As quantidades são sempre recalculadas a partir dele, por isso tudo se pode desfazer.
- **Dependências incluídas.** O leitor de fotografias e as bibliotecas QR são servidos com a app.

## Executar e testar

Com Python 3, na raiz do repositório:

```bash
python3 -m http.server 8000      # abre http://localhost:8000/app/
python3 construir.py             # depois de alterar src/
```

Para os testes, com Node.js 20 ou superior:

```bash
npm install && npx playwright install chromium
npm test
```

O teste do modo sem internet não precisa de instalar nada: `node tests/service-worker.cjs`.

## Organização do projeto

| Local | Conteúdo |
| --- | --- |
| [`app/`](app/) | A app pronta a servir. `index.html` e `sw.js` são gerados: altera-os em `src/`. |
| [`src/`](src/) | Código-fonte: página, estilos, dados e JavaScript por assunto. |
| [`construir.py`](construir.py) | Junta `src/` em `app/`. |
| [`ferramentas/`](ferramentas/) | O registo do que já foi visto, para nada se repetir. |
| [`tests/`](tests/) | Testes no navegador e do modo sem internet. |
| [`dados/`](dados/) | Lista Ídolos em CSV e JSON. |
| [`CHANGELOG.md`](CHANGELOG.md) | O que mudou em cada versão. |
| [`docs/`](docs/) | [Guia](docs/USAGE.md), [arquitetura](docs/ARCHITECTURE.md) e [verificação](docs/VERIFICATION-3.0.md) e [cópia privada](docs/COPIA-PRIVADA.md). |
| [`servidor/`](servidor/) | Esquema do serviço opcional de partilha familiar. |
| [`index.html`](index.html), [`assets/`](assets/), [`imagens/`](imagens/) | Apresentação pública e capturas de demonstração. |

## Contribuir

São bem-vindas correções das listas, melhorias de acessibilidade e relatos de problemas reproduzíveis. Começa por [CONTRIBUTING.md](CONTRIBUTING.md). Não publiques coleções pessoais, links familiares privados ou dados de terceiros numa issue.

Criado e mantido por **[João Branquinho](https://github.com/joaobranquinho81)**.

## Licença e atribuições

O código original do projeto está disponível sob a [licença MIT](LICENSE). Esta licença não concede direitos sobre marcas, imagens de cartas, emblemas ou outros materiais de terceiros.

| Componente | Utilização | Licença incluída |
| --- | --- | --- |
| Tesseract.js e Tesseract.js Core | Reconhecimento de números em fotografias | [Apache-2.0](app/vendor/tesseract/LICENSES/tesseract.js-LICENSE.md), [Core](app/vendor/tesseract/LICENSES/tesseract.js-core-LICENSE.txt) |
| Dados de língua inglesa do Tesseract | Modelo utilizado pelo leitor | [Nota de atribuição](app/vendor/tesseract/LICENSES/eng.traineddata-NOTICE.txt) |
| jsQR | Leitura dos códigos QR | [Apache-2.0](app/lib/LICENSES/jsQR-Apache-2.0.txt) |
| qrcode-generator | Geração dos códigos QR | [MIT, no cabeçalho do ficheiro](app/lib/qrcode.js) |

## In English

**A free companion for people who collect and swap football cards and stickers.** Track what you own, see what is missing and complete a face-to-face swap between two phones using only QR codes. No account, no advertising, no app store. It includes Portugal’s Ídolos 2026–27 (314 cards), World Cup 2026 (980 stickers) and a library of 96 collections from Portugal and the UK, and you can create your own.

**What has been achieved**

- Several collections in one app, each with its own album, history and swaps, never mixed.
- One tap adds a card, and the tap is saved even if the page is closed straight away.
- Full backup of every collection in one file, with a preview, an exact restore and an undo. Damaged files are refused and nothing changes.
- Player search with or without accents, and spares that can be set aside for someone.
- Private by design: in this edition the collection stays on the phone. No accounts, adverts or analytics.
- Works offline after the first full visit, with no server costs.
- The whole app in English and Portuguese, switched with one button.
- Your own photo on any card, kept on the phone and included in the full backup.
- A plan for finishing an album, a library of releases with official sources, and checked swap events.
- A library of 96 UK and Portuguese collections to search, 39 of them ready to collect.
- 56 automated browser journeys, open source under the MIT licence.

The goal is to be the best free app for collectors. The [verification record](docs/VERIFICATION-3.0.md) shows what has been tested and what has not.

**Open to collaborating with any brand.** Sticker and card publishers, clubs, leagues, federations, shops and events are welcome: an official checklist, licensed artwork, a new collection, a swap event or a branded edition. Rights holders’ written permission always comes first, and any collaboration will be clearly labelled. There are no partnerships or sponsorships today. **[Propose a collaboration →](https://github.com/joaobranquinho81/idolos-album/issues/new?template=colaboracao.yml)** (GitHub issues are public, so share only the general idea and a business contact.)

Worldwide partner matching, postal swap protection, shop accounts and payments are **not available**: they are future ideas that need their own safety rules and testing.

The app follows the phone’s language. It is an independent, unofficial project with no affiliation to Panini, FIFA or any league, club or player, and it does not distribute official card images, photographs, crests or logos.

**[Open the app](https://joaobranquinho81.github.io/idolos-album/app/)** · [Project overview](https://joaobranquinho81.github.io/idolos-album/?lang=en) · [Report an issue](https://github.com/joaobranquinho81/idolos-album/issues)

## Collection library

A separate PT/EN catalogue directory lets collectors inspect releases and choose which verified catalogues to add. Browsing never adds an album. It lists 96 UK and Portuguese collections: 39 are ready to collect and 57 are waiting for a confirmed main checklist. Unconfirmed extras never hold a main collection back. [Read the details, in Portuguese](docs/COLECOES-2027.md).

PT: A biblioteca de coleções é separada dos teus álbuns. Consultar lançamentos não junta coleções. Só uma coleção com a lista principal confirmada oferece a revisão e confirmação para adicionar.
