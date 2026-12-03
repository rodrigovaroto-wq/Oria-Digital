# Guia do dono — deixar os robôs rodando

Este guia é para você, Rodrigo, seguir com calma numa sessão sua. Ele diz o que só você pode
fazer, em que ordem e como conferir que deu certo. Leva uns 30 minutos.

## 1. Por que os robôs ainda não trabalham

As tarefas agendadas das três contas **disparam, mas a sessão que elas abrem não tem acesso ao
repositório**. O turno começa, tenta ler o GitHub, recebe "GitHub access to this repository is
not enabled for this session" e para em menos de um minuto. Foi medido duas vezes: nos turnos de
02/12 e num teste de acesso às 21:00 de 02/12, que deu 403 em tudo, leitura e escrita.

A causa: as tarefas foram criadas por uma ferramenta que **não guarda o repositório na tarefa**.
O conserto é recriá-las pela tela do claude.ai, onde você **escolhe o repositório**.

## 2. Recriar as tarefas agendadas — só na conta da raia 2

**Decisão de 03/12/2026: uma raia só, a 2 (Claudinho).** A conta pessoal fica livre para você, e
a raia 3 espera. Crie as tarefas só na conta da raia 2:

| Conta | Agente no painel | Tarefas (horário de São Paulo) |
|---|---|---|
| Raia 2 (a conta em que as raias foram montadas) | Claudinho | Turno A 10:10 · Turno B 15:20 · Rede 20:40 · **Integrador 04:00** · **Relatório semanal sexta 05:15** |
| Pessoal | Claude | **nenhuma** (apague as que existirem) |
| Raia 3 (a terceira conta) | Claudão | **nenhuma** (apague as que existirem) |

Na conta da raia 2:

1. Entre em **claude.ai/code** com a conta certa.
2. Abra a área de tarefas agendadas (o menu chama "Rotinas", "Agendadas" ou "Scheduled",
   conforme a versão da tela).
3. Para **cada** tarefa da tabela, crie uma nova:
   1. **Repositório: `rodrigovaroto-wq/Oria-Digital`.** Este é o passo que faltava. Se a tela
      não mostrar esse campo, pare e me mande um print: sem ele, a tarefa vai falhar de novo.
   2. **Ambiente:** o que tem esse repositório. Na conta pessoal é o "Oria".
   3. **Horário:** o da tabela, no fuso de São Paulo, todos os dias.
   4. **Modelo:** Sonnet.
   5. **Notificação no celular:** ligada.
   6. **Prompt:** abra `.claude/robo/PROMPTS-DAS-TAREFAS.md` na `main`. Copie o bloco daquela
      conta e daquele horário **sem mudar nada**.
