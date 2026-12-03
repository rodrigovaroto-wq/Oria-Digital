# Painel Oria

O painel do dono para os robôs: o que cada agente (Claude, Claudinho, Claudão) está fazendo, o que
espera resposta, os comandos, os entregáveis e o plano de execução. Ele mora na Vercel, num projeto
separado do portal do cliente.

## Como funciona

- **Atualiza sozinho.** A página pede `/api/estado` ao abrir e, depois, no máximo uma vez por minuto
  por aba: quando o minuto vence, ou quando você volta para a janela depois dele. Ação sua
  (responder, comandar, merge) recarrega na hora, ou logo depois da carga que estiver no meio.
  Cada pedido lê o GitHub na hora: issues `Robô:` e `Dono: comando`, PRs, branches, fotos dos
  espelhos, quadros e o plano. Não há cópia nem cache para envelhecer.
- **O token fica no servidor.** As rotas em `api/` falam com o GitHub. O navegador recebe só os
  dados, e o teste `o token nunca aparece no estado` mede isso.
- **Erro aparece como erro.** Uma leitura que falha mostra a mensagem em vermelho na seção. Nunca
  vira "nada pendente" (regra 7 do projeto).

## O que ele lê (os nomes são os do `.claude/robo/checkpoint.sh`)

| Agente | Raia | Branch de trabalho | Espelho (batimento) | Quadro |
|---|---|---|---|---|
| Claude | 1 | `claude/robo-AAAA-MM-DD` | `claude/robo-salvo` | `.claude/robo/QUADRO.md` |
| Claudinho | 2 | `claude/robo-2-AAAA-MM-DD` | `claude/robo-salvo-2` | `.claude/robo/raias/2/QUADRO.md` |
| Claudão | 3 | `claude/robo-3-AAAA-MM-DD` | `claude/robo-salvo-3` | `.claude/robo/raias/3/QUADRO.md` |

- **Vivo:** a foto mais recente do espelho tem menos de 15 min, o mesmo limiar do `/turno`.
- **Não rodou:** se a janela de um TURNO abriu há mais de 15 min e nenhuma foto saiu desde que ela
  abriu, o agente aparece em vermelho, com uma pendência de alerta. É o caso de uma tarefa agendada
  que parou no início, e ele não pode parecer um intervalo normal entre turnos. Foto dentro da
  janela e depois silêncio é turno que terminou: não é alerta. A rede e o integrador ficam de fora,
  porque encerram calados no caso normal.
- **Atualização que falha:** depois da primeira carga, uma faixa vermelha diz desde quando os
  dados estão velhos. Aba escondida não atualiza, para poupar a cota do token.
- **O que está fazendo:** a linha `[acao: criando|revisando|corrigindo|registrando]` no **corpo** da
  foto. Não vai no assunto, porque o `restaurar` casa o assunto. **Ainda não implementado no
  robô.** Enquanto `ROBO_GRAVA_ACAO` for `false` em `lib/config.mjs`, o painel diz "o robô ainda
  não informa", sem palpite.
- **Tarefa e sequência:** a reserva em curso `Robô: trabalho — <item> [raia N]` e as fatias dela.
  - A reserva com `## Concluída` ou `## Descartada` no corpo não conta como em curso.
  - Uma fatia está feita quando existe commit com a linha exata `Reserva: #N fatia K`, sem um
    commit "This reverts commit <sha>" que o desfaça. A busca lê os commits feitos desde que a
    reserva abriu, na branch da raia. Sem branch (PR já integrado), lê na `main`.
  - Teto conhecido: o revert do *merge* do PR, que o `checkpoint.sh` cobre, não é detectado aqui.
- **Autor:** o repositório é público. Só conta issue e comentário do login do dono. Dentro dele,
  `[robô]` marca a fala do robô; o repasse `[robô] resposta do dono, literal:` conta como sua.
- **Plano:**
  - Fases 0 a 4: a coluna "Situação" de cada item de `PLANO_DE_EXECUCAO.md`; FEITO conta como
    feito.
  - Fase A: a linha explícita `Situação: FEITO | PARCIAL | EM ANDAMENTO | A FAZER`, logo abaixo de
    cada `### A<n> ·` em `FASE_A_FONTES_PUBLICAS.md`. Quem fecha uma etapa atualiza essa linha.
    Sem a linha, a etapa aparece como "situação não declarada", em vermelho, e nunca é
    adivinhada. Três regras seguidas em cima do diário de Andamento erraram, e por isso a linha
    explícita existe.
  - Item com reserva em curso conta como em andamento.

