// Vista HOJE: o sistema em produção.
import { readFileSync } from 'node:fs';
import { cena, mesa, cabVista, esc, curvaH } from './motor.mjs';

const ul = (xs) => '<ul>' + xs.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const dl = (pares) => '<dl>' + pares.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('') + '</dl>';

export function vistaHoje(REPO) {
  const det = {};
  const D = (id, t, k, fase, html) => { det[id] = { t, k, fase, html }; };

  // ================= arquitetura =================
  const c = cena();
  c.zona(40, 70, 300, 540, 'PORTAL · VERCEL');
  c.zona(420, 70, 300, 540, 'SUPABASE');
  c.zona(800, 70, 300, 540, 'N8N · PIKAPODS');
  c.zona(1180, 70, 200, 300, 'FORA');
  c.zona(420, 650, 680, 104, 'GITHUB ACTIONS · TODO DIA');
  const PW = 240;
  c.no('enviar', 70, 110, PW, 46, 'Enviar documentos', 'token por mandato');
  c.no('leitor', 70, 176, PW, 46, 'Leitor no navegador', 'SPED · CNAB · OFX · XML');
  c.no('kit', 70, 262, PW, 46, 'Mandato e Kit Básico');
  c.no('revisao', 70, 320, PW, 46, 'Revisão e pendências', '', 'humano');
  c.no('modelagem', 70, 378, PW, 46, 'Modelagem');
  c.no('entregaveis', 70, 436, PW, 46, 'Entregáveis', 'Excel · deck', 'ok');
  c.no('reprocessar', 70, 530, PW, 46, 'Reprocessar falhas');
  c.no('auth', 450, 110, PW, 46, 'Login e papéis', 'sócio · analista · leitura');
  c.no('motor', 450, 176, PW, 320, 'Postgres', 'o motor', 'neutro', { grande: true, topo: true });
  // as quatro funções do motor, como faixas dentro dele
  [['GRAVA', 'documento, linha, fato, custo'], ['CONFERE', 'balanço, caixa, DRE, aging'], ['DECIDE', 'pendência, dial, Portão 2'], ['GUARDA', 'trilha, RLS, sonda']].forEach(([a, b], i) => {
    const y = 262 + i * 56;
    c.bruto(`<g pointer-events="none"><rect x="466" y="${y}" width="208" height="44" rx="6" fill="rgba(255,255,255,.03)" stroke="var(--m-zborda)"/><text class="zt" x="480" y="${y + 18}">${a}</text><text class="sub" x="480" y="${y + 34}" style="font:400 11px var(--f-corpo);fill:var(--m-tx2)">${b}</text></g>`);
  });
  c.no('storage', 450, 530, PW, 46, 'Storage', 'o original, intacto');
  c.no('e1', 830, 110, PW, 120, 'E1 · ingestão', '63 nós · formulário', 'ia', { grande: true });
  c.no('macro', 830, 262, PW, 74, 'Macro diário', '34 nós · 06h', 'neutro', { grande: true });
  c.no('erros', 830, 372, PW, 46, 'Reportar erros', 'qualquer falha', 'falha');
  c.no('diag', 830, 440, PW, 46, 'Diagnóstico da IA', 'manual · 1 token');
  c.no('openai', 1200, 147, 160, 46, 'OpenAI', 'classifica · extrai', 'ia');
  c.no('bcb', 1200, 252, 160, 46, 'Banco Central', 'SGS · juros · Focus');
  c.no('ibge', 1200, 310, 160, 46, 'IBGE', 'SIDRA');
  c.no('copia', 440, 690, 150, 46, 'Cópia de segurança', '03:40');
  c.no('sonda', 600, 690, 150, 46, 'Sonda', '06:10');
  c.no('suites', 760, 690, 150, 46, 'Suítes', 'a cada PR');
  c.no('republicar', 920, 690, 160, 46, 'Republicar', 'manual');

  c.aresta('a-enviar', 'enviar', 'e1', 'M310 133 H360 V40 H950 V108', 'n', 'lote + token HMAC', 650, 32);
  c.aresta('a-leitor', 'leitor', 'motor', 'M310 199 H448', 'n');
  c.aresta('a-e1-motor', 'e1', 'motor', 'M830 170 H692', 'n', 'grava', 760, 162);
  c.aresta('a-e1-openai', 'e1', 'openai', 'M1070 170 H1198', 'ac', 'paga', 1134, 162);
  c.aresta('a-macro-bcb', 'macro', 'bcb', 'M1070 290 C 1130 290, 1140 275, 1198 275', 'n');
  c.aresta('a-macro-ibge', 'macro', 'ibge', 'M1070 308 C 1130 308, 1140 333, 1198 333', 'n');
  c.aresta('a-macro-motor', 'macro', 'motor', 'M830 299 H692', 'n', 'séries', 760, 291);
  c.aresta('a-erros-motor', 'erros', 'motor', 'M830 395 H692', 'ri', 'falha', 760, 387);
  c.aresta('a-telas', 'motor', 'kit', 'M450 372 H352 V285 H312', 'n');
  c.aresta('a-telas2', 'motor', 'revisao', 'M352 343 H312', 'n');
  c.aresta('a-telas3', 'motor', 'modelagem', 'M352 401 H312', 'n');
  c.aresta('a-telas4', 'motor', 'entregaveis', 'M352 372 V459 H312', 'n');
  c.aresta('a-repro', 'storage', 'reprocessar', 'M450 553 H312', 'n');
  c.aresta('a-copia', 'storage', 'copia', 'M515 578 V688', 'n');
  c.aresta('a-sonda', 'sonda', 'motor', 'M705 690 V440 H694', 'ok');
  c.aresta('a-repub', 'republicar', 'macro', 'M1000 690 V488', 'n');
  c.texto(70, 600, 'perímetro · perguntas ao cliente · histórico · custos', 'nota');

  const svgArq = c.svg(1400, 780, 'Arquitetura em produção: o portal envia lotes ao n8n e lê o Postgres; o n8n extrai com a OpenAI e grava no Supabase; o macro diário capta Banco Central e IBGE; o GitHub roda a cópia de segurança, a sonda e a republicação.');

  D('enviar', 'Enviar documentos', 'Portal', ['hoje', 'em produção'], `<p>O analista sobe o lote. O portal confere o papel dele naquele mandato e assina um token HMAC por mandato; o banco recusa envio sem token válido.</p>${ul(['Lote pequeno: o servidor do portal encaminha ao formulário do E1 e devolve o status real.', 'Lote acima de ~4,5 MB: vai direto do navegador ao formulário, com o mesmo token (limite da Vercel).'])}`);
  D('leitor', 'Leitor no navegador', 'Portal', ['hoje', 'em produção'], `<p>SPED, CNAB, OFX e XML fiscal não vão ao n8n. O <code>Leitor/</code> lê o arquivo em fluxo num Web Worker e só o envelope e o resumo saem da máquina.</p>${dl([['Medido', '10 milhões de linhas em 37,5 s, com 61 MB de memória'], ['Regra', 'arquivo truncado ou leiaute desconhecido aparece com o motivo, nunca como leitura bem-sucedida']])}`);
  D('kit', 'Mandato e Kit Básico', 'Portal', ['hoje', 'em produção'], `<p>A visão do mandato e o Kit Básico: o mínimo que precisa chegar para o mandato fechar. O estado de cada item nasce no banco (<code>fn_kit_do_caso</code>); as telas só leem.</p>`);
  D('revisao', 'Revisão e pendências', 'Portal · o analista decide', ['hoje', 'em produção'], `<p>Cada pendência chega com o motivo e o efeito. O analista aceita, rejeita ou aceita com ressalva; as bloqueantes travam o Portão 2 até alguém decidir.</p><p>Daqui saem também as perguntas ao cliente, que viram um rascunho de e-mail só com o texto da pergunta (nada do raciocínio interno).</p>`);
  D('modelagem', 'Modelagem', 'Portal', ['hoje', 'em produção'], `<p>O analista escolhe as premissas e onde cada uma entra na projeção. O resultado vai para o Excel vivo em fórmula, não como retrato.</p>`);
  D('entregaveis', 'Entregáveis', 'Portal', ['hoje', 'em produção'], `${ul(['<b>Base de dados</b> (Excel): sempre disponível, porque é insumo da própria conferência.', '<b>Modelo</b> (Excel em fórmula): só com o Portão 2 aberto.', '<b>Apresentação de crédito</b> (.pptx): Portão 2 aberto e modelo montado.'])}<p>Se o banco não responder, o cartão diz "não conferido" e nunca mostra o botão.</p>`);
  D('reprocessar', 'Reprocessar falhas', 'Portal', ['hoje', 'em produção'], `<p>Documento com extração falha entra numa fila (<code>fn_fila_de_reprocesso</code>). O portal pega o original no Storage e o reenvia ao mesmo formulário; o banco retoma só o que falhou.</p>`);
  D('auth', 'Login e papéis', 'Supabase', ['hoje', 'em produção'], `<p>Supabase Auth. Três papéis por mandato: sócio, analista e leitura, com RLS por mandato (<code>0216</code>).</p><p>Ainda não existem: papel Técnico (1.F1), organização (1.F5) e login em duas etapas (2.16).</p>`);
  D('motor', 'Postgres, o motor', 'Supabase · 304 migrations · 113 MB de 500 MB', ['hoje', 'em produção'], `<p>O banco não é depósito: ele recusa coisa errada.</p>${dl([['Grava', 'documento e versões por fingerprint, linhas com proveniência, fatos lidos do texto, resumo do arquivo oficial, índices e fatos externos, custo por lote'], ['Confere', 'balanço, caixa e DRE fecham; aging × balanço; mútuos; escala e moeda, nunca chutadas; Kit e completude'], ['Decide', 'pendência com motivo e efeito; dial de autonomia por etapa; Portão 2'], ['Guarda', 'trilha de auditoria só de acréscimo; RLS por mandato; a sonda <code>fn_instalacao_conferir()</code>, que é a autoridade sobre o que está instalado']])}`);
  D('storage', 'Storage', 'Supabase', ['hoje', 'em produção'], `<p>O original de cada documento, intacto (bucket <code>documentos</code>). É de onde o reprocessamento e o link para a página do original leem.</p>`);
  D('e1', 'E1 · ingestão e extração', 'n8n · 63 nós', ['hoje', 'em produção'], `<p>O caminho de cada documento, em sete etapas. Três portões recusam o lote antes de qualquer gasto; a IA só entra onde o resto não basta.</p><p>A linha de metrô logo abaixo abre as sete etapas, com os nós reais de cada uma.</p>`);
  D('macro', 'Macro diário', 'n8n · 34 nós · todo dia às 06h', ['hoje', 'em produção'], `<p>Capta dados de mercado e registra cada consulta antes de gravar: "falhou" nunca vira "nada encontrado".</p>${dl([['Execução real de 25/11', '43 consultas "encontrado": 12 SGS, 19 juros PJ, 5 Focus, 7 SIDRA; 202 fatos setoriais'], ['Grava', 'índices (aba Macro do Excel), expectativas do Focus e fatos externos'], ['Confere', 'IPCA do BCB × IPCA do IBGE'], ['Não conferido', 'a primeira execução pela agenda, de 26/11']])}`);
  D('erros', 'Reportar erros', 'n8n · 3 nós', ['hoje', 'em produção'], `<p>Qualquer falha em qualquer workflow dispara este, que grava a falha no banco.</p><p>Ponto fraco conhecido: ele grava pela mesma credencial. Se a credencial cair, a falha não tem onde ser registrada (aconteceu entre 17/09 e 30/09).</p>`);
  D('diag', 'Diagnóstico da conta de IA', 'n8n · 5 nós', ['hoje', 'manual'], `<p>Roda à mão: lista os modelos e faz uma chamada de 1 token para saber se a conta da OpenAI responde, com custo quase zero.</p>`);
  D('openai', 'OpenAI', 'Fora', ['hoje', 'um provedor só'], `<p>Classificação (só quando o nome do arquivo não basta) e extração. É o único lugar onde o sistema paga por chamada.</p><p>Plano: dois ou mais provedores com troca automática (1.D8) e extração e classificação de volta a N1 até medir (0.5).</p>`);
  D('bcb', 'Banco Central', 'Fora', ['hoje', 'em produção'], `<p>SGS (IPCA, IGP-M, INPC, Selic, CDI, câmbio, IBC-Br, crédito e inadimplência PJ), 19 séries de juros PJ por modalidade e as expectativas do Focus.</p>`);
  D('ibge', 'IBGE · SIDRA', 'Fora', ['hoje', 'em produção'], `<p>IPCA, usado para conferir o do Banco Central, e 6 séries setoriais: PIB por setor, indústria, varejo, serviços e emprego.</p>`);
  D('copia', 'Cópia de segurança', 'GitHub · todo dia 03:40', ['hoje', 'versão enxuta'], `<p>Banco e Storage copiados, criptografados, para um repositório privado. Retenção de 7 dias para o banco e 3 dias para os documentos.</p><p>Restauração do zero medida em 25/11: as cinco tabelas-chave e os 186 arquivos bateram.</p>`);
  D('sonda', 'Sonda contra a produção', 'GitHub · todo dia 06:10', ['hoje', 'em produção'], `<p>Pergunta ao banco de produção se tudo que o código espera está instalado. Nenhum arquivo do repositório é autoridade sobre o banco; a sonda é.</p>`);
  D('suites', 'Suítes', 'GitHub · a cada PR', ['hoje', 'em produção'], `<p>Os testes de banco, n8n, portal e Leitor, e a conferência de que os workflows gerados são iguais aos commitados.</p>`);
  D('republicar', 'Republicar workflow', 'GitHub · manual', ['hoje', 'em produção'], `<p>Publica no n8n o workflow gerado no repositório e confere que o publicado bate com o gerado (a republicação pela API perdia configurações de nó em silêncio).</p>`);

  const passosArq = [
    { t: 'O analista envia o lote', x: 'O portal confere o papel no mandato, assina um token e entrega o lote ao formulário do E1, no n8n.', nos: ['enviar', 'e1'] },
    { t: 'O arquivo oficial nem sai do navegador', x: 'SPED, CNAB, OFX e XML são lidos ali mesmo, por código. Só o resumo vai ao banco.', nos: ['leitor', 'motor'] },
    { t: 'O E1 orça, classifica e extrai', x: 'Antes de gastar um centavo, ele calcula o custo do lote. A OpenAI só entra onde o nome do arquivo e o código não bastam.', nos: ['e1', 'openai'] },
    { t: 'Tudo é gravado e conferido', x: 'O E1 grava no Postgres e guarda o original no Storage. O banco confere balanço, caixa, DRE e aging, e abre pendência com motivo e efeito.', nos: ['e1', 'motor', 'storage'], arestas: ['a-e1-motor'] },
    { t: 'O mercado chega todo dia às 6h', x: 'O macro consulta Banco Central e IBGE, registra cada consulta e grava índices e fatos externos.', nos: ['macro', 'bcb', 'ibge', 'motor'] },
    { t: 'O analista decide', x: 'As telas leem o banco com RLS por mandato. O Kit, as pendências e o Portão 2 são calculados no banco, nunca no portal.', nos: ['motor', 'kit', 'revisao', 'modelagem', 'entregaveis'] },
    { t: 'Falhou? Nada some', x: 'Toda falha vira registro no banco. O original fica no Storage e pode ser reprocessado sem reenviar o lote inteiro.', nos: ['erros', 'motor', 'storage', 'reprocessar'] },
    { t: 'De madrugada, a operação confere', x: 'O GitHub copia banco e arquivos, roda a sonda contra a produção e republica os workflows quando há mudança.', nos: ['copia', 'sonda', 'republicar', 'motor', 'storage', 'macro', 'suites'] },
  ];

  // ================= E1 como linha de metrô =================
  const wf = JSON.parse(readFileSync(`${REPO}/N8N/workflow.e1-ingestao.json`, 'utf8'));
  const nomes = wf.nodes.map((n) => n.name);
  const ETAPAS = [
    { id: 'm1', t: 'Portão de entrada', s: 'envio · tamanho', tipo: 'portao', nos: ['Intake (Form)', 'Conferir Envio', 'Envio autorizado?', 'Upsert Caso (Postgres)', 'Listar Arquivos', 'Tamanho cabe?'], txt: 'O formulário recebe o lote. O banco confere o token e o papel (<code>fn_conferir_envio</code>), acha o mandato e cada arquivo passa pelo teto de tamanho.' },
    { id: 'm2', t: 'Leitura', s: 'PDF · XLSX · XLS', tipo: 'neutro', nos: ['Classificar Nome', 'Preparar Conteudo', 'Roteador de Formato', 'Extrair Texto', 'Copiar Como ZIP', 'Ler Abas do XLSX', 'Expandir Abas', 'Extrair XLSX', 'Extrair XLS', 'Agrupar Linhas XLSX', 'Agrupar Linhas XLS', 'Juntar Extracao de Conteudo', 'Recompor Conteudo Extraido', 'Medir Documento'], txt: 'Classifica pelo nome antes de gastar, manda cada arquivo para um leitor só (PDF, XLSX, XLS ou segue como está) e mede páginas, células e tokens.' },
    { id: 'm3', t: 'Orçamento', s: 'custo antes de gastar', tipo: 'portao', nos: ['Orcamento do Lote', 'Lote cabe?', 'Abrir Lote', 'Reanexar Original', 'Upload Storage'], txt: 'Calcula o custo do lote inteiro. Acima do teto, recusa tudo: meio lote seria pior que nenhum. Se cabe, abre o lote e guarda o original no Storage.' },
    { id: 'm4', t: 'Classificação', s: 'IA só se o nome falhar', tipo: 'ia', nos: ['Precisa Fallback?', 'Montar Req Classif', 'IA Classificar', 'Parse Classif', 'Juntar Ramos', 'Registrar Documento', 'Recomputar Completude', 'Recompor Contexto'], txt: 'Se a confiança do nome está abaixo do limiar, a IA classifica (1 chamada). Registra o documento e recalcula a completude do checklist.' },
    { id: 'm5', t: 'Extração', s: 'até 4 tentativas', tipo: 'ia', nos: nomes.filter((n) => /Extracao|Extrair|Retry|Tentativas|Juntar Blocos|Fatiar/.test(n) && !/Conteudo|XLS|Texto|Juntar Extraidos/.test(n)), txt: 'Mesmo arquivo já extraído (mesmo fingerprint)? Reaproveita e não paga de novo. Senão fatia em blocos e extrai, com espera e até quatro tentativas.' },
    { id: 'm6', t: 'Gravação', s: 'sombra · reconciliação', tipo: 'neutro', nos: ['Juntar Extraidos', 'Gravar Campos (Sombra)', 'Registrar Diagnostico', 'Reconciliar (Classe A)', 'Reconciliar Lote'], txt: 'Grava os campos extraídos, o diagnóstico e os fatos lidos do texto. Reconcilia por documento e depois o mandato inteiro.' },
    { id: 'm7', t: 'Fechamento', s: 'todos passaram?', tipo: 'ok', nos: ['Resumo de Custo', 'Gravar Uso do Lote', 'Conferir Lote'], txt: 'Grava o custo real e confere de fora: compara os documentos registrados com os que têm extração e nomeia os que ficaram sem. É o sinal positivo de que o estágio rodou.' },
  ];
  const usados = new Set(ETAPAS.flatMap((e) => e.nos));
  const sobra = nomes.filter((n) => !usados.has(n));
  ETAPAS[0].nos.push(...sobra.filter((n) => /Recusa|Abortar/.test(n)));
  // TRAVA: cada nó do workflow em exatamente uma estação. Sem isso, um nó novo no E1 some do atlas
  // em silêncio e o número da estação continua parecendo certo (medido: 63 nós, 63 atribuídos).
  const todos = ETAPAS.flatMap((e) => e.nos);
  const faltam = nomes.filter((n) => !todos.includes(n));
  const inexistentes = todos.filter((n) => !nomes.includes(n));
  const repetidos = todos.filter((n, i) => todos.indexOf(n) !== i);
  if (faltam.length || inexistentes.length || repetidos.length) throw new Error(`atlas: estações do E1 fora de sincronia com N8N/workflow.e1-ingestao.json. Sem estação: ${faltam.join(', ') || '-'}. Inexistentes: ${inexistentes.join(', ') || '-'}. Em duas estações: ${repetidos.join(', ') || '-'}`);
  const m = cena();
  const X0 = 110, PASSO = 196, LY = 200;
  m.linha(`M${X0 - 50} ${LY} H${X0 + 6 * PASSO + 50}`, 'guia trilho');
  // recusa
  m.no('recusa', X0 + PASSO - 30, 40, 360, 46, 'Recusa: lote abortado, motivo gravado', '', 'falha', { centro: true });
  m.aresta('mr1', 'm1', 'recusa', `M${X0} ${LY - 26} C ${X0} 110, ${X0 + PASSO - 60} 64, ${X0 + PASSO - 32} 64`, 'ri');
  m.aresta('mr3', 'm3', 'recusa', `M${X0 + 2 * PASSO} ${LY - 26} C ${X0 + 2 * PASSO} 110, ${X0 + 2 * PASSO} 100, ${X0 + 2 * PASSO} 88`, 'ri');
  m.texto(X0 + 3 * PASSO - 60, 70, '3 portões recusam antes de qualquer gasto', 'nota-r');
  ETAPAS.forEach((et, i) => {
    const x = X0 + i * PASSO;
    if (et.tipo === 'portao') m.bruto(`<g class="nd t-portao" data-id="${et.id}" tabindex="0" role="button" aria-label="${esc(et.t)}"><rect class="cx" x="${x - 22}" y="${LY - 22}" width="44" height="44" rx="6" transform="rotate(45 ${x} ${LY})"/><text class="rot" x="${x}" y="${LY + 56}" text-anchor="middle">${esc(et.t)}</text><text class="sub" x="${x}" y="${LY + 74}" text-anchor="middle">${esc(et.s)}</text><text class="num-m" x="${x}" y="${LY + 5}" text-anchor="middle">${et.nos.length}</text></g>`);
    else m.bruto(`<g class="nd t-${et.tipo}" data-id="${et.id}" tabindex="0" role="button" aria-label="${esc(et.t)}"><circle class="cx" cx="${x}" cy="${LY}" r="26"/><text class="rot" x="${x}" y="${LY + 56}" text-anchor="middle">${esc(et.t)}</text><text class="sub" x="${x}" y="${LY + 74}" text-anchor="middle">${esc(et.s)}</text><text class="num-m" x="${x}" y="${LY + 5}" text-anchor="middle">${et.nos.length}</text></g>`);
    m.nos[et.id] = { x: x - 26, y: LY - 26, w: 52, h: 52 };
    if (i) m.aresta(`ml${i}`, ETAPAS[i - 1].id, et.id, `M${x - PASSO + 28} ${LY} H${x - 30}`, i === 1 ? 'n' : 'n');
    det[et.id] = { t: et.t, k: `E1 · estação ${i + 1} de 7 · ${et.nos.length} nós`, fase: ['hoje', 'em produção'], html: `<p>${et.txt}</p><dl><dt>Os nós desta etapa, como estão no n8n</dt><dd><div class="chips">${et.nos.map((n) => `<span class="chip estatico">${esc(n)}</span>`).join('')}</div></dd></dl>` };
  });
  // atalhos
  m.aresta('mk1', 'm3', 'm5', `M${X0 + 2 * PASSO + 70} ${LY} C ${X0 + 2 * PASSO + 90} ${LY - 80}, ${X0 + 4 * PASSO - 90} ${LY - 80}, ${X0 + 4 * PASSO - 72} ${LY - 4}`, 'k');
  m.texto(X0 + 3 * PASSO, LY - 66, 'nome basta: pula a IA', 'nota', 'middle');
  m.aresta('mk2', 'm4', 'm6', `M${X0 + 3 * PASSO + 70} ${LY} C ${X0 + 3 * PASSO + 90} ${LY - 118}, ${X0 + 5 * PASSO - 90} ${LY - 118}, ${X0 + 5 * PASSO - 72} ${LY - 4}`, 'k');
  m.texto(X0 + 4 * PASSO, LY - 104, 'já extraído: reaproveita', 'nota', 'middle');
  m.texto(X0 + 6 * PASSO, LY - 44, 'regra 7 do projeto', 'nota-a', 'middle');
  const svgMetro = m.svg(1400, 300, 'A ingestão E1 como uma linha de sete estações: portão de entrada, leitura, orçamento, classificação, extração, gravação e fechamento; dois portões levam à recusa antes de qualquer gasto e duas estações de IA têm atalho.');
  const passosMetro = [
    { t: 'Primeiro, quem pode enviar', x: 'O token e o papel são conferidos no banco; arquivo acima do teto é recusado.', nos: ['m1', 'recusa'], arestas: ['mr1'] },
    { t: 'Ler cada arquivo de um jeito só', x: 'Cada formato vai para um leitor, nunca para vários. O que não dá para ler fica registrado como não lido.', nos: ['m1', 'm2'] },
    { t: 'Orçar antes de gastar', x: 'O lote inteiro é orçado. Acima do teto, nada é gasto e nada fica pela metade.', nos: ['m3', 'recusa'], arestas: ['mr3'] },
    { t: 'IA só onde o resto não basta', x: 'Classificação pela IA só quando o nome falha; extração reaproveitada quando o arquivo já passou antes.', nos: ['m4', 'm5', 'm6'], arestas: ['mk1', 'mk2', 'ml4'] },
    { t: 'O fim prova que rodou', x: 'O lote fecha comparando os documentos registrados com os que têm extração. Lote vazio e lote que não rodou deixam de ter a mesma cara.', nos: ['m6', 'm7'] },
  ];

  const legendaArq = `<span><i></i>peça do sistema</span><span><i class="ia"></i>IA paga por chamada</span><span><i class="hu"></i>o analista decide</span><span><i class="ok"></i>entrega ou conferência</span><span><i class="ln"></i>falha</span>`;
  const legendaMetro = `<span><i class="po" style="transform:rotate(45deg)"></i>portão</span><span><i class="ia" style="border-radius:50%"></i>estação com IA</span><span><i class="ok" style="border-radius:50%"></i>conferência final</span><span><i class="lk"></i>atalho que não paga</span><span>o número dentro é a quantidade de nós</span>`;

  const html = `
${cabVista('hoje', 'O que roda hoje', 'Três pernas: o portal mostra e deixa decidir, o Supabase guarda e confere, o n8n processa. Clique em qualquer peça para abrir o detalhe, ou siga o passo a passo.')}
${mesa('hoje', svgArq, legendaArq)}
<div class="cab"><div><h2>Dentro da ingestão</h2><p>Os 63 nós do E1 em sete estações. O número em cada uma é quantos nós ela tem; clique para ver quais são.</p></div><div class="acoes"><button type="button" class="bt pri" data-tour="metro"><span class="tri"></span>Passo a passo</button></div></div>
${mesa('metro', svgMetro, legendaMetro)}
<div class="duas">
  <div class="cartao"><span class="olho">A jornada do analista</span><h3>Do mandato ao entregável, em seis passos</h3>
  <ol class="jornada">${['Cria o mandato', 'Envia os documentos', 'Revisa as pendências', 'Completa o Kit Básico', 'Monta a modelagem', 'Passa pelo Portão 2 e baixa os entregáveis'].map((s, i) => `<li><b>${i + 1}</b>${s}</li>`).join('')}</ol>
  <p>O Portão 2 tem uma única condição de bloqueio: pendência bloqueante que ninguém decidiu.</p></div>
  <div class="cartao"><span class="olho">Ainda não está em produção</span><h3>O que o mapa de hoje não tem</h3>
  <div class="falta">${[['Nenhum agente', '1.D1–1.E5'], ['Cruzamento com fonte externa', '1.B5'], ['Área do cliente', '1.G1'], ['Excel ligado à página', '1.I1'], ['Segundo provedor de IA', '1.D8'], ['Balancete pelo código, antes da IA', '1.B1']].map(([a, b]) => `<a href="#caminho" class="falta-i"><span>${a}</span><code>${b}</code></a>`).join('')}</div>
  <p>Cada um é um item do plano. Clique para ver o caminho.</p></div>
</div>`;

  return { html, detalhes: { hoje: det, metro: det }, passos: { hoje: passosArq, metro: passosMetro } };
}

export const CSS_HOJE = `
.trilho{ stroke:var(--m-borda); stroke-width:6; stroke-linecap:round }
ol.jornada{ list-style:none; margin:0; padding:0; display:grid; gap:8px; counter-reset:j }
ol.jornada li{ display:grid; grid-template-columns:30px 1fr; align-items:center; gap:10px; font-size:15px }
ol.jornada b{ display:grid; place-items:center; width:28px; height:28px; border-radius:50%; background:var(--tinta); color:var(--papel); font:600 12px var(--f-dado) }
ol.jornada li:last-child b{ background:var(--ok) }
.falta{ display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:8px }
.falta-i{ display:flex; justify-content:space-between; gap:10px; align-items:center; text-decoration:none; color:var(--tinta); border:1px dashed var(--linha); border-radius:10px; padding:10px 12px; font-size:14px; min-width:0 }
.falta-i:hover{ border-color:var(--acento) } .falta-i code{ color:var(--tinta2); white-space:nowrap }
`;
