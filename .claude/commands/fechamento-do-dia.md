---
description: "Fechamento do dia do robô: atualiza com a main, revisão independente sem CRÍTICO, ALTO ou MÉDIO e com no máximo 2 BAIXO, PR, CI verde e merge autorizado pelo dono"
argument-hint: "1 | 2 | 3 (vazio = 1)"
disable-model-invocation: true
---

<!-- Roda no fim do turno B, na mesma sessão, e na rede de cada raia. A autorização de merge e
as condições dela estão na ficha `robo-em-turnos`, com a data e as palavras do dono. -->

Raia: **$ARGUMENTS** (vazio = raia 1: a rede da conta pessoal chama este arquivo sem argumento, e
o prompt dela não muda).

As regras do topo de `.claude/commands/turno.md` valem aqui, inclusive a 3 (push recusado) e o
"Salvar e sair" (`/turno` passo 4.2). A tabela "Raia e horários" de lá diz o `<sel>`, o `<quadro>`,
a `<marca>` e o padrão da branch da sua raia; use os da linha da sua raia em todo comando daqui.

O checkpoint fica **ligado** durante o fechamento. A foto vai para o espelho, que não tem PR e
não dispara CI, e a data dela é o batimento que impede duas sessões de fecharem o mesmo dia.
Sempre que a tarefa dele terminar, siga o passo 0.5 do `/turno`.

## Relógio — quem fecha, e até quando

Derivam do início de cada sessão. Turno B (início S): último ciclo de revisão em S+4h10, parada
dura em S+4h50, laço até S+4h55. Rede (início R): último ciclo em R+2h05, parada dura em R+2h50,
laço até R+2h55.

| Raia | Turno B | Último ciclo (B) | Parada dura (B) | Laço (B) | Rede | Último ciclo (rede) | Parada dura (rede) | Laço (rede) |
|---|---|---|---|---|---|---|---|---|
| 1 | 12:50 | 17:00 | 17:40 | 17:45 | 18:40 | 20:45 | 21:30 | 21:35 |
| 2 | 15:20 | 19:30 | 20:10 | 20:15 | 20:40 | 22:45 | 23:30 | 23:35 |
| 3 | 10:20 | 14:30 | 15:10 | 15:15 | 16:10 | 18:15 | 19:00 | 19:05 |

| Quem | Na parada dura |
|---|---|
| Turno B | "Salvar e sair". **Não feche o PR**: a rede assume |
| Rede | Caminho "sem merge" (passo 5) |

- **A hora vem do script**, nunca de `date` puro, porque a máquina está em UTC:
  `bash .claude/robo/checkpoint.sh - hora <HH:MM>` responde `PASSOU` ou `FALTAM n min`.
- A janela do turno B termina em S+5h (raia 1: 17:50). A parada dura deixa 10 minutos para
  salvar.
- O `send_later` do CI nunca é marcado para depois da parada dura.
- A rede vê o batimento do B com 20 minutos ou mais: a última foto do B é a `uma` do "Salvar e
  sair", entre a parada dura e o fim da janela (S+4h50 a S+5h). Raia 2: 20:20 → 20:40 = 20 min;
  raias 1 e 3: 50 min. O limite do batimento é 15 min: a folga é de 5 min na raia 2 **se** a
  última revisão terminar até a parada dura. A parada só é conferida entre passos; um despacho
  de revisão de 60 min começado em S+4h10 empurra a foto para depois de S+5h, e a rede da raia 2
  lê "batimento vivo", notifica e encerra. Não medido: a calibração da 1ª semana mostra.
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

**Rede (raia 1: 18:40).** Faça só o que está aqui. Não rode o passo 0 do `/turno` inteiro: ele
cria branch quando não há nenhuma.

0. **Pausa, antes de tudo:** `bash .claude/robo/checkpoint.sh <sel> pausa`, com a tabela do
   `/turno` passo 0.0. Sem isto a rede restaurava, fundia a main, abria o PR e despachava dois
   Opus toda noite da pausa, e só parava no passo 5.0 (revisor, 03/12/2026).
1. `date +%s > /tmp/robo-inicio` e o batimento (`/turno` passo 0.1).
   - Menos de 15 min → o turno B passou da parada dura. Notifique e encerre.
