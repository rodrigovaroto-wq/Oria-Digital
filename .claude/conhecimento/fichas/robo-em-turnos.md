---
id: robo-em-turnos
tipo: doutrina
toca:
  - .claude/commands/turno.md
  - .claude/commands/fechamento-do-dia.md
  - .claude/commands/integrador.md
  - .claude/robo/checkpoint.sh
  - .claude/robo/testar-checkpoint.sh
  - .claude/robo/raias/2/QUADRO.md
  - .claude/robo/raias/3/QUADRO.md
  - portal/vercel.json
  - .claude/robo/QUADRO.md
  - .claude/robo/PROMPTS-DAS-TAREFAS.md
  - .claude/commands/relatorio-semanal.md
  - .claude/robo/verificar-robo.mjs
  - painel/lib/config.mjs
  - painel/lib/estado.mjs
---

# O robô em turnos: uma raia ativa (a 2) desde 03/12, dois turnos, foto a cada 10 min, merge sem CRÍTICO/ALTO/MÉDIO e desligado nos 2 primeiros dias

Montado em 02/12/2026, a pedido do dono: executar as fases do plano sem ninguém na frente do
computador. O dono só entra para responder pergunta ou para fazer o que é de produção.

## Decisões do dono de 03/12/2026 — valem sobre as de 02/12 abaixo

Motivo: o robô nunca tinha rodado (as tarefas abriam sessão sem o repositório) e ~45 commits de
correção não tinham sido observados em execução. O alvo deixou de ser "nunca falha" para **toda
falha é detectada, para em lugar seguro e avisa**.

| Assunto | Decisão | Onde está |
|---|---|---|
| Raias | **Só a raia 2 (Claudinho)**; 1 e 3 ficam no código, sem tarefa | `PROMPTS-DAS-TAREFAS.md`, `painel/lib/config.mjs` (`RAIAS_ATIVAS`) |
| Merge | **DESLIGADO nos 2 primeiros dias** de execução real; o dono liga | `QUADRO.md` |
| Escopo | Plano inteiro até **G0 + G1** (MVP); ao chegar, `MVP ALCANÇADO` e para | `/turno` passo 1 |
| Caminhos proibidos ao robô | as próprias regras, comandos, agentes, hooks, settings, verificadores, `CLAUDE.md`, `.github/`, `painel/` | `checkpoint.sh`, `proibido()` |
| Sessões do dono | arquivo de PR aberto ou de branch não-robô com commit em 48 h = ocupado | modo `ocupados` |
| Fila do dono | com 3 itens pendentes, nenhum item que dependa de produção | modo `fila` |
| Parada | `Robô: PARAR` do dono; **2 merges revertidos em 7 dias → o robô abre a PARAR sozinho** | modo `pausa` |
| Teste não encolhe | assert removido, `.skip`/`.only` ou teste apagado → bloqueio ao dono | modo `testes` |
| Dias ruins | 1 dia sem merge: nada de item novo; 2 seguidos: bloqueio. CI vermelho fora do diff: 1 rerun, depois bloqueio | `/turno`, `fechamento-do-dia` |
| Meta | ≥ 3 merges/semana + CI da `main` verde todo dia | modo `relatorio` |
| Revisão | **sexta 16:00**, com a issue do relatório das 05:15 | `relatorio-semanal.md` |
| Memória | o robô escreve livre; o dono poda na sexta (linhas `MEMORIA`) | modo `relatorio` |
| Autoaprimoramento | **propõe, o dono aprova**: até 3 issues `Robô: melhoria proposta` por semana | `relatorio-semanal.md` |
| Produção | o portal publica da branch **`producao`**; o dono avança na sexta | Fila do dono |
| Celular | só pergunta que bloqueia, robô parado e item novo na Fila | prompts |
| Prosa | modo citado, "passo N.M" e horários conferidos no CI | `verificar-robo.mjs` |

## Decisões do dono (02/12/2026, na conversa)

