# Quadro do robô — raia 1 e quadro compartilhado

> Lido no início de todo turno da raia 1 (`/turno A`, `/turno B`, `/fechamento-do-dia`) e reescrito
> no fim. As seções "Merge" e "Fila do dono" valem para as três raias. Curto de
> propósito: o histórico está no git e no `ESTADO.md`. Aqui fica só o que o próximo turno precisa
> para não reconstruir nada.

## Merge

Merge automático: LIGADO

<!-- LIGADO por decisão do dono em 02/12/2026, na sessão que montou as três raias (PR #323): o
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
- [ ] 2026-12-02 — Conta pessoal: colar nas 3 tarefas da raia 1 os prompts novos de
      `.claude/robo/PROMPTS-DAS-TAREFAS.md` (autorizam fechar as issues do robô). [raia 1]
- [ ] 2026-12-02 — GitHub, Branches: apagar `claude/robo-teste-proxy`, que sobrou de um teste
      e o proxy não deixa apagar daqui. O robô já a ignora; é só limpeza.

## Resumo desta branch

<!-- O /fechar da raia 1 grava aqui o resumo de cada rodada (o que mudou, medido × suposto, o
     commit), em vez de editar ESTADO.md e o plano. O integrador o lê do merge do PR. Branch nova
     começa com esta seção vazia. -->

Nenhum.

## Cancelados pelo dono

<!-- Só o integrador escreve aqui (/integrador passo 3.3), uma linha por item cancelado:
     - <item> (reserva #<R>, decisão da #<n>, AAAA-MM-DD) — o que já tinha entrado fica
     O Plan das três raias recebe esta seção em todo turno e nunca escolhe um item listado.
     Para retomar um item, o dono apaga a linha dele e pede o item de novo (reserva nova); o
     integrador não a regrava, porque lê o registro no comentário da reserva antiga. -->

Nenhum.

## Calibração (uma linha por turno)

<!-- AAAA-MM-DD turno · minutos · fatias fechadas · cortado pelo limite? (s/n) -->
