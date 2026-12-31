# Candidato de revisão: cópias, prometidas e catálogos

**Data:** 31 de dezembro de 2026  
**Base:** `0a2d7594d60f78cb8a308aef700594579d8e8730`  
**Ramo:** `fix/v2-copias-promessas-catalogos`  
**Versão gerada:** `20261231-v8-pr`  
**Estado:** proposta para revisão; não publicada nos sites existentes.

## Alterações verificadas nos módulos

As cópias completas deixam de avançar quando a gravação dos últimos toques falha. A confirmação volta a ler os dados e apresenta uma nova revisão se o álbum ou as prometidas mudaram entretanto. A validação recusa saldos negativos e promessas que, somadas, ultrapassem as repetidas disponíveis.

As prometidas são lidas novamente dentro de um bloqueio partilhado pelos separadores. A confirmação de uma entrega prepara o movimento e o fim da promessa antes de gravar. Falhas de espaço não apresentam uma troca concluída: os valores anteriores são repostos, ou fica um registo de recuperação e a página bloqueia novas alterações. Uma recuperação numa página já carregada exige reabertura antes de reutilizar movimentos ou definições que ficaram em memória.

O importador usa a interface `SET` existente. Guarda a definição separada dos movimentos, mantém códigos como `00`, `AU-1` e `POR 15`, distingue base e opcionais e permite repor o catálogo num telemóvel vazio através da cópia completa. Recusa mudanças de edição sob o mesmo identificador, remoção de códigos existentes, referências perigosas e alterações posteriores à revisão. A pesquisa por nome continua a funcionar nas duas caixas sem juntar cartas. O seletor permite escolher novamente o mesmo ficheiro corrigido.

Os catálogos importados usam listas e QR com identificador e revisão. O servidor opcional de partilha familiar mantém o seu contrato anterior; não recebe estes catálogos. Referências de imagem importadas ficam como metadados. O modelo contém apenas uma coleção inventada, sem nomes ou imagens oficiais.

## Fotografias do Mundial

O candidato inclui agora a ligação dos códigos exatos a pacotes opcionais de fotografias locais, com carregamento por seleção, recuperação de falhas e cache separada. A chegada de uma fotografia atualiza os elementos de imagem sem substituir o botão que está focado ou a receber um toque. A janela mostra sempre a carta atualmente aberta. Fotografias esbatidas, cores e quantidades usam os estilos e movimentos existentes.

Não foram incluídos os ficheiros de imagem ou nomes novos. O pacote guardado tem 980 fotografias de origem Cromos; a autorização escrita ou as fotografias fornecidas pelo proprietário continuam por anexar, conforme o requisito da revisão de aceitação. A aprovação para prosseguir foi recebida no chat, sem ser apresentada como licença do terceiro. [Estado, formato e próximo passo](MUNDIAL-IMAGES.md).

## Resultado executado

| Verificação | Resultado |
| --- | --- |
| `python3 construir.py --verificar` | Passou: HTML e service worker correspondem a `src/`. |
| `node tests/service-worker.cjs` | 12 grupos de verificações passaram (os 7 anteriores e 5 do Mundial). Incluem análise sintática e isolamento das caches por âmbito. São testes em memória, não testes de utilização offline num telefone. |
| `npm run test:regressao` | **123 passaram, 0 falharam**: 5 de ciclo de vida, 25 de prometidas/transações/reposição em texto, 20 de cópia completa, 27 de catálogos, 36 do carregador de imagens e 10 da apresentação de imagens. |
| 36 percursos em `tests/navegador/` | **Não executados:** o Chromium do Playwright não está instalado neste ambiente. A tentativa de instalação recebeu HTTP 403. O processo parou antes do primeiro caso. |
| `npm test` completo | Código de saída **1**, devido à ausência do executável de navegador, depois de passarem a construção, os 12 grupos de verificações do service worker e as 123 regressões. Não é um resultado verde da suite completa. |
| iPhone/Safari e Android/Chrome físicos | Não testados neste candidato. |
| Publicação ou atualização dos sites | Não efetuada. |

As regressões usam os módulos reais em contextos Node/VM isolados, armazenamento em memória, falhas de quota e separadores simulados. Não substituem a execução de interface no navegador. Nenhuma usa coleções reais de uma pessoa, serviços pagos ou pedidos a terceiros.

### Integridade da base

Os 36 ficheiros de casos e os 3 ficheiros de apoio do navegador estão iguais, byte a byte, aos do commit de base. O teste **02** não foi alterado. Também ficaram iguais `06-album.js`, `19-tocar.js`, a configuração original, os dados Ídolos, o Worker, os cabeçalhos e os estilos de fotografias. O service worker e o seu teste receberam a cache opcional do Mundial. Mantêm-se `X-Frame-Options: DENY` e `frame-ancestors 'none'` no ficheiro de configuração Cloudflare; isto não prova a sua aplicação no GitHub Pages.

O HTML é reconstruído a partir de `src/`; não é uma página guardada pelo navegador. SHA-256 de `app/index.html`:

```text
ba6c81da31050ba9ec3dabd1f1da630750f5900277c1bc792d042f6843535611
```

O resumo estruturado está em [PR-V2-VERIFICATION.json](PR-V2-VERIFICATION.json).

## Limites antes de integrar ou publicar

1. Executar os 36 percursos originais com Chromium disponível, incluindo 02, 27, 31, 33, 34, 35 e 36. Os percursos do serviço familiar exigem a cópia com `--partilha`; o de fotografia exige a imagem de teste do proprietário, que não é distribuída.
2. Verificar no navegador a importação, a cópia num dispositivo vazio, a utilização offline e a atualização sobre uma instalação existente. Verificar também Safari e Chrome em telefones reais.
3. O bloqueio cobre as operações avançadas que o usam. Os escritores antigos de movimentos, incluindo a gravação síncrona ao sair e a união por eventos de armazenamento, não estão todos serializados por esse bloqueio. A edição simultânea noutros separadores durante reposição ou recuperação continua a ser uma limitação concreta a validar antes de publicar.
4. Os códigos e fotografias já existentes não são renomeados nem removidos. Este PR não inclui imagens ou nomes novos do Mundial. Uma futura transcrição deve usar apenas fotografias fornecidas, conservar os números impressos e marcar o ilegível com `?`; não completar nomes por memória ou pela internet.

## Reproduzir

```sh
python3 construir.py --verificar
node tests/service-worker.cjs
npm run test:regressao

# Com as dependências e o Chromium instalados:
npm test
node tests/navegador/apoio/run.mjs --only=02,27,31,33,34,35,36
```

O registo da versão publicada anteriormente permanece em [VERIFICATION.md](VERIFICATION.md). Os resultados desse registo não foram reutilizados como prova deste candidato.
