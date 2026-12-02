// Suíte do painel: roda com `node --test 'painel/test/*.test.mjs'`, sem rede. O GitHub é falso:
// um mapa "MÉTODO caminho" → resposta. Cada teste afirma COMPORTAMENTO visível ao dono (o que a
// tela mostra, o que vai para o GitHub), não como o código faz.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarGitHub } from '../lib/github.mjs';
import { itensDoPlano, itensFaseA, montarFases } from '../lib/plano.mjs';
import { montarEstado, fatiasDaReserva, acaoDaFoto, filaDoDono } from '../lib/estado.mjs';
import { responder, comandar, fazerMerge } from '../lib/acoes.mjs';
import { cookieDeSessao, sessaoValida, bloqueado, registrarErro, zerarTentativas, senhaConfere } from '../lib/acesso.mjs';
import { AGENTES, INTEGRADOR, PLANO, FASE_A } from '../lib/config.mjs';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const ler = (p) => readFileSync(RAIZ + p, 'utf8');
const TOKEN = 'ghp_TOKEN_SECRETO_DE_TESTE';
const AGORA = Date.parse('2026-12-03T16:00:00Z');
const b64 = (s) => Buffer.from(s).toString('base64');

function falso(rotas) {
  const chamadas = [];
  const fetch = async (url, op) => {
    const caminho = url.replace('https://api.github.com/repos/rodrigovaroto-wq/Oria-Digital/', '');
    const chave = `${op.method} ${caminho}`;
    chamadas.push({ chave, corpo: op.body ? JSON.parse(op.body) : null, auth: op.headers.authorization });
    const achou = Object.entries(rotas).find(([k]) => k === chave || (k.endsWith('*') && chave.startsWith(k.slice(0, -1))));
    const r = achou ? (typeof achou[1] === 'function' ? achou[1](op) : achou[1]) : { status: 404, body: { message: 'Not Found' } };
    const status = r.status ?? 200;
    return { ok: status < 400, status, text: async () => JSON.stringify(r.body ?? r) };
  };
  return { gh: criarGitHub({ token: TOKEN, fetch }), chamadas };
}

const commit = (msg, iso) => ({ sha: 'abc1234def', commit: { message: msg, committer: { date: iso } } });

// ---------- plano ----------
test('plano real: cada fase tem itens, e a Fase 4 (Situação na 4ª coluna) não some', () => {
  const itens = itensDoPlano(ler(PLANO));
  const porFase = Object.groupBy(itens, (i) => i.fase);
  for (const f of ['0', '1', '2', '3', '4']) assert.ok(porFase[f]?.length > 0, `fase ${f} sem itens`);
  assert.ok(itens.every((i) => ['FEITO', 'DESENVOLVER', 'CORRIGIR', 'OUTRO'].includes(i.situacao)), 'situação fora do conjunto conhecido');
  assert.equal(new Set(itens.map((i) => i.id)).size, itens.length, 'item repetido');
});

test('Fase A: etapas A1… do arquivo da fase, e A1 e A2 feitas pelo andamento do plano', () => {
  const a = itensFaseA(ler(FASE_A), ler(PLANO));
  assert.ok(a.length >= 5);
  assert.equal(a.find((i) => i.id === 'A1').situacao, 'FEITO');
  assert.equal(a.find((i) => i.id === 'A2').situacao, 'FEITO');
});

test('reserva aberta marca o item como em andamento, com o agente da raia; 1.K1 não casa 1.K10', () => {
  const itens = [{ id: '1.K1', fase: '1', nome: 'x', situacao: 'DESENVOLVER' }, { id: '1.K10', fase: '1', nome: 'y', situacao: 'DESENVOLVER' }];
  const f = montarFases(itens, [], [{ titulo: 'Robô: trabalho — 1.K1 catálogo [raia 3]', marca: '[raia 3]' }], AGENTES);
  const fase1 = f.find((x) => x.id === '1');
  assert.equal(fase1.itens.find((i) => i.id === '1.K1').estado, 'andamento');
  assert.equal(fase1.itens.find((i) => i.id === '1.K1').agente, 'Claudão');
  assert.equal(fase1.itens.find((i) => i.id === '1.K10').estado, 'afazer');
  assert.equal(fase1.pctAndamento, 50);
});

