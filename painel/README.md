# Painel Oria

O painel do dono para os robôs: o que cada agente (Claude, Claudinho, Claudão) está fazendo, o que
espera resposta, os comandos, os entregáveis e o plano de execução. Ele mora na Vercel, num projeto
separado do portal do cliente.

## Como funciona

- **Atualiza sozinho.** A página pede `/api/estado` ao abrir, a cada minuto e quando volta ao foco.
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
- **Custo por carga** (medido em 03/12/2026 e recontado com as regras 5–6 e o PR por branch): 13
  chamadas ao GitHub com tudo parado. Cada agente ativo, com branch, reserva e PR aberto, soma até
  9 (o PR é consultado pela branch, e a avaliação lê checks, status, `suites.yml` do head e até dois
  `compare`): com as três raias assim, cerca de 40. Soma-se
  ainda 1 por pergunta, bloqueio, alerta ou comando aberto — 2 se a conversa passar de 100
  comentários; acima de 200 ela aparece como "sem leitura" (teto contra spam de estranho no repo
  público).
  Comando fechado não lê comentários, e só entram os 20 comandos mais recentes. Com 1 aba visível
  e carga a cada minuto, são cerca de 2.500 chamadas por hora. No pior caso de spam (20 conversas abertas com mais de 100 comentários cada), cerca de 80 por carga, 4.800 por hora: no limite das 5.000. Se a cota apertar, a tela mostra o erro do GitHub, não dado velho como novo, abaixo das 5.000 do token. Aba
  escondida não carrega, e duas cargas nunca rodam juntas.

## Testes

```bash
node --test 'painel/test/*.test.mjs'
```

São 31 testes, contra um GitHub falso, sem rede. Medido em 03/12/2026, no código deste PR: desligar uma proteção por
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
| Conversa paginada até o fim | 1 |
| Issues fechadas só do dono | 5 |
| Issues ilegíveis não viram "1 bloqueio" (regra e selo da tela) | 1 + 1 |
| Comentários com teto de 2 páginas (cota) | 1 |
| Comando com comentários ilegíveis = "sem leitura" | 1 |
