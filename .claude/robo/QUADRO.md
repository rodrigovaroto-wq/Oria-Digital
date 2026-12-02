# Quadro do robô

> Lido no início de todo turno (`/turno`, `/fechamento-do-dia`) e reescrito no fim. Curto de
> propósito: o histórico está no git e no `ESTADO.md`. Aqui fica só o que o próximo turno precisa
> para não reconstruir nada.

## Merge

Merge automático: DESLIGADO

<!-- Primeiros dias supervisionados (decisão do dono, 02/12/2026): o fechamento para no PR verde e
     o dono faz o merge. Para ligar, troque a linha acima por exatamente
     "Merge automático: LIGADO" — é o que o passo 5.3 do /fechamento-do-dia confere. -->

## Próximo passo exato

Primeiro turno do robô: ler os "Próximos 2 passos" no topo do
`Business Plan/06_execucao/PLANO_DE_EXECUCAO.md` e começar pelo primeiro item não bloqueado.

## Perguntas abertas ao dono

<!-- Formato: - **#<issue>** (AAAA-MM-DD, turno) — pergunta curta. Bloqueia: <item>.
     Só um espelho para leitura humana: a fonte é a lista de issues abertas com título
     "Robô:", que o passo 0.7 do /turno lê. Uma pergunta apagada daqui não some de lá. -->

Nenhuma.

## Respondidas (a registrar no registro de decisões e apagar daqui)

Nenhuma.

## Fila do dono — só ele faz (produção)

<!-- Formato: - [ ] AAAA-MM-DD — o que fazer, em ordem, e o commit/PR de origem. -->

- [ ] 2026-12-02 — Vercel, projeto do portal, Settings → Git → Ignored Build Step (Custom):
      `if [ "$VERCEL_GIT_COMMIT_REF" = "claude/robo-salvo" ]; then exit 0; else exit 1; fi`.
      Sem isso, cada foto de 10 min gera um deploy de Preview (~60 por dia).
- [ ] 2026-12-02 — GitHub, Branches: apagar `claude/robo-teste-proxy`, que sobrou de um teste
      e o proxy não deixa apagar daqui. O robô já a ignora; é só limpeza.

## Calibração (uma linha por turno)

<!-- AAAA-MM-DD turno · minutos · fatias fechadas · cortado pelo limite? (s/n) -->
