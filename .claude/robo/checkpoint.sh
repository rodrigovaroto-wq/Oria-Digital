#!/usr/bin/env bash
# Checkpoint do robô: a cada 10 minutos, commita e empurra o que estiver na árvore.
#
# POR QUE EXISTE. A sessão não enxerga o próprio medidor de uso: quando o limite de 5h corta, ela
# para no meio, sem aviso, e o container é descartado depois. Decisão do dono (02/12/2026):
# commit de tudo a cada 10 minutos — o corte passa a custar no máximo 10 minutos de trabalho.
#
# POR QUE O PUSH NÃO DISPARA CI. O `suites.yml` só roda em `pull_request` e em push na `main`;
# a branch do robô só ganha PR no fechamento do dia, e o fechamento DESLIGA este script antes.
#
# POR QUE ELE MORRE EM VEZ DE SEGUIR. Na 1ª versão, push recusado (remoto à frente, proxy) só
# imprimia num log que ninguém lê e o loop seguia: o turno inteiro "com checkpoint" e o remoto
# parado no primeiro commit — reproduzido pelo revisor em 02/12/2026. Agora qualquer condição que
# impeça o checkpoint de cumprir o papel encerra com código ≠ 0, e a tarefa em segundo plano que
# termina reacorda a sessão (regra 7: checkpoint que não roda não pode parecer ligado).
#
# QUEM PARA ELE. O `/turno` o desliga (TaskStop) antes de fundir checkpoints e antes de encerrar.
# Não há trava por arquivo: verificar-e-depois-agir deixava uma volta em andamento bater no
# `reset --soft` da fusão.
#
# Uso: bash .claude/robo/checkpoint.sh <branch>   (rodar em segundo plano)
set -u
branch="${1:?informe a branch}"
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz" || exit 1
gitdir="$(git rev-parse --git-dir)"
intervalo="${ROBO_CHECKPOINT_SEG:-600}"

empurrar() {
  for espera in 2 4 8 16; do
    if git push -q -u origin "$branch"; then
      git rev-parse HEAD > /tmp/robo-ultimo-push
      return 0
    fi
    sleep "$espera"
  done
  echo "CHECKPOINT PAROU: push de $branch recusado 4 vezes — o trabalho não está no remoto" >&2
  exit 3
}

pulos=0
while true; do
  sleep "$intervalo"
  # git ocupado nesta volta: pula. Merge, revert, cherry-pick ou rebase em curso: commitar agora
  # gravaria marcadores de conflito e um merge que a fusão depois achata (reproduzido em 02/12).
  # Mas pular sem teto deixava o checkpoint "ligado" sem fazer nada: com um index.lock órfão ou
  # um MERGE_HEAD abandonado, 5 voltas, 0 commits, nenhuma saída (revisor, ciclo 2). Na 3ª volta
  # pulada seguida (30 min sem proteção), ele morre e reacorda a sessão.
  ocupado=""
  for estado in index.lock MERGE_HEAD REVERT_HEAD CHERRY_PICK_HEAD rebase-merge rebase-apply; do
    [ -e "$gitdir/$estado" ] && ocupado="$estado" && break
  done
  if [ -n "$ocupado" ]; then
    pulos=$((pulos + 1))
    if [ "$pulos" -ge 3 ]; then
      echo "CHECKPOINT PAROU: git ocupado há $pulos voltas seguidas ($ocupado)" >&2
      exit 5
    fi
    continue
  fi
  pulos=0
  atual="$(git rev-parse --abbrev-ref HEAD)"
  if [ "$atual" != "$branch" ]; then
    echo "CHECKPOINT PAROU: HEAD em '$atual', esperava '$branch'" >&2
    exit 4
  fi
  if [ -n "$(git status --porcelain)" ]; then
    git add -A
    n="$(git diff --cached --name-only | wc -l | tr -d ' ')"
    git commit -q --no-verify -m "wip(checkpoint): $(TZ=America/Sao_Paulo date +%H:%M) — ${n} arquivo(s)" || continue
  fi
  [ "$(git rev-parse HEAD)" = "$(cat /tmp/robo-ultimo-push 2>/dev/null)" ] || empurrar
done
