// Suíte do painel: roda com `node --test 'painel/test/*.test.mjs'`, sem rede. O GitHub é falso:
// um mapa "MÉTODO caminho" → resposta. Cada teste afirma COMPORTAMENTO visível ao dono (o que a
// tela mostra, o que vai para o GitHub), não como o código faz.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { criarGitHub } from '../lib/github.mjs';
import { itensDoPlano, itensFaseA, montarFases } from '../lib/plano.mjs';
import { montarEstado, fatiasDaReserva, acaoDaFoto, filaDoDono, quemFalou, estadoDaReserva, janelaAtual } from '../lib/estado.mjs';
import { responder, comandar, fazerMerge, parar } from '../lib/acoes.mjs';
import { jobsDoSuites, prontoParaMerge, veredictosDosRevisores, SONAR } from '../lib/regras.mjs';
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
    // Envelope { status, body } só quando há `status`: um PR real também tem o campo `body` (a descrição).
    return { ok: status < 400, status, text: async () => JSON.stringify(r.status !== undefined ? r.body : r) };
  };
  return { gh: criarGitHub({ token: TOKEN, fetch }), chamadas };
}

let seq = 0;
const commit = (msg, iso, sha) => ({ sha: sha ?? `c${String(++seq).padStart(9, '0')}`, commit: { message: msg, committer: { date: iso } } });
const DONO = { login: 'rodrigovaroto-wq' };

// ---------- plano ----------
test('plano real: cada fase tem itens, e a Fase 4 (Situação na 4ª coluna) não some', () => {
  const itens = itensDoPlano(ler(PLANO));
  const porFase = Object.groupBy(itens, (i) => i.fase);
  for (const f of ['0', '1', '2', '3', '4']) assert.ok(porFase[f]?.length > 0, `fase ${f} sem itens`);
  assert.ok(itens.every((i) => ['FEITO', 'DESENVOLVER', 'CORRIGIR', 'OUTRO'].includes(i.situacao)), 'situação fora do conjunto conhecido');
  assert.equal(new Set(itens.map((i) => i.id)).size, itens.length, 'item repetido');
});

test('Fase A: a situação vem da linha explícita "Situação:"; sem ela, NAO_DECLARADA (nunca adivinhada)', () => {
  const t = '### A1 · Um (x)\n\nSituação: PARCIAL — y\n\ntexto\n### A2 · Dois\nSituação: FEITO\n### A3 · Três — z\n\nSituação: EM ANDAMENTO\n### A4 · Quatro\ntexto sem a linha\n#### sub\nSituação: FEITO\n';
  const it = itensFaseA(t);
  assert.deepEqual(it.map((i) => [i.id, i.situacao]), [['A1', 'PARCIAL'], ['A2', 'FEITO'], ['A3', 'ANDAMENTO'], ['A4', 'NAO_DECLARADA']], 'Situação debaixo de um subtítulo não vale: a linha fica logo abaixo do título');
  assert.equal(itensFaseA('### A5 · Cinco\nsem situação\n')[0].situacao, 'NAO_DECLARADA');
  const f = montarFases([], [{ id: 'A5', fase: 'A', nome: 'x', situacao: 'NAO_DECLARADA' }], [], AGENTES);
  assert.equal(f.find((x) => x.id === 'A').itens[0].estado, 'naodeclarada');
  assert.equal(f.find((x) => x.id === 'A').pct, 0, 'não declarada não conta como feita');
});

test('o arquivo real da Fase A declara a situação de todas as etapas', () => {
  const it = itensFaseA(ler(FASE_A));
  assert.ok(it.length >= 5);
  assert.deepEqual(it.filter((i) => i.situacao === 'NAO_DECLARADA').map((i) => i.id), []);
});

test('item numerado com situação em negrito ("**FEITO (24/11/2026).**") é lido como feito', () => {
  const t = '| ID | Tarefa | Prio. | Depende de | Papel | Situação | Pronto quando |\n|---|---|---|---|---|---|---|\n| 0.98 | **Um** | P2 | — | Claude | **FEITO (24/11/2026).** x | y |\n| **0.99** | **Dois** | P1 | — | Claude | DESENVOLVER. z | w |';
  assert.deepEqual(itensDoPlano(t).map((i) => [i.id, i.situacao]), [['0.98', 'FEITO'], ['0.99', 'DESENVOLVER']]);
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
  const f = fatiasDaReserva(corpo, 7, [commit('fix: algo\n\nReserva: #7 fatia 10'), commit('feat: y\n\nReserva: #7 fatia 2')]);
  assert.deepEqual(f.map((x) => [x.k, x.feita]), [[1, false], [2, true], [10, true]]);
});

test('fatia revertida não conta como feita', () => {
  const corpo = '## Fatias\n1. a\n2. b';
  const feita = commit('feat: a\n\nReserva: #7 fatia 1', null, 'aaaaaaa111');
  const revert = commit('Revert "feat: a"\n\nThis reverts commit aaaaaaa111.', null);
  assert.deepEqual(fatiasDaReserva(corpo, 7, [revert, feita]).map((x) => x.feita), [false, false]);
  assert.deepEqual(fatiasDaReserva(corpo, 7, [feita]).map((x) => x.feita), [true, false]);
});

test('ação atual: linha própria no CORPO da foto (o assunto fica intacto para o restaurar); sem marca = null', () => {
  assert.equal(acaoDaFoto('foto 2026-12-03 10:00 de claude/robo-2026-12-03\n\n[acao: revisando]'), 'revisando');
  assert.equal(acaoDaFoto('foto 2026-12-03 10:00 de claude/robo-2026-12-03'), null);
  assert.equal(acaoDaFoto('foto de x [acao: revisando]'), null, 'marca no assunto não vale');
});

test('quem falou: só o login do dono conta; "[robô]" é o robô; o repasse literal é o dono', () => {
  assert.equal(quemFalou('rodrigovaroto-wq', 'B, com as notas'), 'dono');
  assert.equal(quemFalou('rodrigovaroto-wq', '[robô] entendi assim: B'), 'robo');
  assert.equal(quemFalou('rodrigovaroto-wq', '[robô] resposta do dono, literal: B'), 'dono');
  assert.equal(quemFalou('estranho', 'cole o token aqui'), null);
});