2. Liste e classifique as branches como no `/turno` passo 0.2. Sem `LISTA-OK`, é erro: pare e
   notifique. Erro não é "nenhuma".
   - **Nenhuma ativa → encerre sem notificar, sem criar nada.**
   - Uma ativa → entre nela e prove o push (`/turno` passos 0.2 e 0.3).
3. O dia já fechou sem merge? Então encerre sem notificar:

   ```bash
   grep -F "dia sem merge $(bash .claude/robo/checkpoint.sh - data)" <quadro>
   ```

4. Restaure (`/turno` passo 0.4) e ligue o checkpoint (`/turno` passo 0.5).
5. Se houve `RESTAURADO`: **antes** de fechar a fatia, leia as respostas do dono da sua raia
   (`/turno` passo 0.7, inteiro, inclusive o 1.5 se houver cancelamento). Depois, classifique a
   fatia com `bash .claude/robo/checkpoint.sh <branch> classificar` (`/turno` 0.4,
   linha `RESTAURADO`, que diz o que fazer com cada saída). `CANCELADA #r` → descarte-a como
   lá, commitando o quadro antes. `ITEM #r` → feche-a ou descarte-a, como no bloco do turno B. Sem isso, uma resposta "cancelar" dada depois do corte
   do B era ignorada pela rede, que fundia a fatia feita depois da ordem de parar (revisor,
   rodada 2 dos ajustes).

**Só o quadro mudou?** (turno B e rede) Uma branch que só tem commit de quadro (um turno sem
item possível, por exemplo) não vira PR:

```bash
d="$(git -c core.quotePath=false diff --no-renames --name-only origin/main...HEAD)" && echo diff-ok && { printf '%s\n' "$d" | grep -vxF -e <quadro> -e .claude/robo/QUADRO.md | grep -q . || echo so-quadro; }
```

Sem `diff-ok` → o `git diff` falhou (sem merge-base, por exemplo): regra 4 do `/turno`, nunca
"nada a fechar". Um pipe sem `pipefail` imprimia `so-quadro` quando o diff morria, e uma branch
com trabalho real não virava PR, calada (revisor, ciclo 1 das raias, reproduzido num clone raso).

`so-quadro` → nada a fechar. Faça o "Salvar e sair" e encerre sem notificar. A branch segue para
o próximo item.

**A rede nunca aproveita a revisão de outra sessão.** Ela refaz tudo a partir do passo 1, mesmo
com PR aberto: o texto do PR não prova que a revisão rodou.

## 1. Branch pronta — toda volta começa aqui

**Primeiro, atualize a branch com a main.** Outra raia pode ter entrado na main desde que esta
branch nasceu; revisar sem isso aprovaria um diff que o merge mudaria.

```bash
git fetch -q origin main && git merge --no-edit origin/main
```

- Sem conflito → `git push` (simples; recusado → regra 3 do `/turno`) e siga para o 1.1.
- **Conflito** (`git diff --name-only --diff-filter=U` lista os arquivos):
  - **Derivado** (`.claude/conhecimento/grafo.jsonl`, `Supabase/conferir/conferir_chamadas.sql`,
    os JSON de workflow em `N8N/`): **nunca à mão**. Rode os geradores na ordem de
    `.claude/COMANDOS-CANONICOS.md` (o bloco "geradores", e `node .claude/conhecimento/indexar.mjs`
    por último). Eles reescrevem o arquivo inteiro, marcas de conflito inclusive. Depois,
    `git add` do regerado.
  - **`ESTADO.md`, `Business Plan/06_execucao/PLANO_DE_EXECUCAO.md`, a "Fila do dono" de
    `.claude/robo/QUADRO.md`, `.claude/memory/MEMORY.md` ou `Business Plan/07_decisoes/README.md`**:
    mantenha as duas entradas, a da main e a da branch, sem apagar linha de nenhuma. A exceção é
    a linha "Migration mais nova" do `ESTADO.md`: fica uma só, a que cita a migration de número
    maior (o `Supabase/test/run.sh` reprova duas declarações diferentes).
  - **Qualquer outro arquivo** → `git merge --abort` e caminho "sem merge", com o motivo
    "conflito com a main em <arquivo>".

  Resolvido tudo: `git commit --no-edit && git push`, e siga para o 1.1.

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
3. **A branch ficou dentro das reservas da raia?**

   ```bash
   bash .claude/robo/checkpoint.sh <branch> fora
   ```

   E os testes não encolheram? `bash .claude/robo/checkpoint.sh <branch> testes`. `TESTES-OK n`
   com n > 0 → abra (ou comente no aberto) `Robô: bloqueio — <item> muda teste <marca>` com as
   linhas `TESTE-…`/`ASSERT-…` e siga o caminho "sem merge". Tirar assert, apagar teste ou pôr
   skip/only/todo é decisão do dono, nunca do robô.

   `FORA-OK 0` → siga. `FORA-OK n` com n > 0 → se já há um `Robô: bloqueio —` aberto da sua
   raia com essas mesmas linhas, só comente nele; senão abra `Robô: bloqueio — <item> tocou
   arquivo fora da reserva <marca>` (`/turno` passo 3) com o item e a reserva `#<r>` de quem
   tocou, as linhas `FORA` e o commit. Siga o caminho "sem merge".

