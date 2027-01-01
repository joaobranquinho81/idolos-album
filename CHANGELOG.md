# Alterações

## 3.8 · janeiro de 2027 · app `20270101-v22`

- **Página de entrada.** A app abre com todas as coleções numa só página: as últimas cartas em leque, um botão para voltar ao álbum aberto e os outros álbuns por baixo. Um toque abre cada um.
- A casa, ao lado do nome do álbum, e o botão Voltar do telemóvel regressam à entrada. Um link de partilha abre logo a coleção partilhada.
- A entrada só lê: nada muda nas coleções guardadas.

## 3.7 · janeiro de 2027 · app `20270101-v21`

- **A lista para enviar sai toda na mesma língua.** Num telemóvel em inglês que já usava as primeiras versões, saía metade em português. A escolha feita na própria lista continua a valer.
- Nas coleções da biblioteca, os exemplos dentro das caixas também aparecem em inglês, e o botão diz sempre «Nova coleção».
- A apresentação e o README mostram a app atual e o nome **Coleções 2027**.

## 3.6 · janeiro de 2027 · app `20270101-v20`

- **Biblioteca por ano e por país.** A lista pendente desapareceu: o país (Todos, Portugal, Reino Unido) e o ano escolhem-se em botões no topo, e as coleções aparecem arrumadas por ano, do mais recente para o mais antigo. Os anos ficam numa fila que desliza para o lado; o ano escolhido fica sempre à vista e o título de cada ano acompanha a lista.
- Uma época como 2026/27 fica no ano em que acaba, 2027. As coleções sem ano indicado ficam no fim.
- Os anos acompanham o país: só aparecem os que têm coleções nesse país. A procura e **Só as prontas** reduzem a lista sem mudar o ano escolhido.
- Deixou de haver as escolhas Anunciadas, Lançadas e À espera da lista; cada cartão continua a dizer o estado.
- Cada cartão começa pelo país, ocupa menos espaço e, nas cópias com capas, mostra a capa ao lado.
- Consultar, procurar e escolher continua a não gravar nada.
- A edição pública deixou de pedir ao site imagens do Mundial que não tem, e as novidades da app só falam do que esta edição traz. Uma cópia feita com fotografias liga-as pelos seus próprios dados ([como](docs/COPIA-PRIVADA.md)).

## 3.5 · publicada com a 3.6 · app `20270101-v17`

- **A abertura passa a ser de colecionador:** as últimas três cartas em leque, ao lado da contagem, e uma estante com a capa de cada álbum. Num álbum vazio aparecem, esbatidas, as primeiras a procurar.
- **A estante** substitui a lista de coleções: capas, progresso e um lugar vazio para a próxima.
- **Juntar uma coleção** mostra a capa, quantas cartas tem e o que acontece aos outros álbuns. A ficha da lista fica recolhida, e **Agora não** volta à biblioteca.
- **Importar ficheiros de catálogo** é uma ferramenta de administração: abre com o endereço terminado em `#administrador` e fecha num botão. Fica só nesse telemóvel.
- **Lista oficial em PDF:** quando a editora publica uma, há uma ligação nos detalhes da coleção e no álbum. Os cromos continuam organizados por secções e códigos.
- **Comunidade** tem o seu próprio botão e uma página nova, **Entre amigos**: uma tabela do álbum com as coleções de quem te deu o link, o que cada um pode dar ao outro e uma proposta de troca para enviar pelo WhatsApp. Só existe nas cópias com partilha; nada de novo sai do telemóvel.
- **Depois de uma revisão independente da abertura:** o estado da gravação lê-se sempre inteiro; a bolsa **Nova coleção** fica sempre à vista e a estante mostra o álbum aberto; tocar em EN/PT nunca abre uma carta; o leque fala de cromos nos álbuns de cromos e não diz "teus" na coleção de outra pessoa; uma recusa ao juntar uma coleção devolve a estante e explica-se sem falar de ficheiros; com o telemóvel deitado vê-se a caixa dos números.
- **Entre amigos:** a tabela atualiza-se cada vez que abres a Comunidade; um autógrafo só entra numa proposta contra outro autógrafo; quem tem as mesmas cartas fica no mesmo lugar; um amigo sem cópia guardada aparece com a razão; toques repetidos não repetem pedidos.

## 3.4 · publicada com a 3.6 · app `20270101-v16`

