#!/usr/bin/env bash
# Teste do checkpoint do robô num remoto bare LOCAL — não toca o GitHub. O `gh` é um dublê que lê
# as branches do remoto bare e as issues de um JSON escrito aqui.
#
#   bash .claude/robo/testar-checkpoint.sh                    testa .claude/robo/checkpoint.sh
#   bash .claude/robo/testar-checkpoint.sh <outro-script.sh>  testa outra versão (a de antes, p. ex.)
#
# Três seções, contadas à parte, porque cada uma prova uma coisa diferente:
#   raia1    os cenários da ficha `robo-em-turnos`, com os nomes de antes das raias. A versão de uma
#            raia só (git show 8621097:.claude/robo/checkpoint.sh) passa 28 dos 32: é a prova de que
#            "/turno A" e "/turno B" sem raia se comportam como antes. Os 4 que ela reprova são
#            correções medidas nesta montagem, não regressões: a fatia aberta em caminho com espaço
#            no `restaurar` (1) e a hora-limite depois da meia-noite (3).
#   raias    duas raias ao mesmo tempo. A versão de antes TEM de reprovar aqui (regra 2: o
#            invariante foi medido não-vazio).
#   reservas os modos `fora` e `colisao`, que não existiam antes.
# Saída: uma linha por assert reprovado e o placar por seção; exit 1 se algum reprovou.
set -u
script="$(cd "$(dirname "${1:-$0}")" && pwd)/$(basename "${1:-checkpoint.sh}")"
[ -f "$script" ] || { echo "não achei $script"; exit 2; }
base="$(mktemp -d)"
trap 'rm -rf "$base"' EXIT
export GIT_AUTHOR_NAME=teste GIT_AUTHOR_EMAIL=teste@local GIT_COMMITTER_NAME=teste GIT_COMMITTER_EMAIL=teste@local
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

# --- o dublê do gh --------------------------------------------------------------------------
mkdir -p "$base/bin"
cat > "$base/bin/gh" <<'DUBLE'
#!/usr/bin/env bash
[ "${GH_FALHA:-0}" = 1 ] && { echo "gh: HTTP 502" >&2; exit 1; }
url="$2"; filtro=""; post=n; pagina_tudo=n; a=("$@")
for ((i = 2; i < ${#a[@]}; i++)); do
  case "${a[$i]}" in --jq) filtro="${a[$((i + 1))]}" ;; -f|-F) post=s ;; --paginate) pagina_tudo=s ;; esac
done
if [ "$post" = s ]; then
  # POST de issue: guarda o pedido e devolve o número 900 (+1 a cada uma).
  [ "${GH_FALHA_POST:-0}" = 1 ] && { echo "gh: HTTP 502" >&2; exit 1; }
  printf '%s\n' "$*" >> "${GH_POSTS:-/dev/null}"
  n=$(( 900 + $(grep -c . "${GH_POSTS:-/dev/null}" 2>/dev/null || echo 0) ))
  jq -n --argjson n "$n" '{number:$n}' | jq -r "${filtro:-.}"; exit 0
fi
case "$url" in
  *matching-refs*) [ "${GH_FALHA_REFS:-0}" = 1 ] && { echo "gh: HTTP 502" >&2; exit 1; }; git ls-remote "$REMOTO" 'refs/heads/claude/robo-*' | awk '{printf "%s{\"ref\":\"%s\"}", (NR>1?",":"["), $2} END{if(NR==0)printf "["; print "]"}' | jq -r "$filtro" ;;
  */pulls*) [ "${GH_FALHA_PULLS:-0}" = 1 ] && { echo "gh: HTTP 502" >&2; exit 1; }
    # Sem --paginate, o GitHub devolve só a 1ª página: 100 itens.
    corte='.[0:100]'; [ "$pagina_tudo" = s ] && corte='.'
    if [ -n "${GH_PULLS:-}" ]; then jq "$corte" < "$GH_PULLS" | jq -r "${filtro:-.}"; else echo '[]' | jq -r "${filtro:-.}"; fi ;;
  */actions/runs*)
    if [ -n "${GH_RUNS:-}" ]; then jq -r "${filtro:-.}" < "$GH_RUNS"; else echo '{"workflow_runs":[]}' | jq -r "${filtro:-.}"; fi ;;
  */issues/[0-9]*)
    num="${url##*/}"; jq ".[] | select(.number == $num)" < "$GH_ISSUES" | jq -r "${filtro:-.}" ;;
  *issues*)
    # Paginação de verdade: GH_POR_PAGINA itens por página (padrão 100), como o GitHub.
    # GH_INSTAVEL=<arq>: na 1ª leitura completa, a página 2 em diante vem deslocada de 1 item (uma
    # issue fechada entre as páginas), e o mais antigo some — o caso da paginação não atômica.
    pg="$(printf '%s' "$url" | grep -oE '[?&]page=[0-9]+' | grep -oE '[0-9]+$' || echo 1)"
    k="${GH_POR_PAGINA:-100}"; d=0
    if [ -n "${GH_INSTAVEL:-}" ]; then
      [ "$pg" = 1 ] && echo x >> "$GH_INSTAVEL"
      [ "$(wc -l < "$GH_INSTAVEL")" = 1 ] && [ "$pg" -gt 1 ] && d=1
    fi
    estado=all; case "$url" in *state=open*) estado=open ;; esac
    jq --arg e "$estado" "if type == \"array\" then [.[] | select(\$e == \"all\" or (.state // \"open\") == \"open\")] | .[($pg-1)*$k+$d : $pg*$k+$d] else . end" < "$GH_ISSUES" | jq -r "${filtro:-.}" ;;
  *) echo "dublê: url inesperada $url" >&2; exit 1 ;;
esac
DUBLE
chmod +x "$base/bin/gh"
export PATH="$base/bin:$PATH"

declare -A ok=() ruim=() pulados=()
secao=raia1
confere() { # confere "<descrição>" <comando de teste...>
  local d="$1"; shift
  if "$@"; then ok[$secao]=$(( ${ok[$secao]:-0} + 1 ))
  else ruim[$secao]=$(( ${ruim[$secao]:-0} + 1 )); echo "  REPROVOU [$secao] $d"; fi
}
tem() { printf '%s' "$1" | grep -qF -- "$2"; }
assunto() { git --git-dir="$REMOTO" log -1 --format=%s "refs/heads/$1" 2>/dev/null; }
existe_remoto() { git --git-dir="$REMOTO" rev-parse -q --verify "refs/heads/$1" >/dev/null; }
cp_() { bash "$script" "$@" 2>&1; }

novo_remoto() { # um remoto bare com a main e um clone de trabalho em $base/<nome>
  rm -rf "$base/remoto.git" "$base"/c*
  export REMOTO="$base/remoto.git"
  git init -q --bare "$REMOTO"
  git clone -q "$REMOTO" "$base/c0" 2>/dev/null
  (cd "$base/c0" && git switch -q -c main && echo base > a.txt && mkdir -p .claude/robo/raias/2 \
    && echo q > .claude/robo/QUADRO.md && echo q2 > .claude/robo/raias/2/QUADRO.md \
    && printf '# Estado\n> **Migration mais nova: 0304_x.sql.**\n' > ESTADO.md \
    && git add -A && git commit -qm base && git push -q origin main)
}
clone() { # clone <nome> <branch>: clone novo, na branch (criada da main se não existe no remoto)
  git clone -q "$REMOTO" "$base/$1" 2>/dev/null
  (cd "$base/$1" && if existe_remoto "$2"; then git switch -q -c "$2" "origin/$2"; else git switch -q -c "$2" origin/main; fi)
}

R1=claude/robo-2026-12-02
R2=claude/robo-2-2026-12-02

