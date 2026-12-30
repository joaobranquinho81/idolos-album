# Álbum Ídolos 2026–27

**A tua coleção organizada. A próxima troca mais simples.**

Regista as cartas que tens, encontra as que faltam e compara as tuas repetidas com as de um amigo. Uma app gratuita para a coleção portuguesa Ídolos 2026–27, com o álbum guardado no teu navegador, sem conta na app e sem anúncios.

**[Abrir a app →](https://joaobranquinho81.github.io/idolos-album/app/)** · [Conhecer o projeto](https://joaobranquinho81.github.io/idolos-album/) · [Guia de utilização](docs/USAGE.md) · [English](#in-english)

> **Projeto independente, não oficial.** Sem ligação à Panini, à Liga Portugal, ao Sindicato dos Jogadores, a clubes ou a jogadores. A versão pública apresenta números, nomes e cores; não distribui imagens das cartas, fotografias de jogadores, emblemas ou logótipos oficiais.

<p>
  <img src="imagens/03-cartas.png" width="32%" alt="Grelha da coleção com cartas desenhadas por número, nome e cores do clube">
  <img src="imagens/02-escrever.png" width="32%" alt="Introdução de números com indicação das cartas novas e repetidas">
  <img src="imagens/05-trocar.png" width="32%" alt="Ferramenta de trocas para comparar o que dás e recebes">
</p>

*Ecrãs de demonstração. Cada pessoa começa com a sua própria coleção vazia.*

## Começar em três passos

1. **Junta as tuas cartas.** Escreve `5 10 26x2` e toca em **Juntar**: uma carta 5, uma 10 e duas 26. Também podes tocar nas cartas da grelha.
2. **Confirma o que te falta.** Abre **Preciso desta?** e escreve os números que te estão a oferecer.
3. **Prepara a troca.** Em **Trocar**, lê o QR da outra pessoa ou cola a lista dela. Revê **Recebo** e **Dou** antes de confirmar.

Guarda uma cópia em **Cópia de segurança e histórico**. O link da app abre uma coleção individual; não transfere o teu álbum para outra pessoa.

## O que podes fazer

| Ferramenta | Para que serve |
| --- | --- |
| Introdução por números | Registar várias cartas de uma vez, incluindo quantidades como `26x2`. |
| Grelha de cartas | Juntar exemplares com um toque e retirar com **−**; escolher uma apresentação compacta. |
| Preciso desta? | Verificar números antes de aceitar uma troca. |
| Trocas por QR ou texto | Comparar repetidas e faltas; rever e registar o que dás e recebes. |
| Histórico e cópia de segurança | Consultar movimentos, desfazer alterações e repor quantidades a partir de uma cópia em texto. |
| Leitura por fotografia | Propor números a partir de fotografias do verso, processadas no dispositivo. Revê sempre a leitura antes de adicionar. |
| Acesso sem internet | Reabrir o álbum depois de a app ter carregado e guardado os ficheiros necessários no navegador. |

### O que muda na versão pública

A app publicada no **GitHub Pages** guarda a coleção neste navegador. O QR e a lista de trocas representam uma cópia desse momento: não sincronizam duas coleções em direto.

| Função | GitHub Pages |
| --- | --- |
| Coleção, quantidades, comparações, trocas e cópias em texto | Disponíveis no navegador. |
| Leitura por fotografia | Processamento local; a primeira utilização precisa de descarregar o leitor. A precisão depende da fotografia. |
| Link familiar que se atualiza sozinho | Desativado: precisa do serviço de partilha e de uma base de dados. |
| Guardar fotografias pessoais como imagens do álbum | Não disponível nesta versão. As fotografias escolhidas podem ajudar a ler os números, mas não ficam guardadas como álbum de imagens. |
| Criar encontros de trocas na app | Não disponível nesta versão; os anúncios incluídos são informativos e devem ser confirmados com o organizador. |

As diferenças e a configuração opcional do servidor estão em [Arquitetura e alojamento](docs/ARCHITECTURE.md).

## Os teus dados

A coleção e o histórico ficam no armazenamento local do navegador. A versão pública não envia automaticamente o inventário para um serviço de sincronização. Limpar os dados do navegador, mudar de dispositivo ou abrir a app noutro navegador pode deixar-te sem acesso à coleção anterior.

**Faz uma cópia antes de mudar de navegador, dispositivo ou endereço da app.** Em **Cópia de segurança e histórico**, toca em **Copiar** e guarda o texto num local teu. A cópia contém códigos e quantidades; não inclui fotografias nem o histórico completo.

Os botões de WhatsApp só abrem o serviço quando os escolhes. O alojamento e os sites externos têm as suas próprias condições de utilização e tratamento de dados. Consulta o [guia](docs/USAGE.md#guardar-e-repor-a-coleção) para repor uma cópia sem duplicar cartas.

## Lista de cartas

A lista do projeto contém **314 códigos distintos**, com código, nome, clube e tipo. Está disponível em [CSV](dados/idolos-2026-27.csv) e [JSON](dados/idolos-2026-27.json).

| Tipo | Códigos | Registos |
| --- | --- | ---: |
| Numeradas | `1` a `252` | 252 |
| Especiais | `F1`, `S1` a `S9`, `BV1` a `BV3` | 13 |
| Power | `1P` a `18P`, `208P` a `225P` | 36 |
| Autógrafos | `AU-1` a `AU-13` | 13 |
| **Total** | | **314** |

Encontraste um erro? [Abre uma issue](https://github.com/joaobranquinho81/idolos-album/issues/new) com o código, a correção proposta e uma referência que a sustente. Esta é uma lista mantida pelo projeto, não uma publicação oficial do titular da coleção.

## Como foi construída

O projeto usa **HTML, CSS e JavaScript**, com ficheiros estáticos prontos a servir. As escolhas técnicas respondem a necessidades concretas:

- **Guardar primeiro no dispositivo:** a utilização principal não depende de contas ou de uma base de dados remota.
- **PWA e service worker:** permitem adicionar a app ao ecrã principal, quando o navegador o suporta, e manter uma cópia para acesso sem internet.
- **QR e texto interoperáveis:** a mesma lista pode ser mostrada num ecrã, copiada ou enviada para combinar uma troca.
- **Reconhecimento local com confirmação:** o leitor propõe números; a pessoa revê-os antes de alterar o álbum.
- **Dependências incluídas no repositório:** o leitor e as bibliotecas QR são servidos com a app. Os caminhos relativos permitem alojá-la numa subpasta.
- **Dados exportáveis e histórico de movimentos:** cópias legíveis em texto e registo de alterações ajudam a corrigir erros e a mudar de dispositivo.

Não é necessária uma etapa de compilação para executar esta versão. Consulta [Arquitetura e alojamento](docs/ARCHITECTURE.md) para os componentes, os limites e a configuração do servidor opcional.

## Executar localmente

Com Python 3 instalado, na raiz do repositório:

```bash
python3 -m http.server 8000
```

Abre **[localhost:8000/app/](http://localhost:8000/app/)** para a app ou **[localhost:8000](http://localhost:8000/)** para a apresentação. Usa um servidor HTTP; abrir o ficheiro HTML diretamente não reproduz o funcionamento do service worker.

O teste de regressão do service worker não precisa de dependências npm. Com Node.js 18 ou superior:

```bash
node tests/service-worker.cjs
```

Consulta o [registo da publicação e dos testes](docs/VERIFICATION.md) para os percursos executados e os limites da verificação.

## Organização do projeto

| Local | Conteúdo |
| --- | --- |
| [`index.html`](index.html) e [`assets/`](assets/) | Apresentação pública do projeto. |
| [`app/`](app/) | App, manifesto PWA, service worker, ícones e bibliotecas locais. |
| [`dados/`](dados/) | Lista de cartas em CSV e JSON. |
| [`imagens/`](imagens/) | Capturas de demonstração da interface pública. |
| [`docs/USAGE.md`](docs/USAGE.md) | Utilização, trocas, cópias e resolução de dúvidas. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Decisões técnicas, alojamento e limitações. |
| [`tests/`](tests/) | Verificações de regressão. |
| [`servidor/`](servidor/) | Esquema do serviço opcional de partilha familiar. |

## Contribuir

São bem-vindas correções da lista, melhorias de acessibilidade e relatos de problemas reproduzíveis. Começa por [CONTRIBUTING.md](CONTRIBUTING.md). Não publiques coleções pessoais, links familiares privados ou dados de terceiros numa issue.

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

**A free, unofficial collection companion for Portugal’s Ídolos 2026–27 football cards.** Track what you own, check what is missing and compare swaps through QR codes or text. The project includes a 314-code checklist and a mobile browser app with no app account or advertising.

The public GitHub Pages edition stores your inventory in your browser. Make a text backup before changing devices, browsers or the app’s address. Live family sharing, permanent photo storage and creating events are not available in this static edition. Photo recognition runs locally and requires you to confirm the proposed numbers; its engine must load online before it can be used offline.

The public app does not distribute official card images, player photographs, club crests or logos. It is not affiliated with Panini or any league, club or player.

**[Open the app](https://joaobranquinho81.github.io/idolos-album/app/)** · [Project overview](https://joaobranquinho81.github.io/idolos-album/) · [Report an issue](https://github.com/joaobranquinho81/idolos-album/issues)