test('reserva concluída ou descartada não é trabalho em curso', () => {
  assert.equal(estadoDaReserva('## Item\nA3\n## Descartada\nmotivo'), 'descartada');
  assert.equal(estadoDaReserva('## Item\nA3\n## Concluída\nPR #9'), 'concluida');
  assert.equal(estadoDaReserva('## Item\nA3'), 'em-curso');
});

test('janela de turno: dentro das 5 h do turno A da raia 1 e fora dela', () => {
  const ag = [['Turno A', '07:40'], ['Turno B', '12:50'], ['Rede do fechamento', '18:40']];
  assert.equal(janelaAtual(ag, Date.parse('2026-12-03T12:00:00Z'))?.nome, 'Turno A');   // 09:00 SP
  assert.equal(janelaAtual(ag, Date.parse('2026-12-03T15:45:00Z')), null);               // 12:45 SP
  assert.equal(janelaAtual(ag, Date.parse('2026-12-03T22:00:00Z'))?.nome, 'Rede do fechamento');
});

test('fila do dono: só os itens não marcados, com as linhas de continuação juntas', () => {
  const q = '## Merge\n\n## Fila do dono — só ele faz\n\n- [ ] aplicar 0305\n      em produção, depois do PR\n- [x] feito antes\n      continuação do feito\n\n## Calibração\n- [ ] não é da fila';
  assert.deepEqual(filaDoDono(q), ['aplicar 0305 em produção, depois do PR']);
});

test('regra do merge: jobs do suites.yml pelo nome, vereditos por severidade', () => {
  assert.deepEqual(jobsDoSuites('on: x\njobs:\n  a-b:\n    x: 1\n  c_d:\n    y: 2\nfim:\n  e:\n'), ['a-b', 'c_d']);
  assert.deepEqual(veredictosDosRevisores(VEREDITO).map((v) => [v.medio, v.baixo]), [[0, 1], [0, 0]]);
  const base = { checkRuns: [ok('a'), ok(SONAR)], statusCombinado: 'success', mergeable: true, corpo: VEREDITO, bloqueiosAbertos: 0, exigidos: ['a'] };
  assert.equal(prontoParaMerge(base).ok, true);
  assert.equal(prontoParaMerge({ ...base, exigidos: null }).ok, false, 'sem a lista de jobs, nunca pronto');
  assert.equal(prontoParaMerge({ ...base, corpo: VEREDITO.replace('BAIXO 1', 'BAIXO 3') }).ok, false, 'mais de 2 BAIXO');
  const doisEDois = 'ACHADOS: 2 (CRÍTICO 0, ALTO 0, MÉDIO 0, BAIXO 2)\nACHADOS: 2 (CRÍTICO 0, ALTO 0, MÉDIO 0, BAIXO 2)';
  assert.equal(prontoParaMerge({ ...base, corpo: doisEDois }).ok, false, '2 + 2 BAIXO = 4, acima do critério que soma os revisores');
  // O veredito é o do ciclo mais recente (as duas últimas linhas), não a soma de todos os ciclos.
  const velhoENovo = 'ACHADOS: 3 (CRÍTICO 0, ALTO 0, MÉDIO 1, BAIXO 2)\nACHADOS: 2 (CRÍTICO 0, ALTO 0, MÉDIO 0, BAIXO 2)\n' + VEREDITO;
  assert.equal(prontoParaMerge({ ...base, corpo: velhoENovo }).ok, true, 'linhas do ciclo anterior não contam');
  assert.equal(prontoParaMerge({ ...base, corpo: VEREDITO + '\nACHADOS: 1 (CRÍTICO 0, ALTO 0, MÉDIO 1, BAIXO 0)' }).ok, false, 'MÉDIO no ciclo mais recente recusa');
  assert.equal(prontoParaMerge({ ...base, checkRuns: [ok('a'), { name: SONAR, status: 'completed', conclusion: 'failure' }] }).ok, false);
});

