# Central Oria

Um app num único arquivo HTML para navegar o projeto inteiro: abre com dois cliques, sem servidor
e sem instalar nada. Cinco áreas:

| Área | O que mostra | De onde vem |
|---|---|---|
| **Início** | o objetivo, o problema, a prioridade em vigor, os próximos passos e o modelo de receita | extraído do `MODELO_DE_NEGOCIO_E_ESTRATEGIA.md` e do `PLANO_DE_EXECUCAO.md` na geração |
| **Mapas** | o atlas inteiro (Hoje, Caminho, Destino), o workflow do produto v0.3.0 e o registro de decisões v0.1.6 | `../Atlas do sistema/` e os dois HTML vigentes do `Business Plan/` |
| **Frentes** | as fases e trilhas do plano, item a item, com o detalhe de cada um | `PLANO_DE_EXECUCAO.md`, pelo mesmo leitor do atlas |
| **Organograma** | o dono e os papéis humanos, os 11 agentes do produto e os 7 agentes de desenvolvimento | escrito à mão em `gerar-central.mjs` (`organograma` e `DET_ORG`) |
| **Biblioteca** | todo `.md` do repositório, renderizado, com busca (atalho: `/`) | as pastas do repositório, na geração |

## Gerar

```bash
node "Apresentações/Central Oria/gerar-central.mjs"
```

O arquivo sai sempre em `Apresentações/Central Oria/saida/Central-Oria.html` (a pasta `saida/` é
ignorada pelo git). O caminho é fixo de propósito: o gerador não aceita caminho vindo da linha de
comando.

Sem dependência nova: só Node. Os documentos são lidos direto das pastas, pulando o que o
`.gitignore` já exclui (dependências, build, cópias de agente, pastas de saída); conferido em
02/12/2026, a lista bate arquivo a arquivo com o que o git versiona (257 de 257). O arquivo tem cerca de 4,3 MB,
porque carrega o texto de todos os documentos. As fontes da marca vêm do Google Fonts; sem
internet o app funciona igual, com as fontes do sistema. Os arquivos `.pdf`, `.pptx` e `.xlsx`
não entram: a Biblioteca os lista com o link para o GitHub.

O HTML gerado **não** é versionado, pelo mesmo motivo do atlas: é derivado, e derivado
versionado sem portão de `git diff` no CI envelhece em silêncio. Ele é uma fotografia do
repositório no momento em que foi gerado (a data aparece no topo do menu). Para ver o estado do
dia, gere de novo.

## As travas

O gerador para com erro em vez de montar um app incompleto com cara de completo (regra 7):

- um documento `.md` vazio;
- menos de 100 documentos (a leitura partiu da pasta errada);
- um dos dois documentos visuais vigentes não existe mais no caminho esperado;
- uma seção do Business Plan usada no Início mudou de nome;
- um item do plano que não cai em nenhuma frente.

Medidas não-vazias em 02/12/2026: cada uma, sabotada de propósito, reprovou com a própria
mensagem (5 de 5). Restaurado, o gerador monta os 232 documentos, e todos renderizam sem
falha e sem link cru sobrando (conferido no Chromium, documento a documento).

## Arquivos

| Arquivo | Papel |
|---|---|
| `gerar-central.mjs` | lê o repositório e monta o arquivo; o organograma está aqui |
| `central.js` | o comportamento: rotas, markdown, busca, frentes, organograma, painel de detalhe |
| `central.css` | o layout; as cores e fontes vêm do motor do atlas (`../Atlas do sistema/motor.mjs`) |

**O que mudar quando o projeto mudar:** documento novo entra sozinho. Um documento visual vigente
novo (uma versão nova do workflow ou do registro de decisões) precisa ser trocado na lista
`VISUAIS` do gerador; a trava acusa quando o antigo sai do lugar.
