// Lê o plano de execução e devolve, por fase, os itens com a situação. Funções puras: recebem o
// texto do arquivo e devolvem dados, para o teste cobrir o formato real do plano.

import { FASES } from './config.mjs';

const limpar = (s) => s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();

// Linha de item: "| **0.1** | **Nome** (…) | … | SITUAÇÃO … | … |". A coluna "Situação" é achada
// pelo cabeçalho de cada tabela: na Fase 4 ela é a 4ª, nas outras a 6ª (medido em 03/12/2026 —
// fixar a 6ª deixava a Fase 4 com zero itens). Vale a 1ª palavra se for um estado conhecido;
// texto livre ("IBGE: em parte…", no 1.C3) conta como não feito.
const ESTADOS = new Set(['FEITO', 'DESENVOLVER', 'CORRIGIR']);
export function itensDoPlano(texto) {
  const itens = [];
  let colSit = -1;
  for (const linha of texto.split('\n')) {
    if (/^\|\s*ID\s*\|/.test(linha)) {
      colSit = linha.split('|').slice(1, -1).map((c) => c.trim()).findIndex((c) => /^Situa/i.test(c));
      continue;
    }
    const m = linha.match(/^\|\s*\**(\d)\.([A-Z]?\d+)\**\s*\|/);
    if (!m || colSit < 0) continue;
    const cel = linha.split('|').slice(1, -1).map((c) => c.trim());
    if (cel.length <= colSit) continue;
    const nomeBruto = cel[1].match(/\*\*([^*]+)\*\*/)?.[1] ?? cel[1];
    const palavra = cel[colSit].replace(/^\**/, '').match(/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]+/)?.[0] ?? '';
    const situacao = ESTADOS.has(palavra) ? palavra : 'OUTRO';
    itens.push({ id: `${m[1]}.${m[2]}`, fase: m[1], nome: limpar(nomeBruto).replace(/[:.]$/, ''), situacao });
  }
  // O mesmo ID aparece de novo nas tabelas de mapeamento e andamento: vale a 1ª ocorrência, que é
  // a da tabela da fase.
  const visto = new Set();
  return itens.filter((i) => !visto.has(i.id) && visto.add(i.id));
}

// Fase A: as etapas vêm dos títulos "### A<n> · Nome" do arquivo da fase, e a situação vem da
// linha explícita "Situação: FEITO | PARCIAL | EM ANDAMENTO | A FAZER" logo abaixo de cada título.
// Por que uma linha explícita, e não o Andamento do plano: o Andamento é um diário em texto livre,
// uma linha por PARTE da etapa, e três regras seguidas em cima dele erraram (alguma FEITO = feita;
// a última linha; por partes, presa em PARCIAL pela linha-guarda-chuva) — revisores, ciclos 1 a 3.
// Sem a linha, a etapa sai NAO_DECLARADA e vira aviso: nunca é adivinhada (regra 1).
const SITUACOES = { 'FEITO': 'FEITO', 'PARCIAL': 'PARCIAL', 'EM ANDAMENTO': 'ANDAMENTO', 'A FAZER': 'AFAZER' };
export function itensFaseA(textoFase) {
  const itens = [];
  const blocos = textoFase.split(/^(?=### A\d · )/m).filter((b) => /^### A\d · /.test(b));
  for (const b of blocos) {
    const t = /^### (A\d) · ([^\n(]+?)(?:\s*\(|\s*—|\n|$)/.exec(b);
    const sit = /^\**Situação:?\**\s*(FEITO|PARCIAL|EM ANDAMENTO|A FAZER)\b/m.exec(b.slice(t[0].length).split(/^##/m)[0]);
    itens.push({ id: t[1], fase: 'A', nome: t[2].trim(), situacao: sit ? SITUACOES[sit[1]] : 'NAO_DECLARADA' });
  }
  return itens;
}

// Junta itens e reservas abertas: um item com reserva aberta e não FEITO está "andamento", com o
// agente da reserva. A reserva cita o item pelo ID no título ("Robô: trabalho — 1.K1 … [raia 3]").
export function montarFases(itensNumerados, itensA, reservas, agentes) {
  const porMarca = Object.fromEntries(agentes.map((a) => [a.marca, a.nome]));
  const todos = [...itensA, ...itensNumerados];
  for (const it of todos) {
    const r = reservas.find((x) => new RegExp(`(^|[^\\w.])${it.id.replace('.', '\\.')}(?![\\w.]|\\d)`).test(x.titulo));
    if (it.situacao === 'FEITO') it.estado = 'feito';
    else if (r || it.situacao === 'ANDAMENTO') it.estado = 'andamento';
    else if (it.situacao === 'PARCIAL') it.estado = 'parcial';
    else if (it.situacao === 'NAO_DECLARADA') it.estado = 'naodeclarada';
    else it.estado = 'afazer';
    it.agente = r ? (porMarca[r.marca] ?? null) : null;
  }
  return FASES.map((f) => {
    const itens = todos.filter((i) => i.fase === f.id);
    const total = itens.length;
    const feitos = itens.filter((i) => i.estado === 'feito').length;
    const andamento = itens.filter((i) => i.estado === 'andamento').length;
    return {
      ...f, total, feitos, andamento,
      pct: total ? Math.round((feitos / total) * 100) : 0,
      pctAndamento: total ? Math.round((andamento / total) * 100) : 0,
      itens,
    };
  });
}
