import { json, corpo, ip, SENHA, TOKEN } from './_comum.js';
import { senhaConfere, bloqueado, registrarErro, cookieDeSessao, espera } from '../lib/acesso.mjs';

export default async function entrar(req, res) {
  if (req.method !== 'POST') return json(res, 405, { erro: 'Use POST' });
  if (!SENHA() || !TOKEN()) return json(res, 500, { erro: 'Painel sem configuração: falta PAINEL_SENHA ou GITHUB_TOKEN nas variáveis da Vercel' });
  const quem = ip(req);
  if (bloqueado(quem)) return json(res, 429, { erro: 'Muitas tentativas. Espere 1 hora.' });
  const { senha } = await corpo(req);
  if (!senhaConfere(senha, SENHA())) {
    registrarErro(quem);
    await espera(1500);
    return json(res, 401, { erro: 'Senha errada' });
  }
  res.setHeader('set-cookie', cookieDeSessao(SENHA(), TOKEN()));
  return json(res, 200, { ok: true });
}
