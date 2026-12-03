import { json } from './_comum.js';
export default function sair(req, res) {
  res.setHeader('set-cookie', 'painel=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
  return json(res, 200, { ok: true });
}
