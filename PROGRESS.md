# Progresso: Coleções 2027

**Atualizado:** 1 de janeiro de 2027 · **App:** `20270101-v22` · **Estado:** versão 3.8, a do ramo principal

## Resultados

| Prova | Resultado | Como se confirma |
| --- | --- | --- |
| Ler as mesmas fontes duas vezes não acrescenta nada | Passa | `registo.cjs` |
| Saquetas, latas e caixas dão um só álbum | Passa | `registo.cjs` |
| Edições diferentes ficam separadas; cromos e Adrenalyn não se misturam | Passa | `catalogue-library-model.cjs` |
| Mudar de língua não cria outra coleção | Passa | Percurso 39 |
| Uma coleção igual não volta a avisar | Passa | `registo.cjs` |
| Lista incompleta: aparece e não se junta | Passa | Percurso 39 |
| Lista completa sem fotografias: junta-se logo | Passa | Percurso 47 |
| Lista principal confirmada com extras por confirmar: junta-se; os extras chegam depois e nada muda | Passa | Percurso 48 e `listas.cjs` |
| Botão Voltar fecha o que está aberto e nunca cancela a mudança de álbum | Passa | Percurso 49 |
| Abertura com as últimas cartas e a estante; importar só para administração; lista oficial como ligação | Passa | Percurso 50 |
| Entre amigos: tabela, trocas possíveis e proposta, sem escrever no álbum nem no serviço | Passa na cópia com partilha | Percurso 51 |
| Biblioteca por ano e por país, sem lista pendente; consultar não grava nada | Passa | Percurso 52 e `catalogue-library-model.cjs` |
| Abertura afinada depois da revisão independente: nada cortado, bolsa à vista, porta do administrador de ponta a ponta | Passa | Percurso 53 |
| A edição pública não pede imagens que não tem nem anuncia fotografias; uma cópia com fotografias traz as suas | Passa | Percursos 54 e 43, `imagens-interface.cjs` |
| Código errado ou lista trocada: nada muda | Passa | `catalogue-library-ui.cjs` |
| Dois toques, dois separadores, página antiga | Passa | Percurso 47 |
| 2 012 coleções: desenha 24 e procura depressa | Passa | Percurso 47 |
| Uma fonte falha: fica a última informação boa | Passa | `service-worker.cjs` |
| Cópia reposta duas vezes: mesmas quantidades e reservas | Passa | Percurso 47 |
| Filtro por país nos encontros, lançamentos e biblioteca | Passa | Percursos 39 e 46 |
| Fotografias na edição pública | Bloqueado | Falta a autorização das editoras |
| iPhone e Android físicos | V22 confirmada pelo responsável do projeto | Confirmação recebida em 1 de janeiro de 2027; não equivale a uma bateria completa de testes por dispositivo. |
| Listas contra uma caderneta na mão | Por testar | |

Percursos no navegador: 54 passam e 2 não se aplicam à edição pública, porque só existem na cópia com partilha. Nessa cópia passam os 56.

## Versões de referência

- V22 (3.8): [commit confirmado](https://github.com/joaobranquinho81/idolos-album/commit/633849429890b1eada97fe7ff9d6f76d1522d8a3).
- V21 (3.7): [commit anterior, recuperável](https://github.com/joaobranquinho81/idolos-album/commit/a21b8345237eed2b51f34fdb83c50f9493649236).
- A confirmação em dois telemóveis foi comunicada pelo responsável do projeto. Não foram fornecidos modelos, versões do sistema, matriz de testes ou evidência independente. A edição exata usada nesses testes não foi identificada; não se presume que todos os cenários da edição pública tenham sido validados.

## Falta

1. Conferir pelo menos uma lista nova com a caderneta.
2. Comparar o Mundial 2026 Adrenalyn XL com o PDF oficial e explicar o cromo em falta da EFL.
3. Encontrar a lista principal das 57 coleções à espera e confirmar os extras das que já abriram.
4. Pedir autorização às editoras para nomes e imagens.
5. Rever o inglês com um leitor nativo.
