// Vista CAMINHO: o plano de execução.
import { lerPlano } from './ler-plano.mjs';
import { cena, mesa, cabVista, esc } from './motor.mjs';

const CURTO = {
  '0.1': 'Estudo de infraestrutura', '0.2': 'Backup provisório', '0.3': 'Teste de restauração', '0.4': 'n8n mínimo privilégio',
  '0.5': 'Extração a N1', '0.6': 'Proteção do main', '0.7': 'Contrato de dados c/ IA', '0.8': 'RIPD', '0.9': 'Três ambientes',
  '0.10': 'Anonimização', '0.11': 'Specs × registro', '0.12': 'Infra de produção', '0.13': 'Decisões do score',
  '1.A1': 'Bases AR e AP', '1.A2': 'Aging × balanço', '1.A3': 'Tela das bases', '1.A4': 'OFX conciliado',
  '1.A5': 'Linha com endereço', '1.A6': 'Regressão no corpus', '1.A7': 'Aceite do book', '1.A8': 'Perímetro do grupo',
  '1.A9': 'CNAB e razão', '1.A10': 'Novo × reapresentado', '1.B1': 'Código primeiro', '1.B2': 'IA revisora',
  '1.B3': 'Registrato/SCR', '1.B4': 'SPED de referência', '1.B5': 'Cruzamento externo', '1.B6': 'Proveniência',
  '1.B7': 'Autorização do cliente', '1.C1': 'Séries macro BCB', '1.C2': 'Focus e juros PJ', '1.C3': 'CVM, IBGE, CAGED',
  '1.C4': 'Painel de frescor', '1.C5': 'Fontes setoriais', '1.D1': 'Agente × motor', '1.D2': 'Memória central',
  '1.D3': 'Orquestração', '1.D4': 'Supervisor', '1.D5': 'Auditor', '1.D6': 'Réguas versionadas',
  '1.D7': 'Fila de decisão', '1.D8': '2+ provedores de IA', '1.D9': 'Custo por agente', '1.D10': 'Observabilidade',
  '1.E1': 'Conferidor', '1.E2': 'Dívida', '1.E3': 'Caixa', '1.E4': 'Mercado', '1.E5': 'Medição dos agentes',
  '1.F1': 'Papel Técnico', '1.F2': 'Segundo revisor', '1.F3': 'Limite de ressalvas', '1.F4': 'Botão Conferência',
  '1.F5': 'Organização + RLS', '1.F6': 'Versões aprovadas', '1.G1': 'Envio pelo cliente', '1.G2': 'Cliente sem agentes',
  '1.H1': 'Decisões jurídicas', '1.H2': 'Dados da empresa', '1.H3': 'Processos', '1.H4': 'Notícias', '1.H5': 'O dossiê',
  '1.I1': 'Excel → página', '1.I2': 'Relatório em PDF', '1.I3': 'Relatório interno', '1.K1': 'Catálogo de fontes',
  '1.K2': 'Vetos do portão', '1.K3': 'Portão por agente', '1.K4': 'Propagação do score', '1.K5': 'Painel do score',
  '1.J1': 'Medição por mandato', '1.J2': 'Gabarito real',
  '2.1': 'Agente Captador', '2.2': 'Agente Risco', '2.3': 'Agente Estrategista', '2.4': 'Integrador pago', '2.5': 'Open Finance',
  '2.6': 'Agente Entregas', '2.7': 'Ajustes EBITDA e QoE', '2.8': 'Monitoramento', '2.9': 'Relatório periódico',
  '2.10': 'Autoaprimoramento A', '2.11': 'Chave liga/desliga', '2.12': 'Retenção em 3 camadas', '2.13': 'Benchmarks próprios',
  '2.14': 'Consultoria-cliente', '2.15': 'Cadeia de hashes', '2.16': 'Login em 2 etapas', '2.17': 'RIPD p/ novo cliente',
  '2.18': 'Portões do score F2', '2.19': 'Furos de portão',
  '3.1': 'Produção multi-cliente', '3.2': 'Recuperação trimestral', '3.3': 'Subir etapas a N2', '3.4': 'Gabarito semestral',
  '3.5': 'Segundo revisor sempre', '3.6': 'Preços e tetos', '3.7': 'Técnico ≠ Sócio', '3.8': 'Calibrar o score', '3.9': 'Bloqueio em degraus',
  '4.1': 'Autoaprimoramento B', '4.2': 'Certificado e procuração', '4.3': 'Registradoras', '4.4': 'Banco dedicado', '4.5': 'Autosserviço',
};
const AJUSTE = {
  '0.2': 'Cópia diária agendada desde 25/11 (versão enxuta). O critério "7 cópias seguidas" completa em 2/12 e ainda não foi conferido.',
  '0.3': 'Restauração do zero medida em 25/11 na versão enxuta. Falta o ambiente à parte do critério completo.',
  '1.K1': 'Base criada pela 0303, com 22 fontes. Falta toda fonte do piloto estar no catálogo.',
};
const faixa = (p, a, b) => Array.from({ length: b - a + 1 }, (_, k) => `${p}${a + k}`);
const PRIO = { A: ['0.2', '0.3', '1.K1', ...faixa('1.C', 1, 5), '1.H2', '1.H5'], B: [...faixa('1.A', 1, 10), '1.B3', '1.B4', '1.B6', '1.I1'], C: ['1.B5', '1.K2', '1.E2', '1.E3', '1.E4'] };