# === raia1: os cenários da ficha, nomes de hoje =====================================================
secao=raia1
novo_remoto
clone c1 "$R1"; cd "$base/c1"
s="$(cp_ - batimento)"; confere "batimento sem espelho diz 'nenhum'" tem "$s" "BATIMENTO nenhum"
git push -q -u origin HEAD 2>/dev/null
echo fatia > a.txt; echo novo > b.txt; git add b.txt
idx_antes="$(git diff --cached --name-only)"
s="$(cp_ "$R1" uma)"; confere "uma imprime 'foto <sha>'" tem "$s" "foto "
confere "foto vai para claude/robo-salvo" existe_remoto claude/robo-salvo
confere "assunto da foto diz a branch" tem "$(assunto claude/robo-salvo)" "de $R1"
confere "pai da foto é o HEAD" test "$(git --git-dir="$REMOTO" rev-parse claude/robo-salvo^)" = "$(git rev-parse HEAD)"
confere "a foto não mexe no índice do turno" test "$(git diff --cached --name-only)" = "$idx_antes"
confere "a foto não mexe na branch de trabalho no remoto" test "$(git --git-dir="$REMOTO" rev-parse "$R1")" = "$(git rev-parse HEAD)"
s="$(cp_ - batimento)"; confere "batimento 0 min da raia 1" tem "$s" "BATIMENTO 0 min — foto"
confere "batimento diz de qual branch" tem "$s" "de $R1"
clone c2 "$R1"; cd "$base/c2"
s="$(cp_ "$R1" restaurar)"; confere "restaurar traz a fatia cortada (RESTAURADO)" tem "$s" "RESTAURADO"
confere "o arquivo restaurado tem o conteúdo da foto" test "$(cat a.txt)" = fatia
git reset -q --hard HEAD; git clean -fdq
cd "$base/c1"; git stash -q -u; cp_ "$R1" uma >/dev/null
cd "$base/c2"; s="$(cp_ "$R1" restaurar)"; confere "foto igual à ponta → NADA-A-RESTAURAR" tem "$s" "NADA-A-RESTAURAR"
cd "$base/c1"; git stash pop -q; git add -A; git commit -qm "fatia 1"; cp_ "$R1" uma >/dev/null
cd "$base/c2"; s="$(cp_ "$R1" restaurar)"; confere "commit que não subiu → AVANCEI" tem "$s" "AVANCEI: 1 commit"
cd "$base/c1"; git push -q 2>/dev/null; echo outra > c.txt; cp_ "$R1" uma >/dev/null; rm c.txt
echo q2 > .claude/robo/QUADRO.md; git commit -qm quadro -- .claude/robo/QUADRO.md; git push -q 2>/dev/null
clone c3 "$R1"; cd "$base/c3"
s="$(cp_ "$R1" restaurar)"; rc=$?
confere "foto com fatia que não está na ponta → PAROU 11 (não descarta)" test "$rc" = 11
# O mesmo arranjo com a fatia num caminho com espaço: o `-- $mudados` sem aspas o partia em dois,
# e o restaurar descartava a fatia como "foto velha".
cd "$base/c1"; mkdir -p "Business Plan"; echo fatia > "Business Plan/p.md"; cp_ "$R1" uma >/dev/null; rm -r "Business Plan"
echo q3 > .claude/robo/QUADRO.md; git commit -qm quadro2 -- .claude/robo/QUADRO.md; git push -q 2>/dev/null
cd "$base/c3"; git fetch -q; git merge -q --ff-only "origin/$R1"
s="$(cp_ "$R1" restaurar)"; rc=$?
confere "fatia em caminho com espaço que não está na ponta → PAROU 11 (não descarta)" test "$rc" = 11
cd "$base/c1"; cp_ "$R1" uma >/dev/null
cd "$base/c3"; git fetch -q; git merge -q --ff-only "origin/$R1"; echo d > d.txt; git add d.txt; git commit -qm "fatia 2"; git push -q 2>/dev/null
s="$(cp_ "$R1" restaurar)"; confere "foto velha já coberta → IGNORADA" tem "$s" "IGNORADA: foto velha"
cd "$base/c1"; git commit -qm div --allow-empty; cp_ "$R1" uma >/dev/null
cd "$base/c3"; s="$(cp_ "$R1" restaurar)"; rc=$?; confere "foto divergente → PAROU 10" test "$rc" = 10
clone c4 claude/robo-2026-12-01; cd "$base/c4"; git push -q -u origin HEAD 2>/dev/null
s="$(cp_ claude/robo-2026-12-01 restaurar)"; confere "foto de outra branch da raia → IGNORADA" tem "$s" "IGNORADA: a foto é de outra branch"
git switch -q -c qualquer
s="$(cp_ claude/robo-2026-12-01 uma)"; rc=$?; confere "HEAD em outra branch → PAROU 4" test "$rc" = 4
git switch -q claude/robo-2026-12-01
git remote set-url origin "$base/nao-existe.git"
s="$(cp_ - batimento)"; rc=$?; confere "erro de rede no batimento → PAROU 7, nunca 'nenhum'" test "$rc" = 7
s="$(cp_ claude/robo-2026-12-01 restaurar)"; rc=$?; confere "erro de rede no restaurar → PAROU 7, nunca SEM-FOTO" test "$rc" = 7
git remote set-url origin "$REMOTO"
s="$(cp_ claude/robo-2026-12-01 laco 00:00)"; confere "laço depois da hora-limite → FIM" tem "$s" "CHECKPOINT FIM"
# Hora-limite 1 h à frente (nenhuma sessão real tem limite a mais de 5 h). Das 23:00 às 23:59 de
# SP ela cairia depois da meia-noite: o assert é PULADO em voz alta, nunca some do placar calado.
if [ "$(date -d '3 hours ago' +%H)" != 23 ]; then
  s="$(ROBO_CHECKPOINT_SEG=1 ROBO_DURACAO_SEG=2 bash "$script" claude/robo-2026-12-01 laco "$(date -d '2 hours ago' +%H:%M)" 2>&1)"; rc=$?
  confere "laço sai antes da duração pedindo RELIGAR (exit 6)" test "$rc" = 6
else
  pulados[$secao]=$(( ${pulados[$secao]:-0} + 1 )); echo "  PULADO [$secao] laço RELIGAR: 23 h em SP, o limite de 1 h cairia amanhã"
fi
s="$(cp_ - hora 00:00)"; confere "hora diz PASSOU para 00:00" tem "$s" "00:00: PASSOU"
# 00:10 de SP do dia 03/12 (03:10 UTC): a parada das 23:30 da rede da raia 2 já passou.
meia=$(date -d '2026-12-03 00:10 -0300' +%s)
s="$(ROBO_AGORA=$meia bash "$script" - hora 23:30 2>&1)"; confere "00:10 lê a hora-limite 23:30 de ontem como PASSOU" tem "$s" "23:30: PASSOU"
s="$(ROBO_AGORA=$meia bash "$script" - hora 05:00 2>&1)"; confere "00:10 lê 05:00 como FALTAM 290 min" tem "$s" "FALTAM 290 min"
s="$(ROBO_AGORA=$((meia - 3600)) bash "$script" - hora 23:30 2>&1)"; confere "23:10 lê 23:30 como FALTAM 20 min" tem "$s" "FALTAM 20 min"
for b in claude/robo-2026-11-30 "$R2" claude/robo-3-2026-12-02 claude/robo-integrador-2026-12-02 claude/robo-salvo-2 claude/robo-teste-proxy; do
  git push -q origin "HEAD:refs/heads/$b" 2>/dev/null
done
s="$(cp_ - lista)"
confere "lista da raia 1 tem as branches com data" tem "$s" "claude/robo-2026-11-30"
confere "lista da raia 1 termina em LISTA-OK" tem "$s" "LISTA-OK"
confere "lista da raia 1 não traz espelho nem branch de teste" bash -c '! printf "%s" "$1" | grep -qE "salvo|teste-proxy"' _ "$s"
s="$(GH_FALHA=1 bash "$script" - lista 2>&1)"; rc=$?
confere "gh falho → sem LISTA-OK" bash -c '! printf "%s" "$1" | grep -q LISTA-OK' _ "$s"
confere "gh falho → exit 7" test "$rc" = 7

# === raias: duas raias ao mesmo tempo ==============================================================
secao=raias
novo_remoto
clone r1 "$R1"; clone r2 "$R2"
cd "$base/r1"; git push -q -u origin HEAD 2>/dev/null; echo "da raia 1" > a.txt; cp_ "$R1" uma >/dev/null
cd "$base/r2"; git push -q -u origin HEAD 2>/dev/null; echo "da raia 2" > a.txt; cp_ "$R2" uma >/dev/null
confere "foto da raia 2 não sobrescreve o espelho da raia 1" tem "$(assunto claude/robo-salvo)" "de $R1"
confere "foto da raia 2 vai para claude/robo-salvo-2" tem "$(assunto claude/robo-salvo-2)" "de $R2"
s="$(cp_ - batimento)"; confere "batimento da raia 1 lê só o espelho da raia 1" tem "$s" "de $R1"
s="$(cp_ raia2 batimento)"; confere "batimento da raia 2 lê o espelho da raia 2" tem "$s" "de $R2"
s="$(cp_ raia3 batimento)"; confere "raia 3 sem foto → BATIMENTO nenhum (as outras vivas não contam)" tem "$s" "BATIMENTO nenhum"
clone r1b "$R1"; cd "$base/r1b"; s="$(cp_ "$R1" restaurar)"
confere "raia 1 restaura a própria fatia com a raia 2 viva" tem "$s" "RESTAURADO"
confere "e o conteúdo é o da raia 1" test "$(cat a.txt)" = "da raia 1"
clone r2b "$R2"; cd "$base/r2b"; s="$(cp_ "$R2" restaurar)"
confere "raia 2 restaura a própria fatia" tem "$s" "RESTAURADO"
confere "e o conteúdo é o da raia 2" test "$(cat a.txt 2>/dev/null)" = "da raia 2"
cd "$base/r1"; git push -q origin "HEAD:refs/heads/claude/robo-3-2026-12-01" 2>/dev/null
s1="$(cp_ - lista)"; s2="$(cp_ raia2 lista)"; s3="$(cp_ raia3 lista)"
confere "lista da raia 1 não traz a branch da raia 2" bash -c '! printf "%s" "$1" | grep -q "robo-2-"' _ "$s1"
confere "lista da raia 2 traz a própria branch" tem "$s2" "$R2"
confere "lista da raia 2 não traz a da raia 1 nem a da 3" bash -c '! printf "%s" "$1" | grep -qE "^claude/robo-(2026|3-)"' _ "$s2"
confere "lista da raia 3 traz só a própria" test "$(printf '%s\n' "$s3" | grep -c '^claude/')" = 1
s="$(cp_ claude/robo-qualquer batimento)"; rc=$?
confere "seletor que não é raia → PAROU 2, não 'raia 1'" test "$rc" = 2

