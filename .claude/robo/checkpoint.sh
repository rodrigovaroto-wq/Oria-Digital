#!/usr/bin/env bash
# Checkpoint do robô: FOTO da árvore inteira no espelho da raia, fora da branch de trabalho. Os
# modos moram todos aqui para que a lógica delicada seja testada uma vez, e não reinterpretada por
# quem lê o /turno. O primeiro argumento é a branch de trabalho, ou o seletor da raia quando o
# modo não precisa de branch (`-` = raia 1, `raia2`, `raia3`, `integrador`):
#
#   bash .claude/robo/checkpoint.sh <branch> laco HH:MM  foto agora e a cada 10 min, até HH:MM de SP
#   bash .claude/robo/checkpoint.sh <branch> uma         uma foto só, e sai
#   bash .claude/robo/checkpoint.sh <raia>   batimento   minutos desde a última foto DESTA raia
#   bash .claude/robo/checkpoint.sh <branch> restaurar   traz de volta o que o turno cortado deixou
#   bash .claude/robo/checkpoint.sh -        hora HH:MM  hora de SP agora, e se HH:MM já passou
#   bash .claude/robo/checkpoint.sh <raia>   lista       as branches de trabalho DESTA raia (erro ≠ vazio)
#   bash .claude/robo/checkpoint.sh <branch> fora        arquivos mudados fora das reservas da raia
#   bash .claude/robo/checkpoint.sh <raia>   colisao N [todas]  a reserva #N bate em reserva mais antiga (ou em qualquer outra)?
#   bash .claude/robo/checkpoint.sh <raia>   perguntas   perguntas e bloqueios abertos do robô (paginados)
#   bash .claude/robo/checkpoint.sh <branch> classificar de que reserva da raia é a fatia na árvore (CANCELADA, ITEM, FORA…)
#   bash .claude/robo/checkpoint.sh <raia>   reservas    as reservas abertas de todas as raias (paginadas)
#   bash .claude/robo/checkpoint.sh <raia>   fatias N    quais fatias da reserva #N têm commit vivo (Reserva: #N fatia K)
#   bash .claude/robo/checkpoint.sh <branch> guardar N   a fatia parada por FORA vai para claude/robo-salvo-bloqueio-N
#   bash .claude/robo/checkpoint.sh -        data [seg]  a data de SP agora, ou do instante dado (AAAA-MM-DD)
#   bash .claude/robo/checkpoint.sh <raia>   pausa       o dono mandou parar? (issue "Robô: PARAR"; 2 reverts em 7 dias pausam sozinho)
#   bash .claude/robo/checkpoint.sh <raia>   fila        itens pendentes da Fila do dono (main) escritos por uma raia
#   bash .claude/robo/checkpoint.sh <branch> testes      a branch tirou assert ou pôs skip/only/todo em teste?
#   bash .claude/robo/checkpoint.sh <raia>   ocupados    arquivos das sessões do dono (PR aberto, branch das últimas 48 h)
#   bash .claude/robo/checkpoint.sh <raia>   relatorio   os números da semana para a revisão do dono (sexta)
#
# POR QUE RAIAS (decisão do dono, 02/12/2026). Três contas trabalham ao mesmo tempo no mesmo plano.
# Cada raia tem a própria branch e o próprio espelho; a raia vem do NOME da branch, então um
# turno não consegue fotografar no espelho de outro. Com um espelho só, a foto da raia 2
# sobrescrevia a da raia 1: o batimento da 1 lia a sessão da 2 como "viva" e desistia, e o
# `restaurar` da 1 dava IGNORADA e perdia a fatia cortada (medido em `testar-checkpoint.sh`).
#
#   | Raia       | Branch de trabalho              | Espelho                      |
#   |------------|---------------------------------|------------------------------|
#   | 1          | claude/robo-AAAA-MM-DD          | claude/robo-salvo            |
#   | 2          | claude/robo-2-AAAA-MM-DD        | claude/robo-salvo-2          |
#   | 3          | claude/robo-3-AAAA-MM-DD        | claude/robo-salvo-3          |
#   | integrador | claude/robo-integrador-AAAA-MM-DD | claude/robo-salvo-integrador |
#
# A raia 1 mantém os nomes de antes das raias: as tarefas agendadas da conta pessoal chamam
# "/turno A" sem raia e ninguém vai editá-las.
#
# POR QUE OS MODOS `fora` E `colisao`. A reserva de item é uma issue "Robô: trabalho — … [raia N]"
# com a lista de arquivos; duas raias só trabalham ao mesmo tempo com listas disjuntas (regra do
# 03-onda-paralela.md). Comparar duas listas de caminho, com pasta e espaço no nome, é conta que
# o Sonnet erraria em prosa sem dar erro nenhum.
#
# POR QUE O MODO `hora`. A máquina está em UTC e todas as horas-limite são de São Paulo; `date`
# puro dava 15:51 quando eram 12:51 em SP, e o turno B se achava atrasado ao começar (revisor,
# 02/12/2026). `TZ=... date` não casa com a allowlist. A hora de SP sai daqui.
#
# POR QUE O MODO `lista`. `gh api | sed | grep` devolvia 1 tanto para "nenhuma branch" quanto
# para falha do gh (sem pipefail): um 5xx às 07:40 fazia o turno A criar uma 2ª branch ativa.
#
# POR QUE FOTO NUM ESPELHO. Decisão do dono (02/12/2026): commit de tudo a cada 10 min. As três
# primeiras versões commitavam wip na branch de trabalho e fundiam com reset + force-push; três
# ciclos de revisão acharam 11, 10 e 6 defeitos, quase todos nesse mecanismo. A foto é um commit
# feito num ÍNDICE TEMPORÁRIO, com o HEAD como pai, empurrado com force para o espelho. A branch
# de trabalho e o índice do turno não são tocados.
#
# POR QUE UM ESPELHO POR RAIA, PERMANENTE. O proxy git desta nuvem não deixa apagar branch (medido
# em 02/12/2026: `git push --delete` e `DELETE git/refs` recusados com 403) e também não aceita
# ref fora de refs/heads (403). Um espelho por dia se acumularia para sempre. A foto diz no
# assunto de qual branch é, e o modo `restaurar` ignora foto de outra branch.
#
# POR QUE A FOTO SAI MESMO SEM MUDANÇA. A data dela é o BATIMENTO: foto com menos de 15 min =
# há sessão viva NESTA raia, e o turno que chega para. Outra raia viva é normal. Custo: um
# deploy de Preview da Vercel por foto, a menos que a Vercel ignore os espelhos
# (`portal/vercel.json`, padrão `claude/robo-salvo*`).
#
# POR QUE O LAÇO SAI SOZINHO ANTES DE ROBO_DURACAO_SEG (6300 s; com fotos de 600 s, aos 100 min). Tarefa em segundo plano neste harness morre no limite
# de tempo (padrão 30 min, máximo 2 h) — e morta, ela não diz nada além da última foto. Saindo
# antes, com uma linha que manda religar, o turno sabe o que fazer (regra 7).
# POR QUE O LAÇO RECEBE A HORA-LIMITE. Sem ela, um turno cortado pelo limite de uso deixava o
# laço vivo por até 110 min depois do último religamento (versão de então): às 12:50 o turno B lia "batimento 9 min"
# e desistia (revisor, 02/12/2026). Depois da hora-limite o laço sai calado (FIM), e o turno
# não o religa.
set -u
alvo="${1:?informe a branch (ou o seletor da raia: - | raia2 | raia3 | integrador)}"
modo="${2:?informe o modo: laco | uma | batimento | restaurar | hora | lista | fora | colisao}"
repo=rodrigovaroto-wq/Oria-Digital
# O login do dono. O robô abre issue e comenta com ele, e o repositório é PÚBLICO (conferido em
# 03/12/2026): qualquer pessoa abre issue. Sem este filtro, uma issue "Robô: trabalho — X [raia 1]"
# de um estranho, sem lista de arquivos, colidia com tudo e deixava a raia sem item todo dia; com
# "## Descartada" no corpo, cancelava o item X para sempre; um "Robô: bloqueio —" sem marca parava
# o merge de todas as raias; e o corpo inteiro ia para o prompt do Plan.
dono=rodrigovaroto-wq
data_re='[0-9]{4}-[0-9]{2}-[0-9]{2}'

parou() { echo "CHECKPOINT PAROU: $1" >&2; exit "$2"; }

# A raia sai do nome da branch, nunca de um argumento à parte: assim não há como pedir a foto da
# branch da raia 2 no espelho da raia 1. Branch fora dos quatro padrões é erro, e não "raia 1":
# na versão de uma raia só, qualquer nome ia para o espelho único.
if [[ "$alvo" =~ ^claude/robo-$data_re$ ]]; then raia=1; branch="$alvo"
elif [[ "$alvo" =~ ^claude/robo-([23])-$data_re$ ]]; then raia="${BASH_REMATCH[1]}"; branch="$alvo"
elif [[ "$alvo" =~ ^claude/robo-integrador-$data_re$ ]]; then raia=integrador; branch="$alvo"
else
  branch=-
  case "$alvo" in
    -|raia1) raia=1 ;;
    raia2) raia=2 ;;
    raia3) raia=3 ;;
    integrador) raia=integrador ;;
    *) parou "'$alvo' não é branch de raia nem seletor (- | raia2 | raia3 | integrador)" 2 ;;
  esac