// ---------- fatias, ação, fila ----------
test('fatia feita só com a linha exata "Reserva: #N fatia K" (fatia 1 não casa fatia 10)', () => {
  const corpo = '## Item\nA3\n\n## Fatias\n1. migration\n2. teste\n10. nó\n\n## Arquivos\n- `x`';
  const f = fatiasDaReserva(corpo, 7, ['fix: algo\n\nReserva: #7 fatia 10', 'feat: y\n\nReserva: #7 fatia 2']);
  assert.deepEqual(f.map((x) => [x.k, x.feita]), [[1, false], [2, true], [10, true]]);
});

test('ação atual sai da foto; foto sem a marca dá null (sem palpite)', () => {
  assert.equal(acaoDaFoto('foto 2026-12-03 10:00 de claude/robo-2026-12-03 [acao: revisando]'), 'revisando');
  assert.equal(acaoDaFoto('foto 2026-12-03 10:00 de claude/robo-2026-12-03'), null);
});

test('fila do dono: só os itens não marcados', () => {
  const q = '## Merge\n\n## Fila do dono — só ele faz\n\n- [ ] aplicar 0305\n- [x] feito antes\n\n## Calibração\n- [ ] não é da fila';
  assert.deepEqual(filaDoDono(q), ['aplicar 0305']);
});

// ---------- estado ----------
function rotasBase(extra = {}) {
  return {
    'GET issues?state=open&per_page=100&page=1': [
      { number: 330, title: 'Robô: CVM: DFP inteira? [raia 1]', body: '## Contexto\nx', state: 'open', created_at: '2026-12-03T14:00:00Z' },
      { number: 331, title: 'Robô: trabalho — A3 fonte 5 [raia 1]', body: '## Fatias\n1. a\n2. b', state: 'open' },
      { number: 340, title: 'Dono: comando — priorize a fonte 6 [raia 2]', body: 'priorize a fonte 6', state: 'open', created_at: '2026-12-03T12:00:00Z' },
    ],
    'GET issues?state=closed&per_page=50&sort=updated': [],
    'GET issues/330/comments?per_page=100': [{ user: { login: 'rodrigovaroto-wq' }, body: '[robô] segui para outro item', created_at: '2026-12-03T14:05:00Z' }],
    'GET issues/340/comments?per_page=100': [{ user: { login: 'rodrigovaroto-wq' }, body: '[robô] entendi assim: depois da A4', created_at: '2026-12-03T15:00:00Z' }],
    'GET pulls?state=open&per_page=100&page=1': [],
    'GET git/matching-refs/heads/claude/robo-': [{ ref: 'refs/heads/claude/robo-2026-12-03' }, { ref: 'refs/heads/claude/robo-salvo' }],
    'GET contents/.claude/robo/QUADRO.md?ref=main': { content: b64('Merge automático: DESLIGADO\n\n## Fila do dono\n\n- [ ] aplicar 0305\n') },
    'GET commits/claude%2Frobo-salvo': commit('foto 2026-12-03 12:55 de claude/robo-2026-12-03 [acao: corrigindo]', '2026-12-03T15:55:00Z'),
    'GET commits?sha=claude%2Frobo-2026-12-03&per_page=100': [commit('feat: a\n\nReserva: #331 fatia 1', '2026-12-03T15:00:00Z')],
    'GET commits?sha=claude%2Frobo-2026-12-03&per_page=6': [commit('feat: a\n\nReserva: #331 fatia 1', '2026-12-03T15:00:00Z')],
    'GET contents/.claude/robo/QUADRO.md?ref=claude%2Frobo-2026-12-03': { content: b64('# Quadro da raia 1') },
    [`GET contents/${PLANO.split('/').map(encodeURIComponent).join('/')}?ref=main`]: { content: b64(ler(PLANO)) },
    [`GET contents/${FASE_A.split('/').map(encodeURIComponent).join('/')}?ref=main`]: { content: b64(ler(FASE_A)) },
    ...extra,
  };
}

test('estado: agente vivo pela foto, ação, tarefa com fatias, pergunta aguardando, comando entendido', async () => {
  const { gh } = falso(rotasBase());
  const e = await montarEstado(gh, AGORA);
  const claude = e.agentes.find((a) => a.id === 'claude');
  assert.equal(claude.vivo, true);
  assert.equal(claude.batimento, 5);
  assert.equal(claude.acao, 'corrigindo');
  assert.equal(claude.reserva.item, 'A3 fonte 5');
  assert.deepEqual(claude.reserva.fatias.map((f) => f.feita), [true, false]);
  const claudinho = e.agentes.find((a) => a.id === 'claudinho');
  assert.equal(claudinho.vivo, false, 'espelho inexistente = parado, não erro');
  assert.equal(claudinho.erroBatimento, undefined);
  const p = e.pendencias.find((x) => x.numero === 330);
  assert.equal(p.tipo, 'pergunta');
  assert.equal(p.aguardando, true, 'último comentário é do robô: espera o dono');
  assert.ok(!e.pendencias.some((x) => x.numero === 331), 'reserva não é pendência');
  assert.equal(e.comandos[0].estado, 'entendido');
  assert.equal(e.comandos[0].agente, 'Claudinho');
  assert.equal(e.mergeAutomatico, false);
  assert.deepEqual(e.filaDono, ['aplicar 0305']);
  assert.ok(e.pendencias.some((x) => x.tipo === 'producao' && x.titulo === 'aplicar 0305'));
  assert.ok(Array.isArray(e.plano) && e.plano.find((f) => f.id === 'A').total >= 5);
});

