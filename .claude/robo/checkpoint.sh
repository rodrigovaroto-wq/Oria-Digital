#!/usr/bin/env bash
# Checkpoint do robô: a cada 10 minutos, commita e empurra o que estiver na árvore.
#
# POR QUE EXISTE. A sessão não enxerga o próprio medidor de uso: quando o limite de 5h corta, ela
# para no meio, sem aviso, e o container é descartado depois. Decisão do dono (02/12/2026):
# commit de tudo a cada 10 minutos — o corte passa a custar no máximo 10 minutos de trabalho.
#
# POR QUE O PUSH NÃO DISPARA CI. O `suites.yml` só roda em `pull_request` e em push na `main`;
# a branch do robô só ganha PR no fechamento do dia. Antes disso, cada push aqui custa zero check.
#
# POR QUE OS "wip(checkpoint)" NÃO CHEGAM À MAIN. A regra 6 é uma fatia por commit. Ao fechar uma
# fatia, o `/turno` funde os checkpoints no commit da fatia (`reset --soft` + commit, com esta
# rotina pausada por `/tmp/robo-pausa`). O fechamento do dia recusa o merge se sobrar algum.
#
# Uso: bash .claude/robo/checkpoint.sh <branch>   (rodar em segundo plano)
set -u
branch="${1:?informe a branch}"
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz" || exit 1
intervalo="${ROBO_CHECKPOINT_SEG:-600}"

while true; do
  sleep "$intervalo"
  # Pausa pedida pelo /turno (fusão dos checkpoints) ou git ocupado: pula esta volta, sem erro.
  [ -e /tmp/robo-pausa ] && continue
  [ -e .git/index.lock ] && continue
  [ "$(git rev-parse --abbrev-ref HEAD)" = "$branch" ] || continue
  if [ -n "$(git status --porcelain)" ]; then
    git add -A
    n="$(git diff --cached --name-only | wc -l | tr -d ' ')"
    git commit -q --no-verify -m "wip(checkpoint): $(TZ=America/Sao_Paulo date +%H:%M) — ${n} arquivo(s)" || continue
  fi
  # Empurra também commits de fatia que o turno fez e ainda não subiu.
  if [ -n "$(git log --oneline "origin/$branch..HEAD" 2>/dev/null)" ] || ! git rev-parse -q --verify "origin/$branch" >/dev/null; then
    for espera in 2 4 8 16; do
      git push -q -u origin "$branch" && break
      sleep "$espera"
    done
  fi
done
