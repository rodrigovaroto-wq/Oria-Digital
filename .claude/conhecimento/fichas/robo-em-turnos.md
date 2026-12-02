---
id: robo-em-turnos
tipo: doutrina
toca:
  - .claude/commands/turno.md
  - .claude/commands/fechamento-do-dia.md
  - .claude/robo/checkpoint.sh
  - .claude/robo/QUADRO.md
  - .claude/robo/PROMPTS-DAS-TAREFAS.md
---

# O robô em turnos: dois turnos por dia, foto a cada 10 min, merge só com zero achados

Montado em 02/12/2026, a pedido do dono: executar as fases do plano sem ninguém na frente do
computador. O dono só entra para responder pergunta ou para fazer o que é de produção.

## Decisões do dono (02/12/2026, na conversa)

- **A conta pessoal roda as tarefas agendadas.** Outras contas são **reserva nos mesmos
  horários**, nunca ligadas ao mesmo tempo que a pessoal. Os prompts estão em
  `.claude/robo/PROMPTS-DAS-TAREFAS.md`. As horas-limite são fixas, e a branch do robô é uma só.
- **Todos os dias, inclusive fim de semana:**

  | Hora (São Paulo) | O que roda |
  |---|---|
  | 07:40 | turno A |
  | 12:50 | turno B, que termina com o fechamento |
  | 18:40 | rede de segurança |

- **Modelo:** Sonnet executa. Opus fica com a estratégia (escolher item e fatias), a revisão e
  a organização (`estado-e-handoff`).
- **Merge autorizado sem o dono**, desde que tudo esteja verde **e** o revisor independente
  tenha rodado sem encontrar nenhuma falha, "nem que seja pequena de baixo impacto". O critério
  é **zero achados de qualquer severidade**. É mais duro que o `/autopilot`, que aceita
  MÉDIO/BAIXO nomeados no PR.
- **Commit de tudo a cada 10 minutos**, em todos os turnos.
- **Primeiros dias supervisionados** (decisão do dono, 02/12/2026, depois de 6 ciclos de
  revisão que não convergiram a zero): o fechamento para no PR verde e o dono faz o merge. A
  chave é a linha `Merge automático: DESLIGADO|LIGADO` do QUADRO. O dono liga depois de um ou
  dois dias limpos. Este PR de montagem entrou na main com os achados médios e baixos do
  último ciclo listados nele, por exceção do dono ao critério de zero achados.
- **Issues:** o robô pode abrir e comentar issues neste repositório para perguntar.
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
- **O laço recebe a hora-limite do turno** (A 12:30, B 17:45, rede 21:35) e sai calado depois
  dela. Sem isso, um turno cortado pelo limite de uso deixava o laço vivo por até 110 min depois do último religamento (6600 s na versão de
  então), e o
  turno seguinte lia "batimento 9 min" e desistia (revisor, ciclo 5). O laço também é religado
  antes de cada despacho de agente, porque só pode ser religado com a sessão livre.
- **Tarefa em segundo plano morre no limite de tempo do harness:** 30 min por padrão, 2 h no
  máximo. Por isso o laço do checkpoint roda com `timeout: 7200000`, sai sozinho antes de passar de 6300 s (com fotos de 600 s, aos 100 min)
  pedindo para ser religado, e o turno religa sempre que a tarefa termina.
- **A Vercel faz um Preview a cada push em qualquer branch.** Seriam ~60 previews por dia só
  das fotos. A Vercel precisa ignorar o espelho (Ignored Build Step para `claude/robo-salvo`).
  É configuração do dono, fora do repositório.

## Por que cada número

- **A sessão não vê o medidor de uso.** Por isso ela não "para antes do limite" lendo o
  medidor. Ela para por relógio. As janelas de 5 h são A 07:40–12:40 e B 12:50–17:50.

  | Turno | Para de abrir fatia | Hora-limite | Revisão começa até | Parada dura |
  |---|---|---|---|---|
  | A | 210 min | 12:00 | — | — |
  | B | 150 min | 15:50 | 17:00 | 17:40 |
  | Rede | — | — | 20:45 | 21:30 |

  Na 2ª versão, o B ia até 18:20 (330 min), e o fechamento caía numa 3ª janela todo dia
  (revisor, ciclo 4). A foto de 10 min limita a perda se o limite cortar mesmo assim.
- **A rede das 18:40 é quase sempre silenciosa.** Ela só age com três condições juntas:
  - há branch ativa;
  - o QUADRO não registra "dia sem merge" de hoje;
  - o batimento tem 15 min ou mais.

  Ela nunca cria branch.
- **Os "commits a cada 10 min" são FOTOS num espelho, não commits na branch de trabalho.** A foto
  é um commit feito num índice temporário, com o HEAD como pai, e vai por force-push para
  `claude/robo-salvo`.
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
- **Zero achados tem que ser do revisor, não do executor.**
  - Quem descarta um achado é um terceiro revisor Opus.
  - A lente de número tem despacho próprio.
  - Sem a linha `ACHADOS: <n>`, o revisor conta como "não rodou" (regra 7).
  - Toda volta depois de correção recomeça no passo 1 do fechamento, que roda os portões de
    novo.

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
  `date -d '3 hours ago' +%F`. `date` puro está proibido: na rede, às 21:30 de São Paulo, ele dá
  o dia seguinte (medido), e às 12:51 dá 15:51.
- **Os orçamentos de 210/150 min são palpites.** A linha de calibração do QUADRO os mede. Ajuste
  depois de 7 dias, com o número no commit.