- **Três raias, uma por conta, AO MESMO TEMPO** (decisão do dono, 02/12/2026, segunda
  conversa; substitui o "outras contas são reserva" da primeira). As três trabalham no mesmo
  plano, em itens diferentes, com horários escalonados. Conta sem item independente para pegar
  encerra sem gastar limite. Os prompts estão em `.claude/robo/PROMPTS-DAS-TAREFAS.md`.

  | Raia | Conta | Branch de trabalho | Espelho de foto | Quadro |
  |---|---|---|---|---|
  | 1 | pessoal | `claude/robo-AAAA-MM-DD` | `claude/robo-salvo` | `.claude/robo/QUADRO.md` (também o compartilhado) |
  | 2 | a da montagem das raias | `claude/robo-2-AAAA-MM-DD` | `claude/robo-salvo-2` | `.claude/robo/raias/2/QUADRO.md` |
  | 3 | terceira conta | `claude/robo-3-AAAA-MM-DD` | `claude/robo-salvo-3` | `.claude/robo/raias/3/QUADRO.md` |
  | integrador | a da raia 2 | `claude/robo-integrador-AAAA-MM-DD` | `claude/robo-salvo-integrador` | — |

  A raia 1 mantém os nomes de antes porque os prompts da conta pessoal chamam `/turno A` e
  `/turno B` sem raia, e ninguém vai editá-los. Medido: a seção `raia1` de
  `.claude/robo/testar-checkpoint.sh` tem 32 asserts; a versão de uma raia (8621097) passa 28,
  e os 4 que ela reprova são correções desta montagem (fatia aberta em caminho com espaço no
  `restaurar`, hora-limite depois da meia-noite), não regressão.
- **Todos os dias, inclusive fim de semana (São Paulo):**

  | Raia | Turno A | Turno B (+ fechamento) | Rede |
  |---|---|---|---|
  | 1 | 07:40 | 12:50 | 18:40 |
  | 2 | 10:10 | 15:20 | 20:40 |
  | 3 | 05:10 | 10:20 | 16:10 |

  Integrador: 04:00, na conta da raia 2 (até 02/12/2026 era 04:30; o dono deu uma hora porque em 30 min não cabiam revisão e CI). Por que essa hora: a última sessão do dia (rede da
  raia 2) termina às 23:35, e a primeira (turno A da raia 3) começa às 05:10. Nenhuma raia está
  viva entre 04:00 e 05:05, e o integrador nunca escreve em branch com batimento vivo.

- **Modelo:** Sonnet executa. Opus fica com a estratégia (escolher item e fatias), a revisão e
  a organização (`estado-e-handoff`).
- **Merge autorizado sem o dono**, desde que tudo esteja verde **e** os dois revisores
  independentes fiquem no critério do dono: **nenhum CRÍTICO, ALTO ou MÉDIO, e no máximo 2
  BAIXO**, listados no PR (decisão de 02/12/2026, ao ligar o merge automático; até então o
  critério era zero achados de qualquer severidade, "nem que seja pequena de baixo impacto", e
  ele não convergiu em 6 ciclos de revisão da montagem). É o mesmo critério que o dono usou para
  fundir o PR das três raias.
- **Commit de tudo a cada 10 minutos**, em todos os turnos.
- **Primeiros dias supervisionados** (decisão do dono, 02/12/2026, depois de 6 ciclos de
  revisão que não convergiram a zero): o fechamento para no PR verde e o dono faz o merge. A
  chave é a linha `Merge automático: DESLIGADO|LIGADO` do QUADRO. O dono liga depois de um ou
  dois dias limpos. Este PR de montagem entrou na main com os achados médios e baixos do
  último ciclo listados nele, por exceção do dono ao critério de zero achados.
