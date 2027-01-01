# Fotografias do Mundial: ficheiros opcionais

## O que a edição pública faz

**A edição pública não inclui fotografias do Mundial.** A coleção `mundial26` mostra os códigos impressos com as cores de cada seleção e não pede ficheiros de imagem ao site.

Uma [cópia feita com fotografias](COPIA-PRIVADA.md) mostra-as como na coleção Ídolos: a imagem esbatida quando o cromo falta, a mesma imagem a cores quando o tens e a quantidade nas repetidas. O código mantém os identificadores impressos, o total de 980 cromos, as chaves de armazenamento e os movimentos. Uma fotografia não cria nem altera uma posse, uma promessa ou um nome de jogador.

## Condições para usar fotografias

As fotografias têm donos. Só entram numa cópia com autorização escrita do titular, ou quando são tiradas por quem monta a cópia, e nunca neste repositório. Antes de as usar, confirma a correspondência entre cada imagem e o código impresso.

Os nomes dos jogadores do Mundial também não fazem parte da edição pública. Uma transcrição usa só material autorizado, conserva os números impressos e marca o texto ilegível com `?`; não se completam nomes de memória nem de listas online.

## Contrato dos ficheiros opcionais

Numa cópia com fotografias, os ficheiros ficam no mesmo site, em `assets/wc26-bundles/`; é a existência dessa pasta nos dados da cópia que liga o carregamento. Cada seleção usa o seu código como nome de ficheiro; os especiais usam `FWC.json`. A app não pede imagens a outros sites.

| Campo | Valor exigido |
| --- | --- |
| `schema` | `wc26.front-bundle/1` |
| `collection` | `mundial26` |
| `version` | `2026-12-31` |
| `section` | Código da seleção, por exemplo `POR`, ou `FWC` |
| `images` | Objeto com os vinte códigos exatos dessa secção e os respetivos JPEG em base64, sem o prefixo de data URL |

Portugal usa as chaves `POR 1` até `POR 20`, com o espaço. Os especiais usam `00` e `FWC 1` até `FWC 19`. Não converter `00` em `0` nem retirar os espaços dos códigos guardados no álbum. Uma secção incompleta ou com um código de outra coleção é recusada por inteiro.

Cada resposta tem um limite de 4 MiB; cada imagem tem no máximo 262 144 caracteres base64. MIME, formato, coleção, versão, secção, códigos e marcadores JPEG são verificados. Uma falha de descodificação no navegador faz reaparecer o número e permite tentar novamente quando a ligação ou a visibilidade regressa.

## Pedidos, recuperação e utilização sem internet

Numa cópia com fotografias, abrir uma seleção pede um só ficheiro partilhado pelos vinte cromos. Não se descarregam os 49 ficheiros na instalação. Falhas transitórias permitem até três tentativas por ciclo; um ficheiro inexistente ou inválido espera por uma recuperação explícita, sem repetir pedidos a cada desenho da página. Um pedido que termine tarde não abre uma seleção fechada nem troca a fotografia da carta que entretanto foi aberta.

As secções válidas já visitadas ficam na cache própria do Mundial. A cache mantém-se entre versões da página e não apaga as fotografias de Ídolos ou as caches de outros projetos. O navegador pode remover dados locais por falta de espaço; este mecanismo não é uma cópia permanente de fotografias pessoais.

## Verificação e limites

Os testes de módulos usam os ficheiros reais da aplicação, armazenamento descartável e bytes JPEG inventados para testar o transporte. Verificam a ligação ao código exato, a chegada tardia, a janela atual, a recuperação de duas imagens iguais que falham, a ausência de alterações às quantidades e a preservação do caminho das imagens Ídolos. Os testes do service worker verificam pedidos e cache em memória.

Não são testes de identificação de jogadores, de qualidade visual dos rostos ou de telemóveis reais. No navegador, o percurso [`43-copia-privada`](../tests/navegador/43-copia-privada.mjs) confirma com imagens inventadas o que uma cópia com fotografias mostra, e o [`54-edicao-publica`](../tests/navegador/54-edicao-publica.mjs) confirma que a edição pública não pede estes ficheiros.
