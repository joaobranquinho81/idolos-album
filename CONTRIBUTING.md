# Como contribuir

As contribuições mais úteis são correções verificáveis, problemas reproduzíveis e pequenas melhorias que preservem a simplicidade da app.

## Corrigir a lista de cartas

[Abre uma issue](https://github.com/joaobranquinho81/idolos-album/issues/new) e indica o código, o valor atual, a correção proposta e a referência que permite confirmá-la. Não publiques fotografias de terceiros nem material sobre o qual não tenhas autorização.

Ao alterar dados, mantém o [CSV](dados/idolos-2026-27.csv), o [JSON](dados/idolos-2026-27.json) e os dados apresentados pela app coerentes. Conserva códigos únicos e confirma as contagens por tipo. Uma correção de nome não deve mudar o código associado às coleções já guardadas.

## Relatar um problema

Inclui:

- Dispositivo e navegador, com versão se a souberes.
- Endereço usado: GitHub Pages, instalação própria ou teste local.
- Passos para reproduzir, resultado observado e resultado esperado.
- Captura apenas da parte necessária, sem dados pessoais.

Usa exemplos fictícios. Não publiques cópias de segurança, links familiares privados, credenciais ou a coleção de outra pessoa.

## Propor código ou documentação

Explica o problema e a mudança proposta. Para alterações de comportamento, descreve os percursos que testaste e os limites desses testes. Dá preferência a mudanças pequenas e legíveis, com rótulos claros, utilização por teclado e apresentação funcional em ecrãs pequenos.

Altera os ficheiros em `src/` e corre `python3 construir.py`; `app/index.html` e `app/sw.js` são gerados. Muda `VERSION` em `construir.py` quando a app mudar, e corre `npm test`.

Mantém os caminhos relativos, a coleção local e as cópias de segurança. Uma alteração ao armazenamento deve preservar as coleções existentes. Confirma que a versão estática não depende de um serviço remoto para as funções principais.

Consulta [Arquitetura e alojamento](docs/ARCHITECTURE.md) para executar e verificar o projeto. Não alteres dependências incluídas no repositório sem atualizar as respetivas atribuições e documentar a origem da alteração.

## Propor uma colaboração

Marcas, editoras, clubes, lojas e eventos podem usar o [formulário de colaboração](https://github.com/joaobranquinho81/idolos-album/issues/new?template=colaboracao.yml). As mensagens são públicas: não incluas informação confidencial.

## Direitos e atribuição

O código original usa a [licença MIT](LICENSE); os componentes de terceiros mantêm as suas licenças. A apresentação pública utiliza números, nomes e cores. Não acrescentes imagens oficiais de cartas, fotografias de jogadores, emblemas ou logótipos ao projeto sem autorização adequada.