export function vistaCaminho(PLANO) {
  const { itens, trilhas, andamento } = lerPlano(PLANO);
  const por = Object.fromEntries(itens.map((i) => [i.id, i]));
  for (const [id, t] of Object.entries(AJUSTE)) { por[id].estado = 'corrigir'; por[id].ajuste = t; }
  const filhos = {};
  itens.forEach((i) => i.deps.forEach((d) => (filhos[d] = filhos[d] || []).push(i.id)));
  const G = {
    G0: itens.filter((i) => (i.fase === 0 && i.p1) || (i.fase === 1 && i.g0)).map((i) => i.id),
    G1: itens.filter((i) => i.fase === 1 && i.p1).map((i) => i.id),
    G2: itens.filter((i) => i.fase === 2 && i.p1).map((i) => i.id),
    G3: itens.filter((i) => i.fase === 3 && i.p1).map((i) => i.id),
  };
  const cont = (lista, e) => lista.filter((id) => !e || por[id].estado === e).length;

  // ---------- a corrente mais longa (Fases 0 e 1) ----------
  const f01 = itens.filter((i) => i.fase <= 1);
  const prof = {};
  const profundo = (id) => prof[id] ?? (prof[id] = 1 + Math.max(0, ...por[id].deps.filter((d) => por[d] && por[d].fase <= 1).map(profundo)));
  f01.forEach((i) => profundo(i.id));
  const maxProf = Math.max(...Object.values(prof));
  const cadeias = [];
  const subir = (id, acc) => { const ds = por[id].deps.filter((d) => por[d] && prof[d] === prof[id] - 1); if (!ds.length) cadeias.push([id, ...acc]); else ds.forEach((d) => subir(d, [id, ...acc])); };
  f01.filter((i) => prof[i.id] === maxProf).forEach((i) => subir(i.id, []));
  // a corrente que mais passa por itens P1 e G0
  // TRAVA: sem corrente nenhuma, a seção do caminho crítico sairia vazia com cara de pronta (regra 7).
  if (!cadeias.length) throw new Error('atlas: nenhuma corrente de dependência encontrada nas Fases 0 e 1; o formato do plano mudou?');
  const semLugar = f01.filter((i) => !i.onda).map((i) => i.id);
  if (semLugar.length) throw new Error(`atlas: itens das Fases 0 e 1 sem onda na seção 10 do plano: ${semLugar.join(', ')}`);
  cadeias.sort((a, b) => b.filter((x) => por[x].g0).length - a.filter((x) => por[x].g0).length);
  const critica = cadeias[0];

  // ---------- detalhes ----------
  const det = {};
  const NOME_TRILHA = Object.fromEntries([['0', 'Fase 0 · Fundação'], ...trilhas.map((t) => [t.id, `Trilha ${t.id} · ${t.nome}`]), ['2', 'Fase 2 · Restante da v1'], ['3', 'Fase 3 · Evolução operacional'], ['4', 'Fase 4 · Condicionada']]);
  const chip = (id) => por[id] ? `<button type="button" class="chip" data-det="caminho|${id}" title="${esc(por[id].titulo)}">${id} · ${esc(CURTO[id] || '')}</button>` : `<span class="chip estatico">${esc(id)}</span>`;
  const FASE = { feito: ['existe', 'feito'], corrigir: ['f3', 'existe · a corrigir'], desenvolver: ['cond', 'a desenvolver'] };
  for (const it of itens) {
    const gs = Object.entries(G).filter(([, l]) => l.includes(it.id)).map(([g]) => g);
    const and = andamento.filter((a) => new RegExp(`(^|[^\\d.A-K])${it.id.replace('.', '\\.')}(?![\\d])`).test(a.item));
    det[it.id] = {
      t: `${it.id} · ${it.titulo}`, k: `${NOME_TRILHA[it.trilha] || ''}${it.onda ? ' · onda ' + it.onda : ''}${it.prio ? ' · ' + it.prio : ''}${gs.length ? ' · exigido no ' + gs.join(', ') : ''}`,
      fase: FASE[it.estado],
      html: `<p>${esc(it.texto)}</p><dl>${it.condicao ? `<dt>Condição</dt><dd>${esc(it.condicao)}</dd>` : ''}<dt>Depende de</dt><dd>${it.deps.length || it.portoes.length ? `<div class="chips">${[...it.deps, ...it.portoes].map(chip).join('')}</div>` : 'nada: pode começar já'}${it.externo && it.fase !== 4 && it.externo.length < 60 && !/^\(/.test(it.externo) ? `<br><span style="color:var(--tinta2)">e de fora: ${esc(it.externo)}</span>` : ''}</dd><dt>Destrava</dt><dd>${(filhos[it.id] || []).length ? `<div class="chips">${filhos[it.id].map(chip).join('')}</div>` : 'nenhum item direto'}</dd>${it.papel ? `<dt>Quem faz</dt><dd>${esc(it.papel)}</dd>` : ''}<dt>Situação</dt><dd>${esc(it.situacao)}</dd>${it.ajuste ? `<dt>Atualizado pelo Andamento</dt><dd>${esc(it.ajuste)}</dd>` : ''}${it.pronto ? `<dt>Pronto quando</dt><dd>${esc(it.pronto)}</dd>` : ''}${and.length ? `<dt>Andamento</dt><dd>${and.map((a) => esc(`${a.data} · ${a.situacao}: ${a.evidencia}`.slice(0, 380))).join('<br><br>')}</dd>` : ''}</dl>`,
    };
  }
  const TXTG = {
    G0: 'Pronto para o primeiro mandato do piloto: todos os P1 da Fase 0 e os P1 da Fase 1 marcados G0. Conferência: sonda sem ausências, backup e restauração medidos, metas de produção medidas, contrato e RIPD assinados.',
    G1: 'Piloto concluído e medido: todos os P1 da Fase 1, um mandato real da Partners do envio à entrega com segundo revisor, as 6 medidas por mandato, os agentes medidos no gabarito, o dossiê entregue.',
    G2: 'Pronto para o primeiro cliente além da Partners: os P1 da Fase 2 e o primeiro cliente definido pelo dono (decisão A6, em aberto).',
    G3: 'Produção para vários clientes: os P1 da Fase 3, com perda de minutos e volta em até 4 h medidas num teste real, e os preços registrados.',
  };
  for (const [g, l] of Object.entries(G)) det[g] = { t: `Portão ${g}`, k: `exige ${l.length} itens · ${cont(l, 'feito')} feitos · ${cont(l, 'corrigir')} existem e precisam mudar`, html: `<p>${TXTG[g]}</p><dl><dt>Os itens</dt><dd><div class="chips">${l.map(chip).join('')}</div></dd></dl>` };

  // ---------- régua das fases ----------
  const r = cena();
  const fases = [0, 1, 2, 3, 4].map((f) => ({ f, l: itens.filter((i) => i.fase === f) }));
  const W0 = 520, X0 = 60, GW = 56;
  const blocos = [
    { f: 0, x: X0, y: 60, w: W0, h: 104, nome: 'Fundação', g: 'G0' },
    { f: 1, x: X0, y: 176, w: W0, h: 120, nome: 'Piloto com a Oria Partners', g: 'G1' },
    { f: 2, x: X0 + W0 + GW + 40, y: 120, w: 240, h: 130, nome: 'Restante da v1', g: 'G2' },
    { f: 3, x: X0 + W0 + GW + 40 + 240 + GW, y: 130, w: 170, h: 110, nome: 'Operação', g: 'G3' },
    { f: 4, x: X0 + W0 + GW + 40 + 240 + GW + 170 + GW, y: 140, w: 170, h: 90, nome: 'Condicionada', g: null },
  ];
  for (const b of blocos) {
    const l = fases[b.f].l, n = l.length, fe = l.filter((i) => i.estado === 'feito').length, co = l.filter((i) => i.estado === 'corrigir').length;
    const id = 'fase' + b.f;
    r.bruto(`<g class="nd t-${b.f === 4 ? 'cond' : 'neutro'}" data-id="${id}" tabindex="0" role="button" aria-label="Fase ${b.f}, ${n} itens"><rect class="cx" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12"/>
      <text class="zt" x="${b.x + 16}" y="${b.y + 22}">FASE ${b.f}${b.w < 200 ? ' · ' + n + ' ITENS' : ''}</text><text class="rot big" x="${b.x + 16}" y="${b.y + 46}">${esc(b.nome)}</text>
      ${b.w >= 200 ? `<text x="${b.x + b.w - 16}" y="${b.y + 46}" text-anchor="end" style="font:500 30px var(--f-doc);fill:var(--m-tx)">${n}</text>` : ''}
      ${b.h > 80 && b.f !== 4 ? `<rect x="${b.x + 16}" y="${b.y + b.h - 24}" width="${b.w - 32}" height="6" rx="3" fill="var(--m-zborda)"/><rect x="${b.x + 16}" y="${b.y + b.h - 24}" width="${(b.w - 32) * fe / n}" height="6" fill="var(--m-ok)"/><rect x="${b.x + 16 + (b.w - 32) * fe / n}" y="${b.y + b.h - 24}" width="${(b.w - 32) * co / n}" height="6" fill="var(--m-al)"/><text class="sub" x="${b.x + 16}" y="${b.y + b.h - 32}">${b.w >= 300 ? `${fe} feito${fe === 1 ? '' : 's'} · ${co} existem e mudam · ${n - fe - co} a construir` : b.w >= 200 ? `${fe} feitos · ${co} mudam · ${n - fe - co} novos` : `${co} muda${co === 1 ? '' : 'm'} · ${n - fe - co} novos`}</text>` : ''}</g>`);
    r.nos[id] = b;
    det[id] = { t: `Fase ${b.f} · ${b.nome}`, k: `${n} itens`, html: `<dl><dt>Itens</dt><dd><div class="chips">${l.map((i) => chip(i.id)).join('')}</div></dd></dl>` };
  }
  const diamante = (g, x, y) => { r.bruto(`<g class="nd t-portao" data-id="${g}" tabindex="0" role="button" aria-label="Portão ${g}"><rect class="cx" x="${x - 17}" y="${y - 17}" width="34" height="34" rx="5" transform="rotate(45 ${x} ${y})"/><text class="rot" x="${x}" y="${y + 5}" text-anchor="middle" style="font:600 12px var(--f-dado)">${g}</text></g>`); r.nos[g] = { x: x - 20, y: y - 20, w: 40, h: 40 }; };
  const gx = X0 + W0 + 32;
  diamante('G0', gx, 112); diamante('G1', gx, 236);
  r.aresta('rg0', 'fase0', 'G0', `M${X0 + W0} 112 H${gx - 26}`, 'n');
  r.aresta('rg1', 'fase1', 'G1', `M${X0 + W0} 236 H${gx - 26}`, 'n');
  r.aresta('rg12', 'G1', 'fase2', `M${gx + 24} 236 C ${gx + 40} 236, ${blocos[2].x - 20} 200, ${blocos[2].x - 2} 200`, 'n');
  r.aresta('rg02', 'G0', 'fase2', `M${gx + 24} 112 C ${gx + 40} 112, ${blocos[2].x - 20} 170, ${blocos[2].x - 2} 170`, 'k');
  const g2x = blocos[2].x + blocos[2].w + GW / 2, g3x = blocos[3].x + blocos[3].w + GW / 2;
  diamante('G2', g2x, 185); diamante('G3', g3x, 185);
  r.aresta('rg2a', 'fase2', 'G2', `M${blocos[2].x + blocos[2].w} 185 H${g2x - 26}`, 'n');
  r.aresta('rg2b', 'G2', 'fase3', `M${g2x + 26} 185 H${blocos[3].x - 2}`, 'n');
  r.aresta('rg3a', 'fase3', 'G3', `M${blocos[3].x + blocos[3].w} 185 H${g3x - 26}`, 'n');
  r.aresta('rg3b', 'G3', 'fase4', `M${g3x + 26} 185 H${blocos[4].x - 2}`, 'k');
  r.texto(X0, 40, 'A Fase 0 e a Fase 1 andam juntas · sem calendário (decisão K2): só sequência e critério de pronto · barra: verde feito, âmbar existe e muda', 'nota');
  // você está aqui
  r.bruto(`<g pointer-events="none"><circle cx="${X0 + 40}" cy="330" r="6" fill="var(--m-ac)"/><circle cx="${X0 + 40}" cy="330" r="12" fill="none" stroke="var(--m-ac)" opacity=".5"><animate attributeName="r" values="8;18;8" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0;.6" dur="2.4s" repeatCount="indefinite"/></circle>
    <text class="nota-a" x="${X0 + 60}" y="334">agora: Prioridade A, fontes públicas grátis · próxima fonte: CVM, com o recorte a rever com o dono</text></g>`);
  r.texto(blocos[2].x, 290, `G0 exige ${G.G0.length} itens · ${cont(G.G0, 'feito')} feitos`, 'num-m');
  const svgRegua = r.svg(1400, 360, 'As cinco fases do plano, com o tamanho de cada uma, quanto já existe, e os portões G0 a G3 entre elas.');

  // ---------- mapa de trilhas × ondas ----------
  const m = cena();
  const W = 176, H = 30, GAP = 7, PASSO = 196, LX = 210, TOPO = 56;
  const lanes = [{ id: '0', a: 'Fase 0', b: 'Fundação' }, ...trilhas.map((t) => ({ id: t.id, a: t.id, b: { A: 'Book confiável', B: 'Extração e cruzamento', C: 'Dados de mercado', D: 'Base dos agentes', E: 'Agentes de análise', F: 'Aprovação e isolamento', G: 'Portal do cliente', H: 'Processos e notícias', I: 'Entregáveis', K: 'Score do dado externo', J: 'Medição e gabarito' }[t.id] }))];
  for (let o = 1; o <= 6; o++) m.texto(LX + (o - 1) * PASSO, 34, `ONDA ${o}`, 'zt');
  let y = TOPO; const pos = {};
  lanes.forEach((lane, li) => {
    const daLane = f01.filter((i) => i.trilha === lane.id);
    let maxS = 1;
    for (let o = 1; o <= 6; o++) { const l = daLane.filter((i) => i.onda === o); l.forEach((it, k) => { pos[it.id] = { x: LX + (o - 1) * PASSO, y: y + 12 + k * (H + GAP) }; }); maxS = Math.max(maxS, l.length); }
    const h = 24 + maxS * (H + GAP) - GAP;
    m.zona(20, y, 1380 - 20, h, '', li % 2 ? 'trac' : '');
    m.texto(40, y + 30, lane.a, 'titulo-m'); m.texto(40, y + 48, lane.b, 'nota');
    y += h + 8;
  });
  const ALT = y + 12;
  const tipo = { feito: 'ok', corrigir: 'humano', desenvolver: 'neutro' };
  // arestas (escondidas até o clique); a corrente crítica aparece sempre
  const naCritica = new Set(critica.slice(1).map((id, k) => critica[k] + '>' + id));
  for (const it of f01) for (const d of it.deps) if (pos[d]) {
    const a = pos[d], b = pos[it.id], x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, dx = Math.max(26, (x2 - x1) * .5);
    const crit = naCritica.has(d + '>' + it.id);
    m.aresta(`d-${d}-${it.id}`, d, it.id, `M${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2 - 3} ${y2}`, crit ? 'ac' : 'n');
  }
  for (const it of f01) {
    const p = pos[it.id];
    m.bruto(`<g class="nd t-${tipo[it.estado]}${critica.includes(it.id) ? ' crit' : ''}" data-id="${it.id}" tabindex="0" role="button" aria-label="${esc(it.id + ' ' + it.titulo)}"><rect class="cx" x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="15"/>${it.p1 ? `<circle cx="${p.x + 13}" cy="${p.y + H / 2}" r="3.5" fill="var(--m-tx)"/>` : `<circle cx="${p.x + 13}" cy="${p.y + H / 2}" r="3.5" fill="none" stroke="var(--m-tx2)"/>`}<text class="pid" x="${p.x + 24}" y="${p.y + 19}">${it.id}</text><text class="pnm" x="${p.x + 24 + (it.id.length > 3 ? 36 : 28)}" y="${p.y + 19}">${esc(CURTO[it.id])}</text></g>`);
    m.nos[it.id] = { x: p.x, y: p.y, w: W, h: H };
  }
  const svgMapa = m.svg(1400, ALT, `As ${f01.length} tarefas das Fases 0 e 1 por trilha e onda de dependência. A corrente mais longa, de ${critica.length} elos, está marcada.`);
  // ligações da corrente crítica sempre visíveis
  const passosMapa = [
    { t: 'Fase 0: a fundação', x: 'Infraestrutura, backup, segurança e contrato com a IA. Os P1 daqui são exigidos antes do primeiro mandato real.', nos: f01.filter((i) => i.fase === 0).map((i) => i.id) },
    { t: 'Prioridade A, em curso', x: 'O que a Oria faz sozinha, com dado grátis: cópia de segurança, base comum e as fontes públicas de mercado e da empresa.', nos: PRIO.A },
    { t: 'Prioridade B: o book confiável', x: 'Bases volumosas, aging, OFX, a linha com endereço, regressão no corpus real, Registrato, SPED e o Excel ligado à página.', nos: PRIO.B },
    { t: 'Prioridade C: conferir e analisar', x: 'O cruzamento com a fonte externa, os vetos do portão no banco e o motor de dívida, caixa de 13 semanas e juro × mercado.', nos: PRIO.C },
    { t: 'Os agentes nascem do estudo', x: 'A orquestração (1.D3) espera o estudo de infraestrutura (0.1). Supervisor, Auditor e os quatro especialistas do piloto vêm em cadeia depois dela.', nos: ['0.1', ...f01.filter((i) => i.trilha === 'D' || i.trilha === 'E').map((i) => i.id)] },
    { t: `A corrente mais longa: ${critica.length} elos`, x: critica.map((id) => CURTO[id]).join(' → ') + '. Nenhum elo pode começar antes do anterior.', nos: critica, arestas: critica.slice(1).map((id, k) => `d-${critica[k]}-${id}`) },
    { t: `O que o G0 exige: ${G.G0.length} itens`, x: `Antes do primeiro mandato real. ${cont(G.G0, 'feito')} feitos, ${cont(G.G0, 'corrigir')} existem e precisam mudar, ${G.G0.length - cont(G.G0, 'feito') - cont(G.G0, 'corrigir')} ainda não existem.`, nos: G.G0, arestas: [] },
  ];

  // ---------- fases 2 a 4 em colunas ----------
  const col = (f, titulo, g) => `<div class="colf"><div class="colf-c"><span class="olho">Fase ${f}</span><h3>${titulo}</h3>${g ? `<button type="button" class="chip" data-det="caminho|${g}">portão ${g}: ${G[g].length} itens</button>` : '<span class="olho" style="color:var(--risco)">cada item espera uma condição</span>'}</div>
    <div class="pilhas">${itens.filter((i) => i.fase === f).map((i) => `<button type="button" class="pilha e-${i.estado}" data-det="caminho|${i.id}"><span class="pb${i.p1 ? ' p1' : ''}"></span><code>${i.id}</code>${esc(CURTO[i.id])}</button>`).join('')}</div></div>`;

  const corrente = critica.map((id, k) => `<button type="button" class="elo e-${por[id].estado}" data-det="caminho|${id}"><code>${id}</code><span>${esc(CURTO[id])}</span></button>${k < critica.length - 1 ? '<i class="seta-elo" aria-hidden="true"></i>' : ''}`).join('');

  const legenda = `<span><i class="ok" style="border-radius:999px"></i>feito</span><span><i class="hu" style="border-radius:999px"></i>existe, a corrigir</span><span><i style="border-radius:999px"></i>a construir</span><span>● P1, bloqueia o portão · ○ P2/P3</span><span><i class="ln" style="border-color:var(--m-ac)"></i>a corrente mais longa</span><span>clique para ver as ligações</span>`;

  const html = `
${cabVista('caminho', 'O caminho até o Oria pronto', `Os ${itens.length} itens do plano único, ligados pelas dependências que o próprio plano declara. Sem datas: só a ordem e o critério de pronto de cada um.`, false)}
${mesa('regua', svgRegua, '', 'clique numa fase ou num portão')}
<section class="corrente-b"><div><span class="olho">O caminho crítico</span><h3>A corrente mais longa até o piloto tem ${critica.length} elos</h3><p>Calculada pelas dependências do plano: cada elo só começa quando o anterior fecha. ${critica.includes('1.G1') ? 'O cruzamento com a fonte externa depende do portal do cliente, porque o Registrato chega pelas mãos do cliente.' : ''}</p></div><div class="elos">${corrente}</div></section>
<div class="cab"><div><h2>As Fases 0 e 1, trilha por trilha</h2><p>Cada linha é uma trilha; cada coluna, uma onda: um item só entra numa onda quando tudo de que ele depende está numa onda anterior.</p></div><div class="acoes"><button type="button" class="bt pri" data-tour="caminho"><span class="tri"></span>Passo a passo</button><button type="button" class="bt" data-tudo>Ver tudo</button></div></div>
${mesa('caminho', svgMapa, legenda, '')}
<div class="cab"><div><h2>Depois do piloto</h2><p>As Fases 2, 3 e 4. A barra à esquerda de cada item marca os P1, que bloqueiam o portão.</p></div></div>
<div class="colunas">${col(2, 'Restante da v1', 'G2')}${col(3, 'Evolução operacional', 'G3')}${col(4, 'Arquitetura final', null)}</div>`;

  return { html, detalhes: { caminho: det, regua: det }, passos: { caminho: passosMapa }, numeros: { itens: itens.length, g0: G.G0.length, elos: critica.length } };
}

