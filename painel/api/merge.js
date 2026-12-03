// Merge pede a senha de novo, além da sessão: é a ação mais forte do painel.
import { json, corpo, protegida, ip, SENHA } from './_comum.js';
import { fazerMerge } from '../lib/acoes.mjs';
import { senhaConfere, bloqueado, registrarErro, espera } from '../lib/acesso.mjs';
export default protegida(async (req, res, gh) => {
  if (req.method !== 'POST') return json(res, 405, { erro: 'Use POST' });
  const quem = ip(req);
  if (bloqueado(quem)) return json(res, 429, { erro: 'Muitas tentativas. Espere 1 hora.' });
  const b = await corpo(req);
  if (!senhaConfere(b.senha, SENHA())) { registrarErro(quem); await espera(1500); return json(res, 401, { erro: 'Senha errada' }); }
  return json(res, 200, await fazerMerge(gh, { numero: Number(b.numero), headVisto: b.head }));
});