- **Começar mais cedo:** uma coleção abre assim que a lista principal está confirmada. Os extras por confirmar ficam nos detalhes e não a prendem.
- **39 coleções prontas, em vez de 9.** Entram, entre outras, Mundial 2026 Adrenalyn XL (630 cartas principais), Panini EFL 2026/27, Match Attax, FIFA 365 Adrenalyn XL e Futebol 2024/25 ([lista e provas](docs/COLECOES-2027.md)).
- **Uma só regra para todas**, em `ferramentas/listas.mjs`: lista da editora, duas listas iguais, ou uma lista com o total da editora. Um número em falta bloqueia; nenhum código é inventado.
- **Os extras chegam como atualização do mesmo álbum**, com as quantidades, os repetidos e as reservas intactos.
- **Botão Voltar do telemóvel:** fecha a janela ou a troca aberta, uma de cada vez, sem sair da app.
- **Abertura mais estável:** a página já não salta quando as cartas aparecem.
- **Leitura:** os botões do WhatsApp e as capas desenhadas têm mais contraste, e o aviso sobre a edição ficou simples.
- **Partilha familiar:** só os pedidos de partilha passam pela função do servidor.
- **Hello Kitty & Friends** aparecia duas vezes, com o nome inglês e o português. Passa a uma só entrada.

## 3.3 · publicada com a 3.6 · app `20270101-v15`

- **Coleções 2027:** a app passa a ter este nome. Os álbuns guardados e o endereço são os mesmos.
- **96 coleções do Reino Unido e de Portugal** numa biblioteca com procura e filtro por país. Os cartões são todos iguais; o que está por confirmar fica nos detalhes.
- **Sete listas completas** que se juntam logo: FIFA 365 2027 e 2026, Futebol 2025/26, Ídolos 2025–26, Topps Premier League 2026/27, Women's Super League 2026/27 e Women's EURO 2025.
- **Sem repetições:** dois toques, outro separador ou uma cópia reposta duas vezes dão um só álbum. Um registo evita rever e avisar duas vezes a mesma coleção.
- **Listas à parte:** a página continua leve e cada lista só é pedida ao tocar em **Adicionar**. Sem internet, fica a última lista boa.
- **Cópia privada:** pode ter fotografias nos álbuns novos e capas na biblioteca ([detalhes](docs/COLECOES-2027.md)).

## 3.2 · publicada com a 3.6 · app `20270101-v14`

- **Encontros de 2027:** 25 datas confirmadas nas páginas de quem organiza, no Reino Unido e em Portugal.
- **Lançamentos:** cada coleção mostra em que ponto está, com filtro por país.
- **Informação atualizada sem nova versão:** a app procura novidades ao abrir a Comunidade e mostra a data da última consulta. Sem ligação, fica a última informação boa ([detalhes](docs/INFORMACAO-2027.md)).

## 3.1 · publicada com a 3.6 · app `20261231-v13`

- **Cromos duplos:** um cromo que serve dois clubes conta uma vez, e qualquer das metades (`678a` ou `746a`) o encontra.
- **Álbuns com muitos clubes:** as secções começam fechadas, e escrever o nome de um clube abre-o.
- **Juntar muitos de uma vez:** o aviso ficou curto.
- **Biblioteca:** entraram Topps Premier League 2026/27 e Panini EFL 2026/27, ainda por confirmar e sem botão para adicionar ([detalhes](docs/COLECOES-INGLESAS-2026-27.md)).
- **Cópia privada:** pode levar a sua própria `biblioteca.json`.

## 3.0 · publicada com a 3.6 · app `20261231-v12`

Junta num só ramo a revisão das cópias e das prometidas, o plano para concluir o álbum, a Comunidade, a biblioteca de coleções e o que se segue. Os álbuns já guardados abrem tal como estavam.

- **Português e inglês em toda a app.** Segue a língua do telemóvel e muda no botão do topo, sem recarregar. As cartas, o histórico e as listas partilhadas não mudam com a língua.
- **As tuas fotografias das cartas.** Na janela de cada carta podes pôr a tua própria fotografia, ajustá-la ao quadro e passar logo à carta seguinte. Ficam só no telemóvel.
- **Cópia completa com as fotografias.** O ficheiro de **Guardar tudo** leva-as e repõe-nas iguais noutro telemóvel. **Desfazer** traz também de volta as fotografias de antes. Se faltar espaço ou o ficheiro estiver estragado, nada muda. As cópias antigas continuam a servir.
- Os dois botões do topo ficaram pequenos e lado a lado.
- Escrever o nome de uma seleção abre-a, em português ou em inglês.
- Quem já usa a app não volta a descarregar as imagens guardadas pelas primeiras versões.
- `construir.py --privado` faz uma cópia com dados próprios fora do repositório: [como fazer](docs/COPIA-PRIVADA.md).
- Saíram as ligações a outros sites de coleções.