export const CSS_CAMINHO = `
.pid{ font:500 10px var(--f-dado); fill:var(--m-tx2) !important } .pnm{ font:500 12.5px var(--f-corpo) }
.mesa[data-cena="caminho"] .ed{ opacity:0 } .mesa[data-cena="caminho"] .ed.e-ac{ opacity:.95; stroke-width:2.2 }
.mesa[data-cena="caminho"] svg.foco .ed.on{ opacity:1 }
.crit .cx{ stroke:var(--m-ac) !important; stroke-width:2 !important }
.corrente-b{ display:grid; gap:16px; background:var(--folha); border:1px solid var(--linha); border-radius:18px; padding:22px 24px }
.corrente-b h3{ margin:4px 0 0; font:500 26px/1.15 var(--f-doc) } .corrente-b p{ margin:6px 0 0; color:var(--tinta2); max-width:80ch }
.elos{ display:flex; flex-wrap:wrap; align-items:center; gap:8px }
.elo{ display:grid; gap:2px; text-align:left; font:600 14px var(--f-corpo); color:var(--tinta); background:var(--papel); border:1.5px solid var(--linha); border-radius:12px; padding:10px 14px; cursor:pointer; min-width:0 }
.elo code{ font:500 11px var(--f-dado); color:var(--tinta2) }
.elo.e-feito{ border-color:var(--ok) } .elo.e-corrigir{ border-color:var(--alerta) } .elo:hover{ border-color:var(--acento) }
.seta-elo{ width:22px; height:2px; background:var(--acento); position:relative } .seta-elo::after{ content:""; position:absolute; right:-1px; top:-4px; border-left:7px solid var(--acento); border-top:5px solid transparent; border-bottom:5px solid transparent }
.colunas{ display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr)); gap:16px }
.colf{ background:var(--folha); border:1px solid var(--linha); border-radius:16px; padding:18px; display:grid; gap:14px; align-content:start; min-width:0 }
.colf-c{ display:grid; gap:6px } .colf h3{ margin:0; font:500 22px var(--f-doc) }
.pilhas{ display:grid; gap:6px }
.pilha{ display:grid; grid-template-columns:4px 40px 1fr; gap:10px; align-items:center; text-align:left; font:500 14px var(--f-corpo); color:var(--tinta); background:var(--papel); border:1px solid var(--linha); border-radius:10px; padding:8px 10px 8px 0; cursor:pointer; overflow:hidden; min-width:0 }
.pilha:hover{ border-color:var(--acento) } .pilha code{ color:var(--tinta2); font-size:11.5px }
.pilha .pb{ height:100%; min-height:22px; background:transparent } .pilha .pb.p1{ background:var(--tinta) }
.pilha.e-corrigir{ border-left-color:var(--alerta) } .pilha.e-feito{ border-color:var(--ok) }
`;
