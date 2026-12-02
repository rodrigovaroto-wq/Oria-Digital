// Central Oria: o comportamento da página (rotas, markdown, busca, frentes, organograma).
(function () {
  'use strict';
  const C = window.__C__;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const porCaminho = Object.fromEntries(C.docs.map((d) => [d.p, d]));
  const gh = (p) => C.github + p.split('/').map(encodeURIComponent).join('/');

  // ---------------- markdown ----------------
  function resolver(base, href) {
    if (/^(https?:|mailto:)/.test(href)) return { ext: href };
    if (href.startsWith('#')) return { ancora: href.slice(1) };
    const [semAncora, ancora] = href.split('#');
    let partes = base.split('/').slice(0, -1);
    for (const seg of decodeURIComponent(semAncora).split('/')) {
      if (seg === '..') partes.pop(); else if (seg && seg !== '.') partes.push(seg);
    }
    const alvo = partes.join('/');
    if (porCaminho[alvo]) return { doc: alvo, ancora };
    return { ext: gh(alvo) };
  }
  const slug = (t) => norm(t).replace(/<[^>]+>/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
  function inline(s, base) {
    // O código vira marcador (caractere de uso privado, não de controle) ANTES dos links: assim [`x.md`](x.md) continua link, com código dentro.
    const codigos = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => { codigos.push(c); return `\uE000${codigos.length - 1}\uE001`; });
    let x = e(s);
    x = x.replace(/!\[([^\]]*)\]\([^)]*\)/g, '<span class="img-alt">(imagem: $1)</span>');
    x = x.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, t, h) => {
      const r = resolver(base, h.replace(/&amp;/g, '&'));
      if (r.doc) return `<a href="#" data-doc="${e(r.doc)}"${r.ancora ? ` data-ancora="${e(r.ancora)}"` : ''}>${t}</a>`;
      if (r.ancora !== undefined && !r.ext) return `<a href="#" data-ancora="${e(r.ancora)}">${t}</a>`;
      return `<a href="${e(r.ext)}" target="_blank" rel="noopener">${t}</a>`;
    });
    x = x.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    x = x.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    x = x.replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
    return x.replace(/\uE000(\d+)\uE001/g, (_, k) => `<code>${e(codigos[k])}</code>`);
  }
  function md(src, base) {
    src = src.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
    const L = src.split('\n');
    const out = [];
    let i = 0;
    const inicioBloco = (l) => /^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s|\|)/.test(l) || /^(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if (l.startsWith('```')) {
        const buf = []; i++;
        while (i < L.length && !L[i].startsWith('```')) buf.push(L[i++]);
        i++; out.push(`<pre><code>${e(buf.join('\n'))}</code></pre>`); continue;
      }
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { const n = m[1].length; out.push(`<h${n} id="${slug(m[2])}">${inline(m[2], base)}</h${n}>`); i++; continue; }
      if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (l.trim().startsWith('|') && i + 1 < L.length && /^\s*\|?\s*:?-{2,}/.test(L[i + 1])) {
        const linha = (x) => x.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => inline(c.trim(), base));
        const cab = linha(l); i += 2; const corpo = [];
        while (i < L.length && L[i].trim().startsWith('|')) corpo.push(linha(L[i++]));
        out.push(`<div class="tab"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${corpo.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (l.startsWith('>')) {
        const buf = []; while (i < L.length && L[i].startsWith('>')) buf.push(L[i++].replace(/^>\s?/, ''));
        out.push(`<blockquote>${md(buf.join('\n'), base)}</blockquote>`); continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        const itens = [];
        while (i < L.length && (L[i].trim() === '' ? /^\s*([-*+]|\d+[.)])\s+/.test(L[i + 1] || '') && /^\s/.test(L[i + 1] || '') : true)) {
          const li = L[i];
          if (!li.trim()) { i++; continue; }
          const mm = li.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
          if (mm) itens.push({ ind: mm[1].length, ord: /\d/.test(mm[2]), txt: mm[3] });
          else if (/^\s+\S/.test(li) && itens.length) itens[itens.length - 1].txt += ' ' + li.trim();
          else break;
          i++;
        }
        let html = ''; const pilha = [];
        for (const it of itens) {
          while (pilha.length && it.ind < pilha[pilha.length - 1].ind) html += `</li></${pilha.pop().tag}>`;
          const topo = pilha[pilha.length - 1];
          if (!topo || it.ind > topo.ind) { const tag = it.ord ? 'ol' : 'ul'; pilha.push({ ind: it.ind, tag }); html += `<${tag}><li>`; }
          else html += '</li><li>';
          html += inline(it.txt, base);
        }
        while (pilha.length) html += `</li></${pilha.pop().tag}>`;
        out.push(html); continue;
      }
      const buf = [];
      while (i < L.length && L[i].trim() && !(buf.length && inicioBloco(L[i]))) buf.push(L[i++]);
      out.push(`<p>${inline(buf.join(' '), base)}</p>`);
    }
    return out.join('\n');
  }
  // A capa já diz o começo do objetivo no título; o texto segue do que vem depois dos dois-pontos.
  C.obj = C.obj.replace(/^[^:]*:\s*/, '').replace(/^./, (c) => c.toUpperCase());
  $$('[data-md]').forEach((el) => { el.innerHTML = md(C[el.dataset.md], 'Business Plan/01_negocio/MODELO_DE_NEGOCIO_E_ESTRATEGIA.md'); });
  window.__renderMd = md; // usado pela conferência que renderiza os documentos um a um

  // ---------------- árvore e biblioteca ----------------
  const grupos = {};
  C.docs.forEach((d) => (grupos[d.g] = grupos[d.g] || []).push(d));
  const nomesG = Object.keys(grupos).sort((a, b) => a.localeCompare(b, 'pt'));
  const nomeG = (g) => g.replace(/^\d\s/, '');
  const pasta = (p) => p.split('/').slice(0, -1).join('/') || 'raiz';
  $('#arvore').innerHTML = nomesG.map((g) => `<details${g.startsWith('1') ? ' open' : ''}><summary>${e(nomeG(g))} <small>${grupos[g].length}</small></summary><ul>${grupos[g].sort((a, b) => a.p.localeCompare(b.p, 'pt')).map((d) => `<li><a href="#doc=${encodeURIComponent(d.p)}" title="${e(d.p)}">${e(d.t)}</a></li>`).join('')}</ul></details>`).join('');
  $('#grupos').innerHTML = nomesG.map((g) => {
    const ds = grupos[g];
    const pastas = [...new Set(ds.map((d) => pasta(d.p)))];
    return `<article class="grupo"><h3>${e(nomeG(g))} <small>${ds.length}</small></h3>${pastas.map((pp) => `<div class="pasta"><span>${e(pp)}</span>${ds.filter((d) => pasta(d.p) === pp).map((d) => `<a href="#doc=${encodeURIComponent(d.p)}">${e(d.t)}</a>`).join('')}</div>`).join('')}</article>`;
  }).join('');

  // ---------------- documento ----------------
  function marcar(raiz, termos) {
    if (!termos.length) return null;
    const cls = (t) => [...t].map((ch) => ({ a: '[aáàâã]', e: '[eéê]', i: '[ií]', o: '[oóôõ]', u: '[uúü]', c: '[cç]' }[ch] || ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');
    const re = new RegExp(termos.map(cls).join('|'), 'gi');
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    const nos = []; while (w.nextNode()) nos.push(w.currentNode);
    let primeiro = null;
    for (const n of nos) {
      if (!re.test(n.nodeValue)) continue; re.lastIndex = 0;
      const frag = document.createDocumentFragment(); let ult = 0; let mm;
      while ((mm = re.exec(n.nodeValue))) { frag.append(n.nodeValue.slice(ult, mm.index)); const k = document.createElement('mark'); k.textContent = mm[0]; frag.append(k); primeiro = primeiro || k; ult = mm.index + mm[0].length; }
      frag.append(n.nodeValue.slice(ult)); n.replaceWith(frag);
    }
    return primeiro;
  }
  let termosBusca = [];
  function abrirDoc(p, ancora) {
    const d = porCaminho[p]; if (!d) return;
    mostrar('doc');
    $('#doc-g').textContent = `${nomeG(d.g)} · ${d.p}`;
    $('#doc-gh').href = gh(d.p);
    const art = $('#doc'); art.innerHTML = md(d.md, d.p); art.dataset.p = d.p;
    const hs = $$('h2, h3', art);
    $('#toc').innerHTML = hs.length > 2 ? `<span class="olho">Neste documento</span>${hs.map((h) => `<a href="#" data-ancora="${h.id}" class="${h.tagName === 'H3' ? 'h3' : ''}">${e(h.textContent)}</a>`).join('')}` : '';
    $('#toc').hidden = hs.length <= 2;
    const alvo = (ancora && document.getElementById(ancora)) || marcar(art, termosBusca);
    termosBusca = [];
    if (alvo) alvo.scrollIntoView({ block: 'center' }); else $('#palco').scrollTo(0, 0);
    document.title = `${d.t} · Central Oria`;
  }

  // ---------------- busca ----------------
  const indice = C.docs.map((d) => norm(d.t + '\n' + d.md));
  function buscar(q) {
    const termos = norm(q).split(/\s+/).filter((t) => t.length > 1);
    if (!termos.length) return;
    const res = [];
    C.docs.forEach((d, k) => {
      const txt = indice[k];
      if (!termos.every((t) => txt.includes(t))) return;
      let n = 0; let pos = txt.indexOf(termos[0]);
      while (pos >= 0 && n < 50) { n++; pos = txt.indexOf(termos[0], pos + 1); }
      const tit = norm(d.t);
      res.push({ d, score: n + (termos.every((t) => tit.includes(t)) ? 100 : 0) + (d.g.startsWith('7') ? -20 : 0) });
    });
    res.sort((a, b) => b.score - a.score);
    mostrar('busca');
    $('#busca-t').textContent = `“${q}”`;
    $('#busca-n').textContent = res.length ? `${res.length} documento${res.length > 1 ? 's' : ''}; os do histórico vêm por último.` : 'Nada encontrado nos documentos. Tente outra palavra.';
    $('#resultados').innerHTML = res.slice(0, 80).map(({ d }) => {
      const trecho = d.md.replace(/\s+/g, ' ');
      const tn = norm(trecho); const p0 = Math.max(0, tn.indexOf(termos[0]) - 90);
      let sn = e(trecho.slice(p0, p0 + 240));
      for (const t of termos) sn = sn.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'), '<mark>$1</mark>');
      return `<li><a href="#doc=${encodeURIComponent(d.p)}" data-termos="${e(termos.join(' '))}"><b>${e(d.t)}</b><code>${e(d.p)}</code><span>…${sn}…</span></a></li>`;
    }).join('');
  }
  let tBusca;
  $('#q').addEventListener('input', (ev) => { clearTimeout(tBusca); const v = ev.target.value.trim(); tBusca = setTimeout(() => { if (v.length > 1) buscar(v); }, 220); });
  $('#q').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { clearTimeout(tBusca); buscar(ev.target.value.trim()); } });
  document.addEventListener('keydown', (ev) => { if (ev.key === '/' && document.activeElement.tagName !== 'INPUT') { ev.preventDefault(); $('#q').focus(); } });

  // ---------------- frentes ----------------
  $('#frentes').innerHTML = C.frentes.map((f) => {
    const n = f.itens.length; const c = (s) => f.itens.filter((x) => x.est === s).length;
    return `<article class="frente"><header><h3>${e(f.nome)}</h3><span>${n} ite${n === 1 ? 'm' : 'ns'}</span></header>
      <div class="barra3"><i class="f" style="flex:${c('feito')}"></i><i class="c" style="flex:${c('corrigir')}"></i><i class="d" style="flex:${c('desenvolver')}"></i></div>
      <ul>${f.itens.map((x) => `<li><button type="button" data-item="${x.id}" class="e-${x.est}"><span class="pt"></span><code>${x.id}</code><span class="nm">${e(x.t)}</span>${x.p1 ? '<span class="p1">P1</span>' : ''}</button></li>`).join('')}</ul></article>`;
  }).join('');

  // ---------------- gaveta ----------------
  const gaveta = $('#gaveta');
  function abrirGaveta(html) { $('#gcorpo').innerHTML = html; gaveta.hidden = false; }
  function fecharGaveta() { gaveta.hidden = true; $$('.mesa svg').forEach((s) => { s.classList.remove('foco'); $$('.on,.sel', s).forEach((n) => n.classList.remove('on', 'sel')); }); }
  $('#fechar').addEventListener('click', fecharGaveta);
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecharGaveta(); });
  function item(id) { const d = C.det[id]; if (d) abrirGaveta(`<span class="k">${e(d.k)}</span><h3>${e(d.t)}</h3>${d.html}`); }
  function org(id, svg) {
    const d = C.org[id]; if (!d) return;
    abrirGaveta(`<span class="k">Organograma</span><h3>${e(d[0])}</h3><p>${e(d[1])}</p>`);
    const viz = new Set([id]);
    $$('.ed', svg).forEach((p) => { if (p.dataset.a === id) viz.add(p.dataset.b); if (p.dataset.b === id) viz.add(p.dataset.a); });
    svg.classList.add('foco');
    $$('.nd', svg).forEach((g) => { g.classList.toggle('on', viz.has(g.dataset.id)); g.classList.toggle('sel', g.dataset.id === id); });
    $$('.ed', svg).forEach((p) => p.classList.toggle('on', viz.has(p.dataset.a) && viz.has(p.dataset.b)));
  }

  // ---------------- quadros (atlas e visuais) ----------------
  const desembrulhar = (id) => $('#' + id).textContent.replace(/<\\\/script/gi, '</script');
  function carregarAtlas() {
    const q = $('#quadro-atlas');
    if (q.dataset.ok) return;
    q.srcdoc = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0">' + desembrulhar('html-atlas') + '</body></html>';
    q.dataset.ok = '1';
  }
  function abrirVisual(i) {
    const v = C.visuais[i]; mostrar('visual');
    $('#visual-t').textContent = v.t; $('#visual-d').textContent = `${v.d} · ${v.p}`;
    $('#quadro-visual').srcdoc = desembrulhar('html-visual-' + i);
  }

  // ---------------- rotas ----------------
  function mostrar(r) {
    $$('[data-rota]').forEach((s) => { s.hidden = s.dataset.rota !== r; });
    $$('.menu a').forEach((a) => a.setAttribute('aria-current', a.dataset.r === r ? 'page' : 'false'));
    fecharGaveta();
    if (r === 'mapas') carregarAtlas();
    if (r !== 'doc') document.title = 'Central Oria';
    if (r !== 'doc') $('#palco').scrollTo(0, 0);
  }
  function rota() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('doc=')) return abrirDoc(h.slice(4));
    mostrar(['inicio', 'mapas', 'frentes', 'organograma', 'biblioteca'].includes(h) ? h : 'inicio');
  }
  window.addEventListener('hashchange', rota);
  $('#doc-voltar').addEventListener('click', () => history.back());
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    const a = t.closest('a[data-doc]'); if (a) { ev.preventDefault(); location.hash = 'doc=' + encodeURIComponent(a.dataset.doc); if (a.dataset.ancora) setTimeout(() => document.getElementById(a.dataset.ancora)?.scrollIntoView(), 30); return; }
    const an = t.closest('a[data-ancora]'); if (an) { ev.preventDefault(); document.getElementById(an.dataset.ancora)?.scrollIntoView({ block: 'start' }); return; }
    const r = t.closest('#resultados a'); if (r) { termosBusca = r.dataset.termos.split(' '); return; }
    const ab = t.closest('[data-abrir]'); if (ab) { location.hash = 'doc=' + encodeURIComponent(ab.dataset.abrir); return; }
    const vi = t.closest('[data-visual]'); if (vi) { abrirVisual(Number(vi.dataset.visual)); return; }
    const it = t.closest('[data-item]'); if (it) { item(it.dataset.item); return; }
    const dt = t.closest('[data-det]'); if (dt) { item(dt.dataset.det.split('|')[1]); return; }
    const nd = t.closest('.mesa[data-cena="org"] .nd'); if (nd) { org(nd.dataset.id, nd.closest('svg')); }
  });
  document.addEventListener('keydown', (ev) => { const nd = ev.target.closest && ev.target.closest('.nd'); if (nd && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); nd.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  rota();
})();
