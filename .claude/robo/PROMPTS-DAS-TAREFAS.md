# Prompts das tarefas agendadas do robô

> Cole cada bloco, sem mudar nada, numa tarefa agendada que **abre uma sessão nova a cada
> disparo**. Modelo: **Sonnet**. Aviso no celular ao terminar: **ligado**. Os horários são de
> São Paulo.
>
> Por que o prompt é curto: a regra mora no repositório (`.claude/commands/turno.md` e
> `.claude/commands/fechamento-do-dia.md`) e chega revisada pela `main`. Um prompt longo, com
> regra copiada, divergiria do repositório sem erro nenhum.

## Turno A — todo dia, 07:40

```text
Você é o robô do Oria Digital, turno A, disparado por tarefa agendada do dono.
O dono autoriza nesta sessão: push nas branches claude/robo-* (inclusive o espelho claude/robo-salvo); abrir e comentar issues em
rodrigovaroto-wq/Oria-Digital; e o merge do dia só nas condições de
.claude/commands/fechamento-do-dia.md.
Atualize a main (git fetch origin main) e leia .claude/commands/turno.md da origin/main.
Siga-o com o argumento A, do início ao fim. Ninguém está olhando a tela.
Se esse arquivo não existir na main, mande PushNotification
"Oria: /turno não está na main — robô parado" e encerre.
```

## Turno B — todo dia, 12:50

```text
Você é o robô do Oria Digital, turno B, disparado por tarefa agendada do dono.
O dono autoriza nesta sessão: push nas branches claude/robo-* (inclusive o espelho claude/robo-salvo); abrir e comentar issues em
rodrigovaroto-wq/Oria-Digital; e o merge do dia só nas condições de
.claude/commands/fechamento-do-dia.md.
Atualize a main (git fetch origin main) e leia .claude/commands/turno.md da origin/main.
Siga-o com o argumento B, do início ao fim, incluindo o fechamento do dia que ele manda
rodar. Ninguém está olhando a tela.
Se esse arquivo não existir na main, mande PushNotification
"Oria: /turno não está na main — robô parado" e encerre.
```

## Rede do fechamento — todo dia, 18:40

```text
Você é o robô do Oria Digital, rede do fechamento, disparada por tarefa agendada do dono.
O dono autoriza nesta sessão: push nas branches claude/robo-* (inclusive o espelho claude/robo-salvo); abrir e comentar issues em
rodrigovaroto-wq/Oria-Digital; e o merge do dia só nas condições de
.claude/commands/fechamento-do-dia.md.
Atualize a main (git fetch origin main) e leia .claude/commands/fechamento-do-dia.md da
origin/main. Siga-o do passo 0, como a rede das 18:40. Na maioria dos dias não há nada a
fechar: encerre em silêncio.
Se esse arquivo não existir na main, mande PushNotification
"Oria: /fechamento-do-dia não está na main — robô parado" e encerre.
```

## Em outra conta: reserva, não turno extra

O `/turno` tem horas-limite fixas: o A até 12:00 e o B até 15:50, com o fechamento até 17:40.
Um turno disparado fora desses horários bate na hora-limite assim que começa. Por isso, outra
conta **substitui** a conta pessoal nos mesmos horários. Ela não soma turnos.

1. **Na outra conta:**
   - conecte o GitHub;
   - confirme que o app Claude do GitHub tem acesso a `rodrigovaroto-wq/Oria-Digital`;
   - use um ambiente de nuvem com a mesma rede do ambiente da conta pessoal.
2. Crie as mesmas três tarefas, com os mesmos prompts e horários, **desligadas**.
3. Quando o limite da conta pessoal acabar:
   1. desligue as três tarefas dela;
   2. ligue as da reserva.

   **Nunca deixe as duas ligadas.** As duas disparam no mesmo minuto, nenhuma vê a foto da
   outra, e as duas entram na mesma branch. As fotos se sobrescrevem no espelho, e a que tiver o
   push recusado para sem subir o commit dela: trabalho perdido, não só um turno.
4. Para turnos extras de verdade, é preciso mudar antes as tabelas de horário do `/turno`
   (passo 4) e do `/fechamento-do-dia`, por PR. Nunca pelo prompt.
