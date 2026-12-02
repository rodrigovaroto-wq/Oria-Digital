---
description: "Fechamento do dia do robô: revisão independente com zero achados, PR, CI verde e merge autorizado pelo dono"
disable-model-invocation: true
---

<!-- Roda no fim do turno B, na mesma sessão, e na rede das 18:40. A autorização de merge e as
condições dela estão na ficha `robo-em-turnos`, com a data e as palavras do dono. -->

As três regras do topo de `.claude/commands/turno.md` valem aqui. Em especial: o push da branch
de trabalho é sempre simples, e push recusado significa outra sessão na branch. Recusado → siga
o caminho "sem merge" (passo 5) e encerre.

O checkpoint fica ligado durante o fechamento. A foto vai para o espelho `-salvo`, que não tem
PR e não dispara CI. A data dela é o batimento que a rede das 18:40 lê.

## Quem fecha, e até quando

- **Turno B.** Fecha na mesma sessão.
  - Não começa ciclo de revisão depois das 17:50.
  - Às 18:20, pare onde estiver, mesmo no meio do CI:
    1. `TaskStop` do checkpoint;
    2. registre no QUADRO onde parou;
    3. commite só o QUADRO e faça push;
    4. encerre.

    Não feche o PR: a rede das 18:40 assume.
- **Rede das 18:40.** Só age se a branch do robô não foi integrada, se o QUADRO não registra
  "dia sem merge" de hoje, e se o batimento tem 15 minutos ou mais.
- O caminho "sem merge" (passo 5) **sempre fecha o PR**. O turno A de amanhã também fecha um
  PR esquecido (`/turno` passo 0.5). Assim, PR aberto nunca atravessa a noite.

## 0. Há o que fechar?

**Turno B.** Continue na branch em que está, com o checkpoint ligado. Confirme que tudo foi
empurrado:

```bash
git push origin HEAD && test -z "$(git status --porcelain)" && echo pronto
```

Sem `pronto`: há fatia aberta. Termine-a e commite, ou descarte-a com
`git reset -q --hard HEAD`. Depois, repita o bloco. Push recusado → regra 2 do `/turno`.

**Rede das 18:40.**

1. Faça os passos 0.1 a 0.4 do `/turno`. Eles classificam as branches, checam o batimento,
   provam o push, restauram a foto e ligam o checkpoint.
   - Nenhuma branch não integrada → encerre sem notificar.
   - Batimento de menos de 15 min → o turno B passou das 18:20. Notifique e encerre.
2. O dia já fechou sem merge? Então pare o checkpoint e encerre sem notificar:

   ```bash
   grep -F "dia sem merge $(TZ=America/Sao_Paulo date +%F)" .claude/robo/QUADRO.md
   ```

3. Foto restaurada no passo 0.3 do `/turno` → é fatia aberta. Termine-a e commite, ou
   descarte-a, como no bloco do turno B.

**A rede nunca aproveita a revisão de outra sessão.** Ela refaz tudo a partir do passo 1, mesmo
com PR aberto: o texto do PR não prova que a revisão rodou.

## 1. Branch pronta

1. Árvore limpa e remoto igual ao HEAD:

   ```bash
   test -z "$(git status --porcelain)" && test "$(git ls-remote origin "refs/heads/$(git branch --show-current)" | cut -f1)" = "$(git rev-parse HEAD)" && echo branch-pronta
   ```

   Sem `branch-pronta` → volte ao passo 0.
2. Rode os portões do fechamento: `sed -n '/^## 5/,/^## 6/p' .claude/commands/fechar.md`.
   Qualquer saída diferente de zero → corrija como fatia (commit + `git push`) e repita.

## 2. Revisão final independente — critério do dono: ZERO achados

1. Grave o SHA que vai ser revisado: `git rev-parse HEAD > /tmp/robo-revisado`.
2. Despache **dois** revisores em Opus, com o diff `origin/main...HEAD` (o dia inteiro):
   - `subagent_type: "revisor-defeito-silencioso"`, `model: "opus"`: a lente do defeito
     silencioso;
   - `subagent_type: "revisor-defeito-silencioso"`, `model: "opus"`: a lente "Fidelidade do
     número" de `.claude/commands/revisar.md`, colada no prompt. Aqui ela tem despacho
     próprio: o executor não aplica lente nenhuma.

   Peça a cada um que termine com a linha literal `ACHADOS: <n>`, seguida do que verificou.
3. **Sinal positivo.** Sem a linha `ACHADOS:`, o revisor não rodou. Isso não é zero achados.
   Despache de novo. Na segunda falha, siga o caminho "sem merge".
4. **O executor não filtra achado.** Se você acha que um achado é falso, despache um terceiro
   revisor Opus com o achado e o diff. O achado só sai da lista se esse revisor confirmar, por
   escrito, que é falso.
