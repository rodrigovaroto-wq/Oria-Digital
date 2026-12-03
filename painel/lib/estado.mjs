// Monta, numa chamada, tudo o que o painel mostra. Cada seção falha sozinha: se uma leitura do
// GitHub cair, a seção traz `erro` e o resto da página continua. Erro NUNCA vira lista vazia
// (regra 7 do projeto: "não consegui ler" e "não há nada" têm de parecer diferentes).
//
// O repositório é PÚBLICO (conferido em 03/12/2026): qualquer pessoa abre issue e comenta. Por
// isso só conta o que o login do dono escreveu — o /turno filtra igual. Dono e robô usam o mesmo
// login; o prefixo "[robô]" separa os dois (o repasse literal "[robô] resposta do dono, literal:"
// é fala do dono, como no /turno).

import { AGENTES, INTEGRADOR, RAIAS_ATIVAS, VIVO_MIN, PLANO, FASE_A, DONO, ROBO_LE_COMANDOS, ROBO_GRAVA_ACAO } from './config.mjs';
import { itensDoPlano, itensFaseA, montarFases } from './plano.mjs';
import { avaliarMerge } from './regras.mjs';

const minutosDesde = (iso, agora) => Math.max(0, Math.round((agora - Date.parse(iso)) / 60000));

async function seguro(fn) {
  try { return await fn(); } catch (e) { return { erro: e.message, status: e.status ?? null }; }
}

// Ação atual: o robô grava "[acao: …]" no CORPO da foto (linha própria), nunca no assunto — o
// modo `restaurar` do checkpoint.sh casa o assunto terminando em " de <branch>". Foto sem a marca
// → null, e o painel diz "ação não informada", sem palpite.
export function acaoDaFoto(mensagem) {
  const m = /^\[acao: (criando|revisando|corrigindo|registrando)\]\s*$/m.exec(mensagem ?? '');
  return m ? m[1] : null;
}

// Quem falou: só o login do dono conta; dentro dele, "[robô]" é o robô, exceto o repasse literal.
export function quemFalou(login, corpo) {
  if (login !== DONO) return null;
  if (corpo.startsWith('[robô] resposta do dono, literal:')) return 'dono';
  return corpo.startsWith('[robô]') ? 'robo' : 'dono';
}

// Commits revertidos: "This reverts commit <sha>" em qualquer commit lido. O checkpoint.sh também
// trata o revert do MERGE do PR (botão Revert do GitHub); aqui esse caso não é coberto — teto
// conhecido, raro (exige reverter um PR já integrado) e o merge revertido sai da branch da raia.
export function shasRevertidos(commits) {
  const s = new Set();
  for (const c of commits) for (const m of c.commit.message.matchAll(/This reverts commit ([0-9a-f]{7,40})/g)) s.add(m[1]);
  return s;
}