# === reservas: fora e colisao ======================================================================
secao=reservas
export GH_ISSUES="$base/issues.json"
corpo() { printf '## Item\n%s\n\n## Fatias\n1. uma\n\n## Arquivos\n%s\n\n## Raia\nx\n' "$1" "$2"; }
jq -n \
  --arg b10 "$(corpo X '- `portal/src/`
- `Business Plan/x y.md`')" \
  --arg b11 "$(corpo Y '- `N8N/lib/a.mjs`
- `ESTADO.md`')" \
  --arg b12 "$(corpo Z '- `portal/src/app/page.tsx`')" \
  --arg b15 "Sem a seção de arquivos." \
  --arg b16 "$(corpo P '- `./N8N/lib`')" \
  --arg b17 "$(corpo Q '- `N8N/lib/b.mjs`')" \
  --arg b18 "$(corpo R '- `portal/src/app/casos/[id]/page.tsx`')" \
  --arg b19 "$(corpo S '- `N8N/novo`')" \
  --arg b20 "$(corpo T '- `N8N/novo/b.mjs`')" \
  --arg b22 "$(corpo U '- `N8N/bin/rodar`')" \
  --arg b23 "$(corpo V '- `N8N/lib/c.mjs`')
## Concluída
abc1234" \
  --arg b25 "$(printf '## Item\nX\n\n## Fatias\n1. uma\n2. duas\n10. dez\n- nota solta\n\n## Arquivos\n- `a.txt`\n- `descartada-so.txt`\n\n## Descartada\nmotivo\n')" \
  --arg b26 "$(corpo Y2 '- `a.txt`')" \
  --arg b28 "$(corpo A2 '- `N8N/lib/a.mjs`')" \
  --arg b29 "$(corpo B2 '- `N8N/bin/rodar`
- `so-29.txt`')
## Descartada
x" \
  --arg b33 "$(corpo REGRAS '- `.claude/commands/`
- `CLAUDE.md`
- `.claude/conhecimento/cobertura.json`
- `.claude/conhecimento/fichas/`')" \
  --arg b24 "$(corpo W '- `N8N/lib/d.mjs`')
nota: ainda não é ## Concluída" \
  '[{number:10,title:"Robô: trabalho — X [raia 1]",body:$b10},
    {number:11,title:"Robô: trabalho — Y [raia 2]",body:$b11},
    {number:12,title:"Robô: trabalho — Z [raia 2]",body:$b12},
    {number:13,title:"Robô: bloqueio — algo [raia 1]",body:"- `N8N/lib/a.mjs`"},
    {number:14,title:"Robô: trabalho — PR [raia 3]",body:$b12,pull_request:{}},
    {number:15,title:"Robô: trabalho — W [raia 3]",body:$b15},
    {number:16,title:"Robô: trabalho — P [raia 1]",body:$b16},
    {number:17,title:"Robô: trabalho — Q [raia 3]",body:$b17},
    {number:18,title:"Robô: trabalho — R [raia 2]",body:$b18},
    {number:19,title:"Robô: trabalho — S [raia 1]",body:$b19},
    {number:20,title:"Robô: trabalho — T [raia 3]",body:$b20},
    {number:21,title:"Robô: qual fonte? [raia 2]",body:"x"},
    {number:22,title:"Robô: trabalho — U [raia 2]",body:$b22},
    {number:23,title:"Robô: trabalho — V [raia 2]",body:$b23},
    {number:24,title:"Robô: trabalho — W [raia 2]",body:$b24},
    {number:25,title:"Robô: trabalho — X [raia 2]",body:$b25},
    {number:26,title:"Robô: trabalho — Y2 [raia 3]",body:$b26},
    {number:27,title:"Robô: trabalho — Z2 [raia 2]",body:$b26},
    {number:28,title:"Robô: trabalho — A2 [raia 2]",body:$b28},
    {number:29,title:"Robô: trabalho — B2 [raia 2]",body:$b29}]
  | map(.user = {login:"rodrigovaroto-wq"})
  + [{number:30,title:"Robô: trabalho — invasor [raia 1]",body:"sem lista",user:{login:"estranho"}},
     {number:31,title:"Robô: bloqueio — invasor",body:"x",user:{login:"estranho"}},
     {number:32,title:"Robô: trabalho — sem autor [raia 2]",body:"sem lista"}]
  + [{number:33,title:"Robô: trabalho — regras [raia 2]",body:$b33,user:{login:"rodrigovaroto-wq"}}]' > "$GH_ISSUES"
novo_remoto
(cd "$base/c0" && mkdir -p N8N/lib && echo z > N8N/lib/z.mjs && git add -A && git commit -qm lib && git push -q origin main 2>/dev/null)
clone f2 "$R2"; cd "$base/f2"
s="$(cp_ raia3 colisao 17)"; confere "pasta sem / e com ./ (#16 ./N8N/lib) colide com arquivo dentro dela" tem "$s" "COLIDE #16"
s="$(cp_ raia2 colisao 11)"; confere "reserva disjunta → COLISAO-OK 0" tem "$s" "COLISAO-OK 0"
s="$(cp_ raia2 colisao 12)"; confere "pasta reservada antes pela raia 1 → COLIDE #10" tem "$s" "COLIDE #10"
confere "e só ela (a #11 é da mesma raia)" tem "$s" "COLISAO-OK 1"
s="$(GH_POR_PAGINA=3 bash "$script" raia3 colisao 17 2>&1)"
confere "reserva mais antiga na página anterior da API ainda colide" tem "$s" "COLIDE #16"
s="$(GH_POR_PAGINA=3 bash "$script" raia2 reservas 2>&1)"
confere "reservas lista as de todas as páginas" tem "$s" "RESERVAS-OK 18"
confere "reserva com '## Descartada' sai como DESCARTADA" tem "$s" "#25 Robô: trabalho — X [raia 2] [DESCARTADA"
confere "reserva com '## Concluída' no corpo sai como CONCLUÍDA" tem "$s" "#23 Robô: trabalho — V [raia 2] [CONCLUÍDA]"
confere "e a sem ela, como EM CURSO" tem "$s" "#22 Robô: trabalho — U [raia 2] [EM CURSO]"
confere "'## Concluída' no meio de uma linha não marca (só a linha inteira)" tem "$s" "#24 Robô: trabalho — W [raia 2] [EM CURSO]"
confere "reservas traz o título (o item)" tem "$s" "#12 Robô: trabalho — Z [raia 2]"
confere "reserva sem lista aparece como tal" tem "$s" "    (sem lista de arquivos)"
s="$(GH_FALHA=1 bash "$script" raia2 reservas 2>&1)"; rc=$?
confere "gh falho nas reservas → exit 7, sem RESERVAS-OK" test "$rc" = 7
s="$(cp_ raia3 colisao 15)"; confere "reserva sem lista colide com todas as mais antigas" tem "$s" "COLISAO-OK 3"
s="$(cp_ raia2 colisao 15)"; rc=$?; confere "reserva de outra raia → PAROU 2" test "$rc" = 2
s="$(cp_ raia2 colisao 14)"; rc=$?; confere "PR com título de reserva não é reserva → PAROU 7" test "$rc" = 7
mkdir -p N8N/lib portal/src "Business Plan"
echo x > N8N/lib/a.mjs; echo x > ESTADO.md; echo x > .claude/robo/raias/2/QUADRO.md; echo x > .claude/robo/QUADRO.md
echo x > portal/src/x.ts; echo x > "Business Plan/novo arquivo.md"
git add N8N ESTADO.md .claude; git commit -qm fatia
git fetch -q origin main
s="$(cp_ "$R2" fora)"
confere "fora acusa o arquivo de outra reserva" tem "$s" "FORA portal/src/x.ts"
confere "fora acusa caminho com espaço, não rastreado" tem "$s" "FORA Business Plan/novo arquivo.md"
confere "raia que edita ESTADO.md é acusada (quem o escreve é o integrador)" tem "$s" "FORA ESTADO.md"
confere "quadros não contam" tem "$s" "FORA-OK 3"
clone f1 "$R1"; cd "$base/f1"; mkdir -p portal/src/a "Business Plan"
echo x > portal/src/a/b.ts; echo x > "Business Plan/x y.md"; git fetch -q origin main
s="$(cp_ "$R1" fora)"; confere "dentro das pastas e arquivos reservados → FORA-OK 0" tem "$s" "FORA-OK 0"
# Renome: tirar um arquivo da pasta reservada por outra raia também é tocar nele.
cd "$base/f2"; mkdir -p portal/src; git reset -q --hard HEAD; git clean -fdq
cd "$base/c0"; mkdir -p portal/src; echo y > portal/src/velho.ts; git add -A; git commit -qm velho; git push -q origin main 2>/dev/null
cd "$base/f2"; git fetch -q origin main; git merge -q --no-edit origin/main; git mv portal/src/velho.ts N8N/lib/novo.mjs
s="$(cp_ "$R2" fora)"; confere "renome tirando arquivo da reserva de outra raia → FORA da origem" tem "$s" "FORA portal/src/velho.ts"
echo guardar > portal/src/guardar.ts
s="$(cp_ "$R2" guardar 99)"; confere "guardar empurra a fatia para claude/robo-salvo-bloqueio-99" tem "$s" "GUARDADA em claude/robo-salvo-bloqueio-99"
confere "a branch guardada tem o arquivo da fatia" test "$(git --git-dir="$REMOTO" show claude/robo-salvo-bloqueio-99:portal/src/guardar.ts 2>/dev/null)" = guardar
confere "guardar não toca o espelho da raia" bash -c '! git --git-dir="$1" rev-parse -q --verify refs/heads/claude/robo-salvo-2 >/dev/null' _ "$REMOTO"
rm portal/src/guardar.ts
git switch -q -c harness origin/main
s="$(cp_ "$R2" fora)"; rc=$?; confere "fora com HEAD fora da branch → PAROU 4, nunca FORA-OK 0" test "$rc" = 4
git switch -q "$R2"
cd "$base/f1"
s="$(GH_FALHA=1 bash "$script" "$R1" fora 2>&1)"; rc=$?
confere "gh falho no fora → exit 7, sem FORA-OK" test "$rc" = 7

# --- ciclo 2 das raias: rota [id], pasta nova, migração, acréscimo, colisao todas, guardar, perguntas
clone f3 "$R2"; cd "$base/f3"; git fetch -q origin main
s="$(cp_ raia2 reservas)"; confere "rota [id] do Next é caminho, não glob" tem "$s" "portal/src/app/casos/[id]/page.tsx"
s="$(cp_ raia3 colisao 20)"; confere "pasta nova sem / (N8N/novo) colide com arquivo dentro dela" tem "$s" "COLIDE #19"
s="$(cp_ raia2 colisao 11)"; confere "sem 'todas', reserva mais nova não conta" tem "$s" "COLISAO-OK 0"
s="$(cp_ raia2 colisao 11 todas)"; confere "com 'todas' (reserva ampliada), a mais nova de outra raia conta" tem "$s" "COLIDE #16"
mkdir -p "portal/src/app/casos/[id]" .claude/memory; echo p > "portal/src/app/casos/[id]/page.tsx"; echo m > .claude/memory/MEMORY.md
sed -i 's/0304_x/0306_y/' ESTADO.md
s="$(cp_ "$R2" fora)"
confere "arquivo em rota [id] reservado não é FORA" bash -c '! printf "%s" "$1" | grep -q "FORA portal"' _ "$s"
confere "trocar só a linha 'Migration mais nova' do ESTADO.md não é FORA (o run.sh do CI exige)" bash -c '! printf "%s" "$1" | grep -q "FORA ESTADO.md"' _ "$s"
confere "índice da memória é acréscimo, não FORA" tem "$s" "FORA-OK 0"
mkdir -p N8N/bin; echo r > N8N/bin/rodar
s="$(cp_ "$R2" fora)"; confere "arquivo novo sem ponto, reservado, não é FORA" bash -c '! printf "%s" "$1" | grep -q "FORA N8N/bin/rodar"' _ "$s"
rm -r N8N/bin
echo "outra linha" >> ESTADO.md
s="$(cp_ "$R2" fora)"; confere "qualquer outra linha no ESTADO.md continua FORA" tem "$s" "FORA ESTADO.md"
s1="$(cp_ "$R2" guardar 98)"; s2="$(cp_ "$R2" guardar 98)"
confere "a 2ª guarda da mesma issue vai para outro nome" tem "$s2" "GUARDADA em claude/robo-salvo-bloqueio-98-2"
confere "e a 1ª continua lá" existe_remoto claude/robo-salvo-bloqueio-98
s="$(GH_POR_PAGINA=3 bash "$script" raia2 perguntas 2>&1)"
confere "perguntas pagina e não mistura reservas" tem "$s" "PERGUNTAS-OK 2"
confere "perguntas traz a de outra página" tem "$s" "#21 Robô: qual fonte? [raia 2]"
s="$(GH_FALHA=1 bash "$script" raia2 perguntas 2>&1)"; rc=$?; confere "gh falho nas perguntas → exit 7" test "$rc" = 7
# Repositório público: issue de quem não é o dono não é reserva nem bloqueio (#30 e #31 de um
# estranho, #32 sem autor). Sem o filtro, RESERVAS-OK e PERGUNTAS-OK contam a mais e a #30, sem
# lista, colide com tudo.
s="$(cp_ raia2 reservas)"
confere "reserva de estranho não entra nas reservas" bash -c '! printf "%s" "$1" | grep -q "#30 "' _ "$s"
confere "issue sem autor não entra nas reservas" bash -c '! printf "%s" "$1" | grep -q "#32 "' _ "$s"
s="$(cp_ raia2 perguntas)"
confere "bloqueio de estranho não entra nas perguntas" bash -c '! printf "%s" "$1" | grep -q "#31 "' _ "$s"
s="$(cp_ raia3 colisao 26 todas)"
confere "reserva sem lista de estranho não colide" bash -c '! printf "%s" "$1" | grep -q "COLIDE #30"' _ "$s"

# --- fatias: "feita" = commit vivo com a linha exata "Reserva: #N fatia K"
cd "$base/f3"; git reset -q --hard HEAD; git clean -fdq
s="$(cp_ raia2 fatias 25)"; confere "sem commit nenhum, as 3 fatias faltam" tem "$s" "FATIAS-OK 0/3"
echo 1 > c.txt; git add c.txt; git commit -qm "fatia um

Reserva: #25 fatia 1"; um=$(git rev-parse HEAD)
echo 10 > a.txt; git commit -qam "fatia dez, cita fatia 1 no texto: Reserva: #25 fatia 1 de novo

Reserva: #25 fatia 10"
s="$(cp_ raia2 fatias 25)"
confere "fatia 1 e 10 feitas, 2 falta" tem "$s" "FATIAS-OK 2/3"
confere "a fatia 2 aparece como FALTA" tem "$s" "FATIA 2 FALTA"
git revert --no-edit "$um" >/dev/null
s="$(cp_ raia2 fatias 25)"; confere "fatia revertida volta a FALTA" tem "$s" "FATIA 1 FALTA"
echo x > b.txt; git add b.txt; git commit -qm "regerar o grafo — Reserva: #25 fatia 2 citada no meio da linha"
s="$(cp_ raia2 fatias 25)"; confere "menção no meio da linha não conta como fatia feita" tem "$s" "FATIA 2 FALTA"
# Revert de PR inteiro (merge): o botão Revert do GitHub cita o sha do MERGE, não o da fatia.
base_m=$(git rev-parse HEAD); git switch -q -c pr-x
echo d > d.txt; git add d.txt; git commit -qm "fatia dois de verdade

Reserva: #25 fatia 2"
git switch -q "$R2"; git merge -q --no-ff --no-edit pr-x; m=$(git rev-parse HEAD)
s="$(cp_ raia2 fatias 25)"; confere "fatia trazida por merge conta como FEITA" bash -c '! printf "%s" "$1" | grep -q "FATIA 2 FALTA"' _ "$s"
git revert --no-edit -m 1 "$m" >/dev/null
s="$(cp_ raia2 fatias 25)"; confere "revert do merge do PR (botão do GitHub) volta a fatia a FALTA" tem "$s" "FATIA 2 FALTA"
git revert --no-edit "$(git rev-parse HEAD)" >/dev/null
s="$(cp_ raia2 fatias 25)"; confere "revert do revert (o código voltou) devolve a fatia a FEITA" bash -c '! printf "%s" "$1" | grep -q "FATIA 2 FALTA"' _ "$s"
inst="$base/instavel"; : > "$inst"
s="$(GH_POR_PAGINA=3 GH_INSTAVEL="$inst" bash "$script" raia2 reservas 2>&1)"
confere "paginação instável: relê até duas leituras iguais e não perde reserva" tem "$s" "RESERVAS-OK 18"
# Reserva DESCARTADA de outra raia não colide: #25 [raia 2, descartada] tem a.txt; #26 [raia 3] também.
s="$(cp_ raia3 colisao 26)"; confere "reserva descartada sem fatia a caminho não segura arquivo" tem "$s" "COLISAO-OK 0"
s="$(cp_ raia3 reservas)"; confere "reservas diz que a descartada sem fatia a caminho está livre" tem "$s" "#25 Robô: trabalho — X [raia 2] [DESCARTADA, livre]"
s="$(GH_FALHA_REFS=1 bash "$script" raia3 colisao 26 2>&1)"
confere "sem conseguir listar as branches da raia dona, a descartada segura (na dúvida, segura)" tem "$s" "COLIDE #25"
confere "e o motivo é dito: erro, não colisão" tem "$s" "erro, não colisão"
git push -q origin "HEAD:refs/heads/$R2" 2>/dev/null
s="$(cp_ raia3 colisao 26)"; confere "reserva descartada com fatia fora da main na branch da raia segura o arquivo" tem "$s" "COLIDE #25"
s="$(cp_ raia3 reservas)"; confere "reservas diz que a descartada com fatia a caminho segura" tem "$s" "[DESCARTADA, segura]"
s="$(cp_ raia2 fatias 13)"; rc=$?; confere "reserva sem fatias numeradas → PAROU 7, não '0/0 feitas'" test "$rc" = 7

# --- classificar: de que item é a fatia restaurada
clone k2 "$R2"; cd "$base/k2"; git fetch -q origin main
q2_orig="$(cat .claude/robo/raias/2/QUADRO.md)"
echo cortado >> .claude/robo/raias/2/QUADRO.md
mkdir -p "portal/src/app/casos/[id]"; echo p > "portal/src/app/casos/[id]/page.tsx"
s="$(cp_ "$R2" classificar)"; confere "fatia nos arquivos da reserva em curso → ITEM #18 (o quadro editado não conta)" tem "$s" "ITEM #18"
rm -r "portal/src/app/casos"; echo z > descartada-so.txt
s="$(cp_ "$R2" classificar)"; confere "fatia só com arquivo da reserva descartada (e o quadro) → CANCELADA #25" tem "$s" "CANCELADA #25"
rm descartada-so.txt; mkdir -p zz "portal/src/app/casos/[id]"; echo p > "portal/src/app/casos/[id]/page.tsx"; echo z > zz/novo.txt
s="$(cp_ "$R2" classificar)"; confere "arquivo em nenhuma reserva → FORA, não 'cancelada'" tem "$s" "FORA zz/novo.txt"
rm -r zz "portal/src/app/casos"
s="$(cp_ "$R2" classificar)"; confere "só o quadro mudou → SO-ISENTOS" tem "$s" "SO-ISENTOS"
s="$(GH_FALHA=1 bash "$script" "$R2" classificar 2>&1)"; rc=$?; confere "gh falhando no classificar → exit 7, sem CLASSIFICAR-OK" test "$rc" = 7
# #27 [raia 2] em curso, MAIS NOVA que a descartada #25, no mesmo a.txt: a fatia é do item novo.
a_orig="$(cat a.txt)"; echo y > a.txt
s="$(cp_ "$R2" classificar)"; confere "arquivo na descartada e numa em curso mais nova → ITEM #27, não CANCELADA" tem "$s" "ITEM #27"
printf '%s\n' "$a_orig" > a.txt
# #23 [raia 2] CONCLUÍDA com N8N/lib/c.mjs: fatia cortada não é de item concluído.
mkdir -p N8N/lib; echo c > N8N/lib/c.mjs
s="$(cp_ "$R2" classificar)"; confere "correção em arquivo de reserva concluída é dela (ITEM #23), não FORA" tem "$s" "ITEM #23"
rm N8N/lib/c.mjs
# #11 e #22 [raia 2] em curso; #22 tem N8N/bin/rodar e #11 N8N/lib/a.mjs: dois itens → AMBIGUA.
mkdir -p N8N/bin; echo r > N8N/bin/rodar; tinha_a=n; [ -e N8N/lib/a.mjs ] && { tinha_a=s; a_lib="$(cat N8N/lib/a.mjs)"; }; echo a2 > N8N/lib/a.mjs
s="$(cp_ "$R2" classificar)"; confere "fatia com arquivos de dois itens em curso → AMBIGUA, sem descartar" tem "$s" "AMBIGUA"
rm -r N8N/bin; if [ "$tinha_a" = s ]; then printf '%s\n' "$a_lib" > N8N/lib/a.mjs; else rm -f N8N/lib/a.mjs; fi
printf '%s\n' "$q2_orig" > .claude/robo/raias/2/QUADRO.md

# Arquivo só da descartada #25 junto com arquivo do item vivo #18 → AMBIGUA, nunca CANCELADA.
mkdir -p "portal/src/app/casos/[id]"; echo p > "portal/src/app/casos/[id]/page.tsx"; echo z > descartada-so.txt
s="$(cp_ "$R2" classificar)"; confere "fatia com arquivo do item cancelado e do item vivo → AMBIGUA, sem descartar" tem "$s" "AMBIGUA"
rm -r "portal/src/app/casos" descartada-so.txt
# Arquivo em duas reservas vivas (#11 em curso e #28 em curso, ambas com N8N/lib/a.mjs) → AMBIGUA.
mkdir -p N8N/lib; tinha_a=n; [ -e N8N/lib/a.mjs ] && { tinha_a=s; a_lib="$(cat N8N/lib/a.mjs)"; }; echo a3 > N8N/lib/a.mjs
s="$(cp_ "$R2" classificar)"; confere "arquivo em duas reservas vivas → AMBIGUA" tem "$s" "AMBIGUA"
if [ "$tinha_a" = s ]; then printf '%s\n' "$a_lib" > N8N/lib/a.mjs; else rm -f N8N/lib/a.mjs; fi
# Descartada #29 MAIS NOVA que a em curso #22 no mesmo arquivo → AMBIGUA.
mkdir -p N8N/bin; echo r > N8N/bin/rodar
s="$(cp_ "$R2" classificar)"; confere "descartada mais nova que a em curso no mesmo arquivo → AMBIGUA" tem "$s" "AMBIGUA"
rm -r N8N/bin
# Dois itens vivos em arquivos distintos, sem arquivo ambíguo: #12 e #18 → AMBIGUA (ramo n_itens).
mkdir -p "portal/src/app/casos/[id]"; echo p > "portal/src/app/casos/[id]/page.tsx"; tinha_pg=n; [ -e portal/src/app/page.tsx ] && { tinha_pg=s; pg="$(cat portal/src/app/page.tsx)"; }; echo q > portal/src/app/page.tsx
s="$(cp_ "$R2" classificar)"; confere "fatia de dois itens vivos em arquivos distintos → AMBIGUA" tem "$s" "AMBIGUA"
rm -r "portal/src/app/casos"; if [ "$tinha_pg" = s ]; then printf '%s\n' "$pg" > portal/src/app/page.tsx; else rm -f portal/src/app/page.tsx; fi
# Arquivo só da descartada #25 junto com arquivo ambíguo por si (rodar: #22 viva e #29 descartada mais nova) → AMBIGUA, não CANCELADA.
echo z > descartada-so.txt; mkdir -p N8N/bin; echo r > N8N/bin/rodar
s="$(cp_ "$R2" classificar)"; confere "arquivo do cancelado junto com arquivo ambíguo → AMBIGUA, não CANCELADA" tem "$s" "AMBIGUA"
rm -r N8N/bin descartada-so.txt
# fora: a descartada #29 da própria raia está livre (sem fatia a caminho) e não cobre mais so-29.txt;
# a #25 está segura (fatias dela na branch da raia) e cobre descartada-so.txt.
echo s > so-29.txt; echo z > descartada-so.txt
s="$(cp_ "$R2" fora)"
confere "fora: descartada livre da própria raia não cobre o arquivo" tem "$s" "FORA so-29.txt"
confere "fora: descartada segura da própria raia ainda cobre" bash -c '! printf "%s" "$1" | grep -q "FORA descartada-so.txt"' _ "$s"
s="$(GH_FALHA_REFS=1 bash "$script" "$R2" fora 2>&1)"; rc=$?
confere "fora sem conseguir conferir a descartada → exit 7, nunca FORA-OK" bash -c '[ "$1" = 7 ] && ! printf "%s" "$2" | grep -q FORA-OK' _ "$rc" "$s"
mkdir -p zz; echo z > zz/novo.txt
s="$(cp_ "$R2" classificar)"; confere "classificar: arquivo sem reserva junto com o do cancelado → FORA (guarda), não CANCELADA (reset)" tem "$s" "FORA zz/novo.txt"
rm -r zz
rm so-29.txt descartada-so.txt
# Arquivo compartilhado (HANDOFF.md) → FORA, mesmo se alguém o reservou.
echo h > HANDOFF.md
s="$(cp_ "$R2" classificar)"; confere "arquivo compartilhado na fatia → FORA" tem "$s" "FORA HANDOFF.md"
rm HANDOFF.md

# Um commit "Reserva: #29 parcial" (0.7, alternativa B) também é trabalho a caminho: a descartada
# #29 passa a segura, e o colisao das outras raias a respeita.
echo s > so-29.txt; git add so-29.txt; git commit -qm "parcial

Reserva: #29 parcial"; git push -q origin "HEAD:refs/heads/$R2" 2>/dev/null
s="$(cp_ raia2 reservas)"; confere "commit 'Reserva: #r parcial' na branch deixa a descartada segura" tem "$s" "#29 Robô: trabalho — B2 [raia 2] [DESCARTADA, segura]"

# Caminho proibido ao robô (decisão do dono, 03/12/2026): a regra dele, o portão e o CLAUDE.md
# são FORA mesmo reservados (#33 reserva os três); a ficha, reservada, não.
git reset -q --hard HEAD; git clean -fdq
mkdir -p .claude/commands .claude/conhecimento/fichas; echo x > .claude/commands/turno.md; echo x > CLAUDE.md
echo '{}' > .claude/conhecimento/cobertura.json; echo f > .claude/conhecimento/fichas/f.md
s="$(cp_ "$R2" fora)"
confere "regra do robô reservada continua FORA" tem "$s" "FORA .claude/commands/turno.md"
confere "CLAUDE.md reservado continua FORA" tem "$s" "FORA CLAUDE.md"
confere "piso do conferir (cobertura.json) reservado continua FORA" tem "$s" "FORA .claude/conhecimento/cobertura.json"
confere "ficha reservada não é FORA" bash -c '! printf "%s" "$1" | grep -q "FORA .claude/conhecimento/fichas"' _ "$s"
confere "e diz por quê: proibido ao robô" tem "$s" "CLAUDE.md é proibido ao robô"
s="$(cp_ "$R2" classificar)"; confere "classificar: fatia em regra do robô → FORA, nunca ITEM" tem "$s" "FORA .claude/commands/turno.md"
rm -r .claude/commands .claude/conhecimento CLAUDE.md
echo 'sonar.exclusions=**' > .sonarcloud.properties; mkdir -p portal; echo '{}' > portal/tsconfig.json; mkdir -p .claude/conhecimento/fichas; echo r > .claude/conhecimento/fichas/robo-em-turnos.md
s="$(cp_ "$R2" fora)"
confere "Sonar (portão do merge) é proibido ao robô" tem "$s" ".sonarcloud.properties é proibido ao robô"
confere "a ficha da regra do robô é proibida (as outras não)" tem "$s" "FORA .claude/conhecimento/fichas/robo-em-turnos.md"
confere "tsconfig do portal (portão do tsc) é proibido ao robô" tem "$s" "portal/tsconfig.json é proibido ao robô"
rm -r .sonarcloud.properties .claude/conhecimento portal/tsconfig.json
mkdir -p .claude/robo; touch .claude/robo/QUADRO.md; cp .claude/robo/QUADRO.md "$base/quadro.bak"
printf '%s\n' "Merge automático: LIGADO" >> .claude/robo/QUADRO.md
s="$(cp_ "$R2" fora)"; confere "QUADRO: mexer na linha 'Merge automático:' → FORA" tem "$s" "a linha 'Merge automático:' só o dono muda"
cp "$base/quadro.bak" .claude/robo/QUADRO.md
printf '%s\n' "- [ ] item novo da fila [raia 2]" >> .claude/robo/QUADRO.md
s="$(cp_ "$R2" fora)"; confere "QUADRO: acrescentar na Fila continua livre" bash -c '! printf "%s" "$1" | grep -q "FORA .claude/robo/QUADRO.md"' _ "$s"
cp "$base/quadro.bak" .claude/robo/QUADRO.md; git ls-files --error-unmatch .claude/robo/QUADRO.md >/dev/null 2>&1 || rm .claude/robo/QUADRO.md

# === operacao: data, pausa, fila e testes (decisões do dono, 03/12/2026) ============================
secao=operacao
novo_remoto
export GH_POSTS="$base/posts.txt"; : > "$GH_POSTS"
ag=$(date -d 2026-12-04T01:00:00Z +%s)
s="$(ROBO_AGORA=$ag bash "$script" - data 2>&1)"; confere "data de SP às 22:00 de SP (01:00 UTC) é a de SP, não a de UTC" test "$s" = 2026-12-03
s="$(bash "$script" - data "$(date -d 2026-12-04T02:59:00Z +%s)" 2>&1)"; confere "data de um instante dado (23:59 de SP)" test "$s" = 2026-12-03
s="$(bash "$script" - data abc 2>&1)"; rc=$?; confere "data com instante inválido → PAROU 2" test "$rc" = 2
ag=$(date -d 2026-12-03T15:30:00Z +%s)
s="$(ROBO_AGORA=$ag bash "$script" - hora 12:00 2>&1)"; confere "hora: 12:30 de SP já passou de 12:00" tem "$s" "PASSOU"
s="$(ROBO_AGORA=$ag bash "$script" - hora 13:00 2>&1)"; confere "hora: 12:30 de SP faltam 30 min para 13:00" tem "$s" "FALTAM 30 min"
confere "hora: AGORA diz a hora de SP" tem "$s" "AGORA 12:30 de SP"

dono_issue() { jq -n --argjson n "$1" --arg t "$2" --arg st "$3" --arg c "$4" --arg u "${5:-rodrigovaroto-wq}" '{number:$n,title:$t,state:$st,created_at:$c,user:{login:$u},body:"x"}'; }
issues() { jq -s . > "$GH_ISSUES"; }
velho="2026-01-01T00:00:00Z"
clone p1 "$R2"; cd "$base/p1"
printf '' | issues
s="$(cp_ raia2 pausa)"; confere "sem PARAR e sem revert → livre" tem "$s" "PAUSA-OK livre"
dono_issue 40 "Robô: PARAR" open "$velho" | issues
s="$(cp_ raia2 pausa)"; confere "PARAR aberta pelo dono → PAUSADO" tem "$s" "PAUSADO #40"
confere "e PAUSA-OK pausado" tem "$s" "PAUSA-OK pausado"
s="$(cp_ raia2 perguntas)"; confere "PARAR não é pergunta" tem "$s" "PERGUNTAS-OK 0"
{ dono_issue 44 "Robô: relatório semanal 2026-12-04" open "$velho"; dono_issue 45 "Robô: melhoria proposta — x [relatório]" open "$velho"; } | issues
s="$(cp_ raia2 perguntas)"; confere "relatório e melhoria proposta não são pergunta" tem "$s" "PERGUNTAS-OK 0"
dono_issue 41 "Robô: PARAR" open "$velho" estranho | issues
s="$(cp_ raia2 pausa)"; confere "PARAR de estranho não pausa" tem "$s" "PAUSA-OK livre"
s="$(GH_FALHA=1 bash "$script" raia2 pausa 2>&1)"; rc=$?; confere "gh falho na pausa → exit 7, nunca livre" bash -c '[ "$1" = 7 ] && ! printf "%s" "$2" | grep -q livre' _ "$rc" "$s"
# Reverts de merge do robô na main.
rev() { (cd "$base/c0" && git switch -q -c "revert-$1" main \
  && GIT_COMMITTER_DATE="$2" git commit -q --allow-empty -m "Revert \"Merge pull request #$1 from rodrigovaroto-wq/$3\"" \
  && git switch -q main && GIT_COMMITTER_DATE="$2" git merge -q --no-ff -m "Merge pull request #9$1 from rodrigovaroto-wq/revert-$1-$3" "revert-$1" \
  && git push -q origin main 2>/dev/null); }
hora1="$(date -u -d '1 hour ago' +%FT%TZ)"; antigo="$(date -u -d '9 days ago' +%FT%TZ)"
rev 401 "$hora1" claude/robo-2-2026-12-04
dono_issue 42 "Robô: PARAR — antiga" closed "$velho" | issues
s="$(cp_ raia2 pausa)"; confere "1 revert em 7 dias → livre" tem "$s" "PAUSA-OK livre"
rev 402 "$antigo" claude/robo-2-2026-11-20
rev 403 "$hora1" claude/robo-ajustes-finais
s="$(cp_ raia2 pausa)"; confere "revert antigo e revert de PR que não é de raia não contam" tem "$s" "PAUSA-OK livre"
(cd "$base/c0" && git commit -q --allow-empty -m 'Revert "Merge pull request #405 from estranho/claude/robo-2-2026-12-04"' && git push -q origin main 2>/dev/null)
s="$(cp_ raia2 pausa)"; confere "revert de PR de fork com nome de robô não conta" tem "$s" "PAUSA-OK livre"
rev 404 "$hora1" claude/robo-integrador-2026-12-05
s="$(cp_ raia2 pausa)"; confere "2 merges do robô revertidos em 7 dias → pausa sozinho" tem "$s" "PAUSADO-AGORA #9"
confere "e abre a issue Robô: PARAR" tem "$(cat "$GH_POSTS")" "Robô: PARAR — 2 merges revertidos em 7 dias"
: > "$GH_POSTS"; s="$(GH_FALHA_POST=1 bash "$script" raia2 pausa 2>&1)"; rc=$?
confere "sem conseguir abrir a PARAR → exit 7 (para mesmo assim), nunca livre" bash -c '[ "$1" = 7 ] && ! printf "%s" "$2" | grep -q livre' _ "$rc" "$s"
dono_issue 43 "Robô: PARAR — 2 merges revertidos" closed "$(date -u +%FT%TZ)" | issues
s="$(cp_ raia2 pausa)"; confere "PARAR fechada pelo dono depois dos reverts → livre (ele religou)" tem "$s" "PAUSA-OK livre"

# Fila do dono lida da main.
cd "$base/c0"
printf '%s\n' "# Quadro" "" "## Fila do dono" "" "- [ ] 2026-12-04 — aplicar 0305 em produção [raia 2]" \
  "- [ ] 2026-12-04 — republicar o n8n" "      do macro [raia 2]" "- [x] 2026-12-04 — feito [raia 2]" \
  "- [ ] 2026-12-02 — limpeza sem marca" "" "## Resumo desta branch" "" "- [ ] fora da fila [raia 2]" > .claude/robo/QUADRO.md
git commit -qam fila; git push -q origin main 2>/dev/null
cd "$base/p1"
s="$(cp_ raia2 fila)"; confere "fila conta só os pendentes com marca de raia, inclusive com a marca na continuação" tem "$s" "FILA-OK 2"
confere "fila mostra o pendente" tem "$s" "PENDENTE - [ ] 2026-12-04 — republicar o n8n do macro [raia 2]"
cd "$base/c0"; echo "# sem fila" > .claude/robo/QUADRO.md; git commit -qam semfila; git push -q origin main 2>/dev/null
cd "$base/p1"; s="$(cp_ raia2 fila)"; rc=$?; confere "QUADRO sem a seção da Fila → exit 7, nunca FILA-OK 0" test "$rc" = 7

# Teste que encolhe.
cd "$base/c0"; mkdir -p N8N/test Supabase/test
printf '%s\n' "import assert from 'node:assert';" "test('a', () => {" "  assert.equal(1, 1);" "  assert.ok(true);" "});" > N8N/test/a.test.mjs
printf '%s\n' "do \$\$ begin" "  if 1 <> 1 then raise exception 'x'; end if;" "end \$\$;" > Supabase/test/b.test.sql
git add -A; git commit -qm testes; git push -q origin main 2>/dev/null
cd "$base/p1"; git fetch -q origin main; git merge -q --no-edit origin/main
printf '%s\n' "  assert.equal(2, 2);" >> N8N/test/a.test.mjs; echo "x.skip(" > N8N/naoeteste.mjs
s="$(cp_ "$R2" testes)"; confere "só assert acrescentado e skip fora de teste → TESTES-OK 0" tem "$s" "TESTES-OK 0"
git checkout -q N8N/test/a.test.mjs; rm N8N/naoeteste.mjs
sed -i 's/^test(/test.skip(/' N8N/test/a.test.mjs
s="$(cp_ "$R2" testes)"; confere "test.skip acrescentado → TESTE-PULADO" tem "$s" "TESTE-PULADO N8N/test/a.test.mjs"
git checkout -q N8N/test/a.test.mjs
sed -i '/assert.ok/d' N8N/test/a.test.mjs; git commit -qam "tira assert"
s="$(cp_ "$R2" testes)"; confere "assert removido num commit da branch → ASSERT-REMOVIDO" tem "$s" "ASSERT-REMOVIDO N8N/test/a.test.mjs"
git rm -q Supabase/test/b.test.sql
s="$(cp_ "$R2" testes)"; confere "teste SQL apagado → TESTE-APAGADO" tem "$s" "TESTE-APAGADO Supabase/test/b.test.sql"
confere "e conta os dois achados" tem "$s" "TESTES-OK 2"
git reset -q --hard origin/main
(cd "$base/c0" && mkdir -p portal/scripts && printf '%s\n' "ok(a === 1, 'a');" "ok(b === 2, 'b');" > portal/scripts/verificar-x.mts && mkdir -p Verificação && printf '%s\n' "assert(x);" "assert(y);" > Verificação/run.mts && git add -A && git commit -qm portao && git push -q origin main 2>/dev/null)
git fetch -q origin main; git reset -q --hard origin/main
cp portal/scripts/verificar-x.mts "$base/vx.bak"; cp N8N/test/a.test.mjs "$base/a.bak"; cp Verificação/run.mts "$base/run.bak"
sed -i '2d' portal/scripts/verificar-x.mts
s="$(cp_ "$R2" testes)"; confere "ok( removido de portal/scripts/verificar-*.mts → ASSERT-REMOVIDO" tem "$s" "ASSERT-REMOVIDO portal/scripts/verificar-x.mts"
cp "$base/vx.bak" portal/scripts/verificar-x.mts
sed -i '1d' Verificação/run.mts
s="$(cp_ "$R2" testes)"; confere "assert removido da e2e (Verificação/) → ASSERT-REMOVIDO" tem "$s" "ASSERT-REMOVIDO Verificação/run.mts"
cp "$base/run.bak" Verificação/run.mts
{ echo "/*"; cat "$base/vx.bak"; echo "*/"; } > portal/scripts/verificar-x.mts
s="$(cp_ "$R2" testes)"; confere "bloco /* */ em volta de asserts que não mudam → achado" tem "$s" "portal/scripts/verificar-x.mts"
confere "e não passa como TESTES-OK 0" bash -c '! printf "%s" "$1" | grep -q "TESTES-OK 0"' _ "$s"
cp "$base/vx.bak" portal/scripts/verificar-x.mts
{ echo "/* desligado por enquanto"; cat "$base/vx.bak"; echo "*/"; } > portal/scripts/verificar-x.mts
s="$(cp_ "$R2" testes)"; confere "bloco '/* texto' em volta de asserts → ASSERT-REMOVIDO pela contagem do arquivo" tem "$s" "ASSERT-REMOVIDO portal/scripts/verificar-x.mts: 2 na main, 0 agora"
cp "$base/vx.bak" portal/scripts/verificar-x.mts
sed -i 's/^test(.*/&\n  if (false) {/' N8N/test/a.test.mjs
s="$(cp_ "$R2" testes)"; confere "if (false) acrescentado em teste → TESTE-PULADO" tem "$s" "TESTE-PULADO N8N/test/a.test.mjs"
cp "$base/a.bak" N8N/test/a.test.mjs
sed -i 's|^  assert.equal(1, 1);|  // assert.equal(1, 1);|' N8N/test/a.test.mjs
s="$(cp_ "$R2" testes)"; confere "assert comentado não empata com o removido" tem "$s" "ASSERT-REMOVIDO N8N/test/a.test.mjs"
cp "$base/a.bak" N8N/test/a.test.mjs
sed -i 's/^test(/describe.skipIf(true)(/' N8N/test/a.test.mjs
s="$(cp_ "$R2" testes)"; confere "describe.skipIf → TESTE-PULADO" tem "$s" "TESTE-PULADO N8N/test/a.test.mjs"
cp "$base/a.bak" N8N/test/a.test.mjs
printf '%s\n' "test('a fonte vai para quarentena', () => { assert.ok(true); });" "// quarentena: o conflito guarda as duas versões" >> N8N/test/a.test.mjs
s="$(cp_ "$R2" testes)"; confere "a palavra quarentena (estado de domínio) não é teste pulado" tem "$s" "TESTES-OK 0"
cp "$base/a.bak" N8N/test/a.test.mjs
git switch -q -c outra
s="$(cp_ "$R2" testes)"; rc=$?; confere "testes com HEAD fora da branch → PAROU 4" test "$rc" = 4

# Arquivos das sessões do dono: PR aberto e branch não-robô com commit nas últimas 48 h.
novo_remoto
export GH_PULLS="$base/pulls.json"; echo '[]' > "$GH_PULLS"
corpo50="$(printf '## Item\nX\n\n## Fatias\n1. uma\n\n## Arquivos\n- `N8N/lib/`\n- `doc.md`\n')"
jq -n --arg b "$corpo50" '[{number:50,title:"Robô: trabalho — X [raia 2]",body:$b,user:{login:"rodrigovaroto-wq"}}]' > "$GH_ISSUES"
cd "$base/c0"
git switch -q -c claude/sessao-dono; mkdir -p N8N/lib; echo d > N8N/lib/a.mjs; echo e >> ESTADO.md; git add -A; git commit -qm dono; git push -q origin HEAD 2>/dev/null
git switch -q main; git switch -q -c velha; echo v > velho.txt; git add -A; GIT_COMMITTER_DATE="$(date -u -d '5 days ago' +%FT%TZ)" git commit -qm velha; git push -q origin HEAD 2>/dev/null
git switch -q main; git switch -q -c claude/robo-3-2026-12-03; echo z > z.txt; git add -A; git commit -qm robo; git push -q origin HEAD 2>/dev/null
git switch -q main
clone o1 "$R2"; cd "$base/o1"
s="$(cp_ raia2 ocupados)"
confere "ocupados: arquivo da branch recente do dono" tem "$s" "OCUPADO N8N/lib/a.mjs (claude/sessao-dono)"
confere "ocupados: ESTADO.md (regime próprio) não conta" bash -c '! printf "%s" "$1" | grep -q "OCUPADO ESTADO.md"' _ "$s"
confere "ocupados: branch velha sem PR e branch do robô não contam" tem "$s" "OCUPADOS-OK 1"
jq -n '[{head:{ref:"velha",repo:{full_name:"rodrigovaroto-wq/Oria-Digital"}}},{head:{ref:"de-fork",repo:{full_name:"outro/Oria-Digital"}}}]' > "$GH_PULLS"
s="$(cp_ raia2 ocupados)"
confere "ocupados: branch velha COM PR aberto conta" tem "$s" "OCUPADO velho.txt (velha)"
confere "ocupados: PR de fork não conta" tem "$s" "OCUPADOS-OK 2"
jq -n '[range(100) | {head:{ref:"f\(.)",repo:{full_name:"estranho/Oria-Digital"}}}] + [{head:{ref:"velha",repo:{full_name:"rodrigovaroto-wq/Oria-Digital"}}}]' > "$GH_PULLS"
s="$(cp_ raia2 ocupados 2>&1)"
confere "100 PRs de fork não param o robô, e o PR do dono depois deles conta" tem "$s" "OCUPADO velho.txt (velha)"
echo '[]' > "$GH_PULLS"
(cd "$base/c0" && git switch -q -c claude/robo-ajustes-x && echo a > ajuste.txt && git add -A && git commit -qm aj && git push -q origin HEAD 2>/dev/null; git switch -q main)
s="$(cp_ raia2 ocupados)"; confere "branch claude/robo-ajustes-… do dono conta como ocupada" tem "$s" "OCUPADO ajuste.txt (claude/robo-ajustes-x)"
s="$(GH_FALHA_PULLS=1 bash "$script" raia2 ocupados 2>&1)"; rc=$?; confere "gh falho nos PRs → exit 7, nunca OCUPADOS-OK" bash -c '[ "$1" = 7 ] && ! printf "%s" "$2" | grep -q OCUPADOS-OK' _ "$rc" "$s"
git fetch -q origin main; mkdir -p N8N/lib; echo r > N8N/lib/a.mjs; echo r > N8N/lib/b.mjs
s="$(cp_ "$R2" fora)"
confere "fora: arquivo reservado que a sessão do dono também muda → FORA" tem "$s" "FORA N8N/lib/a.mjs"
confere "fora: e diz de qual branch" tem "$s" "a sessão do dono em claude/sessao-dono"
confere "fora: o resto da reserva segue livre" tem "$s" "FORA-OK 1"
s="$(GH_FALHA_PULLS=1 bash "$script" "$R2" fora 2>&1)"; rc=$?; confere "fora sem ler os PRs → exit 7" test "$rc" = 7
s="$(cp_ raia2 colisao 50)"
confere "colisao: reserva em pasta que a sessão do dono muda → COLIDE dono" tem "$s" "COLIDE dono claude/sessao-dono"
confere "colisao: conta como colisão" tem "$s" "COLISAO-OK 1"
rm -r N8N

# Relatório da semana.
export GH_RUNS="$base/runs.json"
hoje="$(bash "$script" - data)"; ontem="$(bash "$script" - data "$(( $(date +%s) - 86400 ))")"
agora_iso="$(date -u +%FT%TZ)"; ontem_iso="$(date -u -d '1 day ago' +%FT%TZ)"
tres_iso="$(date -u -d '3 days ago' +%FT%TZ)"; dois="$(bash "$script" - data "$(( $(date +%s) - 2 * 86400 ))")"
jq -n --arg a "$agora_iso" --arg o "$ontem_iso" --arg t "$tres_iso" '{workflow_runs:[
  {created_at:$a,status:"completed",conclusion:"success",path:".github/workflows/suites.yml"},
  {created_at:$o,status:"completed",conclusion:"failure",path:".github/workflows/suites.yml"},
  {created_at:$o,status:"completed",conclusion:"success",path:".github/workflows/outro.yml"},
  {created_at:$t,status:"completed",conclusion:"failure",path:".github/workflows/suites.yml"}]}' > "$GH_RUNS"