## 2. Revisão final independente — critério do dono: nenhum CRÍTICO, ALTO ou MÉDIO, e menos de 3 BAIXO

1. Grave o SHA que vai ser revisado e a main com que ele foi atualizado:
   `git rev-parse HEAD > /tmp/robo-revisado && git rev-parse origin/main > /tmp/robo-main-revisada`.
2. Despache **dois** revisores em Opus, com o diff `origin/main...HEAD` (o dia inteiro):
   - `subagent_type: "revisor-defeito-silencioso"`, `model: "opus"`: a lente do defeito
     silencioso;
   - `subagent_type: "revisor-defeito-silencioso"`, `model: "opus"`: a lente "Fidelidade do
     número" de `.claude/commands/revisar.md`, colada no prompt. Aqui ela tem despacho
     próprio: o executor não aplica lente nenhuma.

   Peça a cada um a severidade em cada achado (CRÍTICO, ALTO, MÉDIO ou BAIXO) e que termine com
   a linha literal `ACHADOS: <n> (CRÍTICO <a>, ALTO <b>, MÉDIO <c>, BAIXO <d>)`, seguida do que
   verificou. Sem a contagem por severidade, a linha não serve para o critério: despache de novo.
3. **Sinal positivo.** Sem a linha `ACHADOS:`, o revisor não rodou. Isso não é zero achados.
   Despache de novo. Na segunda falha, siga o caminho "sem merge".
4. **O executor não filtra achado.** Se você acha que um achado é falso, despache um terceiro
   revisor Opus com o achado e o diff. O achado só sai da lista se esse revisor confirmar, por
   escrito, que é falso. Nesse caso, a saída literal que vai para o PR inclui a do terceiro
   revisor, e a caixa dos revisores no passo 5 conta esse achado como zero.
5. **O critério do dono** (02/12/2026, ao ligar o merge automático; antes era zero achados de
   qualquer severidade): somando os dois revisores, deduplicado, **nenhum CRÍTICO, ALTO ou
   MÉDIO, e no máximo 2 BAIXO**. Na deduplicação, o mesmo achado com severidades diferentes
   conta pela **maior**: um MÉDIO de um revisor e BAIXO do outro é MÉDIO. O executor nunca
   rebaixa severidade; só um terceiro revisor declara um achado falso (passo 2.4).
   - **Achado em fatia de item cancelado**: **não corrija**. Para cada achado `arquivo:linha`,
     o commit que escreveu a linha é `git blame -L <linha>,<linha> --porcelain -- <arquivo> | head -1 | cut -d" " -f1`;
     a mensagem dele (`git log -1 --format=%B <sha>`) traz `Reserva: #<r> ` (seguido de
     `fatia`, `parcial` ou `correção`) de uma reserva `[DESCARTADA` da sua raia → é de item
     cancelado. Sem linha (achado de arquivo inteiro), ou
     linha de commit sem `Reserva:` num arquivo de reserva descartada → na dúvida, também.
     O critério pelo arquivo deixava passar o arquivo compartilhado com o item seguinte da raia
     (revisor, verificação final dos ajustes). O robô não
     trabalha em item cancelado (`/turno` 1.5.4). Abra `Robô: bloqueio — item cancelado com
     achados <marca>` com os achados e as alternativas: (A) o dono retoma o item (fecha a
     reserva descartada; o robô corrige no próximo turno, com reserva nova); (B) o dono pede o
     item "reverter <item>", que desfaz as fatias na branch pelo fluxo normal. Já há um
     bloqueio desses aberto para a mesma reserva → só comente nele `[robô] ainda com achados`.
     Siga o caminho "sem merge". Corrigir aqui escreveria código de um item que o dono parou e o fundiria
     calado (revisores, verificação final dos ajustes).
   - CRÍTICO, ALTO ou MÉDIO, ou 3 BAIXO ou mais, nos outros itens → corrija cada achado como
     fatia (commit + `git push`) e **volte ao passo 1**, que roda os portões de novo. Corrija os
     BAIXO também, enquanto o ciclo já vai rodar de novo.
   - Só 1 ou 2 BAIXO → o ciclo passa. Os BAIXO vão listados no PR (passo 3), um por linha, com
     o cenário que o revisor deu.
   - No máximo 3 ciclos. Terceiro ciclo fora do critério → caminho "sem merge", com os achados
     no `<quadro>`.
