# Painel — o que falta para o PR (estado em 03/12/2026)

A branch `claude/intelligent-darwin-0980zs` tem o painel inteiro, com 31 testes verdes. **O PR
ainda não foi aberto.** O critério do dono para este PR é zero achado ALTO e zero MÉDIO, e o 8º
ciclo de revisão ainda achou um MÉDIO.

## Ciclos de revisão (dois revisores Opus por ciclo: fidelidade e segurança)

| Ciclo | Achados | O que mudou |
|---|---|---|
| 1–3 | 21, 9, 8 | merge pela regra do fechamento; Fase A explícita; cota |
| 4 | 12 (1 ALTO, 2 MÉDIO) | merge só no head revisado (`Revisado: <sha>`); PR atrás da main não fica pronto |
| 5 | 6 (4 MÉDIO) | lista paginada no teto vira erro; `creator=`; selo testado; o integrador registra a revisão |
| 6 | 6 (1 MÉDIO) | conversa paginada; PR consultado pela branch; nenhum bloqueio inventado |
| 7 | 5 (1 MÉDIO) | teto de 2 páginas de comentários; "sem leitura" no lugar de "aguardando" |
| 8 | 4 (2 MÉDIO, mesma causa) | **não corrigido**: ver abaixo |

## Os MÉDIO do 8º ciclo: a conta do pior caso de cota está errada

**Defeito.** Um estranho põe 100 comentários em cada issue aberta do dono, o que o repo público
deixa fazer. Cada conversa passa a custar 2 chamadas por carga.

**Por que a conta do README não fecha.** O README diz "~80 chamadas por carga, 4.800/h". Faltam
três coisas nessa conta:

1. O integrador também entra como agente. A base com tudo ativo é 13 + 4×9 = 49 chamadas, não 40.
2. Só os comandos têm teto (os 20 mais recentes). As perguntas, bloqueios e alertas abertos não
   têm teto. E `ROBO_LE_COMANDOS = false`: nada fecha um comando, então os 20 ficam abertos.
3. A tela recarrega no `focus`, no `visibilitychange` e depois de cada ação, não só a cada 60 s.

**Conta corrigida.** Com 20 comandos e 5 pendências: 49 + 25×2 = 99 chamadas por carga, cerca de
5.900 por hora. Isso passa das 5.000 do token, e a tela e o botão de merge caem com o erro do
GitHub. O erro aparece na tela, então nada errado é mostrado como certo, mas a função cai.

**Correção sugerida pelos revisores**, sem chamada extra:

1. O objeto da issue já traz `comments`, a contagem. Com `i.comments > 200`, marque "sem
   leitura" sem chamar nada; com 100 ou menos, leia uma página só.
2. Dê às recargas por `focus` e `visibilitychange` um intervalo mínimo, por exemplo 30 s desde
   a última carga.
3. Pode usar requisição condicional (ETag com `If-None-Match`): pela documentação do GitHub, a
   resposta 304 não conta na cota. Confirme isso antes de contar com ela.
4. Refaça a conta do pior caso no README com as quatro raias, as pendências sem teto e as
   recargas, e meça com o GitHub falso.

**BAIXO do mesmo ciclo**, para corrigir junto:

- A frase do custo no README termina em "abaixo das 5.000 do token", que sobrou da frase antiga e
  contradiz o "no limite" logo antes.
- A tabela de proteções:
  - a linha "1 + 1" são duas proteções, então o total é 40, não 39;
  - "Conversa paginada até o fim" deixou de ser verdade: o teto é de 2 páginas.

## Depois disso

1. Um 9º ciclo de revisão, com os dois revisores, sobre a correção.
2. Com zero ALTO e zero MÉDIO, abrir o PR. Na descrição vão os achados por ciclo, os BAIXO
   deixados e "o dono faz à mão".
3. Acompanhar o CI: cada job do `suites.yml` pelo nome, mais o Sonar e o status combinado.
4. Merge com `merge_method=merge` e `sha=<head>`.
5. Conferir o deploy de produção do projeto `oria-painel` na Vercel. A Vercel só constrói a
   `main` (`painel/vercel.json`).
   - `/api/estado` sem cookie tem de dar 401.
   - A página tem de carregar.
6. Apagar este arquivo no mesmo PR, ou no seguinte.