fi
case "$raia" in
  1) espelho=claude/robo-salvo; branch_re="^claude/robo-$data_re\$"
     quadro=.claude/robo/QUADRO.md; marca='[raia 1]' ;;
  2|3) espelho="claude/robo-salvo-$raia"; branch_re="^claude/robo-$raia-$data_re\$"
     quadro=".claude/robo/raias/$raia/QUADRO.md"; marca="[raia $raia]" ;;
  integrador) espelho=claude/robo-salvo-integrador; branch_re="^claude/robo-integrador-$data_re\$"
     quadro=-; marca='[integrador]' ;;
esac
case "$modo" in
  uma|laco|restaurar|fora|guardar|classificar|testes)
    [ "$branch" != - ] || parou "o modo $modo precisa da branch de trabalho, não do seletor '$alvo'" 2 ;;
esac

raiz="$(git rev-parse --show-toplevel)"
cd "$raiz" || exit 1
gitdir="$(git rev-parse --absolute-git-dir)"
intervalo="${ROBO_CHECKPOINT_SEG:-600}"
duracao="${ROBO_DURACAO_SEG:-6300}"

# A hora-limite HH:MM de São Paulo (UTC−3, sem horário de verão desde 2019) em segundos. Montada
# sobre a data de SP de AGORA, ela errava depois da meia-noite: às 00:10, "23:30" virava 23:30 de
# HOJE, e o turno lia FALTAM 1400 min — a rede da raia 2 (parada 23:30) seguiria revisando e
# fundindo (revisor, ciclo 1 das raias). Nenhuma sessão dura 12 h: limite mais de 12 h à frente é
# o de ontem, e já passou. ROBO_AGORA (segundos) só existe para o teste.
# O fuso é o de São Paulo pelo tzdata (America/Sao_Paulo), não "−3 fixo": se o horário de verão
# voltar, as tarefas agendadas (CRON_TZ=America/Sao_Paulo) mudam de hora sozinhas, e um −3 fixo
# deixaria todas as horas-limite uma hora erradas, sem erro nenhum. O `TZ=` mora aqui dentro porque
# a allowlist não aceita `TZ=... date` na linha de comando do turno.
sp() { TZ=America/Sao_Paulo date "$@"; }
limite_de() {
  local agora l
  agora="${ROBO_AGORA:-$(date +%s)}"
  l=$(sp -d "$(sp -d "@$agora" +%F) $1" +%s) || return 1
  [ $((l - agora)) -gt 43200 ] && l=$((l - 86400))
  echo "$l"
}
agora() { echo "${ROBO_AGORA:-$(date +%s)}"; }

# Arquivos que toda raia toca e que têm regime próprio (consolidados pelo integrador, ou
# derivados regerados no merge com a main). Não contam para reserva nem para colisão.
compartilhado() {
  case "$1" in
    ESTADO.md|HANDOFF.md|"Business Plan/06_execucao/PLANO_DE_EXECUCAO.md"|.claude/conhecimento/grafo.jsonl) return 0 ;;
  esac
  return 1
}

# Caminhos que o robô NUNCA muda, nem reservados (decisão do dono, 03/12/2026): as regras dele
# (`.claude/robo/`, menos os quadros; `.claude/commands/`, `.claude/agents/`, `.claude/hooks/`,
# `.claude/settings*.json`), os portões que o julgam (`.claude/conhecimento/` menos as fichas e o
# grafo regerado — o `cobertura.json` é o piso do `conferir.mjs`; `.claude/verificar-*.mjs`; o
# `.claude/COMANDOS-CANONICOS.md`, espelho do CI), o CI (`.github/`), o `CLAUDE.md`, o painel do
# dono (`painel/`, que faz merge com o token dele), a configuração de deploy do portal, a ficha da
# regra do próprio robô (`fichas/robo-*`), o Sonar e o eslint, e todo CLAUDE.md. Por quê: o
# robô funde sozinho; mudando a própria regra ou o portão, ele desligaria a trava que o julga, e o
# merge seguinte passaria com ela desligada. Mudança aqui vira bloqueio, e o dono decide.
proibido() {
  case "$1" in
    .claude/robo/QUADRO.md|.claude/robo/raias/*/QUADRO.md) return 1 ;;
    .claude/conhecimento/fichas/robo-*) return 0 ;;
    .claude/conhecimento/grafo.jsonl|.claude/conhecimento/fichas/*) return 1 ;;
    .claude/robo/*|.claude/commands/*|.claude/agents/*|.claude/hooks/*|.claude/settings.json|.claude/settings.local.json) return 0 ;;
    .claude/conhecimento/*|.claude/verificar-*|.claude/COMANDOS-CANONICOS.md) return 0 ;;
    .github/*|CLAUDE.md|painel/*|portal/vercel.json) return 0 ;;
    # O que julga o PR (Sonar e eslint são condição de merge) e o que o Claude Code carrega como
    # instrução em toda sessão (revisores, 03/12/2026: `sonar.exclusions=**` passava com FORA-OK).
    .sonarcloud.properties|portal/eslint.config.mjs|portal/tsconfig.json|*/CLAUDE.md|CLAUDE.local.md|*/CLAUDE.local.md|.claude/skills/*|.mcp.json) return 0 ;;
  esac
  return 1
}

# Arquivos de ACRÉSCIMO: toda raia acrescenta uma entrada (o índice da memória, o registro de
# decisões). Reservá-los serializava as raias — a primeira que os listasse ganhava todas as
# colisões enquanto a reserva estivesse aberta (revisor, ciclo 2 das raias). Não contam na
# reserva, a raia pode editá-los, e num conflito de merge as duas entradas ficam.
acrescimo() {
  case "$1" in
    .claude/memory/MEMORY.md|"Business Plan/07_decisoes/README.md") return 0 ;;
  esac
  return 1
}

# A única mudança de raia aceita no ESTADO.md: a linha "Migration mais nova". O Supabase/test/run.sh
# do CI reprova o PR com migration nova se o ESTADO.md não a cita; com o ESTADO.md proibido, item
# com migration nunca fechava (revisor, ciclo 2 das raias). Toda linha +/− do diff tem de ser essa.
so_linha_da_migration() {
  local d
  d="$( { git diff --no-renames -U0 origin/main...HEAD -- ESTADO.md && git diff --no-renames -U0 HEAD -- ESTADO.md; } )" || return 1
  ! printf '%s\n' "$d" | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -vq 'Migration mais nova'
}

# Há fatia da reserva #N (de <marca>) numa branch de trabalho da raia dona, fora da main?
# 0 = sim, segura; 1 = não, livre; 2 = não deu para conferir (gh, fetch ou origin/main falhando),
# com aviso no stderr. Quem chama decide o lado seguro: o colisao segura; o fora para (exit 7),
# porque para ele "segura" quer dizer "cobre", e a dúvida viraria aceitação. Casa qualquer
# commit "Reserva: #N <algo>" — fatia, parcial ou correção: o parcial do 0.7 (B) também é
# trabalho do item a caminho (revisor, verificação 4 do classificar). O aviso no stderr existe porque o motivo não pode virar "colisão" calado
# (revisor, verificação final dos ajustes). Cache por reserva: a descartada fica aberta para
# sempre, e uma chamada ao gh por caminho multiplicava o risco de limite de uso.
declare -A A_CAMINHO=()
descartada_a_caminho() {
  local rn="$1" rm="$2" re refs r
  [ -n "${A_CAMINHO[$rn]:-}" ] && return "${A_CAMINHO[$rn]}"
  A_CAMINHO[$rn]=0
  case "$rm" in
    '[raia 1]') re="^claude/robo-$data_re\$" ;;
    '[raia 2]'|'[raia 3]') re="^claude/robo-${rm:6:1}-$data_re\$" ;;
    *) echo "CHECKPOINT AVISO: reserva #$rn com marca $rm — tratada como presa" >&2; A_CAMINHO[$rn]=2; return 2 ;;
  esac
  git rev-parse -q --verify origin/main >/dev/null || { echo "CHECKPOINT AVISO: sem origin/main — reserva descartada #$rn tratada como presa" >&2; A_CAMINHO[$rn]=2; return 2; }
  refs="$(gh api "repos/$repo/git/matching-refs/heads/claude/robo-" --jq '.[].ref')" \
    || { echo "CHECKPOINT AVISO: gh falhou ao listar branches — reserva descartada #$rn tratada como presa (erro, não colisão)" >&2; A_CAMINHO[$rn]=2; return 2; }
  for r in $(printf '%s\n' "$refs" | sed 's#^refs/heads/##' | grep -E "$re"); do
    git fetch -q origin "refs/heads/$r" 2>/dev/null \
      || { echo "CHECKPOINT AVISO: fetch de $r falhou — reserva descartada #$rn tratada como presa (erro, não colisão)" >&2; A_CAMINHO[$rn]=2; return 2; }
    git log --format=%H -F --grep="Reserva: #$rn " origin/main..FETCH_HEAD | grep -q . && return 0
  done
  A_CAMINHO[$rn]=1
  return 1
}

# Os arquivos que as SESSÕES DO DONO estão mudando: os de todo PR aberto deste repositório e os de
# toda branch que não é do robô com commit nas últimas 48 h, cada um contra o merge-base com a main.
# Uma linha "<caminho>\t<branch>". Por quê (decisão do dono, 03/12/2026): o dono trabalha no mesmo
# repositório com a mesma conta; a reserva só conhecia branches do robô, e um PR dele aberto (o
# #319, por exemplo, em FASE_A_FONTES_PUBLICAS.md) podia ser reescrito pelo robô sem ninguém saber.
# Arquivo de regime próprio (compartilhado, acréscimo, quadros, grafo) não conta. Erro → exit 1:
# quem chama para (erro não é "ninguém mexendo").
ocupados_lista() {
  local prs corte recentes r f l
  git fetch -q origin '+refs/heads/*:refs/remotes/origin/*' || return 1
  # TODAS as páginas: ler só a 1ª deixava os PRs do dono na 2ª quando 100 forks a enchiam, e parar
  # com 100 deixava um estranho parar o robô abrindo 100 PRs (revisores de segurança, ciclos 1 e 2).
  prs="$(gh api "repos/$repo/pulls?state=open&per_page=100" --paginate --jq '.[] | select(.head.repo.full_name == "'"$repo"'") | .head.ref')" || return 1
  corte=$(( $(agora) - 48 * 3600 ))
  recentes="$(git for-each-ref --format='%(committerdate:unix) %(refname:lstrip=3)' refs/remotes/origin | awk -v c="$corte" '$1 > c { print $2 }')"
  for r in $(printf '%s\n%s\n' "$prs" "$recentes" | grep . | sort -u); do
    case "$r" in main|HEAD|producao) continue ;; esac
    # Só os nomes que o robô usa ficam de fora. O dono também cria `claude/robo-ajustes-…` (#324,
    # #325): excluir todo `claude/robo-*` deixava o PR dele livre para o robô (revisor, 03/12/2026).
    printf '%s' "$r" | grep -qE "^claude/robo-((((2|3|integrador)-)?$data_re)|salvo(-(2|3|integrador|bloqueio-[0-9]+(-[0-9]+)?))?)$" && continue
    git rev-parse -q --verify "refs/remotes/origin/$r" >/dev/null || return 1
    # Em variável antes do laço: num pipe, o `|| return` lia o status do while, e um `git diff` que
    # morria (branch sem merge-base, rc 128) deixava os arquivos dela de fora, calado.
    l="$(git -c core.quotePath=false diff --no-renames --name-only "origin/main...refs/remotes/origin/$r")" || return 1
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      compartilhado "$f" || acrescimo "$f" && continue
      case "$f" in .claude/robo/QUADRO.md|.claude/robo/raias/*/QUADRO.md|.claude/conhecimento/grafo.jsonl) continue ;; esac
      printf '%s\t%s\n' "$f" "$r"
    done <<< "$l"
  done
}

