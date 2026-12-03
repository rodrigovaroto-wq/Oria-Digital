// Cliente mínimo do GitHub. O token fica SÓ aqui, no servidor: o navegador nunca o vê. `fetch` é
// injetável para os testes rodarem contra um GitHub falso, sem rede.

import { REPO } from './config.mjs';

export class ErroGitHub extends Error {
  constructor(caminho, status, corpo) {
    super(`GitHub respondeu ${status} em ${caminho}${corpo ? `: ${String(corpo).slice(0, 160)}` : ''}`);
    this.status = status;
  }
}

export function criarGitHub({ token, fetch: f = globalThis.fetch, base = 'https://api.github.com' }) {
  if (!token) throw new Error('GITHUB_TOKEN não configurado na Vercel');
  async function chamar(metodo, caminho, corpo) {
    const url = caminho.startsWith('http') ? caminho : `${base}/${caminho.replace(/^\//, '')}`;
    const r = await f(url, {
      method: metodo,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'painel-oria',
        ...(corpo ? { 'content-type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const texto = await r.text();
    if (!r.ok) {
      let msg = texto;
      try { msg = JSON.parse(texto).message ?? texto; } catch {}
      throw new ErroGitHub(caminho, r.status, msg);
    }
    return texto ? JSON.parse(texto) : null;
  }
  const repo = (c) => `repos/${REPO}/${c}`;
  return {
    get: (c) => chamar('GET', repo(c)),
    post: (c, b) => chamar('POST', repo(c), b),
    put: (c, b) => chamar('PUT', repo(c), b),
    // Lê um arquivo de texto de uma ref. 404 vira null (arquivo ou branch que não existe é dado,
    // não erro); qualquer outro erro sobe.
    async arquivo(caminho, ref = 'main') {
      try {
        const j = await chamar('GET', repo(`contents/${caminho.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`));
        return Buffer.from(j.content, 'base64').toString('utf8');
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    // Issues e PRs abertos vêm paginados de 100 em 100: a 1ª versão das raias perdeu a branch do
    // robô por ler só a página 1 de 134 branches.
    async todas(c, max = 5) {
      const saida = [];
      for (let p = 1; p <= max; p++) {
        const sep = c.includes('?') ? '&' : '?';
        const pg = await chamar('GET', repo(`${c}${sep}per_page=100&page=${p}`));
        saida.push(...pg);
        if (pg.length < 100) return saida;
      }
      // Bateu no teto com a última página cheia: a lista está incompleta. Devolver o que veio a
      // tornaria "completa" em silêncio — no repo público, ~500 issues de estranhos empurravam um
      // bloqueio do robô para fora e o botão fundia (revisor de segurança, 5º ciclo, MÉDIO).
      throw new Error(`mais de ${max * 100} itens em ${c.split('?')[0]}: lista incompleta, não dá para afirmar o que falta`);
    },
  };
}
