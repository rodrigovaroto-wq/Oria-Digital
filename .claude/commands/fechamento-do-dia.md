---
description: "Fechamento do dia do robô: revisão independente com zero achados, PR, CI verde e merge autorizado pelo dono"
disable-model-invocation: true
---

<!-- Roda no fim do turno B, na mesma sessão, e na rede das 18:40. A autorização de merge e as
condições dela estão na ficha `robo-em-turnos`, com a data e as palavras do dono. -->

As regras do topo de `.claude/commands/turno.md` valem aqui, inclusive a 3 (push recusado) e o
"Salvar e sair" (passo 4.2 de lá).

O checkpoint fica **ligado** durante o fechamento. A foto vai para o espelho, que não tem PR e
não dispara CI, e a data dela é o batimento que impede duas sessões de fecharem o mesmo dia.
Sempre que a tarefa dele terminar, siga o passo 0.5 do `/turno`.

## Relógio — quem fecha, e até quando

| Quem | Último ciclo de revisão começa até | Parada dura | Na parada dura |
|---|---|---|---|
| Turno B | 17:00 | 17:40 | "Salvar e sair". **Não feche o PR**: a rede assume |
| Rede das 18:40 | 20:45 | 21:30 | Caminho "sem merge" (passo 5) |

- **A hora vem do script**, nunca de `date` puro, porque a máquina está em UTC:
  `bash .claude/robo/checkpoint.sh - hora <HH:MM>` responde `PASSOU` ou `FALTAM n min`.
- A janela do turno B termina às 17:50. A parada das 17:40 deixa 10 minutos para salvar.
- O `send_later` do CI nunca é marcado para depois da parada dura.
- A rede das 18:40 vê o batimento do B com 50 minutos ou mais. A última foto sai no "Salvar e
  sair", entre 17:40 e 17:50.
- O caminho "sem merge" **sempre fecha o PR**. O turno A de amanhã também fecha um PR
  esquecido. Assim, PR aberto nunca atravessa a noite.

## 0. Há o que fechar?

**Turno B.** Você já está na branch, e o checkpoint está ligado (se a tarefa terminou, religue
pelo `/turno` passo 0.5). Confirme:

```bash
git push origin HEAD && test -z "$(git status --porcelain)" && echo pronto
```

- Push recusado → regra 3 do `/turno`.
- Sem `pronto` → feche a fatia aberta (commit + push) ou descarte-a
  (`git reset -q --hard HEAD && git clean -fdq`). Depois, repita o bloco.

**Rede das 18:40.** Faça só o que está aqui. Não rode o passo 0 do `/turno` inteiro: ele cria
branch quando não há nenhuma.

1. `date +%s > /tmp/robo-inicio` e o batimento (`/turno` passo 0.1).
   - Menos de 15 min → o turno B passou da parada dura. Notifique e encerre.
2. Liste e classifique as branches como no `/turno` passo 0.2. Sem `LISTA-OK`, é erro: pare e
   notifique. Erro não é "nenhuma".
   - **Nenhuma ativa → encerre sem notificar, sem criar nada.**
   - Uma ativa → entre nela e prove o push (`/turno` passos 0.2 e 0.3).
3. O dia já fechou sem merge? Então encerre sem notificar:

   ```bash
   grep -F "dia sem merge $(date -d '3 hours ago' +%F)" .claude/robo/QUADRO.md
   ```

4. Restaure (`/turno` passo 0.4) e ligue o checkpoint (`/turno` passo 0.5).
5. Se houve `RESTAURADO`: feche a fatia ou descarte-a, como no bloco do turno B.

**A rede nunca aproveita a revisão de outra sessão.** Ela refaz tudo a partir do passo 1, mesmo
com PR aberto: o texto do PR não prova que a revisão rodou.

## 1. Branch pronta — toda volta começa aqui

1. Árvore limpa e remoto igual ao HEAD:

   ```bash
   test -z "$(git status --porcelain)" && test "$(git ls-remote origin "refs/heads/$(git branch --show-current)" | cut -f1)" = "$(git rev-parse HEAD)" && echo branch-pronta
   ```

   Sem `branch-pronta`: commite e empurre o que sobrou (um derivado regerado, por exemplo) ou
   descarte-o, e repita este 1.1. **Nunca volte ao batimento do passo 0.** Ele leria a foto do
   seu próprio laço e encerraria a sessão com um motivo falso.
2. Rode os portões do fechamento: `sed -n '/^## 5/,/^## 6/p' .claude/commands/fechar.md`.
   Qualquer saída diferente de zero → corrija como fatia (commit + `git push`) e volte ao
   passo 1.1.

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
   escrito, que é falso. Nesse caso, a saída literal que vai para o PR inclui a do terceiro
   revisor, e a caixa dos revisores no passo 5 conta esse achado como zero.
5. **Zero achados de qualquer severidade, inclusive BAIXO.** É a decisão do dono de 02/12/2026.
   - Houve achado → corrija cada um como fatia (commit + `git push`) e **volte ao passo 1**,
     que roda os portões de novo.
   - No máximo 3 ciclos. Terceiro ciclo com achado → caminho "sem merge", com os achados no
     QUADRO.
6. Guarde a saída literal dos revisores do ciclo que deu zero. Ela vai no PR.
7. **Bloqueio aberto pelo turno.** Se existir issue aberta com título começando por
   `Robô: bloqueio —`, siga o caminho "sem merge". Essas issues vêm do "pare e relate" do
   `/turno`, e a decisão nelas é do dono: o fechamento não corrige por cima dele.

