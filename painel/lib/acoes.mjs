// O que o painel escreve no GitHub. Tudo em nome do dono, com o token dele, e só destas três formas.

import { AGENTES, INTEGRADOR, REPO } from './config.mjs';

// Resposta a uma pergunta do robô: comentário na issue. Texto que comece com "[robô]" seria lido
// como do próprio robô (dono e robô usam o mesmo login; o prefixo é o que os separa) — recusado.
export async function responder(gh, { numero, texto }) {
  const t = String(texto ?? '').trim();
  if (!Number.isInteger(numero) || numero <= 0) throw new Error('Número da pergunta inválido');
  if (!t) throw new Error('Escreva a resposta antes de enviar');
  if (t.startsWith('[robô]')) throw new Error('A resposta não pode começar com "[robô]": o robô leria como dele');
  const issue = await gh.get(`issues/${numero}`);
  if (!/^Robô:/.test(issue.title) || /^Robô: trabalho/.test(issue.title)) throw new Error('Essa issue não é uma pergunta do robô');
  await gh.post(`issues/${numero}/comments`, { body: t });
  return { ok: true };
}

// Comando para um agente: issue "Dono: comando — <resumo> [raia N]". O /turno do agente lê no
// início do próximo turno.
export async function comandar(gh, { agente, texto }) {
  const t = String(texto ?? '').trim();
  const a = [...AGENTES, INTEGRADOR].find((x) => x.id === agente);
  if (!a) throw new Error('Agente desconhecido');
  if (!t) throw new Error('Escreva o comando antes de enviar');
  const resumo = t.replace(/\s+/g, ' ').slice(0, 60) + (t.length > 60 ? '…' : '');
  const issue = await gh.post('issues', { title: `Dono: comando — ${resumo} ${a.marca}`, body: t });
  return { ok: true, numero: issue.number };
}

// Merge pedido pelo dono no painel. Confere AGORA, no head atual: checks todos concluídos com
// sucesso (ou pulados), status combinado success, mergeable true. Funde com sha = head conferido:
// se alguém empurrar entre a conferência e o merge, o GitHub recusa com 409.
// Só PR de branch de trabalho de robô (os padrões de config.mjs), vinda DESTE repositório: o repo é
// público, e um fork pode abrir PR de uma branch com o mesmo nome (revisor, 03/12/2026).
const ehBranchDeRobo = (ref) => [...AGENTES, INTEGRADOR].some((a) => a.branch.test(ref));

export async function fazerMerge(gh, { numero, headVisto }) {
  if (!Number.isInteger(numero) || numero <= 0) throw new Error('Número do PR inválido');
  if (!headVisto) throw new Error('Falta o commit que você conferiu. Atualize a página');
  const pr = await gh.get(`pulls/${numero}`);
  if (pr.state !== 'open') throw new Error(`O PR #${numero} não está aberto`);
  if (pr.head.repo?.full_name !== REPO) throw new Error('O PR não vem deste repositório');
  if (!ehBranchDeRobo(pr.head.ref)) throw new Error('O painel só faz merge de PR de branch de trabalho dos robôs');
  if (headVisto !== pr.head.sha) throw new Error('O PR mudou desde que você abriu a página. Atualize e confira de novo');
  if (pr.mergeable !== true) throw new Error(pr.mergeable === false ? 'O PR tem conflito com a main' : 'O GitHub ainda está calculando se o PR pode entrar. Tente em alguns segundos');
  const runs = await gh.get(`commits/${pr.head.sha}/check-runs?per_page=100`);
  const ruins = runs.check_runs.filter((c) => c.status !== 'completed' || !['success', 'skipped', 'neutral'].includes(c.conclusion));
  if (!runs.check_runs.length) throw new Error('Nenhum check rodou neste commit');
  if (ruins.length) throw new Error(`Checks ainda não verdes: ${ruins.map((c) => c.name).join(', ')}`);
  const st = await gh.get(`commits/${pr.head.sha}/status`);
  if (st.state !== 'success') throw new Error(`Status combinado: ${st.state}`);
  const r = await gh.put(`pulls/${numero}/merge`, { merge_method: 'merge', sha: pr.head.sha });
  if (!r?.merged) throw new Error('O GitHub não confirmou o merge');
  return { ok: true, sha: r.sha };
}