# Os itens pendentes da Fila do dono no QUADRO.md da main, um por linha (modos fila e relatorio).
fila_itens() {
  local q
  git fetch -q origin main || parou "fetch da main falhou" 7
  q="$(git show origin/main:.claude/robo/QUADRO.md)" || parou "não li o QUADRO.md da main" 7
  printf '%s\n' "$q" | tr -d '\r' | grep -q '^## Fila do dono' || parou "o QUADRO.md da main não tem a seção '## Fila do dono'" 7
  printf '%s\n' "$q" | tr -d '\r' | awk '
    /^## /{ if (it != "") print it; it=""; dentro=($0 ~ /^## Fila do dono/); next }
    !dentro { next }
    /^- \[[ xX]\] / { if (it != "") print it; it = ($0 ~ /^- \[ \] /) ? $0 : ""; next }
    /^[ \t]+[^ \t]/ && it != "" { sub(/^[ \t]+/, " "); it = it $0; next }
    { if (it != "") print it; it="" }
    END { if (it != "") print it }' | grep -E '\[(raia [123]|integrador)\]' || true
}

# Dois caminhos da reserva se sobrepõem se são iguais ou se um é pasta (termina em /) que
# contém o outro. Comparação literal: "$a"* entre aspas não expande glob.
sobrepoe() {
  [ "$1" = "$2" ] && return 0
  # `x/` e `x` são o mesmo caminho: um arquivo novo sem ponto no nome (`N8N/bin/rodar`) vira pasta
  # pela regra da pasta nova, e o fora acusava o próprio arquivo reservado (revisor, ciclo 3).
  [ "$1" = "$2/" ] || [ "$1/" = "$2" ] && return 0
  case "$1" in */) case "$2" in "$1"*) return 0 ;; esac ;; esac
  case "$2" in */) case "$1" in "$2"*) return 0 ;; esac ;; esac
  return 1
}

# As reservas abertas de TODAS as raias, uma linha por caminho:
# "<issue>\t<marca>\t<caminho>\t<título>\t<concluida|em-curso>".
# Sem caminho (reserva sem lista, ou glob) o campo é "<sem-lista>", nunca vazio: tab é espaço para
# o `read`, e dois tabs seguidos colapsavam, deslocando o título para o lugar do caminho.
SEM='<sem-lista>'
# Uma reserva sem caminho nenhum sai com "<sem-lista>" — ela existe, e "não li a lista" não pode
# virar "a lista não pede nada".
# As issues abertas (sem PRs), paginadas de verdade, passadas pelo filtro jq do argumento. O
# endpoint conta PRs junto e vem do mais novo ao mais antigo: com mais de 100 abertos, a 1ª página
# perdia as MAIS ANTIGAS — reservas que ganham o desempate, bloqueios que travam o merge (revisor,
# ciclos 1 e 2 das raias). Teto explícito de 10 páginas (1.000 abertos): acima, para.
issues_abertas() {
  # Duas leituras completas iguais, até 3 tentativas: a paginação não é atômica, e uma issue
  # fechada entre a página 1 e a 2 empurra a de número 101 para fora das duas (revisor, ciclo 3).
  local a b t
  a="$(issues_uma_vez "$1")" || exit 7
  for t in 1 2 3; do
    b="$(issues_uma_vez "$1")" || exit 7
    [ "$a" = "$b" ] && { printf '%s' "$b"; return 0; }
    a="$b"
  done
  parou "a lista de issues mudou em 4 leituras seguidas — tente de novo" 7
}
issues_uma_vez() {
  local p pagina saida=""
  for p in 1 2 3 4 5 6 7 8 9 10 11; do
    [ "$p" -le 10 ] || parou "mais de 1.000 issues e PRs abertos — o teto da listagem" 7
    pagina="$(gh api "repos/$repo/issues?state=open&creator=$dono&per_page=100&page=$p")" || parou "gh api das issues falhou (página $p)" 7
    [ "$(printf '%s' "$pagina" | jq 'length')" -gt 0 ] || break
    saida="$saida$(printf '%s' "$pagina" | jq -r --arg dono "$dono" ".[] | select(.pull_request | not) | select(.user.login == \$dono) | $1")
" || parou "jq das issues falhou" 7
  done
  printf '%s' "$saida"
}

reservas_abertas() {
  local linhas pagina p n t b titulo corpo m caminhos c tipo est
  # Paginado de verdade: o endpoint conta PRs junto e vem do mais novo ao mais antigo, então com
  # mais de 100 abertos as reservas MAIS ANTIGAS sumiam — justamente as que ganham o desempate
  # (revisor, ciclo 1 das raias). Teto explícito de 10 páginas (1.000 abertos): acima, para.
  linhas="$(issues_abertas 'select(.title | startswith("Robô: trabalho —")) | "\(.number)\t\(.title | @base64)\t\((.body // "") | @base64)"')" || exit 7
  while IFS=$'\t' read -r n t b; do
    [ -n "$n" ] || continue
    titulo="$(printf '%s' "$t" | base64 -d)"; corpo="$(printf '%s' "$b" | base64 -d)"
    m="$(printf '%s' "$titulo" | grep -oE '\[(raia [123]|integrador)\]$' || true)"
    [ -n "$m" ] || m='[sem raia]'
    caminhos="$(printf '%s\n' "$corpo" | tr -d '\r' | awk '/^## /{dentro=($0 ~ /^## Arquivos/); next} dentro && /^- `[^`]+`/ { sub(/^- `/, ""); sub(/`.*$/, ""); print }')"
    titulo="$(printf '%s' "$titulo" | tr '\t\n' '  ')"
    # Item concluído = a seção "## Concluída" no corpo da reserva (/turno passo 2). No corpo, e não
    # num comentário, porque o corpo é o que este script lê: um comentário não chegava ao Plan nem
    # ao fechamento, e o PR saía sem reserva no título — reserva aberta para sempre (revisor,
    # verificação do ciclo 3 das raias).
    if printf '%s\n' "$corpo" | tr -d '\r' | grep -qx '## Descartada'; then est=descartada
    elif printf '%s\n' "$corpo" | tr -d '\r' | grep -qx '## Concluída'; then est=concluida
    else est=em-curso; fi
    if [ -z "$caminhos" ]; then printf '%s\t%s\t%s\t%s\t%s\n' "$n" "$m" "$SEM" "$titulo" "$est"; continue; fi
    printf '%s\n' "$caminhos" | while IFS= read -r c; do
      # Forma do caminho (revisor, ciclo 1: `N8N/lib` contra `N8N/lib/a.mjs` dava COLISAO-OK 0):
      # `./` sai; pasta que existe na main sem `/` no fim ganha o `/`; glob não é comparável e
      # vira "<sem-lista>" — colide com tudo e não cobre nada no fora.
      # `[` NÃO é glob aqui: as rotas dinâmicas do Next (`portal/src/app/casos/[id]/`, 56 dos 206
      # arquivos de portal/src em 02/12/2026) viravam "<sem-lista>" e todo item do portal nelas
      # dava FORA no próprio arquivo reservado (revisor, ciclo 2 das raias). Pasta que ainda não
      # existe na main e cujo último nome não tem ponto (`N8N/novo`) é pasta: sem isso, ela não
      # colidia com `N8N/novo/b.mjs` (revisor, ciclo 2).
      while [ "${c#./}" != "$c" ]; do c="${c#./}"; done
      case "$c" in *'*'*|*'?'*) c="$SEM" ;; esac
      if [ "$c" != "$SEM" ] && [ "${c%/}" = "$c" ]; then
        tipo="$(git cat-file -t "origin/main:$c" 2>/dev/null || true)"
        if [ "$tipo" = tree ]; then c="$c/"
        elif [ -z "$tipo" ]; then case "${c##*/}" in *.*) ;; *) c="$c/" ;; esac
        fi
      fi
      printf '%s\t%s\t%s\t%s\t%s\n' "$n" "$m" "$c" "$titulo" "$est"
    done
  done <<< "$linhas"
}