test('erro do GitHub aparece como erro, nunca como "nada pendente"', async () => {
  const { gh } = falso(rotasBase({ 'GET issues?state=open&per_page=100&page=1': { status: 502, body: { message: 'Bad Gateway' } } }));
  const e = await montarEstado(gh, AGORA);
  assert.ok(e.erros.some((x) => /Issues: .*502/.test(x)), 'a falha das issues tem de aparecer em erros');
  const { gh: gh2 } = falso(rotasBase({ 'GET commits/claude%2Frobo-salvo': { status: 500, body: { message: 'boom' } } }));
  const e2 = await montarEstado(gh2, AGORA);
  const c = e2.agentes.find((a) => a.id === 'claude');
  assert.equal(c.vivo, null, 'batimento ilegível não pode virar "parado"');
  assert.match(c.erroBatimento, /500/);
});

test('o token nunca aparece no estado devolvido ao navegador', async () => {
  const { gh, chamadas } = falso(rotasBase());
  const e = await montarEstado(gh, AGORA);
  assert.ok(!JSON.stringify(e).includes(TOKEN));
  assert.ok(chamadas.every((c) => c.auth === `Bearer ${TOKEN}`), 'o token vai só no cabeçalho para o GitHub');
});

// ---------- ações ----------
test('responder: vira comentário; recusa texto com prefixo do robô e issue que não é pergunta', async () => {
  const { gh, chamadas } = falso({
    'GET issues/330': { number: 330, title: 'Robô: CVM [raia 1]' },
    'GET issues/331': { number: 331, title: 'Robô: trabalho — A3 [raia 1]' },
    'POST issues/330/comments': { id: 1 },
  });
  await responder(gh, { numero: 330, texto: 'B, mas com as notas' });
  assert.deepEqual(chamadas.at(-1), { chave: 'POST issues/330/comments', corpo: { body: 'B, mas com as notas' }, auth: `Bearer ${TOKEN}` });
  await assert.rejects(responder(gh, { numero: 330, texto: '[robô] B' }), /robô/);
  await assert.rejects(responder(gh, { numero: 331, texto: 'ok' }), /não é uma pergunta/);
  await assert.rejects(responder(gh, { numero: 330, texto: '   ' }), /Escreva/);
});

test('comando: issue "Dono: comando — … [raia N]" com o texto inteiro no corpo', async () => {
  const { gh, chamadas } = falso({ 'POST issues': { number: 400 } });
  const r = await comandar(gh, { agente: 'claudao', texto: 'Pare o item 1.C3 e me explique o motivo do atraso' });
  assert.equal(r.numero, 400);
  const c = chamadas.at(-1).corpo;
  assert.match(c.title, /^Dono: comando — Pare o item 1\.C3 .* \[raia 3\]$/);
  assert.equal(c.body, 'Pare o item 1.C3 e me explique o motivo do atraso');
  await assert.rejects(comandar(gh, { agente: 'outro', texto: 'x' }), /desconhecido/);
});

function rotasMerge({ head = 'h1', mergeable = true, runs, estado = 'success' } = {}) {
  return {
    'GET pulls/50': { state: 'open', head: { ref: 'claude/robo-2026-12-03', sha: head }, mergeable },
    [`GET commits/${head}/check-runs?per_page=100`]: { check_runs: runs ?? [{ name: 'suites', status: 'completed', conclusion: 'success' }, { name: 'SonarCloud Code Analysis', status: 'completed', conclusion: 'success' }] },
    [`GET commits/${head}/status`]: { state: estado },
    'PUT pulls/50/merge': { merged: true, sha: 'm1' },
  };
}

