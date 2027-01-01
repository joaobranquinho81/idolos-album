# Lançamentos e encontros de 2027: Portugal e Reino Unido

**Última consulta das fontes:** 1 de janeiro de 2027

A app mostra lançamentos e encontros só de Portugal e do Reino Unido. O país escolhe-se à mão e não depende da língua.

## Como a informação chega à app

- Os dados revistos estão em `src/dados/comunidade.json` e `src/dados/biblioteca.json`.
- `python3 construir.py` cria `app/feeds/uk-pt.json`. A página leva também uma cópia, para funcionar sem internet.
- Ao abrir a Comunidade, a app pede esse ficheiro, no máximo durante 6 segundos.
- O ficheiro é aceite por inteiro ou recusado por inteiro. Um mais antigo, com data futura ou com um registo inválido não substitui o que já lá está.
- Sem ligação, fica a última informação boa. A página mostra sempre a data em que as fontes foram consultadas.
- Nada disto lê ou escreve os álbuns. Não há avisos automáticos no telemóvel.

Para juntar ou corrigir um encontro: muda `comunidade.json`, aumenta `contentRevision`, atualiza `checkedOn`, corre `construir.py` e os testes. Basta publicar o ficheiro novo, sem uma versão nova da app.

## Lançamentos

Cada coleção tem sete estados separados: descoberta, confirmada pela editora, anunciada, lançada, lista completa, imagens confirmadas e pronta a juntar. Nenhum implica o seguinte.

| Coleção | País | Lançamento | Lista | Imagens |
| --- | --- | --- | --- | --- |
| Topps Premier League 2026/27 | Reino Unido | À venda | Por confirmar | Sem autorização |
| Panini EFL 2026/27 | Reino Unido | 18 de novembro de 2026 | Por confirmar | Sem autorização |
| Panini FIFA 365 2027, cromos | Reino Unido | À venda | Por confirmar | Sem autorização |
| Panini FIFA 365 2027, Adrenalyn XL | Reino Unido | À venda | Por confirmar | Sem autorização |
| Topps The Red Devils 2026/27 | Reino Unido | Anunciada para 27 de janeiro de 2027 | Por confirmar | Sem autorização |
| Coleções de Portugal para 2027 | Portugal | Nenhuma confirmada pela editora | | |

## Encontros

| Fonte | Consultada | Resultado |
| --- | --- | --- |
| [UK Card Shows](https://www.ukcardshows.co.uk/tickets) | Sim | 20 encontros |
| [London Card Show](https://londoncardshow.co.uk/show-info/) | Sim | 4 encontros |
| [Coimbra Card Show](https://coimbracardshow.pt/pt) | Sim | 1 encontro, 8 e 9 de maio |
| Chase Up, Costa da Caparica, 9 de janeiro | Só em agendas | Fora da app: falta o organizador |
| Algarve Card Show, Albufeira, fevereiro | Só em agendas | Fora da app: uma indica dia 19, outra dias 20 e 21 |
| Leiria Card Show, 5 de junho | Só numa agenda | Fora da app: falta o organizador |
| Leiria TCG Expo, 5 e 6 de junho | Só numa agenda | Fora da app: falta o organizador |
| Outros organizadores e trocas locais | Não | Por procurar |

Os encontros misturam cartas de jogo, cartas desportivas e cromos. Confirma com o organizador se há trocas de cromos, o horário e o preço.
