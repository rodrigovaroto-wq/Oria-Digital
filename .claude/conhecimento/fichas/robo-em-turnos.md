---
id: robo-em-turnos
tipo: doutrina
toca:
  - .claude/commands/turno.md
  - .claude/commands/fechamento-do-dia.md
  - .claude/robo/checkpoint.sh
  - .claude/robo/QUADRO.md
---

# O robô em turnos: dois turnos por dia, checkpoint de 10 min, merge só com zero achados

Montado em 02/12/2026, a pedido do dono: executar as fases do plano sem ninguém na frente do
computador. O dono só entra para responder pergunta ou para fazer o que é de produção.

## Decisões do dono (02/12/2026, na conversa)

- **Uma conta só: a pessoal.** As tarefas agendadas e o GitHub ficam nela. Não há rodízio
  entre contas.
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

## Por que cada número

- **A sessão não vê o medidor de uso.** Por isso ela não "para antes do limite" lendo o
  medidor. Ela para por relógio:
  - turno A: 210 min;
  - turno B: 150 min, depois o fechamento;
  - um turno de 5h tem 300 min.

  O checkpoint de 10 min limita a perda, se o limite cortar mesmo assim.
- **O fechamento fica dentro do turno B**, e não numa janela própria às 18:40. Uma terceira
  janela de 5h por dia gasta o limite semanal que o dono quer preservar. A tarefa das 18:40 só
  age se o turno B não terminou.
- **O PR só abre no fechamento.** O `suites.yml` roda em `pull_request` e em push na `main`.
  Antes do PR, os ~25 pushes de checkpoint por turno custam zero check. Com o PR aberto, cada
  push dispararia 8 checks e cancelaria o anterior.
- **Os checkpoints são fundidos no commit da fatia** (`reset --soft` e `--force-with-lease`,
  só na branch do robô, antes do PR). Assim, "commit a cada 10 min" e a regra 6 ("uma fatia por
  commit") convivem na main. O merge é `merge`, não `squash`, para preservar as fatias.
- **A pergunta não bloqueia.** O robô registra a pergunta no QUADRO, notifica e segue para o
  próximo item. Um turno parado esperando resposta queima a janela sem trabalho nenhum.

## O que o robô NUNCA faz

Aplicar migration em produção, republicar o n8n ou fazer deploy. O auto mode já recusou
aplicar migration mesmo com autorização (ver `.claude/memory/auto-mode-recusa-migration-producao.md`).
Esses itens vão para a "Fila do dono" do QUADRO.

## Limites conhecidos (ainda não medidos)

- **`PushNotification` só chega ao telefone se o Remote Control estiver conectado.** As tarefas
  agendadas também têm o push de fim de execução ligado, e ele é a garantia. No pior caso, a
  pergunta chega ao fim do turno, não na hora.
- **Os orçamentos de 210/150 min são palpites.** A linha de calibração do QUADRO os mede. Ajuste
  depois de 7 dias, com o número no commit.
