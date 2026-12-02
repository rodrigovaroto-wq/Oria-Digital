#!/usr/bin/env bash
# Checkpoint do robô: FOTO da árvore inteira no espelho `claude/robo-salvo`, fora da branch de
# trabalho. Os modos moram todos aqui para que a lógica delicada seja testada uma vez, e não
# reinterpretada por quem lê o /turno:
#
#   bash .claude/robo/checkpoint.sh <branch> laco HH:MM  foto agora e a cada 10 min, até HH:MM de SP
#   bash .claude/robo/checkpoint.sh <branch> uma         uma foto só, e sai
#   bash .claude/robo/checkpoint.sh -        batimento   minutos desde a última foto, de qualquer branch
#   bash .claude/robo/checkpoint.sh <branch> restaurar   traz de volta o que o turno cortado deixou
#   bash .claude/robo/checkpoint.sh -        hora HH:MM  hora de SP agora, e se HH:MM já passou
#   bash .claude/robo/checkpoint.sh -        lista       as branches de trabalho do robô (erro ≠ vazio)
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
# POR QUE UM ESPELHO SÓ, PERMANENTE. O proxy git desta nuvem não deixa apagar branch (medido em
# 02/12/2026: `git push --delete` e `DELETE git/refs` recusados com 403) e também não aceita ref
# fora de refs/heads (403). Um espelho por dia se acumularia para sempre. A foto diz no assunto
# de qual branch é, e o modo `restaurar` ignora foto de outra branch.
#
# POR QUE A FOTO SAI MESMO SEM MUDANÇA. A data dela é o BATIMENTO: foto com menos de 15 min =
# há sessão viva, e o turno que chega para. Custo: um deploy de Preview da Vercel por foto, a
# menos que o dono configure a Vercel para ignorar o espelho (ver a ficha `robo-em-turnos`).
#
# POR QUE O LAÇO SAI SOZINHO ANTES DE ROBO_DURACAO_SEG (6300 s; com fotos de 600 s, aos 100 min). Tarefa em segundo plano neste harness morre no limite
# de tempo (padrão 30 min, máximo 2 h) — e morta, ela não diz nada além da última foto. Saindo
# antes, com uma linha que manda religar, o turno sabe o que fazer (regra 7).
# POR QUE O LAÇO RECEBE A HORA-LIMITE. Sem ela, um turno cortado pelo limite de uso deixava o
# laço vivo por até 110 min depois do último religamento (versão de então): às 12:50 o turno B lia "batimento 9 min"
# e desistia (revisor, 02/12/2026). Depois da hora-limite o laço sai calado (FIM), e o turno
# não o religa.
set -u
branch="${1:?informe a branch (ou - no modo batimento)}"
modo="${2:?informe o modo: laco | uma | batimento | restaurar}"
espelho=claude/robo-salvo
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz" || exit 1
gitdir="$(git rev-parse --absolute-git-dir)"
intervalo="${ROBO_CHECKPOINT_SEG:-600}"
duracao="${ROBO_DURACAO_SEG:-6300}"

parou() { echo "CHECKPOINT PAROU: $1" >&2; exit "$2"; }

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
  foto="$(git commit-tree "$tree" -p HEAD -m "foto $(TZ=America/Sao_Paulo date '+%F %H:%M') de $branch")" \
    || parou "commit-tree falhou" 5
  for espera in 2 4 8 16; do
    # Force só aqui, no espelho, que guarda uma foto só. O push leva junto os commits de fatia
    # que ainda não subiram (são ancestrais da foto) — é o que o modo restaurar recupera.
    if git push -q -f origin "$foto:refs/heads/$espelho"; then
      echo "foto $foto ($(date -d '3 hours ago' +%H:%M) de SP)"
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
    limite=$(date -d "$(date -d '3 hours ago' +%F) $hhmm -0300" +%s) || parou "hora-limite inválida: $hhmm" 2
    [ "$(date +%s)" -lt "$limite" ] || { echo "CHECKPOINT FIM: já passou da hora-limite $hhmm — não religue"; exit 0; }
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
        mudados="$(git diff --name-only "$pai" "$foto")"
        if [ -z "$mudados" ] || git diff --quiet "$foto" "$ponta" -- $mudados; then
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
    limite=$(date -d "$(date -d '3 hours ago' +%F) $hhmm -0300" +%s) || parou "hora inválida: $hhmm" 2
    if [ "$(date +%s)" -ge "$limite" ]; then situacao=PASSOU; else situacao="FALTAM $(( (limite - $(date +%s)) / 60 )) min"; fi
    echo "AGORA $(date -d '3 hours ago' +%H:%M) de SP — $hhmm: $situacao"
    ;;
  lista)
    refs="$(gh api "repos/rodrigovaroto-wq/Oria-Digital/git/matching-refs/heads/claude/robo-" --jq '.[].ref')" \
      || parou "gh api da lista de branches falhou" 7
    printf '%s\n' "$refs" | sed 's#^refs/heads/##' | grep -E '^claude/robo-[0-9]{4}-[0-9]{2}-[0-9]{2}$' || true
    echo "LISTA-OK"
    ;;
  *)
    parou "modo desconhecido: $modo" 2
    ;;
esac
