// Prova que o verificar-robo.mjs não nasceu vazio (regra 2): os arquivos reais passam, e cada
// tipo de divergência plantada numa CÓPIA em memória é acusada. Roda com
// `node --test .claude/robo/verificar-robo.test.mjs`.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificar, lerReais, modosDoScript, passosDe } from './verificar-robo.mjs';
import { AGENTES } from '../../painel/lib/config.mjs';

const reais = lerReais();
const com = (k, de, para) => {
  assert.ok(reais[k].includes(de), `o arranjo do teste sumiu de ${k}: ${de}`);
  return { ...reais, [k]: reais[k].replace(de, para) };
};

test('os arquivos reais batem', () => {
  assert.deepEqual(verificar(reais, AGENTES), []);
});

test('o leitor do script acha os modos (sem isso todo modo citado "passaria" por vazio)', () => {
  const m = modosDoScript(reais.script);
  for (const x of ['pausa', 'fila', 'testes', 'ocupados', 'relatorio', 'reservas', 'colisao', 'data']) assert.ok(m.has(x), x);
});

test('modo citado que não existe no script é acusado', () => {
  const e = verificar(com('turno', 'checkpoint.sh <sel> pausa', 'checkpoint.sh <sel> pausar'), AGENTES);
  assert.ok(e.some((x) => /turno\.md: cita o modo "pausar"/.test(x)), e.join('\n'));
  const e2 = verificar(com('script', '  ocupados)', '  ocupado)'), AGENTES);
  assert.ok(e2.some((x) => /modo "ocupados"/.test(x)), 'modo renomeado no script e não na prosa');
  const e3 = verificar(com('turno', 'checkpoint.sh <branch> testes', 'checkpoint.sh <branch> teste'), AGENTES);
  assert.ok(e3.some((x) => /modo "teste"/.test(x)), 'seletor <branch> também é conferido');
});

test('"passo N.M" que não existe é acusado, no próprio arquivo e no outro', () => {
  assert.ok(passosDe(reais.turno).has('4.2'));
  const e = verificar(com('fechamento', '(`/turno` passo 4.2)', '(`/turno` passo 4.9)'), AGENTES);
  assert.ok(e.some((x) => /"passo 4\.9" \(do \.claude\/commands\/turno\.md\)/.test(x)), e.join('\n'));
  const e2 = verificar(com('turno', 'siga o passo 3.3', 'siga o passo 3.8'), AGENTES);
  assert.ok(e2.some((x) => /"passo 3\.8"/.test(x)), e2.join('\n'));
});

test('horário mudado num lugar só é acusado em cada um dos quatro', () => {
  const casos = [
    ['prompts', 'Turno A 10:10 · Turno B 15:20', 'Turno A 10:15 · Turno B 15:20', /PROMPTS-DAS-TAREFAS.*raia 2/],
    ['ficha', '| 2 | 10:10 | 15:20 | 20:40 |', '| 2 | 10:10 | 15:20 | 20:45 |', /robo-em-turnos.*raia 2/],
    ['turno', '| 2 | 10:10 | 14:30 |', '| 2 | 10:10 | 14:40 |', /turno\.md, raia 2/],
    ['fechamento', '| 2 | 15:20 | 19:30 |', '| 2 | 15:20 | 19:40 |', /fechamento-do-dia\.md, raia 2/],
  ];
  for (const [k, de, para, re] of casos) {
    const e = verificar(com(k, de, para), AGENTES);
    assert.ok(e.some((x) => re.test(x)), `${k}: ${e.join('\n') || 'nada acusado'}`);
  }
  // E o painel mudado sozinho diverge de todos.
  const painel = AGENTES.map((a) => (a.raia === '2' ? { ...a, agenda: [['Turno A', '10:20'], ...a.agenda.slice(1)] } : a));
  assert.ok(verificar(reais, painel).length >= 3);
});