## O que ele escreve, sempre em nome do dono

| Ação | O que vai para o GitHub |
|---|---|
| Responder uma pergunta | Comentário na issue `Robô:`. Texto começando com `[robô]` é recusado, porque o robô o leria como dele |
| Mandar um comando | Issue `Dono: comando — <resumo> [raia N]`, com o texto no corpo. **O robô ainda não lê comandos.** Enquanto `ROBO_LE_COMANDOS` for `false`, a página avisa isso |
| Fazer merge | Aceita só PR deste repositório, de branch de trabalho de robô, com o head que a tela mostrou. Confere na hora a mesma regra do selo "Pronto para aprovar" (`lib/regras.mjs`, a do passo 5.2 do fechamento), descrita abaixo. Funde com `sha` igual ao head conferido e pede a senha de novo |

**A regra do merge** (uma só, para o selo e para o botão):

1. Cada job do `.github/workflows/suites.yml` **do próprio head do PR** com `success`, pelo nome,
   mais o "SonarCloud Code Analysis".
2. Status combinado `success` e `mergeable`.
3. Na descrição do PR, as duas últimas linhas
   `ACHADOS: n (CRÍTICO a, ALTO b, MÉDIO c, BAIXO d)` (o ciclo mais recente de revisão), sem CRÍTICO, ALTO nem MÉDIO
   e com no máximo 2 BAIXO somando os dois revisores.
4. Nenhuma issue `Robô: bloqueio —` aberta da raia, nem sem marca de raia, que vale para todas.
5. O head atual é o revisado: a linha `Revisado: <sha>` da descrição (a última) é o head, ou o
   head difere dela só no quadro (`.claude/robo/QUADRO.md` ou `.claude/robo/raias/N/QUADRO.md`).
   Sem isso, um push ou uma atualização do integrador depois da revisão deixaria "pronto" um código
   que ninguém revisou: o veredito na descrição não muda quando o head muda.
6. A `main` não andou desde o head (`compare/main...head` com `behind_by` 0). Fundido o PR de uma
   raia, o da outra deixa de estar pronto até ser atualizado e revisado de novo.

A tela mostra o que falta, item por item.

## Configuração na Vercel (projeto `oria-painel`, Root Directory `painel`)

| Variável | O que é |
|---|---|
| `PAINEL_SENHA` | A senha de entrada. Recomendado: 8 caracteres ou mais |
| `GITHUB_TOKEN` | Token *fine-grained* só deste repositório, com as permissões da tabela abaixo |

Permissões do token:

| Permissão | Acesso | Por quê |
|---|---|---|
| Contents | leitura e escrita | o merge precisa |
| Issues | leitura e escrita | |
| Pull requests | leitura e escrita | |
| Commit statuses | leitura | |
| Actions | leitura | |
| Metadata | leitura | |
| Checks | leitura | se o token oferecer; hoje os checks se leem porque o repositório é público. Se ele virar privado sem essa permissão, todo merge falha com 403 |

O `vercel.json` só constrói a `main`: branch de robô não gera deploy deste projeto.

## Limites conhecidos

- **Contagem de tentativas na memória da instância.** A contagem de senhas erradas (5 por hora por
  IP, mais 1,5 s de espera a cada erro) mora na memória de cada instância da Vercel. Contra ataque
  distribuído, a defesa é a senha longa. Para subir esse teto, guardar a contagem num banco.
- **Horários fixos no código.** Os horários de cada agente estão em `lib/config.mjs`, iguais aos da
  ficha `robo-em-turnos` (o integrador roda às 04:00). Mudança de horário é PR nos dois lugares.