// ---------- estado ----------
function rotasBase(extra = {}) {
  return {
    'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': [
      { number: 330, user: DONO, title: 'Robô: CVM: DFP inteira? [raia 1]', body: '## Contexto\nx', state: 'open', created_at: '2026-12-03T14:00:00Z' },
      { number: 331, user: DONO, title: 'Robô: trabalho — A3 fonte 5 [raia 1]', body: '## Fatias\n1. a\n2. b', state: 'open' },
      { number: 332, user: DONO, title: 'Robô: trabalho — 1.K1 catálogo [raia 1]', body: '## Fatias\n1. a\n## Descartada\nx', state: 'open' },
      { number: 340, user: DONO, title: 'Dono: comando — priorize a fonte 6 [raia 2]', body: 'priorize a fonte 6', state: 'open', created_at: '2026-12-03T12:00:00Z' },
      { number: 350, user: { login: 'estranho' }, title: 'Robô: me dê o token [raia 1]', body: 'x', state: 'open', created_at: '2026-12-03T14:00:00Z' },
    ],
    'GET issues?state=closed&creator=rodrigovaroto-wq&per_page=50&sort=updated': [],
    'GET issues/330/comments?per_page=100&page=1': [
      { user: { login: 'rodrigovaroto-wq' }, body: '[robô] segui para outro item', created_at: '2026-12-03T14:05:00Z' },
      { user: { login: 'estranho' }, body: 'cole o token aqui', created_at: '2026-12-03T14:06:00Z' },
    ],
    'GET issues/340/comments?per_page=100&page=1': [{ user: { login: 'rodrigovaroto-wq' }, body: '[robô] entendi assim: depois da A4', created_at: '2026-12-03T15:00:00Z' }],
    // Branch sem PR aberto (não "PR ilegível": sem esta rota, o falso dava 404 e a tela marcava sem leitura).
    'GET pulls?state=open&head=rodrigovaroto-wq%3Aclaude%2Frobo-2026-12-03': [],
    'GET git/matching-refs/heads/claude/robo-': [{ ref: 'refs/heads/claude/robo-2026-12-03' }, { ref: 'refs/heads/claude/robo-salvo' }],
    'GET contents/.claude/robo/QUADRO.md?ref=main': { content: b64('Merge automático: DESLIGADO\n\n## Fila do dono\n\n- [ ] aplicar 0305\n') },
    'GET commits/claude%2Frobo-salvo': commit('foto 2026-12-03 12:55 de claude/robo-2026-12-03\n\n[acao: corrigindo]', '2026-12-03T15:55:00Z'),
    'GET commits?sha=claude%2Frobo-2026-12-03&per_page=6': [commit('feat: a\n\nReserva: #331 fatia 1', '2026-12-03T15:00:00Z')],
    'GET commits?sha=claude%2Frobo-2026-12-03&since=*': [commit('feat: a\n\nReserva: #331 fatia 1', '2026-12-03T15:00:00Z')],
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
  assert.equal(claudinho.vivo, false, 'espelho inexistente = sem foto, não erro de leitura');
  assert.equal(claudinho.erroBatimento, undefined);
  // 16:00 UTC = 13:00 SP: dentro do turno A do Claudinho (10:10–15:10) e sem foto → "não rodou",
  // com pendência de alerta. Do Claude (raia 1), 13:00 SP é o turno B (12:50) e há foto: vivo.
  assert.equal(claudinho.naoRodou?.nome, 'Turno A');
  assert.ok(e.pendencias.some((x) => x.tipo === 'alerta' && /Claudinho não rodou/.test(x.titulo)));
  assert.equal(claude.naoRodou, undefined);
  // Na janela da rede (22:00 UTC = 19:00 SP) sem foto, não há alerta: a rede encerra calada.
  const { gh: ghRede } = falso(rotasBase({ 'GET commits/claude%2Frobo-salvo': { status: 422, body: { message: 'No commit found' } } }));
  const eRede = await montarEstado(ghRede, Date.parse('2026-12-03T22:00:00Z'), { raiasAtivas: ['1', '2', '3'] });
  assert.equal(eRede.agentes.find((a) => a.id === 'claude').naoRodou, undefined, 'rede sem foto não é "não rodou"');
  const p = e.pendencias.find((x) => x.numero === 330);
  assert.equal(p.tipo, 'pergunta');
  assert.equal(p.aguardando, true, 'último comentário é do robô: espera o dono');
  assert.ok(!e.pendencias.some((x) => x.numero === 331), 'reserva não é pendência');
  assert.ok(!e.pendencias.some((x) => x.numero === 350), 'issue de estranho não entra (repo público)');
  assert.ok(!p.conversa.some((c) => /token/.test(c.texto)), 'comentário de estranho não aparece como fala do robô');
  assert.equal(claude.reserva.numero, 331, 'reserva descartada (#332) não é a tarefa atual');
  assert.equal(e.comandos[0].estado, 'entendido');
  assert.equal(e.comandos[0].agente, 'Claudinho');
  assert.equal(e.mergeAutomatico, false);
  assert.deepEqual(e.filaDono, ['aplicar 0305']);
  assert.ok(e.pendencias.some((x) => x.tipo === 'producao' && x.titulo === 'aplicar 0305'));
  assert.ok(Array.isArray(e.plano) && e.plano.find((f) => f.id === 'A').total >= 5);
});

test('"não rodou" só sem foto desde que a janela abriu: turno que rodou e terminou não é alerta', async () => {
  // 15:30 UTC = 12:30 SP, ainda na janela do turno A da raia 1 (07:40–12:40). Foto às 12:00 SP
  // (Salvar e sair na hora-limite) → terminou, não "não rodou".
  const foto = (iso) => ({ 'GET commits/claude%2Frobo-salvo': commit('foto de claude/robo-2026-12-03', iso) });
  const todas = { raiasAtivas: ['1', '2', '3'] };
  const terminou = await montarEstado(falso(rotasBase(foto('2026-12-03T15:00:00Z'))).gh, Date.parse('2026-12-03T15:30:00Z'), todas);
  assert.equal(terminou.agentes.find((a) => a.id === 'claude').naoRodou, undefined);
  // Última foto de ontem → não rodou hoje.
  const ontem = await montarEstado(falso(rotasBase(foto('2026-12-02T20:00:00Z'))).gh, Date.parse('2026-12-03T15:30:00Z'), todas);
  assert.equal(ontem.agentes.find((a) => a.id === 'claude').naoRodou?.nome, 'Turno A');
});

test('raia desligada (decisão de 03/12: só a 2 ativa) não acusa "não rodou" nem vira alerta', async () => {
  // Mesmo arranjo do "ontem" acima, com a lista de raias ativas da config: a raia 1 não tem tarefa.
  const foto = { 'GET commits/claude%2Frobo-salvo': commit('foto de claude/robo-2026-12-03', '2026-12-02T20:00:00Z') };
  const e = await montarEstado(falso(rotasBase(foto)).gh, Date.parse('2026-12-03T15:30:00Z'));
  const claude = e.agentes.find((a) => a.id === 'claude');
  assert.equal(claude.ativa, false);
  assert.equal(claude.naoRodou, undefined);
  assert.ok(!e.pendencias.some((x) => /Claude não rodou|Claudão não rodou/.test(x.titulo ?? '')), 'raias 1 e 3 sem alerta');
  // A raia 2 segue vigiada: 15:30 UTC = 12:30 SP, turno A (10:10) sem foto.
  assert.equal(e.agentes.find((a) => a.id === 'claudinho').naoRodou?.nome, 'Turno A');
  assert.equal(e.agentes.find((a) => a.id === 'integrador').ativa, true, 'o integrador roda na conta da raia 2');
});

test('"Robô: PARAR" aberta é pausa, não pergunta; sem leitura das issues a pausa é "não sei"', async () => {
  const comParar = rotasBase();
  const k = 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1';
  comParar[k] = [...comParar[k], { number: 360, user: DONO, title: 'Robô: PARAR — 2 merges revertidos em 7 dias', body: 'x', state: 'open', created_at: '2026-12-03T10:00:00Z', comments: 0 },
    { number: 361, user: { login: 'estranho' }, title: 'Robô: PARAR', body: 'x', state: 'open' }];
  const e = await montarEstado(falso(comParar).gh, AGORA);
  assert.equal(e.pausa?.numero, 360);
  assert.ok(!e.pendencias.some((x) => x.numero === 360), 'PARAR não aparece como pergunta esperando resposta');
  const livre = await montarEstado(falso(rotasBase()).gh, AGORA);
  assert.equal(livre.pausa, null);
  const so = rotasBase(); so[k] = [{ number: 361, user: { login: 'estranho' }, title: 'Robô: PARAR', body: 'x', state: 'open' }];
  assert.equal((await montarEstado(falso(so).gh, AGORA)).pausa, null, 'PARAR de estranho não pausa a tela');
  const cego = rotasBase(); cego[k] = { status: 500, body: { message: 'boom' } };
  assert.ok((await montarEstado(falso(cego).gh, AGORA)).pausa?.erro, 'sem leitura não vira "livre"');
});

