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
  - Fase A: as etapas A1… de `FASE_A_FONTES_PUBLICAS.md`. Cada linha da seção Andamento fala de
    uma parte da etapa (A1: restauração e cópia diária; A3: uma linha por fonte), e vale o último
    estado de cada parte. A etapa é feita só com todas as partes FEITO. Com alguma FEITO, é
    "parcial", que não conta no percentual.
  - Teto conhecido da Fase A: uma parte ainda sem linha no Andamento é invisível.
  - Item com reserva em curso conta como em andamento.

## O que ele escreve, sempre em nome do dono

| Ação | O que vai para o GitHub |
|---|---|
| Responder uma pergunta | Comentário na issue `Robô:`. Texto começando com `[robô]` é recusado, porque o robô o leria como dele |
| Mandar um comando | Issue `Dono: comando — <resumo> [raia N]`, com o texto no corpo. **O robô ainda não lê comandos.** Enquanto `ROBO_LE_COMANDOS` for `false`, a página avisa isso |
| Fazer merge | Aceita só PR deste repositório, de branch de trabalho de robô, com o head que a tela mostrou. Confere na hora os checks, o status e o `mergeable`, e funde com `sha` igual ao head conferido. Pede a senha de novo |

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
  ficha `robo-em-turnos`. Mudança de horário é PR nos dois lugares.

## Testes

```bash
node --test 'painel/test/*.test.mjs'
```

São 23 testes, contra um GitHub falso, sem rede. Medido em 03/12/2026: desligar uma proteção por
vez reprova testes assim:

| Proteção desligada | Testes reprovados |
|---|---|
| Coluna "Situação" lida pelo cabeçalho | 1 |
| "Erro não vira vazio" | 3 |
| Fatia pela linha exata | 1 |
| `sha` no merge | 1 |
| PR de fork recusado | 1 |
| Merge exige o head conferido | 1 |
| Issue de estranho fora | 1 |
| Comentário de estranho fora | 2 |
| "Não rodou" na janela de turno | 1 |
| Rede fora do "não rodou" | 1 |
| Quadro ilegível em `erros` | 1 |
| Fatia revertida | 1 |
| Reserva descartada | 1 |
| Fase A pela última linha | 1 |
| FEITO em negrito (0.13) | 1 |
| "Não rodou" só sem foto na janela | 1 |
| Fase A por partes | 1 |
| Fatias da `main` sem branch | 1 |
