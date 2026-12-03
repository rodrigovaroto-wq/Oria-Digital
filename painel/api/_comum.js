// Comum às rotas: lê o corpo JSON, confere a sessão e responde JSON. Nada aqui devolve o token.
import { criarGitHub } from '../lib/github.mjs';
import { sessaoValida } from '../lib/acesso.mjs';

export const SENHA = () => process.env.PAINEL_SENHA ?? '';
export const TOKEN = () => process.env.GITHUB_TOKEN ?? '';

export function json(res, status, dados) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(dados));
}

export async function corpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let t = '';
  for await (const p of req) t += p;
  try { return t ? JSON.parse(t) : {}; } catch { return {}; }
}

export const ip = (req) => String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '?').split(',')[0].trim();

// Rota protegida: sem sessão válida → 401; sem configuração na Vercel → 500 com o que falta.
export function protegida(fn) {
  return async (req, res) => {
    if (!SENHA() || !TOKEN()) return json(res, 500, { erro: 'Painel sem configuração: falta PAINEL_SENHA ou GITHUB_TOKEN nas variáveis da Vercel' });
    if (!sessaoValida(req.headers.cookie, SENHA(), TOKEN())) return json(res, 401, { erro: 'Entre com a senha' });
    try {
      return await fn(req, res, criarGitHub({ token: TOKEN() }));
    } catch (e) {
      return json(res, 400, { erro: e.message });
    }
  };
}
