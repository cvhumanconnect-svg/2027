/* ==========================================================================
   Revisiones · semanal, mensual, trimestral y anual
   Preguntas de cada revisión + evaluación de los objetivos del período (de
   Metas, sin copiarlos) + las preguntas de siempre + un resumen automático
   de lo que pasó (se guarda como foto, para comparar después).
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const PREGUNTAS = [
    ['consegui', '¿Qué conseguí?'], ['pendiente', '¿Qué dejé pendiente?'], ['aprendi', '¿Qué aprendí?'], ['distrajo', '¿Qué me distrajo?'],
    ['dinero', '¿Cómo administré mi dinero?'], ['salud', '¿Cómo cuidé mi salud?'], ['dios', '¿Cómo estuvo mi relación con Dios?'],
    ['matrimonio', '¿Qué hice por mi matrimonio?'], ['hc', '¿Cómo avanzó HumanConnect?'], ['mujer', '¿Cómo me acerqué a la mujer que quiero ser?'], ['mejorar', '¿Qué quiero mejorar?']
  ];

  // Preguntas de Mis tareas (revisión semanal) y las tres prioridades del período siguiente
  const PREG_TAREAS = [['tiempo', '¿Qué me quitó más tiempo?'], ['cambiar', '¿Qué debo cambiar?']];
  const TODAS = () => PREGUNTAS.concat(PREG_TAREAS);
  const PRIOS = ['prio1', 'prio2', 'prio3'];
  function periodo(tipo, ref) {
    if (tipo === 'mensual') return { desde: u.inicioMes(ref), hasta: u.finMes(ref) };
    if (tipo === 'trimestral') { const y = ref.slice(0, 4), q = Math.floor((+ref.slice(5, 7) - 1) / 3); const desde = `${y}-${String(q * 3 + 1).padStart(2, '0')}-01`; return { desde, hasta: u.finMes(u.sumarMeses(desde, 2)) }; }
    if (tipo === 'anual') return { desde: ref.slice(0, 4) + '-01-01', hasta: ref.slice(0, 4) + '-12-31' };
    const l = u.lunes(ref); return { desde: l, hasta: u.sumarDias(l, 6) };
  }
  const titulo = (tipo, p) => tipo === 'mensual' ? `Revisión de ${u.fmtMes(u.mes(p.desde))}`
    : tipo === 'trimestral' ? `Trimestre ${Math.floor((+p.desde.slice(5, 7) - 1) / 3) + 1} de ${p.desde.slice(0, 4)}`
    : tipo === 'anual' ? `Mi año ${p.desde.slice(0, 4)}`
    : `Semana del ${u.fmtFecha(p.desde, 'corta')} al ${u.fmtFecha(p.hasta, 'media')}`;
  const TIPOS = { semanal: 'Semanal', mensual: 'Mensual', trimestral: 'Trimestral', anual: 'Anual' };
  const DEL = { semanal: 'de la semana', mensual: 'del mes', trimestral: 'del trimestre', anual: 'del año' };
  const PROX = { semanal: 'la próxima semana', mensual: 'el próximo mes', trimestral: 'el próximo trimestre', anual: 'el próximo año' };
  /** Preguntas propias de cada revisión (además de las de siempre). */
  const PROPIAS = {
    semanal: [['queria', '¿Qué quería conseguir?'], ['consegui', '¿Qué conseguí?'], ['noConsegui', '¿Qué no conseguí?'], ['obstaculos', '¿Qué obstáculos encontré?'], ['trasladar', '¿Qué debo trasladar a la próxima semana?'], ['cambiar', '¿Qué debo cambiar?']],
    mensual: [['resultados', '¿Qué resultados conseguí este mes?'], ['dificultades', '¿Qué dificultades tuve?'], ['ajustes', '¿Qué ajusto en mi plan?'], ['proximos', '¿Cuáles son mis próximos pasos?']],
    trimestral: [['resultados', '¿Qué resultados conseguí este trimestre?'], ['hitosR', '¿Qué hitos cumplí y cuáles no?'], ['dificultades', '¿Qué dificultades tuve?'], ['cambiosQ', '¿Qué cambio para el próximo trimestre?']],
    anual: [['resultados', '¿Qué resultados logré este año?'], ['noLogre', '¿Qué no logré y por qué?'], ['aprendizajes', '¿Qué aprendí este año?'], ['conservar', '¿Qué quiero conservar?'], ['dejar', '¿Qué quiero dejar atrás?'], ['siguiente', '¿Qué quiero conseguir el próximo año?']]
  };
  const propias = tipo => PROPIAS[tipo] || PROPIAS.semanal;
  const deSiempre = tipo => TODAS().filter(([k]) => !propias(tipo).some(([p]) => p === k));
  const preguntasDe = tipo => propias(tipo).concat(deSiempre(tipo));
  const EVAL = { '': 'Sin evaluar', logrado: 'Lo logré', parcial: 'En parte', no: 'No lo logré' };
  const dentro = (f, p) => f && f >= p.desde && f <= p.hasta;

  /** Resumen automático con los datos reales del período. */
  function resumen(p) {
    const hasta = p.hasta > u.hoy() ? u.hoy() : p.hasta;
    const tareas = R.tareas.lista().filter(t => t.estado === 'completada' && dentro(t.completadaEn, p));
    const porPri = ['P1', 'P2', 'P3', 'P4'].map(k => tareas.filter(t => t.prioridad === k).length);
    const pendientesP1 = R.tareas.lista().filter(t => R.tareas.abierta(t) && t.prioridad === 'P1').length;
    let prog = 0, hechos = 0;
    R.habitos.lista().filter(h => h.activo !== false).forEach(h => u.rango(p.desde, hasta).forEach(f => { if (!R.habitos.programado(h, f) || R.habitos.estadoDia(h, f) === 'descanso') return; prog++; if (R.habitos.estadoDia(h, f) === 'hecho') hechos++; }));
    const entrenos = db.lista('entrenos').filter(e => dentro(e.fecha, p));
    const capitulos = db.lista('planesLectura').flatMap(x => x.capitulos || []).filter(c => c.hecho && dentro(c.fecha, p)).length;
    const mv = db.lista('movimientos').filter(m => m.libro === 'personal' && dentro(m.fecha, p));
    const ahorro = db.lista('ahorros').filter(a => a.libro === 'personal').flatMap(a => a.movimientos || []).filter(x => dentro(x.fecha, p));
    const hcIng = u.suma(db.lista('movimientos').filter(m => m.libro === 'humanconnect' && m.tipo === 'ingreso' && dentro(m.fecha, p)), m => m.monto);
    const metas = db.lista('metas').filter(g => R.metas.vigente(g) || (R.metas.lograda(g) && dentro(g.completadaEn || g.logradaEn, p)));
    return {
      tareas: tareas.length, porPri, pendientesP1,
      habitos: u.pct(hechos, prog), habitosHechos: hechos, habitosProg: prog,
      entrenos: entrenos.length, minutos: u.suma(entrenos, e => e.duracion),
      devocionales: db.lista('devocional').filter(e => dentro(e.fecha, p)).length, capitulos,
      iglesia: db.lista('iglesia').filter(e => dentro(e.fecha, p)).length,
      journal: db.lista('journal').filter(e => dentro(e.fecha, p)).length,
      ingresos: u.suma(mv.filter(m => m.tipo === 'ingreso'), m => m.monto), gastos: u.suma(mv.filter(m => m.tipo === 'gasto'), m => m.monto),
      hormiga: u.suma(mv.filter(m => m.tipo === 'gasto' && m.clase === 'hormiga'), m => m.monto),
      ahorro: u.suma(ahorro, x => x.tipo === 'retiro' ? -x.monto : x.monto),
      hcIngresos: hcIng, hcClientes: db.lista('hc_clientes').filter(c => c.estado === 'activo').length,
      hcSeguimientos: db.lista('hc_seguimientos').filter(s => s.hecho && dentro(s.fecha, p)).length,
      actividades: db.lista('actividades').filter(a => a.estado === 'vivida' && dentro(a.fecha, p)).map(a => a.titulo),
      metas: metas.map(g => ({ nombre: g.nombre, progreso: R.metas.progreso(g), estado: R.metas.estado(g) })),
      puntos: pts.ganadosEntre(p.desde, p.hasta),
      misTareas: R.tareas.resumenPeriodo ? R.tareas.resumenPeriodo(p.desde, p.hasta) : null
    };
  }
  function tareasHTML(t) {
    const max = Math.max(1, ...t.porArea.map(x => x[1]));
    const dato = (n, txt) => `<div class="rv-dato"><b>${n}</b><span>${txt}</span></div>`;
    return `<div class="tarjeta span3 rv-tareas"><h4>${ic('tareas')} Mis tareas en este período</h4>
      <div class="rv-datos">${dato(t.creadas, 'creadas')}${dato(t.hechas, 'completadas')}${dato(t.pendientes, 'pendientes hoy')}${dato(t.pospuestas, 'pospuestas o movidas')}${dato(t.canceladas + t.descartadas, 'canceladas' + (t.descartadas ? ` (${t.descartadas} descartadas)` : ''))}${dato(t.atrasadas, 'con fecha pasada')}</div>
      <div class="rejilla g2" style="margin-top:14px"><div><p class="rv-sub">Completadas por área</p>${t.porArea.length ? t.porArea.map(([a, n]) => `<div class="rv-barra"><span>${esc(a)}</span><i><b style="width:${Math.round(n / max * 100)}%"></b></i><em>${n}</em></div>`).join('') : '<p class="nota">Ninguna todavía.</p>'}</div>
        <div><p class="rv-sub">Tiempo</p><p class="rv-tiempo">Estimado <b>${t.estimado ? R.tareas.horas(t.estimado) : '—'}</b> · Real <b>${t.real ? R.tareas.horas(t.real) : '—'}</b></p><p class="nota">${t.conReal ? `Real anotado en ${t.conReal} de ${t.hechas} tareas.` : 'Anota el tiempo real en el cierre del día para comparar.'}</p>
          <p class="rv-sub" style="margin-top:12px">Objetivos a los que aportaste</p>${t.metas.length ? t.metas.map(n => `<p class="rv-meta">${ic('metas')}${esc(n)}</p>`).join('') : '<p class="nota">Ninguna tarea completada aportó a un objetivo.</p>'}</div></div></div>`;
  }
  function resumenHTML(r) {
    const b = (v, t) => `<div class="mini-fila"><span>${t}</span><b>${v}</b></div>`;
    return `<div class="rejilla g3">
      <div class="tarjeta"><h4>${ic('tareas')} Productividad</h4>${b(r.tareas, 'Tareas completadas')}${b(r.porPri.map((n, i) => `P${i + 1}: ${n}`).join(' · '), 'Por prioridad')}${b(r.pendientesP1, 'Críticas (P1) aún pendientes')}${b(u.num(r.puntos) + ' XP', 'Puntos ganados')}</div>
      <div class="tarjeta"><h4>${ic('salud')} Salud y hábitos</h4>${b(r.habitos + ' %', `Hábitos cumplidos (${r.habitosHechos}/${r.habitosProg})`)}${b(r.entrenos, 'Entrenamientos')}${b(u.num(r.minutos) + ' min', 'Minutos de actividad')}</div>
      <div class="tarjeta"><h4>${ic('devocional')} Vida espiritual</h4>${b(r.devocionales, 'Devocionales')}${b(r.capitulos, 'Capítulos leídos')}${b(r.iglesia, 'Asistencias a la iglesia')}${b(r.journal, 'Páginas de journal')}</div>
      <div class="tarjeta"><h4>${ic('finanzas')} Finanzas personales</h4>${b(u.mon(r.ingresos, 0), 'Ingresos')}${b(u.mon(r.gastos, 0), 'Gastos')}${b(u.mon(r.hormiga, 0), 'Gastos hormiga')}${b(u.mon(r.ahorro, 0), 'Ahorro neto')}</div>
      <div class="tarjeta"><h4>${ic('humanconnect')} HumanConnect</h4>${b(u.mon(r.hcIngresos, 0), 'Facturado')}${b(r.hcClientes, 'Clientes activos')}${b(r.hcSeguimientos, 'Seguimientos hechos')}</div>
      <div class="tarjeta"><h4>${ic('actividades')} Disfruté</h4>${r.actividades.length ? r.actividades.map(t => `<p>· ${esc(t)}</p>`).join('') : '<p class="nota">Sin actividades vividas registradas.</p>'}</div>
      ${r.misTareas ? tareasHTML(r.misTareas) : ''}
      ${r.metas.length ? `<div class="tarjeta span3"><h4>${ic('metas')} Mis metas</h4><div class="rejilla g2">${r.metas.map(g => `<div><div class="fila entre"><span>${esc(g.nombre)}</span><b>${g.progreso === null || g.progreso === undefined ? 'sin medir' : g.progreso + ' %'}</b></div>${ui.barra(g.progreso || 0, (g.estado === 'lograda' || g.estado === 'completado') ? 'ok' : '')}</div>`).join('')}</div></div>` : ''}
    </div>`;
  }

  const est = { vista: 'nueva', tipo: 'semanal', ref: u.hoy(), id: null, filtro: '' };
  const existente = (tipo, p) => db.lista('revisiones').find(r => r.tipo === tipo && r.desde === p.desde);

  /** Foto de un objetivo: lo que dicen sus datos hoy (sin cifras inventadas). */
  function fotoObjetivo(g) {
    const el = R.metas.elementos(g); const p = R.metas.progreso(g);
    return { id: g.id, nombre: g.nombre, area: g.categoria || '', hechos: el.filter(x => x.hecho).length, total: el.length, pct: g.medicion === 'cuantitativa' && p !== null ? p : null };
  }
  const datoObj = o => `${o.total ? `${o.hechos} de ${o.total} hechas` : 'sin pasos'}${o.pct !== null && o.pct !== undefined ? ` · ${o.pct} %` : ''}`;

  function objetivosHTML(tipo, p, ya) {
    const l = R.metas && R.metas.objetivosDe ? R.metas.objetivosDe(tipo, p.desde) : [];
    const ev = (ya && ya.evaluaciones) || {};
    if (!l.length) return `<div class="rv-objs-vacio">${ic('metas')}<span>No hay objetivos ${DEL[tipo]} en Metas para este período.</span><a class="btn btn-texto btn-peq" href="#metas">Ir a Metas</a></div>`;
    return `<div class="rv-objs">${l.map(g => { const o = fotoObjetivo(g); const e = ev[g.id] || {}; const col = R.metas.colorDe(g.categoria);
      const hitos = (g.hitos || []).filter(h => h.fecha && h.fecha >= p.desde && h.fecha <= p.hasta);
      return `<div class="rv-obj" style="--c:${col}" data-obj="${g.id}"><div class="rv-obj-cab"><span class="rv-obj-area">${esc(o.area)}</span><b>${esc(g.nombre)}</b>
        <span class="nota">${datoObj(o)}${hitos.length ? ` · hitos: ${hitos.map(h => (h.hecho ? '✓ ' : '') + esc(h.nombre)).join(', ')}` : ''}</span>${g.resultado ? `<span class="nota"><i>${esc(u.recorte(g.resultado, 140))}</i></span>` : ''}</div>
        <div class="rv-obj-eval"><div class="segmento rv-eval" role="radiogroup" aria-label="Evaluación de ${esc(g.nombre)}">${Object.entries(EVAL).filter(([k]) => k).map(([k, t]) => `<label class="${e.estado === k ? 'activo' : ''}"><input type="radio" name="ev-${g.id}" value="${k}" ${e.estado === k ? 'checked' : ''}>${t}</label>`).join('')}</div>
          <input class="campo rv-obj-nota" placeholder="Nota (opcional)" value="${esc(e.nota || '')}" aria-label="Nota sobre ${esc(g.nombre)}">
          ${tipo === 'semanal' ? `<label class="rv-tras"><input type="checkbox" ${e.trasladar ? 'checked' : ''}> Trasladar a la próxima semana</label>` : ''}</div></div>`; }).join('')}</div>
      <p class="nota" style="margin-top:8px">La evaluación la decides tú: La app no marca nada como logrado por sí sola. Se anota en el historial de cada objetivo.${tipo === 'semanal' ? ' Lo que marques «Trasladar» aparecerá en Metas, en la semana siguiente, para que lo planifiques si quieres.' : ''}</p>`;
  }

  function vNueva() {
    const p = periodo(est.tipo, est.ref); const ya = existente(est.tipo, p); const r = ya ? ya.respuestas || {} : {};
    const res = resumen(p); const siempre = deSiempre(est.tipo); const abierta = siempre.some(([k]) => r[k]) || r.frase;
    const area = ([k, q]) => `<div class="pregunta"><label for="rv-${k}">${esc(q)}</label><textarea class="campo" id="rv-${k}" rows="3">${esc(r[k] || '')}</textarea></div>`;
    return `<div class="fila entre" style="margin-bottom:14px;flex-wrap:wrap;gap:10px"><div class="segmento">${Object.entries(TIPOS).map(([k, t]) => `<button type="button" class="${est.tipo === k ? 'activo' : ''}" data-acc="tipo" data-v="${k}">${t}</button>`).join('')}</div>
      <div class="fila">${ui.btnIc('izq', 'mover', 'Período anterior', 'data-n="-1"')}<b>${esc(titulo(est.tipo, p))}</b>${p.hasta < u.hoy() ? ui.btnIc('der', 'mover', 'Período siguiente', 'data-n="1"') : ''}</div></div>
      ${ya ? `<div class="alerta info" style="margin-bottom:14px">${ic('check')}<span>Ya hiciste esta revisión el ${esc(u.fmtFecha(String(ya.creado || ya.desde).slice(0, 10)))}. Puedes seguir editándola.</span></div>` : ''}
      ${p.hasta > u.hoy() && p.desde > u.hoy() ? `<div class="alerta info" style="margin-bottom:14px">${ic('reloj')}<span>Este período todavía no empieza. Puedes adelantar notas, pero la revisión se hace al terminarlo.</span></div>` : ''}
      <form class="pagina seccion" id="form-rev" novalidate style="margin-top:0">
        <h2>Mis objetivos ${DEL[est.tipo]}</h2><p class="sub" style="margin:-6px 0 12px">Vienen de Metas. Evalúa cada uno con honestidad y cariño.</p>
        ${objetivosHTML(est.tipo, p, ya)}
        <h2 style="margin-top:26px">Revisión ${DEL[est.tipo]}</h2>
        ${propias(est.tipo).map(area).join('')}
        <div class="pregunta"><label>${est.tipo === 'semanal' ? '¿Cuáles serán mis prioridades de la próxima semana?' : `Mis tres prioridades para ${PROX[est.tipo]}`}</label><div class="rv-prios">${PRIOS.map((k, i) => `<span class="rv-prio"><b>${i + 1}</b><input class="campo" id="rv-${k}" value="${esc(r[k] || '')}" aria-label="Prioridad ${i + 1}"></span>`).join('')}</div></div>
        <details class="rv-siempre" ${abierta ? 'open' : ''}><summary>Mi reflexión de vida · las preguntas de siempre (${siempre.length})</summary>
          ${siempre.map(area).join('')}
          <div class="pregunta"><label for="rv-frase">Una frase para resumir este período</label><input class="campo" id="rv-frase" value="${esc(r.frase || '')}"></div></details>
        <div class="fila" style="margin-top:18px"><button class="btn btn-primario" type="submit">${ic('check')}Guardar revisión</button><span class="nota">Al guardar se conserva también el resumen de datos y de tus objetivos, como foto de este momento.</span></div></form>
      <section class="seccion"><h2>Lo que pasó en este período</h2><p class="sub" style="margin:-6px 0 14px">Calculado con lo que registraste. Úsalo como apoyo para responder.</p>${resumenHTML(res)}</section>`;
  }
  const evalTxt = r => { const ev = Object.values(r.evaluaciones || {}).filter(e => e.estado); return ev.length ? `${ev.filter(e => e.estado === 'logrado').length} de ${(r.objetivos || []).length || ev.length} objetivos logrados` : ''; };
  function vHistorial() {
    const l = db.lista('revisiones').filter(r => !est.filtro || r.tipo === est.filtro).slice().sort((a, b) => b.desde.localeCompare(a.desde) || a.tipo.localeCompare(b.tipo));
    const seg = `<div class="segmento" style="margin-bottom:14px"><button type="button" class="${!est.filtro ? 'activo' : ''}" data-acc="filtro" data-v="">Todas</button>${Object.entries(TIPOS).map(([k, t]) => `<button type="button" class="${est.filtro === k ? 'activo' : ''}" data-acc="filtro" data-v="${k}">${t}</button>`).join('')}</div>`;
    if (!l.length) return seg + ui.vacio(est.filtro ? 'Aún no has guardado revisiones de este tipo.' : 'Aún no has guardado revisiones.');
    return seg + `<div class="pila" style="gap:10px">${l.map(r => { const rs = r.respuestas || {}; const et = evalTxt(r); return `<button type="button" class="entrada-tarjeta" data-acc="ver" data-id="${r.id}"><span class="entrada-fecha">${TIPOS[r.tipo] || 'Revisión'}</span><span class="entrada-titulo">${esc(titulo(r.tipo, r))}</span>
      <span class="nota">${esc(u.recorte(rs.frase || rs.consegui || rs.resultados || rs.aprendizajes, 150))}</span><span class="fila" style="gap:6px">${et ? `<span class="chip chip-champ">${et}</span>` : ''}${r.resumen ? `<span class="chip">${r.resumen.tareas} tareas</span><span class="chip">${r.resumen.habitos} % hábitos</span><span class="chip">${u.num(r.resumen.minutos)} min de ejercicio</span>` : ''}</span></button>`; }).join('')}</div>`;
  }

  R.revisiones = {
    periodo,
    /** Abrir la revisión de un tipo y período (desde Metas). */
    abrir: (tipo, ref) => { est.tipo = tipo; est.ref = ref; est.vista = 'nueva'; R.app.ir('revisiones'); }
  };

  R.mod.revisiones = {
    render(el) {
      el.innerHTML = ui.cabecera('Mis revisiones', 'Mirar atrás con honestidad y cariño para decidir mejor lo que sigue.', '', 'Revisiones')
        + ui.pestanas([['nueva', 'Hacer mi revisión'], ['historial', 'Revisiones anteriores']], est.vista, 'vista')
        + (est.vista === 'nueva' ? vNueva() : vHistorial());
    },
    despues(el) {
      // Elegir la evaluación; tocar otra vez la elegida la quita
      el.querySelectorAll('.rv-eval label').forEach(lb => {
        const inp = lb.querySelector('input'); const grupo = lb.parentNode;
        lb.addEventListener('pointerdown', () => { lb.dataset.antes = inp.checked ? '1' : ''; });
        inp.addEventListener('click', () => { if (lb.dataset.antes === '1') inp.checked = false; lb.dataset.antes = ''; grupo.querySelectorAll('label').forEach(x => x.classList.toggle('activo', x.querySelector('input').checked)); });
        inp.addEventListener('change', () => grupo.querySelectorAll('label').forEach(x => x.classList.toggle('activo', x.querySelector('input').checked)));
      });
      const f = el.querySelector('#form-rev'); if (!f) return;
      f.addEventListener('submit', e => {
        e.preventDefault();
        const p = periodo(est.tipo, est.ref); const respuestas = {};
        preguntasDe(est.tipo).forEach(([k]) => { respuestas[k] = f.querySelector('#rv-' + k).value.trim(); }); PRIOS.forEach(k => { respuestas[k] = f.querySelector('#rv-' + k).value.trim(); }); respuestas.frase = f.querySelector('#rv-frase').value.trim();
        const ya = existente(est.tipo, p); const antes = (ya && ya.respuestas) || {};
        Object.keys(antes).forEach(k => { if (!(k in respuestas)) respuestas[k] = antes[k]; }); // respuestas de una versión anterior: se conservan
        const evaluaciones = {}; const objetivos = [];
        f.querySelectorAll('.rv-obj').forEach(o => {
          const id = o.dataset.obj; const g = db.obtener('metas', id); if (!g) return;
          const sel = o.querySelector('.rv-eval input:checked'); const tras = o.querySelector('.rv-tras input');
          const ev = { estado: sel ? sel.value : '', nota: o.querySelector('.rv-obj-nota').value.trim(), trasladar: !!(tras && tras.checked) };
          objetivos.push(Object.assign(fotoObjetivo(g), { estado: ev.estado }));
          if (ev.estado || ev.nota || ev.trasladar) evaluaciones[id] = ev;
        });
        if (!Object.values(respuestas).some(Boolean) && !Object.keys(evaluaciones).length) { ui.toast('Responde al menos una pregunta o evalúa un objetivo.', 'aviso'); return; }
        // Historial de cada objetivo: solo lo que cambió
        const prevEv = (ya && ya.evaluaciones) || {};
        Object.keys(Object.assign({}, prevEv, evaluaciones)).forEach(id => {
          const a = prevEv[id] || {}, b = evaluaciones[id] || {};
          if ((a.estado || '') !== (b.estado || '') || (a.nota || '') !== (b.nota || '')) R.metas.anotar(id, `Revisión ${TIPOS[est.tipo].toLowerCase()} (${titulo(est.tipo, p)}): ${EVAL[b.estado || '']}${b.nota ? ' — ' + b.nota : ''}`);
          if (!!a.trasladar !== !!b.trasladar) R.metas.anotar(id, b.trasladar ? 'Marcado en la revisión para trasladar a la próxima semana' : 'Ya no se traslada a la próxima semana');
        });
        const datos = { tipo: est.tipo, desde: p.desde, hasta: p.hasta, respuestas, evaluaciones, objetivos, resumen: resumen(p) };
        ya ? db.actualizar('revisiones', ya.id, Object.assign(datos, { ejemplo: false })) : db.crear('revisiones', datos);
        const factor = { semanal: 1, mensual: 2, trimestral: 3, anual: 4 }[est.tipo];
        pts.otorgar(`rv:${est.tipo}:${p.desde}`, pts.ACCIONES.revision.p * factor, 'Revisión ' + est.tipo, 'revision', p.hasta > u.hoy() ? u.hoy() : p.hasta);
        ui.toast('Revisión guardada. Gracias por detenerte a mirar tu camino.'); R.app.refrescar();
      });
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      filtro: b => { est.filtro = b.dataset.v; },
      tipo: b => { est.tipo = b.dataset.v; est.ref = u.hoy(); },
      mover: b => { const n = +b.dataset.n; est.ref = est.tipo === 'mensual' ? u.sumarMeses(u.inicioMes(est.ref), n) : est.tipo === 'trimestral' ? u.sumarMeses(u.inicioMes(est.ref), 3 * n) : est.tipo === 'anual' ? u.sumarMeses(u.inicioMes(est.ref), 12 * n) : u.sumarDias(est.ref, 7 * n); if (est.ref > u.hoy() && periodo(est.tipo, est.ref).desde > u.hoy()) est.ref = u.hoy(); },
      ver: b => {
        const r = db.obtener('revisiones', b.dataset.id); const rs = r.respuestas || {}; const ev = r.evaluaciones || {};
        const objs = (r.objetivos || []).length ? `<div class="seccion"><h4>Mis objetivos ${DEL[r.tipo] || ''}</h4>${r.objetivos.map(o => { const e = ev[o.id] || {}; return `<div class="mini-fila"><span><b>${esc(o.nombre)}</b><br><span class="nota">${esc(o.area)} · ${datoObj(o)}${e.nota ? ' · ' + esc(e.nota) : ''}${e.trasladar ? ' · trasladado' : ''}</span></span><span class="chip ${e.estado === 'logrado' ? 'chip-ok' : e.estado ? 'chip-champ' : 'chip-gris'}">${EVAL[e.estado || '']}</span></div>`; }).join('')}</div>` : '';
        const preg = preguntasDe(r.tipo).concat(TODAS()).filter(([k], i, a) => a.findIndex(x => x[0] === k) === i);
        ui.modal({
          titulo: `${TIPOS[r.tipo] || 'Revisión'} · ${titulo(r.tipo, r)}`, ancho: 'ancho',
          html: `${objs}<div class="leer seccion">${preg.filter(([k]) => rs[k]).map(([k, q]) => `<p class="preg">${esc(q)}</p><p class="resp">${esc(rs[k])}</p>`).join('')}${PRIOS.some(k => rs[k]) ? `<p class="preg">Prioridades para ${PROX[r.tipo] || 'lo que sigue'}</p><ol>${PRIOS.filter(k => rs[k]).map(k => `<li>${esc(rs[k])}</li>`).join('')}</ol>` : ''}${rs.frase ? `<p class="preg">En una frase</p><p class="resp"><i>${esc(rs.frase)}</i></p>` : ''}</div>${r.resumen ? `<details class="seccion"><summary>Datos del período (foto del día en que la guardaste)</summary>${resumenHTML(r.resumen)}</details>` : ''}`,
          botones: `<button class="btn btn-texto peligro" data-acc="borrar">Eliminar</button><span class="flex1"></span><button class="btn btn-primario" data-acc="editar">Editar</button>`,
          acciones: {
            editar: (x, e, m) => { est.tipo = r.tipo; est.ref = r.desde; est.vista = 'nueva'; m.cerrar(); R.app.refrescar(); },
            borrar: async (x, e, m) => { if (await ui.confirmar('Se eliminará esta revisión. El historial de tus objetivos conserva lo que anotó.')) { pts.retirar(`rv:${r.tipo}:${r.desde}`); db.eliminar('revisiones', r.id); m.cerrar(); R.app.refrescar(); } }
          }
        });
        return false;
      }
    },
    buscar: q => db.lista('revisiones').filter(r => u.contiene(Object.values(r.respuestas || {}).join(' ') + ' ' + Object.values(r.evaluaciones || {}).map(e => e.nota || '').join(' '), q)).map(r => ({ titulo: titulo(r.tipo, r), sub: 'Revisión ' + (TIPOS[r.tipo] || '').toLowerCase(), abrir: () => { est.tipo = r.tipo; est.ref = r.desde; est.vista = 'nueva'; R.app.ir('revisiones'); } }))
  };
})();