- **Merge automático LIGADO de 02/12 a 03/12/2026; DESLIGADO de novo em 03/12** (ver a tabela do topo). Histórico: (decisão do dono, depois do merge do PR #323 das
  três raias, que entrou com 1 ALTO e 4 MÉDIO conhecidos no fluxo "desfazer item" da reserva,
  listados no PR). Com a chave ligada, o fechamento de cada raia funde sozinho com CI verde e
  o critério de revisão acima, e o integrador funde um PR por vez. Os achados abertos do #323
  foram resolvidos no PR seguinte, com a decisão "cancelar = parar e manter".
- **Issues:** o robô pode abrir, comentar e fechar as issues dele neste repositório (perguntas,
  bloqueios, reservas). Fechar foi autorizado em 02/12/2026, com os prompts novos da raia 1.
- **Allowlist de `.claude/settings.json`:** autorizada pelo dono. Ela é **ampla de propósito**:
  `Bash(node:*)` e `Bash(git:*)` liberam qualquer coisa que esses dois executem, inclusive
  apagar arquivo ou forçar push. Vale para toda sessão do repositório, não só para o robô. As
  proibições do robô (force-push na branch de trabalho, produção) estão no `/turno`, não na
  allowlist.

## O que a plataforma impõe (medido em 02/12/2026)

- **O proxy git aceita push em branch `claude/robo-*`.** Testado com uma branch descartável.
- **O proxy não deixa apagar branch.** `git push --delete` e `DELETE git/refs` voltam com 403.
  Por isso o robô nunca apaga branch. Quem apaga é a opção "Automatically delete head branches"
  do GitHub. O dono a ligou em 02/12/2026 (medido depois: `delete_branch_on_merge: true`). Se
  ela for desligada, cada dia fundido deixa uma branch, e o turno a
  reconhece como concluída pelo PR fundido com a mesma ponta: 2 chamadas `gh api` a mais por
  branch velha, por turno.
- **O proxy não aceita ref fora de `refs/heads`** (403). Por isso a foto vai para uma branch.
- **Issue, comentário, fechar e abrir PR e merge passam pelo proxy.** Testado com pedidos
  inválidos, que voltam com 422/404 e não com 403.
- **O laço recebe a hora-limite do turno** (raia 1: A 12:30, B 17:45, rede 21:35; as outras em "Por que cada número") e sai calado depois
  dela. Sem isso, um turno cortado pelo limite de uso deixava o laço vivo por até 110 min depois do último religamento (6600 s na versão de
  então), e o
  turno seguinte lia "batimento 9 min" e desistia (revisor, ciclo 5). O laço também é religado
  antes de cada despacho de agente, porque só pode ser religado com a sessão livre.
- **Tarefa em segundo plano morre no limite de tempo do harness:** 30 min por padrão, 2 h no
  máximo. Por isso o laço do checkpoint roda com `timeout: 7200000`, sai sozinho antes de passar de 6300 s (com fotos de 600 s, aos 100 min)
  pedindo para ser religado, e o turno religa sempre que a tarefa termina.
- **A Vercel faz um Preview a cada push em qualquer branch.** Sem filtro, seriam ~60 previews
  por dia em cada espelho de raia (A ~29 fotos + B ~30) e ~7 no do integrador (04:00–05:05). O
  painel ignorava só `claude/robo-salvo`; desde as raias, `portal/vercel.json` tem um
  `ignoreCommand` para `claude/robo-salvo*` (espelhos e `claude/robo-salvo-bloqueio-<n>`; o root
  directory do projeto é `portal`, `portal/README.md`). Medido na Vercel de verdade em
  02/12/2026: a foto 0a276a6 em `claude/robo-salvo-2` voltou "Canceled by Ignored Build Step".

## Por que cada número

