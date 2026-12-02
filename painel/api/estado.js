import { json, protegida } from './_comum.js';
import { montarEstado } from '../lib/estado.mjs';
export default protegida(async (req, res, gh) => json(res, 200, await montarEstado(gh)));
