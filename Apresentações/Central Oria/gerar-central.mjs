// Central Oria: um app num só arquivo HTML com os objetivos, o atlas, as frentes do plano,
// o organograma e toda a documentação do repositório, com busca.
//
// Uso: node "Apresentações/Central Oria/gerar-central.mjs"  →  escreve saida/Central-Oria.html nesta pasta
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { paginaAtlas, numerosAtlas, detalhesCaminho } from '../Atlas do sistema/gerar-atlas.mjs';
import { lerPlano } from '../Atlas do sistema/ler-plano.mjs';
import { cena, CSS as CSS_MESA, esc } from '../Atlas do sistema/motor.mjs';

const REPO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
// A saída é FIXA, dentro desta pasta e fora do git (achado S8707 do Sonar no PR #321: caminho vindo do argv).
const SAIDA = new URL('./saida/Central-Oria.html', import.meta.url);
const GITHUB = 'https://github.com/rodrigovaroto-wq/Oria-Digital/blob/main/';
const ler = (p) => readFileSync(`${REPO}/${p}`, 'utf8');

// ---------- inventário: tudo que o git versiona ----------
// Lê as pastas direto, sem chamar o executável git (achado S4036 do Sonar: depender do PATH).
// Pula o que o .gitignore exclui e que contém documento: dependências, build, as cópias de
// agente em .claude/worktrees e as pastas de saída. Medido em 02/12/2026: 232 .md no disco,
// os mesmos 232 que o git versiona.
const PULAR = new Set(['.git', 'node_modules', '.next', '__pycache__', 'worktrees', 'saida']);
function listar(dir = '') {
  return readdirSync(dir ? `${REPO}/${dir}` : REPO, { withFileTypes: true }).flatMap((ent) => {
    if (PULAR.has(ent.name)) return [];
    const p = dir ? `${dir}/${ent.name}` : ent.name;
    return ent.isDirectory() ? listar(p) : [p];
  });
}
const versionados = listar().sort((a, b) => a.localeCompare(b, 'pt'));
const mds = versionados.filter((p) => p.endsWith('.md'));