- **A sessão não vê o medidor de uso.** Por isso ela não "para antes do limite" lendo o
  medidor. Ela para por relógio. As janelas de 5 h vão de S a S+5h (raia 1: A 07:40–12:40 e B 12:50–17:50).

  Os limites derivam do início de cada sessão, para que a raia 1 dê exatamente os números de
  antes das raias e as outras herdem as mesmas folgas:

  | Sessão (início) | Para de abrir fatia | Hora-limite | Último despacho | Revisão começa até | Parada dura | Laço até |
  |---|---|---|---|---|---|---|
  | Turno A (S) | 210 min | S+4h20 | S+3h50 | — | — | S+4h50 |
  | Turno B (S) | 150 min | S+3h00 | — | S+4h10 | S+4h50 | S+4h55 |
  | Rede (R) | — | — | — | R+2h05 | R+2h50 | R+2h55 |
  | Integrador | — | — | — | 04:40 | 05:00 | 05:05 |

  | Raia | A: limite / laço / despacho | B: limite / revisão / parada / laço | Rede: revisão / parada / laço |
  |---|---|---|---|
  | 1 | 12:00 / 12:30 / 11:30 | 15:50 / 17:00 / 17:40 / 17:45 | 20:45 / 21:30 / 21:35 |
  | 2 | 14:30 / 15:00 / 14:00 | 18:20 / 19:30 / 20:10 / 20:15 | 22:45 / 23:30 / 23:35 |
  | 3 | 09:30 / 10:00 / 09:00 | 13:20 / 14:30 / 15:10 / 15:15 | 18:15 / 19:00 / 19:05 |

  - **S+4h50 no laço do A** deixa 20 min até o B (que começa em S+5h10 nas três raias): um A
    cortado aparece ao B como batimento de 20 min ou mais, e o B entra.
  - **S+4h55 no laço do B** fica dentro da janela de 5 h da conta (S+5h).
  - **Nenhum horário de tabela passa da meia-noite** (o mais tarde é 23:35, laço da rede da
    raia 2), mas uma sessão atrasada pode passar. Por isso o `checkpoint.sh` lê uma hora-limite
    mais de 12 h à frente como a de ontem (`hora 23:30` às 00:10 = PASSOU; antes dava FALTAM
    1400 min), e o "dia sem merge" usa a data do início da sessão.
  - A rede vê o batimento do B com 20 min ou mais: a última foto do B sai no "Salvar e sair",
    entre S+4h50 e S+5h. Raia 2: 20:20 → 20:40 = 20 min; raias 1 e 3: 50 min. Contra o limite
    de 15 min, a folga é de 5 min na raia 2 se a última revisão terminar até a parada dura —
    premissa não medida: um despacho de revisão longo empurra a foto, e a rede notifica e
    encerra.

  Na 2ª versão, o B ia até 18:20 (330 min), e o fechamento caía numa 3ª janela todo dia
  (revisor, ciclo 4). A foto de 10 min limita a perda se o limite cortar mesmo assim.
- **A rede de cada raia é quase sempre silenciosa.** Ela só age com três condições juntas:
  - há branch ativa;
  - o quadro da raia não registra "dia sem merge" de hoje;
  - o batimento tem 15 min ou mais.

  Ela nunca cria branch.
- **Os "commits a cada 10 min" são FOTOS num espelho, não commits na branch de trabalho.** A foto
  é um commit feito num índice temporário, com o HEAD como pai, e vai por force-push para o
  espelho da raia (`claude/robo-salvo`, `-salvo-2`, `-salvo-3`, `-salvo-integrador`).
  - **Por que fora da branch:** as três primeiras versões commitavam `wip(checkpoint)` na própria
    branch e fundiam com reset e force-push. Três ciclos de revisão acharam 11, 10 e 6 defeitos,
    a maior parte nesse mecanismo: wip enterrado, lease velho, descarte que apagava perguntas,
    commit no meio de merge. Pela regra "três correções falhas param a linha e questionam a
    arquitetura", o mecanismo saiu. Na branch de trabalho só entram commits de fatia, com push
    simples.
  - **A lógica delicada é um script testado**, `checkpoint.sh`, com os modos `laco`, `uma`,
    `batimento` e `restaurar`, e não comandos em prosa para o Sonnet reinterpretar.
