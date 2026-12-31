# Fotografias do Mundial — candidato de 31/12/2026

## Estado da entrega

O candidato acrescenta o carregamento de fotografias à coleção `mundial26`. O código mantém os identificadores impressos, o total de 980 cromos, as chaves de armazenamento e os movimentos existentes. Uma fotografia não cria nem altera uma posse, uma promessa ou um nome de jogador.

**Este PR não inclui fotografias do Mundial.** Sem o pacote de imagens, a coleção continua a mostrar códigos. A substituição da página familiar continua pendente; este código não constitui, por si só, a aprovação visual dos rostos dos jogadores.

O comportamento pretendido é o mesmo da coleção Ídolos com fotografias: rosto visível e esbatido quando falta, a mesma fotografia a cores quando adquirido e quantidade nas repetidas. O carregamento usa os estilos existentes, sem reconstruir o HTML a partir de uma página guardada no navegador.

## Origem e condição para incluir as fotografias

A auditoria do pacote anteriormente guardado encontrou 980 entradas e 49 ficheiros JSON, cada um com vinte imagens JPEG. Todos os códigos e hashes das imagens correspondem ao manifesto desse pacote. As 980 referências de origem apontam para `www.cromos.pt`. Esta verificação confirma a integridade dos ficheiros; não confirma a identidade de cada jogador, a edição ou a autorização para reutilizar as fotografias.

A revisão de aceitação fornecida pelo proprietário exigiu a fonte e a autorização escrita, ou a remoção das imagens e nomes. O proprietário confirmou no chat que quer prosseguir. Até esta entrega não foi anexado um documento de autorização para reutilizar as imagens do terceiro, nem um conjunto de fotografias da caderneta fornecido por ele. A confirmação para continuar o trabalho não foi apresentada como licença do titular das imagens.

O próximo passo é receber esse documento ou as fotografias da caderneta. Depois, verificar a correspondência entre imagem e código, incluir apenas o material autorizado numa cópia da fonte atual e testar os rostos no navegador antes de propor a atualização da página familiar. Não se deve publicar uma página histórica reconstruída, nem substituir a configuração familiar ou os ficheiros existentes por este export público.

Os nomes dos jogadores continuam ausentes do Mundial. Qualquer transcrição futura deve usar exclusivamente as fotografias fornecidas, conservar os números impressos e marcar texto ilegível com `?`; não completar nomes de memória ou de listas online.

## Contrato dos ficheiros opcionais

Os ficheiros ficam no mesmo site, em `assets/wc26-bundles/`. Cada seleção usa o seu código como nome de ficheiro; os especiais usam `FWC.json`. Não há pedidos a Cromos ou a outro domínio feitos pela app.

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

Abrir uma seleção pede um só ficheiro partilhado pelos vinte cromos. Não se descarregam os 49 ficheiros na instalação. Falhas transitórias permitem até três tentativas por ciclo; um ficheiro inexistente ou inválido espera por uma recuperação explícita, sem repetir pedidos a cada desenho da página. Um pedido que termine tarde não abre uma seleção fechada nem troca a fotografia da carta que entretanto foi aberta.

As secções válidas já visitadas ficam na cache própria do Mundial. A cache mantém-se entre versões da página e não apaga as fotografias de Ídolos ou as caches de outros projetos. O navegador pode remover dados locais por falta de espaço; este mecanismo não é uma cópia permanente de fotografias pessoais.

## Verificação e limites

Os testes de módulos usam os ficheiros reais da aplicação, armazenamento descartável e bytes JPEG inventados para testar o transporte. Verificam a ligação ao código exato, a chegada tardia, a janela atual, a recuperação de duas imagens iguais que falham, a ausência de alterações às quantidades e a preservação do caminho das imagens Ídolos. Os testes do service worker verificam pedidos e cache em memória.

Não são testes de identificação de jogadores, de qualidade visual dos rostos ou de telemóveis reais. A suite de navegador continua bloqueada pela ausência do Chromium neste ambiente; a tentativa de o instalar recebeu HTTP 403. Os resultados concretos estão em [PR-V2-VERIFICATION.md](PR-V2-VERIFICATION.md).
