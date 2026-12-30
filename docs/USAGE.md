# Guia de utilização

[Abrir a app](https://joaobranquinho81.github.io/idolos-album/app/) · [Voltar ao projeto](../README.md)

## Começar uma coleção

Abre a app no navegador que vais usar habitualmente. Cada navegador e dispositivo tem o seu próprio armazenamento; o link público não contém a coleção de outra pessoa.

Se preferires um atalho no ecrã principal, segue as instruções em **Instalar e enviar a app**. Os menus dependem do navegador e da sua versão. Escolhe o modo de abertura que vais usar antes de começar e guarda uma cópia antes de mudar: o navegador e a app instalada podem não partilhar o mesmo armazenamento.

## Adicionar cartas por número

No campo do topo, escreve os códigos e toca em **Juntar**.

| Exemplo | Resultado |
| --- | --- |
| `5 10 26` | Adiciona uma unidade de cada carta. |
| `26x2` | Adiciona duas unidades da carta 26. |
| `S3 AU-2` | Adiciona uma especial e um autógrafo. |

Também podes tocar numa carta da grelha para juntar uma unidade. Para retirar uma, toca no pequeno **−** dessa carta. O histórico permite rever e desfazer movimentos.

**Adicionar significa somar.** Para transferir uma coleção existente, usa **Repor uma cópia**, em vez de colar a cópia no campo de adicionar.

## Saber se precisas de uma carta

Abre **Preciso desta?** e escreve os números que te oferecem. A resposta é calculada a partir da tua coleção guardada. Confirma que as últimas cartas recebidas já foram registadas antes de usar a comparação.

## Combinar uma troca

1. Toca em **Trocar** na barra inferior. Para abrir as ferramentas, escolhe **Código QR ou lista**; se já escolheste cartas na grelha, o botão diz **Ver a troca**.
2. Usa **Mostrar o meu código QR** para mostrar a tua lista. Para comparar a lista do amigo, usa **Ler o código QR do outro** ou abre **Colar a lista do outro**.
3. Revê os campos **Recebo** e **Dou**. São as quantidades que vão alterar a tua coleção.
4. Toca em **Fazer a troca**, marca cada carta quando muda de mãos e só depois toca em **Confirmar a troca**. O álbum é atualizado após essa confirmação.

O QR representa a lista no momento em que foi gerado. Depois de uma troca, volta a abrir ou atualizar a lista antes de combinar outra. Cada pessoa confirma e regista a sua própria coleção; o QR não dá autorização para editar o álbum de outra pessoa.

Em **A minha lista de trocas**, podes copiar o texto e escolher português ou inglês para a mensagem. Os botões de WhatsApp abrem uma mensagem preparada; és tu que escolhes o destinatário e a envias.

## Ler uma fotografia

Em **Adicionar cartas**, escolhe **Tirar ou escolher fotografias**. O seletor do dispositivo pode oferecer a câmara ou as fotografias existentes, conforme as permissões e o navegador.

Fotografa o verso das cartas, até quatro de cada vez, sobre uma superfície escura. Usa boa luz, evita reflexos e mantém os números legíveis. Revê todos os códigos apresentados e corrige qualquer leitura antes de tocar em **Adicionar**. Se não houver uma leitura útil, escreve os números manualmente.

O processamento é feito no dispositivo. Na primeira utilização, o leitor precisa de descarregar os seus ficheiros. O modo sem internet só pode usar o leitor depois desse carregamento e enquanto os ficheiros estiverem disponíveis na cache do navegador.

Nesta versão estática, a fotografia serve para ajudar a obter os números. Não é guardada como imagem permanente da tua coleção. O desempenho e a precisão variam com a imagem, o navegador e o dispositivo.

## Guardar e repor a coleção

### Fazer uma cópia

Abre **Cópia de segurança e histórico** e toca em **Copiar**, por baixo da cópia do teu álbum. Guarda o texto numa nota tua ou envia-o para uma conversa da tua escolha.

Uma cópia tem este formato:

```text
Ídolos 2026-27 · cópia: 5x2 12 77
```

Guarda códigos e quantidades. Não transporta fotografias, preferências ou o histórico completo de alterações. Faz uma cópia após alterações importantes e antes de limpar dados, mudar de navegador, instalar a app ou passar para outro dispositivo.

### Repor uma cópia

1. No dispositivo de destino, abre **Cópia de segurança e histórico**.
2. Cola o texto completo em **Repor uma cópia**.
3. Toca em **Ver diferenças** e revê as adições e retiradas.
4. Confirma em **Repor esta cópia**.

A reposição deixa as quantidades iguais às da cópia, sem as somar ao que já estava no álbum. Se necessário, consulta o histórico para desfazer a reposição.

## Dúvidas frequentes

### Abri a app noutro telemóvel e está vazia

É uma coleção diferente. Transfere a anterior com uma cópia em texto e o percurso de reposição. Não existe sincronização automática entre dispositivos na versão GitHub Pages.

### A minha família consegue acompanhar a coleção em direto?

O link familiar com atualização automática não está ativo nesta versão. Podes partilhar uma lista ou uma cópia em texto, que representa esse momento. O código do serviço opcional está documentado em [Arquitetura e alojamento](ARCHITECTURE.md).

### Posso usar sem internet?

Reabre a app depois de uma primeira visita online completa. O navegador tem de conservar a cópia dos ficheiros. Mensagens por WhatsApp e outros sites externos precisam da ligação e dos serviços respetivos; o leitor de fotografias também precisa de já ter sido carregado.

### A app diz «por guardar» ou «sem gravar»

Não assumes que a alteração ficou guardada. Mantém a página aberta, verifica o espaço e as permissões de armazenamento e guarda uma cópia do que estiver disponível. Se aparecer **dados danificados**, não limpes o armazenamento antes de pedir ajuda: podes eliminar a única cópia recuperável.

### Posso anunciar um encontro de trocas?

A app estática mostra os anúncios incluídos no projeto, mas não permite criar novos encontros diretamente. Podes propor uma correção ou inclusão através de uma [issue](https://github.com/joaobranquinho81/idolos-album/issues/new), com uma referência pública do organizador. Confirma sempre a informação antes de te deslocares.

### Encontrei um problema

Indica o dispositivo, navegador, passos para reproduzir e resultado esperado numa [issue](https://github.com/joaobranquinho81/idolos-album/issues/new). Não incluas a tua cópia de segurança, links familiares privados ou dados pessoais. Consulta [Como contribuir](../CONTRIBUTING.md).
