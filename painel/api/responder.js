import { json, corpo, protegida } from './_comum.js';
import { responder } from '../lib/acoes.mjs';
export default protegida(async (req, res, gh) => {
  if (req.method !== 'POST') return json(res, 405, { erro: 'Use POST' });
  const b = await corpo(req);
  return json(res, 200, await responder(gh, { numero: Number(b.numero), texto: b.texto }));
});