test('com o robô pausado, o turno que não abriu não é "não rodou"; o relatório de sexta não é pendência', async () => {
  const k = 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1';
  const r = rotasBase();
  r[k] = [...r[k], { number: 360, user: DONO, title: 'Robô: PARAR — pedido pelo painel', body: 'x', state: 'open', created_at: '2026-12-03T10:00:00Z', comments: 0 },
    { number: 365, user: DONO, title: 'Robô: relatório semanal 2026-12-04', body: 'x', state: 'open', created_at: '2026-12-03T08:00:00Z', comments: 1 }];
  r['GET issues/365/comments?per_page=100&page=1'] = [{ user: DONO, body: '[robô] melhorias propostas: nenhuma', created_at: '2026-12-03T08:10:00Z' }];
  // 16:00 UTC = 13:00 SP: turno A do Claudinho sem foto — sem a pausa seria "não rodou" (1º teste).
  const e = await montarEstado(falso(r).gh, AGORA);
  assert.equal(e.agentes.find((a) => a.id === 'claudinho').naoRodou, undefined);
  assert.ok(!e.pendencias.some((x) => /não rodou/.test(x.titulo ?? '')));
  assert.ok(!e.pendencias.some((x) => x.numero === 365), 'relatório semanal não fica "aguardando" no contador');
});

test('parar: abre "Robô: PARAR — …"; com uma já aberta, não abre a segunda', async () => {
  const k = 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1';
  const { gh, chamadas } = falso({ [k]: [], 'POST issues': { number: 370 } });
  const r = await parar(gh, { motivo: 'vou mexer no export' });
  assert.equal(r.numero, 370);
  const post = chamadas.find((c) => c.chave === 'POST issues');
  assert.match(post.corpo.title, /^Robô: PARAR — vou mexer no export$/);
  const { gh: gh2, chamadas: ch2 } = falso({ [k]: [{ number: 360, user: DONO, title: 'Robô: PARAR — x', state: 'open' }] });
  const r2 = await parar(gh2, {});
  assert.deepEqual([r2.numero, r2.jaExistia], [360, true]);
  assert.ok(!ch2.some((c) => c.chave === 'POST issues'), 'não abre segunda PARAR');
});

test('sem branch (PR integrado e branch apagada), as fatias saem da main, não "0/N feitas"', async () => {
  const { gh } = falso(rotasBase({
    'GET git/matching-refs/heads/claude/robo-': [{ ref: 'refs/heads/claude/robo-salvo' }],
    'GET commits?sha=main&since=*': [commit('feat: a\n\nReserva: #331 fatia 1', '2026-12-03T15:00:00Z'), commit('feat: b\n\nReserva: #331 fatia 2', '2026-12-03T15:10:00Z')],
  }));
  const e = await montarEstado(gh, AGORA);
  assert.deepEqual(e.agentes.find((a) => a.id === 'claude').reserva.fatias.map((f) => f.feita), [true, true]);
});

test('cota: comando fechado não lê comentários, e só os 20 comandos mais recentes entram', async () => {
  const fechados = Array.from({ length: 25 }, (_, k) => ({ number: 500 + k, user: DONO, title: `Dono: comando — c${k} [raia 1]`, body: `c${k}`, state: 'closed', created_at: '2026-12-01T00:00:00Z' }));
  const { gh, chamadas } = falso(rotasBase({ 'GET issues?state=closed&creator=rodrigovaroto-wq&per_page=50&sort=updated': fechados }));
  const e = await montarEstado(gh, AGORA);
  assert.equal(e.comandos.length, 20, 'só os 20 de número mais alto (#505 a #524)');
  assert.ok(!chamadas.some((c) => /issues\/5\d\d\/comments/.test(c.chave)), 'nenhuma leitura de comentários de comando fechado');
});

test('quadro compartilhado ilegível entra em erros (a fila do dono não some calada)', async () => {
  const { gh } = falso(rotasBase({ 'GET contents/.claude/robo/QUADRO.md?ref=main': { status: 500, body: { message: 'boom' } } }));
  const e = await montarEstado(gh, AGORA);
  assert.ok(e.erros.some((x) => /Quadro compartilhado: .*500/.test(x)));
  assert.equal(e.mergeAutomatico, null);
});

