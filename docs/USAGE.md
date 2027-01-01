# Guia de utilização

[Abrir a app](https://joaobranquinho81.github.io/idolos-album/app/) · [Voltar ao projeto](../README.md)

## Começar uma coleção

Abre a app no navegador que vais usar habitualmente. Cada navegador e dispositivo tem o seu próprio armazenamento; o link público não contém a coleção de outra pessoa.

Se preferires um atalho no ecrã principal, segue as instruções em **Instalar e enviar a app**. Os menus dependem do navegador e da sua versão. Escolhe o modo de abertura que vais usar antes de começar e guarda uma cópia antes de mudar: o navegador e a app instalada podem não partilhar o mesmo armazenamento.

## Escolher ou juntar uma coleção

Toca no título, no topo da app, para ver **A tua estante**. Escolhe Ídolos 2026-27 ou Mundial 2026, ou abre **Criar uma coleção minha** e indica o nome e o total. Cada coleção tem o seu álbum, histórico, trocas e cópias; mudar de uma para outra não apaga nada.

No Mundial 2026 os cromos estão por seleção. Toca numa seleção para a abrir, ou escreve o nome dela no campo do topo.

### Importar uma coleção com os códigos impressos

Importar um ficheiro de catálogo é uma ferramenta de administração. Abre a app com o endereço terminado em `#administrador`: a janela **A tua estante** passa a mostrar **Importar catálogo** nesse telemóvel, até tocares em **Sair do modo de administrador**. Num iPhone, faz isto no Safari: a app instalada no ecrã principal não tem barra de endereço e guarda os seus dados à parte, por isso o que importares no Safari não aparece nela. O link **Descarregar modelo fictício** dá um JSON de exemplo, com os códigos `00`, `AU-1` e `POR 15`. Preenche uma coleção a partir de uma lista verificada, mantendo cada código exatamente como está impresso. Não adivinhes nomes ou numeração.

O ficheiro indica a edição, o mercado, a fonte, a data com a precisão disponível e as secções base e opcionais. Depois de o escolheres, revê o resumo e só então confirma em **Juntar à estante**. Uma atualização usa o mesmo identificador e uma revisão superior; não pode retirar códigos existentes nem mudar a edição dessa coleção. Podes corrigir e escolher novamente o mesmo ficheiro.

Nesta coleção, tanto `00, AU-1, POR 15` como `00 AU-1 POR 15` funcionam quando há uma única interpretação. Se os próprios códigos tornarem a separação ambígua, a app pede ponto e vírgula ou aspas. Os exemplos da caixa passam a usar os códigos dessa coleção. Nomes de cartas servem para procurar; escrever um nome não adiciona uma carta.

A cópia completa inclui a definição importada, para a coleção poder abrir num telemóvel vazio. Para trocas por QR, os dois telemóveis precisam do mesmo catálogo e revisão. O servidor opcional de partilha familiar ainda não aceita estes catálogos; listas e QR continuam disponíveis. Referências a imagens no ficheiro ficam como metadados e não são descarregadas nem mostradas nesta implementação.

## Adicionar cartas por número

No campo do topo, escreve os códigos e toca em **Juntar**.

| Exemplo | Resultado |
| --- | --- |
| `5 10 26` | Adiciona uma unidade de cada carta. |
| `26x2` | Adiciona duas unidades da carta 26. |
| `10-15` | Adiciona uma unidade de cada carta, da 10 à 15. |
| `S3 AU-2` | Adiciona uma especial e um autógrafo. |
| `POR 5 10x2` | No Mundial: Portugal 5 e duas vezes Portugal 10. |

Também podes tocar numa carta da grelha para juntar uma unidade. Para retirar uma, toca no pequeno **−** dessa carta. O histórico permite rever e desfazer movimentos.

**Adicionar significa somar.** Para transferir uma coleção existente, usa **Repor uma mensagem** ou **Repor de um ficheiro**, em vez de colar a cópia no campo de adicionar.

## Saber se precisas de uma carta

Abre **Preciso desta?** e escreve os números que te oferecem. No Ídolos também podes escrever o nome de um jogador, com ou sem acentos: aparecem as cartas desse jogador e quais já tens. Procurar nunca junta cartas. A resposta é calculada a partir da tua coleção guardada. Confirma que as últimas cartas recebidas já foram registadas antes de usar a comparação.

## Combinar uma troca

1. Toca em **Trocar** na barra inferior. Para abrir as ferramentas, escolhe **Código QR ou lista**; se já escolheste cartas na grelha, o botão diz **Ver a troca**.
2. Usa **Mostrar o meu código QR** para mostrar a tua lista. Para comparar a lista do amigo, usa **Ler o código QR do outro** ou abre **Colar a lista do outro**.
3. Revê os campos **Recebo** e **Dou**. São as quantidades que vão alterar a tua coleção.
4. Toca em **Fazer a troca**, marca cada carta quando muda de mãos e só depois toca em **Confirmar a troca**. O álbum é atualizado após essa confirmação.

O QR representa a lista no momento em que foi gerado. Depois de uma troca, volta a abrir ou atualizar a lista antes de combinar outra. Cada pessoa confirma e regista a sua própria coleção; o QR não dá autorização para editar o álbum de outra pessoa.

Em **A minha lista de trocas**, podes copiar o texto e escolher português ou inglês para a mensagem. Os botões de WhatsApp abrem uma mensagem preparada; és tu que escolhes o destinatário e a envias.

### Guardar uma repetida para alguém

Em **Trocar**, abre **Prometidas**, escreve o número da repetida e o nome da pessoa. A carta continua a contar no teu álbum, mas sai da lista de trocas e do código QR. **Trocar com…** abre a troca já com as cartas dessa pessoa em **Dou**; depois de confirmada, a promessa acaba. O nome fica só no teu telemóvel e na cópia completa.

## Ler uma fotografia

Esta função só conhece as cartas Ídolos 2026-27. Em **Adicionar cartas**, escolhe **Tirar ou escolher fotografias**. O seletor do dispositivo pode oferecer a câmara ou as fotografias existentes, conforme as permissões e o navegador.

Fotografa o verso das cartas, até quatro de cada vez, sobre uma superfície escura. Usa boa luz, evita reflexos e mantém os números legíveis. Revê todos os códigos apresentados e corrige qualquer leitura antes de tocar em **Adicionar**. Se não houver uma leitura útil, escreve os números manualmente.

O processamento é feito no dispositivo. Na primeira utilização, o leitor precisa de descarregar os seus ficheiros. O modo sem internet só pode usar o leitor depois desse carregamento e enquanto os ficheiros estiverem disponíveis na cache do navegador.

Nesta versão estática, a fotografia serve para ajudar a obter os números. Não é guardada como imagem permanente da tua coleção. O desempenho e a precisão variam com a imagem, o navegador e o dispositivo.

## Pôr a tua fotografia numa carta

Deixa o dedo em cima de uma carta e toca em **Pôr a minha fotografia**. Arrasta com um dedo e aproxima com dois até a carta encher o quadro, e toca em **Guardar**. O botão seguinte leva-te à próxima carta que tens sem fotografia. As fotografias ficam só neste telemóvel e não mudam as quantidades. **Tirar foto** volta à carta desenhada.

## Mudar de língua

A app segue a língua do telemóvel. O botão **EN** ou **PT**, no topo, muda tudo na hora.

## Guardar e repor a coleção

### Todas as coleções, num ficheiro

Abre **Cópia de segurança e histórico** e toca em **Guardar tudo**. O ficheiro leva as quantidades, o histórico, as coleções que criaste, as tuas fotografias das cartas e as cartas prometidas, **incluindo os nomes que escreveste**. Guarda-o num local teu.

Para repor, usa **Repor de um ficheiro** no telemóvel de destino. Vês primeiro como fica cada coleção e só depois confirmas em **Repor tudo**. As quantidades ficam iguais às do ficheiro, nada é somado, e podes desfazer. Um ficheiro estragado ou incompleto é recusado sem mudar nada.

Se houver cartas por guardar, a operação espera que a gravação tenha sucesso. Se alterares o álbum depois de ver a pré-visualização, a app mostra as diferenças atualizadas e pede nova confirmação. Faz a reposição sem editar o mesmo álbum noutros separadores. Se aparecer **recuperação pendente**, conserva os dados do navegador e segue a indicação apresentada antes de continuar.

### Só uma coleção, numa mensagem

Abre **Cópia de segurança e histórico** e toca em **Copiar**, por baixo da cópia da coleção aberta. Guarda o texto numa nota tua ou envia-o para uma conversa da tua escolha.

Uma cópia tem este formato:

```text
Ídolos 2026-27 · cópia: 5x2 12 77
```

A mensagem guarda só códigos e quantidades dessa coleção, sem histórico. Faz uma cópia após alterações importantes e antes de limpar dados, mudar de navegador, instalar a app ou passar para outro dispositivo.

### Repor uma mensagem

1. No dispositivo de destino, abre **Cópia de segurança e histórico**.
2. Escolhe a coleção certa e cola o texto completo em **Repor uma mensagem**.
3. Toca em **Ver diferenças** e revê as adições e retiradas.
4. Confirma em **Repor esta cópia**.

A reposição deixa as quantidades iguais às da cópia, sem as somar ao que já estava no álbum. Se necessário, consulta o histórico para desfazer a reposição.

## Dúvidas frequentes

### Abri a app noutro telemóvel e está vazia

É uma coleção diferente. Transfere a anterior com uma cópia completa e **Repor de um ficheiro**. Não existe sincronização automática entre dispositivos na versão GitHub Pages.

### A minha família consegue acompanhar a coleção em direto?

O link familiar com atualização automática não está ativo nesta versão. Podes partilhar uma lista ou uma cópia em texto, que representa esse momento. O código do serviço opcional está documentado em [Arquitetura e alojamento](ARCHITECTURE.md).

### Posso usar sem internet?

Reabre a app depois de uma primeira visita online completa. O navegador tem de conservar a cópia dos ficheiros. Mensagens por WhatsApp e outros sites externos precisam da ligação e dos serviços respetivos; o leitor de fotografias também precisa de já ter sido carregado.

### A app diz «por guardar» ou «sem gravar»

Não assumes que a alteração ficou guardada. Mantém a página aberta, verifica o espaço e as permissões de armazenamento e guarda uma cópia do que estiver disponível. Se aparecer **dados danificados**, não limpes o armazenamento antes de pedir ajuda: podes eliminar a única cópia recuperável.

### Encontrei um problema

Indica o dispositivo, navegador, passos para reproduzir e resultado esperado numa [issue](https://github.com/joaobranquinho81/idolos-album/issues/new). Não incluas a tua cópia de segurança, links familiares privados ou dados pessoais. Consulta [Como contribuir](../CONTRIBUTING.md).