4. **Apague as tarefas antigas** da mesma conta. Na conta pessoal elas se chamam:
   - "Oria robô — turno A";
   - "Oria robô — turno B";
   - "Oria robô — rede do fechamento";
   - "Oria robô — teste de acesso (uma vez)".

   Eu tentei apagar daqui, e o modo automático recusou. Nas outras duas contas, apague as que a
   outra sessão criou para aquela raia, inclusive, na conta da raia 2, a do integrador ("Oria
   robô — integrador"). Na dúvida, apague toda tarefa com "Oria robô" no nome que não seja uma
   das que você acabou de criar.

**Nunca deixe duas tarefas da mesma raia ligadas ao mesmo tempo**, nem a antiga e a nova
juntas: duas sessões na mesma branch perdem trabalho.

## 2b. Antes do primeiro turno — o que só você configura

1. **Vercel, projeto do portal:** mude a branch de produção para `producao` e crie essa branch a
   partir da `main`. Daí em diante, o merge do robô na `main` **não** põe nada no ar; você avança a
   `producao` na revisão de sexta, junto com as migrations e o n8n.
2. **GitHub, Settings → Branches, regra para `main`:** exigir os checks do CI (cada job do
   `suites.yml` e o "SonarCloud Code Analysis") e "Require branches to be up to date before
   merging". É a trava que nenhuma instrução falha consegue furar: sem CI verde, o GitHub recusa o
   merge, venha de quem vier.
3. **GitHub, Settings → Moderation options → Interaction limits:** "Limit to repository
   collaborators". O repositório é público; o robô já ignora issue de estranho, e isto fecha a porta
   também pela plataforma. Dura 6 meses (renovar em junho de 2026). Tornar o repositório privado
   não é recomendado: o SonarCloud gratuito é só para repositório público.

## 2c. Parar o robô na hora

Abra uma issue com o título **`Robô: PARAR`** — pelo app do GitHub no celular serve. Todo turno,
fechamento e integrador confere isso no começo, antes de cada commit e antes de cada merge, e para.
**Feche a issue para religar.** O robô também se pausa sozinho, abrindo essa issue, quando 2 merges
dele são revertidos em 7 dias (sua regra de parada).

## 2d. Os primeiros dias e a revisão de sexta

- **Merge automático DESLIGADO nos 2 primeiros dias de execução real.** O fechamento para no PR
  verde e te avisa; você faz o merge. Depois de 2 dias com o fechamento rodando, troque a linha do
  `.claude/robo/QUADRO.md` para `Merge automático: LIGADO` (por PR).
- **Sexta, 16:00:** abra a issue `Robô: relatório semanal <data>` (fica pronta às ~06:00). Nela:
  - a meta (≥ 3 merges e o CI da `main` verde todo dia);
  - os reverts;
  - o que entrou;
  - a memória nova para podar;
  - a Fila do dono;
  - o que está na `main` e ainda não está na `producao`.

  As issues `Robô: melhoria proposta` são o autoaprimoramento: o robô propõe, você responde
  "aprovo", e uma sessão sua aplica com `/autopilot`. Ele nunca muda as próprias regras sozinho.

## 3. Conferir que funcionou — no painel

O painel é o projeto **oria-painel** na Vercel. O link de produção aparece no PR que publicou o
painel e na aba "Deployments" do projeto. A senha é a que você pôs em `PAINEL_SENHA`.

Na primeira janela de cada turno, depois de recriar as tarefas:

| O que olhar | Certo | Errado |
|---|---|---|
| Cartão do agente na Visão geral | "Trabalhando", com a foto de poucos minutos | "Não rodou" em vermelho, 15 min depois do horário do turno |
| Página do agente | Tarefa reservada, sequência de fatias e commits aparecendo | "Sem tarefa reservada" o turno inteiro, ou faixa vermelha de erro |
| Pendências | Perguntas com contexto e alternativas, quando houver | Erro do GitHub no topo |

"Não rodou" quer dizer que a janela do turno abriu, 15 minutos se passaram e nenhuma foto saiu.
É exatamente o sintoma das tarefas sem repositório. Se aparecer depois de recriar as tarefas,
abra a sessão daquela tarefa no claude.ai e veja a primeira mensagem de erro.

## 4. O que cada tela do painel faz

- **Visão geral.** Os três agentes, com o status, a ação atual, a fase e a tarefa. Embaixo, "Precisa de
  você", o plano por fase e o cronograma do dia. O botão Claro/Escuro fica aqui.
- **Pendências.** Tudo o que espera você:
  - perguntas, com contexto, alternativas, a recomendada e a resposta livre;
  - bloqueios;
  - alertas de "não rodou";
  - PRs para aprovar, quando o merge automático está desligado;
  - o que só você faz em produção.
- **Comandos.** Mandar uma ordem a um agente. Hoje a página avisa que **os robôs ainda não leem
  comandos**; isso entra na próxima mudança dos robôs (seção 5).
- **Claude, Claudinho, Claudão.** Cada página mostra:
  - agora, hoje e próximo;
  - a sequência de fatias;
  - o entregável (o PR com cada check pelo nome e o que falta para o merge);
  - os últimos commits;
  - o quadro.
- **Plano de execução.** Cada fase com o percentual e as etapas (feito, em andamento, parcial,
  a fazer). A Fase A lê a linha "Situação:" de cada etapa em `FASE_A_FONTES_PUBLICAS.md`.

O botão **Fazer merge** só aparece quando o PR passa na mesma regra do fechamento do robô:
- cada job do CI e o Sonar verdes, conferidos pelo nome;
- status combinado verde e o PR sem conflito com a `main`;
- os dois revisores sem achado CRÍTICO, ALTO ou MÉDIO, e no máximo 2 BAIXO somando os dois;
- nenhum bloqueio aberto da raia;
- o commit atual é o que os revisores viram (ou só o quadro mudou depois);
- a `main` não andou desde então.

O que faltar aparece escrito no próprio PR, na página do agente.

O botão pede a senha de novo.

## 5. O que ainda falta nos robôs (uma sessão de código, não sua)

Estas quatro mudanças fazem as duas funções do painel que hoje só avisam passarem a funcionar,
e trazem a sua regra de revisão:

1. O `/turno` lê as issues `Dono: comando — … [raia N]` que você manda pelo painel e responde
   "[robô] entendi assim: …".
2. O robô grava o que está fazendo (criando, revisando, corrigindo, registrando) na foto de 10
   minutos, e o painel mostra.
3. **Sua regra de revisão:**
   - no 3º ciclo de revisão independente ainda com erro que impede o merge, o robô abre um alerta
     e te notifica;
   - no 5º, para a raia e te notifica.
4. Quem fecha uma etapa da Fase A atualiza a linha "Situação:" dela.

O prompt pronto para essa sessão vem na mensagem final da sessão que publicou o painel. Quando
isso entrar, `ROBO_LE_COMANDOS` e `ROBO_GRAVA_ACAO` ficam `true` em `painel/lib/config.mjs`.

## 6. Pendentes pequenos, à mão

- [ ] Apagar a branch `claude/robo-teste-proxy` no GitHub (Branches → lixeira). O robô já a
      ignora; é só limpeza.
- [ ] A fila do dono no quadro compartilhado (`.claude/robo/QUADRO.md`) também aparece no painel,
      em Pendências. Marque `[x]` lá quando fizer cada item.
