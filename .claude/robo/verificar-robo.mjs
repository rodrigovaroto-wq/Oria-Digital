// Portão estático da prosa do robô: o que os .md mandam rodar existe, e os horários batem.
//
// Por quê: o robô executa PROSA. Um "rode `checkpoint.sh <sel> pausa`" com o modo escrito errado
// (ou renomeado no script) vira `CHECKPOINT PAROU` só na hora do turno, sem ninguém olhando; um
// "passo 4.3" que não existe manda o robô para um lugar que ele vai inventar; e um horário mudado
// num arquivo e não no outro faz o painel acusar "não rodou" num turno certo, ou a rede fechar
// junto com o turno B. Em 03/12/2026 os horários de cada raia moravam em 5 lugares (painel,
// PROMPTS, /turno, fechamento, ficha) e nada os comparava.
//
// Uso: `node .claude/robo/verificar-robo.mjs` (sai 1 com a lista do que diverge). O teste é
// `node --test .claude/robo/verificar-robo.test.mjs`.

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export const ARQUIVOS = {
  script: '.claude/robo/checkpoint.sh',
  turno: '.claude/commands/turno.md',
  fechamento: '.claude/commands/fechamento-do-dia.md',
  integrador: '.claude/commands/integrador.md',
  relatorio: '.claude/commands/relatorio-semanal.md',
  prompts: '.claude/robo/PROMPTS-DAS-TAREFAS.md',
  guia: '.claude/robo/GUIA-DO-DONO.md',
  ficha: '.claude/conhecimento/fichas/robo-em-turnos.md',
  claude: 'CLAUDE.md',
};
// Onde a prosa cita modos do script.
const COM_MODOS = ['turno', 'fechamento', 'integrador', 'relatorio', 'prompts', 'guia', 'ficha', 'claude'];
// Onde há "passo N.M" com a numeração "## N." + itens "M." do próprio arquivo.
const COM_PASSOS = ['turno', 'fechamento', 'integrador', 'relatorio'];

// Modos do `case "$modo" in` principal: rótulos de 2 espaços, uma palavra e ")".
export function modosDoScript(script) {
  const ini = script.lastIndexOf('case "$modo" in');
  return new Set([...script.slice(ini).matchAll(/^ {2}([a-z]+)\)/gm)].map((m) => m[1]));
}

// "checkpoint.sh <sel> <modo>" com o seletor em qualquer forma: -, raia2, <sel>, <branch>, i, "$sel".
export function modosCitados(texto) {
  // `<branch>` também: as 13 citações que decidem commit e merge (testes, fora, classificar, guardar…)
  // usam esse seletor, e ficavam sem conferência (revisor, 03/12/2026).
  return [...texto.matchAll(/checkpoint\.sh\s+(?:-|raia\d|<[a-z]+>|i|integrador|"\$\w+")\s+([a-z]+)/g)].map((m) => m[1]);
}