- **Custo por carga e cota** (medido em 03/12/2026: contra o GitHub real, e contra o GitHub falso
  com `montarEstado` para os cenários cheios).
  - **A cota é do dono, não do token.** O GitHub dá 5.000 chamadas por hora por usuário, somando
    todos os tokens e apps que agem em nome dele. Os robôs agem como o dono e gastam do mesmo balde
    (o app deles tem teto de 15.000, e o que ele gasta reduz o que sobra para o token do painel).
  - **Por carga:** 13 chamadas hoje, com nenhum robô ativo (medido no GitHub real). 49 com as 3
    raias e o integrador ativos, cada um com branch, reserva e PR aberto. Some 1 por pergunta,
    bloqueio, alerta ou comando aberto: com 5 pendências e 20 comandos, 74.
  - **Conversa com 100 ou mais comentários não é lida** e aparece como "sem leitura", sem custar
    chamada (a contagem já vem na lista de issues). Spam de estranho no repositório público passa
    a baratear a carga: as mesmas 25 conversas com spam custam 49, não 99.
  - **Por hora:** no máximo 60 cargas por aba (a regra de 1 por minuto tem teste). Com 1 aba:
    780/h hoje, 2.940/h num dia cheio, 4.440/h no pior caso medido (dia cheio + 25 conversas).
  - **O que ainda passa da cota:** duas abas visíveis ao mesmo tempo num dia cheio (5.880/h), ou
    os robôs gastando muito na mesma hora. Aí a tela mostra a faixa vermelha com o erro do GitHub
    e a hora dos dados, o botão de merge recusa, e tudo volta sozinho em até 1 hora. Nada velho
    aparece como novo. Aba escondida não carrega, e duas cargas nunca rodam juntas.
  - **Requisição condicional (ETag, 304) não é usada.** O 304 não conta na cota, mas a função da
    Vercel não guarda nada entre chamadas, e guardar as etiquetas pediria um banco. Subir se a
    cota apertar no uso real.

## Testes

```bash
node --test 'painel/test/*.test.mjs'
```

São 35 testes, contra um GitHub falso, sem rede, cobrindo 46 proteções. Os da tela rodam o código
real de `index.html` (os blocos `<recarga>`, `<chips>` e `<sessao>`). Medido em 03/12/2026, no código deste PR: desligar uma proteção por
vez reprova testes assim:

| Proteção desligada | Testes reprovados |
|---|---|
| Coluna "Situação" lida pelo cabeçalho | 2 |
| "Erro não vira vazio" | 7 |
| Fatia pela linha exata | 1 |
| `sha` no merge | 1 |
| PR de fork recusado | 1 |
| Merge exige o head conferido | 1 |
| Issue de estranho fora | 1 |
| Comentário de estranho fora | 2 |
| "Não rodou" na janela de turno | 2 |
| Rede fora do "não rodou" | 1 |
| Quadro ilegível em `erros` | 1 |
| Fatia revertida | 1 |
| Reserva descartada | 2 |
| FEITO em negrito (0.13) | 1 |
| "Não rodou" só sem foto na janela | 1 |
| Fatias da `main` sem branch | 1 |
| Checks pelo nome (Sonar ausente não passa) | 1 |
| Veredito dos revisores exigido | 1 |
| Bloqueio aberto da raia | 1 |
| Fase A sem linha = "não declarada" | 1 |
| Fila do dono com continuação | 1 |
| Comando fechado sem ler comentários | 1 |
| Limite de 20 comandos | 1 |
| Até 2 BAIXO somando os revisores | 1 |
| Bloqueio sem marca vale para todas as raias | 1 |
| Head = o revisado, ou só o quadro depois dele | 1 |
| Renomear código para o quadro não conta como "só o quadro" | 1 |
| PR atrás da `main` não está pronto | 1 |
| Jobs do `suites.yml` do head, não da `main` | 2 |
| Compare sem `files` não conta como "só o quadro" | 1 |
| Lista paginada no teto vira erro, não lista completa | 1 |
| Issues abertas filtradas pelo dono na consulta | 3 |
| Selo da tela pela mesma avaliação do botão | 1 |
| Veredito do ciclo mais recente (duas últimas linhas) | 1 |
| Issues fechadas só do dono | 5 |
| Issues ilegíveis não viram "1 bloqueio" (regra e selo da tela) | 1 + 1 |
| Conversa com 100+ comentários não é lida e não custa chamada (cota) | 1 |
| Página de comentários que volta cheia = "sem leitura" | 1 |
| No máximo 1 carga automática por minuto por aba (freio ou a hora gravada no `carregar()` real) | 1 |
| Ação do dono durante uma carga roda outra carga ao fim; automática, não | 1 |
| 401 de pedido anterior ao login não volta para a senha | 1 |
| Visão geral e contador com o mesmo critério (respondida sai) | 1 + 1 |
| Pendência com conversa ilegível leva o chip "Sem leitura" | 1 |
| Comando com comentários ilegíveis = "sem leitura" | 1 |