- **A foto também é o batimento e o seguro do commit que não subiu.** Ela sai a cada volta,
  mesmo com a árvore igual. Com menos de 15 min, há sessão viva, e o turno que chega para. O
  push da foto leva junto os commits de fatia ainda não empurrados. O modo `restaurar` decide
  pelo parentesco da foto:
  - pai igual à ponta → restaura a árvore;
  - ponta ancestral do pai → avança até os commits que não subiram;
  - pai ancestral da ponta → foto velha;
  - divergente → para.

  Foto de outra branch é ignorada. Erro de rede nunca vira "sem foto": na versão anterior, um
  fetch falho fazia a foto limpa sobrescrever a única cópia de uma fatia cortada.
- **O PR só abre no fechamento.** O `suites.yml` roda em `pull_request` e em push na `main`. O
  PR que ficar aberto é fechado pelo caminho "sem merge" ou pelo turno A seguinte. O merge é
  `merge`, não `squash`, para preservar as fatias.
- **A pergunta não bloqueia, e mora no GitHub.** O robô notifica e segue para o próximo item. A
  fonte das perguntas abertas é a lista de issues com título `Robô:`, não o QUADRO.
  - Cada pergunta traz contexto, alternativas, recomendação e o item que bloqueia.
  - A resposta é livre, como o dono pediu: comentar, combinar ou propor outra alternativa.
  - O turno lê o corpo e a conversa inteira, em ordem.
  - **O GitHub não notifica o dono:** o robô age com o login dele, e ninguém é avisado das
    próprias ações. O aviso vem pelo app do Claude.
- **O dono e o robô usam o mesmo login no GitHub.** O que os separa é o prefixo `[robô]` nos
  comentários do robô.
- **Listar branches por `git/matching-refs`, não por `branches?per_page=100`.** O repositório
  tinha 134 branches em 02/12/2026, e a do robô podia cair na página 2.
- **O merge vai com `sha=<revisado>`, numa chamada só.** Se o head do PR mudar depois da
  conferência, o GitHub recusa com 409.
- **O critério tem que ser do revisor, não do executor.**
  - Quem descarta um achado é um terceiro revisor Opus.
  - A lente de número tem despacho próprio.
  - Sem a linha `ACHADOS: <n>`, o revisor conta como "não rodou" (regra 7).
  - Toda volta depois de correção recomeça no passo 1 do fechamento, que roda os portões de
    novo.

## As raias: reserva, arquivos compartilhados, integrador

- **Batimento por raia.** O `batimento` lê só o espelho da própria raia; outra raia viva é
  normal. Com um espelho só, a foto da raia 2 sobrescrevia a da 1: a 1 lia "viva" e desistia, e
  o `restaurar` dela dava IGNORADA e perdia a fatia. Medido: a versão de uma raia reprova 9 dos
  14 asserts da seção `raias` do `testar-checkpoint.sh`. A raia sai do NOME da branch, dentro
  do script: não há como fotografar no espelho de outra raia.
- **Reserva de item por issue.** Antes de executar, a raia abre
  `Robô: trabalho — <item> [raia N]` com o item, as fatias e a lista de arquivos e pastas que o
  Plan (Opus) escreve a partir da trilha, com os derivados. O Plan recebe as reservas abertas de
  todas as raias e só escolhe item que não dependa de item reservado e não integrado e que tenha
  arquivos totalmente disjuntos das reservas das outras raias (regra do
  `Arquitetura do Sistema/5 Prompts/03-onda-paralela.md`). Duas raias que reservam no mesmo
  minuto: `checkpoint.sh colisao` deixa a reserva mais antiga (número menor) e a mais nova se
  libera. Reserva sem lista de arquivos colide com tudo, porque não há como provar que é
  disjunta.
- **Arquivo fora da reserva para o item.** O `checkpoint.sh fora` compara o que a branch mudou
  (contra o merge-base com a main, então o que veio da main não conta) com a união das reservas
  abertas da raia, antes de cada commit de fatia e no fechamento. Fora → issue
  `Robô: bloqueio — … [raia N]` e "Salvar e sair".
