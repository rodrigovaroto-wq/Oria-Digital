// Lê o PLANO_DE_EXECUCAO.md e devolve itens, trilhas, ondas e andamento.
// O caminho é FIXO, relativo a este arquivo: o leitor não aceita caminho vindo de fora
// (achado S8707 do Sonar no PR #320: o modo de linha de comando lia o que viesse no argv).
import { readFileSync } from 'node:fs';

const PLANO = new URL('../../Business Plan/06_execucao/PLANO_DE_EXECUCAO.md', import.meta.url);

const limpa = (s) => String(s ?? '')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  .replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

export function lerPlano() {
  const md = readFileSync(PLANO, 'utf8');
  const linhas = md.split('\n');
  const itens = [];
  let fase = null, trilha = null, trilhaNome = null;
  const trilhas = [];
  for (const ln of linhas) {
    let m;
    if ((m = ln.match(/^## (\d+)\. (.*)$/))) { const f = m[2].match(/^FASE (\d)/); fase = f ? Number(f[1]) : null; trilha = null; trilhaNome = null; if (fase === 0) { trilha = '0'; trilhaNome = 'Fundação'; } if (fase >= 2) { trilha = String(fase); trilhaNome = m[2].replace(/^FASE \d — /, ''); } continue; }
    if ((m = ln.match(/^### Trilha ([A-K]) — (.*)$/))) { trilha = m[1]; trilhaNome = limpa(m[2]).replace(/\s*\(Espec\..*$/, ''); trilhas.push({ id: trilha, nome: trilhaNome }); continue; }
    if (fase === null || !ln.startsWith('|')) continue;
    const cel = ln.split('|').slice(1, -1).map((c) => c.trim());
    const id = limpa(cel[0]);
    if (!/^[0-4]\.[A-K]?\d{1,2}$/.test(id)) continue;
    const bold = (cel[1].match(/\*\*(.+?)\*\*/) || [])[1];
    const titulo = limpa(bold || cel[1]);
    if (fase === 4) {
      itens.push({ id, fase, trilha: '4', titulo, texto: limpa(cel[1]), prio: '', dep: limpa(cel[2]), papel: '', situacao: limpa(cel[3]), pronto: '', condicao: limpa(cel[2]) });
      continue;
    }
    itens.push({ id, fase, trilha, titulo, texto: limpa(cel[1]), prio: limpa(cel[2]), dep: limpa(cel[3]), papel: limpa(cel[4]), situacao: limpa(cel[5]), pronto: limpa(cel[6]) });
  }
  // estado resumido
  for (const it of itens) {
    const s = it.situacao.toUpperCase();
    it.estado = s.startsWith('FEITO') ? 'feito' : (s.includes('CORRIGIR') || s.includes('EM PARTE')) ? 'corrigir' : 'desenvolver';
    it.p1 = /P1/.test(it.prio);
    it.g0 = /G0/.test(it.prio);
    // dependências: IDs, intervalos (1.E1–1.E4) e portões
    const deps = new Set();
    const txt = it.fase === 4 ? '' : it.dep;
    for (const r of txt.matchAll(/(\d)\.([A-K]?)(\d{1,2})\s*[–-]\s*(?:\d\.[A-K]?)?(\d{1,2})/g)) {
      for (let k = Number(r[3]); k <= Number(r[4]); k++) deps.add(`${r[1]}.${r[2]}${k}`);
    }
    for (const r of txt.matchAll(/\b(\d\.[A-K]?\d{1,2})\b/g)) deps.add(r[1]);
    it.deps = [...deps];
    it.portoes = [...new Set([...(txt.matchAll(/(?<![.\w])G([0-3])\b/g))].map((r) => 'G' + r[1]))];
    it.externo = txt.replace(/\b\d\.[A-K]?\d{1,2}\b|[–-]|\bG[0-3]\b|;|,|\*\*/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // ondas (seção 10)
  const ondas = {};
  const iOnda = linhas.findIndex((l) => l.startsWith('| Onda |'));
  for (let i = iOnda + 2; i < linhas.length && linhas[i].startsWith('|'); i++) {
    const cel = linhas[i].split('|').slice(1, -1).map((c) => c.trim());
    const n = Number(limpa(cel[0]));
    for (const id of limpa(cel[1]).split('·').map((x) => x.trim()).filter(Boolean)) ondas[id] = n;
  }
  for (const it of itens) it.onda = ondas[it.id] ?? null;
  // andamento (seção 12)
  const andamento = [];
  const iAnd = linhas.findIndex((l) => l.startsWith('| Data | Item |'));
  for (let i = iAnd + 2; i < linhas.length && linhas[i].startsWith('|'); i++) {
    const cel = linhas[i].split('|').slice(1, -1).map((c) => c.trim());
    andamento.push({ data: limpa(cel[0]), item: limpa(cel[1]), situacao: limpa(cel[2]), evidencia: limpa(cel[3]) });
  }
  return { itens, trilhas, andamento };
}

