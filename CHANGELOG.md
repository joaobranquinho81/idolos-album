# Alterações

## Em revisão · candidato `20261231-v7-pr`

Base: commit `0a2d7594d60f78cb8a308aef700594579d8e8730`. Estas alterações estão num ramo de revisão; não representam uma atualização dos sites publicados.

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