- **Arquivos compartilhados:** `ESTADO.md`, `PLANO_DE_EXECUCAO.md`, `grafo.jsonl`, `HANDOFF.md`.
  Não contam na reserva (`colisao`). As raias não editam os três de texto, e o `fora` os acusa
  mesmo se alguém os reservar: o agente `estado-e-handoff`, por definição, edita ESTADO e plano, e
  passava calado. O `/fechar` das raias grava o resumo no "Resumo desta branch" do quadro da
  raia, e o integrador consolida. O `grafo.jsonl` é derivado: num conflito, se regera.
- **Fatia parada por FORA sai da foto.** `checkpoint.sh guardar <issue>` a guarda em
  `claude/robo-salvo-bloqueio-<issue>` antes do descarte. Na foto, ela voltava a cada turno e
  abria o mesmo bloqueio todo dia.
- **O fechamento não funde se a main andou** desde a revisão (`/tmp/robo-main-revisada` contra
  `ls-remote main`). As janelas se sobrepõem (a rede da raia 3 cobre o B da raia 1), e o `sha=`
  só protege o head do PR, não a main com que ele se junta.
- **O que a reserva aceita** (ciclo 2 de revisão): `[` não é glob (rotas `[id]` do Next, 56 dos
  206 arquivos de `portal/src`); `*` e `?` são, e viram "sem lista". Pasta nova sem `/` cujo
  último nome não tem ponto é pasta. A raia pode trocar a linha "Migration mais nova" do
  `ESTADO.md` e nada mais nele: o `Supabase/test/run.sh` do CI reprova PR com migration nova sem
  ela. `.claude/memory/MEMORY.md` e `Business Plan/07_decisoes/README.md` são de acréscimo: não
  se reservam e, num conflito, ficam as duas entradas. Perguntas e bloqueios se leem paginados
  (`checkpoint.sh perguntas`), como as reservas.
- **O PR leva no título só as reservas concluídas** (seção `## Concluída` no corpo da reserva,
  escrita ao commitar a última fatia; o modo `reservas` a mostra `[CONCLUÍDA]`). Um comentário
  não servia: nenhum leitor do script lê comentários.
  Com todas as abertas no título, o merge de um dia fechava a reserva de um item pela metade, e
  a raia perdia os arquivos dele no meio (ciclo 3 de revisão).
- **Fatia feita = commit vivo com a linha `Reserva: #<r> fatia <k>`** (`checkpoint.sh fatias`).
  "Algum commit parecido na história" marcava concluído item revertido, item refeito depois de
  descartado, e fatia de nome comum ("regerar o grafo" casa 13 commits da main). Decisão do dono
  que pede trabalho a mais vira fatia numerada nova na reserva. **Cancelar = parar e manter**
  (decisão do dono, 02/12/2026): o robô nunca reverte. A reserva ganha `## Descartada` ANTES de
  qualquer comentário (um corte no meio não perde a decisão) e **fica aberta para sempre**: ela é
  o registro do cancelamento, que o Plan das três raias recebe em todo turno. Ela segura os
  arquivos só enquanto a branch da raia dona tem fatia dela fora da main (o `colisao` confere,
  e na dúvida segura); depois disso, é só registro. Achado de revisão em fatia de item
  cancelado não é corrigido: vira bloqueio para o dono escolher entre retomar e "reverter". O dono a fecha para retomar o
  item. Para tirar o código, o dono pede um item "reverter X"; o robô só o lembra pela Fila.
  Por que tão simples: três versões de descarte automático e três de registro do cancelamento
  pelo integrador (seção no quadro, linha conferida, comentário ligado ao PR) acharam, cada uma,
  um defeito novo na revisão seguinte.
- **A reserva só fecha quando a consolidação dela está na main.** Fechada no merge do PR da
  raia, com o PR do integrador ainda esperando o dono, o Plan das outras raias via o item
  pendente no plano da main e sem reserva, e o refazia.