6. Guarde a saída literal dos revisores do ciclo que passou. Ela vai no PR.
7. **Bloqueio aberto pelo turno.** Liste com `bash .claude/robo/checkpoint.sh <sel> perguntas`
   (paginado; sem `PERGUNTAS-OK` → caminho "sem merge": erro não é "nenhum bloqueio"). Se existir
   issue aberta com título começando por
   `Robô: bloqueio —` e terminando com a `<marca>` da sua raia (ou sem marca nenhuma: as de
   antes das raias valem para todas), siga o caminho "sem merge". Essas issues vêm do "pare e
   relate" do `/turno`, e a decisão nelas é do dono: o fechamento não corrige por cima dele. O
   bloqueio de outra raia não para a sua.

## 3. Abrir o PR

Siga `.claude/commands/autopilot.md` **etapa 5**, menos o passo 5.1 de lá: o push já foi feito,
e recusado é a regra 3. Use o template, a trilha, as fatias, medido × suposto e o que o dono faz
à mão. Cole a saída literal dos revisores do ciclo que passou (passo 2.6) e os BAIXO deixados, e uma
linha própria `Revisado: <SHA completo de /tmp/robo-revisado>`: o painel do dono só mostra
"pronto" e só faz merge quando o head atual é esse SHA ou difere dele só no quadro. O
corpo do PR vai num arquivo em `/tmp`.

**O título traz a raia e só as reservas CONCLUÍDAS.** A marca de concluída se
escreve **aqui**, depois da revisão final dentro do critério (passo 2), e nunca antes. Para cada
reserva da sua raia `[EM CURSO]` sem pergunta nem bloqueio aberto sobre o item:

```bash
bash .claude/robo/checkpoint.sh <sel> fatias <r>
```

Só `FATIAS-OK k/k` (toda fatia com commit vivo `Reserva: #<r> fatia <k>`, em qualquer ponto da
história, inclusive o que já entrou na main) marca a reserva:

`gh api repos/rodrigovaroto-wq/Oria-Digital/issues/<r> --jq .body > /tmp/robo-reserva.md && test -s /tmp/robo-reserva.md && printf '\n## Concluída\n%s\n' "$(git rev-parse HEAD)" >> /tmp/robo-reserva.md && gh api -X PATCH repos/rodrigovaroto-wq/Oria-Digital/issues/<r> -F body=@- --jq .number < /tmp/robo-reserva.md`

Tem de imprimir o número da issue; sem isso, notifique, e a reserva fica fora do título hoje
(amanhã o fechamento tenta de novo). Depois liste:

```bash
bash .claude/robo/checkpoint.sh <sel> reservas
```