function grupoDe(p) {
  if (['README.md', 'CLAUDE.md', 'ESTADO.md', 'Business Plan/06_execucao/PLANO_DE_EXECUCAO.md', 'Business Plan/README.md'].includes(p)) return '1 Comece aqui';
  if (p === 'HANDOFF.md' || p.startsWith('Business Plan/99_historico/')) return '7 Histórico';
  if (p.startsWith('Business Plan/')) return '2 Business Plan';
  if (p.startsWith('Arquitetura do Sistema/')) return '3 Arquitetura do Sistema';
  if (p.startsWith('.claude/memory/') || p.startsWith('.claude/conhecimento/')) return '5 Memória e conhecimento';
  if (p.startsWith('.claude/')) return '6 Como o Claude trabalha aqui';
  return '4 Componentes e dados';
}
const titulo = (p, txt) => {
  const h = txt.match(/^#\s+(.+)$/m);
  if (h) return h[1].replace(/[*`]/g, '').trim();
  const fm = txt.match(/^name:\s*(.+)$/m);
  return fm ? fm[1].trim() : p.split('/').pop().replace(/\.md$/, '');
};
const docs = mds.map((p) => {
  const txt = ler(p);
  return { p, g: grupoDe(p), t: titulo(p, txt), md: txt };
});
// TRAVA: documento vazio na biblioteca teria cara de documento lido (regra 7).
const vazios = docs.filter((d) => !d.md.trim()).map((d) => d.p);
if (vazios.length) throw new Error(`central: documentos vazios: ${vazios.join(', ')}`);
if (docs.length < 100) throw new Error(`central: só ${docs.length} documentos encontrados; a leitura das pastas partiu da raiz certa?`);

// documentos visuais vigentes (HTML autocontido) e arquivos que não cabem no app
const VISUAIS = [
  ['Business Plan/02_workflow_e_arquitetura/oria_digital_workflow_v0.3.0.html', 'Workflow do produto v0.3.0', 'O fluxo oficial do produto, bloco a bloco, com selo de status'],
  ['Business Plan/07_decisoes/oria_digital_decisoes_e_pendencias_v0.1.6.html', 'Registro de decisões v0.1.6', 'As decisões em vigor e as pendências, com âncora por decisão'],
];
for (const [p] of VISUAIS) if (!existsSync(`${REPO}/${p}`)) throw new Error(`central: documento visual não encontrado: ${p}`);
const visuais = VISUAIS.map(([p, t, d]) => ({ p, t, d, html: ler(p) }));
const arquivos = versionados.filter((p) => /\.(pdf|pptx|xlsx|html)$/.test(p) && !VISUAIS.some(([v]) => v === p) && !p.startsWith('portal/') && !p.startsWith('Dados de Teste/'))
  .map((p) => ({ p, ext: p.split('.').pop() }));

// ---------- objetivos (extraídos dos documentos, não copiados) ----------
const modelo = ler('Business Plan/01_negocio/MODELO_DE_NEGOCIO_E_ESTRATEGIA.md');
const plano = ler('Business Plan/06_execucao/PLANO_DE_EXECUCAO.md');
const secao = (txt, ini) => { const i = txt.indexOf(ini); if (i < 0) throw new Error(`central: seção não encontrada: ${ini}`); const r = txt.slice(i + ini.length); const f = r.search(/\n## /); return (f < 0 ? r : r.slice(0, f)).trim(); };
const OBJ = secao(modelo, '## 1. Objetivo (OBJ)');
const PROBLEMA = secao(modelo, '## 2. Problema e proposta de valor');
const PROXIMOS = (plano.match(/\*\*Próximos 2 passos[^*]*\*\*[^\n]*/) || [''])[0];
const RECEITAS = secao(modelo, '## 4. Modelo de cobrança (J1, J2)');

// ---------- frentes: fases e trilhas ----------
const { itens, trilhas } = lerPlano();
const frentes = [{ id: '0', nome: 'Fase 0 · Fundação' }, ...trilhas.map((t) => ({ id: t.id, nome: `Trilha ${t.id} · ${t.nome}` })), { id: '2', nome: 'Fase 2 · Restante da v1' }, { id: '3', nome: 'Fase 3 · Evolução operacional' }, { id: '4', nome: 'Fase 4 · Condicionada' }]
  .map((f) => ({ ...f, itens: itens.filter((i) => i.trilha === f.id).map((i) => ({ id: i.id, t: i.titulo, e: detalhesCaminho[i.id]?.fase?.[1] || i.estado, est: i.estado === 'corrigir' || detalhesCaminho[i.id]?.fase?.[0] === 'f3' ? 'corrigir' : i.estado, p1: i.p1 })) }));
const semFrente = itens.filter((i) => !frentes.some((f) => f.itens.some((x) => x.id === i.id))).map((i) => i.id);
if (semFrente.length) throw new Error(`central: itens do plano sem frente: ${semFrente.join(', ')}`);

// ---------- organograma ----------
function organograma() {
  const c = cena();
  c.texto(40, 44, 'PESSOAS', 'zt');
  c.no('dono', 40, 60, 300, 64, 'O dono', 'hoje: Sócio, Analista e Técnico', 'humano', { grande: true });
  const pes = [['socio', 'Sócio', 'aprova o que sai', 'neutro'], ['analista', 'Analista', 'decide a fila', 'neutro'], ['tecnico', 'Técnico', 'a contratar (3.7)', 'cond'], ['revisor', 'Segundo revisor', 'a indicar (1.F2)', 'cond'], ['leitura', 'Leitura', 'só consulta', 'neutro']];
  pes.forEach(([id, t, s, k], i) => { c.no(id, 40, 160 + i * 62, 300, 48, t, s, k); c.aresta(`p-${id}`, 'dono', id, `M60 124 V${184 + i * 62} H38`, 'k'); });
  c.texto(40, 500, 'O Claude implementa, revisa e documenta; nunca aprova (K3).', 'nota');

  c.texto(420, 44, 'AGENTES DO PRODUTO · 11 (B1)', 'zt');
  c.circulo('sup', 700, 170, 66, 'Supervisor', 'orquestra', 'ia', { grande: true });
  c.no('aud', 900, 120, 200, 50, 'Auditor Independente', 'revisa todos', 'ok');
  c.no('auto', 900, 190, 200, 50, 'Autoaprimoramento', 'propõe; o Técnico decide', 'v1');
  c.aresta('a-aud', 'sup', 'aud', 'M766 160 H898', 'k');
  c.aresta('a-auto', 'sup', 'auto', 'M766 190 H898', 'k');
  const esp = [['capt', 'Captador', 'piloto'], ['conf', 'Conferidor', 'piloto'], ['merc', 'Mercado', 'piloto'], ['caixa', 'Caixa', 'piloto'], ['div', 'Dívida', 'piloto'], ['risco', 'Risco', 'v1'], ['estr', 'Estrategista', 'v1'], ['entr', 'Entregas', 'v1']];
  c.linha('M700 236 V280 M460 280 H1100', 'guia');
  esp.forEach(([id, t, f], i) => { const x = 420 + i * 92; c.no(id, x, 300, 84, 40, t, '', f === 'v1' ? 'v1' : 'ia', { centro: true, raio: 20 }); c.aresta(`e-${id}`, 'sup', id, `M${x + 42} 280 V298`, 'spk'); });
  c.texto(420, 372, 'Hoje nenhum agente existe no produto: são módulos que a v1 transforma em agentes.', 'nota');
  c.texto(420, 390, 'Terracota: entra no piloto · lilás: restante da v1.', 'nota');

  c.texto(420, 450, 'QUEM CONSTRÓI · CLAUDE CODE (.claude/agents)', 'zt');
  c.no('sessao', 420, 466, 260, 50, 'Sessão principal', 'entende, decide, delega, comita', 'humano');
  const dev = [['d-mig', 'migrations-postgres', 'banco'], ['d-n8n', 'n8n-workflow', 'n8n'], ['d-portal', 'portal-export', 'portal'], ['d-inv', 'suites-invariantes', 'não-vazio'], ['d-rev', 'revisor-defeito-silencioso', 'revisão'], ['d-est', 'estado-e-handoff', 'fechamento'], ['d-exp', 'explorador', 'busca ampla']];
  dev.forEach(([id, t, s], i) => { const col = i % 4, lin = Math.floor(i / 4); c.no(id, 420 + col * 172, 560 + lin * 62, 160, 48, t, s, 'neutro'); });
  c.aresta('a-dev', 'sessao', 'd-mig', 'M550 516 V540 H500 V558', 'k');
  return c.svg(1140, 700, 'Organograma: o dono e os papéis humanos; os onze agentes do produto em torno do Supervisor; e os sete agentes de desenvolvimento do Claude Code.');
}
const DET_ORG = {
  dono: ['O dono', 'Hoje é Sócio, Analista e Técnico ao mesmo tempo (K3). Decide, aprova e paga as rodadas de medição. O gabarito do piloto é montado por ele (D4-1).'],
  socio: ['Sócio', 'Aprova o que vai para fora e o que passa de 3 ressalvas altas; recebe o escalonamento de pendência crítica vencida.'],
  analista: ['Analista', 'Decide a fila de decisão humana, libera dado em REVISÃO com justificativa, confere documento por documento.'],
  tecnico: ['Técnico', 'Aprova mudança técnica; quem propõe não aprova (1.F1). Separado do Sócio quando houver equipe (3.7, a contratar).'],
  revisor: ['Segundo revisor', 'Obrigatório no que vai para fora. No piloto, um analista da Partners a indicar (1.F2), que vê só os mandatos da Partners.'],
  leitura: ['Leitura', 'Só consulta, por mandato (papel existente, 0216).'],
  sup: ['Supervisor / Orquestrador', 'Distribui a 1ª rodada independente, consolida sem inventar consenso, decide sozinho só baixo impacto, notifica toda divergência (1.D4).'],
  aud: ['Auditor Independente', 'Revisa a execução dos outros agentes usando o motor, sem recalcular; até 3 tentativas, depois resumo e dossiê ao analista (1.D5).'],
  auto: ['Autoaprimoramento', 'Lê o histórico e propõe prompts e regras (fase A, 2.10); código só depois do gatilho (fase B, 4.1). Quem decide é o Técnico.'],
  capt: ['Captador', 'Lê os documentos e busca dados de fora: código primeiro, IA onde falhar, IA revisora. Funções no piloto, agente formal na v1 (2.1).'],
  conf: ['Conferidor', 'Cruza a contabilidade com as fontes externas e dá o veredito, guardando os dois valores (1.B5, 1.E1).'],
  merc: ['Mercado', 'Juro de cada contrato contra o BCB; despesa contra setor e região (1.E4).'],
  caixa: ['Caixa', 'Liquidez, giro e o fluxo de 13 semanas a partir do OFX e do aging (1.E3).'],
  div: ['Dívida', 'Mapa da dívida, covenants calculados, capacidade de pagamento, cruzamento com o Registrato (1.E2).'],
  risco: ['Risco', 'Processos, protestos, bureaus e dívida ativa (2.2).'],
  estr: ['Estrategista', 'Cortes, renegociação e propostas simuladas aos credores (2.3).'],
  entr: ['Entregas', 'Modelo, dossiê e apresentação, com a prova de cada número (2.6).'],
  sessao: ['Sessão principal', 'Entende, decide e delega ao especialista cuja linha casa com a tarefa. Quem comita é sempre a sessão principal, uma tarefa por vez.'],
  'd-mig': ['migrations-postgres', 'Migration, função SQL, catálogo da sonda e testes em Supabase/test/*.sql.'],
  'd-n8n': ['n8n-workflow', 'Geradores de workflow, N8N/lib, nós Code e a republicação.'],
  'd-portal': ['portal-export', 'Código do portal, export para Excel, endereços de célula e telas.'],
  'd-inv': ['suites-invariantes', 'Escreve um invariante e prova que ele não nasceu vazio: desliga a correção, conta os asserts que reprovam, religa.'],
  'd-rev': ['revisor-defeito-silencioso', 'Revisa um diff sob a lente do defeito que não produz erro. Nunca o autor da mudança.'],
  'd-est': ['estado-e-handoff', 'Atualiza ESTADO.md, o plano, a memória e o PR ao fim da rodada.'],
  'd-exp': ['explorador', 'Busca ampla em vários diretórios, só depois de o buscar.mjs vir vazio.'],
};

// ---------- montagem ----------
const atlas = paginaAtlas('hoje');
const DADOS = {
  docs: docs.map((d) => ({ p: d.p, g: d.g, t: d.t, md: d.md })),
  visuais: visuais.map((v) => ({ p: v.p, t: v.t, d: v.d })),
  arquivos, frentes, org: DET_ORG, github: GITHUB,
  det: Object.fromEntries(Object.entries(detalhesCaminho).filter(([k]) => /^\d\./.test(k)).map(([k, v]) => [k, { t: v.t, k: v.k, html: v.html }])),
};
// os HTML embutidos vão em <script type="text/plain"> para não serem interpretados na carga
const embutido = (id, html) => `<script type="text/plain" id="${id}">${html.replace(/<\/script/gi, '<\\/script')}</script>`;

const total = (e) => itens.filter((i) => i.estado === e).length;
const CSS = readFileSync(new URL('./central.css', import.meta.url), 'utf8');
const JS = readFileSync(new URL('./central.js', import.meta.url), 'utf8');
const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Central Oria</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;1,9..144,500&family=Inter+Tight:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap">
<style>${CSS_MESA}${CSS}</style>
</head>
<body>
<div class="app">
<aside class="lado" aria-label="Navegação">
  <div class="logo"><i></i><div><b>Central Oria</b><span>gerada em ${esc(hoje)}</span></div></div>
  <label class="busca"><span class="sr">Buscar na documentação</span><input id="q" type="search" placeholder="Buscar em ${docs.length} documentos…" autocomplete="off"></label>
  <nav class="menu">
    <a href="#inicio" data-r="inicio"><span>Início</span><small>objetivos e agora</small></a>
    <a href="#mapas" data-r="mapas"><span>Mapas</span><small>hoje · caminho · destino</small></a>
    <a href="#frentes" data-r="frentes"><span>Frentes</span><small>fases e trilhas do plano</small></a>
    <a href="#organograma" data-r="organograma"><span>Organograma</span><small>pessoas e agentes</small></a>
    <a href="#biblioteca" data-r="biblioteca"><span>Biblioteca</span><small>${docs.length} documentos</small></a>
  </nav>
  <div class="arvore" id="arvore" aria-label="Documentos"></div>
</aside>
<main class="palco" id="palco">

<section data-rota="inicio" class="pg">
  <header class="capa">
    <span class="olho">Oria Digital · tratamento de dados financeiros</span>
    <h1>Acelerar a reestruturação financeira num <em>ecossistema único</em>.</h1>
    <div class="md obj" data-md="obj"></div>
  </header>
  <div class="kpis">
    <a class="kpi" href="#frentes"><b>${itens.length}</b><span>itens no plano de execução</span></a>
    <a class="kpi" href="#frentes"><b>${numerosAtlas.g0}</b><span>exigidos antes do 1º mandato real (G0)</span></a>
    <a class="kpi" href="#mapas"><b>11</b><span>agentes no produto, nenhum construído ainda</span></a>
    <a class="kpi" href="#biblioteca"><b>${docs.length}</b><span>documentos na biblioteca</span></a>
  </div>
  <div class="grade2">
    <article class="bloco"><span class="olho">O problema e a proposta</span><div class="md" data-md="problema"></div></article>
    <article class="bloco"><span class="olho">Onde estamos agora</span><h3>Prioridade em vigor: A → B → C</h3>
      <ol class="passos"><li><b>A</b><span><strong>Fontes públicas grátis.</strong> Em curso: cópia de segurança, base comum e dados de mercado (BCB, juros PJ e IBGE em produção).</span></li><li><b>B</b><span><strong>Book confiável.</strong> Bases volumosas, aging, OFX, linha com endereço, Registrato, SPED, Excel ligado à página.</span></li><li><b>C</b><span><strong>Conferência e análises.</strong> Cruzamento externo, vetos do portão, motor de dívida, caixa e juro × mercado.</span></li></ol>
      <div class="md proximos" data-md="proximos"></div>
      <div class="barra3" role="img" aria-label="${total('feito')} feitos, ${total('corrigir')} existem e mudam, ${total('desenvolver')} a construir"><i class="f" style="flex:${total('feito')}"></i><i class="c" style="flex:${total('corrigir')}"></i><i class="d" style="flex:${total('desenvolver')}"></i></div>
      <p class="legenda-b"><span class="f"></span>${total('feito')} feitos <span class="c"></span>${total('corrigir')} existem e mudam <span class="d"></span>${total('desenvolver')} a construir</p>
    </article>
  </div>
  <article class="bloco"><span class="olho">Como o negócio ganha dinheiro</span><div class="md" data-md="receitas"></div></article>
  <div class="atalhos">${[['Business Plan/README.md', 'Business Plan', 'o negócio e as decisões'], ['Business Plan/06_execucao/PLANO_DE_EXECUCAO.md', 'Plano de execução', 'o que falta, com critério de pronto'], ['ESTADO.md', 'Estado do projeto', 'a rodada mais recente'], ['Business Plan/03_agentes/AGENTES.md', 'Agentes', 'catálogo e status real'], ['Arquitetura do Sistema/3 Estado e Execução/COMO_O_SISTEMA_FUNCIONA.md', 'Como o sistema funciona', 'em linguagem simples'], ['CLAUDE.md', 'Regras do projeto', 'as sete regras']].map(([p, t, s]) => `<button type="button" class="atalho" data-abrir="${esc(p)}"><b>${esc(t)}</b><span>${esc(s)}</span></button>`).join('')}</div>
</section>

<section data-rota="mapas" class="pg pg-cheia" hidden>
  <div class="cab-pg"><div><h2>Mapas do sistema</h2><p>O atlas completo: o que roda hoje, o caminho do plano e o Oria pronto. Clique nas peças; use o passo a passo.</p></div>
  <div class="vis">${visuais.map((v, i) => `<button type="button" class="bt" data-visual="${i}">${esc(v.t)}</button>`).join('')}</div></div>
  <iframe id="quadro-atlas" title="Atlas Oria" class="quadro"></iframe>
</section>

<section data-rota="visual" class="pg pg-cheia" hidden>
  <div class="cab-pg"><div><h2 id="visual-t"></h2><p id="visual-d"></p></div><a class="bt" href="#mapas">Voltar aos mapas</a></div>
  <iframe id="quadro-visual" title="Documento visual" class="quadro"></iframe>
</section>

<section data-rota="frentes" class="pg" hidden>
  <div class="cab-pg"><div><h2>Frentes de trabalho</h2><p>As fases e trilhas do plano de execução, item a item. A barra mostra quanto já existe; clique num item para ver de que ele depende, o que destrava e o critério de pronto.</p></div></div>
  <div class="frentes" id="frentes"></div>
</section>

<section data-rota="organograma" class="pg" hidden>
  <div class="cab-pg"><div><h2>Organograma</h2><p>Quem decide, os agentes que o produto vai ter e os agentes que constroem o sistema hoje. Clique em qualquer peça.</p></div></div>
  <div class="mesa" data-cena="org"><div class="rolar">${organograma()}</div></div>
</section>

<section data-rota="biblioteca" class="pg" hidden>
  <div class="cab-pg"><div><h2>Biblioteca</h2><p>Toda a documentação versionada no repositório, renderizada aqui. Use a busca à esquerda ou navegue pelos grupos.</p></div></div>
  <div id="grupos" class="grupos"></div>
  <h3 class="sub-h">Documentos visuais vigentes</h3>
  <div class="grupos">${visuais.map((v, i) => `<button type="button" class="doc-c" data-visual="${i}"><b>${esc(v.t)}</b><span>${esc(v.d)}</span><code>${esc(v.p)}</code></button>`).join('')}</div>
  <h3 class="sub-h">Arquivos (abrem no GitHub)</h3>
  <ul class="arqs">${arquivos.map((a) => `<li><span class="ext">${a.ext}</span><a href="${GITHUB}${a.p.split('/').map(encodeURIComponent).join('/')}" target="_blank" rel="noopener">${esc(a.p)}</a></li>`).join('')}</ul>
</section>

<section data-rota="doc" class="pg" hidden>
  <div class="doc-topo"><span class="olho" id="doc-g"></span><div class="doc-acoes"><button type="button" class="bt" id="doc-voltar">Voltar</button><a class="bt" id="doc-gh" target="_blank" rel="noopener">Abrir no GitHub</a></div></div>
  <div class="doc-corpo"><nav class="toc" id="toc" aria-label="Neste documento"></nav><article class="md doc" id="doc"></article></div>
</section>

<section data-rota="busca" class="pg" hidden>
  <div class="cab-pg"><div><h2 id="busca-t">Busca</h2><p id="busca-n"></p></div></div>
  <ol class="resultados" id="resultados"></ol>
</section>

</main>
</div>
<aside id="gaveta" hidden aria-label="Detalhe"><button type="button" id="fechar" aria-label="Fechar o detalhe">×</button><div id="gcorpo" style="display:grid;gap:12px"></div></aside>
<script>window.__C__=${JSON.stringify({ ...DADOS, obj: OBJ, problema: PROBLEMA, proximos: PROXIMOS, receitas: RECEITAS }).replace(/</g, '\\u003c')};</script>
${embutido('html-atlas', atlas)}
${visuais.map((v, i) => embutido(`html-visual-${i}`, v.html)).join('\n')}
<script>${JS}</script>
</body>
</html>
`;
mkdirSync(new URL('./saida/', import.meta.url), { recursive: true });
writeFileSync(SAIDA, html);
console.log('ok', docs.length, 'documentos', (html.length / 1e6).toFixed(2), 'MB', fileURLToPath(SAIDA));
