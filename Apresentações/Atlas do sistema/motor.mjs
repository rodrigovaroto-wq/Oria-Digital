// Motor comum do Atlas Oria: tela escura (a "mesa"), nós, arestas, passo a passo e painel de detalhe.
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- construtor de cena ----------
export function cena() {
  const nos = {}, partes = [], arestas = [], fundo = [];
  const api = {
    nos,
    // tipo: neutro | ia | ok | humano | portao | v1 | cond | dado
    no(id, x, y, w, h, rotulo, sub = '', tipo = 'neutro', extra = {}) {
      nos[id] = { id, x, y, w, h };
      const r = extra.raio ?? 8;
      let g = `<g class="nd t-${tipo}${extra.cls ? ' ' + extra.cls : ''}" data-id="${id}" tabindex="0" role="button" aria-label="${esc(rotulo + (sub ? ', ' + sub : ''))}">`;
      g += `<rect class="cx" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
      const big = extra.grande;
      const ty = extra.topo ? y + 36 : sub ? y + h / 2 - (big ? 4 : 2) : y + h / 2 + 5;
      const tx = extra.centro ? x + w / 2 : x + 14;
      const anc = extra.centro ? ' text-anchor="middle"' : '';
      if (extra.icone) g += `<g transform="translate(${x + 14} ${y + h / 2 - 9})">${extra.icone}</g>`;
      const dx = extra.icone ? 28 : 0;
      g += `<text class="rot${big ? ' big' : ''}" x="${tx + dx}" y="${ty}"${anc}>${esc(rotulo)}</text>`;
      if (sub) g += `<text class="sub" x="${tx + dx}" y="${ty + (big ? 20 : 16)}"${anc}>${esc(sub)}</text>`;
      if (extra.selo) g += `<text class="selo s-${extra.selo[0]}" x="${x + w - 10}" y="${y + 14}" text-anchor="end">${esc(extra.selo[1])}</text>`;
      g += '</g>';
      partes.push(g);
      return nos[id];
    },
    // círculo (estação, núcleo)
    circulo(id, cx, cy, r, rotulo, sub, tipo = 'neutro', extra = {}) {
      nos[id] = { id, x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, cx, cy, r };
      let g = `<g class="nd t-${tipo}${extra.cls ? ' ' + extra.cls : ''}" data-id="${id}" tabindex="0" role="button" aria-label="${esc(rotulo)}">`;
      g += `<circle class="cx" cx="${cx}" cy="${cy}" r="${r}"/>`;
      if (extra.dentro !== false && rotulo) {
        g += `<text class="rot${extra.grande ? ' big' : ''}" x="${cx}" y="${cy + (sub ? -2 : 5)}" text-anchor="middle">${esc(rotulo)}</text>`;
        if (sub) g += `<text class="sub" x="${cx}" y="${cy + 16}" text-anchor="middle">${esc(sub)}</text>`;
      }
      g += '</g>';
      partes.push(g);
      return nos[id];
    },
    zona(x, y, w, h, titulo, cls = '') {
      fundo.push(`<rect class="zona ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/>` + (titulo ? `<text class="zt" x="${x + 18}" y="${y + 24}">${esc(titulo)}</text>` : ''));
    },
    // aresta: d explícito; cls: n (neutra) | ac (IA) | ri (falha) | ok | k (tracejada) | in
    aresta(id, a, b, d, cls = 'n', rotulo, rx, ry) {
      arestas.push({ id, a, b });
      const mk = { n: 'mn', ac: 'mac', ri: 'mri', ok: 'mok', k: 'mn', in: 'min' }[cls] || 'mn';
      partes.unshift(`<path class="ed e-${cls}" data-id="${id}" data-a="${a}" data-b="${b}" d="${d}"${cls === 'spk' ? '' : ` marker-end="url(#${mk})"`}/>` + (rotulo ? `<text class="er" data-id="${id}" x="${rx}" y="${ry}" text-anchor="middle">${esc(rotulo)}</text>` : ''));
    },
    linha(d, cls = 'guia') { fundo.push(`<path class="${cls}" d="${d}"/>`); },
    texto(x, y, t, cls = 'nota', anc = 'start') { partes.push(`<text class="${cls}" x="${x}" y="${y}" text-anchor="${anc}">${esc(t)}</text>`); },
    bruto(s) { partes.push(s); },
    svg(w, h, rotuloAria) {
      return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(rotuloAria)}">
<defs>
<pattern id="pontos" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.2" class="ponto"/></pattern>
${['mn', 'mac', 'mri', 'mok', 'min'].map((m) => `<marker id="${m}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="${m}"/></marker>`).join('')}
</defs>
<rect width="${w}" height="${h}" fill="url(#pontos)"/>
${fundo.join('\n')}
${partes.join('\n')}
</svg>`;
    },
    arestas,
  };
  return api;
}

// curva suave entre dois pontos (horizontal)
export const curvaH = (x1, y1, x2, y2) => { const dx = Math.max(30, Math.abs(x2 - x1) * 0.45); return `M${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`; };
export const curvaV = (x1, y1, x2, y2) => { const dy = Math.max(30, Math.abs(y2 - y1) * 0.45); return `M${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`; };

// ---------- CSS ----------
export const CSS = `
:root{
  --papel:#f6f4ef; --folha:#fcfbf8; --tinta:#11161d; --tinta2:#6e6a62; --linha:#d2cdc1; --linha2:#e6e1d6;
  --acento:#b6482f; --ok:#3a643c; --info:#2f5b6f; --serie:#563965; --alerta:#805a1e; --risco:#78223a;
  --f-doc:"Fraunces", ui-serif, Georgia, serif; --f-corpo:"Inter Tight", ui-sans-serif, system-ui, sans-serif; --f-dado:"JetBrains Mono", ui-monospace, monospace;
  /* a mesa: um visual só, escuro, nos dois temas */
  --m-fundo:#10151b; --m-ponto:#212934; --m-zona:#141a21; --m-zborda:#252d38; --m-no:#1a212a; --m-borda:#34404d; --m-tx:#efeae0; --m-tx2:#99948a;
  --m-ac:#ec9a83; --m-acf:#3b241e; --m-ok:#9fcb9d; --m-okf:#1b2a1e; --m-in:#8fc0d4; --m-inf:#162630; --m-se:#c6a9d6; --m-sef:#261e2d;
  --m-al:#ddb673; --m-alf:#2f2717; --m-ri:#e59fb1; --m-rif:#331d25;
}
@media (prefers-color-scheme: dark){ :root:not([data-theme="light"]){
  --papel:#14181e; --folha:#1a1f26; --tinta:#ece7dc; --tinta2:#a39e93; --linha:#3a414b; --linha2:#2a3039;
  --acento:#e8937c; --ok:#9cc79a; --info:#8fbcd0; --serie:#c3a6d2; --alerta:#d9b26e; --risco:#e09aac; color-scheme:dark } }
:root[data-theme="dark"]{
  --papel:#14181e; --folha:#1a1f26; --tinta:#ece7dc; --tinta2:#a39e93; --linha:#3a414b; --linha2:#2a3039;
  --acento:#e8937c; --ok:#9cc79a; --info:#8fbcd0; --serie:#c3a6d2; --alerta:#d9b26e; --risco:#e09aac; color-scheme:dark }
[hidden]{ display:none !important }
html{ scroll-behavior:smooth }
@media (prefers-reduced-motion: reduce){ html{ scroll-behavior:auto } }
body{ background:var(--papel); color:var(--tinta); font-family:var(--f-corpo); font-size:15px; line-height:1.55 }
.gut{ padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)) }
.larg{ max-width:1440px; margin:0 auto }
code{ font-family:var(--f-dado); font-size:.86em }
:focus-visible{ outline:2px solid var(--acento); outline-offset:2px }

/* ----- herói ----- */
.heroi{ background:var(--m-fundo); color:var(--m-tx); margin-top:calc(-1 * env(safe-area-inset-top, 0px)); padding-top:calc(env(safe-area-inset-top, 0px) + 40px); padding-bottom:36px; position:relative; overflow:hidden }
.heroi::before{ content:""; position:absolute; inset:0; background-image:radial-gradient(var(--m-ponto) 1.2px, transparent 1.3px); background-size:24px 24px; opacity:.9; pointer-events:none }
.heroi .larg{ position:relative; display:grid; gap:22px }
.marca{ display:flex; align-items:center; gap:10px; font:500 12px var(--f-dado); letter-spacing:.12em; text-transform:uppercase; color:var(--m-tx2) }
.marca i{ width:8px; height:8px; border-radius:50%; background:var(--m-ac); box-shadow:0 0 0 4px var(--m-acf) }
.heroi h1{ font-family:var(--f-doc); font-weight:500; font-size:clamp(34px,5.4vw,64px); line-height:1.02; letter-spacing:-.025em; margin:0; max-width:16ch; text-wrap:balance }
.heroi h1 em{ font-style:italic; color:var(--m-ac) }
.heroi p.tese{ margin:0; max-width:60ch; color:var(--m-tx2); font-size:16px }
.abas{ display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:6px }
@media (max-width:820px){ .abas{ grid-template-columns:minmax(0,1fr) } }
.aba{ display:grid; gap:4px; text-decoration:none; color:var(--m-tx); background:rgba(255,255,255,.025); border:1px solid var(--m-zborda); border-radius:14px; padding:16px 18px; transition:border-color .2s, background .2s; min-width:0 }
.aba:hover{ border-color:var(--m-borda); background:rgba(255,255,255,.05) }
.aba[aria-current="page"]{ border-color:var(--m-ac); background:linear-gradient(180deg, rgba(236,154,131,.10), rgba(236,154,131,.02)) }
.aba .k{ font:500 11px var(--f-dado); letter-spacing:.1em; text-transform:uppercase; color:var(--m-tx2) }
.aba .nm{ font-family:var(--f-doc); font-size:24px; line-height:1.1 }
.aba .num{ display:flex; align-items:baseline; gap:8px; margin-top:6px; font-variant-numeric:tabular-nums }
.aba .num b{ font:500 34px/1 var(--f-doc); color:var(--m-tx) }
.aba[aria-current="page"] .num b{ color:var(--m-ac) }
.aba .num span{ font-size:13px; color:var(--m-tx2) }

/* ----- vista ----- */
.vista{ padding-block:40px 64px; display:grid; gap:28px }
.cab{ display:grid; grid-template-columns:minmax(0,1fr) auto; gap:16px 24px; align-items:end }
@media (max-width:820px){ .cab{ grid-template-columns:minmax(0,1fr) } }
.cab h2{ font-family:var(--f-doc); font-weight:500; font-size:clamp(26px,3.2vw,38px); line-height:1.1; letter-spacing:-.015em; margin:0; text-wrap:balance }
.cab p{ margin:6px 0 0; color:var(--tinta2); max-width:70ch }
.acoes{ display:flex; gap:8px; flex-wrap:wrap }
.bt{ font:600 13.5px var(--f-corpo); border-radius:999px; padding:9px 16px; cursor:pointer; border:1px solid var(--linha); background:var(--folha); color:var(--tinta); display:inline-flex; align-items:center; gap:8px }
.bt.pri{ background:var(--tinta); color:var(--papel); border-color:var(--tinta) }
.bt .tri{ width:0; height:0; border-left:8px solid currentColor; border-top:5px solid transparent; border-bottom:5px solid transparent }

/* ----- a mesa ----- */
.mesa{ position:relative; background:var(--m-fundo); border-radius:18px; overflow:hidden; box-shadow:0 1px 0 rgba(255,255,255,.04) inset, 0 24px 60px -30px rgba(0,0,0,.45) }
.mesa .rolar{ overflow-x:auto; -webkit-overflow-scrolling:touch }
.mesa svg{ display:block; width:100%; height:auto; min-width:1040px }
.mesa .ponto{ fill:var(--m-ponto) }
.legenda{ display:flex; flex-wrap:wrap; gap:8px 20px; padding:12px 20px 16px; font-size:12.5px; color:var(--m-tx2); border-top:1px solid var(--m-zborda) }
.legenda span{ display:inline-flex; align-items:center; gap:7px }
.legenda i{ width:14px; height:14px; border-radius:4px; border:1.5px solid var(--m-borda); background:var(--m-no) }
.legenda i.ia{ border-color:var(--m-ac); background:var(--m-acf) } .legenda i.ok{ border-color:var(--m-ok); background:var(--m-okf) }
.legenda i.hu{ border-color:var(--m-al); background:var(--m-alf) } .legenda i.po{ border-color:var(--m-in); background:var(--m-inf) }
.legenda i.v1{ border-color:var(--m-se); background:var(--m-sef) } .legenda i.co{ border-style:dashed; border-color:var(--m-ri); background:transparent }
.legenda i.ln{ height:0; border:0; border-top:2px solid var(--m-ri); border-radius:0 } .legenda i.lk{ height:0; border:0; border-top:2px dashed var(--m-tx2); border-radius:0 }
.mesa .dica{ position:absolute; right:16px; top:14px; font:500 11px var(--f-dado); letter-spacing:.08em; text-transform:uppercase; color:var(--m-tx2); pointer-events:none }

/* svg da mesa */
.mesa svg text{ fill:var(--m-tx) }
.zona{ fill:var(--m-zona); stroke:var(--m-zborda); stroke-width:1 }
.zona.trac{ fill:none; stroke-dasharray:4 5 }
.zt{ font:600 11px var(--f-dado); letter-spacing:.12em; fill:var(--m-tx2) !important }
.nota{ font:italic 400 12px var(--f-corpo); fill:var(--m-tx2) !important }
.nota-r{ font:italic 400 12px var(--f-corpo); fill:var(--m-ri) !important }
.nota-a{ font:italic 400 12px var(--f-corpo); fill:var(--m-ac) !important }
.titulo-m{ font:500 22px var(--f-doc); fill:var(--m-tx) }
.num-m{ font:500 13px var(--f-dado); fill:var(--m-tx2) !important }
.guia{ fill:none; stroke:var(--m-zborda); stroke-width:1.2 }
.guia.anel{ stroke:var(--m-borda); stroke-dasharray:2 6 }
.nd{ cursor:pointer; transition:opacity .25s }
.nd .cx{ fill:var(--m-no); stroke:var(--m-borda); stroke-width:1.3; transition:stroke .2s, stroke-width .2s }
.nd .rot{ font:600 13.5px var(--f-corpo) } .nd .rot.big{ font:500 19px var(--f-doc) }
.nd .sub{ font:400 10.5px var(--f-dado); fill:var(--m-tx2) !important }
.nd .selo{ font:600 9px var(--f-dado); letter-spacing:.06em }
.s-p{ fill:var(--m-in) !important } .s-v{ fill:var(--m-se) !important } .s-c{ fill:var(--m-ri) !important } .s-e{ fill:var(--m-ok) !important } .s-f{ fill:var(--m-al) !important }
.t-ia .cx{ fill:var(--m-acf); stroke:var(--m-ac) }
.t-ok .cx{ fill:var(--m-okf); stroke:var(--m-ok) }
.t-humano .cx{ fill:var(--m-alf); stroke:var(--m-al) }
.t-portao .cx{ fill:var(--m-inf); stroke:var(--m-in) }
.t-v1 .cx{ fill:var(--m-sef); stroke:var(--m-se) }
.t-cond .cx{ fill:transparent; stroke:var(--m-ri); stroke-dasharray:5 4 }
.t-falha .cx{ fill:var(--m-rif); stroke:var(--m-ri) }
.t-fantasma .cx{ fill:transparent; stroke:var(--m-zborda); stroke-dasharray:3 4 }
.nd:hover .cx, .nd:focus-visible .cx{ stroke-width:2.4 }
.ed{ fill:none; stroke:var(--m-tx2); stroke-width:1.5; opacity:.75; transition:opacity .25s, stroke-width .25s }
.e-ac{ stroke:var(--m-ac) } .e-ri{ stroke:var(--m-ri) } .e-ok{ stroke:var(--m-ok) } .e-in{ stroke:var(--m-in) } .e-k{ stroke-dasharray:5 5 }
.mn{ fill:var(--m-tx2) } .mac{ fill:var(--m-ac) } .mri{ fill:var(--m-ri) } .mok{ fill:var(--m-ok) } .min{ fill:var(--m-in) }
.er{ font:italic 400 11.5px var(--f-corpo); fill:var(--m-tx2) !important; paint-order:stroke; stroke:var(--m-fundo); stroke-width:5px }
.prin{ stroke-dasharray:6 7; animation:fluir 1.6s linear infinite }
@keyframes fluir{ to{ stroke-dashoffset:-26 } }
/* foco: passo a passo ou seleção */
svg.foco .nd{ opacity:.16 } svg.foco .ed, svg.foco .er{ opacity:.06 } svg.foco .guia{ opacity:.4 }
svg.foco .nd.on{ opacity:1 } svg.foco .nd.on .cx{ stroke-width:2.4 }
svg.foco .ed.on{ opacity:1; stroke-width:2.2; stroke-dasharray:7 7; animation:fluir 1s linear infinite } svg.foco .er.on{ opacity:1 }
svg.foco .nd.sel .cx{ stroke:var(--m-tx); stroke-width:2.6 }
@media (prefers-reduced-motion: reduce){ .prin, svg.foco .ed.on{ animation:none } .nd, .ed{ transition:none } }

/* ----- passo a passo ----- */
.passo{ position:absolute; left:16px; bottom:16px; width:min(420px, calc(100% - 32px)); background:rgba(16,21,27,.94); border:1px solid var(--m-borda); border-radius:14px; padding:16px 18px 14px; color:var(--m-tx); display:grid; gap:8px; backdrop-filter:blur(6px); box-shadow:0 18px 40px -18px rgba(0,0,0,.7) }
.passo[hidden]{ display:none }
.passo .k{ font:600 11px var(--f-dado); letter-spacing:.1em; text-transform:uppercase; color:var(--m-ac) }
.passo h3{ margin:0; font:500 22px/1.15 var(--f-doc) }
.passo p{ margin:0; font-size:14px; color:#cfc9be }
.passo .ctl{ display:flex; gap:8px; align-items:center; margin-top:4px }
.passo .ctl button{ font:600 13px var(--f-corpo); color:var(--m-tx); background:transparent; border:1px solid var(--m-borda); border-radius:999px; padding:6px 14px; cursor:pointer }
.passo .ctl button.pri{ background:var(--m-tx); color:var(--m-fundo); border-color:var(--m-tx) }
.passo .pontos{ display:flex; gap:5px; margin-left:auto } .passo .pontos i{ width:6px; height:6px; border-radius:50%; background:var(--m-borda) } .passo .pontos i.on{ background:var(--m-ac) }
@media (max-width:700px){ .passo{ position:static; width:auto; margin:12px; } }

/* ----- painel de detalhe ----- */
#gaveta{ position:fixed; z-index:30; top:calc(env(safe-area-inset-top, 0px) + 16px); right:calc(env(safe-area-inset-right, 0px) + 16px); bottom:calc(env(safe-area-inset-bottom, 0px) + 16px); width:min(400px, calc(100vw - 32px)); overflow:auto; background:var(--folha); color:var(--tinta); border:1px solid var(--linha); border-radius:16px; padding:22px 22px 26px; box-shadow:0 30px 80px -30px rgba(0,0,0,.45); display:grid; gap:12px; align-content:start }
#gaveta[hidden]{ display:none }
#gaveta .k{ font:600 11px var(--f-dado); letter-spacing:.1em; text-transform:uppercase; color:var(--tinta2) }
#gaveta h3{ margin:0; font:500 26px/1.12 var(--f-doc); text-wrap:balance; padding-right:36px }
#gaveta p{ margin:0; font-size:14.5px }
#gaveta ul{ margin:0; padding-left:18px; font-size:14px; display:grid; gap:4px }
#gaveta dl{ margin:0; display:grid; gap:10px } #gaveta dt{ font:600 11px var(--f-dado); letter-spacing:.08em; text-transform:uppercase; color:var(--tinta2) } #gaveta dd{ margin:0; font-size:14px }
#fechar{ position:absolute; top:16px; right:16px; width:32px; height:32px; border-radius:50%; border:1px solid var(--linha); background:var(--papel); color:var(--tinta); font:400 20px/1 var(--f-corpo); cursor:pointer }
.chips{ display:flex; flex-wrap:wrap; gap:6px }
.chip{ font:500 12px var(--f-dado); border:1px solid var(--linha); border-radius:6px; padding:3px 8px; background:var(--papel); color:var(--tinta); cursor:pointer }
.chip.estatico{ cursor:default }
.fase{ display:inline-flex; align-items:center; gap:6px; font:600 11px var(--f-dado); letter-spacing:.06em; text-transform:uppercase; padding:3px 9px; border-radius:999px; border:1px solid currentColor; width:max-content }
.f-existe{ color:var(--ok) } .f-piloto{ color:var(--info) } .f-v1{ color:var(--serie) } .f-f3{ color:var(--alerta) } .f-cond{ color:var(--risco) } .f-hoje{ color:var(--acento) }

/* ----- blocos de apoio ----- */
.duas{ display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr)); gap:20px }
.cartao{ background:var(--folha); border:1px solid var(--linha); border-radius:16px; padding:20px 22px; display:grid; gap:10px; align-content:start; min-width:0 }
.cartao h3{ margin:0; font:500 22px/1.15 var(--f-doc) }
.cartao p{ margin:0; color:var(--tinta2); font-size:14px }
.olho{ font:600 11px var(--f-dado); letter-spacing:.1em; text-transform:uppercase; color:var(--tinta2) }
.rodape{ border-top:1px solid var(--linha); padding-block:20px 40px; font-size:13px; color:var(--tinta2) }
.rodape p{ margin:0 0 4px; max-width:110ch }
`;

// ---------- JS do motor ----------
export const JS = `
const ATLAS = window.__ATLAS__;
const e=(s)=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const gaveta=document.getElementById('gaveta'), corpoG=document.getElementById('gcorpo');
function limpar(svg){svg.classList.remove('foco');svg.querySelectorAll('.on,.sel').forEach(n=>n.classList.remove('on','sel'))}
function acender(svg,nos,arestas,sel){limpar(svg);svg.classList.add('foco');
  const N=new Set(nos);svg.querySelectorAll('.nd').forEach(g=>{if(N.has(g.dataset.id))g.classList.add('on');if(g.dataset.id===sel)g.classList.add('sel')});
  const A=arestas?new Set(arestas):null;
  svg.querySelectorAll('.ed,.er').forEach(p=>{const ok=A?A.has(p.dataset.id):(N.has(p.dataset.a)&&N.has(p.dataset.b));if(ok)p.classList.add('on')})}
function vizinhos(svg,id){const s=new Set([id]);svg.querySelectorAll('.ed').forEach(p=>{if(p.dataset.a===id)s.add(p.dataset.b);if(p.dataset.b===id)s.add(p.dataset.a)});return s}
function abrirDetalhe(vista,id,svg){const d=(ATLAS.detalhes[ATLAS.alias[vista]||vista]||{})[id];if(!d)return;
  corpoG.innerHTML=(d.k?'<span class="k">'+e(d.k)+'</span>':'')+'<h3>'+e(d.t)+'</h3>'+(d.fase?'<span class="fase f-'+d.fase[0]+'">'+e(d.fase[1])+'</span>':'')+(d.html||'');
  gaveta.hidden=false;if(svg){const v=vizinhos(svg,id);acender(svg,[...v],null,id)}}
function fecharDetalhe(){gaveta.hidden=true;document.querySelectorAll('.mesa svg').forEach(limpar);document.querySelectorAll('.passo').forEach(p=>p.hidden=true)}
document.getElementById('fechar').addEventListener('click',fecharDetalhe);
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')fecharDetalhe()});
// passo a passo
const passoAtual={};
function mostrarPasso(vista,i){const mesa=document.querySelector('.mesa[data-cena="'+vista+'"]');const svg=mesa.querySelector('svg');const passos=ATLAS.passos[vista];
  i=Math.max(0,Math.min(passos.length-1,i));passoAtual[vista]=i;const p=passos[i];const card=mesa.querySelector('.passo');card.hidden=false;gaveta.hidden=true;
  card.querySelector('.k').textContent='Passo '+(i+1)+' de '+passos.length;card.querySelector('h3').textContent=p.t;card.querySelector('p').textContent=p.x;
  card.querySelector('.pontos').innerHTML=passos.map((_,j)=>'<i'+(j===i?' class="on"':'')+'></i>').join('');
  card.querySelector('[data-p="ant"]').disabled=i===0;card.querySelector('[data-p="prox"]').textContent=i===passos.length-1?'Ver tudo':'Próximo';
  acender(svg,p.nos,p.arestas||null)}
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-tour]');if(b){mostrarPasso(b.dataset.tour,0);document.querySelector('.mesa[data-cena="'+b.dataset.tour+'"]').scrollIntoView({block:'center'});return}
  const c=ev.target.closest('.passo [data-p]');if(c){const v=c.closest('.mesa').dataset.cena;const n=ATLAS.passos[v].length;
    if(c.dataset.p==='ant')mostrarPasso(v,passoAtual[v]-1);else if(c.dataset.p==='prox'){if(passoAtual[v]>=n-1){fecharDetalhe()}else mostrarPasso(v,passoAtual[v]+1)}else fecharDetalhe();return}
  const tudo=ev.target.closest('[data-tudo]');if(tudo){fecharDetalhe();return}
  const nd=ev.target.closest('.mesa .nd');if(nd){const mesa=nd.closest('.mesa');mesa.querySelector('.passo')&&(mesa.querySelector('.passo').hidden=true);abrirDetalhe(mesa.dataset.cena,nd.dataset.id,nd.closest('svg'));return}
  const ch=ev.target.closest('[data-det]');if(ch){const [v,id]=ch.dataset.det.split('|');const svg=document.querySelector('.mesa[data-cena="'+v+'"] svg');abrirDetalhe(v,id,svg);return}
});
document.addEventListener('keydown',ev=>{const nd=ev.target.closest&&ev.target.closest('.nd');if(nd&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();nd.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
  const vis=[...document.querySelectorAll('.mesa .passo')].find(p=>!p.hidden);if(!vis)return;const v=vis.closest('.mesa').dataset.cena;
  if(ev.key==='ArrowRight'){ev.preventDefault();mostrarPasso(v,passoAtual[v]+1)}if(ev.key==='ArrowLeft'){ev.preventDefault();mostrarPasso(v,passoAtual[v]-1)}});
// rotas
function rota(){const h=(location.hash||'').slice(1);const v=['hoje','caminho','destino'].includes(h)?h:ATLAS.inicio;
  document.querySelectorAll('[data-vista]').forEach(s=>s.hidden=s.dataset.vista!==v);
  document.querySelectorAll('.aba').forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')==='#'+v?'page':'false'));fecharDetalhe()}
window.addEventListener('hashchange',()=>{rota();document.getElementById('topo-vista').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
rota();
`;

// moldura da mesa com passo a passo
export function mesa(vista, svg, legenda, dica = 'clique em qualquer peça') {
  return `<div class="mesa" data-cena="${vista}">
  ${dica ? `<span class="dica">${esc(dica)}</span>` : ''}
  <div class="rolar">${svg}</div>
  <div class="passo" hidden role="region" aria-live="polite" aria-label="Passo a passo"><span class="k"></span><h3></h3><p></p>
    <div class="ctl"><button type="button" data-p="ant">Anterior</button><button type="button" class="pri" data-p="prox">Próximo</button><button type="button" data-p="sair">Sair</button><span class="pontos"></span></div></div>
  ${legenda ? `<div class="legenda">${legenda}</div>` : ''}
</div>`;
}
export const cabVista = (vista, titulo, texto, comPasso = true) => `<div class="cab"><div><h2>${titulo}</h2><p>${texto}</p></div>${comPasso ? `<div class="acoes"><button type="button" class="bt pri" data-tour="${vista}"><span class="tri"></span>Passo a passo</button><button type="button" class="bt" data-tudo>Ver tudo</button></div>` : ''}</div>`;
