# Arquitetura e alojamento

[Voltar ao projeto](../README.md) · [Guia de utilização](USAGE.md)

## Uma app estática com armazenamento local

A versão pública é servida a partir de `app/`. [`app/index.html`](../app/index.html) e [`app/sw.js`](../app/sw.js) são gerados a partir de [`src/`](../src/) por [`construir.py`](../construir.py), que só precisa de Python 3. `CONFIG.sync: false` mantém desligado o serviço opcional de partilha familiar.

### Do código à página

| Parte de `src/js/` | Assunto |
| --- | --- |
| `00` a `04` | Configuração, utilidades, tipos de coleção, escolha da coleção, palavras carta/cromo |
| `05` | Operações coordenadas de cópias, prometidas e catálogos; registo para recuperar uma gravação interrompida |
| `06`, `07` | Álbum guardado no telemóvel; desenho de cada carta |
| `08` a `11` | Ler listas, prometidas, trocas e códigos QR |
| `12`, `13` | Leitura por fotografia; partilha familiar (opcional) |
| `14` a `22` | Desenho da página, coleções, cópias, escrita, toques, janela da carta, instalação e arranque |
| `16-inicio` | Abertura: as últimas cartas e a estante de álbuns. Só lê, e acompanha cada redesenho |
| `30-amigos` | Entre amigos: compara este álbum com as cópias partilhadas que o telemóvel segue. Só lê; não envia nada de novo |

Cada tipo de coleção responde às mesmas perguntas: que secções e códigos tem, como se lê o que a pessoa escreve e como se escreve uma lista. O resto da app usa só essas respostas. Uma coleção nova com números simples não precisa de código.

Desde a versão 3.0 há catálogos JSON pela mesma interface `SET`. A definição inclui códigos impressos, secções, edição, mercado e a precisão original da data de lançamento. O modelo usa apenas dados inventados. Referências a imagens são metadados; a app não as descarrega nem as apresenta nesta implementação.

A página é entregue num só ficheiro de propósito: o telemóvel nunca fica com partes de versões diferentes.

| Componente | Implementação | Motivo |
| --- | --- | --- |
| Interface e coleções | HTML, CSS e JavaScript em `src/`, juntos em `app/index.html` | Servir a app diretamente, sem um servidor de aplicação para as funções principais. |
| Movimentos e preferências | `localStorage` | Guardar a coleção entre visitas no mesmo navegador. |
| Histórico | Movimentos de adição, retirada, troca e reposição | Recalcular quantidades e permitir desfazer movimentos. |
| Instalação | [`manifest.webmanifest`](../app/manifest.webmanifest) e ícones | Oferecer a experiência de ecrã principal quando suportada pelo navegador. |
| Acesso sem internet | [`sw.js`](../app/sw.js) | Manter a página e os ficheiros necessários em cache. |
| Geração e leitura de QR | [`qrcode.js`](../app/lib/qrcode.js) e [`jsQR.js`](../app/lib/jsQR.js) | Transportar a lista de trocas entre dispositivos. |
| Reconhecimento de números | [`reader/reader.js`](../app/reader/reader.js) e [`vendor/tesseract/`](../app/vendor/tesseract/) | Processar as fotografias no dispositivo e apresentar propostas para confirmação. |
| Lista consultável | [`dados/`](../dados/) | Disponibilizar os códigos em CSV e JSON. |

### Estado e cópias

O inventário resulta dos movimentos guardados no navegador. Cada coleção tem a sua entrada no armazenamento, e as prometidas têm outra. Os toques são gravados quando a pessoa para de tocar ou sai da página, e aparece um aviso quando a gravação falha. Há tratamento para alterações feitas noutra aba e para listas guardadas que não possam ser lidas.

O armazenamento do navegador não substitui uma cópia de segurança. A **cópia completa** é um ficheiro com todas as coleções, histórico e prometidas. Antes de repor, o ficheiro é verificado por inteiro; a reposição grava tudo ou nada, junta os históricos sem os duplicar e guarda o estado anterior para se poder desfazer. A chave secreta da partilha familiar nunca vai no ficheiro. A cópia numa mensagem tem só códigos e quantidades de uma coleção.

Desde a versão 3.0, `05-transacoes.js` coordena as operações avançadas com Web Locks. Guarda temporariamente os valores anteriores das entradas que vai alterar e recupera-os se uma gravação falhar. Se nem a recuperação puder concluir, conserva o registo, bloqueia novas alterações nesta página e mostra «recuperação pendente». Nunca afirma que a operação ficou completa nesse caso. Navegadores sem Web Locks mantêm os toques normais; as operações avançadas explicam que é necessário atualizar o navegador.

Este mecanismo não transforma todos os escritores antigos de `localStorage` numa transação única. Em particular, os toques ao sair continuam síncronos e não esperam pelo bloqueio. Uma reposição completa deve ser feita sem editar simultaneamente o mesmo álbum noutros separadores. Esse cenário ainda requer validação no navegador.

O formato de cópia `colecoes-copia-completa`, versão 1, continua a aceitar as cópias anteriores. Cada coleção importada acrescenta o campo opcional `catalogue` com a sua definição. Uma app anterior que ainda não conhece esse tipo recusa essa cópia, sem mudar os dados; não converte os códigos em números simples. O registo dos catálogos usa uma chave própria, sem renomear os movimentos, prometidas ou preferências existentes.

