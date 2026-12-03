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

// Fase A: as etapas A1…A5 vêm dos títulos "### A1 · Nome" do arquivo da fase; a situação vem das
// linhas "Fase A, A<n> <parte> | ESTADO |" da seção "Andamento" do plano, um registro só de
// acréscimo em que cada linha fala de uma PARTE da etapa (A1: restauração, cópia diária; A3: uma
// linha por fonte). Vale o último estado de cada parte: FEITO só se todas as partes registradas
// estão FEITO; alguma FEITO → PARCIAL; senão, o último estado registrado.
// Por que não "a última linha": a fonte 5 da A3 registrada FEITO fazia a A3 inteira feita com as
// fontes 1–4 ainda CORRIGIR (revisor, 2º ciclo); e "alguma linha FEITO" dava A1 feita com a cópia
// diária DESENVOLVER (1º ciclo).
// TETO CONHECIDO: parte ainda não registrada no Andamento é invisível — a A3 com as fontes
// registradas todas FEITO e a fonte 6 sem linha sairia FEITO. Subir: ler as partes esperadas da
// tabela da etapa no arquivo da fase.
export function itensFaseA(textoFase, textoPlano) {
  const itens = [];
  for (const m of textoFase.matchAll(/^### (A\d) · ([^\n(]+?)(?:\s*\(|\s*—|\n|$)/gm)) {
    itens.push({ id: m[1], fase: 'A', nome: m[2].trim(), situacao: '' });
  }
  for (const it of itens) {
    const re = new RegExp(`Fase A, ${it.id}\\b([^|]*)\\|\\s*([A-ZÁÉÍÓÚÇ]+)\\s*\\|`, 'g');
    const porParte = new Map();
    let ultimo = '';
    for (const x of textoPlano.matchAll(re)) { porParte.set(x[1].trim().toLowerCase(), x[2]); ultimo = x[2]; }
    const estados = [...porParte.values()];
    it.situacao = !estados.length ? '' : estados.every((e) => e === 'FEITO') ? 'FEITO' : estados.includes('FEITO') ? 'PARCIAL' : ultimo;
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
    else if (r) it.estado = 'andamento';
    else if (it.situacao === 'PARCIAL') it.estado = 'parcial';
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
