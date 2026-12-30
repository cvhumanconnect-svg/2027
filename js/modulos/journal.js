/* ==========================================================================
   Diario · Documentando mi vida (privado)
   Diario íntimo por fecha, pensado como archivo para un futuro libro:
   marcas de "Material para mi libro", etiquetas, buscador, evolución del
   año y exportación de entradas elegidas en Markdown, TXT o DOC.
   Nada se comparte: todo queda en este navegador.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  const SECCIONES = [
    ['Mi día', [['sucedio', '¿Qué sucedió hoy?'], ['donde', '¿Dónde estuve?'], ['conQuien', '¿Con quién compartí?'], ['hice', '¿Qué hice?'], ['importante', '¿Qué fue lo más importante del día?']]],
    ['Mis emociones', [['senti', '¿Cómo me sentí?'], ['preocupo', '¿Qué me preocupó?'], ['frustro', '¿Qué me frustró?'], ['feliz', '¿Qué me hizo feliz?'], ['reaccione', '¿Cómo reaccioné ante las dificultades?']]],
    ['Mi gratitud', [['agradezco', '¿Por qué agradezco hoy?'], ['recibi', '¿Qué recibí?'], ['detalle', '¿Qué pequeño detalle disfruté?']]],
    ['Mi transformación', [['acerco', '¿Cómo me estoy acercando a la mujer que quiero ser?'], ['crecimiento', '¿Qué hice hoy que demuestra crecimiento?'], ['falle', '¿En qué fallé?'], ['aprendi', '¿Qué aprendí de esa experiencia?'], ['manana', '¿Qué debo trabajar mañana?']]]
  ];
  const CAMPOS = SECCIONES.flatMap(([, l]) => l.map(([k]) => k));
  const MARCAS = ['Historia importante', 'Experiencia significativa', 'Lección aprendida', 'Momento de transformación', 'Reflexión espiritual', 'Recuerdo de matrimonio', 'Experiencia profesional', 'Dificultad superada'];
  const ANIMO = { 1: 'Muy difícil', 2: 'Difícil', 3: 'Normal', 4: 'Bien', 5: 'Plena' };

  const J = R.journal = {};
  J.entrada = f => db.lista('journal').find(e => e.fecha === f) || null;
  const textoDe = e => [e.titulo, e.notaLibro, e.libre, ...CAMPOS.map(k => e[k]), (e.etiquetas || []).join(' '), (e.marcas || []).join(' ')].filter(Boolean).join(' ');

  /* ---------- Exportación ---------- */
  function aMarkdown(l) {
    return `# Mi journal · RESET 2027\n\n_Exportado el ${u.fmtFecha(u.hoy(), 'larga')}_\n\n` + l.map(e => {
      let s = `---\n\n## ${e.titulo || 'Entrada'} — ${u.fmtFecha(e.fecha, 'larga')}\n\n`;
      if (e.animo) s += `**Ánimo:** ${ANIMO[e.animo]}  \n`;
      if ((e.marcas || []).length) s += `**Material para mi libro:** ${e.marcas.join(', ')}  \n`;
      if ((e.etiquetas || []).length) s += `**Etiquetas:** ${e.etiquetas.join(', ')}  \n`;
      if (e.notaLibro) s += `\n> ${e.notaLibro.replace(/\n/g, '\n> ')}\n`;
      if (e.libre) s += `\n${e.libre}\n`;
      SECCIONES.forEach(([t, qs]) => {
        const r = qs.filter(([k]) => e[k]); if (!r.length) return;
        s += `\n### ${t}\n\n` + r.map(([k, q]) => `**${q}**\n\n${e[k]}\n`).join('\n');
      });
      return s;
    }).join('\n');
  }
  function aTexto(l) {
    return `MI JOURNAL · RESET 2027\nExportado el ${u.fmtFecha(u.hoy(), 'larga')}\n\n` + l.map(e => {
      let s = `========================================\n${(e.titulo || 'Entrada').toUpperCase()}\n${u.fmtFecha(e.fecha, 'larga')}\n`;
      if (e.animo) s += `Ánimo: ${ANIMO[e.animo]}\n`;
      if ((e.marcas || []).length) s += `Material para mi libro: ${e.marcas.join(', ')}\n`;
      if ((e.etiquetas || []).length) s += `Etiquetas: ${e.etiquetas.join(', ')}\n`;
      if (e.notaLibro) s += `\nNota para mi libro: ${e.notaLibro}\n`;
      if (e.libre) s += `\n${e.libre}\n`;
      SECCIONES.forEach(([t, qs]) => { const r = qs.filter(([k]) => e[k]); if (r.length) s += `\n--- ${t} ---\n` + r.map(([k, q]) => `${q}\n${e[k]}\n`).join('\n'); });
      return s;
    }).join('\n\n');
  }
  function aDoc(l) {
    const cuerpo = l.map(e => `<h2>${esc(e.titulo || 'Entrada')}</h2><p class="f">${esc(u.fmtFecha(e.fecha, 'larga'))}${e.animo ? ' · Ánimo: ' + esc(ANIMO[e.animo]) : ''}</p>
      ${(e.marcas || []).length ? `<p><b>Material para mi libro:</b> ${esc(e.marcas.join(', '))}</p>` : ''}${(e.etiquetas || []).length ? `<p><b>Etiquetas:</b> ${esc(e.etiquetas.join(', '))}</p>` : ''}
      ${e.notaLibro ? `<blockquote>${u.parrafos(e.notaLibro)}</blockquote>` : ''}${e.libre ? `<p>${u.parrafos(e.libre)}</p>` : ''}
      ${SECCIONES.map(([t, qs]) => { const r = qs.filter(([k]) => e[k]); return r.length ? `<h3>${esc(t)}</h3>` + r.map(([k, q]) => `<p class="q">${esc(q)}</p><p>${u.parrafos(e[k])}</p>`).join('') : ''; }).join('')}`).join('<br style="page-break-before:always">');
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>Mi journal · RESET 2027</title>
      <style>body{font-family:Georgia,serif;font-size:12pt;line-height:1.5;color:#34332F}h1,h2,h3{color:#34332F}h2{margin-top:24pt}.f{color:#8A6A3F;font-size:10pt}.q{font-style:italic;color:#7A2E3A;margin-bottom:2pt}blockquote{border-left:3px solid #DDD4C6;margin-left:0;padding-left:10pt;color:#7A2E3A}</style></head>
      <body><h1>Mi journal · RESET 2027</h1><p class="f">Exportado el ${esc(u.fmtFecha(u.hoy(), 'larga'))}</p>${cuerpo}</body></html>`;
  }
  J.exportar = (l, formato) => {
    l = l.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    const base = `reset2027-journal-${u.hoy()}`;
    if (formato === 'md') u.descargar(base + '.md', aMarkdown(l), 'text/markdown;charset=utf-8');
    else if (formato === 'txt') u.descargar(base + '.txt', aTexto(l), 'text/plain;charset=utf-8');
    else u.descargar(base + '.doc', '\ufeff' + aDoc(l), 'application/msword');
  };

  /* ---------- Vistas ---------- */
  const est = { vista: 'escribir', fecha: u.hoy(), q: '', marca: '', etiqueta: '', mes: '', sel: new Set(), borr: null, modo: 'libre', preg: 0, todas: false };

  /* ---------- Escribir: página de libreta, libre o con preguntas (Fase 1, 2026-12-29) ---------- */
  const PREGS = SECCIONES.flatMap(([t, qs]) => qs.map(([k, q]) => ({ k, q, t })));
  const CLAVES_BORR = ['titulo', 'animo', 'libre', ...CAMPOS, 'marcas', 'notaLibro', 'etiquetas'];
  function borrador() {
    if (!est.borr || est.borr.fecha !== est.fecha) {
      const e = J.entrada(est.fecha) || {};
      est.borr = { fecha: est.fecha };
      CLAVES_BORR.forEach(k => { est.borr[k] = Array.isArray(e[k]) ? e[k].slice() : (e[k] ?? (k === 'marcas' || k === 'etiquetas' ? [] : '')); });
      const conPreg = CAMPOS.some(k => e[k]), conLibre = !!e.libre;
      est.modo = conLibre && !conPreg ? 'libre' : conPreg && !conLibre ? 'guiada' : (db.ajustes().diarioModo || 'libre');
      const i = PREGS.findIndex(p => !e[p.k]); est.preg = conPreg && i >= 0 ? i : 0; est.todas = false;
    }
    return est.borr;
  }
  const hayCambios = () => { const e = J.entrada(est.fecha) || {}, b = est.borr; if (!b || b.fecha !== est.fecha) return false; return CLAVES_BORR.some(k => JSON.stringify(Array.isArray(b[k]) ? b[k] : (b[k] || '')) !== JSON.stringify(Array.isArray(e[k]) ? e[k] : (e[k] ?? (k === 'marcas' || k === 'etiquetas' ? [] : '')) || '')); };
  const hoja = (id, valor, ph, filas = 6) => `<textarea class="jr-hoja" id="${id}" data-borr="${id.replace('jr-', '')}" rows="${filas}" placeholder="${esc(ph)}">${esc(valor || '')}</textarea>`;

  function vEscribir() {
    const b = borrador(), ya = J.entrada(est.fecha), d = u.fecha(est.fecha);
    const respondidas = PREGS.filter(p => (b[p.k] || '').trim()).length;
    const modo = `<div class="jr-modos" role="group" aria-label="Cómo quiero escribir hoy">${[['libre', 'pluma', 'Página libre'], ['guiada', 'libro', 'Con preguntas']].map(([k, il, n]) => `<button type="button" class="${est.modo === k ? 'on' : ''}" data-acc="modo" data-m="${k}" aria-pressed="${est.modo === k}">${R.ilu(il, 'sin-borde')}<span>${n}${k === 'guiada' && respondidas ? ` <small>${respondidas}/${PREGS.length}</small>` : ''}${k === 'libre' && b.libre && b.libre.trim() ? ' <small>escrita</small>' : ''}</span></button>`).join('')}</div>`;
    let cuerpo;
    if (est.modo === 'libre') cuerpo = `<div class="jr-renglones">${hoja('jr-libre', b.libre, 'Querido diario…', 14)}</div>`;
    else if (est.todas) cuerpo = SECCIONES.map(([t, qs]) => `<section class="jr-sec"><h3>${esc(t)}</h3>${qs.map(([k, q]) => `<div class="jr-preg"><label for="jr-${k}">${esc(q)}</label><div class="jr-renglones">${hoja('jr-' + k, b[k], '', 2)}</div></div>`).join('')}</section>`).join('')
      + `<button type="button" class="btn btn-texto" data-acc="todas" data-v="0">${ic('izq')}Volver a una pregunta a la vez</button>`;
    else {
      const p = PREGS[est.preg], n = est.preg;
      cuerpo = `<div class="jr-guia"><div class="jr-prog" aria-hidden="true">${PREGS.map((x, i) => `<span class="${i === n ? 'aqui' : (b[x.k] || '').trim() ? 'si' : ''}"></span>`).join('')}</div>
        <p class="jr-sec-n">${esc(p.t)} · pregunta ${n + 1} de ${PREGS.length}</p>
        <label class="jr-q" for="jr-${p.k}">${esc(p.q)}</label>
        <div class="jr-renglones">${hoja('jr-' + p.k, b[p.k], 'Escribe aquí… o salta a la siguiente.', 6)}</div>
        <div class="jr-nav"><button type="button" class="btn btn-texto" data-acc="preg" data-d="-1" ${n === 0 ? 'disabled' : ''}>${ic('izq')}Anterior</button><span class="flex1"></span>
          ${n < PREGS.length - 1 ? `<button type="button" class="btn btn-texto" data-acc="preg" data-d="1">Saltar</button><button type="button" class="btn btn-sec" data-acc="preg" data-d="1">Siguiente${ic('der')}</button>` : '<span class="nota">Última pregunta. Guarda tu página cuando quieras.</span>'}</div>
        <button type="button" class="enlace jr-vertodas" data-acc="todas" data-v="1">Ver todas las preguntas a la vez</button></div>`;
    }
    return `<article class="jr-libreta">
      <header class="jr-cab"><div><p class="jr-dia">${esc(u.cap(u.DIAS[d.getDay()]))}</p><h2 class="jr-fecha">${d.getDate()} de ${esc(u.MESES[d.getMonth()])} <span>${d.getFullYear()}</span></h2></div>
        <label class="jr-cal" title="Cambiar el día">${ic('agenda')}<span class="sr">Fecha de la página</span><input type="date" id="jr-fecha" value="${esc(est.fecha)}"></label></header>
      <input class="jr-titulo" id="jr-titulo" data-borr="titulo" value="${esc(b.titulo || '')}" placeholder="Si este día fuera un capítulo, se llamaría…" aria-label="Título de este día">
      <div class="jr-animo"><span>Hoy me sentí</span><div class="animo" role="radiogroup" aria-label="Ánimo del día">${Object.entries(ANIMO).map(([k, n]) => `<label><input type="radio" name="jr-animo" value="${k}" ${String(b.animo) === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
      ${modo}
      <div class="jr-cuerpo">${cuerpo}</div>
      <details class="jr-margen" ${(b.marcas || []).length || b.notaLibro || (b.etiquetas || []).length ? 'open' : ''}><summary>${R.ilu('pluma', 'sin-borde')}<span>Nota al margen · para mi libro</span></summary>
        <p class="nota">Marca esta página si quieres usarla en tu futuro libro.</p>
        <div class="chips-sel" id="jr-marcas">${MARCAS.map(m => `<label class="chip-sel"><input type="checkbox" value="${esc(m)}" ${(b.marcas || []).includes(m) ? 'checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div>
        <label class="jr-etq" for="jr-notaLibro">Nota para mi libro</label><div class="jr-renglones">${hoja('jr-notaLibro', b.notaLibro, '¿Por qué este momento importa en mi historia?', 2)}</div>
        <label class="jr-etq" for="jr-etiquetas">Etiquetas</label><input class="jr-linea" id="jr-etiquetas" data-borr="etiquetas" value="${esc((b.etiquetas || []).join(', '))}" placeholder="matrimonio, fe, HumanConnect…">
      </details>
      <footer class="jr-pie"><button type="button" class="btn btn-primario" data-acc="guardar">${ic('check')}Guardar página</button>
        ${ya ? `<button type="button" class="btn btn-texto peligro" data-acc="eliminar">Eliminar esta página</button>` : ''}
        <span class="nota jr-estado" id="jr-estado">${hayCambios() ? 'Tienes cambios sin guardar.' : ya ? 'Página guardada.' : ''}</span>
        <span class="nota">${R.nube && (R.nube.tipo === 'github' ? R.nube.conectado() : R.nube.listo) ? 'Privado: solo se ve con tu cuenta, en tus aparatos.' : 'Privado: solo vive en este navegador.'}</span></footer>
    </article>`;
  }
  function crecer(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  function filtradas() {
    let l = db.lista('journal').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (est.q) l = l.filter(e => u.contiene(textoDe(e), est.q));
    if (est.marca) l = l.filter(e => (e.marcas || []).includes(est.marca));
    if (est.etiqueta) l = l.filter(e => (e.etiquetas || []).includes(est.etiqueta));
    if (est.mes) l = l.filter(e => u.mes(e.fecha) === est.mes);
    return l;
  }
  function tarjeta(e, conSel = true) {
    return `<div class="sel-entrada">${conSel ? `<input type="checkbox" data-cambio="sel" data-id="${e.id}" ${est.sel.has(e.id) ? 'checked' : ''} aria-label="Seleccionar entrada del ${esc(u.fmtFecha(e.fecha))}">` : ''}
      <button type="button" class="entrada-tarjeta" data-acc="ver" data-id="${e.id}"><span class="entrada-fecha">${esc(u.fmtFecha(e.fecha, 'larga'))}${e.animo ? ' · ' + esc(ANIMO[e.animo]) : ''}</span><span class="entrada-titulo">${esc(e.titulo || 'Sin título')}${ui.ejemplo(e)}</span>
      <span class="nota">${esc(u.recorte(e.libre || e.importante || e.sucedio || e.senti || e.acerco, 160))}</span>
      ${(e.marcas || []).length || (e.etiquetas || []).length ? `<span class="fila" style="gap:4px">${(e.marcas || []).map(m => `<span class="chip">${esc(m)}</span>`).join('')}${(e.etiquetas || []).map(t => `<span class="chip chip-champ">#${esc(t)}</span>`).join('')}</span>` : ''}</button></div>`;
  }
  function vEntradas() {
    const todas = db.lista('journal'); const l = filtradas();
    const etiquetas = [...new Set(todas.flatMap(e => e.etiquetas || []))].sort();
    const meses = [...new Set(todas.map(e => u.mes(e.fecha)))].sort().reverse();
    const sel = l.filter(e => est.sel.has(e.id)).length;
    const opt = (v, val, txt) => `<option value="${esc(val)}" ${v === val ? 'selected' : ''}>${esc(txt)}</option>`;
    return `<div class="filtros"><input class="campo campo-busca" type="search" id="jr-q" placeholder="Buscar palabras, personas, lugares…" value="${esc(est.q)}" data-entrada="q">
      <select class="campo" data-cambio="filtro" data-f="marca" aria-label="Marca de libro"><option value="">Todas las marcas</option>${MARCAS.map(m => opt(est.marca, m, m)).join('')}</select>
      <select class="campo" data-cambio="filtro" data-f="etiqueta" aria-label="Etiqueta"><option value="">Todas las etiquetas</option>${etiquetas.map(t => opt(est.etiqueta, t, '#' + t)).join('')}</select>
      <select class="campo" data-cambio="filtro" data-f="mes" aria-label="Mes"><option value="">Todos los meses</option>${meses.map(m => opt(est.mes, m, u.fmtMes(m))).join('')}</select></div>
      <div class="tarjeta suave fila entre" style="margin-bottom:14px"><span><b>${sel}</b> seleccionada(s) de ${l.length} · <button type="button" class="enlace" data-acc="selTodas">seleccionar todas</button> · <button type="button" class="enlace" data-acc="selNada">quitar selección</button></span>
        <span class="fila">${['md', 'txt', 'doc'].map(f => `<button type="button" class="btn btn-sec btn-peq" data-acc="exportar" data-f="${f}" ${sel ? '' : 'disabled'}>${ic('descargar')}${f === 'md' ? 'Markdown' : f.toUpperCase()}</button>`).join('')}</span></div>
      ${l.length ? `<div class="pila" style="gap:10px">${l.map(e => tarjeta(e)).join('')}</div>` : ui.vacio('No hay entradas con estos filtros.')}`;
  }
  function vLibro() {
    const todas = db.lista('journal').filter(e => (e.marcas || []).length);
    return `<p class="sub" style="margin-bottom:16px">Las entradas que marcaste para tu futuro libro, organizadas por tipo. Selecciónalas en «Mis entradas» para exportarlas.</p>
      ${MARCAS.map(m => { const l = todas.filter(e => e.marcas.includes(m)).sort((a, b) => a.fecha.localeCompare(b.fecha)); return `<section class="seccion"><h3 style="margin-bottom:10px">${esc(m)} <span class="nota">· ${l.length}</span></h3>${l.length ? `<div class="pila" style="gap:8px">${l.map(e => tarjeta(e, false)).join('')}</div>` : '<p class="nota">Ninguna todavía.</p>'}</section>`; }).join('')}`;
  }
  function vEvolucion() {
    const l = db.lista('journal').slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!l.length) return ui.vacio('Escribe algunas entradas para ver tu evolución.');
    const meses = [...new Set(l.map(e => u.mes(e.fecha)))];
    const animoMes = meses.map(m => { const v = l.filter(e => u.mes(e.fecha) === m && e.animo).map(e => +e.animo); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; });
    const cuentas = meses.map(m => l.filter(e => u.mes(e.fecha) === m).length);
    const marcas = MARCAS.map(m => ({ etq: m, valor: l.filter(e => (e.marcas || []).includes(m)).length }));
    return `<div class="rejilla g2"><div class="tarjeta"><h3>Mi ánimo promedio por mes</h3>${R.graf.linea({ etiquetas: meses.map(m => u.MESES_C[+m.slice(5) - 1]), valores: animoMes, min: 0, max: 5, color: '#8E6FB8' })}<p class="nota">1 muy difícil · 5 plena</p></div>
      <div class="tarjeta"><h3>Entradas escritas</h3>${R.graf.barras({ etiquetas: meses.map(m => u.MESES_C[+m.slice(5) - 1]), series: [{ nombre: 'Entradas', color: '#7A2E3A', valores: cuentas }] })}</div>
      <div class="tarjeta span2"><h3>Material para mi libro</h3>${R.graf.dona(marcas, l.filter(e => (e.marcas || []).length).length + ' entradas', v => u.num(v))}</div></div>
      <section class="seccion"><h2>Cómo han cambiado mis pensamientos</h2><p class="sub" style="margin:-6px 0 14px">Lo que aprendías, lo que te preocupaba y cómo te acercabas a la mujer que quieres ser, mes a mes.</p>
      ${meses.slice().reverse().map(m => { const es = l.filter(e => u.mes(e.fecha) === m); const toma = k => es.filter(e => e[k]).map(e => `<li>${esc(u.recorte(e[k], 160))} <span class="nota">(${esc(u.fmtFecha(e.fecha, 'corta'))})</span></li>`).slice(0, 3).join('');
        return `<article class="tarjeta" style="margin-bottom:12px"><h3>${esc(u.fmtMes(m))}</h3><div class="rejilla g3" style="margin-top:10px"><div><p class="eyebrow">Me preocupaba</p><ul class="texto-legal">${toma('preocupo') || '<li class="nota">—</li>'}</ul></div><div><p class="eyebrow">Aprendí</p><ul class="texto-legal">${toma('aprendi') || '<li class="nota">—</li>'}</ul></div><div><p class="eyebrow">Me acerqué a quien quiero ser</p><ul class="texto-legal">${toma('acerco') || '<li class="nota">—</li>'}</ul></div></div></article>`; }).join('')}</section>`;
  }

  R.mod.journal = {
    privado: true,
    render(el) {
      const n = db.lista('journal').length; const libro = db.lista('journal').filter(e => (e.marcas || []).length).length;
      el.innerHTML = ui.cabecera('Documentando mi vida', `${n} página(s) escritas · ${libro} marcadas como material para tu libro. Este diario es privado y no se comparte.`, '', 'Diario')
        + ui.pestanas([['escribir', 'Escribir'], ['entradas', 'Mis entradas'], ['libro', 'Material para mi libro'], ['evolucion', 'Mi evolución']], est.vista, 'vista')
        + ({ escribir: vEscribir, entradas: vEntradas, libro: vLibro, evolucion: vEvolucion }[est.vista])();
    },
    despues(el) {
      const f = el.querySelector('.jr-libreta'); if (!f) return;
      const b = est.borr, aviso = () => { const x = f.querySelector('#jr-estado'); if (x) x.textContent = hayCambios() ? 'Tienes cambios sin guardar.' : ''; };
      f.querySelector('#jr-fecha').addEventListener('change', e => { const v = e.target.value; if (!v) return; est.fecha = v; R.app.refrescar(); });
      f.querySelectorAll('[data-borr]').forEach(i => {
        if (i.tagName === 'TEXTAREA') crecer(i);
        i.addEventListener('input', () => { const k = i.dataset.borr; b[k] = k === 'etiquetas' ? i.value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : i.value; if (i.tagName === 'TEXTAREA') crecer(i); aviso(); });
      });
      f.querySelectorAll('input[name="jr-animo"]').forEach(r => r.addEventListener('change', () => { b.animo = r.value; aviso(); }));
      f.querySelectorAll('#jr-marcas input').forEach(c => c.addEventListener('change', () => { b.marcas = [...f.querySelectorAll('#jr-marcas input:checked')].map(x => x.value); aviso(); }));
      if (est.enfocar) { est.enfocar = false; setTimeout(() => { const t = f.querySelector('.jr-cuerpo textarea'); if (t && f.isConnected) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); } }, 30); }
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      modo: b => { est.modo = b.dataset.m; db.ajustar('diarioModo', est.modo); est.enfocar = true; },
      preg: b => { est.preg = Math.max(0, Math.min(PREGS.length - 1, est.preg + +b.dataset.d)); est.enfocar = true; },
      todas: b => { est.todas = b.dataset.v === '1'; },
      guardar: () => {
        const b = borrador(), d = { fecha: est.fecha, titulo: (b.titulo || '').trim(), animo: b.animo || null, libre: (b.libre || '').trim(), marcas: b.marcas || [], notaLibro: (b.notaLibro || '').trim(), etiquetas: b.etiquetas || [] };
        CAMPOS.forEach(k => { d[k] = (b[k] || '').trim(); });
        if (!d.titulo && !d.libre && !CAMPOS.some(k => d[k]) && !d.notaLibro) { ui.toast('Escribe algo antes de guardar.', 'aviso'); return false; }
        const ya = J.entrada(est.fecha);
        ya ? db.actualizar('journal', ya.id, Object.assign(d, { ejemplo: false })) : db.crear('journal', d);
        pts.otorgar('jr:' + est.fecha, pts.ACCIONES.journal.p, 'Diario', 'journal', est.fecha);
        est.borr = null; ui.toast('Página guardada.');
      },
      ver: b => {
        const e = db.obtener('journal', b.dataset.id);
        ui.modal({
          titulo: e.titulo || u.fmtFecha(e.fecha, 'larga'), ancho: 'ancho',
          html: `<div class="leer jr-leer"><p class="entrada-fecha">${esc(u.fmtFecha(e.fecha, 'larga'))}${e.animo ? ' · ' + esc(ANIMO[e.animo]) : ''}</p>${e.notaLibro ? `<p class="frase-dia" style="font-size:19px">${esc(e.notaLibro)}</p>` : ''}
            ${e.libre ? `<div class="jr-leer-libre">${u.parrafos(e.libre)}</div>` : ''}
            ${SECCIONES.map(([t, qs]) => { const r = qs.filter(([k]) => e[k]); return r.length ? `<h4>${esc(t)}</h4>${r.map(([k, q]) => `<p class="preg">${esc(q)}</p><p class="resp">${esc(e[k])}</p>`).join('')}` : ''; }).join('')}</div>`,
          botones: `<button class="btn btn-sec" data-acc="md">${ic('descargar')}Markdown</button><span class="flex1"></span><button class="btn btn-primario" data-acc="editar">Editar</button>`,
          acciones: { md: () => J.exportar([e], 'md'), editar: (x, ev, m) => { est.fecha = e.fecha; est.borr = null; est.vista = 'escribir'; m.cerrar(); R.app.refrescar(); } }
        });
        return false;
      },
      eliminar: async () => { const e = J.entrada(est.fecha); if (await ui.confirmar('Se eliminará esta página de tu journal. No se puede recuperar.')) { pts.retirar('jr:' + e.fecha); db.eliminar('journal', e.id); est.borr = null; } },
      selTodas: () => { filtradas().forEach(e => est.sel.add(e.id)); },
      selNada: () => { est.sel.clear(); },
      exportar: b => { const l = db.lista('journal').filter(e => est.sel.has(e.id)); if (!l.length) return false; J.exportar(l, b.dataset.f); return false; }
    },
    cambios: {
      sel: el => { el.checked ? est.sel.add(el.dataset.id) : est.sel.delete(el.dataset.id); },
      filtro: el => { est[el.dataset.f] = el.value; }
    },
    entradas: { q: el => { est.q = el.value; } },
    buscar: q => db.lista('journal').filter(e => u.contiene(textoDe(e), q)).map(e => ({ titulo: e.titulo || u.fmtFecha(e.fecha, 'larga'), sub: u.fmtFecha(e.fecha) + ' · ' + (e.importante || e.sucedio || e.libre || ''), abrir: () => { est.fecha = e.fecha; est.borr = null; est.vista = 'escribir'; R.app.ir('journal'); } }))
  };
})();
