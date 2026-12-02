---
description: "Fechamento do dia do robô: revisão independente com zero achados, PR, CI verde e merge autorizado pelo dono"
disable-model-invocation: true
---

<!-- Roda no fim do turno B, na mesma sessão. A tarefa das 18:40 é a rede de segurança: só age se
o turno B não terminou. A autorização de merge e as condições dela estão na ficha
`robo-em-turnos`, com a data e as palavras do dono. -->

## 0. Há o que fechar?

Ache a branch do robô como no passo 0.1 de `.claude/commands/turno.md`.

- Nenhuma `claude/robo-*` fora da main → nada a fazer. Encerre sem notificar.
- Já tem PR aberto para ela? → `gh api 'repos/rodrigovaroto-wq/Oria-Digital/pulls?head=rodrigovaroto-wq:<branch>&state=open'`.
  Se tiver, vá direto ao passo 4.

Fora do turno B (rede das 18:40), ligue o relógio e o checkpoint como no passo 0 do `/turno`:

```bash
date +%s > /tmp/robo-inicio
```

## 1. Branch pronta

1. `git log --oneline origin/main..HEAD --grep='^wip(checkpoint)'` precisa vir **vazio**.
   Se vier algo, é fatia interrompida: termine-a ou reverta-a (`/turno` passo 0.4).
2. Rode os portões do fechamento: `sed -n '/^## 5/,/^## 6/p' .claude/commands/fechar.md`.
   Qualquer saída diferente de zero → corrija como fatia (passo 3 do `/turno`).

## 2. Revisão final independente — critério do dono: ZERO achados

Siga `.claude/commands/revisar.md` sobre **`origin/main...HEAD`**, o diff do dia inteiro. O
revisor roda com `model: "opus"`. Você, o executor, nunca é o revisor.

**Zero achados de qualquer severidade, inclusive BAIXO.** É a decisão do dono de 02/12/2026.

- Houve achado → corrija cada um como fatia própria e rode de novo a revisão, sobre o diff inteiro.
- No máximo 3 ciclos. Terceiro ciclo com achado → **sem PR e sem merge**:
  1. registre os achados no QUADRO, em "Próximo passo exato";
  2. faça push;
  3. `PushNotification`: "Oria: dia sem merge — N achado(s) após 3 revisões. Detalhe no QUADRO.";
  4. encerre. O turno A de amanhã começa por eles.

## 3. Abrir o PR

Siga `.claude/commands/autopilot.md` **etapa 5**. Use o template, a trilha, as fatias, medido ×
suposto e o que o dono faz à mão. Escreva "Revisão independente: 0 achados no ciclo N".

## 4. CI

Siga `.claude/commands/autopilot.md` **etapa 6**: `send_later`, e verde pelo nome de cada job.

Se o passo 3 de lá mudou o diff, volte ao passo 2 **deste** arquivo. A revisão vale só para o diff
que foi revisado.

## 5. Merge — só com TUDO isto verdadeiro, conferido agora

- [ ] Cada job de `suites.yml` com `success` pelo nome; Sonar `success`; `get_status` `success`
- [ ] A última revisão, sobre o diff atual (`git rev-parse HEAD` igual ao revisado), deu zero achados
- [ ] Os portões do passo 1.2 deram saída zero neste HEAD
- [ ] Nenhum `wip(checkpoint)` em `origin/main..HEAD`
- [ ] O PR não tem conflito (`mergeable: true`)

Uma caixa falsa → sem merge, QUADRO e `PushNotification` com o motivo.

Todas verdadeiras:

```bash
gh api -X PUT repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>/merge -f merge_method=merge
```

Use `merge`, não `squash`: o commit de merge preserva uma fatia por commit (regra 6), como nos PRs
do dono. Depois, confira `merged: true` em `gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>`.

## 6. Depois do merge

1. A fila do dono no QUADRO tem item novo? Então `PushNotification`, que pode ser a única do dia:
   "Oria: PR #N na main. À mão: aplicar 0305 em produção."
2. Sem fila nova, não notifique. O merge silencioso é o caso normal.
3. Pare o checkpoint com `TaskStop`. Não comite mais nada na branch integrada: o turno A de
   amanhã abre outra.
