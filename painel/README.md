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
- **O que está fazendo:** o robô grava `[acao: criando|revisando|corrigindo|registrando]` no assunto
  da foto. Foto sem essa marca mostra "Ação não informada", sem palpite.
- **Tarefa e sequência:** a reserva aberta `Robô: trabalho — <item> [raia N]` e as fatias dela.
  Uma fatia está feita quando existe commit com a linha exata `Reserva: #N fatia K`.
- **Plano:** a coluna "Situação" de cada item de `PLANO_DE_EXECUCAO.md` (FEITO conta como feito),
  mais as etapas A1… de `FASE_A_FONTES_PUBLICAS.md`. Item com reserva aberta conta como em
  andamento.

## O que ele escreve, sempre em nome do dono

| Ação | O que vai para o GitHub |
|---|---|
| Responder uma pergunta | Comentário na issue `Robô:`. Texto começando com `[robô]` é recusado, porque o robô o leria como dele |
| Mandar um comando | Issue `Dono: comando — <resumo> [raia N]`, com o texto no corpo |
| Fazer merge | Confere na hora os checks, o status e o `mergeable`, e funde com `sha` igual ao head conferido. Pede a senha de novo |

## Configuração na Vercel (projeto `oria-painel`, Root Directory `painel`)

| Variável | O que é |
|---|---|
| `PAINEL_SENHA` | A senha de entrada. Recomendado: 8 caracteres ou mais |
| `GITHUB_TOKEN` | Token *fine-grained* só deste repositório, com as permissões da tabela abaixo |

Permissões do token: **Contents** leitura e escrita (o merge precisa), **Issues** leitura e
escrita, **Pull requests** leitura e escrita, **Commit statuses** leitura, **Actions** leitura,
**Metadata** leitura.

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

Usam um GitHub falso, sem rede. Medido em 03/12/2026: desligar uma proteção por vez reprova testes
assim:

| Proteção desligada | Testes reprovados |
|---|---|
| Coluna "Situação" lida pelo cabeçalho | 1 |
| "Erro não vira vazio" | 3 |
| Fatia pela linha exata | 1 |
| `sha` no merge | 1 |