# 0 = espelho existe, 2 = não existe (normal no 1º uso), qualquer outro = erro de rede/proxy.
# Erro NUNCA vira "sem foto": a 1ª versão lia fetch falho como "sem espelho", e o turno seguinte
# sobrescrevia com foto limpa a única cópia de uma fatia cortada (revisor, 02/12/2026).
espelho_existe() {
  git ls-remote --exit-code origin "refs/heads/$espelho" >/dev/null 2>&1
  local rc=$?
  [ "$rc" -eq 0 ] && return 0
  [ "$rc" -eq 2 ] && return 1
  parou "não consegui consultar o espelho (ls-remote saiu com $rc)" 7
}

buscar_espelho() {
  git fetch -q origin "refs/heads/$espelho" || parou "fetch do espelho falhou" 7
  git rev-parse FETCH_HEAD
}

fotografar() {
  local idx tree foto espera
  [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || parou "HEAD em '$(git rev-parse --abbrev-ref HEAD)', esperava '$branch'" 4
  idx="$(mktemp)"
  # Índice temporário: não disputa o index.lock do turno nem muda o que ele deixou preparado.
  cp "$gitdir/index" "$idx" 2>/dev/null || true
  GIT_INDEX_FILE="$idx" git add -A || { rm -f "$idx"; parou "git add falhou" 5; }
  tree="$(GIT_INDEX_FILE="$idx" git write-tree)" || { rm -f "$idx"; parou "write-tree falhou" 5; }
  rm -f "$idx"
  foto="$(git commit-tree "$tree" -p HEAD -m "foto $(sp '+%F %H:%M') de $branch")" \
    || parou "commit-tree falhou" 5
  for espera in 2 4 8 16; do
    # Force só aqui, no espelho, que guarda uma foto só. O push leva junto os commits de fatia
    # que ainda não subiram (são ancestrais da foto) — é o que o modo restaurar recupera.
    if git push -q -f origin "$foto:refs/heads/$espelho"; then
      echo "foto $foto ($(sp +%H:%M) de SP)"
      return 0
    fi
    sleep "$espera"
  done
  parou "push da foto recusado 4 vezes — o trabalho não está no remoto" 3
}

case "$modo" in
  uma)
    fotografar
    ;;
  laco)
    hhmm="${3:?informe a hora-limite do turno, HH:MM de São Paulo}"
    # São Paulo = UTC−3, sem horário de verão desde 2019.
    limite="$(limite_de "$hhmm")" || parou "hora-limite inválida: $hhmm" 2
    [ "$(agora)" -lt "$limite" ] || { echo "CHECKPOINT FIM: já passou da hora-limite $hhmm — não religue"; exit 0; }
    inicio=$(date +%s)
    fotografar   # a primeira sai na hora: é o sinal positivo de que o checkpoint funciona
    while true; do
      sleep "$intervalo"
      if [ "$(date +%s)" -ge "$limite" ]; then
        echo "CHECKPOINT FIM: hora-limite $hhmm — não religue"
        exit 0
      fi
      fotografar
      # Sai se a PRÓXIMA volta passaria da duração: a 1ª versão conferia depois e saía uma volta
      # tarde (6600 s com 6300 pedidos, medido pelo revisor), comendo a folga até as 2 h.
      decorrido=$(( $(date +%s) - inicio ))
      if [ $(( decorrido + intervalo )) -gt "$duracao" ]; then
        echo "CHECKPOINT RELIGAR: o laço rodou $((decorrido / 60)) min — religue-o agora"
        exit 6
      fi
    done
    ;;
  batimento)
    if espelho_existe; then
      foto="$(buscar_espelho)" || exit 7
      echo "BATIMENTO $(( ($(date +%s) - $(git log -1 --format=%ct "$foto")) / 60 )) min — $(git log -1 --format=%s "$foto")"
    else
      echo "BATIMENTO nenhum — espelho ainda não existe"
    fi
    ;;
  restaurar)
    [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || parou "HEAD em '$(git rev-parse --abbrev-ref HEAD)', esperava '$branch'" 4
    [ -z "$(git status --porcelain)" ] || parou "árvore suja antes de restaurar" 8
    espelho_existe || { echo "SEM-FOTO"; exit 0; }
    foto="$(buscar_espelho)" || exit 7
    case "$(git log -1 --format=%s "$foto")" in
      *" de $branch") ;;
      *) echo "IGNORADA: a foto é de outra branch ($(git log -1 --format=%s "$foto"))"; exit 0 ;;
    esac
    pai="$(git rev-parse "$foto^")"
    ponta="$(git rev-parse HEAD)"
    if [ "$pai" != "$ponta" ]; then
      if git merge-base --is-ancestor "$ponta" "$pai"; then
        # Commit de fatia que o turno cortado fez e não conseguiu empurrar: veio junto na foto.
        git merge -q --ff-only "$pai" || parou "não consegui avançar até os commits da foto" 9
        echo "AVANCEI: $(git rev-list --count "$ponta..$pai") commit(s) de fatia que não tinham subido — dê git push"
      elif git merge-base --is-ancestor "$pai" "$ponta"; then
        # "Pai ancestral da ponta" só prova que a foto é velha se o que ela mudou já está na
        # ponta. O "Salvar e sair" commita SÓ o QUADRO por cima de uma fatia aberta; se a foto
        # `uma` não sai depois (corte, push recusado), a fatia só existe nesta foto — e a 1ª
        # versão a descartava como "velha" (reproduzido pelo revisor, 02/12/2026).
        # Um caminho por elemento do array: `-- $mudados` sem aspas partia "Business Plan/p.md" em
        # "Business" + "Plan/p.md", nenhum casava, o diff dava "igual" e a fatia aberta era
        # descartada como foto velha (revisor, ciclo 1 das raias, 02/12/2026, reproduzido).
        mapfile -t mudados < <(git -c core.quotePath=false diff --no-renames --name-only "$pai" "$foto")
        if [ "${#mudados[@]}" -eq 0 ] || git diff --quiet "$foto" "$ponta" -- "${mudados[@]}"; then
          echo "IGNORADA: foto velha, já coberta por commits"; exit 0
        fi
        parou "a foto tem mudanças que não estão na ponta (fatia aberta de um turno cortado?) — o dono decide; foto $foto" 11
      else
        parou "foto e branch divergiram (pai $pai, ponta $ponta) — o dono decide" 10
      fi
    fi
    if [ "$(git rev-parse "$foto^{tree}")" = "$(git rev-parse "HEAD^{tree}")" ]; then
      echo "NADA-A-RESTAURAR: a foto é igual à ponta"
    else
      git restore --source="$foto" --staged --worktree . || parou "restore falhou" 9
      echo "RESTAURADO: a fatia interrompida está na árvore"
    fi
    ;;
  hora)
    hhmm="${3:?informe HH:MM de São Paulo}"
    limite="$(limite_de "$hhmm")" || parou "hora inválida: $hhmm" 2
    if [ "$(agora)" -ge "$limite" ]; then situacao=PASSOU; else situacao="FALTAM $(( (limite - $(agora)) / 60 )) min"; fi
    echo "AGORA $(sp -d "@$(agora)" +%H:%M) de SP — $hhmm: $situacao"
    ;;
  lista)
    refs="$(gh api "repos/rodrigovaroto-wq/Oria-Digital/git/matching-refs/heads/claude/robo-" --jq '.[].ref')" \
      || parou "gh api da lista de branches falhou" 7
    printf '%s\n' "$refs" | sed 's#^refs/heads/##' | grep -E "$branch_re" || true
    echo "LISTA-OK"
    ;;
  fora)
    # O que a branch mudou contra a main (merge-base: o que veio da main num merge não conta) e o
    # que está na árvore, comparado com a união das reservas ABERTAS desta raia.
    # HEAD na branch passada: num container novo o checkout é a branch do harness, igual à main,
    # e o fora dava FORA-OK 0 sobre um diff vazio (revisor, ciclo 1 das raias).
    [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || parou "HEAD em '$(git rev-parse --abbrev-ref HEAD)', esperava '$branch'" 4
    git rev-parse -q --verify origin/main >/dev/null || parou "sem origin/main: rode git fetch -q origin main" 7
    # Clone raso + branch que atravessa dias: sem merge-base, `origin/main...HEAD` morre com
    # "no merge base" (medido pelo revisor, clone --depth 10). Completa a história uma vez.
    if ! git merge-base origin/main HEAD >/dev/null 2>&1; then
      [ "$(git rev-parse --is-shallow-repository)" = true ] && git fetch -q --unshallow origin
      git merge-base origin/main HEAD >/dev/null 2>&1 || parou "sem merge-base entre a branch e a main" 7
    fi
    # --no-renames: com a detecção de renome (padrão do git), `git mv old/x new/x` mostrava só o
    # destino, e apagar arquivo reservado por outra raia passava como FORA-OK 0 (revisor, ciclo 1).
    mudados="$( { git -c core.quotePath=false diff --no-renames --name-only origin/main...HEAD \
                && git -c core.quotePath=false diff --no-renames --name-only HEAD \
                && git -c core.quotePath=false ls-files --others --exclude-standard; } )" \
      || parou "git diff da branch falhou" 7
    todas="$(reservas_abertas)" || exit 7
    ocup="$(ocupados_lista)" || parou "não consegui listar os arquivos das sessões do dono (PRs e branches) — sem isso o fora não decide" 7
    # A reserva DESCARTADA da própria raia só cobre arquivo enquanto tem fatia a caminho da main
    # (as fatias dela seguem no PR: "parar e manter"). Livre, ela não cobre nada: um item vivo da
    # raia editava um arquivo dela com FORA-OK 0, enquanto o colisao já o tinha soltado para outra
    # raia — duas raias no mesmo arquivo, sem aviso (revisor, verificação 3 do classificar;
    # reproduzido).
    minhas="$(printf '%s\n' "$todas" | awk -F'\t' -v m="$marca" '$2 == m && $3 != "<sem-lista>"' | while IFS=$'\t' read -r rn rm rc _ re; do
      if [ "$re" = descartada ]; then
        descartada_a_caminho "$rn" "$rm"; e=$?
        [ "$e" -eq 2 ] && { echo "ERRO"; exit 0; }
        [ "$e" -eq 1 ] && continue
      fi
      printf '%s\n' "$rc"
    done)"
    printf '%s\n' "$minhas" | grep -qx ERRO && parou "não consegui conferir se a reserva descartada da raia ainda tem fatia a caminho — sem isso o fora não decide" 7
    fora=0
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      # Dos compartilhados, só o grafo é isento aqui: ele é derivado e se regera. ESTADO.md, o
      # plano e o HANDOFF.md não contam na RESERVA (colisao), mas as raias não os editam — quem os
      # escreve é o integrador. Sem esta acusação, o estado-e-handoff (que por definição edita os
      # dois) passava com FORA-OK 0 (revisor, ciclo 1 das raias).
      proibido "$f" && { echo "FORA $f"; echo "  ($f é proibido ao robô: só o dono muda)"; fora=$((fora + 1)); continue; }
      [ "$f" = .claude/conhecimento/grafo.jsonl ] && continue
      [ "$f" = ESTADO.md ] && so_linha_da_migration && continue
      compartilhado "$f" && { echo "FORA $f"; fora=$((fora + 1)); continue; }   # nem reservado vale
      acrescimo "$f" && continue
      # A chave do merge mora no QUADRO.md compartilhado, que o robô edita (Fila do dono): mexer na
      # linha "Merge automático:" é decisão do dono. Sem isto, uma fatia trocava DESLIGADO por
      # LIGADO com FORA-OK 0, e o dono, fundindo à mão, ligava o merge sem ter decidido (revisor de
      # segurança, 03/12/2026).
      if [ "$f" = .claude/robo/QUADRO.md ]; then
        mx="$( { git diff -U0 origin/main...HEAD -- "$f" && git diff -U0 HEAD -- "$f"; } )" || parou "git diff do QUADRO.md falhou" 7
        printf '%s\n' "$mx" | grep -qE '^[-+]Merge automático:' \
          && { echo "FORA $f"; echo "  (a linha 'Merge automático:' só o dono muda)"; fora=$((fora + 1)); }
        continue
      fi
      [ "$f" = "$quadro" ] && continue
      dono_r="$(printf '%s\n' "$ocup" | while IFS=$'\t' read -r oc orf; do [ -n "$oc" ] && sobrepoe "$f" "$oc" && { echo "$orf"; break; }; done)"
      [ -n "$dono_r" ] && { echo "FORA $f"; echo "  (a sessão do dono em $dono_r também mexe nele)"; fora=$((fora + 1)); continue; }
      coberto=n
      while IFS= read -r r; do
        [ -n "$r" ] && sobrepoe "$f" "$r" && { coberto=s; break; }
      done <<< "$minhas"
      [ "$coberto" = s ] || { echo "FORA $f"; fora=$((fora + 1)); }
    done < <(printf '%s\n' "$mudados" | sort -u)
    echo "FORA-OK $fora"
    ;;
  guardar)
    # A fatia parada por FORA não pode ficar na foto do espelho: o turno seguinte a restauraria,
    # o fora a acusaria de novo e abriria outro bloqueio — todo dia (revisor, ciclo 1 das raias).
    # Ela vai para uma branch própria, com o número da issue de bloqueio, e só então é descartada
    # da árvore. O nome começa com claude/robo-salvo para a Vercel ignorá-la (portal/vercel.json),
    # e nenhum `lista` a confunde com branch de trabalho.
    n="${3:?informe o número da issue de bloqueio}"
    [[ "$n" =~ ^[0-9]+$ ]] || parou "número de issue inválido: $n" 2
    # Nunca sobrescreve: o segundo FORA do mesmo item, com o mesmo número de issue, apagava a
    # fatia guardada pelo primeiro (push -f; revisor, ciclo 2). Cada guarda ganha um sufixo livre.
    espelho="claude/robo-salvo-bloqueio-$n"; k=1
    while true; do
      git ls-remote --exit-code origin "refs/heads/$espelho" >/dev/null 2>&1; rc=$?
      [ "$rc" -eq 2 ] && break
      [ "$rc" -eq 0 ] || parou "não consegui consultar $espelho (ls-remote saiu com $rc)" 7
      k=$((k + 1)); espelho="claude/robo-salvo-bloqueio-$n-$k"
      [ "$k" -le 20 ] || parou "20 guardas para a issue #$n — o dono decide" 7
    done
    fotografar && echo "GUARDADA em $espelho"
    ;;
  perguntas)
    # As perguntas e bloqueios abertos do robô (título "Robô:", menos as reservas), de TODAS as
    # raias, paginados: "#<n> <título>". Quem é de qual raia diz a marca no fim do título.
    p="$(issues_abertas 'select(.title | startswith("Robô:")) | select(.title | startswith("Robô: trabalho —") | not) | select(.title | startswith("Robô: PARAR") | not) | select(.title | startswith("Robô: relatório semanal") | not) | select(.title | startswith("Robô: melhoria proposta") | not) | "#\(.number) \(.title)"')" || exit 7
    printf '%s\n' "$p" | grep . || true
    echo "PERGUNTAS-OK $(printf '%s\n' "$p" | grep -c . || true)"
    ;;
  fatias)
    # Um commit está revertido se um commit VIVO o reverte: "This reverts commit <ele>", ou de um
    # MERGE que o trouxe pelo 2º pai (botão Revert do GitHub, `git revert -m 1`). Vivo = não
    # revertido por sua vez: o revert do revert devolve o código, e a fatia volta a FEITA (revisor,
    # verificação final das raias: sem isso, o Plan refazia fatias vivas na main). Teto: 6 níveis.
    pares="$(git log --format=%H -F --grep="This reverts commit " HEAD | while IFS= read -r c; do
      git log -1 --format=%B "$c" | grep -oE 'This reverts commit [0-9a-f]{7,40}' | awk -v c="$c" '{print c, $4}'
    done)"
    revertida() {
      local alvo="$1" d="${2:-0}" c x xf
      [ "$d" -le 6 ] || return 1
      while read -r c x; do
        [ -n "$c" ] || continue
        xf="$(git rev-parse -q --verify "$x^{commit}" 2>/dev/null)" || continue
        if [ "$xf" = "$alvo" ] || { git rev-parse -q --verify "$xf^2" >/dev/null 2>&1 \
             && git merge-base --is-ancestor "$alvo" "$xf^2" 2>/dev/null \
             && ! git merge-base --is-ancestor "$alvo" "$xf^1" 2>/dev/null; }; then
          revertida "$c" $((d + 1)) || return 0
        fi
      done <<< "$pares"
      return 1
    }
    # Quais fatias da reserva #N estão feitas. "Feita" = existe na história de HEAD um commit com a
    # linha exata "Reserva: #N fatia K" que nenhum revert VIVO desfez (ver `revertida`, acima: o
    # revert do revert devolve a fatia). Por que a convenção: "há um commit parecido na história" marcava concluído item
    # revertido, item refeito depois de descartado, e fatia de nome comum ("regerar o grafo" casa
    # 13 commits da main) — revisor, verificação final das raias.
    n="${3:?informe o número da reserva}"
    [[ "$n" =~ ^[0-9]+$ ]] || parou "número de reserva inválido: $n" 2
    corpo="$(gh api "repos/$repo/issues/$n" --jq '.body // ""')" || parou "gh api da reserva #$n falhou" 7
    lista="$(printf '%s\n' "$corpo" | tr -d '\r' | awk '/^## /{dentro=($0 ~ /^## Fatias/); next} dentro && /^[0-9]+\. / { sub(/\..*$/, ""); print }')"
    [ -n "$lista" ] || parou "a reserva #$n não tem fatias numeradas na seção '## Fatias'" 7
    total=0; feitas=0
    while IFS= read -r k; do
      total=$((total + 1)); achou=""
      for sha in $(git log --format=%H -F --grep="Reserva: #$n fatia $k" HEAD); do
        # A linha tem de ser exata (fatia 1 não casa fatia 10), e o commit não pode estar revertido.
        git log -1 --format=%B "$sha" | grep -qx "Reserva: #$n fatia $k" || continue
        revertida "$sha" && continue
        achou="$sha"; break
      done
      if [ -n "$achou" ]; then echo "FATIA $k FEITA ${achou:0:7}"; feitas=$((feitas + 1)); else echo "FATIA $k FALTA"; fi
    done <<< "$lista"
    echo "FATIAS-OK $feitas/$total"
    ;;
  reservas)
    # As reservas abertas de TODAS as raias, paginadas, para o Plan e o integrador: por reserva,
    # um cabeçalho "#<issue> <título>" e os caminhos embaixo ("(sem lista de arquivos)" colide com tudo).
    todas="$(reservas_abertas)" || exit 7
    livres=" "
    while IFS=$'\t' read -r rn rm _ _ re; do
      [ "$re" = descartada ] || continue
      case "$livres" in *" $rn "*|*" +$rn "*) continue ;; esac
      descartada_a_caminho "$rn" "$rm"; if [ $? -eq 1 ]; then livres="$livres$rn "; else livres="$livres+$rn "; fi
    done <<< "$todas"
    printf '%s\n' "$todas" | awk -F'\t' -v livres="$livres" 'NF && !visto[$1]++ { e = ($5 == "concluida" ? "CONCLUÍDA" : ($5 == "descartada" ? (index(livres, " " $1 " ") ? "DESCARTADA, livre" : "DESCARTADA, segura") : "EM CURSO")); printf "#%s %s [%s]\n", $1, $4, e }
      NF { printf "    %s\n", ($3 == "<sem-lista>" ? "(sem lista de arquivos)" : $3) }'
    echo "RESERVAS-OK $(printf '%s\n' "$todas" | awk -F'\t' 'NF { print $1 }' | sort -u | grep -c . || true)"
    ;;
  classificar)
    # De que item é a fatia restaurada (o que está na árvore e não no HEAD)? Comparar caminhos
    # com pasta e espaço é conta que o Sonnet erraria em prosa; em prosa, a regra 'nenhuma
    # reserva em curso → na dúvida, cancelado' acertava o quadro, a Fila, a linha da migration
    # e os arquivos de acréscimo, que nunca estão em reserva, e descartava fatia boa (revisor,
    # verificação final dos ajustes). Saída, uma linha, depois CLASSIFICAR-OK:
    #   CANCELADA #r   todos os arquivos (fora os isentos) caem só em reserva DESCARTADA da raia
    #   ITEM #r        todos os arquivos (fora os isentos) caem na reserva viva #r (em curso
    #                  ou concluída: a correção de CI depois do fechamento)
    #   FORA <arq>     arquivo em nenhuma reserva da raia (o fluxo FORA do /turno)
    #   AMBIGUA …      arquivo em duas em curso, descartada mais nova que a em curso, ou
    #                  arquivos de mais de um item: o robô avisa e não descarta nem commita
    #   SO-ISENTOS     só quadro, Fila, acréscimo, grafo ou a linha da migration
    [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || parou "HEAD em '$(git rev-parse --abbrev-ref HEAD)', esperava '$branch'" 4
    arvore="$( { git -c core.quotePath=false diff --no-renames --name-only HEAD \
               && git -c core.quotePath=false ls-files --others --exclude-standard; } )" || parou "git diff da árvore falhou" 7
    todas="$(reservas_abertas)" || exit 7
    minhas="$(printf '%s\n' "$todas" | awk -F'\t' -v m="$marca" '$2 == m && $3 != "<sem-lista>"')"
    # Por arquivo: as reservas da raia que o cobrem. CONCLUÍDA conta como item vivo: a correção
    # de CI depois de o fechamento marcar a reserva concluída é fatia dela (revisor, verificação 2
    # do classificar). Arquivo numa descartada e numa em curso MAIS
    # NOVA é do item em curso: a descartada fica aberta para sempre, e o item novo da raia nos
    # mesmos arquivos (o "reverter X", por exemplo) teria cada fatia cortada descartada calada
    # (revisor, verificação do classificar; reproduzido). Descartada mais nova que as em curso,
    # ou duas em curso no mesmo arquivo → AMBIGUA: o robô não adivinha, avisa e não descarta.
    cancel=""; itens=" "; fora=""; ambigua=""
    while IFS= read -r f; do
      [ -n "$f" ] || continue
      if proibido "$f"; then fora="$fora$f
"; continue; fi
      [ "$f" = .claude/conhecimento/grafo.jsonl ] && continue
      [ "$f" = "$quadro" ] && continue
      [ "$f" = .claude/robo/QUADRO.md ] && continue
      acrescimo "$f" && continue
      if [ "$f" = ESTADO.md ] && ! git diff --no-renames -U0 HEAD -- ESTADO.md | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -vq 'Migration mais nova'; then continue; fi
      # compartilhado (ESTADO além da migração, plano, HANDOFF) a raia não edita: FORA, como no fora.
      if compartilhado "$f"; then fora="$fora$f
"; continue; fi
      ec=""; dc=""
      while IFS=$'\t' read -r rn _ rc _ re; do
        [ -n "$rn" ] || continue
        sobrepoe "$f" "$rc" || continue
        case "$re" in
          descartada) case " $dc " in *" $rn "*) ;; *) dc="$dc $rn" ;; esac ;;
          em-curso|concluida) case " $ec " in *" $rn "*) ;; *) ec="$ec $rn" ;; esac ;;
        esac
      done <<< "$minhas"
      ne=$(printf '%s' "$ec" | wc -w); nd=$(printf '%s' "$dc" | wc -w)
      maxe=$(printf '%s\n' $ec | sort -n | tail -1); maxd=$(printf '%s\n' $dc | sort -n | tail -1)
      if [ "$ne" -eq 0 ] && [ "$nd" -eq 0 ]; then fora="$fora$f