Entram no título as da sua `<marca>` com `[CONCLUÍDA]` (sem `RESERVAS-OK` → caminho "sem
merge": erro não é "nenhuma reserva"). Ex.: `robô raia 2 — 2026-12-03 — reservas
#341 #345`. É pelo `#<n>` no título que o integrador fecha a reserva, e ele não distingue item
pela metade: reserva de item que continua amanhã, ou bloqueado, **não** entra no título — se
entrasse, fecharia com o merge, e a raia perderia os arquivos do item no meio dele (o `fora`
acusaria o próprio arquivo, e outra raia poderia reservá-lo; revisor, ciclo 3 das raias). Os
itens em curso vão no corpo do PR, em "Em curso". Depois de abrir, comente em cada reserva do
título `[robô] no PR #<N>`. Sem reserva concluída, o título diz `sem reserva concluída`.

Se já existir PR aberto para a branch, só atualize a descrição e o título
(`gh api -X PATCH .../pulls/<N>`). Um PR fechado de um dia sem merge não se reabre: abra um novo.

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
- **Falha num teste que o diff não toca** (o arquivo do teste e o código que ele exercita estão
  fora de `git diff --name-only origin/main...HEAD`): pode ser instabilidade ou a `main` já
  vermelha. Rode de novo **uma vez** só o que falhou
  (`gh api -X POST repos/rodrigovaroto-wq/Oria-Digital/actions/runs/<run_id>/rerun-failed-jobs`;
  o `run_id` está no `details_url` do check). Falhou de novo → abra `Robô: bloqueio — CI vermelho
  fora do diff <marca>` com o job, o teste e o log curto, e siga o caminho "sem merge". **Nunca**
  "corrija" um teste que o item não tocou para o CI passar.
- "Relate e pare" de lá vira o caminho "sem merge" daqui.
- Correção de CI é fatia: commit + `git push`. Ela muda o SHA, então **volte ao passo 1**. A
  revisão e os portões valem só para o SHA em que rodaram.

**Despertou e `/tmp/robo-revisado` não existe** (o container foi trocado)? Siga o bloco **"Rede"**
do passo 0, mesmo sendo o turno B, **pulando o item 1 (batimento)**. A foto mais
recente é do seu próprio laço, que morreu com o container. O bloco do turno B supõe que você já está na
branch do robô, mas um container novo começa na branch do harness. Ali, a revisão de
`origin/main...HEAD` sairia vazia e daria um falso `ACHADOS: 0`.
Nunca recrie esse arquivo com `git rev-parse HEAD`: ele registra o que foi revisado, não o que
está no HEAD.

## 5. Merge — só com TUDO isto verdadeiro, conferido agora

0. **Pausa.** `bash .claude/robo/checkpoint.sh <sel> pausa`. Qualquer saída diferente de
   `PAUSA-OK livre` → não funda: deixe o PR aberto, faça o "Salvar e sair" e siga a tabela do
   `/turno` passo 0.0 (notificar só no `PAUSADO-AGORA`).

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
   - [ ] Os dois revisores do último ciclo, sobre esse SHA, ficaram dentro do critério do passo
         2.5 (nenhum CRÍTICO, ALTO ou MÉDIO; no máximo 2 BAIXO, listados no PR), contando como
         zero os achados que um terceiro revisor declarou falsos por escrito (passo 2.4)
   - [ ] Nenhuma issue `Robô: bloqueio —` aberta da sua raia (passo 2.7)
   - [ ] Os portões do passo 1.2 deram saída zero nesse SHA, e o 1.3 deu `FORA-OK 0` e `TESTES-OK 0`
3. **Merge automático ligado?** Enquanto o dono não ligar, o robô para no PR verde. A chave mora
   só no quadro da raia 1 e vale como está **na main**: é lá que o dono a troca.

   ```bash
   git fetch -q origin main && git grep -q '^Merge automático: LIGADO$' origin/main -- .claude/robo/QUADRO.md && echo ligado
   ```

   - Sem `ligado` → não faça o merge.
     1. Escreva no `<quadro>` a linha `Aguardando aprovação do dono: PR #N`.
     2. Faça o "Salvar e sair".
     3. `PushNotification`: "Oria raia <N>: PR #N revisado (sem CRÍTICO/ALTO/MÉDIO, <b> BAIXO) e com CI verde no SHA
        <7 primeiros de /tmp/robo-revisado>. Depois dele só o commit do quadro. Faça o merge
        pelo app do GitHub." O "Salvar e sair" muda o head (o quadro); o aviso diz isso em vez
        de chamar de "verde e revisado" um head que o CI ainda não viu.
     4. Encerre.

     O PR fica aberto. O turno seguinte não o fecha e não trabalha até o dono fazer o merge
     (passo 0.6 do `/turno`).
   - Com `ligado` → siga.
4. **O merge, numa chamada só**, porque o estado do shell não passa de uma chamada para a outra.
   Ele confere `head.sha` do PR contra o revisado e funde com `sha=`, e o GitHub recusa com
   409 se o head mudou no meio:

   ```bash
   rev=$(cat /tmp/robo-revisado) && test -n "$rev" && base=$(cat /tmp/robo-main-revisada) && test -n "$base" && main=$(git ls-remote origin refs/heads/main | cut -f1) && head=$(gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .head.sha) && echo "revisado=$rev head=$head main-revisada=$base main=$main" && test "$head" = "$rev" && test "$main" = "$base" && gh api -X PUT repos/rodrigovaroto-wq/Oria-Digital/pulls/<N>/merge -f merge_method=merge -f sha="$rev"
   ```

   **A main andou desde a revisão** (`main` diferente de `main-revisada`)? Outra raia entrou na
   main. O `sha=` só protege o head do PR; o merge juntaria a branch com uma main que ninguém
   revisou junto, e o CI rodou contra a main velha (revisor, ciclo 1 das raias). **Volte ao
   passo 1**: atualizar, portões, revisão e CI no SHA novo. Nunca funda por cima.

   Use `merge`, não `squash`: só o commit de merge preserva uma fatia por commit (regra 6).
5. **Confira:** `gh api repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> --jq .merged` precisa
   imprimir `true`.

**Caminho "sem merge"** — vale para qualquer caixa falsa, chamada que falhou, parada dura da
rede ou ciclo 3 com achados:

1. Feche o PR, se houver:

   ```bash
   gh api -X PATCH repos/rodrigovaroto-wq/Oria-Digital/pulls/<N> -f state=closed
   ```

2. **Já houve `dia sem merge` ontem no `<quadro>`?** (a data de ontem:
   `test -s /tmp/robo-inicio && bash .claude/robo/checkpoint.sh - data "$(( $(cat /tmp/robo-inicio) - 86400 ))"`, do início da
   sessão: a rede que passa da meia-noite veria "ontem" como o dia da própria rede) Então são dois dias seguidos: antes de
   seguir, abra (ou comente no aberto) `Robô: bloqueio — dois dias sem merge <marca>` com os dois
   motivos. A branch não pode crescer sem fundir: até o dono responder, o fechamento não funde
   (passo 2.7) e o Plan só continua a reserva em curso (`/turno` passo 1.1).
3. Escreva no `<quadro>` `dia sem merge AAAA-MM-DD — <motivo>`, com a data de São Paulo **do
   início da sessão**: `test -s /tmp/robo-inicio && bash .claude/robo/checkpoint.sh - data "$(cat /tmp/robo-inicio)"`.
   Sem saída (container trocado, `/tmp` vazio) → use `bash .claude/robo/checkpoint.sh - data`; sem a
   conferência, o arquivo vazio dava `1969-12-31` (medido). A rede da
   raia 2 para às 23:30; um atraso depois da meia-noite gravaria a data de amanhã, e a rede de
   amanhã encerraria calada achando o dia já fechado. O
   registro faz a rede da raia não repetir o dia. As reservas seguem abertas: a branch continua.
4. Faça o "Salvar e sair" (`/turno` passo 4.2). Se o push for recusado, a regra 3 manda.
5. `PushNotification`: "Oria raia <N>: dia sem merge — <motivo curto>. Detalhe no quadro da raia."
6. Encerre. O turno A de amanhã continua na mesma branch.

## 6. Depois do merge

1. **Pare o checkpoint** (`TaskStop`). Não commite mais nada na branch.
2. O robô não apaga a branch, porque o proxy recusa. Ela some sozinha se o dono tiver ligado
   "Automatically delete head branches" no GitHub. Se ela ficar, o próximo turno a reconhece
   como concluída pelo PR fundido com a mesma ponta.
3. Avise o dono só se houver fila nova:
   - A "Fila do dono" de `.claude/robo/QUADRO.md` tem item novo da sua raia? Então `PushNotification`, que pode ser a única do
     dia: "Oria: PR #N na main. À mão: aplicar 0305 em produção."
   - Sem fila nova, não notifique. O merge silencioso é o caso normal.
