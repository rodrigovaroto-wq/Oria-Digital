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

- **A conta pessoal roda as tarefas agendadas.** O dono vai criar tarefas também em outras
  contas, com os prompts de `.claude/robo/PROMPTS-DAS-TAREFAS.md`. Elas precisam de horários
  que não se sobreponham, porque a branch do robô é uma só.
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
- **Issues:** o robô pode abrir e comentar issues neste repositório para perguntar.
- **Permissões:** o dono autorizou a allowlist de `.claude/settings.json`.

## Por que cada número

- **A sessão não vê o medidor de uso.** Por isso ela não "para antes do limite" lendo o
  medidor. Ela para por relógio:
  - turno A: 210 min;
  - turno B: 150 min, depois o fechamento;
  - um turno de 5h tem 300 min.

  A foto de 10 min limita a perda, se o limite cortar mesmo assim.
- **O fechamento fica dentro do turno B**, e não numa janela própria às 18:40. Uma terceira
  janela de 5h por dia gasta o limite semanal que o dono quer preservar. A tarefa das 18:40 só
  age em três condições juntas:
  - a branch do robô não foi integrada;
  - o QUADRO não registra "dia sem merge" de hoje;
  - o batimento tem 15 min ou mais.
- **Os "commits a cada 10 min" são FOTOS num espelho, não commits na branch de trabalho.** A foto
  é um commit feito num índice temporário, com o HEAD como pai. Ela vai por force-push para
  `<branch>-salvo`, que guarda só a última. As três primeiras versões commitavam
  `wip(checkpoint)` na própria branch e depois fundiam esses commits na fatia, com reset e
  force-push. Três ciclos de revisão independente acharam 11, 10 e 6 defeitos, quase todos
  nesse mecanismo:
  - wip enterrado por um commit normal, e o fechamento nunca chegava a zero;
  - lease velho que virava alarme falso a cada hora-limite;
  - descarte que apagava as perguntas do QUADRO;
  - checkpoint commitando marcadores de conflito no meio de merge.

  Pela regra "três correções falhas param a linha e questionam a arquitetura", o mecanismo
  saiu inteiro. Na branch de trabalho só entram commits de fatia, com push simples. Não há
  fusão nem force-push ali, e nenhum wip chega à main.
- **A foto também é o batimento.** Ela sai a cada volta, mesmo com a árvore igual. Foto com
  menos de 15 min = há sessão viva na branch, e o turno que chega para e notifica. O pai da foto
  diz se ela ainda vale:
  - pai igual à ponta, com árvore diferente → o turno anterior foi cortado, e a foto é
    restaurada;
  - pai diferente → a foto é velha e já está coberta por commits.
- **O PR só abre no fechamento.** O `suites.yml` roda em `pull_request` e em push na `main`.
  As fotos vão para o espelho, que nunca tem PR, e custam zero check. O PR que ficar aberto é
  fechado pelo caminho "sem merge" ou pelo turno A do dia seguinte, para que os pushes do dia
  não disparem os 8 checks. O merge é `merge`, não `squash`, para preservar as fatias.
- **A pergunta não bloqueia, e mora no GitHub.** O robô notifica e segue para o próximo item. Um
  turno parado esperando resposta queima a janela sem trabalho nenhum. A fonte das perguntas
  abertas é a lista de issues com título `Robô:`, e não o QUADRO: um descarte de fatia não pode
  apagar uma pergunta.
  - Cada pergunta traz contexto, alternativas, recomendação e o item que bloqueia. A resposta é
    livre, como o dono pediu: comentar, combinar ou propor outra alternativa, não só selecionar.
  - O turno lê o corpo e a conversa inteira, em ordem. Na 2ª versão ele lia só os comentários
    do dono, e "a segunda" chegava sem a pergunta a que se referia.
  - **O GitHub não notifica o dono:** o robô age com o login dele, e ninguém é avisado das
    próprias ações. O aviso vem pelo app do Claude.
- **O dono e o robô usam o mesmo login no GitHub.** O que os separa é o prefixo `[robô]` nos
  comentários do robô. Sem ele, a recomendação do próprio robô virava "resposta do dono"
  (revisor, ciclo 2).
- **Uma branch, uma sessão.** O orçamento em minutos é disciplina do próprio Sonnet. Por isso
  há travas duras:
  - hora-limite: A às 12:00, B às 16:30;
  - o batimento de 15 min;
  - o fechamento não começa revisão depois das 17:50 e para às 18:20.

  Push recusado na branch de trabalho significa outra sessão nela. O robô para e notifica, sem
  fetch e sem merge.
- **Listar branches por `git/matching-refs`, não por `branches?per_page=100`.** O repositório
  tinha 134 branches em 02/12/2026, e a do robô podia cair na página 2.
- **PR do robô fundido à mão: use o método `merge`, ou apague a branch.** Squash deixa
  `ahead_by` > 0. O `/turno` também reconhece pelo PR fundido com a mesma ponta.
- **O merge vai com `sha=<revisado>`, numa chamada só.** Se o head do PR mudar depois da
  conferência, o GitHub recusa com 409. Em chamadas separadas, o shell perdia o `$rev` e mandava
  `sha` vazio.
- **Zero achados tem que ser do revisor, não do executor.** O `revisar.md` deixa o chamador
  filtrar achados. Por isso, no fechamento:
  - quem descarta um achado é um terceiro revisor Opus;
  - a lente de número tem despacho próprio;
  - sem a linha `ACHADOS: <n>`, o revisor conta como "não rodou" (regra 7).

## O que o robô NUNCA faz

Aplicar migration em produção, republicar o n8n ou fazer deploy. O auto mode já recusou
aplicar migration mesmo com autorização (ver `.claude/memory/auto-mode-recusa-migration-producao.md`).
Esses itens vão para a "Fila do dono" do QUADRO.

## Limites conhecidos (ainda não medidos)

- **`PushNotification` só chega ao telefone se o Remote Control estiver conectado.** As tarefas
  agendadas também têm o push de fim de execução ligado, e ele é a garantia. No pior caso, a
  pergunta chega ao fim do turno, não na hora.
- **O push para `claude/robo-*` pode ser recusado pelo proxy git da nuvem**, que conhece a
  branch fixada pelo harness. Isso não foi verificado. O passo 0.2 do `/turno` prova o push
  antes de trabalhar e para se ele for recusado.
- **O modo de permissão da sessão agendada não foi verificado.** A allowlist não cobre `sed`,
  `awk`, `cat`, `test` e `echo`, que os passos usam. O classificador do auto mode recusou que o
  agente os incluísse, mesmo com a autorização do dono (02/12/2026); quem inclui é o dono. Se
  a sessão agendada rodar em modo com pedido de permissão, o turno para no primeiro deles até
  a janela acabar.
- **Clone raso.** A integração de uma branch se pergunta ao GitHub (`compare`, `ahead_by`),
  nunca ao `merge-base` local. Num clone de profundidade 50, uma branch integrada há 60 commits
  aparecia como não integrada (reproduzido pelo revisor).
- **Os orçamentos de 210/150 min são palpites.** A linha de calibração do QUADRO os mede. Ajuste
  depois de 7 dias, com o número no commit.