"
      elif [ "$ne" -gt 1 ]; then ambigua="$ambigua $f"
      elif [ "$ne" -eq 0 ]; then cancel="$maxd"
      elif [ "$nd" -gt 0 ] && [ "$maxd" -gt "$maxe" ]; then ambigua="$ambigua $f"
      else case "$itens" in *" #$maxe "*) ;; *) itens="$itens#$maxe " ;; esac
      fi
    done < <(printf '%s\n' "$arvore" | sort -u)
    n_itens=$(printf '%s' "$itens" | wc -w)
    # CANCELADA só quando a fatia inteira é de item cancelado: um arquivo só da descartada ao lado
    # de arquivo de item vivo saía CANCELADA e o reset descartava, calado, o trabalho do item vivo
    # (revisor, verificação 2 do classificar; reproduzido).
    # FORA vem antes: com arquivo fora de toda reserva, a fatia vai para o fluxo FORA, que a guarda
    # numa branch; CANCELADA a apagaria com reset (revisor, verificação 4 do classificar).
    if [ -n "$fora" ]; then printf '%s' "$fora" | sed '/^$/d; s/^/FORA /'
    elif [ -n "$cancel" ] && { [ "$n_itens" -gt 0 ] || [ -n "$ambigua" ]; }; then echo "AMBIGUA$itens#$cancel (cancelada) —$ambigua"
    elif [ -n "$cancel" ]; then echo "CANCELADA #$cancel"
    elif [ -n "$ambigua" ] || [ "$n_itens" -gt 1 ]; then echo "AMBIGUA$itens—$ambigua"
    elif [ "$n_itens" = 1 ]; then echo "ITEM $(printf '%s' "$itens" | tr -d ' ')"
    else echo "SO-ISENTOS"
    fi
    echo "CLASSIFICAR-OK"
    ;;
  colisao)
    n="${3:?informe o número da issue de reserva}"
    quais="${4:-}"
    todas="$(reservas_abertas)" || exit 7
    minhas="$(printf '%s\n' "$todas" | awk -F'\t' -v n="$n" '$1 == n')"
    [ -n "$minhas" ] || parou "a reserva #$n não está entre as issues abertas \"Robô: trabalho —\"" 7
    [ "$(printf '%s\n' "$minhas" | cut -f2 | sort -u)" = "$marca" ] \
      || parou "a reserva #$n não é de $marca" 2
    # Desempate determinístico: a reserva MAIS ANTIGA (número menor) fica; a mais nova se libera.
    # Reserva da mesma raia não colide: a raia trabalha um item de cada vez, na mesma branch.
    # Reserva sem lista de arquivos colide com tudo — não há como provar que é disjunta.
    colide=" "
    while IFS=$'\t' read -r on om oc _ oe; do
      [ -n "$on" ] || continue
      # Reserva [DESCARTADA] de outra raia só segura arquivo enquanto a branch da raia dona tem,
      # fora da main, fatia dela ("parar e manter": o que já foi feito segue no PR da raia, e
      # outra raia nos mesmos arquivos fundiria duas mudanças nunca revisadas juntas — revisor,
      # verificação final). Sem fatia a caminho, ninguém trabalha no item e ela é só o registro
      # do cancelamento.
      if [ "$oe" = descartada ]; then descartada_a_caminho "$on" "$om"; [ $? -eq 1 ] && continue; fi
      # `todas` (3º argumento): depois de AMPLIAR a reserva, os caminhos novos se comparam também
      # com as reservas mais novas, que já passaram no colisao delas sem vê-los (revisor, ciclo 2).
      { [ "$on" -lt "$n" ] || [ "$quais" = todas ]; } && [ "$on" != "$n" ] && [ "$om" != "$marca" ] || continue
      while IFS=$'\t' read -r _ _ mc _; do
        if [ "$oc" = "$SEM" ] || [ "$mc" = "$SEM" ]; then
          echo "COLIDE #$on $om — uma das duas reservas não tem lista de arquivos"; colide="$colide$on "; continue
        fi
        compartilhado "$oc" || acrescimo "$oc" && continue
        compartilhado "$mc" || acrescimo "$mc" && continue
        sobrepoe "$mc" "$oc" && { echo "COLIDE #$on $om — $mc × $oc"; colide="$colide$on "; }
      done <<< "$minhas"
    done <<< "$todas"
    # Arquivos das sessões do dono (PR aberto, branch recente) também colidem: o dono não reserva.
    ocup="$(ocupados_lista)" || parou "não consegui listar os arquivos das sessões do dono — erro, não 'livre'" 7
    while IFS=$'\t' read -r _ _ mc _; do
      [ "$mc" = "$SEM" ] && [ -n "$ocup" ] && { echo "COLIDE dono — a reserva não tem lista de arquivos"; colide="${colide}dono "; continue; }
      compartilhado "$mc" || acrescimo "$mc" && continue
      while IFS=$'\t' read -r oc orf; do
        [ -n "$oc" ] && sobrepoe "$mc" "$oc" && { echo "COLIDE dono $orf — $mc × $oc"; colide="${colide}dono:$orf "; }
      done <<< "$ocup"
    done <<< "$minhas"
    # O placar conta RESERVAS que colidem, não pares de caminho.
    echo "COLISAO-OK $(printf '%s\n' $colide | sort -u | grep -c . || true)"
    ;;
  data)
    # A data de São Paulo, agora ou de um instante (segundos; o início da sessão em
    # /tmp/robo-inicio, para o "dia sem merge" de uma rede que passou da meia-noite). `date +%F`
    # puro, às 21:30 de SP, já dá o dia seguinte (UTC).
    t="${3:-$(agora)}"
    [[ "$t" =~ ^[0-9]+$ ]] || parou "instante inválido: $t" 2
    sp -d "@$t" +%F
    ;;
  pausa)
    # O botão de parar do dono (decisão de 03/12/2026): uma issue "Robô: PARAR" aberta por ele,
    # pelo celular, para tudo; fechá-la retoma. Sem precisar de PR. E a regra de parada da semana:
    # 2 merges do robô revertidos em 7 dias abrem essa issue sozinhos — o robô para e só o dono o
    # religa. Conta só revert de DEPOIS da issue PARAR mais recente (aberta ou fechada): fechada
    # pelo dono, os reverts que a causaram não a reabrem.
    p="$(issues_abertas 'select(.title | startswith("Robô: PARAR")) | "#\(.number) \(.title)"')" || exit 7
    if [ -n "$p" ]; then
      printf 'PAUSADO %s\n' "$p" | head -1
      echo "PAUSA-OK pausado"; exit 0
    fi
    git fetch -q origin main || parou "fetch da main falhou" 7
    desde="$(gh api "repos/$repo/issues?state=all&creator=$dono&per_page=100" \
      --jq '[.[] | select(.pull_request | not) | select(.user.login == "'"$dono"'") | select(.title | startswith("Robô: PARAR")) | .created_at] | max // ""')" \
      || parou "gh api das issues PARAR falhou" 7
    corte=$(( $(agora) - 7 * 86400 ))
    if [ -n "$desde" ]; then d=$(date -d "$desde" +%s) || parou "data inválida: $desde" 7; [ "$d" -gt "$corte" ] && corte="$d"; fi
    # SEM --first-parent: o botão Revert do GitHub abre um PR, e o commit "Revert ..." entra no 2º
    # pai do merge. Com --first-parent a regra dos 2 reverts nunca disparava (revisores, ciclo 2).
    # O filtro do dono no nome da branch segue valendo.
    revs="$(git log origin/main --format='%ct %s' | awk -v c="$corte" '$1 > c' \
      | grep -oE "Revert \"Merge pull request #[0-9]+ from $dono/claude/robo-(([23]|integrador)-)?[0-9]{4}-[0-9]{2}-[0-9]{2}" \
      | grep -oE '#[0-9]+' | sort -u)" || true
    n=$(printf '%s\n' "$revs" | grep -c . || true)
    if [ "$n" -ge 2 ]; then
      corpo="O robô parou sozinho: $n merges dele foram revertidos na main nos últimos 7 dias ($(printf '%s' "$revs" | tr '\n' ' ')). É a regra de parada do dono (03/12/2026). Feche esta issue para religar.