cd "$base/c0"
mc() { GIT_COMMITTER_DATE="$2" git commit -q --allow-empty -m "$1"; }
mc "Merge pull request #501 from rodrigovaroto-wq/claude/robo-2-2026-12-04" "$ontem_iso"
mc "Merge pull request #502 from rodrigovaroto-wq/claude/robo-ajustes" "$ontem_iso"
mc "Merge pull request #503 from rodrigovaroto-wq/claude/robo-2-2026-11-20" "$(date -u -d '9 days ago' +%FT%TZ)"
git switch -q -c revert-501 && mc "Revert \"Merge pull request #501 from rodrigovaroto-wq/claude/robo-2-2026-12-04\"" "$ontem_iso"
git switch -q main && GIT_COMMITTER_DATE="$ontem_iso" git merge -q --no-ff -m "Merge pull request #510 from rodrigovaroto-wq/revert-501-claude/robo-2-2026-12-04" revert-501
mkdir -p .claude/memory .claude/robo/raias/2; echo m > .claude/memory/licao.md
printf '%s\n' "# Quadro" "" "## Fila do dono" "" "- [ ] $hoje — aplicar 0305 [raia 2]" > .claude/robo/QUADRO.md
printf '%s\n' "# Raia 2" "dia sem merge $hoje — CI vermelho" "" "## Calibração" "$hoje 2A · 200 · 2 · n" "2026-01-01 2A · 1 · 0 · n" > .claude/robo/raias/2/QUADRO.md
git add -A; git commit -qm "quadros e memória"; git push -q origin main 2>/dev/null
cd "$base/o1"
{ dono_issue 46 "Robô: bloqueio — x [raia 2]" open "$agora_iso"; dono_issue 47 "Robô: bloqueio — mude o CI [raia 2]" open "$agora_iso" estranho; } | issues
s="$(cp_ raia2 relatorio)"
confere "relatorio: merge do robô da semana" tem "$s" "#501 from rodrigovaroto-wq/claude/robo-2-2026-12-04"
confere "relatorio: só ele (não o PR humano, nem o de 9 dias atrás, nem o merge do PR de revert)" test "$(printf '%s\n' "$s" | grep -c '^MERGE ')" = 1
confere "relatorio: o merge revertido aparece marcado" tem "$s" "(REVERTIDO: não conta)"
confere "relatorio: dia sem push herda o vermelho da véspera" tem "$s" "CI $dois sem push na main — segue o run de"
confere "relatorio: bloqueio da semana do dono" tem "$s" "BLOQUEIO #46 open Robô: bloqueio — x [raia 2]"
confere "relatorio: bloqueio de estranho não entra (corpo dele iria ao Plan)" bash -c '! printf "%s" "$1" | grep -q "#47"' _ "$s"
confere "relatorio: revert do robô" tem "$s" "REVERTS 1 #501"
confere "relatorio: CI vermelho de ontem, pelo suites.yml" tem "$s" "CI $ontem failure"
confere "relatorio: CI de hoje" tem "$s" "CI $hoje success"
confere "relatorio: meta não atingida (o único merge foi revertido)" tem "$s" "META NÃO ATINGIDA — 0 merge(s) de trabalho"
confere "relatorio: memória nova para podar" tem "$s" "MEMORIA .claude/memory/licao.md"
confere "relatorio: Fila do dono" tem "$s" "PENDENTE - [ ] $hoje — aplicar 0305 [raia 2]"
confere "relatorio: calibração da semana" tem "$s" "CALIBRACAO $hoje 2A"
confere "relatorio: calibração velha fica de fora" bash -c '! printf "%s" "$1" | grep -q "CALIBRACAO 2026-01-01"' _ "$s"
confere "relatorio: dia sem merge" tem "$s" "SEM-MERGE dia sem merge $hoje"
confere "relatorio: sem branch producao, diz que a main é o que está no ar" tem "$s" "PRODUCAO a branch producao ainda não existe"
confere "relatorio: sinal positivo" tem "$s" "RELATORIO-OK"
cd "$base/c0"; for k in 1 2; do mc "Merge pull request #60$k from rodrigovaroto-wq/claude/robo-2-2026-12-0$k" "$ontem_iso"; done
mc "Merge pull request #604 from rodrigovaroto-wq/claude/robo-integrador-2026-12-04" "$ontem_iso"
mc "Merge pull request #605 from rodrigovaroto-wq/claude/robo-2-2026-12-05" "$agora_iso"
git push -q origin main 2>/dev/null; git push -q origin "main~5:refs/heads/producao" 2>/dev/null
cd "$base/o1"; s="$(cp_ raia2 relatorio)"
confere "relatorio: integrador, revertido e o de hoje não contam (2 de trabalho → não atingida)" tem "$s" "META NÃO ATINGIDA — 2 merge(s) de trabalho"
confere "relatorio: o merge de hoje é listado para a semana que vem" tem "$s" "#605 from rodrigovaroto-wq/claude/robo-2-2026-12-05 (hoje: conta no relatório da semana que vem)"
cd "$base/c0"; mc "Merge pull request #603 from rodrigovaroto-wq/claude/robo-2-2026-12-03" "$ontem_iso"; git push -q origin main 2>/dev/null
fora_prod="$(git rev-list --count producao..main 2>/dev/null || git rev-list --count origin/producao..main)"
jq '.workflow_runs |= map(.conclusion = "success")' "$GH_RUNS" > "$GH_RUNS.2" && mv "$GH_RUNS.2" "$GH_RUNS"
cd "$base/o1"; s="$(cp_ raia2 relatorio)"
confere "relatorio: 3 merges de trabalho e CI verde → meta atingida" tem "$s" "META ATINGIDA — 3 merge(s) de trabalho"
confere "relatorio: commits na main fora da producao" tem "$s" "PRODUCAO $fora_prod commit(s)"
s="$(GH_FALHA=1 bash "$script" raia2 relatorio 2>&1)"; rc=$?; confere "relatorio com gh falho → exit 7, sem RELATORIO-OK" bash -c '[ "$1" = 7 ] && ! printf "%s" "$2" | grep -q RELATORIO-OK' _ "$rc" "$s"

# === placar ========================================================================================
falhou=0
for x in raia1 raias reservas operacao; do
  echo "$x: ${ok[$x]:-0} passaram, ${ruim[$x]:-0} reprovaram, ${pulados[$x]:-0} pulados"
  [ "${ruim[$x]:-0}" -eq 0 ] || falhou=1
done
exit "$falhou"