test('merge: funde com sha = head conferido; recusa checks pendentes, status não-success, head mudado e conflito', async () => {
  const ok = falso(rotasMerge());
  await fazerMerge(ok.gh, { numero: 50, headVisto: 'h1' });
  assert.deepEqual(ok.chamadas.at(-1).corpo, { merge_method: 'merge', sha: 'h1' });

  const pend = falso(rotasMerge({ runs: [{ name: 'e2e', status: 'in_progress', conclusion: null }] }));
  await assert.rejects(fazerMerge(pend.gh, { numero: 50, headVisto: 'h1' }), /e2e/);
  assert.ok(!pend.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge com check pendente');

  const st = falso(rotasMerge({ estado: 'pending' }));
  await assert.rejects(fazerMerge(st.gh, { numero: 50, headVisto: 'h1' }), /pending/);

  const mudou = falso(rotasMerge());
  await assert.rejects(fazerMerge(mudou.gh, { numero: 50, headVisto: 'velho' }), /mudou/);

  const conf = falso(rotasMerge({ mergeable: false }));
  await assert.rejects(fazerMerge(conf.gh, { numero: 50, headVisto: 'h1' }), /conflito/);

  const vazio = falso(rotasMerge({ runs: [] }));
  await assert.rejects(fazerMerge(vazio.gh, { numero: 50, headVisto: 'h1' }), /Nenhum check/);
});

// ---------- acesso ----------
test('sessão: cookie válido passa; adulterado, vencido ou de outra senha não passa', () => {
  const c = cookieDeSessao('senha1', TOKEN, AGORA).split(';')[0];
  assert.equal(sessaoValida(c, 'senha1', TOKEN, AGORA + 1000), true);
  assert.equal(sessaoValida(c.replace(/.$/, (x) => (x === 'A' ? 'B' : 'A')), 'senha1', TOKEN, AGORA), false);
  assert.equal(sessaoValida(c, 'senha1', TOKEN, AGORA + 31 * 24 * 3600 * 1000), false);
  assert.equal(sessaoValida(c, 'outra', TOKEN, AGORA), false);
  assert.equal(sessaoValida('', 'senha1', TOKEN, AGORA), false);
  assert.ok(!c.includes('senha1') && !c.includes(TOKEN), 'o cookie não carrega a senha nem o token');
});

test('5 senhas erradas na hora bloqueiam o IP; a hora seguinte libera', () => {
  zerarTentativas();
  for (let i = 0; i < 4; i++) registrarErro('1.2.3.4', AGORA);
  assert.equal(bloqueado('1.2.3.4', AGORA), false);
  registrarErro('1.2.3.4', AGORA);
  assert.equal(bloqueado('1.2.3.4', AGORA), true);
  assert.equal(bloqueado('5.6.7.8', AGORA), false);
  assert.equal(bloqueado('1.2.3.4', AGORA + 3601 * 1000), false);
  assert.equal(senhaConfere('abc', 'abc'), true);
  assert.equal(senhaConfere('abd', 'abc'), false);
  assert.equal(senhaConfere(undefined, 'abc'), false);
});

// ---------- coerência com o robô ----------
test('os nomes do painel são os do checkpoint.sh: espelho, padrão de branch e marca de cada raia', () => {
  // O checkpoint.sh escolhe a raia num `case`: "1) espelho=claude/robo-salvo; … marca='[raia 1]'"
  // e "2|3) espelho=claude/robo-salvo-$raia … marca=\"[raia $raia]\"". O painel tem de bater.
  const ck = ler('.claude/robo/checkpoint.sh');
  assert.ok(ck.includes("espelho=claude/robo-salvo;") && ck.includes("marca='[raia 1]'"), 'raia 1 mudou no checkpoint.sh');
  assert.ok(/espelho="?claude\/robo-salvo-\$raia/.test(ck) && ck.includes('marca="[raia $raia]"'), 'raias 2 e 3 mudaram no checkpoint.sh');
  assert.ok(ck.includes('espelho=claude/robo-salvo-integrador') && ck.includes("marca='[integrador]'"), 'integrador mudou no checkpoint.sh');
  for (const r of ['2', '3']) {
    const a = AGENTES.find((x) => x.raia === r);
    assert.equal(a.espelho, `claude/robo-salvo-${r}`);
    assert.equal(a.marca, `[raia ${r}]`);
    assert.ok(a.branch.test(`claude/robo-${r}-2026-12-03`) && !a.branch.test('claude/robo-2026-12-03'));
  }
  const um = AGENTES.find((x) => x.raia === '1');
  assert.ok(um.branch.test('claude/robo-2026-12-03') && !um.branch.test('claude/robo-2-2026-12-03') && !um.branch.test('claude/robo-salvo'));
});