Resultados e limites: [verificação da versão 3.0](docs/VERIFICATION-3.0.md).

## Collection library (31 December 2026, included in 3.0)

Adds an optional PT/EN release directory, reviewed catalogue installation, separate editorial release metadata, and safe unknown-availability handling in shared lists/QR. Current new release entries remain checklist-pending; no automatic installation or deployment.

Final review corrections: edited list-like headings that cannot be parsed now produce a warning instead of silently hiding their codes. A fresh reservation failure during QR generation clears both QR displays and refreshes all visible availability text without a recursive draw or storage write. Final Node checks: 12 service-worker, 123 regressions and 162 feature checks. Exact-commit browser scope is recorded in docs/COLLECTION-LIBRARY-2026-12-31.md.

## Candidato `20261231-v10-finish-plan` · incluído na 3.0

Este incremento partiu do ramo de revisão da versão 2.

- Plano **Concluir este álbum / Finish this album**, com códigos em falta, objetivo completo ou base quando o catálogo o permite, repetidas livres depois das promessas e secções com menos códigos em falta.
- Listas copiadas com o formato e a identidade da coleção existentes. O plano abre o modo de troca e não altera o inventário.
- Comunidade em português e inglês, com cinco eventos verificados, favoritos locais, calendário e partilha escolhida pela pessoa.
- Duplo envio simultâneo de uma promessa passa a gravar uma só vez. Secções incompletas nunca mostram 100%.
- O aviso do plano desaparece quando uma gravação recupera. Promessas ilegíveis deixam de aparecer como repetidas livres e não são substituídas por uma nova promessa.
- As mensagens das coleções próprias levam a identidade da lista. Números no título, mesmo depois de uma saudação, não viram cromos numa lista identificada.
- Testes 33 e 35 aguardam o resultado da gravação, mantendo as mesmas verificações. Os testes 01–32, incluindo o teste 02, não foram alterados neste incremento. Novos percursos 37 e 38 para o plano de conclusão e as correções da revisão independente.

Resultados e limites: [verificação do plano](docs/VERIFICATION-FINISH-PLAN-2026-12-31.md) e [plano de colaboração](docs/COLLECTIBLES-COLLABORATION.md).

## Candidato `20261231-v7-pr` · incluído na 3.0

Base: a versão 2.0.

- As cópias completas param quando há toques que não conseguiram ficar guardados. Se o álbum mudar depois da pré-visualização, mostram de novo as diferenças antes de repor.
- As cópias recusam saldos negativos e promessas superiores às repetidas disponíveis.
- As prometidas são novamente lidas dentro de uma operação coordenada entre separadores. A entrega grava o movimento e o fim da promessa em conjunto, com recuperação se a gravação falhar.
- Importação de catálogos JSON com códigos exatos, edição, fonte, secções base e opcionais, pré-visualização e cópia completa da definição. Os catálogos importados usam listas e QR; não usam o servidor de partilha familiar.
- Os toques continuam a gravar de forma síncrona ao sair. Os 36 percursos de navegador existentes mantêm-se sem alterações; novos testes de regressão complementam-nos.
- Sem novos nomes ou imagens oficiais do Mundial. Não são alteradas as chaves de armazenamento das coleções existentes nem o servidor de partilha.

Resultados e limites: [verificação deste candidato](docs/PR-V2-VERIFICATION.md).

## 2.0 · 31 de dezembro de 2026

**Uma app para todas as coleções.** Os álbuns já guardados no telemóvel abrem tal como estavam.

- Várias coleções na mesma app: Ídolos 2026–27, Mundial 2026 e as que cada pessoa criar.
- Cópia de segurança completa num ficheiro, com pré-visualização, reposição exata e forma de voltar atrás.
- Procurar cartas Ídolos pelo nome do jogador, com ou sem acentos.
- Cartas prometidas: guardar uma repetida para alguém até à entrega.
- Quatro cartas por linha no telemóvel e um lembrete para fazer a cópia.
- Código reorganizado em partes pequenas em `src/`, juntas por `construir.py`.
- 36 percursos automáticos publicados em `tests/navegador/`.
- Projeto aberto a colaborações com marcas.
- Saiu a lista de encontros de trocas, que não se podia atualizar nesta edição.

## 1.0 · 30 de dezembro de 2026

- Primeira versão pública: coleção Ídolos 2026–27, trocas por código QR, cópia em texto, leitura por fotografia e utilização sem internet.