### Cache e caminhos

O manifesto, as bibliotecas e o service worker usam caminhos relativos. Assim, a app pode funcionar em `/app/` e, no GitHub Pages deste projeto, em `/idolos-album/app/`.

O service worker mantém caches separadas para a página, para imagens quando existam e para o leitor. Os nomes incluem o âmbito de instalação da app; a limpeza de versões antigas fica limitada a esse âmbito, para preservar caches de outros projetos no mesmo domínio.

Os ficheiros pequenos são preparados durante a instalação. Os ficheiros maiores do leitor são guardados à medida que são utilizados. Por isso, visitar a página não significa que o reconhecimento por fotografia já esteja disponível sem internet.

### Fotografias do Mundial

Numa cópia feita com fotografias, o tipo de coleção Mundial declara uma origem de fotografias locais, separada dos nomes e dos movimentos; a edição pública não a declara e não pede estes ficheiros. `07-bundles.js` pede apenas a seleção aberta e valida os vinte códigos exatos antes de apresentar qualquer imagem. A janela de uma carta atualiza a fotografia que está aberta nesse momento, mesmo se outro pedido terminar depois. Os estilos existentes mostram fotografias esbatidas nos cromos em falta e a cores nos adquiridos.

O service worker guarda estes ficheiros numa cache própria, mantida entre versões da página. Só as seleções já descarregadas ficam disponíveis sem internet; uma resposta inválida ou uma página de erro não é guardada como fotografia. Os ficheiros de imagem não fazem parte deste repositório. O formato e as condições para usar fotografias numa cópia estão em [MUNDIAL-IMAGES.md](MUNDIAL-IMAGES.md).

### Leitura por fotografia

O leitor inclui o cliente Tesseract.js, um worker, variantes do motor WebAssembly e dados de língua. Os caminhos do motor são configurados para os ficheiros locais da app. A adaptação de transporte dos dados de língua está registada em [`PAGE-NOTE.txt`](../app/vendor/tesseract/PAGE-NOTE.txt).

O resultado do reconhecimento é uma proposta, sujeita a erros. A pessoa confirma ou corrige os códigos antes de os adicionar. O export público não tem serviço de armazenamento de fotografias: pode ler uma imagem escolhida, mas não cria um álbum permanente dessas imagens.

## Publicar no GitHub Pages

Este repositório usa a raiz de `main` como origem de publicação. A apresentação fica em `/idolos-album/` e a app em `/idolos-album/app/`.

O GitHub Pages serve os ficheiros estáticos; não executa [`app/_worker.js`](../app/_worker.js). A configuração pública mantém `CONFIG.sync: false`. O ficheiro [`app/_headers`](../app/_headers) pertence ao alojamento Cloudflare e não deve ser interpretado como prova de que esses cabeçalhos estão aplicados no GitHub Pages.

### Funcionalidades que não são um serviço público ativo

- **Partilha familiar em direto:** o código existe, mas precisa de um Worker e de uma base D1; está desligado no export estático.
- **Sincronização de edições entre dispositivos:** o QR de trocas é uma cópia do momento, não uma ligação de sincronização de coleções.

## Serviço opcional de partilha familiar

[`app/_worker.js`](../app/_worker.js) contém a implementação para Cloudflare Pages, usando uma base D1 ligada com o nome `DB`. O esquema está em [`servidor/esquema.sql`](../servidor/esquema.sql). [`app/_routes.json`](../app/_routes.json) envia para esta função só os pedidos `/v1/*`; a página, as listas e as fotografias são servidas diretamente e não gastam o limite diário gratuito.

Para uma instalação própria com esta funcionalidade, é necessário ter esse alojamento, criar e aplicar a tabela, ligar a base como `DB` e verificar as operações do serviço. **Só depois** se deve publicar a cópia feita com `python3 construir.py --partilha --para PASTA` e validar a criação, atualização, leitura e interrupção da partilha em dispositivos distintos.

O serviço destina-se a guardar códigos e quantidades para uma vista familiar. Não transforma este projeto numa aplicação com contas, nem fornece armazenamento de fotografias. O endereço público do GitHub Pages continua a ser a edição local.

## Verificação

```bash
python3 construir.py --verificar     # app/ corresponde a src/
node tests/service-worker.cjs        # modo sem internet, sem instalar nada
npm run test:regressao               # regressões em Node, sem navegador ou rede
npm install && npx playwright install chromium
npm test                             # tudo, incluindo os percursos no navegador
node tests/navegador/apoio/run.mjs --only=33,35   # só alguns percursos
```

Os percursos de partilha familiar são saltados na app publicada. Para os correr, faz uma cópia com `--partilha` e indica-a em `--site=PASTA`; a base de dados é simulada em memória.

O teste da leitura por fotografia precisa de uma fotografia tua de um verso com o número 5 em `tests/navegador/fixtures/back-5.jpg`. O repositório não inclui nenhuma, para não distribuir imagens de cartas.

Os testes não certificam todos os navegadores ou dispositivos. O que foi e não foi verificado na versão atual está em [PROGRESS.md](../PROGRESS.md); os registos das versões anteriores são [2.0](VERIFICATION.md) e [3.0](VERIFICATION-3.0.md).
