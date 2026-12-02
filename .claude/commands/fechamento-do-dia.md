---
description: "Fechamento do dia do robô: revisão independente com zero achados, PR, CI verde e merge autorizado pelo dono"
disable-model-invocation: true
---

<!-- Roda no fim do turno B, na mesma sessão, e na rede das 18:40. A autorização de merge e as
condições dela estão na ficha `robo-em-turnos`, com a data e as palavras do dono. -->

**Sem checkpoint no fechamento.** Se o turno B o deixou ligado, pare-o agora (`TaskStop`). Com o
PR aberto, cada push dele dispararia os 8 checks e poria no PR conteúdo que ninguém revisou.
Cada correção daqui é commit de fatia, feito à mão e empurrado na hora. Sem checkpoint, commit
não empurrado morre com o container.

A regra do topo de `.claude/commands/turno.md` também vale aqui: **push recusado = outra sessão
escreveu na branch.** Não escreva mais nada, notifique e encerre.

**Quem fecha.**

- O turno B fecha até as 18:20 e nunca agenda despertar depois disso (passo 6.4).
- A rede das 18:40 só age se a branch do robô não foi integrada **e** o QUADRO dela não
  registra "dia sem merge" de hoje.
- Duas sessões nunca fecham o mesmo dia.

## 0. Há o que fechar?

1. Classifique as branches do robô como no passo 0.1 de `.claude/commands/turno.md`. Isso
   inclui apagar as já integradas e checar se há sessão viva.
   - Nenhuma não integrada → encerre sem notificar.
   - Turno B, na mesma sessão: pule a checagem de "menos de 15 min". A sessão viva na branch é
     você mesmo.
2. Se você é a rede: o dia já fechou sem merge? Então encerre sem notificar.

   ```bash
   git fetch -q origin <ela> && git show FETCH_HEAD:"$(git ls-files --full-name .claude/robo/QUADRO.md)" | grep -F "dia sem merge $(TZ=America/Sao_Paulo date +%F)"
   ```

3. Entre na branch. Se ela já existe localmente (turno B, mesma sessão), o local não pode estar
   à frente do remoto. O `switch -C` descartaria a última fatia e o QUADRO.

   ```bash
   git fetch -q origin <ela>
   git rev-parse -q --verify <ela> >/dev/null && [ -n "$(git log --oneline FETCH_HEAD..<ela>)" ] && echo "LOCAL À FRENTE: empurre antes"
   git switch -C <ela> FETCH_HEAD && git rev-parse HEAD > /tmp/robo-ultimo-push
   ```

   Se aparecer `LOCAL À FRENTE`, não rode o `switch`. Empurre com o lease do `/turno` passo 3 e
   recomece este passo.

**A rede nunca aproveita a revisão de outra sessão.** Ela refaz tudo a partir do passo 1, mesmo
com PR aberto: o texto do PR não prova que a revisão rodou.

## 1. Branch pronta

1. Não pode sobrar checkpoint. O bloco abaixo precisa imprimir `0`:

   ```bash
   set -o pipefail; git rev-parse --verify -q origin/main >/dev/null && git log --format=%s origin/main..HEAD | awk '/^wip\(checkpoint\)/{n++} END{print n+0}'
   ```

   - Sem saída, ou erro → a conferência não rodou. Isso não é `0`.
   - Número maior que zero → fatia interrompida. Termine-a ou descarte-a pelo passo 3 do
     `/turno`.
2. Rode os portões do fechamento: `sed -n '/^## 5/,/^## 6/p' .claude/commands/fechar.md`.
   Qualquer saída diferente de zero → corrija como fatia.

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
   Despache de novo. Na segunda falha, siga o caminho "sem merge" (passo 5).
4. **O executor não filtra achado.** Se você acha que um achado é falso, despache um terceiro
   revisor Opus com o achado e o diff. O achado só sai da lista se esse revisor confirmar, por
   escrito, que é falso.
5. **Zero achados de qualquer severidade, inclusive BAIXO.** É a decisão do dono de 02/12/2026.
   - Houve achado → corrija cada um como fatia (commit + push com o lease do `/turno` passo 3)
     e volte ao passo 2.1.
   - No máximo 3 ciclos. Terceiro ciclo com achado → caminho "sem merge" (passo 5), com os
     achados no QUADRO.
6. Guarde a saída literal dos revisores do ciclo que deu zero. Ela vai no PR.

## 3. Abrir o PR

Siga `.claude/commands/autopilot.md` **etapa 5**. Use o template, a trilha, as fatias, medido ×
suposto e o que o dono faz à mão. Cole a saída literal dos revisores do ciclo zero, com o SHA de
`/tmp/robo-revisado`. O corpo do PR vai num arquivo em `/tmp`.

Se já existir PR aberto para a branch, só atualize a descrição (`gh api -X PATCH .../pulls/<N>`).
Um PR fechado de um dia sem merge não se reabre: abra um novo.

## 4. CI

Siga `.claude/commands/autopilot.md` **etapa 6**: `send_later`, e verde pelo nome de cada job.

Se a etapa 6.3 de lá mudou o diff, volte ao passo 2 **deste** arquivo. A revisão vale só para o
SHA que foi revisado.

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
   - [ ] O passo 1.1 imprimiu `0` nesse SHA
3. **O merge, numa chamada só**, porque o estado do shell não passa de uma chamada para a outra.
   Ele confere `head.sha` do PR contra o revisado e funde com `sha=`, e o GitHub recusa com
   409 se o head mudou no meio:

   ```bash
   rev=$(cat /tmp/robo-revisado) && test -n "$rev" && head=$(gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .head.sha) && echo "revisado=$rev head=$head" && test "$head" = "$rev" && gh api -X PUT repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>/merge -f merge_method=merge -f sha="$rev"
   ```

   Use `merge`, não `squash`: só o commit de merge preserva uma fatia por commit (regra 6).
4. **Confira:** `gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .merged` precisa
   imprimir `true`.

**Caminho "sem merge"** — vale para qualquer caixa falsa, chamada que falhou ou ciclo 3 com
achados:

1. Feche o PR, se houver:

   ```bash
   gh api -X PATCH repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> -f state=closed
   ```

   Aberto, ele faria cada push de checkpoint de amanhã disparar os 8 checks.
2. Grave no QUADRO `dia sem merge AAAA-MM-DD — <motivo>`, commite e faça push com o lease. Esse
   registro faz a rede das 18:40 não repetir o dia.
3. `PushNotification`: "Oria: dia sem merge — <motivo curto>. Detalhe no QUADRO."
4. Encerre. O turno A de amanhã continua na mesma branch.

## 6. Depois do merge, e o relógio

1. Apague a branch integrada e não commite mais nada nela:

   ```bash
   gh api -X DELETE repos/rodrigovaroto-wq/Oria-Digital/git/refs/heads/<branch>
   ```

   É a falta da branch que diz à rede das 18:40 e ao turno A de amanhã que o dia fechou.
2. A fila do dono no QUADRO tem item novo? Então `PushNotification`, que pode ser a única do dia:
   "Oria: PR #N na main. À mão: aplicar 0305 em produção."
3. Sem fila nova, não notifique. O merge silencioso é o caso normal.
4. **O turno B não agenda despertar depois das 18:20.** Se o CI ou a revisão ainda não acabaram
   a essa hora:
   1. registre no QUADRO onde parou;
   2. commite e faça push com o lease;
   3. encerre.

   Não use "dia sem merge" aqui: a rede das 18:40 assume do passo 0.
