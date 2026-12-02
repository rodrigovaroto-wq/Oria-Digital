// Vista DESTINO: o Oria com o plano inteiro entregue.
import { cena, mesa, cabVista, esc, curvaH } from './motor.mjs';

const dl = (p) => '<dl>' + p.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('') + '</dl>';
const FASE = { existe: ['existe', 'já existe e evolui'], piloto: ['piloto', 'piloto · Fase 1'], f0: ['piloto', 'fundação · Fase 0'], v1: ['v1', 'v1 · Fase 2'], f3: ['f3', 'Fase 3'], cond: ['cond', 'condicionado · Fase 4'] };
const SELO = { existe: ['e', 'EXISTE'], piloto: ['p', 'PILOTO'], f0: ['p', 'FASE 0'], v1: ['v', 'V1'], f3: ['f', 'FASE 3'], cond: ['c', 'CONDICIONADO'] };

export function vistaDestino() {
  const det = {};
  const D = (id, t, k, fase, html) => { det[id] = { t, k, fase: FASE[fase], html }; };

  // ================= o ciclo =================
  const c = cena();
  const CX = 980, CY = 345, R = 200;
  c.zona(24, 110, 206, 352, 'ENTRADA');
  const fontes = [
    ['portal', 'Portal do cliente', 'piloto', 'Link seguro por mandato; login em duas etapas antes do primeiro cliente além da Partners. O cliente envia e acompanha; não opera.', '1.G1 · 2.16'],
    ['docs', 'Documentos e Kit', 'piloto', 'Upload em lote, o Kit do mandato, e o Registrato/SCR obrigatório: o cliente baixa no gov.br e envia.', '1.B3'],
    ['bases', 'Bases volumosas', 'piloto', 'AR, AP, razão e CNAB de milhões de linhas, lidos em fluxo, com o mapeamento de colunas confirmado na tela.', '1.A1–1.A3 · 1.A9'],
    ['openf', 'Open Finance', 'v1', 'Extratos por integradora regulada (Res. Conjunta 21/2026). O upload manual continua sempre disponível.', '2.5'],
    ['cert', 'Certificado digital', 'cond', 'e-CAC, NF-e e FGTS pela procuração do cliente, com custódia segura. Só depois de política de segurança e parecer jurídico.', '4.2'],
    ['regis', 'Registradoras', 'cond', 'Recebíveis já cedidos (CERC, B3, Núclea). Até existir, não é exibido como prova.', '4.3'],
  ];
  fontes.forEach(([id, t, f, txt, ids], i) => {
    const y = 148 + i * 50;
    c.no(id, 40, y, 174, 40, t, '', f === 'cond' ? 'cond' : f === 'v1' ? 'v1' : 'neutro');
    c.aresta(`a-${id}`, id, 'captador', curvaH(214, y + 20, 268, 345), f === 'cond' ? 'k' : 'n');
    D(id, t, `Entrada · ${ids}`, f, `<p>${txt}</p>`);
  });
  c.no('externas', 270, 150, 170, 56, 'Fontes externas', 'públicas · empresa · pagas');
  c.no('captador', 270, 290, 170, 110, 'Captador', 'documento + fora', 'ia', { grande: true });
  c.aresta('a-ext', 'externas', 'captador', 'M355 206 V288', 'n');
  c.bruto(`<g class="nd t-portao" data-id="portao" tabindex="0" role="button" aria-label="Portão do dado externo"><rect class="cx" x="${520 - 28}" y="${345 - 28}" width="56" height="56" rx="8" transform="rotate(45 520 345)"/><text class="rot" x="520" y="${345 + 64}" text-anchor="middle">Portão</text><text class="sub" x="520" y="${345 + 80}" text-anchor="middle">do dado externo</text></g>`);
  c.nos.portao = { x: 480, y: 305, w: 80, h: 80 };
  c.aresta('a-cap-portao', 'captador', 'portao', 'M440 345 H478', 'n');
  c.no('cruz', 590, 317, 160, 56, 'Cruzamento', 'extração × externo', 'ok');
  c.aresta('a-portao-cruz', 'portao', 'cruz', 'M562 345 H588', 'n');
  c.no('pend', 590, 430, 160, 44, 'Pendências de dados', '', 'humano');
  c.aresta('a-cruz-pend', 'cruz', 'pend', 'M670 373 V428', 'k');
  // núcleo
  c.linha(`M${CX + R} ${CY} A ${R} ${R} 0 1 1 ${CX + R - 0.01} ${CY - 0.5}`, 'guia anel');
  c.circulo('super', CX, CY, 74, 'Supervisor', 'orquestra', 'ia', { grande: true });
  c.aresta('a-cruz-super', 'cruz', 'super', `M750 345 H${CX - 76}`, 'n', '1ª rodada independente', 822, 336);
  c.no('memoria', CX - 85, 216, 170, 36, 'Memória central', '', 'neutro', { centro: true });
  c.no('motor', CX - 85, 438, 170, 36, 'Motor determinístico', '', 'neutro', { centro: true });
  c.aresta('a-mem', 'memoria', 'super', `M${CX} 252 V${CY - 76}`, 'k');
  c.aresta('a-mot', 'motor', 'super', `M${CX} 438 V${CY + 76}`, 'k');
  const esp = [
    ['conf', 'Conferidor', -150, 'piloto', 'Contábil e fiscal: BP, DRE, ECD, conciliações. Dá o veredito do cruzamento: divergência, resolvido pela régua de baixo impacto, humano ou sugestão.', '1.E1'],
    ['divida', 'Dívida', -115, 'piloto', 'Mapa da dívida, covenants calculados a partir dos contratos e índices do motor, capacidade de pagamento, cruzamento com o Registrato.', '1.E2'],
    ['caixa', 'Caixa', -65, 'piloto', 'Liquidez, giro e o fluxo de 13 semanas em fórmula, a partir do OFX e do aging; calendário × permanente.', '1.E3'],
    ['mercado', 'Mercado', -30, 'piloto', 'Cada contrato com a taxa de mercado ao lado e a fonte; despesa contra setor e região.', '1.E4'],
    ['risco', 'Risco', 50, 'v1', 'Processos, protestos, bureaus e dívida ativa, antes da crise. Dado opinativo só passa aqui, rotulado como opinião.', '2.2'],
    ['estrat', 'Estrategista', 90, 'v1', 'Cortes, renegociação e propostas simuladas aos credores (carência, desconto, dinheiro novo) em fórmula; o humano decide.', '2.3'],
    ['entregas', 'Entregas', 130, 'v1', 'Monta modelo, dossiê e apresentação, com a prova de cada número.', '2.6'],
  ];
  esp.forEach(([id, t, ang, f, txt, ids]) => {
    const a = ang * Math.PI / 180, x = CX + R * Math.cos(a), y = CY + R * Math.sin(a);
    const x1 = CX + 78 * Math.cos(a), y1 = CY + 78 * Math.sin(a), x2 = CX + (R - 22) * Math.cos(a), y2 = CY + (R - 22) * Math.sin(a);
    c.aresta(`s-${id}`, 'super', id, `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`, 'spk');
    c.no(id, Math.round(x - 64), Math.round(y - 20), 128, 40, t, '', f === 'v1' ? 'v1' : 'ia', { centro: true, raio: 20 });
    D(id, t, `Especialista · ${ids}`, f, `<p>${txt}</p>${dl([['Como todo agente', 'vê dados e evidências por permissão, nunca as conclusões dos outros na 1ª rodada; cita o número do motor e a evidência; não guarda memória própria; tem o próprio portão do dado externo.']])}`);
  });
  c.texto(CX - 150, CY - R + 22, 'PILOTO', 'zt', 'middle');
  c.texto(CX, CY + R + 46, 'V1', 'zt', 'middle');
  // saída
  c.no('auditor', 1220, 317, 160, 56, 'Auditor', 'revisa sem recalcular', 'ok');
  c.aresta('a-super-aud', 'super', 'auditor', `M${CX + 76} ${CY} H1218`, 'n', 'consolida', 1110, 336);
  c.no('decisao', 1220, 470, 160, 56, 'Decisão humana', 'fila · 2º revisor', 'humano');
  c.aresta('a-aud-dec', 'auditor', 'decisao', 'M1300 373 V468', 'n', '3 falhas → dossiê', 1300, 424);
  const ent = [['excel', 'Excel → página', 1220, 'piloto'], ['pdf', 'Relatório em PDF', 1050, 'piloto'], ['dossie', 'Dossiê', 880, 'piloto'], ['credores', 'Credores', 710, 'v1']];
  c.linha('M1300 526 V610 H785', 'guia');
  c.aresta('a-dec-ent', 'decisao', 'excel', 'M1300 526 V658', 'ok');
  ent.forEach(([id, t, x, f]) => { c.no(id, x, 660, 160, 50, t, '', f === 'v1' ? 'v1' : 'ok', { centro: true }); if (id !== 'excel') c.aresta(`a-e-${id}`, 'decisao', id, `M${x + 80} 610 V658`, 'ok'); });
  c.texto(1050, 742, 'o cliente vê o diagnóstico, a fonte de cada número e a aprovação, nunca os agentes', 'nota', 'middle');
  // acompanhamento e laço
  c.no('monit', 470, 660, 190, 50, 'Monitoramento', 'agenda por contrato', 'v1');
  c.aresta('a-ent-mon', 'credores', 'monit', 'M708 685 H662', 'n');
  c.aresta('a-laco', 'monit', 'captador', 'M470 685 H355 V402', 'ac', 'novas evidências reabrem a análise', 300, 560);
  c.no('medicao', 40, 660, 190, 50, 'Medição por mandato', 'dias · horas · custo · R$', 'neutro');
  c.no('autoap', 1100, 40, 200, 50, 'Autoaprimoramento', 'propõe · o Técnico decide', 'v1');
  c.aresta('a-autoap', 'memoria', 'autoap', `M${CX} 216 V65 H1098`, 'k', 'lê o histórico', 1040, 58);
  c.texto(40, 60, 'O CICLO DO MANDATO', 'zt');
  c.texto(40, 86, 'A IA interpreta, o motor calcula, o humano decide.', 'titulo-m');
  const svgCiclo = c.svg(1400, 770, 'O ciclo do mandato no Oria ideal: a entrada passa pelo Captador, pelo portão do dado externo e pelo cruzamento; o Supervisor distribui aos sete especialistas; o Auditor revisa; o humano decide; a entrega sai; o monitoramento reabre a análise.');

  D('externas', 'Fontes externas', 'Captador · 1.C1–1.C5 · 1.H2–1.H4 · 2.4', 'piloto', `${dl([['Públicas, agendadas', 'BCB, Focus, CVM, IBGE, CAGED e setoriais, com data da última atualização e alerta quando vencem'], ['Da empresa, sob demanda', 'Receita e quadro de sócios, sanções, PGFN, SPED, Registrato, processos e notícias'], ['Pagas (v1)', 'processos, protestos e bureaus por integrador, com teto de custo por mandato'], ['A regra', 'fonte que falhou aparece como "falhou", nunca como vazia']])}`);
  D('captador', 'Captador', 'Agente · funções no piloto, agente formal na v1 (2.1)', 'piloto', `<p>Lê os documentos e busca os dados de fora.</p>${dl([['Código primeiro', 'leitores determinísticos para SPED, OFX, XML e planilha; a IA só onde o código falha (1.B1)'], ['IA revisora', 'confere toda extração de PDF e imagem; o estruturado é conferido em SQL (1.B2)'], ['Endereço', 'toda linha com documento, página e linha; valor sem trecho literal abre pendência (1.A5)'], ['Proveniência', 'fonte, data de coleta, autorização e versão do diagnóstico em cada dado (1.B6, 1.B7)']])}`);
  D('portao', 'Portão do dado externo', 'Espec. 15 · 1.K1–1.K3 · 3.8–3.9', 'piloto', `<p>Todo dado captado fora do cliente passa pelo portão do agente que vai usá-lo.</p>${dl([['Vetos', 'origem não declarada, validade, custódia do documento oficial, prazo crítico, "nada consta" sem execução, base legal por destino'], ['Pisos', 'mínimos por dimensão; no piloto já bloqueiam'], ['Score', 'ponderado, com cobertura; em sombra no piloto, bloqueando em degraus na Fase 3'], ['Resultado', 'APROVADO segue sozinho · REVISÃO: qualquer analista libera, com justificativa · REPROVADO não entra']])}`);
  D('cruz', 'Cruzamento', 'Conferidor · 1.B5 · 1.E1', 'piloto', `<p>Extração × captação externa. O externo é a referência de maior peso, e <b>os dois valores ficam guardados</b>.</p>${dl([['Veredito', 'divergência · resolvido pela régua de baixo impacto · humano · sugestões'], ['Efeito', 'divergência relevante vira achado do diagnóstico']])}`);
  D('pend', 'Pendências de dados', 'existe hoje', 'existe', `<p>Lacuna declarada com motivo e efeito. Só as etapas que dependem do dado ausente aguardam; o resto segue.</p>`);
  D('super', 'Supervisor / Orquestrador', 'Agente · 1.D3 · 1.D4', 'piloto', `${dl([['Distribui', '1ª rodada independente: cada especialista vê dados e evidências, nunca as conclusões dos outros'], ['Consolida', 'cruza as conclusões sem inventar consenso; toda divergência é notificada ao analista'], ['Debate', 'sem limite fixo de rodadas; decide sozinho só baixo impacto (menos de 1% da linha e de 0,5% do EBITDA ou da dívida)'], ['Portão', 'sem pesos próprios: só repassa o dado APROVADO no portão do agente de destino']])}`);
  D('memoria', 'Memória central', '1.D2', 'piloto', `<p>Por organização e mandato. Nenhum agente guarda memória própria por empresa: consulta a base central por permissão. Agente de um mandato não lê outro.</p>`);
  D('motor', 'Motor determinístico', 'existe hoje · 1.D1', 'existe', `<p>SQL e fórmulas: o único lugar que calcula. O agente interpreta e cita o número do motor; agente que devolve número próprio é recusado.</p>`);
  D('auditor', 'Auditor Independente', 'Agente · 1.D5', 'piloto', `<p>O motor recalcula; o Auditor revisa a execução das IAs, as evidências, as fontes e a coerência, sem recalcular.</p>${dl([['Falha', 'até 3 tentativas automáticas: reextrair, reler, pedir dado, reinterpretar'], ['Depois', 'resumo e dossiê ao analista'], ['Amostra', 'confere todo uso no portão, mais 5% dos aprovados e os que passaram com até 5 pontos de folga']])}`);
  D('decisao', 'Decisão humana', '1.D7 · 1.F2 · 1.F3 · 1.F4', 'piloto', `${dl([['Fila', 'campos estruturados, justificativa obrigatória e evidência; prazo por gravidade: crítico 1, alto 2, médio 5 dias úteis, depois o Sócio'], ['Gravidade', 'réguas versionadas; o agente só sobe o nível, nunca desce'], ['Aprovação', 'o que vai para fora tem segundo revisor (no piloto, analista da Partners); até 3 ressalvas altas, acima disso só o Sócio'], ['Conferência', 'por documento: recebido → extraído → cruzado → conferido, com quem, quando e qual versão']])}`);
  D('excel', 'Excel em fórmula', '1.I1', 'piloto', `<p>O modelo vivo em fórmula, com <b>cada número ligado ao documento e à página</b> de origem, ou à fonte externa.</p>`);
  D('pdf', 'Relatório em PDF', '1.I2', 'piloto', `<p>Autoria Oria Digital, com a seção de limitações relevantes. Revisado pelo segundo revisor antes de sair.</p>`);
  D('dossie', 'Dossiê de processos e notícias', '1.H5', 'piloto', `<p>Por empresa e pessoa vinculada, com o estado de cada fonte: encontrado, nada encontrado, falhou, não consultado. Processo achado só pelo nome é possível homônimo, nunca confirmado.</p>`);
  D('credores', 'Apresentação a credores', '2.3 · 2.6', 'v1', `<p>Quando o mandato pedir: propostas simuladas (carência, desconto, dinheiro novo), com a prova de cada número. O humano decide.</p>`);
  D('monit', 'Monitoramento', '2.8 · 2.9', 'v1', `<p>Agenda por contrato, para pós-reestruturação e carteiras de credores: caixa, dívida, covenants, Registrato, processos, protestos, notícias e mercado.</p>${dl([['Relatório periódico', 'mensal, indicadores × plano, revisado antes de ir ao cliente'], ['Alertas', 'só no portal interno; o analista decide se avisa o cliente'], ['Laço', 'novas evidências reabrem a análise; o diagnóstico aprovado é preservado e versionado (1.F6)']])}`);
  D('medicao', 'Medição por mandato', '1.J1', 'piloto', `<p>A prova do "dias, não meses": dias, horas de analista, custo de IA e de dados, erros por etapa e agente, achados em R$. É o que define preço e argumento comercial.</p>`);
  D('autoap', 'Autoaprimoramento', '2.10 · 4.1', 'v1', `<p>Lê o histórico de todos e propõe; quem decide é o Técnico. Fase A propõe só prompts e regras; a Fase B (código e migrations) só abre com o gatilho medido. O laço completo está logo abaixo.</p>`);

  const passos = [
    { t: 'Tudo começa na entrada', x: 'O cliente envia pelo portal; bases volumosas, Open Finance e, quando houver parecer, certificado e registradoras.', nos: [...fontes.map((f) => f[0]), 'captador'] },
    { t: 'O Captador lê e busca', x: 'Código primeiro, IA só onde o código falha, e uma IA revisora conferindo PDF e imagem. Ao mesmo tempo, busca os dados de fora.', nos: ['captador', 'externas'] },
    { t: 'Dado de fora passa por um portão', x: 'Vetos, pisos e score. Aprovado segue; em revisão, um analista libera com justificativa; reprovado não entra.', nos: ['captador', 'portao'] },
    { t: 'O cruzamento guarda os dois valores', x: 'O que o documento diz contra o que a fonte externa diz. A divergência relevante vira achado; a lacuna vira pendência com efeito.', nos: ['portao', 'cruz', 'pend'] },
    { t: 'Sete especialistas, cada um no seu', x: 'O Supervisor distribui uma 1ª rodada independente. Todos leem a memória central e citam números do motor; nenhum calcula por conta própria.', nos: ['cruz', 'super', 'memoria', 'motor', ...esp.map((e) => e[0])] },
    { t: 'O Auditor revisa a execução', x: 'O motor recalcula; o Auditor confere evidência, fonte e coerência. Três tentativas falhas viram resumo e dossiê para o analista.', nos: ['super', 'auditor'] },
    { t: 'O humano decide', x: 'Fila com prazo por gravidade. O que vai para fora passa por segundo revisor; acima de 3 ressalvas altas, só o Sócio.', nos: ['auditor', 'decisao'] },
    { t: 'A entrega carrega a prova', x: 'Excel com cada número ligado à página, PDF com limitações, dossiê e apresentação a credores. O cliente nunca vê os agentes.', nos: ['decisao', ...ent.map((e) => e[0])] },
    { t: 'O ciclo não termina na entrega', x: 'O monitoramento segue por contrato. Evidência nova reabre a análise, e o diagnóstico aprovado fica preservado.', nos: ['credores', 'monit', 'captador'], arestas: ['a-ent-mon', 'a-laco'] },
    { t: 'E o sistema aprende', x: 'O autoaprimoramento lê o histórico e propõe. Quem propõe nunca aprova, e cada mandato é medido.', nos: ['memoria', 'autoap', 'medicao'] },
  ];

  // ================= o laço de melhoria =================
  const L = cena();
  const LX = 470, LY = 290, LR = 200;
  L.linha(`M${LX + LR} ${LY} A ${LR} ${LR} 0 1 1 ${LX + LR - 0.01} ${LY - 0.5}`, 'guia anel');
  L.texto(LX, LY - 8, 'quem propõe', 'titulo-m', 'middle');
  L.texto(LX, LY + 20, 'nunca aprova', 'titulo-m', 'middle');
  const etapas = [
    ['propor', 'Propor', 'erros, furos de portão', -90, 'v1', '<p>A proposta nasce da rotina semanal (erros, correções, ressalvas), de um erro grave fora da rotina ou dos furos de portão: liberação humana sem alteração em mais de 95% dos casos vira alerta de calibração (2.19).</p><p><b>Fase A</b> (v1): só prompts e regras, em rascunho. <b>Fase B</b> (condicionada, 4.1): código e migrations, depois de ≥50 erros validados em ≥3 etapas e ≥60% das propostas aprovadas sem piora, mínimo de 10.</p>'],
    ['testar', 'Testar', 'ambiente descartável', -30, 'f0', '<p>Uma cópia por mudança, sem credencial de produção (0.9). Backtest com casos reais anonimizados, se o contrato permitir, e dados inventados (0.10).</p>'],
    ['gabarito', 'Gabarito oculto', 'mede sem ver', 30, 'piloto', '<p>30–50 páginas reais conferidas célula a célula, com parte oculta (1.J2), refeito a cada semestre (3.4). Melhora no conhecido e piora no oculto = rejeita. O agente não escreve no gabarito, nos testes nem nos portões.</p>'],
    ['aprovar', 'Aprovar', 'o Técnico decide', 90, 'piloto', '<p>Papel Técnico separado (1.F1, 3.7): quem propôs não aprova. Se mexe em número ou conclusão, também o Sócio. A proposta chega com antes e depois, regressões, custo, riscos e o plano de reversão.</p>'],
    ['publicar', 'Publicar', 'com chave', 150, 'v1', '<p>Chave liga/desliga por mudança; no banco, acrescenta primeiro e remove depois (2.11).</p><p>Mudança aditiva, que não mexe em número: publica para todos. Mexe em extração, cálculo, premissa ou banco: sombra → 1–2 clientes → todos, comparando os resultados a cada passo.</p>'],
    ['monitorar', 'Monitorar', 'e reverter', 210, 'v1', '<p>Erro grave desliga a chave e avisa no portal. Backup é só para desastre, não para desfazer mudança.</p>'],
  ];
  etapas.forEach(([id, t, s, ang, f, html], i) => {
    const a = ang * Math.PI / 180, x = LX + LR * Math.cos(a), y = LY + LR * Math.sin(a);
    L.no(id, Math.round(x - 82), Math.round(y - 28), 164, 56, t, s, f === 'v1' ? 'v1' : f === 'piloto' ? 'ok' : 'neutro', { centro: true, raio: 28 });
    const nx = etapas[(i + 1) % etapas.length][3] * Math.PI / 180;
    const meio = (a + (nx < a ? nx + 2 * Math.PI : nx)) / 2;
    const p1 = { x: LX + LR * Math.cos(a + 0.33), y: LY + LR * Math.sin(a + 0.33) }, p2 = { x: LX + LR * Math.cos(a + 0.72), y: LY + LR * Math.sin(a + 0.72) };
    L.aresta(`l-${id}`, id, etapas[(i + 1) % etapas.length][0], `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${LR} ${LR} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`, 'n');
    D(id, t, 'Melhoria contínua', f, html);
  });
  L.no('rejeitado', LX + 250, LY + 120, 150, 44, 'Rejeitado', 'volta aos testes', 'humano', { centro: true });
  L.aresta('l-rej', 'aprovar', 'rejeitado', `M${LX + 82} ${LY + LR} C ${LX + 200} ${LY + LR}, ${LX + 320} ${LY + 200}, ${LX + 325} ${LY + 166}`, 'k');
  L.aresta('l-rej2', 'rejeitado', 'testar', `M${LX + 325} ${LY + 118} C ${LX + 330} ${LY + 60}, ${LX + 260} ${LY - 40}, ${LX + 220} ${LY - 70}`, 'k');
  D('rejeitado', 'Rejeitado ou ajustes pedidos', 'Melhoria contínua', 'v1', '<p>Revisa a hipótese e volta aos testes. Nenhuma mudança em produção.</p>');
  // calibração
  L.texto(980, 120, 'CALIBRAÇÃO · FASE 3', 'zt');
  L.no('autonomia', 980, 140, 380, 74, 'Autonomia por etapa', 'N0 → N1 → N2 → N3', 'portao', { grande: true });
  L.no('degraus', 980, 236, 380, 74, 'Score em degraus', 'alerta → ressalva → bloqueio', 'portao', { grande: true });
  L.texto(980, 350, 'o que foi medido sobe de nível;', 'nota');
  L.texto(980, 368, 'a piora medida desce sozinha', 'nota');
  D('autonomia', 'Autonomia por etapa', '3.3 · decisões D6 e D6-2', 'f3', '<p>N2 exige ~110 amostras com parte cega e limite inferior ≥ 95%. Até lá, extração e classificação ficam em N1, pedindo confirmação humana (0.5). Piora medida rebaixa automaticamente.</p>');
  D('degraus', 'Score em degraus', '3.8 · 3.9', 'f3', '<p>Calibração do score do dado externo com gabarito próprio e taxa de erro por resultado e por agente. O bloqueio liga em degraus, por agente: alerta → ressalva → bloqueio, cada portão citando a decisão que fixou o piso.</p>');
  const svgLaco = L.svg(1400, 540, 'O laço de melhoria: propor, testar, medir no gabarito oculto, aprovar por quem não propôs, publicar com chave e monitorar; o rejeitado volta aos testes.');
  const passosLaco = etapas.map(([id, t], i) => ({ t: `${i + 1}. ${t}`, x: { propor: 'Da rotina semanal, de um erro grave ou dos furos de portão. Primeiro só prompts e regras.', testar: 'Em ambiente descartável, sem credencial de produção, com backtest.', gabarito: 'Melhorou no conhecido e piorou no oculto? Rejeita.', aprovar: 'O Técnico aprova; mexeu em número, o Sócio também. Quem propôs nunca aprova.', publicar: 'Sempre com chave de reversão. Aditiva vai para todos; o resto, em sombra e por etapas.', monitorar: 'Erro grave desliga a chave. Backup é só para desastre.' }[id], nos: [id, etapas[(i + 1) % 6][0], ...(id === 'aprovar' ? ['rejeitado'] : [])] }));

  // ================= quem vê o quê =================
  const Q = cena();
  Q.zona(24, 24, 1352, 104, 'EQUIPE ORIA DIGITAL · OPERA O SERVIÇO');
  [['socio', 'Sócio', 'aprova o que sai'], ['analista', 'Analista', 'decide a fila'], ['tecnico', 'Técnico', 'aprova mudança técnica'], ['leitura', 'Leitura', 'só consulta'], ['revisor', 'Segundo revisor', 'só os da Partners']].forEach(([id, t, s], i) => {
    Q.no(id, 44 + i * 266, 56, 250, 54, t, s, id === 'revisor' ? 'portao' : 'neutro');
    D(id, t, 'Papel', id === 'tecnico' ? 'piloto' : id === 'revisor' ? 'piloto' : 'existe', `<p>${{ socio: 'Aprova o que vai para fora e o que passa de 3 ressalvas altas. Recebe o escalonamento de pendência crítica vencida.', analista: 'Decide a fila, libera dado em REVISÃO com justificativa e confere documento por documento.', tecnico: 'Aprova mudança técnica (1.F1). Quem propõe não aprova; tentativa de autoaprovação reprova no banco. Separado do Sócio quando houver equipe (3.7).', leitura: 'Só consulta, por mandato.', revisor: 'No piloto, um analista da Partners, a indicar (1.F2). Obrigatório no que vai para fora; vê só os mandatos da Partners.' }[id]}</p>`);
  });
  const org = (x, n, mand) => {
    Q.zona(x, 190, 640, 230, `ORGANIZAÇÃO ${n}`);
    Q.no(`cons${n}`, x + 20, 224, 600, 50, 'Consultoria-cliente', 'vê os mandatos dos clientes dela', 'v1');
    mand.forEach((mm, i) => Q.no(`m${n}${i}`, x + 20 + i * 306, 300, 294, 50, mm, 'a empresa vê só o próprio mandato', 'neutro'));
    Q.texto(x + 20, 392, 'memória, agentes e chaves isolados por organização (RLS)', 'nota');
    D(`cons${n}`, 'Consultoria-cliente', '2.14', 'v1', '<p>Vê os mandatos dos clientes dela, sem acesso cruzado entre consultorias. Teste de vazamento entre consultorias reprova sem a política.</p>');
    mand.forEach((mm, i) => D(`m${n}${i}`, mm, '1.G1 · 1.G2', 'piloto', '<p>A empresa envia e acompanha o próprio mandato, e nada mais. Vê o diagnóstico, a fonte de cada número e a aprovação humana; nunca o nome de um agente.</p>'));
  };
  org(24, 'A', ['Mandato 1', 'Mandato 2']); org(736, 'B', ['Mandato 3', 'Mandato 4']);
  Q.aresta('q1', 'analista', 'consA', 'M310 110 V222', 'n', 'por permissão', 310, 170);
  Q.aresta('q2', 'leitura', 'consB', 'M1060 110 V222', 'n', 'por permissão', 1060, 170);
  Q.bruto(`<line x1="700" y1="200" x2="700" y2="410" stroke="var(--m-ri)" stroke-width="1.5" stroke-dasharray="3 5"/>`);
  Q.texto(700, 448, 'nenhuma organização vê a outra · teste de vazamento que reprova sem a política (1.F5)', 'nota-r', 'middle');
  const svgQuem = Q.svg(1400, 470, 'Quem vê o quê: a equipe Oria opera por permissão; cada organização vê só os próprios mandatos; nenhuma organização vê a outra.');

  const plat = [
    ['Portal e aprovação', 'Next.js na Vercel, mantido; login em duas etapas.', 'existe', '2.16'],
    ['Orquestração dos agentes', 'Estado persistido e retomável; plataforma pelo estudo 0.1.', 'piloto', '1.D3'],
    ['Banco de dados', 'Backup contínuo, região São Paulo, perda de minutos, volta em 4 h.', 'f0', '0.12 · 3.1'],
    ['Arquivos e evidências', 'O original nunca muda; cópia fora do provedor.', 'f0', '0.2 · 0.12'],
    ['Automação e coleta', 'Fora da instância compartilhada, com mínimo privilégio.', 'f0', '0.4 · 0.12'],
    ['Modelos de IA', 'Dois ou mais provedores, troca automática, "só Brasil".', 'piloto', '1.D8'],
    ['Observabilidade da IA', 'Toda chamada rastreável; custo por agente, alerta acima de US$ 5.', 'piloto', '1.D9 · 1.D10'],
    ['Ambientes', 'Dev, teste descartável e produção; dado real só anonimizado.', 'f0', '0.9 · 0.10'],
    ['Trilha de auditoria', 'Só de acréscimo, cadeia de hashes, cópia imutável.', 'v1', '2.15'],
    ['Continuidade', 'Teste de recuperação trimestral, com o tempo anotado.', 'f3', '3.2'],
    ['Dados pessoais', 'Retenção em 3 camadas; RIPD e contrato com cada IA.', 'v1', '0.8 · 2.12'],
    ['Banco dedicado', 'Para cliente regulado que exigir.', 'cond', '4.4'],
  ];
  const platHtml = plat.map(([t, d, f, id]) => `<article class="pf"><span class="fase f-${FASE[f][0]}">${esc(FASE[f][1].split(' · ')[0])} · ${esc(id)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join('');

  const legenda = `<span><i class="ia"></i>agente de IA</span><span><i class="ok"></i>confere, aprova ou entrega</span><span><i class="hu"></i>um humano decide</span><span><i class="po"></i>portão</span><span><i class="v1"></i>chega na v1</span><span><i class="co"></i>condicionado</span><span><i class="ln" style="border-color:var(--m-ac)"></i>o laço que reabre</span>`;

  const html = `
${cabVista('destino', 'O Oria pronto, num ciclo só', 'O ecossistema que o Business Plan e o plano descrevem, com os onze agentes. Leia em sentido horário: entra pela esquerda, é interpretado no centro, sai pela direita e volta por baixo.')}
${mesa('destino', svgCiclo, legenda)}
<div class="cab"><div><h2>Como ele melhora sem quebrar</h2><p>Toda mudança, venha de uma pessoa ou do autoaprimoramento, roda o mesmo laço.</p></div><div class="acoes"><button type="button" class="bt pri" data-tour="laco"><span class="tri"></span>Passo a passo</button></div></div>
${mesa('laco', svgLaco, '')}
<div class="cab"><div><h2>Quem vê o quê</h2><p>Isolamento por organização, com um teste de vazamento que precisa reprovar quando a política é desligada.</p></div></div>
${mesa('quem', svgQuem, '')}
<div class="cab"><div><h2>A plataforma, por função</h2><p>O que cada peça precisa garantir. A ferramenta de cada uma sai do estudo comparativo de infraestrutura (0.1), com pelo menos cinco opções por item.</p></div></div>
<div class="plat">${platHtml}</div>`;

  return { html, detalhes: { destino: det, laco: det, quem: det }, passos: { destino: passos, laco: passosLaco } };
}

export const CSS_DESTINO = `
.e-spk{ stroke:var(--m-borda); stroke-width:1.2; opacity:1 }
.plat{ display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:12px }
.pf{ background:var(--folha); border:1px solid var(--linha); border-radius:14px; padding:14px 16px; display:grid; gap:6px; align-content:start; min-width:0 }
.pf h3{ margin:0; font:500 19px var(--f-doc) } .pf p{ margin:0; font-size:13.5px; color:var(--tinta2) }
.pf .fase{ font-size:10px }
`;