// Passos de um arquivo: "N" de cada "## N." e "N.M" de cada item "M." no começo de linha dentro dele.
export function passosDe(md) {
  const ps = new Set();
  let n = null;
  for (const l of md.split('\n')) {
    const h = /^## (\d+)\./.exec(l);
    if (h) { n = h[1]; ps.add(n); continue; }
    if (/^## /.test(l)) { n = null; continue; }
    const i = /^(\d+)\. /.exec(l);
    if (n !== null && i) ps.add(`${n}.${i[1]}`);
  }
  return ps;
}

// A que arquivo um "passo X" se refere: o nome logo antes ("`/turno` passo 0.1", "`fechamento-do-dia`
// passo 5") ou logo depois ("passo 5.3 do fechamento"); sem nome, o próprio arquivo.
export function alvoDoPasso(antes, depois, proprio) {
  if (/^ do (`?\/?turno`?|`?\/turno)/.test(depois)) return 'turno';
  if (/^ do (`?\/?)fechamento/.test(depois)) return 'fechamento';
  if (/^ do (`?\/?)integrador/.test(depois)) return 'integrador';
  if (/\/turno`?\s*$|turno\.md`?\s*$/.test(antes)) return 'turno';
  if (/fechamento-do-dia`?\s*$/.test(antes)) return 'fechamento';
  if (/integrador`?\s*$/.test(antes)) return 'integrador';
  return proprio;
}

const min = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const hhmm = (x) => { const v = ((x % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const linhaDaRaia = (md, raia, colunas) => {
  const re = new RegExp(`^\\s*\\| ${raia} \\|${' ([0-9:]+) \\|'.repeat(colunas)}`, 'm');
  return re.exec(md)?.slice(1) ?? null;
};

export function verificar(txt, agentes) {
  const erros = [];

  // 1. Modos citados existem no script.
  const modos = modosDoScript(txt.script);
  if (modos.size < 10) erros.push(`script: só ${modos.size} modos lidos no case principal — o leitor quebrou, não confie no resto`);
  for (const k of COM_MODOS) for (const m of modosCitados(txt[k])) {
    if (!modos.has(m)) erros.push(`${ARQUIVOS[k]}: cita o modo "${m}" do checkpoint.sh, que não existe`);
  }

  // 2. "passo N.M" aponta para um passo que existe.
  const passos = Object.fromEntries(COM_PASSOS.map((k) => [k, passosDe(txt[k])]));
  for (const k of COM_PASSOS) {
    for (const m of txt[k].matchAll(/passo (\d+(?:\.\d+)?)/g)) {
      const antes = txt[k].slice(Math.max(0, m.index - 25), m.index);
      const depois = txt[k].slice(m.index + m[0].length, m.index + m[0].length + 25);
      const alvo = alvoDoPasso(antes, depois, k);
      if (!passos[alvo].has(m[1])) erros.push(`${ARQUIVOS[k]}: "passo ${m[1]}" (do ${ARQUIVOS[alvo]}) não existe lá`);
    }
  }

  // 3. Horários: o painel é a referência; cada outro lugar tem de bater com ele.
  for (const a of agentes) {
    const h = Object.fromEntries(a.agenda.map(([n, t]) => [/Turno A/.test(n) ? 'A' : /Turno B/.test(n) ? 'B' : 'R', t]));
    const r = a.raia;
    const onde = (arq, o) => `${arq}, raia ${r}: ${o}`;

    const p = new RegExp(`Turno A ${h.A} · Turno B ${h.B} · Rede ${h.R}`).test(
      txt.prompts.split('\n').find((l) => new RegExp(`^\\| (Raia ${r}|Pessoal \\(raia ${r}\\))`).test(l)) ?? '');
    if (!p) erros.push(onde(ARQUIVOS.prompts, `a linha da tabela não diz "Turno A ${h.A} · Turno B ${h.B} · Rede ${h.R}"`));

    const f = linhaDaRaia(txt.ficha, r, 3);
    if (f?.join() !== [h.A, h.B, h.R].join()) erros.push(onde(ARQUIVOS.ficha, `tabela diz ${f?.join(' / ') ?? 'nada'}, o painel diz ${h.A} / ${h.B} / ${h.R}`));

    // /turno: A, A+4h20, A+4h50, A+3h50, B, B+3h00, B+4h55.
    const esperadoT = [h.A, hhmm(min(h.A) + 260), hhmm(min(h.A) + 290), hhmm(min(h.A) + 230), h.B, hhmm(min(h.B) + 180), hhmm(min(h.B) + 295)];
    const t = linhaDaRaia(txt.turno, r, 7);
    if (t?.join() !== esperadoT.join()) erros.push(onde(ARQUIVOS.turno, `tabela diz ${t?.join(' / ') ?? 'nada'}, devia ser ${esperadoT.join(' / ')}`));

    // fechamento: B, B+4h10, B+4h50, B+4h55, R, R+2h05, R+2h50, R+2h55.
    const esperadoF = [h.B, hhmm(min(h.B) + 250), hhmm(min(h.B) + 290), hhmm(min(h.B) + 295), h.R, hhmm(min(h.R) + 125), hhmm(min(h.R) + 170), hhmm(min(h.R) + 175)];
    const fe = linhaDaRaia(txt.fechamento, r, 8);
    if (fe?.join() !== esperadoF.join()) erros.push(onde(ARQUIVOS.fechamento, `tabela diz ${fe?.join(' / ') ?? 'nada'}, devia ser ${esperadoF.join(' / ')}`));
  }
  return erros;
}

export function lerReais() {
  return Object.fromEntries(Object.entries(ARQUIVOS).map(([k, p]) => [k, readFileSync(RAIZ + p, 'utf8')]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { AGENTES } = await import('../../painel/lib/config.mjs');
  const erros = verificar(lerReais(), AGENTES);
  for (const e of erros) console.log(`DIVERGE ${e}`);
  console.log(erros.length ? `VERIFICAR-ROBO: ${erros.length} divergência(s)` : 'VERIFICAR-ROBO-OK');
  process.exit(erros.length ? 1 : 0);
}
