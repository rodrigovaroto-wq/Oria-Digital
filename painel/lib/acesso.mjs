// Senha, sessão e limite de tentativas.
//
// Sessão: cookie "painel=<expira>.<assinatura>", HttpOnly, Secure, SameSite=Strict, 30 dias. A
// chave da assinatura deriva da senha e do token: trocar qualquer um dos dois derruba todas as
// sessões abertas, sem variável extra para guardar.
//
// Limite de tentativas: 5 senhas erradas por IP em 1 h, e 1,5 s de espera em toda senha errada.
// TETO CONHECIDO: a contagem mora na memória de cada instância da Vercel, que pode haver mais de
// uma e reinicia sozinha. Contra força bruta distribuída, a defesa real é a senha ter pelo menos
// 8 caracteres. Para subir esse teto, guardar a contagem num banco (Supabase/KV).

import { createHmac, timingSafeEqual, createHash } from 'node:crypto';

const TRINTA_DIAS = 30 * 24 * 3600 * 1000;
const JANELA = 3600 * 1000;
const MAX_ERROS = 5;
const tentativas = new Map(); // ip -> [instantes de erro]

const chave = (senha, token) => createHash('sha256').update(`painel|${senha}|${token}`).digest();
const assinar = (exp, senha, token) => createHmac('sha256', chave(senha, token)).update(String(exp)).digest('base64url');

export function senhaConfere(dada, senha) {
  if (typeof dada !== 'string' || !senha) return false;
  const a = createHash('sha256').update(dada).digest();
  const b = createHash('sha256').update(senha).digest();
  return timingSafeEqual(a, b);
}

export function bloqueado(ip, agora = Date.now()) {
  const l = (tentativas.get(ip) ?? []).filter((t) => agora - t < JANELA);
  tentativas.set(ip, l);
  return l.length >= MAX_ERROS;
}

export function registrarErro(ip, agora = Date.now()) {
  const l = (tentativas.get(ip) ?? []).filter((t) => agora - t < JANELA);
  l.push(agora);
  tentativas.set(ip, l);
}

export function zerarTentativas() { tentativas.clear(); }

export function cookieDeSessao(senha, token, agora = Date.now()) {
  const exp = agora + TRINTA_DIAS;
  return `painel=${exp}.${assinar(exp, senha, token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TRINTA_DIAS / 1000}`;
}

export function sessaoValida(cookieHeader, senha, token, agora = Date.now()) {
  if (!senha || !token) return false;
  const v = /(?:^|;\s*)painel=([^;]+)/.exec(cookieHeader ?? '')?.[1];
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < agora) return false;
  const esperado = assinar(exp, senha, token);
  const a = Buffer.from(sig), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
