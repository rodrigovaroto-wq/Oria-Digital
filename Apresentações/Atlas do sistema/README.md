# Atlas do sistema

Três mapas visuais do Oria Digital num só arquivo HTML, para explicar o projeto a quem não lê o
código: **Hoje** (o que roda em produção), **Caminho** (o plano de execução) e **Destino** (o Oria
pronto, com os onze agentes). Cada peça abre um painel de detalhe; o botão "Passo a passo"
acende uma parte de cada vez.

Nada do sistema lê esta pasta. O HTML gerado **não** é versionado: ele é derivado do plano e dos
workflows, e derivado versionado sem portão no CI envelhece sem ninguém perceber
(`.claude/memory/derivado-versionado-precisa-de-git-diff.md`). Gere quando precisar.

## Gerar

```bash
node "Apresentações/Atlas do sistema/gerar-atlas.mjs" /tmp/atlas
```

Sai `/tmp/atlas-hoje.html`, `/tmp/atlas-caminho.html` e `/tmp/atlas-destino.html`: o mesmo atlas,
cada um abrindo numa vista (a vista também troca pelo endereço, `#hoje`, `#caminho`, `#destino`).
Sem dependência nova: só Node.

## De onde vem cada coisa

| Parte | Fonte | Como |
|---|---|---|
| Caminho: itens, dependências, ondas, andamento | `Business Plan/06_execucao/PLANO_DE_EXECUCAO.md` | lido pelo `ler-plano.mjs`, sem cópia à mão |
| Caminho: a corrente mais longa | o mesmo plano | calculada pelas dependências das Fases 0 e 1 |
| Hoje: as sete estações da ingestão | `N8N/workflow.e1-ingestao.json` | nomes dos nós lidos do JSON; a divisão em estações está em `v-hoje.mjs` |
| Hoje: arquitetura e números de produção | `ESTADO.md`, sessão 140 (25/11/2026) | **escritos à mão** em `v-hoje.mjs` |
| Destino | workflow v0.3.0, `03_agentes/AGENTES.md`, Espec. 15, o plano | **escrito à mão** em `v-destino.mjs` |
| Três itens do Caminho (0.2, 0.3, 1.K1) | seção 12 (Andamento) do plano | ajuste à mão em `v-caminho.mjs`, porque a tabela estava atrás do andamento |

**O que envelhece sem aviso:** os números de produção da vista Hoje (43 consultas do macro,
113 MB de banco, 304 migrations), a data do topo e os textos da vista Destino. Ao regerar para
mostrar a alguém, confira esses números no `ESTADO.md` do dia e na sonda
(`fn_instalacao_conferir()`): nenhum arquivo daqui é autoridade sobre o banco.

## As travas

O gerador **para com erro** em vez de desenhar um mapa incompleto com cara de completo (regra 7):

- um nó do `workflow.e1-ingestao.json` sem estação, numa estação que não existe no JSON, ou em
  duas estações;
- um item das Fases 0 e 1 sem onda na seção 10 do plano;
- nenhuma corrente de dependência encontrada (o formato do plano mudou).

Medidas não-vazias em 02/12/2026: cada uma, sabotada de propósito, reprovou com a mensagem
dela (4 de 4), e restaurada, o gerador voltou a sair idêntico byte a byte ao publicado.

## Arquivos

| Arquivo | Papel |
|---|---|
| `gerar-atlas.mjs` | monta a página e escreve os três arquivos |
| `motor.mjs` | a "mesa" escura, nós, arestas, passo a passo, painel de detalhe, CSS e JS comuns |
| `v-hoje.mjs`, `v-caminho.mjs`, `v-destino.mjs` | uma vista cada |
| `ler-plano.mjs` | lê as tabelas do plano de execução |

Cores e fontes vêm de `Arquitetura do Sistema/7 Marca/DESIGN.md`; a mesa escura é um visual só,
igual nos dois temas, e o resto da página segue o tema claro ou escuro do leitor.
