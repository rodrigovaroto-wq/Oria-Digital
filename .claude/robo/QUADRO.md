# Quadro do robô — raia 1 e quadro compartilhado

> Lido no início de todo turno da raia 1 (`/turno A`, `/turno B`, `/fechamento-do-dia`) e reescrito
> no fim. As seções "Merge" e "Fila do dono" valem para as três raias. Curto de
> propósito: o histórico está no git e no `ESTADO.md`. Aqui fica só o que o próximo turno precisa
> para não reconstruir nada.

## Merge

Merge automático: DESLIGADO

<!-- DESLIGADO por decisão do dono em 03/12/2026: o robô nunca rodou de verdade (as tarefas
     agendadas abriam sessão sem acesso ao repositório), e os 2 primeiros dias de execução real
     são supervisionados — o fechamento para no PR verde e o dono faz o merge. O dono religa
     depois de 2 dias com o fechamento rodando (item na Fila abaixo).
     Antes: LIGADO por decisão do dono em 02/12/2026, na sessão que montou as três raias (PR #323): o
     fechamento funde sozinho com CI verde e os revisores sem CRÍTICO, ALTO ou MÉDIO e com no
     máximo 2 BAIXO (critério do dono, 02/12/2026), e o integrador funde um
     PR por vez no SHA atual. Antes disso, primeiros dias supervisionados: o fechamento parava no
     PR verde e o dono fazia o merge. Para ligar, troque a linha acima por exatamente
     "Merge automático: LIGADO" — é o que o passo 5.3 do /fechamento-do-dia e o passo 5 do
     /integrador conferem, lendo a linha DA MAIN: a troca vale depois que entra na main. -->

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

<!-- Formato: - [ ] AAAA-MM-DD — o que fazer, em ordem, e o commit/PR de origem. [raia N]
     Seção COMPARTILHADA: as três raias escrevem aqui, uma linha por item, terminada pela marca
     da raia. Num conflito de merge, mantenha as linhas dos dois lados. -->

- [x] 2026-12-02 — Vercel: um push em `claude/robo-salvo-2` NÃO gera Preview. Conferido depois do
      merge do #323: o commit de foto 0a276a6 voltou com o status "Canceled by Ignored Build
      Step" (`portal/vercel.json`, padrão `claude/robo-salvo*`).
- [ ] 2026-12-03 — Conta da raia 2 (Claudinho): recriar as tarefas pelo
      `.claude/robo/GUIA-DO-DONO.md`, escolhendo o repositório — turno 2A 10:10, 2B 15:20, rede
      20:40, integrador 04:00 e o relatório semanal (sexta 05:15). Apagar toda tarefa "Oria robô"
      das contas pessoal e da raia 3 (decisão de 03/12: uma raia só).
- [ ] 2026-12-03 — Depois de 2 dias com o fechamento da raia 2 rodando: trocar a linha do topo
      para `Merge automático: LIGADO` (por PR).
- [ ] 2026-12-03 — Vercel, projeto do portal: branch de produção = `producao`, criada a partir da
      `main`. A `main` deixa de publicar o portal; você avança a `producao` na revisão de sexta.
- [ ] 2026-12-03 — GitHub, Settings → Branches, regra para `main`: exigir os checks do CI
      (cada job do `suites.yml` e o Sonar) e "branch atualizada antes do merge".
- [ ] 2026-12-03 — GitHub, Settings → Moderation → Interaction limits: limitar issues e
      comentários a colaboradores. Dura 6 meses: renovar em 2026-06-03.
- [ ] 2026-12-03 — Toda sexta, 16:00: a revisão semanal pela issue `Robô: relatório semanal`
      (merges, meta, reverts, poda da memória, calibração, melhorias propostas).
- [ ] 2026-12-02 — GitHub, Branches: apagar `claude/robo-teste-proxy`, que sobrou de um teste
      e o proxy não deixa apagar daqui. O robô já a ignora; é só limpeza.

## Resumo desta branch

<!-- O /fechar da raia 1 grava aqui o resumo de cada rodada (o que mudou, medido × suposto, o
     commit), em vez de editar ESTADO.md e o plano. O integrador o lê do merge do PR. Branch nova
     começa com esta seção vazia. -->

Nenhum.

## Calibração (uma linha por turno)

<!-- AAAA-MM-DD turno · minutos · fatias fechadas · cortado pelo limite? (s/n) -->
