#!/usr/bin/env bash
# Checkpoint do robô: a cada 10 minutos, uma FOTO da árvore inteira vai para a branch-espelho
# `<branch>-salvo`. A branch de trabalho não é tocada.
#
# POR QUE EXISTE. A sessão não enxerga o próprio medidor de uso: quando o limite de 5h corta, ela
# para no meio, sem aviso, e o container é descartado depois. Decisão do dono (02/12/2026):
# commit de tudo a cada 10 minutos — o corte passa a custar no máximo 10 minutos de trabalho.
#
# POR QUE NUMA BRANCH-ESPELHO, E NÃO NA DE TRABALHO. As três primeiras versões commitavam
# `wip(checkpoint)` na própria branch e depois fundiam esses commits na fatia com reset + force-
# push. Três ciclos de revisão independente acharam 11, 10 e 6 defeitos, quase todos nesse
# mecanismo: wip enterrado por um commit normal, lease velho que virava alarme falso, descarte
# que apagava o quadro, checkpoint commitando no meio de merge. A foto num índice temporário não
# toca o índice nem o histórico da branch de trabalho; ali só entram commits de fatia, com push
# simples. Não sobra fusão, nem force-push, nem wip para chegar à main.
#
# POR QUE A FOTO TEM O HEAD COMO PAI. É o que permite ao próximo turno saber se ela ainda vale:
# pai igual à ponta da branch de trabalho = trabalho não commitado que o corte deixou. Pai
# diferente = foto velha, já coberta por commits.
#
# POR QUE ELE MORRE EM VEZ DE SEGUIR. Push recusado só num log que ninguém lê deixava o turno
# inteiro "com checkpoint" e o remoto parado (reproduzido em 02/12/2026). Agora qualquer falha
# encerra com código ≠ 0, e a tarefa em segundo plano que termina reacorda a sessão (regra 7).
#
# Uso: bash .claude/robo/checkpoint.sh <branch>            (em segundo plano, a cada 10 min)
#      ROBO_UMA=1 bash .claude/robo/checkpoint.sh <branch>  (uma foto só, e sai)
set -u
branch="${1:?informe a branch}"
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz" || exit 1
gitdir="$(git rev-parse --absolute-git-dir)"
intervalo="${ROBO_CHECKPOINT_SEG:-600}"

fotografar() {
  local idx tree foto espera
  idx="$(mktemp)"
  # Índice temporário: o `git add -A` aqui não disputa o index.lock do turno nem muda o que ele
  # deixou preparado para o commit. Com conflito em curso, a foto grava os marcadores — é uma
  # foto, não vai para a branch de trabalho.
  cp "$gitdir/index" "$idx" 2>/dev/null || true
  GIT_INDEX_FILE="$idx" git add -A || { rm -f "$idx"; echo "CHECKPOINT PAROU: git add falhou" >&2; exit 5; }
  tree="$(GIT_INDEX_FILE="$idx" git write-tree)" || { rm -f "$idx"; echo "CHECKPOINT PAROU: write-tree falhou" >&2; exit 5; }
  rm -f "$idx"
  # Foto nova a cada volta, mesmo com a árvore igual: a data dela é o BATIMENTO que o próximo
  # turno lê para saber se esta sessão ainda está viva (/turno passo 0.1).
  foto="$(git commit-tree "$tree" -p HEAD -m "foto $(TZ=America/Sao_Paulo date '+%F %H:%M') de $branch")" \
    || { echo "CHECKPOINT PAROU: commit-tree falhou" >&2; exit 5; }
  for espera in 2 4 8 16; do
    # Force é seguro AQUI e só aqui: a branch-espelho guarda uma foto só, a última.
    if git push -q -f origin "$foto:refs/heads/$branch-salvo"; then
      echo "foto $foto ($(date +%H:%M))"
      return 0
    fi
    sleep "$espera"
  done
  echo "CHECKPOINT PAROU: push da foto recusado 4 vezes — o trabalho não está no remoto" >&2
  exit 3
}

atual="$(git rev-parse --abbrev-ref HEAD)"
[ "$atual" = "$branch" ] || { echo "CHECKPOINT PAROU: HEAD em '$atual', esperava '$branch'" >&2; exit 4; }
fotografar   # a primeira foto sai na hora: é o sinal positivo de que o checkpoint funciona
# ROBO_UMA=1: só esta foto e sai (o fim do turno com fatia aberta usa isto).
[ -n "${ROBO_UMA:-}" ] && exit 0
while true; do
  sleep "$intervalo"
  atual="$(git rev-parse --abbrev-ref HEAD)"
  [ "$atual" = "$branch" ] || { echo "CHECKPOINT PAROU: HEAD em '$atual', esperava '$branch'" >&2; exit 4; }
  fotografar
done
