// Monta, numa chamada, tudo o que o painel mostra. Cada seção falha sozinha: se uma leitura do
// GitHub cair, a seção traz `erro` com a mensagem e o resto da página continua. Erro NUNCA vira
// lista vazia (regra 7 do projeto: "não consegui ler" e "não há nada" têm de parecer diferentes).

import { AGENTES, INTEGRADOR, VIVO_MIN, PLANO, FASE_A, DONO } from './config.mjs';
import { itensDoPlano, itensFaseA, montarFases } from './plano.mjs';

const minutosDesde = (iso, agora) => Math.max(0, Math.round((agora - Date.parse(iso)) / 60000));

async function seguro(fn) {
  try { return await fn(); } catch (e) { return { erro: e.message, status: e.status ?? null }; }
}

// Ação atual: o robô a grava no assunto da foto ("… [acao: revisando]"). Foto sem a marca (versão
// antiga do checkpoint) → null, e o painel mostra "sem informação", não um palpite.
export function acaoDaFoto(assunto) {
  const m = /\[acao: (criando|revisando|corrigindo|registrando)\]/.exec(assunto ?? '');
  return m ? m[1] : null;
}

// Fatias da reserva: a seção "## Fatias" do corpo, numerada. Feita = há commit com a linha exata
// "Reserva: #N fatia K" (a mesma regra do modo `fatias` do checkpoint.sh).
export function fatiasDaReserva(corpo, numero, mensagens) {
  const linhas = [];
  let dentro = false;
  for (const l of (corpo ?? '').replace(/\r/g, '').split('\n')) {
    if (/^## /.test(l)) { dentro = /^## Fatias/.test(l); continue; }
    const m = dentro && /^(\d+)\.\s+(.*)$/.exec(l);
    if (m) linhas.push({ k: Number(m[1]), texto: m[2].trim() });
  }
  return linhas.map((f) => ({
    ...f,
    feita: mensagens.some((msg) => msg.split('\n').some((x) => x.trim() === `Reserva: #${numero} fatia ${f.k}`)),
  }));
}

const tipoDaIssue = (t) =>
  t.startsWith('Robô: trabalho') ? 'reserva'
  : t.startsWith('Robô: bloqueio') ? 'bloqueio'
  : t.startsWith('Robô: alerta') ? 'alerta'
  : t.startsWith('Robô:') ? 'pergunta'
  : t.startsWith('Dono: comando') ? 'comando'
  : null;

const marcaDoTitulo = (t) => /\[(raia \d|integrador)\]\s*$/.exec(t)?.[0] ?? null;

export async function montarEstado(gh, agora = Date.now()) {
  const erros = [];

  // Issues abertas e as fechadas recentes (para "respondidas" e comandos concluídos).
  const issues = await seguro(async () => {
    const abertas = await gh.todas('issues?state=open');
    const fechadas = await gh.get('issues?state=closed&per_page=50&sort=updated');
    return [...abertas, ...fechadas].filter((i) => !i.pull_request);
  });
  if (issues.erro) erros.push(`Issues: ${issues.erro}`);
  const lista = issues.erro ? [] : issues;

  const reservas = lista.filter((i) => i.state === 'open' && tipoDaIssue(i.title) === 'reserva')
    .map((i) => ({ numero: i.number, titulo: i.title, marca: marcaDoTitulo(i.title), corpo: i.body }));

  const prs = await seguro(() => gh.todas('pulls?state=open'));
  if (prs.erro) erros.push(`PRs: ${prs.erro}`);

  const branches = await seguro(async () => {
    const refs = await gh.get('git/matching-refs/heads/claude/robo-');
    return refs.map((r) => r.ref.replace('refs/heads/', ''));
  });
  if (branches.erro) erros.push(`Branches: ${branches.erro}`);

  const quadroMain = await seguro(() => gh.arquivo('.claude/robo/QUADRO.md'));
  const mergeAutomatico = typeof quadroMain === 'string'
    ? /^Merge automático: LIGADO$/m.test(quadroMain) : null;
  const filaDono = typeof quadroMain === 'string' ? filaDoDono(quadroMain) : quadroMain;

  const agentes = [];
  for (const a of [...AGENTES, INTEGRADOR]) {
    agentes.push(await montarAgente(gh, a, { reservas, prs, branches, agora }));
  }

  const comentariosDe = async (n) => seguro(() => gh.get(`issues/${n}/comments?per_page=100`));
  const nomeDaMarca = (m) => [...AGENTES, INTEGRADOR].find((a) => a.marca === m)?.nome ?? 'sem agente';

  const pendencias = [];
  for (const i of lista.filter((x) => x.state === 'open' && ['pergunta', 'bloqueio', 'alerta'].includes(tipoDaIssue(x.title)))) {
    const coms = await comentariosDe(i.number);
    const conversa = coms.erro ? { erro: coms.erro } : coms.map((c) => ({
      quem: c.user?.login === DONO && !c.body.startsWith('[robô]') ? 'dono' : 'robo',
      quando: c.created_at, texto: c.body,
    }));
    const ultima = Array.isArray(conversa) ? conversa.at(-1) : null;
    pendencias.push({
      tipo: tipoDaIssue(i.title), numero: i.number, titulo: i.title.replace(/^Robô:\s*/, '').replace(/\s*\[(raia \d|integrador)\]\s*$/, ''),
      agente: nomeDaMarca(marcaDoTitulo(i.title)), quando: i.created_at, corpo: i.body,
      conversa, aguardando: !ultima || ultima.quem === 'robo',
    });
  }
  // PRs dos robôs prontos para o dono (merge automático desligado, ou caixa que só ele resolve).
  for (const a of agentes) {
    if (a.pr && a.pr.pronto && mergeAutomatico === false) {
      pendencias.push({ tipo: 'aprovar', numero: a.pr.numero, titulo: a.pr.titulo, agente: a.nome, quando: a.pr.atualizado, agenteId: a.id });
    }
  }
  if (Array.isArray(filaDono)) {
    for (const f of filaDono) pendencias.push({ tipo: 'producao', titulo: f, agente: 'você faz à mão' });
  }

  const comandos = [];
  for (const i of lista.filter((x) => tipoDaIssue(x.title) === 'comando')) {
    const coms = await comentariosDe(i.number);
    const doRobo = coms.erro ? [] : coms.filter((c) => c.body.startsWith('[robô]'));
    const ultimaRobo = doRobo.at(-1)?.body ?? null;
    comandos.push({
      numero: i.number, agente: nomeDaMarca(marcaDoTitulo(i.title)), texto: i.body, quando: i.created_at,
      estado: i.state === 'closed' ? 'concluido' : doRobo.some((c) => c.body.startsWith('[robô] entendi')) ? 'entendido' : 'aguardando',
      resposta: ultimaRobo?.replace(/^\[robô\]\s*/, '') ?? null,
      erro: coms.erro ?? null,
    });
  }

  const plano = await seguro(async () => {
    const [tp, ta] = await Promise.all([gh.arquivo(PLANO), gh.arquivo(FASE_A)]);
    if (tp == null || ta == null) throw new Error('arquivo do plano não encontrado na main');
    return montarFases(itensDoPlano(tp), itensFaseA(ta, tp), reservas, AGENTES);
  });

  return {
    agora: new Date(agora).toISOString(),
    mergeAutomatico, filaDono: Array.isArray(filaDono) ? filaDono : null,
    agentes, pendencias, comandos,
    plano: plano.erro ? { erro: plano.erro } : plano,
    erros,
  };
}

export function filaDoDono(quadro) {
  const sec = /## Fila do dono[^\n]*\n([\s\S]*?)(?=\n## |$)/.exec(quadro)?.[1] ?? '';
  return sec.split('\n').filter((l) => /^- \[ \]/.test(l)).map((l) => l.replace(/^- \[ \]\s*/, '').trim());
}

async function montarAgente(gh, a, { reservas, prs, branches, agora }) {
  const ag = { id: a.id, nome: a.nome, raia: a.raia ?? null, agenda: a.agenda };

  // Batimento e ação: a última foto no espelho.
  const foto = await seguro(() => gh.get(`commits/${encodeURIComponent(a.espelho)}`));
  // Espelho que ainda não existe (raia que nunca rodou): 404 ou 422 "No commit found" = sem foto.
  if (foto.erro && (foto.status === 404 || foto.status === 422)) {
    ag.batimento = null; ag.vivo = false; ag.acao = null;
  } else if (foto.erro) {
    ag.erroBatimento = foto.erro; ag.vivo = null;
  } else {
    const assunto = foto.commit.message.split('\n')[0];
    ag.batimento = minutosDesde(foto.commit.committer.date, agora);
    ag.vivo = ag.batimento < VIVO_MIN;
    ag.acao = ag.vivo ? acaoDaFoto(assunto) : null;
  }

  // Branch de trabalho ativa: a mais recente que casa com o padrão da raia.
  ag.branch = Array.isArray(branches) ? branches.filter((b) => a.branch.test(b)).sort().at(-1) ?? null : null;

  // Reserva aberta: a do agente, mais nova.
  const r = reservas.filter((x) => x.marca === a.marca).sort((x, y) => y.numero - x.numero)[0];
  if (r) {
    const msgs = ag.branch ? await seguro(async () => (await gh.get(`commits?sha=${encodeURIComponent(ag.branch)}&per_page=100`)).map((c) => c.commit.message)) : [];
    const item = /—\s*(.+?)\s*\[(raia \d|integrador)\]\s*$/.exec(r.titulo)?.[1] ?? r.titulo;
    ag.reserva = {
      numero: r.numero, item,
      fatias: Array.isArray(msgs) ? fatiasDaReserva(r.corpo, r.numero, msgs) : { erro: msgs.erro },
    };
  } else {
    ag.reserva = null;
  }

  // Últimos commits da branch de trabalho.
  if (ag.branch) {
    const cs = await seguro(() => gh.get(`commits?sha=${encodeURIComponent(ag.branch)}&per_page=6`));
    ag.commits = cs.erro ? { erro: cs.erro } : cs
      .filter((c) => !/^Merge /.test(c.commit.message))
      .slice(0, 5)
      .map((c) => ({ sha: c.sha.slice(0, 7), msg: c.commit.message.split('\n')[0], min: minutosDesde(c.commit.committer.date, agora) }));
  } else ag.commits = [];

  // PR aberto da branch, com checks.
  const pr = Array.isArray(prs) ? prs.find((p) => ag.branch && p.head.ref === ag.branch) : null;
  if (pr) {
    const det = await seguro(() => gh.get(`pulls/${pr.number}`));
    const runs = await seguro(() => gh.get(`commits/${pr.head.sha}/check-runs?per_page=100`));
    const st = await seguro(() => gh.get(`commits/${pr.head.sha}/status`));
    const checks = runs.erro ? { erro: runs.erro } : runs.check_runs.map((c) => ({
      nome: c.name, estado: c.status !== 'completed' ? 'rodando' : c.conclusion === 'success' ? 'ok' : (c.conclusion === 'skipped' || c.conclusion === 'neutral') ? 'pulado' : 'falhou',
    }));
    const tudoOk = Array.isArray(checks) && checks.length > 0 && checks.every((c) => c.estado === 'ok' || c.estado === 'pulado')
      && !st.erro && st.state === 'success';
    ag.pr = {
      numero: pr.number, titulo: pr.title, head: pr.head.sha, atualizado: pr.updated_at,
      mergeable: det.erro ? null : det.mergeable,
      checks, statusCombinado: st.erro ? null : st.state,
      pronto: tudoOk && !det.erro && det.mergeable === true,
      aComMao: comMao(pr.body),
    };
  } else ag.pr = null;

  // Quadro da raia.
  if (a.quadro) {
    const ref = ag.branch ?? 'main';
    const q = await seguro(() => gh.arquivo(a.quadro, ref));
    ag.quadro = q?.erro ? { erro: q.erro } : q;
  }
  return ag;
}

// "O dono faz à mão" na descrição do PR: as linhas de lista daquela seção.
export function comMao(corpo) {
  const sec = /##[^\n]*(?:à mão|a mão)[^\n]*\n([\s\S]*?)(?=\n## |$)/i.exec(corpo ?? '')?.[1] ?? '';
  return sec.split('\n').filter((l) => /^\s*[-*] /.test(l)).map((l) => l.replace(/^\s*[-*]\s*(\[ \]\s*)?/, '').trim()).filter(Boolean);
}