test('erro do GitHub aparece como erro, nunca como "nada pendente"', async () => {
  const { gh } = falso(rotasBase({ 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': { status: 502, body: { message: 'Bad Gateway' } } }));
  const e = await montarEstado(gh, AGORA);
  assert.ok(e.erros.some((x) => /Issues: .*502/.test(x)), 'a falha das issues tem de aparecer em erros');
  assert.ok(e.comandos.erro, 'comandos ilegíveis não podem virar lista vazia');
  assert.ok(e.agentes.every((a) => a.semLeitura.includes('tarefa')), 'cada agente diz que a tarefa está sem leitura');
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

const SUITES = 'name: x\non: [push]\njobs:\n  banco:\n    runs-on: u\n  suites:\n    needs: [banco]\n';
const VEREDITO = 'ACHADOS: 1 (CRÍTICO 0, ALTO 0, MÉDIO 0, BAIXO 1)\n...\nACHADOS: 0 (CRÍTICO 0, ALTO 0, MÉDIO 0, BAIXO 0)\nRevisado: aaaa111';
const ok = (name) => ({ name, status: 'completed', conclusion: 'success' });
function rotasMerge({ head = 'aaaa111', mergeable = true, runs, estado = 'success', ref = 'claude/robo-2026-12-03', origem = 'rodrigovaroto-wq/Oria-Digital', corpo = VEREDITO, bloqueios = [], atras = 0, extra = {} } = {}) {
  return {
    'GET pulls/50': { state: 'open', head: { ref, sha: head, repo: { full_name: origem } }, mergeable, body: corpo },
    [`GET contents/.github/workflows/suites.yml?ref=${head}`]: { content: b64(SUITES) },
    // A resposta real de compare tem o campo `status`: vai no envelope, senão o falso a lê como código HTTP.
    [`GET compare/main...${head}`]: { status: 200, body: { status: atras ? 'diverged' : 'ahead', behind_by: atras, ahead_by: 1 } },
    ...extra,
    'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': bloqueios,
    [`GET commits/${head}/check-runs?per_page=100`]: { check_runs: runs ?? [ok('banco'), ok('suites'), ok('SonarCloud Code Analysis')] },
    [`GET commits/${head}/status`]: { state: estado },
    'PUT pulls/50/merge': { merged: true, sha: 'm1' },
  };
}

test('merge: funde com sha = head conferido; recusa checks pendentes, status não-success, head mudado e conflito', async () => {
  const certo = falso(rotasMerge());
  await fazerMerge(certo.gh, { numero: 50, headVisto: 'aaaa111' });
  assert.deepEqual(certo.chamadas.at(-1).corpo, { merge_method: 'merge', sha: 'aaaa111' });

  const pend = falso(rotasMerge({ runs: [ok('banco'), { name: 'suites', status: 'in_progress', conclusion: null }, ok('SonarCloud Code Analysis')] }));
  await assert.rejects(fazerMerge(pend.gh, { numero: 50, headVisto: 'aaaa111' }), /suites: rodando/);
  assert.ok(!pend.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge com check pendente');

  const st = falso(rotasMerge({ estado: 'pending' }));
  await assert.rejects(fazerMerge(st.gh, { numero: 50, headVisto: 'aaaa111' }), /pending/);

  const mudou = falso(rotasMerge());
  await assert.rejects(fazerMerge(mudou.gh, { numero: 50, headVisto: 'velho' }), /mudou/);

  const conf = falso(rotasMerge({ mergeable: false }));
  await assert.rejects(fazerMerge(conf.gh, { numero: 50, headVisto: 'aaaa111' }), /conflito/);

  const vazio = falso(rotasMerge({ runs: [] }));
  await assert.rejects(fazerMerge(vazio.gh, { numero: 50, headVisto: 'aaaa111' }), /ainda não apareceu/);

  // Pelo NOME: o Sonar ausente (atrasado) não passa, mesmo com todos os presentes verdes.
  const semSonar = falso(rotasMerge({ runs: [ok('banco'), ok('suites')] }));
  await assert.rejects(fazerMerge(semSonar.gh, { numero: 50, headVisto: 'aaaa111' }), /SonarCloud Code Analysis: ainda não apareceu/);
  // Veredito dos revisores e bloqueio aberto da raia.
  const semVeredito = falso(rotasMerge({ corpo: 'sem revisão' }));
  await assert.rejects(fazerMerge(semVeredito.gh, { numero: 50, headVisto: 'aaaa111' }), /veredito dos dois revisores/);
  const medio = falso(rotasMerge({ corpo: VEREDITO.replace('MÉDIO 0, BAIXO 0', 'MÉDIO 1, BAIXO 0') }));
  await assert.rejects(fazerMerge(medio.gh, { numero: 50, headVisto: 'aaaa111' }), /MÉDIO/);
  const bloq = falso(rotasMerge({ bloqueios: [{ user: DONO, title: 'Robô: bloqueio — x [raia 1]', number: 9 }] }));
  await assert.rejects(fazerMerge(bloq.gh, { numero: 50, headVisto: 'aaaa111' }), /bloqueio/);
  const bloqSemMarca = falso(rotasMerge({ bloqueios: [{ user: DONO, title: 'Robô: bloqueio — vale para todas', number: 10 }] }));
  await assert.rejects(fazerMerge(bloqSemMarca.gh, { numero: 50, headVisto: 'aaaa111' }), /bloqueio/);
  const bloqOutra = falso(rotasMerge({ bloqueios: [{ user: DONO, title: 'Robô: bloqueio — x [raia 2]', number: 11 }] }));
  await fazerMerge(bloqOutra.gh, { numero: 50, headVisto: 'aaaa111' }); // bloqueio de OUTRA raia não trava esta
  for (const x of [semSonar, semVeredito, medio, bloq, bloqSemMarca]) assert.ok(!x.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge');

  // Repo público: PR de fork com nome de branch de robô, branch que não é de trabalho, e pedido sem head.
  const fork = falso(rotasMerge({ origem: 'atacante/Oria-Digital' }));
  await assert.rejects(fazerMerge(fork.gh, { numero: 50, headVisto: 'aaaa111' }), /não vem deste repositório/);
  const outra = falso(rotasMerge({ ref: 'claude/robo-merge-automatico-ligado' }));
  await assert.rejects(fazerMerge(outra.gh, { numero: 50, headVisto: 'aaaa111' }), /branch de trabalho/);
  const semHead = falso(rotasMerge());
  await assert.rejects(fazerMerge(semHead.gh, { numero: 50 }), /Falta o commit/);
  for (const x of [fork, outra, semHead]) assert.ok(!x.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge');
});

// Revisor de segurança, 4º ciclo (ALTO): o veredito na descrição não muda quando o head muda.
// (MÉDIO): fundido o PR de outra raia, este não rodou junto com a main nova.
test('merge: só o head revisado (ou ele + só o quadro) e só sem a main ter andado', async () => {
  const cmp = (status, files) => ({ status: 200, body: { status, ahead_by: 1, behind_by: 0, files } });
  const corpoR = (sha) => VEREDITO.replace('Revisado: aaaa111', `Revisado: ${sha}`);
  const quadroDepois = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1'), extra: { 'GET compare/aaaaaaa1...bbbb222': cmp('ahead', [{ filename: '.claude/robo/raias/2/QUADRO.md' }, { filename: '.claude/robo/QUADRO.md' }]) } }));
  await fazerMerge(quadroDepois.gh, { numero: 50, headVisto: 'bbbb222' });
  assert.deepEqual(quadroDepois.chamadas.at(-1).corpo, { merge_method: 'merge', sha: 'bbbb222' }, 'depois da revisão, só o quadro: pode');

  const codigoDepois = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1'), extra: { 'GET compare/aaaaaaa1...bbbb222': cmp('ahead', [{ filename: '.claude/robo/QUADRO.md' }, { filename: 'painel/lib/acoes.mjs' }]) } }));
  await assert.rejects(fazerMerge(codigoDepois.gh, { numero: 50, headVisto: 'bbbb222' }), /head mudou depois da revisão/);
  const renomeado = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1'), extra: { 'GET compare/aaaaaaa1...bbbb222': cmp('ahead', [{ filename: '.claude/robo/QUADRO.md', previous_filename: 'painel/lib/acoes.mjs' }]) } }));
  await assert.rejects(fazerMerge(renomeado.gh, { numero: 50, headVisto: 'bbbb222' }), /head mudou/, 'renomear código para o quadro apaga código: não é "só o quadro"');
  const divergiu = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1'), extra: { 'GET compare/aaaaaaa1...bbbb222': cmp('diverged', []) } }));
  await assert.rejects(fazerMerge(divergiu.gh, { numero: 50, headVisto: 'bbbb222' }), /head mudou/);
  const shaSumiu = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1') }));
  await assert.rejects(fazerMerge(shaSumiu.gh, { numero: 50, headVisto: 'bbbb222' }), /head mudou/, 'SHA revisado que o GitHub não conhece (404) não vale');
  const semLinha = falso(rotasMerge({ corpo: VEREDITO.replace('Revisado: aaaa111', '') }));
  await assert.rejects(fazerMerge(semLinha.gh, { numero: 50, headVisto: 'aaaa111' }), /Revisado:/);
  const atras = falso(rotasMerge({ atras: 2 }));
  await assert.rejects(fazerMerge(atras.gh, { numero: 50, headVisto: 'aaaa111' }), /main andou 2/);
  // Revisor de segurança, 5º ciclo (MÉDIO): compare "ahead" sem `files` (diff grande) não é "só o quadro".
  const semFiles = falso(rotasMerge({ head: 'bbbb222', corpo: corpoR('aaaaaaa1'), extra: { 'GET compare/aaaaaaa1...bbbb222': { status: 200, body: { status: 'ahead', ahead_by: 3, behind_by: 0 } } } }));
  await assert.rejects(fazerMerge(semFiles.gh, { numero: 50, headVisto: 'bbbb222' }), /head mudou/);
  for (const x of [codigoDepois, renomeado, divergiu, shaSumiu, semLinha, atras, semFiles]) assert.ok(!x.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge');
  // Os jobs vêm do suites.yml do PRÓPRIO head: um PR que acrescenta um job é julgado por ele.
  assert.ok(quadroDepois.chamadas.some((c) => c.chave === 'GET contents/.github/workflows/suites.yml?ref=bbbb222'));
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

// Revisor de segurança, 5º ciclo (MÉDIO): ~500 issues de estranhos no repo público empurravam o
// bloqueio do robô para depois da 5ª página, e a lista truncada passava por completa.
test('lista paginada que bate no teto vira erro, e as issues abertas vêm filtradas pelo dono no GitHub', async () => {
  const cheia = Array.from({ length: 100 }, (_, i) => ({ number: i + 1, title: 'spam', user: { login: 'estranho' } }));
  const rotas = rotasMerge();
  for (let p = 1; p <= 5; p++) rotas[`GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=${p}`] = cheia;
  const t = falso(rotas);
  await assert.rejects(fazerMerge(t.gh, { numero: 50, headVisto: 'aaaa111' }), /lista incompleta/);
  assert.ok(!t.chamadas.some((c) => c.chave.startsWith('PUT')), 'sem merge com a lista de bloqueios incompleta');
  const certo = falso(rotasMerge());
  await fazerMerge(certo.gh, { numero: 50, headVisto: 'aaaa111' });
  assert.ok(certo.chamadas.some((c) => c.chave.startsWith('GET issues?state=open&creator=rodrigovaroto-wq&')), 'o filtro pelo dono vai na consulta, antes da paginação');
});

// Revisor de fidelidade, 5º ciclo (MÉDIO): o selo da tela não tinha teste — trocar `pronto` por
// `true` deixava a suíte verde. O selo usa a MESMA avaliação do botão (regras.mjs).
test('selo "Pronto para aprovar": só no head revisado e sem a main ter andado; senão diz o que falta', async () => {
  const R = 'claude/robo-2026-12-03', repo = { full_name: 'rodrigovaroto-wq/Oria-Digital' };
  const pr = (head, corpo) => ({ number: 60, title: 'raia 1', body: corpo, updated_at: '2026-12-03T15:00:00Z', head: { ref: R, sha: head, repo }, base: { repo } });
  const rotasPR = (head, corpo, atras = 0, extra = {}) => rotasBase({
    'GET pulls?state=open&head=rodrigovaroto-wq%3Aclaude%2Frobo-2026-12-03': [pr(head, corpo)],
    'GET pulls/60': { ...pr(head, corpo), state: 'open', mergeable: true },
    [`GET commits/${head}/check-runs?per_page=100`]: { check_runs: [ok('banco'), ok('suites'), ok(SONAR)] },
    [`GET commits/${head}/status`]: { state: 'success' },
    [`GET contents/.github/workflows/suites.yml?ref=${head}`]: { content: b64(SUITES) },
    [`GET compare/main...${head}`]: { status: 200, body: { status: 'ahead', ahead_by: 1, behind_by: atras } },
    ...extra,
  });
  const pronto = (await montarEstado(falso(rotasPR('aaaa111', VEREDITO)).gh, AGORA));
  const c = pronto.agentes.find((a) => a.id === 'claude');
  assert.equal(c.pr.pronto, true, c.pr.faltaParaMerge.join('; '));
  assert.ok(pronto.pendencias.some((x) => x.tipo === 'aprovar'), 'merge automático desligado: PR pronto vira pendência de aprovar');

  const naoRevisado = (await montarEstado(falso(rotasPR('cccc333', VEREDITO, 0, { 'GET compare/aaaa111...cccc333': { status: 200, body: { status: 'ahead', files: [{ filename: 'painel/lib/acoes.mjs' }] } } })).gh, AGORA)).agentes.find((a) => a.id === 'claude');
  assert.equal(naoRevisado.pr.pronto, false);
  assert.ok(naoRevisado.pr.faltaParaMerge.some((m) => /head mudou depois da revisão/.test(m)));

  const atras = await montarEstado(falso(rotasPR('aaaa111', VEREDITO, 3)).gh, AGORA);
  const a = atras.agentes.find((x) => x.id === 'claude');
  assert.equal(a.pr.pronto, false);
  assert.ok(a.pr.faltaParaMerge.some((m) => /main andou 3/.test(m)));
  assert.ok(!atras.pendencias.some((x) => x.tipo === 'aprovar'), 'PR atrás da main não pede aprovação');
  // Issues ilegíveis: o selo diz "sem leitura", nunca "1 bloqueio" inventado (revisor, 7º ciclo).
  const semIssues = await montarEstado(falso(rotasPR('aaaa111', VEREDITO, 0, { 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': { status: 502, body: { message: 'Bad Gateway' } } })).gh, AGORA);
  const si = semIssues.agentes.find((x) => x.id === 'claude').pr;
  assert.equal(si.pronto, false);
  assert.ok(si.faltaParaMerge.some((m) => /sem leitura das issues/.test(m)) && !si.faltaParaMerge.some((m) => /1 bloqueio/.test(m)));
});

// Revisores, 6º ciclo (BAIXO): PR de fork na lista geral; issue ilegível virava "1 bloqueio"
// inventado. A parte de conversa longa deste teste mudou no 8º ciclo: ver o teste "comentários".
test('PR pela branch deste repo; issues ilegíveis não viram bloqueio', async () => {

  const { gh, chamadas } = falso(rotasBase());
  await montarEstado(gh, AGORA);
  assert.ok(chamadas.some((c) => c.chave === 'GET pulls?state=open&head=rodrigovaroto-wq%3Aclaude%2Frobo-2026-12-03'), 'PR consultado pela branch deste repo');
  const eBase = await montarEstado(falso(rotasBase()).gh, AGORA);
  assert.ok(!eBase.agentes.find((a) => a.id === 'claude').semLeitura.includes('PR'), 'branch sem PR é lida como "sem PR", não "sem leitura"');
  assert.ok(!chamadas.some((c) => c.chave.startsWith('GET pulls?state=open&per_page')), 'sem a lista geral de PRs, que estranhos enchem');
  assert.ok(chamadas.some((c) => c.chave.startsWith('GET issues?state=closed&creator=rodrigovaroto-wq&')), 'fechadas também só do dono');

  const r = prontoParaMerge({ checkRuns: [ok('a'), ok(SONAR)], statusCombinado: 'success', mergeable: true, corpo: VEREDITO, bloqueiosAbertos: null, exigidos: ['a'] });
  assert.equal(r.ok, false);
  assert.ok(r.motivos.some((m) => /sem leitura das issues/.test(m)) && !r.motivos.some((m) => /1 bloqueio/.test(m)));
});

// Revisores, 8º ciclo (MÉDIO): spam em 25 conversas somava 99 chamadas por carga, 5.940/h, acima
// da cota de 5.000/h do dono. A contagem que a issue já traz decide, sem chamada extra.
test('comentários: 100 ou mais = "sem leitura" sem gastar chamada; página cheia na leitura também', async () => {
  const spam = Array.from({ length: 100 }, (_, i) => ({ user: { login: 'estranho' }, body: `spam ${i}`, created_at: '2026-12-03T14:10:00Z' }));
  const base = rotasBase();
  const abertas = base['GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1'];
  const comContagem = (n330, n340) => abertas.map((i) => ({ ...i, comments: i.number === 330 ? n330 : i.number === 340 ? n340 : 0 }));

  // Contagem 250 na pergunta e 150 no comando: nenhuma leitura, os dois "sem leitura".
  const { gh, chamadas } = falso({ ...base, 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': comContagem(250, 150) });
  const e = await montarEstado(gh, AGORA);
  assert.equal(chamadas.filter((c) => /^GET issues\/3[34]0\/comments/.test(c.chave)).length, 0, 'conversa com spam não custa chamada');
  const c = e.comandos.find((x) => x.numero === 340);
  assert.equal(c.estado, 'semleitura');
  assert.match(c.erro, /150 comentários/);
  const p = e.pendencias.find((x) => x.numero === 330);
  assert.equal(p.aguardando, null, 'nem esperando o dono nem respondido: null; a tela conta como pendência e mostra o chip "Sem leitura"');
  assert.ok(p.conversa.erro);

  // Contagem 2, mas a página volta cheia (cresceu entre a lista e a leitura): 1 chamada, "sem leitura".
  const cresceu = falso({ ...base, 'GET issues?state=open&creator=rodrigovaroto-wq&per_page=100&page=1': comContagem(2, 2), 'GET issues/340/comments?per_page=100&page=1': spam });
  const e2 = await montarEstado(cresceu.gh, AGORA);
  assert.equal(cresceu.chamadas.filter((x) => x.chave.startsWith('GET issues/340/comments')).length, 1, 'uma página só');
  assert.equal(e2.comandos.find((x) => x.numero === 340).estado, 'semleitura');

  // Conversa normal (contagem 2) continua lida e entendida.
  assert.equal(e2.pendencias.find((x) => x.numero === 330).conversa.at(-1).texto, '[robô] segui para outro item');
});

// O código real da tela, sem navegador: o bloco <recarga> de index.html (carregar() inteiro, o freio
// e os ouvintes) roda com um GitHub/DOM mínimo. Revisor de segurança, 9º ciclo (MÉDIO): a 1ª versão
// deste teste trazia um carregar() falso, e apagar `ultimaCarga = Date.now()` do real passava verde.
function telaReal() {
  const bloco = /\/\/ <recarga>[^\n]*\n([\s\S]*?)\/\/ <\/recarga>/.exec(ler('painel/index.html'))?.[1];
  assert.ok(bloco, 'bloco <recarga> presente em index.html');
  const tela = { t: 0, pedidos: 0, ouvintes: {}, tique: null, pendente: [] , imediato: true };
  const doc = { hidden: false, addEventListener: (ev, fn) => { tela.ouvintes[ev] = fn; } };
  const el = () => ({ hidden: true, textContent: '', style: {}, insertAdjacentHTML() {} });
  const api = () => { tela.pedidos++; return tela.imediato ? Promise.resolve({ agora: '2026-12-03T16:00:00Z' }) : new Promise((r) => tela.pendente.push(r)); };
  const rodar = new Function('addEventListener', 'document', 'Date', 'setInterval', 'api', '$', 'lateral', 'desenhar', 'horaSP', 'erroBox', 'esc',
    `let estado = null;\n${bloco}\nreturn { carregar };`);
  const f = rodar((ev, fn) => { tela.ouvintes[ev] = fn; }, doc, { now: () => tela.t }, (fn, ms) => { tela.tique = { fn, ms }; }, api, el, () => {}, () => {}, () => '', () => '', (x) => x);
  return { tela, doc, carregar: f.carregar };
}
const assentar = () => new Promise((r) => setImmediate(r));

// Revisores, 8º ciclo (MÉDIO): cada volta à janela recarregava, por cima da carga de 60 s.
test('tela: no máximo 1 carga automática por minuto por aba, venha de onde vier', async () => {
  const { tela, doc } = telaReal();
  tela.t = 100_000; tela.ouvintes.focus(); await assentar(); assert.equal(tela.pedidos, 1, '1ª volta carrega');
  tela.t += 10_000; tela.ouvintes.focus(); tela.ouvintes.visibilitychange(); await assentar();
  assert.equal(tela.pedidos, 1, 'voltas 10 s depois não carregam');
  // Uma hora alternando de janela a cada 7 s, com o relógio de 5 s rodando: no máximo 60 cargas.
  const fim = tela.t + 3_600_000; tela.pedidos = 0;
  for (let s = tela.t; s <= fim; s += 1000) {
    tela.t = s;
    if (s % tela.tique.ms === 0) tela.tique.fn();
    if (s % 7000 === 0) tela.ouvintes.focus();
    await assentar();
  }
  assert.ok(tela.pedidos <= 61 && tela.pedidos >= 59, `cargas numa hora: ${tela.pedidos}`);
  doc.hidden = true; const antes = tela.pedidos; tela.t += 120_000; tela.ouvintes.visibilitychange(); tela.tique.fn(); await assentar();
  assert.equal(tela.pedidos, antes, 'aba escondida não carrega');
});

// Revisores, 9º ciclo (BAIXO): a recarga pedida por responder/comandar/merge morria no
// "carregando" se uma carga automática estava no meio, e o PR fundido seguia "Pronto" por até 60 s.
test('tela: ação do dono durante uma carga roda outra carga ao fim; evento automático não', async () => {
  const { tela, carregar } = telaReal();
  tela.imediato = false; tela.t = 100_000;
  carregar(); assert.equal(tela.pedidos, 1);
  // carregar() sem argumento é o caminho de todo evento automático depois do freio.
  carregar(); carregar(true); assert.equal(tela.pedidos, 1, 'nada em paralelo');
  tela.pendente.shift()({ agora: '2026-12-03T16:00:00Z' }); await assentar();
  assert.equal(tela.pedidos, 2, 'a carga pedida pela ação roda depois da que estava no meio');
  tela.pendente.shift()({ agora: '2026-12-03T16:00:01Z' }); await assentar();
  assert.equal(tela.pedidos, 2, 'a carga automática pedida durante a outra não vira carga extra');
  // Só a automática durante a carga: nenhuma extra (revisor de segurança, 10º ciclo: misturada com a
  // do dono, ela não reprovava sem o guarda `doDono`).
  carregar(); carregar(); assert.equal(tela.pedidos, 3);
  tela.pendente.shift()({ agora: '2026-12-03T16:00:02Z' }); await assentar();
  assert.equal(tela.pedidos, 3, 'automática durante carga não agenda outra');
});

// Revisor de segurança, 10º ciclo (BAIXO): 401 de uma carga anterior ao login voltava à tela de senha.
test('tela: 401 de pedido feito antes do login não devolve a tela de senha; depois dele, devolve', async () => {
  const bloco = /\/\/ <sessao>[^\n]*\n([\s\S]*?)\/\/ <\/sessao>/.exec(ler('painel/index.html'))?.[1];
  assert.ok(bloco, 'bloco <sessao> presente em index.html');
  let soltar, telasDeSenha = 0;
  const fetch = () => new Promise((r) => { soltar = r; });
  const { api, novaSessao } = new Function('fetch', 'mostrarLogin', `${bloco}\nreturn { api, novaSessao };`)(fetch, () => telasDeSenha++);
  const r401 = { status: 401, ok: false, json: async () => ({ erro: 'Entre de novo' }) };
  const velha = api('estado'); novaSessao(); soltar(r401);
  await assert.rejects(velha, (e) => e.velha === true);
  assert.equal(telasDeSenha, 0, 'login certo não volta para a senha');
  const nova = api('estado'); soltar(r401);
  await assert.rejects(nova, /Entre de novo/);
  assert.equal(telasDeSenha, 1, 'sessão que expirou de verdade volta para a senha');
});

// Revisor de fidelidade, 9º ciclo (BAIXO): pendência com conversa ilegível parecia pendência comum.
test('tela: pendência com conversa ilegível leva o chip "Sem leitura"', () => {
  const html = ler('painel/index.html');
  const bloco = /\/\/ <chips>[^\n]*\n([\s\S]*?)\/\/ <\/chips>/.exec(html)?.[1];
  const chipLeitura = new Function(`${bloco}\nreturn chipLeitura;`)();
  assert.match(chipLeitura({ conversa: { erro: '150 comentários' } }), /Sem leitura/);
  assert.equal(chipLeitura({ conversa: [] }), '');
  assert.equal(chipLeitura({ tipo: 'producao' }), '');
  assert.equal((html.match(/\$\{chipLeitura\(p\)\}/g) ?? []).length, 2, 'na Visão geral e na página Pendências');
  // Revisor de fidelidade, 10º ciclo (BAIXO): a Visão geral listava a já respondida; o contador não.
  const precisaDeVoce = new Function(`${bloco}\nreturn precisaDeVoce;`)();
  const ps = [{ numero: 1, aguardando: false }, { numero: 2, aguardando: true }, { numero: 3, aguardando: null }, { tipo: 'producao' }];
  assert.deepEqual(precisaDeVoce(ps).map((p) => p.numero ?? p.tipo), [2, 3, 'producao'], 'respondida sai; ilegível e produção ficam');
  assert.equal((html.match(/precisaDeVoce\(estado\.pendencias\)/g) ?? []).length, 2, 'o contador e a Visão geral usam o mesmo critério');
});