5. **Zero achados de qualquer severidade, inclusive BAIXO.** É a decisão do dono de 02/12/2026.
   - Houve achado → corrija cada um como fatia (commit + `git push`) e volte ao passo 2.1.
   - No máximo 3 ciclos. Terceiro ciclo com achado → caminho "sem merge", com os achados no
     QUADRO.
6. Guarde a saída literal dos revisores do ciclo que deu zero. Ela vai no PR.

## 3. Abrir o PR

Siga `.claude/commands/autopilot.md` **etapa 5**, menos o passo 5.1 de lá: o push já foi feito,
e recusado é a regra 2. Use o template, a trilha, as fatias, medido × suposto e o que o dono faz
à mão. Cole a saída literal dos revisores do ciclo zero, com o SHA de `/tmp/robo-revisado`. O
corpo do PR vai num arquivo em `/tmp`.

Se já existir PR aberto para a branch, só atualize a descrição (`gh api -X PATCH .../pulls/<N>`).
Um PR fechado de um dia sem merge não se reabre: abra um novo.

## 4. CI

Siga `.claude/commands/autopilot.md` **etapa 6**: `send_later`, e verde pelo nome de cada job.
Três diferenças:

- `send_later` nunca para depois das 18:20.
- "Relate e pare" de lá vira o caminho "sem merge" daqui.
- Correção de CI é fatia: commit + `git push`. Ela muda o SHA, então volte ao passo 2 **deste**
  arquivo. A revisão vale só para o SHA revisado.

**Despertou e `/tmp/robo-revisado` não existe** (o container foi trocado)? Volte ao passo 0.
Nunca recrie esse arquivo com `git rev-parse HEAD`: ele registra o que foi revisado, não o que
está no HEAD.

## 5. Merge — só com TUDO isto verdadeiro, conferido agora

1. **`mergeable`.**

   ```bash
   gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .mergeable
   ```

   - Vazio ou `null` → o GitHub ainda está calculando. Consulte de novo até 3 vezes, com 5 s
     entre as consultas.
   - Só `false` conta como caixa falsa.
2. **As caixas.**
   - [ ] Cada job de `suites.yml` com `success` pelo nome; Sonar `success`; `get_status`
         `success`. Tudo no SHA de `/tmp/robo-revisado`
   - [ ] Os dois revisores do último ciclo, sobre esse SHA, deram `ACHADOS: 0`
   - [ ] Os portões do passo 1.2 deram saída zero nesse SHA
3. **O merge, numa chamada só**, porque o estado do shell não passa de uma chamada para a outra.
   Ele confere `head.sha` do PR contra o revisado e funde com `sha=`, e o GitHub recusa com
   409 se o head mudou no meio:

   ```bash
   rev=$(cat /tmp/robo-revisado) && test -n "$rev" && head=$(gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .head.sha) && echo "revisado=$rev head=$head" && test "$head" = "$rev" && gh api -X PUT repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>/merge -f merge_method=merge -f sha="$rev"
   ```

   Use `merge`, não `squash`: só o commit de merge preserva uma fatia por commit (regra 6).
4. **Confira:** `gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .merged` precisa
   imprimir `true`.

**Caminho "sem merge"** — vale para qualquer caixa falsa, chamada que falhou, push recusado ou
ciclo 3 com achados:

1. Feche o PR, se houver:

   ```bash
   gh api -X PATCH repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> -f state=closed
   ```

2. Push recusado? Pule para o item 3. Senão, grave no QUADRO
   `dia sem merge AAAA-MM-DD — <motivo>`, commite só o QUADRO e faça push. O registro faz a
   rede das 18:40 não repetir o dia.
3. `TaskStop` do checkpoint.
4. `PushNotification`: "Oria: dia sem merge — <motivo curto>. Detalhe no QUADRO."
5. Encerre. O turno A de amanhã continua na mesma branch.

## 6. Depois do merge

1. **Pare o checkpoint primeiro** (`TaskStop`). Se ele rodar depois, recria o espelho
   apagado.
2. Apague a branch e o espelho, e não commite mais nada:

   ```bash
   gh api -X DELETE repos/rodrigovaroto-wq/Oria-Digital/git/refs/heads/<branch>
   gh api -X DELETE repos/rodrigovaroto-wq/Oria-Digital/git/refs/heads/<branch>-salvo
   ```

   É a falta da branch que diz à rede das 18:40 e ao turno A de amanhã que o dia fechou.
3. Avise o dono só se houver fila nova:
   - A fila do dono no QUADRO tem item novo? Então `PushNotification`, que pode ser a única do
     dia: "Oria: PR #N na main. À mão: aplicar 0305 em produção."
   - Sem fila nova, não notifique. O merge silencioso é o caso normal.