- **Clone raso.** O container clona raso; o `/turno` e o integrador fazem `--unshallow` no
  passo 0, e o `fora` também, senão uma branch que atravessa dias não tem merge-base com a main.
- **Quadro compartilhado.** A linha `Merge automático` e a "Fila do dono" moram só no quadro da
  raia 1. A chave é lida da main (`git grep -q '^Merge automático: LIGADO$' origin/main`), porque
  é lá que o dono a troca. `git grep` não tem `-x`: com ele, o comando sai com erro, o
  `&& echo ligado` nunca imprime, e LIGADO seria lido como DESLIGADO (medido em 02/12/2026).
  A "Fila do dono" é a única seção que outras raias editam; num conflito, as duas linhas ficam.
- **Perguntas e bloqueios levam a marca da raia.** Cada raia lê e responde só as suas; todas
  entram no Plan de todas, porque uma pergunta bloqueia um item. O bloqueio de uma raia não para
  o merge de outra. Issue sem marca é de antes das raias e vale para todas.
- **Fechamento por raia.** Cada raia fecha a própria branch no próprio turno B, com o PR
  próprio. O título traz a raia e as reservas (`#n`); é por ele que o integrador fecha a
  reserva quando o PR entra na main. Antes da revisão, a branch é atualizada com a main: derivado
  se regera, ESTADO/plano/"Fila do dono" mantêm as duas entradas, outro conflito → "sem merge".
- **O integrador** (`.claude/commands/integrador.md`), às 04:00: atualiza com a main os PRs
  abertos das raias (numa worktree à parte, porque o laço do integrador fotografa a branch dele),
  fecha as reservas integradas, consolida ESTADO e plano num PR próprio e, com o merge automático
  LIGADO, funde um PR de cada vez no SHA atual. Atualizar muda o SHA: a revisão e o CI da raia
  deixam de valer para o head, e o integrador refaz a revisão antes de fundir.

## O que o robô NUNCA faz

Aplicar migration em produção, republicar o n8n ou fazer deploy. O auto mode já recusou
aplicar migration mesmo com autorização (ver `.claude/memory/auto-mode-recusa-migration-producao.md`).
Esses itens vão para a "Fila do dono" do QUADRO.

## Limites conhecidos (ainda não medidos)

- **`PushNotification` só chega ao telefone se o Remote Control estiver conectado.** As tarefas
  agendadas também têm o push de fim de execução ligado, e ele é a garantia. No pior caso, a
  pergunta chega ao fim do turno, não na hora.
- **O modo de permissão da sessão agendada não foi verificado.** Se aparecer um pedido de
  permissão fora da allowlist, o turno para nele até a janela acabar. A 1ª execução assistida
  mostra.
- **Data e hora em UTC na máquina.** Toda hora sai de `checkpoint.sh - hora` e toda data de
  `checkpoint.sh - data` (desde 03/12/2026: fuso `America/Sao_Paulo` dentro do script, não −3
  fixo, porque um horário de verão que volte quebraria o −3 calado). `date` puro está proibido:
  na rede, às 21:30 de São Paulo, ele dá o dia seguinte (medido), e às 12:51 dá 15:51. O fuso
  com horário de verão não tem como ser provado por fixture: o teste prova só o caso de hoje.
- **Os orçamentos de 210/150 min são palpites.** A linha de calibração dos quadros os mede.
  Ajuste depois de 7 dias, com o número no commit.
- **A janela do integrador é de 1 h (04:00–05:00)** para atualizar PRs, consolidar, revisão
  (dois Opus) e CI (5–7 min). Na parada dura, o PR do integrador fica aberto e o de amanhã
  continua nele.
- **O ignoreCommand da Vercel foi verificado depois do merge do #323:** a foto 0a276a6 em
  `claude/robo-salvo-2` voltou "Canceled by Ignored Build Step".
