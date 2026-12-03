// A regra de "pronto para o merge", numa fonte só, usada pelo selo da tela (estado.mjs) e pelo
// botão de merge (acoes.mjs). Ela repete as caixas do passo 5.2 do `.claude/commands/fechamento-do-dia.md`:
//   - cada job de `.github/workflows/suites.yml` com success, PELO NOME, e o "SonarCloud Code Analysis";
//   - status combinado success;
//   - os dois revisores com "ACHADOS: n (CRÍTICO a, ALTO b, MÉDIO c, BAIXO d)" na descrição do PR,
//     sem CRÍTICO, ALTO nem MÉDIO e com no máximo 2 BAIXO SOMANDO os dois (critério do dono de
//     02/12/2026, passo 2.5). O fechamento deduplica antes de somar; o painel não sabe deduplicar e
//     soma sem deduplicar — erra para o lado seguro (recusa), nunca deixa passar 4 BAIXO;
//   - nenhuma issue "Robô: bloqueio —" aberta da raia, nem sem marca (sem marca vale para todas,
//     passo 2.7).
// Por que pelo nome: "todos os checks presentes estão verdes" passava com o Sonar ainda ausente
// (atrasado ou caído) — revisor, 3º ciclo do painel.

export const SONAR = 'SonarCloud Code Analysis';

// Os jobs de `suites.yml`, como o fechamento lista: chaves de 2 espaços logo abaixo de `jobs:`.
export function jobsDoSuites(texto) {
  const jobs = [];
  let dentro = false;
  for (const l of (texto ?? '').split('\n')) {
    if (/^jobs:\s*$/.test(l)) { dentro = true; continue; }
    if (dentro && /^\S/.test(l)) break;
    const m = dentro && /^ {2}([a-zA-Z0-9_-]+):\s*$/.exec(l);
    if (m) jobs.push(m[1]);
  }
  return jobs;
}

// Linhas "ACHADOS: …" da descrição do PR, com a contagem por severidade.
export function veredictosDosRevisores(corpo) {
  return [...(corpo ?? '').matchAll(/ACHADOS:\s*(\d+)\s*\(CRÍTICO\s*(\d+),\s*ALTO\s*(\d+),\s*MÉDIO\s*(\d+),\s*BAIXO\s*(\d+)\)/g)]
    .map((m) => ({ total: +m[1], critico: +m[2], alto: +m[3], medio: +m[4], baixo: +m[5] }));
}

// Devolve { ok, motivos[] }. Cada motivo é uma frase para o dono. Sem `exigidos` (suites.yml
// ilegível), nunca está pronto: não dá para conferir pelo nome.
export function prontoParaMerge({ checkRuns, statusCombinado, mergeable, corpo, bloqueiosAbertos, exigidos }) {
  const motivos = [];
  if (!Array.isArray(exigidos) || !exigidos.length) motivos.push('não consegui ler a lista de jobs do CI');
  else {
    for (const nome of [...exigidos, SONAR]) {
      const c = (checkRuns ?? []).find((x) => x.name === nome);
      if (!c) motivos.push(`${nome}: ainda não apareceu`);
      else if (c.status !== 'completed') motivos.push(`${nome}: rodando`);
      else if (c.conclusion !== 'success') motivos.push(`${nome}: ${c.conclusion}`);
    }
  }
  if (statusCombinado !== 'success') motivos.push(`status combinado: ${statusCombinado ?? 'sem leitura'}`);
  if (mergeable !== true) motivos.push(mergeable === false ? 'conflito com a main' : 'o GitHub ainda calcula se pode entrar');
  // O veredito é o das DUAS ÚLTIMAS linhas "ACHADOS:" — o ciclo mais recente. O integrador, ao
  // revisar um head novo, acrescenta as linhas dele ao fim da descrição (integrador.md, passo 5);
  // somar as antigas recusaria por BAIXO de um head que nem existe mais.
  // Teto conhecido: o passo 2.4 do fechamento deixa um 3º revisor descartar por escrito um achado
  // falso, e a saída literal com "MÉDIO 1" fica no PR. O painel não lê esse descarte e recusa (erra
  // para o lado seguro); o merge desse PR fica com o robô (merge automático) ou com uma revisão nova.
  const v = veredictosDosRevisores(corpo).slice(-2);
  if (v.length < 2) motivos.push('a descrição não traz o veredito dos dois revisores');
  else if (v.some((x) => x.critico || x.alto || x.medio)) motivos.push('revisor com achado CRÍTICO, ALTO ou MÉDIO (se um 3º revisor o descartou, o painel não lê o descarte: o merge fica com o robô)');
  else if (v.reduce((t, x) => t + x.baixo, 0) > 2) motivos.push('mais de 2 achados BAIXO somando os revisores');
  if (bloqueiosAbertos == null) motivos.push('sem leitura das issues: não dá para afirmar que não há bloqueio');
  else if (bloqueiosAbertos > 0) motivos.push(`${bloqueiosAbertos} bloqueio(s) aberto(s) da raia`);
  return { ok: motivos.length === 0, motivos };
}

