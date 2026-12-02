// Atlas Oria: três vistas (Hoje, Caminho, Destino) num só arquivo.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CSS, JS } from './motor.mjs';
import { vistaHoje, CSS_HOJE } from './v-hoje.mjs';
import { vistaCaminho, CSS_CAMINHO } from './v-caminho.mjs';
import { vistaDestino, CSS_DESTINO } from './v-destino.mjs';

// Uso: node gerar-atlas.mjs <prefixo-de-saída>  →  <prefixo>-hoje.html, -caminho.html, -destino.html
const REPO = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const hoje = vistaHoje(REPO);
const cam = vistaCaminho();
const des = vistaDestino();
const detalhes = { hoje: hoje.detalhes.hoje, caminho: cam.detalhes.caminho, destino: des.detalhes.destino };
const alias = { metro: 'hoje', regua: 'caminho', laco: 'destino', quem: 'destino' };
const passos = { ...hoje.passos, ...cam.passos, ...des.passos };

export function paginaAtlas(inicio) {
  const aba = (v, k, nm, num, rot) => `<a class="aba" href="#${v}" aria-current="${v === inicio ? 'page' : 'false'}"><span class="k">${k}</span><span class="nm">${nm}</span><span class="num"><b>${num}</b><span>${rot}</span></span></a>`;
  return `<title>Atlas Oria</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;1,9..144,500&family=Inter+Tight:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap">
<style>${CSS}${CSS_HOJE}${CSS_CAMINHO}${CSS_DESTINO}</style>
<header class="heroi gut"><div class="larg">
  <span class="marca"><i></i>Oria Digital · Atlas do sistema · 02/12/2026</span>
  <h1>Onde estamos, o caminho e <em>o destino</em>.</h1>
  <p class="tese">Três mapas do mesmo sistema: o que roda hoje em produção, os ${cam.numeros.itens} itens do plano que levam ao produto, e o Oria pronto. Clique em qualquer peça para abrir o detalhe; use o passo a passo para ver uma parte de cada vez.</p>
  <nav class="abas" aria-label="Vistas do atlas">
    ${aba('hoje', '1 · Hoje', 'O que roda', '63', 'nós na ingestão, 4 workflows')}
    ${aba('caminho', '2 · Caminho', 'O plano', String(cam.numeros.itens), `itens · ${cam.numeros.g0} antes do 1º mandato`)}
    ${aba('destino', '3 · Destino', 'O Oria pronto', '11', 'agentes num ciclo fechado')}
  </nav>
</div></header>
<span id="topo-vista"></span>
<main class="gut"><div class="larg">
  <section class="vista" data-vista="hoje" aria-label="Hoje">${hoje.html}</section>
  <section class="vista" data-vista="caminho" aria-label="Caminho" hidden>${cam.html}</section>
  <section class="vista" data-vista="destino" aria-label="Destino" hidden>${des.html}</section>
  <footer class="rodape">
    <p>Lido do repositório: <code>N8N/workflow*.json</code>, <code>portal/src</code>, <code>.github/workflows</code>, <code>Business Plan/06_execucao/PLANO_DE_EXECUCAO.md</code> (itens, dependências e ondas, sem cópia à mão), o workflow v0.3.0, o catálogo de agentes e a Espec. 15. Situação de produção do <code>ESTADO.md</code>, sessão 140 (25/11/2026); o banco não foi consultado, e quem responde por ele é a sonda <code>fn_instalacao_conferir()</code>.</p>
    <p>Nada aqui foi decidido por este atlas: onde o registro está em aberto (a plataforma, o primeiro cliente além da Partners, os preços), o atlas diz que está em aberto.</p>
  </footer>
</div></main>
<aside id="gaveta" hidden aria-label="Detalhe"><button type="button" id="fechar" aria-label="Fechar o detalhe">×</button><div id="gcorpo" style="display:grid;gap:12px"></div></aside>
<script>window.__ATLAS__=${JSON.stringify({ detalhes, passos, inicio, alias })};</script>
<script>${JS}</script>
`;
}
export const numerosAtlas = cam.numeros;
export const detalhesCaminho = cam.detalhes.caminho;

// Rodado direto (não importado): escreve as três vistas.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const SAIDA_BASE = process.argv[2];
  if (!SAIDA_BASE) { console.error('uso: node gerar-atlas.mjs <prefixo-de-saída>'); process.exit(2); }
  for (const v of ['hoje', 'caminho', 'destino']) writeFileSync(`${SAIDA_BASE}-${v}.html`, paginaAtlas(v));
  console.log('ok', JSON.stringify(cam.numeros), 'bytes', paginaAtlas('hoje').length);
}
