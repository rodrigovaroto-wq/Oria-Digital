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
  const v = veredictosDosRevisores(corpo);
  if (v.length < 2) motivos.push('a descrição não traz o veredito dos dois revisores');
  else if (v.some((x) => x.critico || x.alto || x.medio)) motivos.push('revisor com achado CRÍTICO, ALTO ou MÉDIO');
  else if (v.reduce((t, x) => t + x.baixo, 0) > 2) motivos.push('mais de 2 achados BAIXO somando os revisores');
  if (bloqueiosAbertos > 0) motivos.push(`${bloqueiosAbertos} bloqueio(s) aberto(s) da raia`);
  return { ok: motivos.length === 0, motivos };
}