// ---- O head atual é o que os revisores viram, e a main não andou desde então ----
// Por quê (revisor de segurança, 4º ciclo do painel, ALTO e MÉDIO): o veredito mora na descrição
// do PR e não muda quando o head muda. Sem estas duas conferências, um head novo — o integrador
// atualizando a branch às 04:00, um push depois da revisão — com CI verde ficava "pronto" e o botão
// fundia código que ninguém revisou; e, fundido o PR de uma raia, o da outra continuava "pronto"
// sem ter rodado junto com ela. O fechamento confere o mesmo no merge (head == /tmp/robo-revisado
// e main == /tmp/robo-main-revisada, passo 5.3); aqui o painel lê o SHA da linha "Revisado:".

// Depois da revisão, o fechamento só pode commitar o quadro (o compartilhado ou o da raia).
const QUADRO = /^\.claude\/robo\/(raias\/\d\/)?QUADRO\.md$/;

// A ÚLTIMA linha "Revisado: <sha>" da descrição (a do ciclo que passou), ou null.
export function shaRevisado(corpo) {
  const m = [...(corpo ?? '').matchAll(/^Revisado:\s*`?([0-9a-f]{7,40})`?\s*$/gm)];
  return m.length ? m.at(-1)[1] : null;
}

// Devolve { checkRuns, statusCombinado, ok, motivos } — tudo lido no head do PR, inclusive a lista
// de jobs (um PR que muda suites.yml é julgado pelos jobs que ELE define). Erro de leitura sobe:
// quem chama decide (a tela mostra "sem leitura"; o botão recusa).
export async function avaliarMerge(gh, { pr, bloqueiosAbertos }) {
  const head = pr.head.sha;
  const [runs, st, suites, base] = await Promise.all([
    gh.get(`commits/${head}/check-runs?per_page=100`),
    gh.get(`commits/${head}/status`),
    gh.arquivo('.github/workflows/suites.yml', head),
    gh.get(`compare/main...${head}`),
  ]);
  const r = prontoParaMerge({
    checkRuns: runs.check_runs, statusCombinado: st.state, mergeable: pr.mergeable,
    corpo: pr.body, bloqueiosAbertos, exigidos: jobsDoSuites(suites),
  });
  const rev = shaRevisado(pr.body);
  if (!rev) r.motivos.push('a descrição não traz a linha "Revisado: <sha>"');
  else if (!head.startsWith(rev)) {
    let cmp = null;
    try { cmp = await gh.get(`compare/${rev}...${head}`); } catch (e) { if (e.status !== 404) throw e; }
    // `files` ausente ou vazio (o GitHub omite em diff grande) não é "só o quadro": recusa.
    // Com `?? []`, every() de lista vazia dava true (revisor de segurança, 5º ciclo, MÉDIO).
    const soQuadro = cmp && (cmp.status === 'identical' || (cmp.status === 'ahead'
      && Array.isArray(cmp.files) && cmp.files.length > 0 && cmp.files.every((f) => QUADRO.test(f.filename) && (!f.previous_filename || QUADRO.test(f.previous_filename)))));
    if (!soQuadro) r.motivos.push(`o head mudou depois da revisão (revisado ${rev.slice(0, 7)}, head ${head.slice(0, 7)}): precisa de nova revisão`);
  }
  if (base.behind_by > 0) r.motivos.push(`a main andou ${base.behind_by} commit(s) depois deste head: o integrador (04:00) ou a rede da raia atualiza, revisa e registra no PR`);
  r.ok = r.motivos.length === 0;
  return { checkRuns: runs.check_runs, statusCombinado: st.state, ...r };
}