// Fatias da reserva: a seção "## Fatias" do corpo, numerada. Feita = há commit com a linha exata
// "Reserva: #N fatia K" que nenhum outro commit reverteu (a regra do modo `fatias` do checkpoint.sh).
export function fatiasDaReserva(corpo, numero, commits) {
  const revertidos = shasRevertidos(commits);
  const linhas = [];
  let dentro = false;
  for (const l of (corpo ?? '').replace(/\r/g, '').split('\n')) {
    if (/^## /.test(l)) { dentro = /^## Fatias/.test(l); continue; }
    const m = dentro && /^(\d+)\.\s+(.*)$/.exec(l);
    if (m) linhas.push({ k: Number(m[1]), texto: m[2].trim() });
  }
  const valida = (c) => ![...revertidos].some((r) => c.sha.startsWith(r) || r.startsWith(c.sha));
  return linhas.map((f) => ({
    ...f,
    feita: commits.some((c) => valida(c) && c.commit.message.split('\n').some((x) => x.trim() === `Reserva: #${numero} fatia ${f.k}`)),
  }));
}

// Estado da reserva pelo corpo: o fechamento acrescenta "## Concluída" ou "## Descartada" (mesma
// leitura de `reservas_abertas` no checkpoint.sh). Só "em curso" conta como trabalho em andamento.
export function estadoDaReserva(corpo) {
  if (/^## Descartada/m.test(corpo ?? '')) return 'descartada';
  if (/^## Conclu[ií]da/m.test(corpo ?? '')) return 'concluida';
  return 'em-curso';
}

// "Robô: PARAR" é a pausa (aberta pelo dono ou pelo robô com 2 reverts em 7 dias; o
// checkpoint.sh, modo `pausa`, lê igual). Antes caía em "pergunta" e aparecia como dúvida do robô
// esperando resposta — quando é o robô inteiro parado.
const tipoDaIssue = (t) =>
  t.startsWith('Robô: PARAR') ? 'parar'
  // O relatório de sexta é leitura, não pergunta: como pergunta ficava "aguardando" para sempre e
  // somava no contador toda semana. A melhoria proposta segue pergunta: ela espera o "aprovo".
  : t.startsWith('Robô: relatório semanal') ? 'relatorio'
  : t.startsWith('Robô: trabalho') ? 'reserva'
  : t.startsWith('Robô: bloqueio') ? 'bloqueio'
  : t.startsWith('Robô: alerta') ? 'alerta'
  : t.startsWith('Robô:') ? 'pergunta'
  : t.startsWith('Dono: comando') ? 'comando'
  : null;

const marcaDoTitulo = (t) => /\[(raia \d|integrador)\]\s*$/.exec(t)?.[0] ?? null;

// Hora de São Paulo (UTC−3, sem horário de verão desde 2019) → instante UTC de hoje.
export function instanteSP(hhmm, agora) {
  const [h, m] = hhmm.split(':').map(Number);
  const sp = new Date(agora - 3 * 3600e3);
  return Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth(), sp.getUTCDate(), h + 3, m);
}

// Janela em que o agente devia estar vivo agora (turno: 5 h; rede: até 2h55; integrador: 65 min, 04:00–05:05).
export function janelaAtual(agenda, agora) {
  for (const [nome, hora] of agenda ?? []) {
    const ini = instanteSP(hora, agora);
    const dur = /^Turno/.test(nome) ? 300 : /Rede/.test(nome) ? 175 : 65;
    if (agora >= ini && agora < ini + dur * 60e3) return { nome, hora, ini };
  }
  return null;
}

export async function montarEstado(gh, agora = Date.now(), { raiasAtivas = RAIAS_ATIVAS } = {}) {
  const erros = [];

  const issues = await seguro(async () => {
    const abertas = await gh.todas(`issues?state=open&creator=${DONO}`);
    const fechadas = await gh.get(`issues?state=closed&creator=${DONO}&per_page=50&sort=updated`);
    // Só issue aberta pelo dono (o robô abre com o login dele). Estranho num repo público não entra.
    return [...abertas, ...fechadas].filter((i) => !i.pull_request && i.user?.login === DONO);
  });
  if (issues.erro) erros.push(`Issues: ${issues.erro}`);
  const lista = issues.erro ? null : issues;

  const reservas = (lista ?? []).filter((i) => i.state === 'open' && tipoDaIssue(i.title) === 'reserva')
    .map((i) => ({ numero: i.number, titulo: i.title, marca: marcaDoTitulo(i.title), corpo: i.body, estado: estadoDaReserva(i.body), criada: i.created_at ?? '2000-01-01T00:00:00Z' }));


  const branches = await seguro(async () => {
    const refs = await gh.get('git/matching-refs/heads/claude/robo-');
    return refs.map((r) => r.ref.replace('refs/heads/', ''));
  });
  if (branches.erro) erros.push(`Branches: ${branches.erro}`);

  const quadroMain = await seguro(() => gh.arquivo('.claude/robo/QUADRO.md'));
  let mergeAutomatico = null, filaDono = null;
  if (typeof quadroMain === 'string') {
    mergeAutomatico = /^Merge automático: LIGADO$/m.test(quadroMain);
    filaDono = filaDoDono(quadroMain);
  } else {
    erros.push(`Quadro compartilhado: ${quadroMain?.erro ?? 'arquivo .claude/robo/QUADRO.md não encontrado na main'}`);
  }

  const bloqueiosPorMarca = {};
  for (const i of (lista ?? []).filter((x) => x.state === 'open' && tipoDaIssue(x.title) === 'bloqueio')) {
    const m = marcaDoTitulo(i.title); bloqueiosPorMarca[m] = (bloqueiosPorMarca[m] ?? 0) + 1;
  }
  // Bloqueio sem marca de raia vale para todas (fechamento-do-dia, passo 2.7).
  const semMarca = bloqueiosPorMarca[null] ?? 0;

  // Pausa: a issue "Robô: PARAR" aberta mais antiga. Sem leitura das issues, "não sei" — nunca
  // "livre" (regra 1: ausência de leitura não é robô rodando). Calculada ANTES dos agentes: com o
  // robô pausado o turno encerra no passo 0.0, sem foto, e o painel acusava "não rodou" duas vezes
  // por dia ao lado de "Robô PAUSADO" (revisor, 03/12/2026).
  const parar = (lista ?? []).filter((x) => x.state === 'open' && tipoDaIssue(x.title) === 'parar').sort((x, y) => x.number - y.number)[0];
  const pausa = !lista ? { erro: issues.erro } : parar ? { numero: parar.number, titulo: parar.title, quando: parar.created_at } : null;

  const fontes = { issues: !issues.erro, branches: !branches.erro };
  const agentes = [];
  for (const a of [...AGENTES, INTEGRADOR]) {
    agentes.push(await montarAgente(gh, a, { reservas, branches, agora, fontes, raiasAtivas, pausado: !!pausa?.numero, bloqueios: issues.erro ? null : (bloqueiosPorMarca[a.marca] ?? 0) + semMarca }));
  }

  // Uma página só, decidida pela contagem que a issue JÁ traz (`comments`), sem chamada extra.
  // Histórico: no 6º ciclo a conversa passou a ser paginada (100 comentários de estranho empurravam
  // a fala do dono e a do robô para fora da 1ª página), e no 7º ganhou teto de 2 páginas. O 8º
  // mediu o pior caso com o GitHub falso: 49 chamadas por carga com as 4 raias ativas, 99 com spam
  // em 25 conversas abertas — 5.940/h com 1 aba, acima das 5.000/h que o dono divide com os robôs
  // (a cota é por usuário). Com 100 ou mais comentários, a conversa fica "sem leitura" e não custa
  // nada; o spam passa a baratear a carga (99 → 49). A maior conversa real do dono tem 2 comentários.
  // Página que volta cheia é conversa que cresceu entre a lista e a leitura: também "sem leitura",
  // porque a fala mais nova pode ter ficado de fora (regra 1).
  const comentariosDe = async (i) => seguro(async () => {
    if (i.comments >= 100) throw new Error(`${i.comments} comentários: conversa com 100 ou mais não é lida (teto contra spam que esgota a cota); abra a issue #${i.number} no GitHub`);
    const pg = await gh.get(`issues/${i.number}/comments?per_page=100&page=1`);
    if (pg.length >= 100) throw new Error(`a conversa da issue #${i.number} chegou a 100 comentários durante a leitura; abra-a no GitHub`);
    return pg;
  });
  const nomeDaMarca = (m) => [...AGENTES, INTEGRADOR].find((a) => a.marca === m)?.nome ?? 'sem agente';

  const pendencias = [];
  for (const i of (lista ?? []).filter((x) => x.state === 'open' && ['pergunta', 'bloqueio', 'alerta'].includes(tipoDaIssue(x.title)))) {
    const coms = await comentariosDe(i);
    const conversa = coms.erro ? { erro: coms.erro } : coms
      .map((c) => ({ quem: quemFalou(c.user?.login, c.body), quando: c.created_at, texto: c.body }))
      .filter((c) => c.quem);
    const ultima = Array.isArray(conversa) ? conversa.at(-1) : null;
    pendencias.push({
      tipo: tipoDaIssue(i.title), numero: i.number,
      titulo: i.title.replace(/^Robô:\s*/, '').replace(/\s*\[(raia \d|integrador)\]\s*$/, ''),
      agente: nomeDaMarca(marcaDoTitulo(i.title)), quando: i.created_at, corpo: i.body,
      conversa, aguardando: Array.isArray(conversa) ? (!ultima || ultima.quem === 'robo') : null,
    });
  }
  // Turno que devia estar rodando e não rodou: alerta, não "parado".
  for (const a of agentes) {
    if (a.naoRodou) pendencias.push({ tipo: 'alerta', titulo: `${a.nome} não rodou: ${a.naoRodou.nome} das ${a.naoRodou.hora}`, agente: a.nome, quando: new Date(a.naoRodou.ini).toISOString(), corpo: 'A janela do turno abriu e não há foto nova no espelho. O turno não começou ou parou no início. Confira a tarefa agendada desta conta.', conversa: [], aguardando: true });
  }
  for (const a of agentes) {
    if (!a.pr) continue;
    // PR verde que só o dono funde: merge automático desligado.
    if (a.pr.pronto && mergeAutomatico === false) {
      pendencias.push({ tipo: 'aprovar', numero: a.pr.numero, titulo: a.pr.titulo, agente: a.nome, quando: a.pr.atualizado, agenteId: a.id });
    }
    // O que o PR diz que o dono faz à mão aparece sempre, ligado ou desligado.
    for (const x of a.pr.aComMao ?? []) pendencias.push({ tipo: 'producao', titulo: x, agente: `${a.nome}, PR #${a.pr.numero}` });
  }
  for (const f of filaDono ?? []) pendencias.push({ tipo: 'producao', titulo: f, agente: 'você faz à mão' });

  // Comandos: os 20 mais recentes. Comentários só dos ABERTOS: um fechado já é "concluído", e ler
  // os comentários de todo o histórico fazia a carga crescer sem teto (revisor, 3º ciclo).
  const comandos = [];
  const doDono = (lista ?? []).filter((x) => tipoDaIssue(x.title) === 'comando').sort((x, y) => y.number - x.number).slice(0, 20);
  for (const i of doDono) {
    const coms = i.state === 'closed' ? [] : await comentariosDe(i);
    const doRobo = coms.erro ? [] : coms.filter((c) => quemFalou(c.user?.login, c.body) === 'robo');
    comandos.push({
      numero: i.number, agente: nomeDaMarca(marcaDoTitulo(i.title)), texto: i.body, quando: i.created_at,
      // Comentários ilegíveis não são "aguardando" (regra 1): o robô pode ter respondido.
      estado: i.state === 'closed' ? 'concluido' : coms.erro ? 'semleitura' : doRobo.some((c) => c.body.startsWith('[robô] entendi')) ? 'entendido' : 'aguardando',
      resposta: doRobo.at(-1)?.body.replace(/^\[robô\]\s*/, '') ?? null,
      erro: coms.erro ?? null,
    });
  }

  const plano = await seguro(async () => {
    const [tp, ta] = await Promise.all([gh.arquivo(PLANO), gh.arquivo(FASE_A)]);
    if (tp == null || ta == null) throw new Error('arquivo do plano não encontrado na main');
    return montarFases(itensDoPlano(tp), itensFaseA(ta), reservas.filter((r) => r.estado === 'em-curso'), AGENTES);
  });
  if (plano.erro) erros.push(`Plano: ${plano.erro}`);
  else for (const f of plano) for (const i of f.itens) {
    if (i.estado === 'naodeclarada') erros.push(`Plano: a etapa ${i.id} não tem a linha "Situação:" em ${FASE_A}; a situação dela não é adivinhada`);
  }

  return {
    agora: new Date(agora).toISOString(),
    pausa,
    roboLeComandos: ROBO_LE_COMANDOS, roboGravaAcao: ROBO_GRAVA_ACAO,
    mergeAutomatico, filaDono,
    agentes, pendencias,
    comandos: lista ? comandos : { erro: issues.erro },
    plano: plano.erro ? { erro: plano.erro } : plano,
    erros,
  };
}

// Fila do dono: os itens "- [ ]" com as linhas de continuação (recuadas) juntas — o QUADRO real
// quebra cada item em várias linhas, e ler só a 1ª cortava a instrução no meio da frase.
export function filaDoDono(quadro) {
  const sec = /## Fila do dono[^\n]*\n([\s\S]*?)(?=\n## |$)/.exec(quadro)?.[1] ?? '';
  const itens = [];
  let atual = null;
  for (const l of sec.split('\n')) {
    if (/^- \[ \]/.test(l)) { atual = l.replace(/^- \[ \]\s*/, '').trim(); itens.push(atual); }
    else if (/^- /.test(l) || !l.trim() || /^\S/.test(l)) atual = null;
    else if (atual !== null) itens[itens.length - 1] = `${itens.at(-1)} ${l.trim()}`;
  }
  return itens;
}

async function montarAgente(gh, a, { reservas, branches, agora, fontes, raiasAtivas, pausado, bloqueios }) {
  // Sem raia = integrador, que roda na conta da raia ativa.
  const ativa = a.raia == null || raiasAtivas.includes(a.raia);
  const ag = { id: a.id, nome: a.nome, raia: a.raia ?? null, agenda: a.agenda, ativa, semLeitura: [] };
  if (!fontes.issues) ag.semLeitura.push('tarefa');
  if (!fontes.branches) ag.semLeitura.push('branch e commits');

  // Batimento e ação: a última foto no espelho.
  const foto = await seguro(() => gh.get(`commits/${encodeURIComponent(a.espelho)}`));
  let instanteFoto = null;
  if (foto.erro && (foto.status === 404 || foto.status === 422)) {
    // Espelho que ainda não existe (raia que nunca rodou): sem foto.
    ag.batimento = null; ag.vivo = false; ag.acao = null;
  } else if (foto.erro) {
    ag.erroBatimento = foto.erro; ag.vivo = null; ag.acao = null;
  } else {
    instanteFoto = Date.parse(foto.commit.committer.date);
    ag.batimento = minutosDesde(foto.commit.committer.date, agora);
    ag.vivo = ag.batimento < VIVO_MIN;
    ag.acao = ag.vivo ? acaoDaFoto(foto.commit.message) : null;
  }

  // Não rodou: a janela de um TURNO abriu há mais de 15 min e NENHUMA foto saiu desde que ela
  // abriu. Foto dentro da janela e depois silêncio é turno que rodou e terminou (hora-limite em
  // S+4h20, "sem item possível"): a 1ª versão olhava só "foto velha" e acusava isso todo dia nos
  // 25 min finais da janela (revisor, 2º ciclo). A rede e o integrador ficam de fora: só
  // fotografam quando há o que fechar (dava 2 alarmes falsos por noite com os dados reais).
  const j = janelaAtual(a.agenda, agora);
  if (ativa && !pausado && j && /^Turno/.test(j.nome) && ag.vivo === false && agora - j.ini > VIVO_MIN * 60e3
      && (instanteFoto === null || instanteFoto < j.ini)) ag.naoRodou = j;

  // Branch de trabalho ativa: a mais recente que casa com o padrão da raia. A data no nome é
  // AAAA-MM-DD, então a ordem por código de caractere é a ordem do tempo; o comparador explícito
  // é o mesmo do sort() padrão (o Sonar, regra S2871, recusa o sort sem comparador).
  const porCodigo = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  ag.branch = Array.isArray(branches) ? branches.filter((b) => a.branch.test(b)).sort(porCodigo).at(-1) ?? null : null;

  // Últimos commits da branch (só a 1ª página: é o que a tela mostra).
  if (ag.branch) {
    const cs = await seguro(() => gh.get(`commits?sha=${encodeURIComponent(ag.branch)}&per_page=6`));
    if (cs.erro) ag.semLeitura.push('commits');
    ag.commits = cs.erro ? { erro: cs.erro } : cs
      .filter((c) => !/^Merge /.test(c.commit.message))
      .slice(0, 5)
      .map((c) => ({ sha: c.sha.slice(0, 7), msg: c.commit.message.split('\n')[0], min: minutosDesde(c.commit.committer.date, agora) }));
  } else ag.commits = [];

  // Reserva em curso do agente, mais nova, e as fatias dela. Os commits que importam são os feitos
  // DEPOIS que a reserva abriu (`since`): quase sempre 1 página. Ler 5 páginas por agente a cada
  // minuto custava ~3.000 chamadas/h por aba e estourava a cota do token (revisor, 2º ciclo). Sem
  // branch (PR integrado, branch apagada), as fatias feitas estão na main: lê a main, senão a
  // reserva aparecia "0/N feitas" até o 1º push do turno seguinte.
  const r = reservas.filter((x) => x.marca === a.marca && x.estado === 'em-curso').sort((x, y) => y.numero - x.numero)[0];
  if (r) {
    const ref = ag.branch ?? 'main';
    const cs = await seguro(async () => {
      const t = [];
      for (let p = 1; p <= 5; p++) {
        const pg = await gh.get(`commits?sha=${encodeURIComponent(ref)}&since=${encodeURIComponent(r.criada)}&per_page=100&page=${p}`);
        t.push(...pg);
        if (pg.length < 100) break;
      }
      return t;
    });
    if (cs.erro) ag.semLeitura.push('fatias');
    ag.reserva = {
      numero: r.numero,
      item: /—\s*(.+?)\s*\[(raia \d|integrador)\]\s*$/.exec(r.titulo)?.[1] ?? r.titulo,
      fatias: cs.erro ? { erro: cs.erro } : fatiasDaReserva(r.corpo, r.numero, cs),
    };
  } else ag.reserva = null;

  // PR aberto da branch, consultado pela branch DESTE repositório (`head=<dono>:<branch>`): PR de
  // fork nem vem na resposta. A lista geral de PRs abertos era de qualquer um — mais de 500 PRs de
  // fork batiam no teto de `todas()` e apagavam o PR de todos os agentes (revisores, 6º ciclo).
  const prs = ag.branch ? await seguro(() => gh.get(`pulls?state=open&head=${encodeURIComponent(`${DONO}:${ag.branch}`)}`)) : [];
  if (prs.erro) ag.semLeitura.push('PR');
  const pr = Array.isArray(prs) ? prs.find((p) => p.head.ref === ag.branch && p.head.repo?.full_name === p.base.repo?.full_name) : null;
  if (pr) {
    const det = await seguro(() => gh.get(`pulls/${pr.number}`));
    // A mesma avaliação do botão (regras.mjs): CI pelo nome no head, vereditos, head revisado, main.
    // Bloqueios ilegíveis (issues falharam) vão como null: a regra recusa dizendo "sem leitura",
    // nunca "1 bloqueio" inventado (regra 1; revisor de fidelidade, 6º ciclo).
    const av = det.erro ? det : await seguro(() => avaliarMerge(gh, { pr: det, bloqueiosAbertos: bloqueios }));
    const checks = av.erro ? { erro: av.erro } : av.checkRuns.map((c) => ({
      nome: c.name, estado: c.status !== 'completed' ? 'rodando' : c.conclusion === 'success' ? 'ok' : (c.conclusion === 'skipped' || c.conclusion === 'neutral') ? 'pulado' : 'falhou',
    }));
    // Falha na leitura não pode virar "em andamento" calado.
    if (av.erro) ag.semLeitura.push('detalhe do PR');
    const avaliacao = av.erro ? { ok: false, motivos: ['sem leitura do detalhe do PR'] } : av;
    const st = { state: av.erro ? null : av.statusCombinado };
    ag.pr = {
      numero: pr.number, titulo: pr.title, head: pr.head.sha, atualizado: pr.updated_at,
      mergeable: det.erro ? null : det.mergeable,
      checks, statusCombinado: st.state,
      pronto: avaliacao.ok, faltaParaMerge: avaliacao.motivos,
      aComMao: comMao(pr.body),
    };
  } else ag.pr = null;

  // Quadro da raia.
  if (a.quadro) {
    const q = await seguro(() => gh.arquivo(a.quadro, ag.branch ?? 'main'));
    ag.quadro = q?.erro ? { erro: q.erro } : q;
  }
  return ag;
}

// "O dono faz à mão" na descrição do PR: as linhas de lista daquela seção.
export function comMao(corpo) {
  const sec = /##[^\n]*(?:à mão|a mão)[^\n]*\n([\s\S]*?)(?=\n## |$)/i.exec(corpo ?? '')?.[1] ?? '';
  return sec.split('\n').filter((l) => /^\s*[-*] /.test(l)).map((l) => l.replace(/^\s*[-*]\s*(\[ \]\s*)?/, '').trim())
    .filter((x) => x && !/^nada/i.test(x));
}
