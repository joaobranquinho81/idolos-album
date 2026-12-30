# Arquitetura e alojamento

[Voltar ao projeto](../README.md) · [Guia de utilização](USAGE.md)

## Uma app estática com armazenamento local

A versão pública é servida a partir de `app/`. O HTML, o CSS e a lógica principal estão em [`app/index.html`](../app/index.html); não há uma etapa de compilação para executar este export. A configuração `DATA.local` ativa a coleção no navegador e `DATA.sync: false` mantém desligado o serviço opcional de partilha familiar.

| Componente | Implementação | Motivo |
| --- | --- | --- |
| Interface e coleção | HTML, CSS e JavaScript em `app/index.html` | Servir a app diretamente, sem um servidor de aplicação para as funções principais. |
| Movimentos e preferências | `localStorage` | Guardar a coleção entre visitas no mesmo navegador. |
| Histórico | Movimentos de adição, retirada, troca e reposição | Recalcular quantidades e permitir desfazer movimentos. |
| Instalação | [`manifest.webmanifest`](../app/manifest.webmanifest) e ícones | Oferecer a experiência de ecrã principal quando suportada pelo navegador. |
| Acesso sem internet | [`sw.js`](../app/sw.js) | Manter a página e os ficheiros necessários em cache. |
| Geração e leitura de QR | [`qrcode.js`](../app/lib/qrcode.js) e [`jsQR.js`](../app/lib/jsQR.js) | Transportar a lista de trocas entre dispositivos. |
| Reconhecimento de números | [`reader/reader.js`](../app/reader/reader.js) e [`vendor/tesseract/`](../app/vendor/tesseract/) | Processar as fotografias no dispositivo e apresentar propostas para confirmação. |
| Lista consultável | [`dados/`](../dados/) | Disponibilizar os códigos em CSV e JSON. |

### Estado e cópias

O inventário resulta dos movimentos guardados no navegador. A aplicação tenta gravar os movimentos antes de os tratar como concluídos e mostra um aviso quando a gravação falha. Há tratamento para alterações feitas noutra aba e para listas guardadas que não possam ser lidas.

O armazenamento do navegador não substitui uma cópia de segurança. A exportação em texto representa **códigos e quantidades**, não uma cópia integral do histórico, das preferências ou das fotografias. Repor uma cópia apresenta as diferenças e ajusta o inventário para corresponder ao texto confirmado.

### Cache e caminhos

O manifesto, as bibliotecas e o service worker usam caminhos relativos. Assim, a app pode funcionar em `/app/` e, no GitHub Pages deste projeto, em `/idolos-album/app/`.

O service worker mantém caches separadas para a página, para imagens quando existam e para o leitor. Os nomes incluem o âmbito de instalação da app; a limpeza de versões antigas fica limitada a esse âmbito, para preservar caches de outros projetos no mesmo domínio.

Os ficheiros pequenos são preparados durante a instalação. Os ficheiros maiores do leitor são guardados à medida que são utilizados. Por isso, visitar a página não significa que o reconhecimento por fotografia já esteja disponível sem internet.

### Leitura por fotografia

O leitor inclui o cliente Tesseract.js, um worker, variantes do motor WebAssembly e dados de língua. Os caminhos do motor são configurados para os ficheiros locais da app. A adaptação de transporte dos dados de língua está registada em [`PAGE-NOTE.txt`](../app/vendor/tesseract/PAGE-NOTE.txt).

O resultado do reconhecimento é uma proposta, sujeita a erros. A pessoa confirma ou corrige os códigos antes de os adicionar. O export público não tem serviço de armazenamento de fotografias: pode ler uma imagem escolhida, mas não cria um álbum permanente dessas imagens.

## Publicar no GitHub Pages

Este repositório usa a raiz de `main` como origem de publicação. A apresentação fica em `/idolos-album/` e a app em `/idolos-album/app/`.

O GitHub Pages serve os ficheiros estáticos; não executa [`app/_worker.js`](../app/_worker.js). A configuração pública mantém `DATA.sync: false`. O ficheiro [`app/_headers`](../app/_headers) pertence ao alojamento Cloudflare e não deve ser interpretado como prova de que esses cabeçalhos estão aplicados no GitHub Pages.

### Funcionalidades que não são um serviço público ativo

- **Partilha familiar em direto:** o código existe, mas precisa de um Worker e de uma base D1; está desligado no export estático.
- **Fotografias persistentes e edição de encontros:** dependem de integrações `assets` e `db` que não estão ligadas neste export. Ativar o Worker de partilha familiar, por si só, não implementa essas integrações.
- **Sincronização de edições entre dispositivos:** o QR de trocas é uma cópia do momento, não uma ligação de sincronização de coleções.

## Serviço opcional de partilha familiar

[`app/_worker.js`](../app/_worker.js) contém a implementação para Cloudflare Pages, usando uma base D1 ligada com o nome `DB`. O esquema está em [`servidor/esquema.sql`](../servidor/esquema.sql).

Para uma instalação própria com esta funcionalidade, é necessário publicar `app/` nesse alojamento, criar e aplicar a tabela, ligar a base como `DB` e verificar as operações do serviço. **Só depois** se deve mudar `DATA.sync` para `true` nessa instalação e validar a criação, atualização, leitura e interrupção da partilha em dispositivos distintos.

O serviço destina-se a guardar códigos e quantidades para uma vista familiar. Não transforma este projeto numa aplicação com contas, nem fornece armazenamento de fotografias ou de encontros. O endereço público do GitHub Pages continua a ser a edição local.

## Verificação

Na raiz do repositório, com Node.js 18 ou superior:

```bash
node tests/service-worker.cjs
```

Este teste não instala dependências nem usa a rede. Verifica a sintaxe do JavaScript da app e do service worker, a separação de caches entre projetos e os pedidos que o service worker não deve intercetar. Não substitui testes de utilização num navegador.

Antes de alterar comportamentos, usa uma sessão de teste vazia e dados de demonstração:

| Percurso | Resultado a observar |
| --- | --- |
| Abrir a apresentação e a app em ecrã pequeno e grande | Ligações e controlos utilizáveis, sem conteúdo cortado. |
| Adicionar `5 10 26x2` e recarregar | Três códigos distintos e quatro exemplares conservados. |
| Consultar **Preciso desta?** | Diferença coerente entre cartas existentes e em falta. |
| Preparar e confirmar uma troca | Quantidades alteradas após confirmação; histórico coerente. |
| Copiar e repor uma coleção | Diferenças visíveis; reposição sem duplicar quantidades. |
| Abrir o QR e ler uma imagem de teste | Lista recuperada e comparação visível. |
| Reabrir sem rede após o carregamento | Inventário acessível com os ficheiros já guardados. |
| Usar a edição estática | Sem criação de link familiar nem pedidos de sincronização do inventário. |

Estes são critérios de verificação, não uma declaração de que todos os navegadores ou dispositivos foram certificados. Um teste num ecrã de tamanho semelhante a um iPhone não substitui um teste no Safari de um iPhone físico.