## 3. Abrir o PR

Siga `.claude/commands/autopilot.md` **etapa 5**, menos o passo 5.1 de lá: o push já foi feito,
e recusado é a regra 3. Use o template, a trilha, as fatias, medido × suposto e o que o dono faz
à mão. Cole a saída literal dos revisores do ciclo zero, com o SHA de `/tmp/robo-revisado`. O
corpo do PR vai num arquivo em `/tmp`.

Se já existir PR aberto para a branch, só atualize a descrição (`gh api -X PATCH .../pulls/<N>`).
Um PR fechado de um dia sem merge não se reabre: abra um novo.

## 4. CI

Siga `.claude/commands/autopilot.md` **etapa 6**: `send_later`, e verde pelo nome de cada job.
Para ler o CI, **use `gh api`**, não `pull_request_read`. Não é certo que a sessão agendada tenha
essa ferramenta:

```bash
gh api "repos/rodrigovaroto-wq/Oria-Digital/commits/$(cat /tmp/robo-revisado)/check-runs?per_page=100" --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
gh api "repos/rodrigovaroto-wq/Oria-Digital/commits/$(cat /tmp/robo-revisado)/status" --jq '.state'
```

Três diferenças:
- O `send_later` respeita a parada dura da tabela do Relógio.
- "Relate e pare" de lá vira o caminho "sem merge" daqui.
- Correção de CI é fatia: commit + `git push`. Ela muda o SHA, então **volte ao passo 1**. A
  revisão e os portões valem só para o SHA em que rodaram.

**Despertou e `/tmp/robo-revisado` não existe** (o container foi trocado)? Siga o bloco **"Rede
das 18:40"** do passo 0, mesmo sendo o turno B, **pulando o item 1 (batimento)**. A foto mais
recente é do seu próprio laço, que morreu com o container. O bloco do turno B supõe que você já está na
branch do robô, mas um container novo começa na branch do harness. Ali, a revisão de
`origin/main...HEAD` sairia vazia e daria um falso `ACHADOS: 0`.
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
   - [ ] Os dois revisores do último ciclo, sobre esse SHA, deram `ACHADOS: 0`, ou cada achado
         foi declarado falso por escrito por um terceiro revisor (passo 2.4)
   - [ ] Nenhuma issue `Robô: bloqueio —` aberta (passo 2.7)
   - [ ] Os portões do passo 1.2 deram saída zero nesse SHA
3. **Merge automático ligado?** Enquanto o dono não ligar, o robô para no PR verde:

   ```bash
   grep -qx 'Merge automático: LIGADO' .claude/robo/QUADRO.md && echo ligado
   ```

   - Sem `ligado` → não faça o merge.
     1. Escreva no QUADRO a linha `Aguardando aprovação do dono: PR #N`.
     2. Faça o "Salvar e sair".
     3. `PushNotification`: "Oria: PR #N verde e revisado (ACHADOS: 0). Faça o merge pelo
        app do GitHub."
     4. Encerre.

     O PR fica aberto. O turno seguinte não o fecha e não trabalha até o dono fazer o merge
     (passo 0.6 do `/turno`).
   - Com `ligado` → siga.
4. **O merge, numa chamada só**, porque o estado do shell não passa de uma chamada para a outra.
   Ele confere `head.sha` do PR contra o revisado e funde com `sha=`, e o GitHub recusa com
   409 se o head mudou no meio:

   ```bash
   rev=$(cat /tmp/robo-revisado) && test -n "$rev" && head=$(gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .head.sha) && echo "revisado=$rev head=$head" && test "$head" = "$rev" && gh api -X PUT repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>/merge -f merge_method=merge -f sha="$rev"
   ```

   Use `merge`, não `squash`: só o commit de merge preserva uma fatia por commit (regra 6).
5. **Confira:** `gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .merged` precisa
   imprimir `true`.

**Caminho "sem merge"** — vale para qualquer caixa falsa, chamada que falhou, parada dura da
rede ou ciclo 3 com achados:

1. Feche o PR, se houver:

   ```bash
   gh api -X PATCH repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> -f state=closed
   ```

2. Escreva no QUADRO `dia sem merge AAAA-MM-DD — <motivo>`, com a data de São Paulo, `date -d '3 hours ago' +%F` (regra 5 do `/turno`). O
   registro faz a rede das 18:40 não repetir o dia.
3. Faça o "Salvar e sair" (`/turno` passo 4.2). Se o push for recusado, a regra 3 manda.
4. `PushNotification`: "Oria: dia sem merge — <motivo curto>. Detalhe no QUADRO."
5. Encerre. O turno A de amanhã continua na mesma branch.

## 6. Depois do merge

1. **Pare o checkpoint** (`TaskStop`). Não commite mais nada na branch.
2. O robô não apaga a branch, porque o proxy recusa. Ela some sozinha se o dono tiver ligado
   "Automatically delete head branches" no GitHub. Se ela ficar, o próximo turno a reconhece
   como concluída pelo PR fundido com a mesma ponta.
3. Avise o dono só se houver fila nova:
   - A fila do dono no QUADRO tem item novo? Então `PushNotification`, que pode ser a única do
     dia: "Oria: PR #N na main. À mão: aplicar 0305 em produção."
   - Sem fila nova, não notifique. O merge silencioso é o caso normal.