---
_Generated by [Claude Code](https://claude.ai/code)_"
      num="$(gh api "repos/$repo/issues" -f title="Robô: PARAR — $n merges revertidos em 7 dias" -f body="$corpo" --jq .number)" \
        || parou "não consegui abrir a issue Robô: PARAR ($n reverts) — pare mesmo assim" 7
      echo "PAUSADO-AGORA #$num — $n merges revertidos em 7 dias"
      echo "PAUSA-OK pausado"; exit 0
    fi
    echo "PAUSA-OK livre"
    ;;
  fila)
    # Quantos itens da Fila do dono, escritos por uma raia, ainda esperam o dono. Lido da MAIN, onde
    # o dono marca [x]. Com 3 ou mais, o Plan só escolhe item que não dependa de produção (decisão
    # do dono, 03/12/2026): migration fundida e não aplicada faz o item seguinte ser construído em
    # cima de algo que o banco de produção não tem. Item = linha "- [ ]" e as linhas recuadas
    # seguintes; conta se a marca de raia aparece em alguma delas.
    itens="$(fila_itens)" || exit 7
    printf '%s\n' "$itens" | grep . | sed 's/^/PENDENTE /' || true
    echo "FILA-OK $(printf '%s\n' "$itens" | grep -c . || true)"
    ;;
  testes)
    # A branch enfraqueceu teste? O robô nunca pula, desliga ou põe teste em quarentena — e um
    # executor que só quer o CI verde tem o caminho mais curto aí. A prosa proíbe; isto MEDE.
    # Achado: em arquivo de teste, linha nova com skip/only/todo/quarentena, arquivo de teste
    # apagado, ou mais linhas de assert removidas do que acrescentadas no mesmo arquivo.
    # Teto conhecido: reescrever um assert como outro mais fraco, com a mesma contagem, passa — é
    # trabalho do revisor. Achado aqui vira bloqueio: o dono decide se era refatoração legítima.
    [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || parou "HEAD em '$(git rev-parse --abbrev-ref HEAD)', esperava '$branch'" 4
    git rev-parse -q --verify origin/main >/dev/null || parou "sem origin/main: rode git fetch -q origin main" 7
    git merge-base origin/main HEAD >/dev/null 2>&1 || parou "sem merge-base entre a branch e a main" 7
    # Os portões do CI que não têm "test" no nome (portal/scripts/verificar-*.mts, 63 asserts só no
    # do export; test_*.py; N8N/medir-*; o motor.py dos books) também contam (revisores, 03/12/2026).
    conta_asserts() {
      awk '/^[[:space:]]*\/\*/ { if ($0 !~ /\*\//) { bloco = 1 }; next } bloco { if ($0 ~ /\*\//) bloco = 0; next } { print }' \
        | grep -vE '^\s*(//|#|--|\*)' | grep -ciE "$assert_re" || true
    }
    eh_teste='(^|/)(test|tests|__tests__)/|\.test\.|_test\.|testar-|(^|/)test_[^/]*\.py$|(^|/)verificar-[^/]*\.(mts|mjs|ts|js)$|^N8N/medir-|(^|/)motor\.py$|^Verificação/'
    # `ok(` é o helper dos portal/scripts/verificar-*.mts (69 a 122 por arquivo); os N8N/medir-*
    # reprovam com process.exit(1) ou throw (revisor, ciclo 2: apagar um ok( dava TESTES-OK 0).
    assert_re='assert|raise exception|expect\(|confere |throws_ok|results_eq|\bok\(|process\.exit\(1\)|throw new Error'
    # Só marcador de EXECUÇÃO: a palavra "quarentena" solta é estado de domínio (item 1.K3) e dava
    # bloqueio falso em teste novo legítimo.
    skip_re='\.(skip|only|todo|skipIf|runIf)\(|\b(xit|xdescribe)\(|\{ *(skip|todo|only) *:|quarentena\(|quarantine\(|@quarentena|test\.todo|\bskip\(|\bskip_all\('
    achados=0
    while IFS=$'\t' read -r st f; do
      [ -n "$f" ] || continue
      printf '%s' "$f" | grep -qE "$eh_teste" || continue
      if [ "$st" = D ]; then echo "TESTE-APAGADO $f"; achados=$((achados + 1)); continue; fi
      d="$( { git diff --no-renames -U0 origin/main...HEAD -- "$f" && git diff --no-renames -U0 HEAD -- "$f"; } )" || parou "git diff de $f falhou" 7
      add="$(printf '%s\n' "$d" | grep -E '^\+' | grep -vE '^\+\+\+ ' || true)"
      rem="$(printf '%s\n' "$d" | grep -E '^-' | grep -vE '^--- ' || true)"
      if printf '%s\n' "$add" | grep -qiE "$skip_re"; then echo "TESTE-PULADO $f: $(printf '%s\n' "$add" | grep -iE "$skip_re" | head -1 | cut -c1-120)"; achados=$((achados + 1)); fi
      # Assert comentado não é assert: `// assert.equal(x,1)` contava como acrescentado e empatava.
      # Desvio que não remove linha: bloco `/*` sozinho na linha, `if (false)`, `return;` sozinho.
      if printf '%s\n' "$add" | grep -qE '^\+\s*(/\*\s*$|if\s*\(\s*(false|0)\s*\)|return\s*;\s*$)'; then
        echo "TESTE-PULADO $f: $(printf '%s\n' "$add" | grep -E '^\+\s*(/\*\s*$|if\s*\(\s*(false|0)\s*\)|return\s*;\s*$)' | head -1 | cut -c1-120)"; achados=$((achados + 1))
      fi
      # Asserts do ARQUIVO INTEIRO, antes (main) e agora (árvore), fora de comentário e de bloco
      # /* */. Olhar só as linhas do diff deixava passar o bloco comentado em volta de asserts que
      # não mudam (revisor de segurança, ciclo 2).
      antes="$(git show "origin/main:$f" 2>/dev/null | conta_asserts)"; depois="$(conta_asserts < "$f")"
      [ "${depois:-0}" -lt "${antes:-0}" ] && { echo "ASSERT-REMOVIDO $f: $antes na main, $depois agora"; achados=$((achados + 1)); }
    done < <( { git -c core.quotePath=false diff --no-renames --name-status origin/main...HEAD \
               && git -c core.quotePath=false diff --no-renames --name-status HEAD; } | sort -u )
    echo "TESTES-OK $achados"
    ;;
  ocupados)
    o="$(ocupados_lista)" || parou "não consegui listar os PRs e branches das sessões do dono" 7
    printf '%s\n' "$o" | grep . | awk -F'\t' '{ printf "OCUPADO %s (%s)\n", $1, $2 }' || true
    echo "OCUPADOS-OK $(printf '%s\n' "$o" | cut -f1 | grep . | sort -u | grep -c . || true)"
    ;;
  relatorio)
    # Os números da semana para a revisão do dono na sexta às 16:00 (decisão de 03/12/2026).
    # Determinístico: quem escreve a issue cola estas linhas, sem número próprio.
    # Janela ÚNICA para tudo: os 7 dias de calendário (SP) anteriores a hoje, inteiros, mais hoje
    # marcado parcial. Antes, merges iam de agora−7d e o CI de "6 dias atrás" a hoje: a sexta
    # anterior depois das 05:15 não entrava em relatório nenhum (revisor do número, 03/12/2026).
    git fetch -q origin main || parou "fetch da main falhou" 7
    hoje="$(sp +%F)"; dia0="$(sp -d "@$(( $(agora) - 7 * 86400 ))" +%F)"
    corte="$(sp -d "$dia0 00:00" +%s)" || parou "não converti $dia0 em instante" 7
    # Merge que conta na meta: só PR de TRABALHO de raia (o integrador só consolida ESTADO.md e o
    # plano: contá-lo dava "META ATINGIDA" com metade das entregas), deste dono, na linha principal.
    trab_re="Merge pull request #[0-9]+ from $dono/claude/robo-([23]-)?$data_re"
    todo_re="Merge pull request #[0-9]+ from $dono/claude/robo-(([23]|integrador)-)?$data_re"
    # Meta: os 7 dias INTEIROS antes de hoje. Hoje (sexta até 05:15) só é listado: contá-lo aqui e
    # de novo na semana que vem dava a madrugada de sexta (o integrador funde às 04:00) em dois
    # relatórios (revisor do número, ciclo 2).
    fim="$(sp -d "$hoje 00:00" +%s)" || parou "não converti $hoje em instante" 7
    log="$(git log --first-parent origin/main --format='%ct %H %s' | awk -v c="$corte" '$1 >= c')"
    # Reverts no log INTEIRO (o do botão Revert do GitHub entra pelo 2º pai de um merge).
    revs="$(git log origin/main --format='%ct %s' | awk -v c="$corte" '$1 >= c' | grep -oE "Revert \"$todo_re" | grep -oE '#[0-9]+' | sort -u || true)"
    nm=0
    while read -r t h rest; do
      [ -n "$h" ] || continue
      n="$(printf '%s' "$rest" | grep -oE '#[0-9]+' | head -1)"
      if printf '%s\n' "$revs" | grep -qx -- "$n"; then echo "MERGE $(sp -d "@$t" +%F) ${h:0:7} $rest (REVERTIDO: não conta)"
      elif [ "$t" -ge "$fim" ]; then echo "MERGE $(sp -d "@$t" +%F) ${h:0:7} $rest (hoje: conta no relatório da semana que vem)"
      else echo "MERGE $(sp -d "@$t" +%F) ${h:0:7} $rest"; nm=$((nm + 1)); fi
    done <<< "$(printf '%s\n' "$log" | grep -E "^[0-9]+ [0-9a-f]+ $trab_re" || true)"
    nr=$(printf '%s\n' "$revs" | grep -c . || true)
    echo "REVERTS $nr $(printf '%s' "$revs" | tr '\n' ' ')(2 em 7 dias pausam o robô)"
    # CI: o último run do suites.yml de cada dia. Dia sem push herda o estado do último run antes
    # dele — a main vermelha na véspera continua vermelha (lê 7 dias a mais só para isso).
    runs="$(gh api "repos/$repo/actions/runs?branch=main&event=push&per_page=100&created=>=$(sp -d "@$(( corte - 7 * 86400 ))" +%F)" \
      --jq '.workflow_runs[] | select(.path == ".github/workflows/suites.yml") | "\(.created_at) \(.status) \(.conclusion)"')" \
      || parou "gh api dos runs da main falhou" 7
    runs="$(printf '%s\n' "$runs" | grep . | while read -r c st cl; do echo "$(sp -d "$c" +%F) $c $st $cl"; done | sort)"
    vermelhos=0
    for d in 7 6 5 4 3 2 1 0; do
      dia="$(sp -d "@$(( $(agora) - d * 86400 ))" +%F)"; parcial=""; [ "$d" = 0 ] && parcial=" (hoje, parcial)"
      ult="$(printf '%s\n' "$runs" | awk -v d="$dia" '$1 == d' | tail -1)"
      if [ -n "$ult" ]; then set -- $ult; r="$3 $4"; [ "$3" = completed ] && r="$4"; echo "CI $dia $r$parcial"; est="$4"
      else
        ant="$(printf '%s\n' "$runs" | awk -v d="$dia" '$1 < d' | tail -1)"
        if [ -n "$ant" ]; then set -- $ant; est="$4"; echo "CI $dia sem push na main — segue o run de $1: $4$parcial"
        else est=""; echo "CI $dia sem push na main e sem run anterior lido$parcial"; fi
      fi
      [ "$est" = failure ] && [ "$d" != 0 ] && vermelhos=$((vermelhos + 1))
    done
    if [ "$nm" -ge 3 ] && [ "$vermelhos" -eq 0 ]; then m=ATINGIDA; else m="NÃO ATINGIDA"; fi
    echo "META $m — $nm merge(s) de trabalho do robô, sem os revertidos (alvo: 3 por semana) e $vermelhos dia(s) com a main vermelha (alvo: 0), de $dia0 a ontem (hoje fica para a semana que vem)"
    git log origin/main --since="@$corte" --format= --name-status -- .claude/memory .claude/conhecimento/fichas \
      | awk 'NF { print $NF }' | sort -u | sed 's/^/MEMORIA /' || true
    itens="$(fila_itens)" || exit 7
    printf '%s\n' "$itens" | grep . | sed 's/^/PENDENTE /' || true
    if [ "$quadro" != - ] && q="$(git show "origin/main:$quadro" 2>/dev/null)"; then
      printf '%s\n' "$q" | grep -E "^($(for d in 7 6 5 4 3 2 1 0; do printf '%s|' "$(sp -d "@$(( $(agora) - d * 86400 ))" +%F)"; done)x) " | sed 's/^/CALIBRACAO /' || true
      printf '%s\n' "$q" | grep -E 'dia sem merge [0-9]{4}' | while read -r l; do
        dt="$(printf '%s' "$l" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)"; [ "$dt" \> "$dia0" ] || [ "$dt" = "$dia0" ] && echo "SEM-MERGE $l"
      done || true
    else echo "CALIBRACAO (sem quadro da raia na main)"; fi
    # Bloqueios da semana para o Plan das melhorias: SÓ os que o dono (o login do robô) abriu. O
    # relatório-semanal.md passava ao Plan "os corpos das issues de bloqueio" sem filtro de autor, e
    # um estranho escrevia ali a "melhoria" que o robô publicava em nome do dono (revisor de
    # segurança, 03/12/2026). Só número, estado e título: corpo de issue não entra em prompt.
    bl="$(gh api "repos/$repo/issues?state=all&creator=$dono&since=$(date -u -d "@$corte" +%FT%TZ)&per_page=100" \
      --jq '.[] | select(.pull_request | not) | select(.user.login == "'"$dono"'") | select(.title | startswith("Robô: bloqueio")) | "BLOQUEIO #\(.number) \(.state) \(.title)"')" \
      || parou "gh api dos bloqueios da semana falhou" 7
    printf '%s\n' "$bl" | grep . || true
    ab="$(issues_abertas 'select(.title | startswith("Robô:")) | select(.title | startswith("Robô: trabalho —") | not) | select(.title | startswith("Robô: relatório semanal") | not) | .title')" || exit 7
    echo "ABERTAS $(printf '%s\n' "$ab" | grep -c '^Robô: bloqueio' || true) bloqueio(s), $(printf '%s\n' "$ab" | grep -c . || true) issue(s) do robô abertas"
    # Branch producao: "não existe" só quando o GitHub diz que não existe (ls-remote rc 2). Outra
    # falha é falha: dizer "a main é o que está no ar" por um erro de rede seria ausência como dado.
    git ls-remote --exit-code origin refs/heads/producao >/dev/null 2>&1; rc=$?
    if [ "$rc" = 2 ]; then echo "PRODUCAO a branch producao ainda não existe: a main é o que está no ar"
    elif [ "$rc" = 0 ]; then
      git fetch -q origin producao || parou "fetch da producao falhou" 7
      echo "PRODUCAO $(git rev-list --count FETCH_HEAD..origin/main) commit(s) na main que ainda não estão na producao"
    else parou "não consegui ler se a branch producao existe (ls-remote rc $rc)" 7; fi
    echo "RELATORIO-OK"
    ;;
  *)
    parou "modo desconhecido: $modo" 2
    ;;
esac
