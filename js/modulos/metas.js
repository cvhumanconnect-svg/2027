/* ==========================================================================
   Goals & Objectives · Mis metas (sistema integral, Fase 1)
   Una sola colección «metas» para los cuatro niveles (anual → trimestral →
   mensual → semanal), unidos por «padreId». Cada objetivo del modelo nuevo
   (modelo: 2) guarda:
   · indicadores: varios por objetivo, cada uno de resultado o de actividad,
     con valor inicial, objetivo, unidad y su historial de registros. Un
     valor que no se conoce se muestra «Pendiente de completar»; nunca se
     supone. Algunos se leen de otra sección (fuente) sin copiar el dato.
   · submetas, evidencias, notas e historial de cambios.
   El porcentaje solo aparece cuando hay valor inicial, objetivo y un valor
   real. Las metas cualitativas se miden por submetas, hitos y evidencias.
   Completar una tarea nunca da por cumplida una meta.
   Las metas del modelo anterior siguen funcionando (por pasos, número o %).
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  const TIPOS = { anual: 'Anual', trimestral: 'Trimestral', mensual: 'Mensual', semanal: 'Semanal' };
  const ESTADOS = { no_iniciado: 'No iniciado', en_progreso: 'En progreso', en_riesgo: 'En riesgo', completado: 'Completado', pausado: 'Pausado', cancelado: 'Cancelado' };
  const ANTIGUOS = { activa: 'en_progreso', pausa: 'pausado', lograda: 'completado', cerrada: 'cancelado' };
  const VIGENTES = ['no_iniciado', 'en_progreso', 'en_riesgo', 'pausado'];
  const AREAS = ['HumanConnect', 'UGC', 'Desarrollo profesional', 'Finanzas personales', 'Salud', 'Inglés', 'Espiritualidad', 'Matrimonio', 'Experiencias', 'Equilibrio vida-trabajo'];
  const AREAS_ANTERIORES = ['Matrimonio y familia', 'Salud y cuerpo', 'Hogar', 'Finanzas', 'Marca personal', 'Educación y crecimiento', 'Viajes y experiencias', 'Estilo de vida', 'Madurez emocional', 'Personal'];
  const CATEGORIAS = { personal: 'Personal', empresarial: 'Empresarial', financiero: 'Financiero', profesional: 'Profesional' };
  const PRIORIDADES = { '': 'Por definir', principal: 'Principal', complementaria: 'Complementaria' };
  const NATURALEZAS = { resultado: 'Resultado', actividad: 'Actividad', habito: 'Hábito' };
  const MEDICIONES = { cuantitativa: 'Cuantitativa: se mide con números', cualitativa: 'Cualitativa: se mide con submetas, hitos y evidencias' };
  const CLASES_IND = { resultado: 'Resultado', actividad: 'Actividad', seguimiento: 'De seguimiento' };
  const MEDIDAS = { pasos: 'Por pasos: acciones, hitos y tareas marcadas como paso', numero: 'Por su indicador numérico (valor actual frente a la meta)', manual: 'Lo registro yo (porcentaje)' };
  const PEND = 'Pendiente de completar';
  /* Categoría de Mis tareas que corresponde a cada área (para crear una tarea desde una meta). */
  const CAT_TAREA = { 'HumanConnect': 'HumanConnect', 'UGC': 'UGC', 'Desarrollo profesional': 'Educación', 'Finanzas personales': 'Finanzas', 'Salud': 'Salud', 'Inglés': 'Educación', 'Espiritualidad': 'Espiritual', 'Matrimonio': 'Matrimonio y familia', 'Experiencias': 'Ocio', 'Equilibrio vida-trabajo': 'Personal' };
  const catTarea = a => CAT_TAREA[a] || (R.CATEGORIAS[a] ? a : 'Personal');

  /* Indicadores que se leen de otra sección: el dato vive allí (una sola fuente). */
  const FUENTES = { '': 'Lo registro yo', hc_clientes_activos: 'HumanConnect · clientes con estado «activo»', hc_instagram: 'HumanConnect · última medición de Instagram' };
  const LEER_FUENTE = {
    hc_clientes_activos: () => ({ valor: db.lista('hc_clientes').filter(c => c.estado === 'activo' && !c.ejemplo).length, fecha: u.hoy(), texto: 'según tus clientes en HumanConnect' }),
    hc_instagram: () => {
      const m = db.lista('hc_metricas').filter(x => !x.ejemplo && x.instagram !== null && x.instagram !== undefined && x.instagram !== '').sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      return m ? { valor: +m.instagram, fecha: m.fecha, texto: 'según tu última medición en HumanConnect' } : null;
    }
  };

  const M = R.metas = { TIPOS, NIVELES: TIPOS, ESTADOS, AREAS, CATEGORIAS, PRIORIDADES, MEDIDAS, PEND };
  const vacio = v => v === null || v === undefined || v === '';
  M.nuevo = g => !!g && g.modelo === 2;
  M.estado = g => ESTADOS[g.estado] ? g.estado : (ANTIGUOS[g.estado] || 'no_iniciado');
  M.vigente = g => !!g && !g.archivada && VIGENTES.includes(M.estado(g));
  M.lograda = g => !!g && M.estado(g) === 'completado';
  M.medida = g => g.medida || 'pasos';
  /** Tareas de la meta: la que la tiene como objetivo principal y las que también la acompañan (otrasMetas). Nunca se duplican. */
  M.tareas = g => R.tareas.lista().filter(t => t.objetivoId === g.id || (t.otrasMetas || []).includes(g.id));
  /** Objetivos que dependen de una meta (trimestre → mes → semana), en cualquier nivel. */
  M.descendientes = g => { const todas = db.lista('metas'); const out = []; let capa = [g.id];
    for (let i = 0; i < 4 && capa.length; i++) { const hijos = todas.filter(x => capa.includes(x.padreId) && M.nuevo(x) && ['trimestral', 'mensual', 'semanal'].includes(x.tipo)); out.push(...hijos); capa = hijos.map(x => x.id); } return out; };
  /** Nombre corto con su periodo, para elegir metas en Mis tareas. */
  M.etiqueta = g => { if (!M.nuevo(g)) return `${TIPOS[g.tipo] || 'Meta'} · ${g.nombre}`;
    const p = g.tipo === 'anual' ? 'Año' : g.tipo === 'trimestral' ? 'Q' + String(g.periodo).slice(-1) : g.tipo === 'mensual' ? NOM_MES[+String(g.periodo).slice(5) - 1] : 'Semana del ' + (SEMANAS[idxSemana(g.periodo)] || {}).corta;
    return `${p} · ${g.nombre}`; };
  /** Metas a las que una tarea puede acompañar: las anuales y los objetivos del trimestre, mes y semana actuales o futuros. */
  M.opcionesTarea = (incluir = []) => db.lista('metas').filter(g => incluir.includes(g.id) || (M.vigente(g) && M.nuevo(g) && (g.tipo === 'anual' || (g.fechaObjetivo || '') >= u.hoy())))
    .sort((a, b) => ['anual', 'trimestral', 'mensual', 'semanal'].indexOf(a.tipo) - ['anual', 'trimestral', 'mensual', 'semanal'].indexOf(b.tipo) || (a.inicio || '').localeCompare(b.inicio || '') || ordenArea(a.categoria) - ordenArea(b.categoria));
  M.indicadores = g => (g.indicadores || []).filter(x => !x.archivado);
  M.principal = g => M.indicadores(g).find(x => x.principal) || null;

  /** Valor actual de un indicador: el último registro, o lo que dice su sección de origen. */
  M.actual = ind => {
    if (ind.fuente && LEER_FUENTE[ind.fuente]) { const r = LEER_FUENTE[ind.fuente](); return r ? Object.assign({ auto: true }, r) : null; }
    const r = (ind.registros || []).slice().sort((a, b) => (a.fecha + (a.creado || '')).localeCompare(b.fecha + (b.creado || ''))).pop();
    return r ? { valor: +r.valor, fecha: r.fecha } : null;
  };
  /** Objetivo del indicador; con «cambio» (p. ej. −20 lb) depende del valor inicial. */
  /** Valor inicial: en un indicador «acumulado» (se cuenta dentro del periodo) es 0 por definición. */
  M.inicialDe = ind => ind.conteo === 'acumulado' ? 0 : (vacio(ind.inicial) ? null : +ind.inicial);
  M.objetivoDe = ind => !vacio(ind.cambio) ? (M.inicialDe(ind) !== null ? M.inicialDe(ind) + +ind.cambio : null) : (!vacio(ind.objetivo) ? +ind.objetivo : null);
  M.pctIndicador = ind => {
    const a = M.actual(ind), obj = M.objetivoDe(ind), ini = M.inicialDe(ind);
    if (!a || obj === null || ini === null || +obj === +ini) return null;
    return u.clamp(Math.round((a.valor - ini) / (obj - ini) * 100), 0, 100);
  };

  /** Elementos que cuentan como pasos (submetas, hitos y tareas marcadas como paso). */
  M.elementos = g => [
    ...(M.nuevo(g) ? (g.submetas || []) : (g.acciones || [])).map(a => ({ tipo: M.nuevo(g) ? 'submeta' : 'accion', id: a.id, texto: a.texto, hecho: !!a.hecho })),
    ...(g.trabaja && g.padreId ? ((anualDe(g) || {}).submetas || []).filter(s => g.trabaja.includes(s.id)).map(s => ({ tipo: 'submetaAnual', id: s.id, texto: s.texto, hecho: !!s.hecho })) : []),
    ...(g.hitos || []).map(h => ({ tipo: 'hito', id: h.id, texto: h.nombre, fecha: h.fecha, hecho: !!h.hecho })),
    ...M.tareas(g).filter(t => t.objetivoId === g.id && t.estado !== 'cancelada' && R.tareas.aporte(t) === 'paso').map(t => ({ tipo: 'tarea', id: t.id, texto: t.nombre, fecha: t.fechaLimite, hecho: t.estado === 'completada', prioridad: t.prioridad }))
  ];
  /** Avance en %, o null si no se puede medir con datos reales. */
  M.progreso = g => {
    if (!M.nuevo(g)) {
      const m = M.medida(g);
      if (m === 'numero') return g.metaObjetivo ? Math.max(0, Math.min(100, u.pct(+g.metaActual || 0, +g.metaObjetivo))) : 0;
      if (m === 'manual') return Math.max(0, Math.min(100, Math.round(+g.avanceManual || 0)));
      const e = M.elementos(g); return e.length ? u.pct(e.filter(x => x.hecho).length, e.length) : 0;
    }
    if (M.estado(g) === 'completado') return 100;
    if (g.medicion === 'cuantitativa') { const p = M.principal(g); return p ? M.pctIndicador(p) : null; }
    const e = M.elementos(g); return e.length ? u.pct(e.filter(x => x.hecho).length, e.length) : null;
  };
  M.pctTxt = g => { const p = M.progreso(g); return p === null ? 'sin medir' : p + ' %'; };
  M.siguientes = (g, n = 3) => M.elementos(g).filter(x => !x.hecho).sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999')).slice(0, n);
  const orden = g => ({ anual: 0, trimestral: 1, mensual: 2, semanal: 3 }[g.tipo] ?? 4);
  M.opciones = () => db.lista('metas').filter(m => !m.archivada).sort((a, b) => orden(a) - orden(b)).map(m => [m.id, m.nombre]);

  /** Historial de la meta: cada cambio con fecha. */
  M.anotar = (id, texto) => { const g = db.obtener('metas', id); if (!g) return; db.actualizar('metas', id, { historial: [...(g.historial || []), { f: new Date().toISOString(), texto }] }); };

  /** Una tarea que suma a su meta (solo si tú lo elegiste en la tarea). Devuelve null si no se pudo. */
  /** Suma a un indicador concreto (mismo cálculo que M.sumar). */
  M.sumarIndicador = (g, ind, cant, nota) => {
    if (!ind || ind.fuente) return null;
    const a = M.actual(ind); const base = a ? a.valor : M.inicialDe(ind);
    if (base === null) return null;
    const nuevo = Math.round((base + cant) * 100) / 100;
    registrar(g, ind.id, { fecha: u.hoy(), valor: nuevo, nota });
    return { nuevo, unidad: ind.unidad || '', indId: ind.id };
  };
  /** El mismo indicador en los objetivos de arriba (semana → mes → trimestre → año). Solo para indicadores que se cuentan (acumulados): un valor a una fecha no se suma hacia arriba. */
  M.cadenaArriba = g => {
    const ind = M.nuevo(g) && M.principal(g); const out = [];
    if (!ind || ind.fuente || ind.conteo !== 'acumulado') return out;
    let hijo = g, hi = ind;
    for (let i = 0; i < 4 && hijo.padreId && hi.deIndicador; i++) {
      const padre = db.obtener('metas', hijo.padreId); if (!padre) break;
      const pi = (padre.indicadores || []).find(x => x.id === hi.deIndicador && !x.archivado); if (!pi || pi.fuente) break;
      out.push({ meta: padre, ind: pi }); hijo = padre; hi = pi;
    }
    return out;
  };
  M.sumar = (g, cant, nota) => {
    if (!M.nuevo(g)) {
      const nuevo = Math.round(((+g.metaActual || 0) + cant) * 100) / 100;
      db.actualizar('metas', g.id, { metaActual: nuevo });
      return { nuevo, unidad: g.metaUnidad || '' };
    }
    const ind = M.principal(g);
    if (!ind || ind.fuente) return null;
    const a = M.actual(ind); const base = a ? a.valor : M.inicialDe(ind);
    if (base === null) return null;
    const nuevo = Math.round((base + cant) * 100) / 100;
    registrar(g, ind.id, { fecha: u.hoy(), valor: nuevo, nota });
    return { nuevo, unidad: ind.unidad || '', indId: ind.id };
  };
  function registrar(g, indId, { fecha, valor, nota }) {
    const inds = (g.indicadores || []).map(x => x.id === indId ? Object.assign({}, x, { registros: [...(x.registros || []), { id: u.id(), fecha, valor, nota: nota || '', creado: new Date().toISOString() }] }) : x);
    db.actualizar('metas', g.id, { indicadores: inds });
  }

  /* ---------- Formato ---------- */
  const fmtValor = (v, unidad) => {
    if (vacio(v)) return `<span class="pend">${PEND}</span>`;
    const n = +v; const un = (unidad || '').trim();
    if (/^RD\$/.test(un)) return `RD$ ${u.num(n, 2)}${esc(un.slice(3))}`;
    if (/^US\$/.test(un)) return `US$ ${u.num(n, 2)}${esc(un.slice(3))}`;
    return `${u.num(n, 2)}${un ? ' ' + esc(un) : ''}`;
  };
  const fmtObjetivo = ind => {
    if (!vacio(ind.cambio)) {
      const obj = M.objetivoDe(ind), c = `${+ind.cambio > 0 ? '+' : ''}${u.num(+ind.cambio, 2)}`;
      return obj !== null ? fmtValor(obj, ind.unidad) + ` <span class="nota">(${c} desde el inicial)</span>`
        : `<span class="pend">${c} ${esc(ind.unidad || '')} desde el valor inicial (${PEND.toLowerCase()})</span>`;
    }
    if (vacio(ind.objetivo)) return `<span class="pend">${PEND}</span>`;
    return !vacio(ind.objetivoHasta) ? `${u.num(+ind.objetivo, 2)} a ${fmtValor(ind.objetivoHasta, ind.unidad)}` : fmtValor(ind.objetivo, ind.unidad);
  };

  /* ---------- Formulario de la meta ---------- */
  let opcionesPadre = [];
  let areaEditando = null;
  const areasOp = g => { const l = AREAS.slice(); if (g && g.categoria && !l.includes(g.categoria)) l.push(g.categoria); AREAS_ANTERIORES.forEach(a => { if (!l.includes(a)) l.push(a); }); return ui.listaOp(l); };
  const CAMPOS = [
    { k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: 25 clientes activos' },
    { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 2 },
    { k: 'categoria', l: 'Área', t: 'select', op: () => areasOp(areaEditando), ancho: 'tercio' },
    { k: 'clase', l: 'Categoría', t: 'select', op: () => [['', 'Por definir'], ...ui.opciones(CATEGORIAS)], ancho: 'tercio' },
    { k: 'tipo', l: 'Periodicidad', t: 'select', op: ui.opciones(TIPOS), def: 'anual', ancho: 'tercio' },
    { k: 'periodo', l: 'Periodo', ph: 'Ej.: 2027', ancho: 'tercio' },
    { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS), def: 'no_iniciado', ancho: 'tercio' },
    { k: 'prioridad', l: 'Prioridad', t: 'select', op: ui.opciones(PRIORIDADES), ancho: 'tercio', ayuda: 'Principal: de las que más importan. Complementaria: suma, pero puede esperar.' },
    { k: 'naturaleza', l: 'Tipo de objetivo', t: 'select', op: ui.opciones(NATURALEZAS), def: 'resultado', ancho: 'medio', ayuda: 'Resultado: lo que quieres conseguir. Actividad: lo que vas a hacer. Hábito: lo que repites.' },
    { k: 'medicion', l: '¿Cómo se mide?', t: 'select', op: ui.opciones(MEDICIONES), def: 'cualitativa', ancho: 'medio' },
    { k: 'padreId', l: 'Objetivo superior', t: 'select', op: () => opcionesPadre, ancho: 'completo', ayuda: 'La meta a la que pertenece. Toma su área.' },
    { k: 'inicio', l: 'Fecha de inicio', t: 'date', ancho: 'medio' },
    { k: 'fechaObjetivo', l: 'Fecha límite', t: 'date', ancho: 'medio' },
    { k: 'resultado', l: 'Resultado esperado', t: 'textarea', filas: 2 },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 3 }
  ];
  const ETQ = { nombre: 'Nombre', descripcion: 'Descripción', categoria: 'Área', clase: 'Categoría', tipo: 'Periodicidad', periodo: 'Periodo', estado: 'Estado', prioridad: 'Prioridad', naturaleza: 'Tipo de objetivo', medicion: 'Medición', padreId: 'Objetivo superior', inicio: 'Inicio', fechaObjetivo: 'Fecha límite', resultado: 'Resultado esperado', notas: 'Notas' };
  const legible = (k, v) => {
    if (vacio(v)) return '—';
    if (k === 'estado') return ESTADOS[v] || v; if (k === 'tipo') return TIPOS[v] || v; if (k === 'clase') return CATEGORIAS[v] || v;
    if (k === 'prioridad') return PRIORIDADES[v] || v; if (k === 'naturaleza') return NATURALEZAS[v] || v; if (k === 'medicion') return v === 'cuantitativa' ? 'Cuantitativa' : 'Cualitativa';
    if (k === 'padreId') return (db.obtener('metas', v) || {}).nombre || '—';
    if (k === 'inicio' || k === 'fechaObjetivo') return u.fmtFecha(v);
    return u.recorte(String(v), 60);
  };

  function prepararPadres(g) {
    const todas = db.lista('metas');
    const posibles = todas.filter(x => (!g || !g.id || x.id !== g.id) && !x.archivada && !esTrimestre(x) && M.vigente(x) && orden(x) < orden(g || { tipo: 'trimestral' }) && (!g || !g.id || !esDescendiente(x, g, todas)))
      .sort((a, b) => orden(a) - orden(b) || ordenArea(a.categoria) - ordenArea(b.categoria) || a.nombre.localeCompare(b.nombre));
    opcionesPadre = [['', g && g.tipo === 'anual' ? 'Ninguno: es una meta anual' : 'Ninguno'], ...posibles.map(x => [x.id, `${TIPOS[x.tipo] || ''} · ${x.categoria || 'Sin área'} · ${x.nombre}`])];
    return { todas };
  }
  function esDescendiente(x, g, todas) { let p = padreDe(x, todas), n = 0; while (p && n++ < 6) { if (p.id === g.id) return true; p = padreDe(p, todas); } return false; }

  M.editar = (id, defaults = {}) => {
    const g = id ? db.obtener('metas', id) : null;
    if (g && !M.nuevo(g)) return editarAnterior(g);
    areaEditando = g;
    const base = { tipo: 'anual', periodo: '2027', estado: 'no_iniciado', inicio: u.hoy(), categoria: AREAS[0], clase: '', prioridad: '', naturaleza: 'resultado', medicion: 'cualitativa', submetas: [], hitos: [], indicadores: [], evidencias: [] };
    const { todas } = prepararPadres(g || { tipo: defaults.tipo || 'anual' });
    const padreActual = g ? (padreDe(g, todas) || {}).id || '' : (defaults.padreId || '');
    ui.editar({
      titulo: g ? 'Editar meta' : 'Nueva meta', ancho: 'ancho', campos: CAMPOS,
      valores: Object.assign({}, g || Object.assign({}, base, defaults), { padreId: padreActual }),
      alAbrir: (m, form) => {
        const selP = form.querySelector('#f-padreId'), selA = form.querySelector('#f-categoria'), selT = form.querySelector('#f-tipo');
        const areaPadre = () => { const p = selP && selP.value ? db.obtener('metas', selP.value) : null; if (p && selA && p.categoria) selA.value = p.categoria; if (selA) selA.disabled = !!p; };
        if (selP) { selP.addEventListener('change', areaPadre); areaPadre(); }
        if (selT && selP) selT.addEventListener('change', () => {   // los objetivos superiores posibles dependen de la periodicidad
          prepararPadres(Object.assign({}, g || {}, { tipo: selT.value })); const v = selP.value;
          selP.innerHTML = opcionesPadre.map(([k, t]) => `<option value="${esc(k)}">${esc(t)}</option>`).join(''); selP.value = opcionesPadre.some(o => o[0] === v) ? v : ''; areaPadre();
        });
      },
      guardar: v => {
        if (v.inicio && v.fechaObjetivo && v.fechaObjetivo < v.inicio) return 'La fecha límite no puede ser antes del inicio.';
        const padre = v.padreId ? db.obtener('metas', v.padreId) : null;
        if (v.padreId && !padre) return 'El objetivo superior elegido ya no existe.';
        if (padre && orden(padre) >= orden(v)) return 'El objetivo superior debe ser de un periodo más largo (por ejemplo, una meta anual para una trimestral).';
        if (padre) v.categoria = padre.categoria || v.categoria;
        v.padreId = padre ? padre.id : '';
        if (g) {
          const cambios = Object.keys(ETQ).filter(k => String(g[k] ?? '') !== String(v[k] ?? '')).map(k => `${ETQ[k]}: ${legible(k, g[k])} → ${legible(k, v[k])}`);
          if (v.categoria !== g.categoria) { const t = db.lista('metas'); t.filter(x => x.id !== g.id && (padreDe(x, t) || {}).id === g.id).forEach(x => db.actualizar('metas', x.id, { categoria: v.categoria })); }
          if (M.estado(g) !== 'completado' && v.estado === 'completado') v.completadaEn = u.hoy();
          db.actualizar('metas', g.id, Object.assign(v, { ejemplo: false, historial: [...(g.historial || []), ...cambios.map(texto => ({ f: new Date().toISOString(), texto }))] }));
        } else {
          db.crear('metas', Object.assign({}, base, defaults, v, { modelo: 2, historial: [{ f: new Date().toISOString(), texto: 'Meta creada' }] }));
        }
        return true;
      },
      eliminar: g ? () => {
        // Sus objetivos de trimestre, mes o semana quedarían sueltos: no se borra; se sugiere archivar (conserva todo).
        const debajo = M.descendientes(g).filter(x => ['trimestral', 'mensual', 'semanal'].includes(x.tipo));
        if (debajo.length) { ui.toast(`No se eliminó: «${g.nombre}» tiene ${debajo.length} objetivo(s) de trimestre, mes o semana debajo. Puedes archivarla (se conserva todo) o eliminar primero esos objetivos.`, 'aviso', 8000); return; }
        R.tareas.lista().filter(t => t.objetivoId === g.id).forEach(t => db.actualizar('tareas', t.id, { objetivoId: '' }));
        R.tareas.lista().filter(t => (t.otrasMetas || []).includes(g.id)).forEach(t => db.actualizar('tareas', t.id, { otrasMetas: t.otrasMetas.filter(x => x !== g.id) }));
        const t = db.lista('metas'); t.filter(x => x.id !== g.id && (padreDe(x, t) || {}).id === g.id).forEach(x => db.actualizar('metas', x.id, { padreId: '' }));
        db.lista('suenos').filter(s => s.metaId === g.id).forEach(s => db.actualizar('suenos', s.id, { metaId: '' }));
        db.eliminar('metas', g.id);
      } : null
    });
  };

  /* Editor de las metas del modelo anterior (las archivadas del plan anterior). */
  const CAMPOS_ANT = [
    { k: 'nombre', l: 'Nombre', req: true }, { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 2 },
    { k: 'categoria', l: 'Área', t: 'select', op: () => areasOp(areaEditando), ancho: 'medio' }, { k: 'inicio', l: 'Fecha de inicio', t: 'date', ancho: 'tercio' },
    { k: 'fechaObjetivo', l: 'Fecha objetivo', t: 'date', ancho: 'tercio' }, { k: 'resultado', l: 'Resultado esperado', t: 'textarea', filas: 2 },
    { k: 'indicador', l: 'Indicador de éxito', ancho: 'completo' }, { k: 'acciones', l: 'Plan de acción: acciones concretas', t: 'lineas', filas: 5 },
    { k: 'obstaculos', l: 'Obstáculos posibles', t: 'textarea', filas: 2 }, { k: 'plan', l: 'Cómo los voy a enfrentar', t: 'textarea', filas: 2 }
  ];
  function editarAnterior(g) {
    areaEditando = g;
    ui.editar({ titulo: 'Editar meta (plan anterior)', ancho: 'ancho', campos: CAMPOS_ANT, valores: g,
      guardar: v => { db.actualizar('metas', g.id, Object.assign(v, { ejemplo: false })); return true; },
      eliminar: () => {
        R.tareas.lista().filter(t => t.objetivoId === g.id).forEach(t => db.actualizar('tareas', t.id, { objetivoId: '' }));
        db.lista('suenos').filter(s => s.metaId === g.id).forEach(s => db.actualizar('suenos', s.id, { metaId: '' }));
        db.eliminar('metas', g.id);
      } });
  }

  /* ---------- Indicadores ---------- */
  const CAMPOS_IND = [
    { k: 'nombre', l: 'Indicador', req: true, ph: 'Ej.: Clientes activos' },
    { k: 'clase', l: '¿Qué mide?', t: 'select', op: ui.opciones(CLASES_IND), def: 'resultado', ancho: 'medio', ayuda: 'Resultado: lo que quieres conseguir. Actividad: lo que haces para conseguirlo. De seguimiento: un dato que te ayuda a ver cómo vas.' },
    { k: 'unidad', l: 'Unidad de medida', ph: 'clientes, RD$ al mes, km…', ancho: 'medio', ayuda: 'Si empieza por RD$ o US$ se muestra como dinero.' },
    { k: 'inicial', l: 'Valor inicial', t: 'number', ancho: 'tercio', ayuda: 'Déjalo vacío si todavía no lo sabes.' },
    { k: 'objetivo', l: 'Valor objetivo', t: 'number', ancho: 'tercio' },
    { k: 'objetivoHasta', l: 'Hasta (si es un rango)', t: 'number', ancho: 'tercio' },
    { k: 'cambio', l: 'O bien: cambio desde el inicial', t: 'number', ancho: 'medio', ayuda: 'Ej.: −20 para «bajar 20». Si lo usas, deja vacío el valor objetivo.' },
    { k: 'fuente', l: '¿De dónde sale el valor actual?', t: 'select', op: ui.opciones(FUENTES), ancho: 'medio' },
    { k: 'principal', l: 'Es el indicador principal de esta meta', t: 'check', ancho: 'completo' }
  ];
  function editarIndicador(g, indId) {
    const ind = indId ? (g.indicadores || []).find(x => x.id === indId) : null;
    ui.editar({
      titulo: ind ? 'Editar indicador' : 'Nuevo indicador', ancho: 'estrecho', campos: CAMPOS_IND,
      valores: ind || { clase: 'resultado', principal: !M.principal(g) },
      guardar: v => {
        if (v.objetivo !== null && v.cambio !== null) return 'Usa el valor objetivo o el cambio desde el inicial, no los dos.';
        if (v.objetivoHasta !== null && v.objetivo === null) return 'Para un rango escribe también el valor objetivo (el mínimo).';
        if (v.objetivoHasta !== null && v.objetivoHasta < v.objetivo) return 'El «hasta» debe ser mayor que el valor objetivo.';
        let lista = (g.indicadores || []).slice(), texto;
        if (v.principal) lista = lista.map(x => x.id !== (ind && ind.id) && x.principal ? Object.assign({}, x, { principal: false }) : x);
        if (ind) {
          const val = x => vacio(x) ? '—' : x === true ? 'sí' : x === false ? 'no' : x;
          const c = ['nombre', 'clase', 'unidad', 'inicial', 'objetivo', 'objetivoHasta', 'cambio', 'fuente', 'principal'].filter(k => String(ind[k] ?? '') !== String(v[k] ?? '') && !(vacio(ind[k]) && v[k] === false)).map(k => `${k} ${val(ind[k])} → ${val(v[k])}`);
          if (!c.length) return true;
          lista = lista.map(x => x.id === ind.id ? Object.assign({}, x, v) : x);
          texto = `Indicador «${ind.nombre}» cambiado: ${c.join(' · ')}. Sus registros se conservan.`;
        } else { lista.push(Object.assign({ id: u.id(), registros: [], creado: new Date().toISOString() }, v)); texto = `Indicador agregado: ${v.nombre}`; }
        db.actualizar('metas', g.id, { indicadores: lista, historial: [...(g.historial || []), { f: new Date().toISOString(), texto }] });
        return true;
      }
    });
  }
  function registrarValor(g, indId) {
    const ind = (g.indicadores || []).find(x => x.id === indId);
    ui.editar({
      titulo: `Registrar: ${ind.nombre}`, ancho: 'estrecho',
      campos: [{ k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'medio' }, { k: 'valor', l: `Valor${ind.unidad ? ' (' + ind.unidad + ')' : ''}`, t: 'number', req: true, ancho: 'medio' }, { k: 'nota', l: 'Nota (opcional)', ph: 'De dónde sale o qué pasó' }],
      valores: { fecha: u.hoy() },
      guardar: v => {
        if (v.fecha > u.hoy()) return 'No se puede registrar un valor con fecha futura.';
        registrar(g, ind.id, v); M.anotar(g.id, `${ind.nombre}: se registró ${u.num(v.valor, 2)} ${ind.unidad || ''} (${u.fmtFecha(v.fecha)})`.replace(/\s+/g, ' ').trim());
        return true;
      }
    });
  }

  /* ---------- Áreas y jerarquía ---------- */
  const AREA_VIS = {
    'HumanConnect': ['#7A2E3A', 'maletin'], 'UGC': ['#8E6F86', 'camara'], 'Desarrollo profesional': ['#5E3A4E', 'libro'], 'Finanzas personales': ['#C9A96E', 'planta'],
    'Salud': ['#6B7144', 'latido'], 'Inglés': ['#B9827F', 'pluma'], 'Espiritualidad': ['#5E3A4E', 'vela'], 'Matrimonio': ['#B9827F', 'anillos'],
    'Experiencias': ['#6B7144', 'avion'], 'Equilibrio vida-trabajo': ['#A79B8C', 'taza'],
    'Matrimonio y familia': ['#B9827F', 'anillos'], 'Salud y cuerpo': ['#6B7144', 'latido'], 'Hogar': ['#C9A96E', 'casa'], 'Finanzas': ['#6B7144', 'planta'],
    'Marca personal': ['#B9827F', 'pluma'], 'Educación y crecimiento': ['#8E6F86', 'libro'], 'Viajes y experiencias': ['#A79B8C', 'avion'],
    'Estilo de vida': ['#C9A96E', 'taza'], 'Madurez emocional': ['#8E6F86', 'flor'], 'Personal': ['#5E3A4E', 'estrella']
  };
  const visArea = a => AREA_VIS[a] || ['#A79B8C', 'chispas'];
  M.colorArea = a => visArea(a)[0];
  const idArea = a => 'area-' + String(a || 'otras').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const ordenArea = a => { const i = AREAS.indexOf(a); if (i >= 0) return i; const j = AREAS_ANTERIORES.indexOf(a); return j >= 0 ? 20 + j : 99; };
  /** Objetivo superior (por padreId; en metas antiguas, por su clave del plan 2027). */
  function padreDe(g, todas) {
    if (g.padreId !== undefined) return g.padreId ? todas.find(x => x.id === g.padreId && x.id !== g.id) || null : null;
    const k = g.plan2027 || ''; if (!k) return null;
    const clave = k.includes(':') ? k.split(':')[0] : k.startsWith('hc-') ? 'humanconnect' : null;
    return clave ? todas.find(x => x.plan2027 === clave && x.id !== g.id) || null : null;
  }
  M.padreDe = g => padreDe(g, db.lista('metas'));
  const esTrimestre = g => g.tipo === 'trimestral' && /^trimestre-/.test(g.plan2027 || '');

  /* ---------- Trimestres (Fase 2) ---------- */
  const TRIM = [1, 2, 3, 4].map(n => ({ n, clave: `2027-T${n}`, nombre: `Q${n}`, meses: ['enero – marzo', 'abril – junio', 'julio – septiembre', 'octubre – diciembre'][n - 1], inicio: `2027-${String(3 * n - 2).padStart(2, '0')}-01`, fin: ['2027-03-31', '2027-06-30', '2027-09-30', '2027-12-31'][n - 1] }));
  M.TRIM = TRIM;
  const trimActual = () => { const h = u.hoy(); return h < '2027-01-01' ? 1 : h > '2027-12-31' ? 4 : Math.floor((+h.slice(5, 7) - 1) / 3) + 1; };
  const anualesNuevas = () => db.lista('metas').filter(g => M.nuevo(g) && g.tipo === 'anual' && M.vigente(g)).sort((a, b) => ordenArea(a.categoria) - ordenArea(b.categoria));
  const delTrimestre = (anual, clave) => db.lista('metas').filter(x => x.padreId === anual.id && x.tipo === 'trimestral' && x.periodo === clave && !x.archivada);
  M.delTrimestre = delTrimestre;
  /** Un indicador se cuenta desde 0 en el trimestre, salvo los que son un valor a una fecha (clientes activos, peso, montos al mes, ritmos). */
  const conteoDe = ai => (ai.fuente || !vacio(ai.cambio) || /al mes|por semana|%|lb/.test(ai.unidad || '')) ? 'valor' : 'acumulado';

  /* Propuesta del Q1: con qué submetas e indicadores empezar. Sin cifras: las metas numéricas las pones tú. */
  const PROP_Q1 = {
    'g27-hc-clientes': { nombre: 'Base comercial lista y prospección en marcha', sub: [1, 2, 3, 4, 5, 6], ind: [1, 3, 4, 5] },
    'g27-hc-facturacion': { nombre: 'Servicios, paquetes y registro de facturas y cobros ordenados', sub: [1, 3, 7, 8], ind: [1, 2] },
    'g27-hc-instagram': { nombre: 'Pilares, calendario y ritmo de publicación', sub: [1, 2, 7, 8, 9], ind: [1, 3] },
    'g27-ugc': { nombre: 'Identidad, portafolio y tarifas listos', sub: [1, 2, 3, 4, 5, 6], ind: [3, 4] },
    'g27-finanzas': { nombre: 'Ingresos registrados y finanzas separadas', sub: [1, 2, 3, 6, 7, 8], ind: [1, 3] },
    'g27-salud': { nombre: 'Punto de partida y rutina sostenible', sub: [1, 2, 3, 5, 8], ind: [1, 2] },
    'g27-running': { nombre: 'Evaluar mi condición y construir resistencia', sub: [1, 2, 3, 7], ind: [2, 3] },
    'g27-espiritualidad': { nombre: 'Oración diaria y plan de lectura en marcha', sub: [1, 2, 3, 4], ind: [1, 2] },
    'g27-ingles': { nombre: 'Nivel inicial y plan de estudio semanal', sub: [1, 2, 3, 4, 5], ind: [1] },
    'g27-hr-law': { nombre: 'Fundamentos y leyes laborales federales', sub: [1, 2, 10], ind: [1, 2] },
    'g27-experiencias': { nombre: 'Lista de experiencias y primeras salidas', sub: [1, 2, 6, 7, 9], ind: [1] },
    'g27-equilibrio': { nombre: 'Límites de horario y planificación semanal', sub: [1, 2, 3, 5], ind: [1] },
    'g27-matrimonio': { nombre: 'Momentos de calidad cada semana', sub: [1, 2, 3], ind: [3, 1] }
  };
  const descartadas = () => db.ajustes().propQ1Descartadas || [];
  const propuestasQ1 = () => anualesNuevas().filter(g => PROP_Q1[g.id] && !delTrimestre(g, TRIM[0].clave).length && !descartadas().includes(g.id));
  const propDe = g => { const p = PROP_Q1[g.id]; const subs = g.submetas || [], inds = M.indicadores(g); return { nombre: p.nombre, trabaja: p.sub.map(i => (subs[i - 1] || {}).id).filter(Boolean), indSel: p.ind.map(i => (inds[i - 1] || {}).id).filter(Boolean) }; };

  /* ---------- Meses (Fase 3) ---------- */
  const NOM_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const MESES = NOM_MES.map((nom, i) => { const n = i + 1, mm = String(n).padStart(2, '0'); return { n, clave: `2027-${mm}`, nombre: nom, corto: nom.slice(0, 3), trim: Math.floor(i / 3) + 1, inicio: `2027-${mm}-01`, fin: u.iso(new Date(2027, n, 0)) }; });
  M.MESES = MESES;
  const mesActual = () => { const h = u.hoy(); return h < '2027-01-01' ? 1 : h > '2027-12-31' ? 12 : +h.slice(5, 7); };
  /** Nivel de planificación: qué periodo es y cómo se nombra. */
  const NIVEL = {
    trimestral: n => { const T = TRIM[n - 1]; return { tipo: 'trimestral', n, clave: T.clave, nombre: T.nombre, de: 'del ' + T.nombre, este: 'este trimestre', palabra: 'trimestre', dentro: 'del trimestre', planTit: 'Planificar el ' + T.nombre, titulo: `${T.nombre} (${T.meses})`, inicio: T.inicio, fin: T.fin }; },
    mensual: n => { const Mx = MESES[n - 1]; const nm = Mx.nombre.toLowerCase(); return { tipo: 'mensual', n, clave: Mx.clave, nombre: nm, de: 'de ' + nm, este: 'este mes', palabra: 'mes', dentro: 'del mes', planTit: 'Planificar ' + nm, titulo: Mx.nombre, inicio: Mx.inicio, fin: Mx.fin }; },
    semanal: i => { const S = SEMANAS[i]; return { tipo: 'semanal', n: i, clave: S.clave, nombre: 'semana del ' + S.corta, de: 'de la semana', este: 'esta semana', palabra: 'semana', dentro: 'de la semana', planTit: 'Planificar la semana del ' + S.corta, titulo: 'semana del ' + S.larga, inicio: S.lunes, fin: S.domingo }; }
  };
  /* ---------- Semanas (Fase 4): de lunes a domingo; cada semana va con el mes de su jueves ---------- */
  const DIAS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['7', 'Dom']];
  const DIAS_LARGO = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const masDias = (iso, n) => { const d = new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n); return u.iso(d); };
  const mesTxt = iso => NOM_MES[+iso.slice(5, 7) - 1].toLowerCase();
  const SEMANAS = (() => { const l = []; for (let lun = '2026-12-28'; lun <= '2027-12-27'; lun = masDias(lun, 7)) { const dom = masDias(lun, 6), jue = masDias(lun, 3);
    const mes = jue < '2027-01-01' ? 1 : +jue.slice(5, 7); const mismo = lun.slice(5, 7) === dom.slice(5, 7);
    l.push({ i: l.length, clave: lun, lunes: lun, domingo: dom, mes, corta: `${+lun.slice(8)}${mismo ? '' : ' ' + mesTxt(lun).slice(0, 3)} al ${+dom.slice(8)} ${mesTxt(dom).slice(0, 3)}`, larga: `${+lun.slice(8)}${mismo ? '' : ' de ' + mesTxt(lun)} al ${+dom.slice(8)} de ${mesTxt(dom)}` }); } return l; })();
  M.SEMANAS = SEMANAS;
  const semanaActual = () => { const h = u.hoy(); const i = SEMANAS.findIndex(S => S.lunes <= h && h <= S.domingo); return i >= 0 ? i : h < SEMANAS[0].lunes ? 0 : SEMANAS.length - 1; };
  const idxSemana = clave => Math.max(0, SEMANAS.findIndex(S => S.clave === clave));
  const nivelDe = g => g.tipo === 'semanal' ? NIVEL.semanal(idxSemana(g.periodo)) : g.tipo === 'mensual' ? NIVEL.mensual(+String(g.periodo).slice(5)) : NIVEL.trimestral(+String(g.periodo).slice(-1));
  /** La meta anual de la que viene un objetivo (sube por los objetivos superiores). */
  function anualDe(g) { let x = g, i = 0; while (x && x.tipo !== 'anual' && x.padreId && i++ < 6) x = db.obtener('metas', x.padreId); return x && x.tipo === 'anual' ? x : null; }
  M.anualDe = anualDe;
  const delPeriodo = (padre, tipo, clave) => db.lista('metas').filter(x => x.padreId === padre.id && x.tipo === tipo && x.periodo === clave && !x.archivada);
  M.delPeriodo = delPeriodo;
  /** Submetas del año que se pueden elegir: las que trabaja el objetivo superior (si eligió), o todas. */
  const subsDisponibles = (padre, previo) => { const an = anualDe(padre) || padre; const todas = an.submetas || []; if (padre.tipo === 'anual' || !(padre.trabaja || []).length) return todas; return todas.filter(sm => padre.trabaja.includes(sm.id) || (previo && (previo.trabaja || []).includes(sm.id))); };

  /** Crear o cambiar el objetivo de un trimestre o de un mes: submetas del año que se trabajan y qué indicadores se siguen (con su meta, si tú la pones). */
  function guardarPeriodo(padre, N, v, previo, origen) {
    const ahora = new Date().toISOString();
    const deArriba = M.indicadores(padre);
    const sel = deArriba.filter(ai => (v.indSel || []).includes(ai.id));
    const meta = ai => v['m_' + ai.id] === undefined ? null : v['m_' + ai.id];
    let inds = previo ? (previo.indicadores || []).slice() : [];
    const hist = [];
    sel.forEach(ai => {
      const ya = inds.find(x => x.deIndicador === ai.id);
      if (ya) {
        const cambios = {};
        if (String(ya.objetivo ?? '') !== String(meta(ai) ?? '')) { cambios.objetivo = meta(ai); hist.push(`Meta ${N.de} para «${ai.nombre}»: ${vacio(ya.objetivo) ? '—' : ya.objetivo} → ${vacio(meta(ai)) ? '—' : meta(ai)}`); }
        if (ya.archivado) { cambios.archivado = false; hist.push(`Indicador recuperado: ${ai.nombre}`); }
        if (Object.keys(cambios).length) inds = inds.map(x => x === ya ? Object.assign({}, x, cambios) : x);
      } else {
        inds.push({ id: u.id(), nombre: ai.nombre, clase: ai.clase, unidad: ai.unidad || '', deIndicador: ai.id, fuente: ai.fuente || '', conteo: ai.conteo || conteoDe(ai), inicial: null, objetivo: meta(ai), objetivoHasta: null, cambio: null, principal: false, registros: [], creado: ahora });
        if (previo) hist.push(`Indicador agregado: ${ai.nombre}`);
      }
    });
    inds = inds.map(x => x.deIndicador && !sel.some(ai => ai.id === x.deIndicador) && !x.archivado ? (hist.push(`Indicador archivado: ${x.nombre} (sus registros se conservan)`), Object.assign({}, x, { archivado: true, principal: false })) : x);
    // Principal: el que viene del principal de arriba; si no, el primero con meta.
    const activos = inds.filter(x => !x.archivado);
    const pa = M.principal(padre); const principal = activos.find(x => pa && x.deIndicador === pa.id && !vacio(x.objetivo)) || activos.find(x => !vacio(x.objetivo)) || null;
    inds = inds.map(x => Object.assign({}, x, { principal: !!principal && x.id === principal.id }));
    const medicion = principal ? 'cuantitativa' : 'cualitativa';
    const cuenta = (a, b) => (a || []).filter(id => !(b || []).includes(id)).length;
    if (previo) {
      const quitadas = cuenta(previo.trabaja, v.trabaja), nuevas = cuenta(v.trabaja, previo.trabaja);
      if (quitadas || nuevas) hist.push(`Submetas del año en ${N.este}: ${nuevas ? '+' + nuevas : ''}${nuevas && quitadas ? ' / ' : ''}${quitadas ? '−' + quitadas : ''}`);
      const pq = cuenta(previo.proyectos, v.proyectos), pn = cuenta(v.proyectos, previo.proyectos);
      if (v.proyectos !== undefined && (pq || pn)) hist.push(`Proyectos relacionados: ${pn ? '+' + pn : ''}${pn && pq ? ' / ' : ''}${pq ? '−' + pq : ''}`);
      ['nombre', 'resultado', 'prioridad'].forEach(k => { if (v[k] !== undefined && (previo[k] || '') !== (v[k] || '')) hist.push(`${ETQ[k]}: ${legible(k, previo[k])} → ${legible(k, v[k])}`); });
      const cambios = { nombre: v.nombre, resultado: v.resultado, trabaja: v.trabaja || [], indicadores: inds, medicion, historial: [...(previo.historial || []), ...hist.map(texto => ({ f: ahora, texto }))] };
      if (v.prioridad !== undefined) cambios.prioridad = v.prioridad;
      if (v.proyectos !== undefined) cambios.proyectos = v.proyectos;
      if (v.dias !== undefined) { const nd = l => (l || []).map(d => DIAS[d - 1][1]).join(', ') || '—'; if (nd(previo.dias) !== nd(v.dias)) hist.push(`Días: ${nd(previo.dias)} → ${nd(v.dias)}`); cambios.dias = v.dias; }
      db.actualizar('metas', previo.id, cambios);
      return previo;
    }
    const g = db.crear('metas', {
      modelo: 2, tipo: N.tipo, periodo: N.clave, padreId: padre.id, nombre: v.nombre, resultado: v.resultado || '', descripcion: '', notas: '',
      categoria: padre.categoria, clase: padre.clase || '', prioridad: v.prioridad !== undefined ? v.prioridad : (padre.prioridad || ''), naturaleza: padre.naturaleza || 'resultado', medicion,
      estado: 'no_iniciado', inicio: N.inicio, fechaObjetivo: N.fin, trabaja: v.trabaja || [], proyectos: v.proyectos || [], ...(N.tipo === 'semanal' ? { dias: v.dias || [] } : {}), submetas: [], hitos: [], evidencias: [], indicadores: inds,
      origen: origen || '', historial: [{ f: ahora, texto: origen === 'propuesta' ? `Objetivo ${N.de} creado al aprobar la propuesta` : String(origen || '').startsWith('traslado:') ? `Objetivo ${N.de} creado: trasladado de la semana anterior` : `Objetivo ${N.de} creado` }]
    });
    if (String(origen || '').startsWith('traslado:')) M.anotar(origen.slice(9), `Trasladado a la semana del ${N.titulo.replace(/^semana del /i, '')}`);
    M.anotar(padre.id, `Objetivo ${N.de} agregado: ${v.nombre}`);
    return g;
  }
  const guardarTrimestre = (anual, n, v, previo, origen) => guardarPeriodo(anual, NIVEL.trimestral(n), v, previo, origen);

  const opProyectos = () => db.lista('proyectos').filter(p => p.estado !== 'terminado').map(p => [p.id, p.nombre]);
  function planificar(padre, N, { previo, base, origen } = {}) {
    const deArriba = M.indicadores(padre); const subs = subsDisponibles(padre, previo);
    const val = previo ? { dias: previo.dias || [], nombre: previo.nombre, resultado: previo.resultado, prioridad: previo.prioridad || '', trabaja: previo.trabaja || [], proyectos: previo.proyectos || [], indSel: (previo.indicadores || []).filter(x => !x.archivado && x.deIndicador).map(x => x.deIndicador) }
      : Object.assign({ nombre: '', resultado: '', prioridad: padre.prioridad || '', trabaja: [], proyectos: padre.proyectos || [], indSel: [] }, base || {});
    deArriba.forEach(ai => { const q = previo && (previo.indicadores || []).find(x => x.deIndicador === ai.id && !x.archivado); val['m_' + ai.id] = q ? q.objetivo : null; });
    const proys = opProyectos();
    const ayudaMeta = ai => (( ai.conteo || conteoDe(ai)) === 'acumulado' ? `Se cuenta desde 0 dentro ${N.dentro}.` : `Es un valor a una fecha (por ejemplo, al cierre ${N.dentro}).`) + (padre.tipo !== 'anual' ? (vacio(ai.objetivo) ? ` Meta ${nivelDe(padre).de}: por definir.` : ` Meta ${nivelDe(padre).de}: ${fmtValor(ai.objetivo, ai.unidad)}.`) : '');
    const campos = [
      { k: 'nombre', l: `Objetivo ${N.de} (${N.titulo})`, req: true },
      { k: 'resultado', l: `¿Qué quieres conseguir ${N.este}?`, t: 'textarea', filas: 2 },
      { k: 'prioridad', l: `Prioridad ${N.este}`, t: 'select', op: Object.entries(PRIORIDADES), ancho: 'medio' },
      { k: 'trabaja', l: `Submetas del año que trabajarás ${N.este}`, t: 'chips', op: subs.map(sm => [sm.id, sm.texto]), ayuda: padre.tipo !== 'anual' && (padre.trabaja || []).length ? `Se muestran las que elegiste en el objetivo ${nivelDe(padre).de}.` : '' },
      ...(N.tipo === 'semanal' ? [{ k: 'dias', l: 'Días en que le dedicarás tiempo', t: 'chips', op: DIAS, ayuda: 'Elige solo los días que de verdad le vas a dedicar. No hace falta llenar la semana.' }] : []),
      ...(proys.length ? [{ k: 'proyectos', l: 'Proyectos relacionados', t: 'chips', op: proys }] : []),
      { k: 'sep', l: 'Indicadores que vas a seguir', t: 'separador', ayuda: 'La meta de cada uno es opcional: déjala vacía si todavía no la decides. Ninguna cifra se pone sola.' },
      { k: 'indSel', l: 'Indicadores', t: 'chips', op: deArriba.map(ai => [ai.id, ai.nombre]) },
      ...deArriba.map(ai => ({ k: 'm_' + ai.id, l: `Meta ${N.de}: ${ai.nombre}${ai.unidad ? ' (' + ai.unidad + ')' : ''}`, t: 'number', ancho: 'medio', ayuda: ayudaMeta(ai) }))
    ];
    ui.editar({
      titulo: previo ? `Cambiar el plan ${N.de}` : `${N.planTit} · ${padre.nombre}`, ancho: 'ancho', campos, valores: val,
      alAbrir: (m, form) => {
        const ver = () => { const sl = [...form.querySelectorAll('#f-indSel input:checked')].map(i => i.value); deArriba.forEach(ai => { const c = form.querySelector('#f-m_' + CSS.escape(ai.id)); if (c) c.closest('.form-campo').hidden = !sl.includes(ai.id); }); };
        form.querySelectorAll('#f-indSel input').forEach(i => i.addEventListener('change', ver)); ver();
      },
      guardar: v => {
        let neg = false;
        deArriba.forEach(ai => { if (!(v.indSel || []).includes(ai.id)) delete v['m_' + ai.id]; else if (v['m_' + ai.id] !== null && v['m_' + ai.id] < 0 && vacio(ai.cambio)) neg = true; });
        if (neg) return `Una meta ${N.de} no puede ser negativa.`;
        guardarPeriodo(padre, N, v, previo, origen || (base ? 'propuesta' : ''));
        est.vista = N.tipo; if (N.tipo === 'mensual') est.mes = N.n; else if (N.tipo === 'semanal') est.sem = N.n; else est.trim = N.n; return true;
      }
    });
  }
  const planificarTrimestre = (anual, n, op) => planificar(anual, NIVEL.trimestral(n), op);

  /* Propuesta del mes: reparte en orden las submetas que el trimestre trabaja entre sus tres meses. Sin cifras. */
  const descartadasMes = () => db.ajustes().propMesDescartadas || [];
  const trimestralesDe = n => anualesNuevas().flatMap(g => delTrimestre(g, TRIM[n - 1].clave));
  function propMesDe(Q, mesN) {
    const an = anualDe(Q); const orden = (an && an.submetas || []).map(sm => sm.id);
    const ids = (Q.trabaja || []).slice().sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    const k = (mesN - 1) % 3, tam = Math.ceil(ids.length / 3); const trozo = ids.slice(k * tam, (k + 1) * tam);
    if (!trozo.length) return null;
    const txt = id => ((an.submetas || []).find(sm => sm.id === id) || {}).texto || '';
    return { nombre: txt(trozo[0]).replace(/\.$/, '') + (trozo.length > 1 ? ` y ${trozo.length - 1} más` : ''), resultado: '', trabaja: trozo, indSel: M.indicadores(Q).map(i => i.id) };
  }
  const mensualesDe = mesN => trimestralesDe(MESES[mesN - 1].trim).flatMap(Q => delPeriodo(Q, 'mensual', MESES[mesN - 1].clave));
  const descartadasSem = () => db.ajustes().propSemDescartadas || [];
  /* Propuesta de la semana: reparte en orden y escalonado (cada objetivo empieza en una semana distinta), entre las semanas del mes, las submetas del año del objetivo del mes que siguen pendientes. Sin cifras ni días. */
  function propSemDe(m, i) {
    const an = anualDe(m); if (!an) return null; const semanas = SEMANAS.filter(S => S.mes === SEMANAS[i].mes); const k = semanas.findIndex(S => S.i === i);
    const orden = (an.submetas || []).map(sm => sm.id); const ids = (m.trabaja || []).slice().sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    const W = semanas.length, o = Math.max(0, mensualesDe(SEMANAS[i].mes).sort((x, y) => ordenArea(x.categoria) - ordenArea(y.categoria)).findIndex(x => x.id === m.id)); const trozo = ids.filter((id, j) => (Math.floor(j * W / ids.length) + o) % W === k).filter(id => !((an.submetas || []).find(sm => sm.id === id) || {}).hecho);
    if (!trozo.length) return null; const txt = id => ((an.submetas || []).find(sm => sm.id === id) || {}).texto || '';
    return { nombre: txt(trozo[0]).replace(/\.$/, '') + (trozo.length > 1 ? ` y ${trozo.length - 1} más` : ''), resultado: '', trabaja: trozo, dias: [], indSel: M.indicadores(m).map(x => x.id) };
  }
  const propuestasSem = i => mensualesDe(SEMANAS[i].mes).filter(m => !delPeriodo(m, 'semanal', SEMANAS[i].clave).length && !descartadasSem().includes(`${m.id}:${SEMANAS[i].clave}`)).map(m => ({ m, p: propSemDe(m, i) })).filter(x => x.p);
  const propuestasMes = mesN => { const Mx = MESES[mesN - 1]; return trimestralesDe(Mx.trim).filter(Q => !delPeriodo(Q, 'mensual', Mx.clave).length && !descartadasMes().includes(`${Q.id}:${Mx.clave}`)).map(Q => ({ Q, p: propMesDe(Q, mesN) })).filter(x => x.p); };

  const est = { vista: 'resumen', filtro: 'vigentes', abierta: null, trim: trimActual(), mes: mesActual(), sem: semanaActual(), area: '' };

  /* ---------- Tarjeta ---------- */
  function lineaPrincipal(g) {
    if (!M.nuevo(g)) {
      const p = M.progreso(g);
      return `<span>${M.medida(g) === 'numero' ? 'Medida por su indicador numérico' : M.medida(g) === 'manual' ? 'Avance registrado por ti' : `${M.elementos(g).filter(x => x.hecho).length} de ${M.elementos(g).length} pasos`} · ${p} %</span>`;
    }
    const ind = M.principal(g);
    const plan = ['trimestral', 'mensual', 'semanal'].includes(g.tipo); const sub = plan ? M.elementos(g).filter(x => x.tipo === 'submetaAnual' || x.tipo === 'submeta') : (g.submetas || []); const hechas = sub.filter(s => s.hecho).length;
    const subTxt = sub.length ? `<span>${hechas} de ${sub.length} ${plan ? 'submetas y acciones' : 'submetas'}</span>` : '';
    if (g.medicion === 'cuantitativa' && ind) {
      const a = M.actual(ind);
      return `<span><b>${esc(ind.nombre)}:</b> ${a ? fmtValor(a.valor, ind.unidad) : `<span class="pend">${PEND}</span>`} <span class="nota">de</span> ${fmtObjetivo(ind)}</span>${subTxt}`;
    }
    return subTxt || '<span class="nota">Sin submetas todavía</span>';
  }
  function tarjeta(g, papel) {
    const abierta = est.abierta === g.id; const nuevo = M.nuevo(g);
    const p = M.progreso(g); const e = M.estado(g); const [color, ilu] = visArea(g.categoria);
    const plan = nuevo && ['trimestral', 'mensual', 'semanal'].includes(g.tipo);
    const sub = !nuevo ? M.elementos(g) : plan ? M.elementos(g).filter(x => x.tipo === 'submetaAnual' || x.tipo === 'submeta') : (g.submetas || []).map(x => ({ hecho: !!x.hecho, texto: x.texto }));
    const hechas = sub.filter(x => x.hecho).length;
    const puntos = sub.length ? `<div class="mt-puntos" aria-hidden="true">${sub.slice(0, 24).map(x => `<i class="${x.hecho ? 'h' : ''}"></i>`).join('')}${sub.length > 24 ? `<span>+${sub.length - 24}</span>` : ''}</div>` : '';
    const ind = nuevo && g.medicion === 'cuantitativa' ? M.principal(g) : null; const a = ind && M.actual(ind);
    const dato = [sub.length ? `${hechas} de ${sub.length} ${plan || !nuevo ? 'pasos' : 'submetas'}` : (nuevo ? 'sin pasos todavía' : ''),
      ind ? `${esc(ind.nombre)}: ${a ? fmtValor(a.valor, ind.unidad) : '—'} de ${fmtObjetivo(ind)}` : '',
      p !== null && (!nuevo || ind) ? `${p} %` : ''].filter(Boolean).join(' · ');
    const marca = g.archivada ? 'Archivada' : ['completado', 'en_riesgo', 'pausado', 'cancelado'].includes(e) ? ESTADOS[e] : '';
    const dias = g.tipo === 'semanal' ? ((g.dias || []).length ? g.dias.map(d => DIAS[d - 1][1]).join(' · ') : 'sin día') : '';
    return `<article class="tarjeta meta-tarjeta mt-postal ${papel ? 'meta-' + papel : ''} ${g.archivada ? 'meta-archivada' : ''} ${abierta ? 'abierta' : ''}" id="meta-${g.id}" style="--c:${color}">
      <div class="mt-p-cab"><span class="mt-p-ilu" aria-hidden="true">${R.ilu ? R.ilu(ilu, 'sin-borde') : ic('metas')}</span><span class="mt-p-et">${esc(nuevo ? (g.tipo === 'anual' && est.vista === 'anual' ? '' : g.categoria || '') : (TIPOS[g.tipo] || ''))}</span>
        ${g.prioridad === 'principal' ? '<span class="mt-p-pri" title="Prioridad principal">principal</span>' : ''}${marca ? `<span class="mt-p-marca ${e === 'en_riesgo' ? 'riesgo' : ''}">${esc(marca)}</span>` : ''}<span class="flex1"></span>${dias ? `<span class="mt-p-dias">${dias}</span>` : ''}${ui.btnIc('editar', 'editar', 'Editar meta', `data-id="${g.id}"`)}</div>
      <button type="button" class="mt-p-nombre" data-acc="abrir" data-id="${g.id}" aria-expanded="${abierta}">${esc(g.nombre)}${ui.ejemplo(g)}<span class="mt-p-flecha" aria-hidden="true">${ic(abierta ? 'abajo' : 'der')}</span></button>
      ${puntos}${dato ? `<p class="mt-p-dato">${dato}</p>` : ''}
      ${abierta ? (nuevo ? detalle(g) : detalleAnterior(g)) : ''}
    </article>`;
  }

  function filaIndicador(g, ind) {
    const a = M.actual(ind); const pc = M.pctIndicador(ind);
    const regs = (ind.registros || []).slice().sort((x, y) => (y.fecha + (y.creado || '')).localeCompare(x.fecha + (x.creado || '')));
    return `<div class="ind-fila ${ind.principal ? 'ind-principal' : ''}">
      <div class="ind-cab"><div class="flex1"><b>${esc(ind.nombre)}</b> <span class="chip ${ind.clase === 'resultado' ? 'chip-champ' : 'chip-gris'}">${esc(CLASES_IND[ind.clase] || 'Resultado')}</span>${ind.principal ? ' <span class="chip">Principal</span>' : ''}</div>
        <div class="item-acc">${ind.fuente ? '' : ui.btn('Registrar', 'indValor', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}" data-i="${ind.id}"` })}${ui.btnIc('editar', 'indEditar', 'Editar indicador', `data-id="${g.id}" data-i="${ind.id}"`)}${ui.btnIc('carpeta', 'indArchivar', 'Archivar indicador', `data-id="${g.id}" data-i="${ind.id}"`)}</div></div>
      ${!ind.principal && vacio(ind.inicial) && ind.conteo !== 'acumulado' && !a && vacio(ind.objetivo) && vacio(ind.cambio) ? `<div class="ind-valores"><span class="pend">Sin datos todavía</span></div>` : `<div class="ind-valores"><span><span class="nota">Inicial</span> ${ind.conteo === 'acumulado' ? '0 <span class="nota">· se cuenta dentro del periodo</span>' : fmtValor(ind.inicial, ind.unidad)}</span><span><span class="nota">Actual</span> ${a ? fmtValor(a.valor, ind.unidad) : `<span class="pend">${PEND}</span>`}${a ? ` <span class="nota">· ${a.auto ? esc(a.texto) : esc(u.fmtFecha(a.fecha))}</span>` : ind.fuente ? ` <span class="nota">· se toma de ${esc(FUENTES[ind.fuente] || 'otra sección')}</span>` : ''}</span><span><span class="nota">Objetivo</span> ${fmtObjetivo(ind)}</span></div>`}
      ${pc !== null ? ui.barra(pc) : ''}
      ${regs.length ? `<details class="ind-hist"><summary>Historial (${regs.length})</summary><ul>${regs.map(r => `<li><b>${esc(u.fmtFecha(r.fecha))}</b> · ${fmtValor(r.valor, ind.unidad)}${r.nota ? ` · ${esc(r.nota)}` : ''}</li>`).join('')}</ul></details>` : ''}
    </div>`;
  }

  function detalle(g) {
    const tareas = M.tareas(g); const inds = M.indicadores(g); const archivados = (g.indicadores || []).filter(x => x.archivado);
    const hijas = db.lista('metas').filter(x => x.padreId === g.id && !(g.tipo === 'anual' && x.tipo === 'trimestral') && !(g.tipo === 'trimestral' && x.tipo === 'mensual') && !(g.tipo === 'mensual' && x.tipo === 'semanal'));
    const padre = g.padreId ? anualDe(g) : null; const plan = M.nuevo(g) && ['trimestral', 'mensual', 'semanal'].includes(g.tipo) && padre;
    const proys = (g.proyectos || []).map(id => db.obtener('proyectos', id)).filter(Boolean);
    const trabaja = padre ? (padre.submetas || []).filter(s => (g.trabaja || []).includes(s.id)) : [];
    const e = M.estado(g); const dF = g.fechaObjetivo ? u.diasEntre(u.hoy(), g.fechaObjetivo) : null;
    return `<div class="pila meta-detalle" style="gap:18px">
      <div class="mt-d-cab">${M.nuevo(g) && g.resultado ? `<p class="meta-resultado">${esc(g.resultado)}</p>` : ''}
        <div class="item-meta"><span class="chip ${e === 'completado' ? 'chip-ok' : e === 'en_riesgo' ? 'chip-peligro' : e === 'pausado' ? 'chip-aviso' : e === 'cancelado' ? 'chip-gris' : ''}">${esc(ESTADOS[e])}</span>${M.nuevo(g) ? `<span class="chip ${g.prioridad === 'principal' ? 'chip-champ' : 'chip-gris'}">${esc(g.prioridad ? PRIORIDADES[g.prioridad] : 'Prioridad por definir')}</span>` : ''}
        ${g.fechaObjetivo ? `<span>${ic('agenda')}${esc(u.fmtFecha(g.fechaObjetivo))}${dF !== null && M.vigente(g) ? ` · ${dF >= 0 ? `faltan ${dF} días` : `<b class="vencida">pasó hace ${-dF} días</b>`}` : ''}</span>` : ''}<span class="nota">${esc(TIPOS[g.tipo] || '')}${M.nuevo(g) && g.clase ? ' · ' + esc(CATEGORIAS[g.clase]) : ''}${M.nuevo(g) ? ' · ' + (g.medicion === 'cuantitativa' ? 'cuantitativa' : 'cualitativa') : ''}</span></div>
        <div class="item-meta meta-linea">${lineaPrincipal(g)}</div></div>
      ${g.descripcion ? `<p>${u.parrafos(g.descripcion)}</p>` : ''}
      ${g.tipo === 'anual' ? `<section><h4>Por trimestre</h4><div class="trim-franja">${TRIM.map(T => { const qs = delTrimestre(g, T.clave); return `<button type="button" class="trim-celda ${qs.length ? 'con' : ''}" data-acc="verTrim" data-v="${T.n}"><b>${T.nombre}</b><span class="nota">${T.meses}</span><span>${qs.length ? qs.map(q => esc(q.nombre)).join(' · ') : 'Sin planificar'}</span></button>`; }).join('')}</div></section>` : ''}
      ${M.nuevo(g) && g.tipo === 'mensual' ? `<section><h4>Por semana</h4><div class="trim-franja">${SEMANAS.filter(S => S.mes === +String(g.periodo).slice(5)).map(S => { const ss = delPeriodo(g, 'semanal', S.clave); return `<button type="button" class="trim-celda ${ss.length ? 'con' : ''}" data-acc="verSem" data-v="${S.i}"><b>${esc(S.corta)}</b><span>${ss.length ? ss.map(q => esc(q.nombre)).join(' · ') : 'Sin planificar'}</span></button>`; }).join('')}</div></section>` : ''}
      ${M.nuevo(g) && g.tipo === 'trimestral' ? `<section><h4>Por mes</h4><div class="trim-franja tres">${MESES.filter(Mx => Mx.trim === +String(g.periodo).slice(-1)).map(Mx => { const ms = delPeriodo(g, 'mensual', Mx.clave); return `<button type="button" class="trim-celda ${ms.length ? 'con' : ''}" data-acc="verMes" data-v="${Mx.n}"><b>${Mx.nombre}</b><span>${ms.length ? ms.map(q => esc(q.nombre)).join(' · ') : 'Sin planificar'}</span></button>`; }).join('')}</div></section>` : ''}
      ${plan ? `<section><div class="tarjeta-cab"><h4>Submetas del año en ${nivelDe(g).este}</h4>${ui.btn('Cambiar el plan ' + nivelDe(g).de, 'planEditar', { clase: 'btn-texto btn-peq', icono: 'editar', attrs: `data-id="${g.id}"` })}</div>
        ${g.tipo === 'semanal' ? `<p><b>Días:</b> ${(g.dias || []).length ? g.dias.map(d => DIAS_LARGO[d - 1]).join(', ') : '<span class="pend">sin días elegidos</span>'}</p>` : ''}
        <p class="nota">Meta anual: ${esc(padre.nombre)}. Al marcarlas aquí se marcan también en la meta anual (es la misma submeta).</p>
        <div class="checklist">${trabaja.map(s => `<div class="subtarea ${s.hecho ? 'hecho' : ''}">${ui.check(s.hecho, 'subHecha', `data-id="${padre.id}" data-s="${s.id}"`, 'Marcar submeta')}<span class="flex1">${esc(s.texto)}</span>${ui.btnIc('tareas', 'subATarea', 'Crear una tarea para esta submeta', `data-id="${g.id}" data-s="${s.id}" data-p="${padre.id}"`)}</div>`).join('') || `<p class="nota">No elegiste submetas del año para ${nivelDe(g).este}.</p>`}</div></section>` : ''}
      <section><div class="tarjeta-cab"><h4>Indicadores</h4>${ui.btn('Agregar indicador', 'indNuevo', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>
        <div class="ind-lista">${inds.map(i => filaIndicador(g, i)).join('') || '<p class="nota">Sin indicadores todavía.</p>'}</div>
        ${archivados.length ? `<details class="ind-hist"><summary>Indicadores archivados (${archivados.length})</summary><ul>${archivados.map(i => `<li>${esc(i.nombre)} · ${(i.registros || []).length} registros · ${ui.btn('Recuperar', 'indRecuperar', { clase: 'btn-texto btn-peq', attrs: `data-id="${g.id}" data-i="${i.id}"` })}</li>`).join('')}</ul></details>` : ''}</section>
      <section><div class="tarjeta-cab"><h4>${plan ? 'Acciones necesarias' : 'Submetas'}</h4>${ui.btn(plan ? 'Agregar acción' : 'Agregar submeta', 'subNueva', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>
        <div class="checklist">${(g.submetas || []).map(s => `<div class="subtarea ${s.hecho ? 'hecho' : ''}">${ui.check(s.hecho, 'subHecha', `data-id="${g.id}" data-s="${s.id}"`, 'Marcar submeta')}<span class="flex1">${esc(s.texto)}${s.hecho && s.hechoEn ? ` <span class="nota">· ${esc(u.fmtFecha(s.hechoEn))}</span>` : ''}</span>${ui.btnIc('tareas', 'subATarea', 'Crear una tarea para esta submeta', `data-id="${g.id}" data-s="${s.id}"`)}${ui.btnIc('borrar', 'subQuitar', 'Quitar submeta', `data-id="${g.id}" data-s="${s.id}"`)}</div>`).join('') || '<p class="nota">Sin submetas todavía.</p>'}</div>
        ${plan ? '' : '<p class="nota">En la planificación trimestral elegirás qué submetas trabajas en cada trimestre.</p>'}</section>
      <section><div class="tarjeta-cab"><h4>Hitos</h4>${ui.btn('Agregar hito', 'hitoNuevo', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>${(g.hitos || []).length ? `<div class="checklist">${g.hitos.slice().sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9')).map(h => `<div class="subtarea ${h.hecho ? 'hecho' : ''}">${ui.check(h.hecho, 'hito', `data-id="${g.id}" data-h="${h.id}"`, 'Marcar hito')}<span class="flex1">${esc(h.nombre)}${h.fecha ? ` <span class="nota">· ${esc(u.fmtFecha(h.fecha))}</span>` : ''}</span>${ui.btnIc('borrar', 'hitoQuitar', 'Quitar hito', `data-id="${g.id}" data-h="${h.id}"`)}</div>`).join('')}</div>` : '<p class="nota">Un hito es un punto de control con fecha (por ejemplo, «Portafolio publicado · 31 de marzo»).</p>'}</section>
      <section><div class="tarjeta-cab"><h4>Proyectos relacionados</h4>${db.lista('proyectos').length ? ui.btn(proys.length ? 'Cambiar' : 'Relacionar proyectos', 'proyRel', { clase: 'btn-texto btn-peq', icono: proys.length ? 'editar' : 'mas', attrs: `data-id="${g.id}"` }) : ''}</div>${proys.length ? `<ul class="lista-simple">${proys.map(p => { const pend = db.lista('tareas').filter(t => t.proyectoId === p.id && !['completada', 'cancelada'].includes(t.estado)).length; return `<li><b>${esc(p.nombre)}</b> <span class="nota">· ${pend} tarea(s) pendiente(s)</span></li>`; }).join('')}</ul>` : `<p class="nota">${db.lista('proyectos').length ? 'Ninguno todavía.' : 'No tienes proyectos todavía. Se crean en Mis tareas → Proyectos.'}</p>`}</section>
      ${hijas.length ? `<section><h4>Objetivos que dependen de esta meta</h4><ul class="lista-simple">${hijas.map(h => `<li>${esc(TIPOS[h.tipo] || '')} · ${esc(h.nombre)}</li>`).join('')}</ul></section>` : ''}
      <section><div class="tarjeta-cab"><h4>Tareas vinculadas</h4>${ui.btn('Nueva tarea para esta meta', 'nuevaTarea', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>
        <div class="checklist">${tareas.sort(R.tareas.orden).map(t => { const a = t.objetivoId === g.id ? R.tareas.aporte(t) : 'ninguno'; return `<div class="subtarea ${t.estado === 'completada' ? 'hecho' : ''}">${ui.check(t.estado === 'completada', 'tarea', `data-t="${t.id}"`, 'Completar tarea')}<span class="pri pri-${t.prioridad}">${t.prioridad}</span><span class="flex1">${esc(t.nombre)}${t.fechaLimite ? ` <span class="nota">· ${esc(u.fmtFecha(t.fechaLimite))}</span>` : ''}</span><span class="chip ${a === 'ninguno' ? 'chip-gris' : 'chip-champ'}" title="Cómo aporta a esta meta">${a === 'paso' ? 'cuenta como paso' : a === 'numero' ? `suma ${u.num(+t.aporteCant || 0, 2)}` : 'acompaña'}</span>${ui.btnIc('editar', 'editarTarea', 'Editar tarea', `data-t="${t.id}"`)}</div>`; }).join('') || '<p class="nota">Sin tareas vinculadas.</p>'}</div>
        ${(() => { const ids = new Set(M.descendientes(g).map(x => x.id)); const ab = R.tareas.lista().filter(t => !tareas.includes(t) && t.estado !== 'cancelada' && [t.objetivoId, ...(t.otrasMetas || [])].some(id => ids.has(id))); return ab.length ? `<details class="ind-hist"><summary>De sus objetivos de ${g.tipo === 'anual' ? 'trimestre, mes y semana' : g.tipo === 'trimestral' ? 'mes y semana' : 'semana'} (${ab.filter(t => t.estado === 'completada').length} de ${ab.length} hechas)</summary><ul>${ab.sort(R.tareas.orden).map(t => `<li>${t.estado === 'completada' ? '✓ ' : ''}${esc(t.nombre)} <span class="nota">· ${esc(M.etiqueta(db.obtener('metas', t.objetivoId) || g))}</span></li>`).join('')}</ul></details>` : ''; })()}
        <p class="nota">Completar una tarea no da por cumplida la meta. Solo suma al indicador si tú lo eliges en la tarea.</p></section>
      <section><div class="tarjeta-cab"><h4>Evidencias</h4>${ui.btn('Agregar evidencia', 'evNueva', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>
        ${(g.evidencias || []).length ? `<ul class="lista-simple">${g.evidencias.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).map(x => `<li><b>${esc(u.fmtFecha(x.fecha))}</b> · ${esc(x.texto)}${x.enlace && /^https:\/\//.test(x.enlace) ? ` · <a href="${esc(x.enlace)}" target="_blank" rel="noopener">enlace</a>` : ''} ${ui.btnIc('borrar', 'evQuitar', 'Quitar evidencia', `data-id="${g.id}" data-e="${x.id}"`)}</li>`).join('')}</ul>` : '<p class="nota">Lo que demuestra que se cumplió: un contrato, una foto, una constancia…</p>'}</section>
      <section><h4>Notas</h4><form class="pila" data-notas="${g.id}" style="gap:8px"><label class="sr-only" for="nt-${g.id}">Notas de la meta</label><textarea id="nt-${g.id}" class="campo" rows="3">${esc(g.notas || '')}</textarea><div><button class="btn btn-sec btn-peq" type="submit">Guardar notas</button></div></form></section>
      ${(g.accionesAnteriores || []).length ? `<details class="ind-hist"><summary>Acciones del plan anterior (${g.accionesAnteriores.length})</summary><ul>${g.accionesAnteriores.map(a => `<li>${a.hecho ? 'Hecha · ' : ''}${esc(a.texto)}</li>`).join('')}</ul></details>` : ''}
      <details class="ind-hist"><summary>Historial de cambios (${(g.historial || []).length})</summary><ul>${(g.historial || []).slice().reverse().map(h => `<li><b>${esc(u.fmtFecha(u.iso(new Date(h.f)), 'corta'))}</b> · ${esc(h.texto)}</li>`).join('') || '<li>Sin cambios registrados.</li>'}</ul></details>
      <div class="fila">${g.archivada ? ui.btn('Sacar del archivo', 'desarchivar', { icono: 'subir', attrs: `data-id="${g.id}"` }) : ui.btn('Archivar meta', 'archivar', { clase: 'btn-texto', icono: 'carpeta', attrs: `data-id="${g.id}"` })}</div>
    </div>`;
  }

  function detalleAnterior(g) {
    const tareas = M.tareas(g);
    return `<div class="pila" style="gap:14px">
      ${g.indicador ? `<p class="nota"><b>Indicador de éxito:</b> ${esc(g.indicador)}</p>` : ''}
      <div><h4>Plan de acción</h4><div class="checklist">${(g.acciones || []).map(a => `<div class="subtarea ${a.hecho ? 'hecho' : ''}">${ui.check(a.hecho, 'accion', `data-id="${g.id}" data-a="${a.id}"`, 'Marcar acción')}<span class="flex1">${esc(a.texto)}</span></div>`).join('') || '<p class="nota">Sin acciones.</p>'}</div></div>
      <div><h4>Tareas vinculadas (${tareas.length})</h4><div class="checklist">${tareas.sort(R.tareas.orden).map(t => `<div class="subtarea ${t.estado === 'completada' ? 'hecho' : ''}">${ui.check(t.estado === 'completada', 'tarea', `data-t="${t.id}"`, 'Completar tarea')}<span class="flex1">${esc(t.nombre)}</span>${ui.btnIc('editar', 'editarTarea', 'Editar tarea', `data-t="${t.id}"`)}</div>`).join('') || '<p class="nota">Sin tareas vinculadas.</p>'}</div></div>
      <div class="fila">${g.archivada ? ui.btn('Sacar del archivo', 'desarchivar', { icono: 'subir', attrs: `data-id="${g.id}"` }) : ui.btn('Archivar meta', 'archivar', { clase: 'btn-texto', icono: 'carpeta', attrs: `data-id="${g.id}"` })}</div>
    </div>`;
  }

  /* ---------- Sección de un área ---------- */
  function seccionArea(area, lista, todas) {
    const [color, ilu] = visArea(area);
    const ids = new Set(lista.map(g => g.id));
    const hijasDe = new Map(); const principales = [];
    lista.forEach(g => { const p = padreDe(g, todas); if (p && ids.has(p.id) && !padreDe(p, todas)) { if (!hijasDe.has(p.id)) hijasDe.set(p.id, []); hijasDe.get(p.id).push(g); } else principales.push(g); });
    principales.sort((a, b) => orden(a) - orden(b) || (b.prioridad === 'principal') - (a.prioridad === 'principal'));
    const pcts = lista.map(M.progreso).filter(p => p !== null);
    const prom = pcts.length ? Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length) : null;
    const nPr = lista.filter(g => g.prioridad === 'principal').length;
    const dibujo = R.ilu ? R.ilu(ilu, 'sin-borde') : ic('metas');
    return `<section class="meta-area" id="${idArea(area)}" style="--c:${color}">
      <header class="meta-area-cab"><span class="meta-area-ilu" aria-hidden="true">${dibujo}</span>
        <div class="flex1"><h2>${esc(area)}</h2><p class="nota">${lista.length} ${lista.length === 1 ? 'meta' : 'metas'}${nPr ? ` · ${nPr} principal${nPr > 1 ? 'es' : ''}` : ''}${prom !== null ? ` · avance medible ${prom} %` : ''}</p>${prom !== null ? ui.barra(prom) : ''}</div></header>
      ${principales.map(g => { const h = hijasDe.get(g.id) || []; return `<div class="meta-grupo">${tarjeta(g, 'principal')}${h.length ? `<div class="meta-hijas"><p class="eyebrow">Objetivos de esta meta</p><div class="rejilla g2">${h.map(x => tarjeta(x, 'hija')).join('')}</div></div>` : ''}</div>`; }).join('')}
    </section>`;
  }

  /* ---------- Vistas ---------- */
  function filtradas() {
    const l = db.lista('metas');
    if (est.filtro === 'archivadas') return l.filter(g => g.archivada);
    if (est.filtro === 'cerradas') return l.filter(g => !g.archivada && ['completado', 'cancelado'].includes(M.estado(g)));
    return l.filter(M.vigente);
  }
  const soloAnuales = l => l.filter(g => !(M.nuevo(g) && g.tipo !== 'anual'));
  function vistaAnual() {
    const l = est.filtro === 'archivadas' ? filtradas() : soloAnuales(filtradas()); const todas = db.lista('metas');
    const seg = `<div class="fila" style="margin-bottom:14px"><div class="segmento">${[['vigentes', 'En curso'], ['cerradas', 'Completadas y canceladas'], ['archivadas', 'Archivadas']].map(([k, t]) => `<button type="button" class="${est.filtro === k ? 'activo' : ''}" data-acc="filtro" data-v="${k}" aria-pressed="${est.filtro === k}">${t}</button>`).join('')}</div></div>`;
    if (!l.length) return seg + ui.vacio(est.filtro === 'archivadas' ? 'No hay metas archivadas.' : 'No hay metas aquí todavía.', est.filtro === 'vigentes' ? ui.btn('Crear una meta', 'nueva', { clase: 'btn-primario', icono: 'mas' }) : '');
    const grupos = new Map();
    l.filter(g => !esTrimestre(g)).forEach(g => { const a = g.categoria || 'Otras'; if (!grupos.has(a)) grupos.set(a, []); grupos.get(a).push(g); });
    const trimestres = l.filter(esTrimestre);
    const areas = [...grupos.keys()].sort((a, b) => ordenArea(a) - ordenArea(b)).filter(enArea);
    const chips = areas.map(a => `<button type="button" class="meta-salto" style="--c:${visArea(a)[0]}" data-acc="irArea" data-v="${idArea(a)}">${esc(a)} <b>${grupos.get(a).length}</b></button>`).join('')
      + (trimestres.length ? `<button type="button" class="meta-salto" data-acc="irArea" data-v="area-trimestres">Trimestres del plan anterior <b>${trimestres.length}</b></button>` : '');
    return seg + (est.filtro === 'vigentes' ? barraRevision('anual', '2027-01-01') : '') + (chips && false ? '' : '')
      + areas.map(a => seccionArea(a, grupos.get(a), todas)).join('')
      + (trimestres.length ? `<section class="meta-area" id="area-trimestres" style="--c:#A79B8C"><header class="meta-area-cab"><span class="meta-area-ilu" aria-hidden="true">${R.ilu ? R.ilu('sol', 'sin-borde') : ic('agenda')}</span><div class="flex1"><h2>Trimestres del plan anterior</h2></div></header><div class="rejilla g2">${trimestres.map(g => tarjeta(g, 'hija')).join('')}</div></section>` : '');
  }

  function vistaTrimestral() {
    const n = est.trim, T = TRIM[n - 1];
    const anuales = anualesNuevas();
    const conObj = anuales.filter(g => delTrimestre(g, T.clave).length).length;
    const seg = `<p class="mt-per"><b>${T.nombre} · ${T.meses} 2027</b> · ${conObj} de ${anuales.length} metas con objetivo</p>`;
    let prop = '';
    if (n === 1) {
      const ps = propuestasQ1(); const desc = descartadas().filter(id => db.obtener('metas', id) && !delTrimestre(db.obtener('metas', id), T.clave).length);
      if (ps.length) prop = `<section class="tarjeta trim-prop"><div class="tarjeta-cab"><div><p class="eyebrow">Para tu aprobación</p><h3>Propuesta para el Q1</h3></div>${ui.btn(`Aprobar las ${ps.length}`, 'propTodas', { clase: 'btn-primario', icono: 'check' })}</div>
        <p class="nota">Te propongo con qué submetas e indicadores empezar cada meta. <b>Las cifras las pones tú</b>: ninguna meta numérica se guarda si no la escribes. Aprueba tal cual, ajústala o déjala para después.</p>
        <div class="trim-prop-lista">${ps.map(g => { const p = propDe(g); return `<article class="trim-prop-item" style="--c:${visArea(g.categoria)[0]}"><p class="gr-meta-area">${esc(g.categoria)}</p><h4>${esc(PROP_Q1[g.id].nombre)}</h4><p class="nota">${esc(g.nombre)}</p>
          <p class="trim-prop-et">Submetas del año</p><ul>${p.trabaja.map(id => `<li>${esc(((g.submetas || []).find(s => s.id === id) || {}).texto || '')}</li>`).join('')}</ul>
          <p class="trim-prop-et">Indicadores a seguir</p><p>${p.indSel.map(id => esc((M.indicadores(g).find(i => i.id === id) || {}).nombre || '')).join(' · ')} <span class="pend">· meta: la pones tú</span></p>
          <div class="fila">${ui.btn('Aprobar', 'propAprobar', { clase: 'btn-sec btn-peq', icono: 'check', attrs: `data-id="${g.id}"` })}${ui.btn('Ajustar', 'propAjustar', { clase: 'btn-texto btn-peq', icono: 'editar', attrs: `data-id="${g.id}"` })}${ui.btn('Ahora no', 'propDescartar', { clase: 'btn-texto btn-peq', attrs: `data-id="${g.id}"` })}</div></article>`; }).join('')}</div></section>`;
      if (desc.length) prop += `<p class="nota" style="margin:0 0 14px">${desc.length} propuesta(s) dejada(s) para después. ${ui.btn('Volver a verlas', 'propRestaurar', { clase: 'btn-texto btn-peq' })}</p>`;
    }
    const grupos = u.agrupar(anuales, g => g.categoria || 'Otras');
    const areas = Object.keys(grupos).sort((a, b) => ordenArea(a) - ordenArea(b)).filter(enArea);
    return seg + barraRevision('trimestral', T.inicio) + prop + areas.map(a => { const [color, ilu] = visArea(a); return `<section class="meta-area" style="--c:${color}"><header class="meta-area-cab"><span class="meta-area-ilu" aria-hidden="true">${R.ilu ? R.ilu(ilu, 'sin-borde') : ic('metas')}</span><div class="flex1"><h2>${esc(a)}</h2></div></header>
      ${grupos[a].map(g => { const qs = delTrimestre(g, T.clave); return `<div class="trim-anual"><div class="trim-anual-cab"><p class="flex1"><span class="nota">Meta anual</span><br><b>${esc(g.nombre)}</b></p>${qs.length ? ui.btn('Agregar otro objetivo', 'planificar', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` }) : ''}</div>
        ${qs.length ? `<div class="rejilla g2">${qs.map(q => tarjeta(q, 'hija')).join('')}</div>` : `<div class="trim-vacio"><span class="pend">Sin objetivo para el ${T.nombre}</span>${ui.btn('Planificar el ' + T.nombre, 'planificar', { clase: 'btn-sec btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}</div>`}</div>`; }).join('')}</section>`; }).join('');
  }

  function vistaMensual() {
    const Mx = MESES[est.mes - 1], T = TRIM[Mx.trim - 1];
    const qs = trimestralesDe(Mx.trim); const mensuales = qs.flatMap(Q => delPeriodo(Q, 'mensual', Mx.clave));
    const seg = '';
    // Las cinco preguntas del mes
    const p = (db.ajustes().planesMes || {})[Mx.clave] || {};
    const anualesMes = [...new Set(mensuales.map(m => anualDe(m)).filter(Boolean))];
    const prios = mensuales.filter(m => m.prioridad === 'principal');
    const metaInd = i => vacio(i.objetivo) ? '<span class="pend">meta por definir</span>' : fmtValor(i.objetivo, i.unidad);
    const hacer = [];
    mensuales.forEach(m => {
      const an = anualDe(m);
      (an && an.submetas || []).filter(sm => (m.trabaja || []).includes(sm.id) && !sm.hecho).forEach(sm => hacer.push(sm.texto));
      (m.submetas || []).filter(a => !a.hecho).forEach(a => hacer.push(a.texto));
      (m.hitos || []).filter(h => !h.hecho).forEach(h => hacer.push(`Hito: ${h.nombre}${h.fecha ? ' · ' + u.fmtFecha(h.fecha) : ''}`));
      M.tareas(m).filter(t => !['completada', 'cancelada'].includes(t.estado)).forEach(t => hacer.push(`Tarea: ${t.nombre}`));
    });
    const unicos = [...new Set(hacer)];
    const preg = (n, t, cuerpo) => `<div class="mes-preg"><span class="mes-preg-n">${n}</span><div><h4>${t}</h4>${cuerpo}</div></div>`;
    const plan = `<section class="tarjeta mes-plan"><div class="tarjeta-cab"><div><p class="eyebrow">Plan del mes</p><h3>${Mx.nombre} 2027</h3></div></div><div class="mes-pregs">
      ${preg(1, '¿Qué quiero conseguir este mes?', `${p.intencion ? `<p>${u.parrafos(p.intencion)}</p>` : '<p class="pend">Pendiente de completar</p>'}${ui.btn(p.intencion ? 'Cambiar' : 'Escribir', 'intencionMes', { clase: 'btn-texto btn-peq', icono: 'editar' })}`)}
      ${preg(2, '¿Qué metas anuales estoy trabajando?', anualesMes.length ? `<div class="mes-chips">${anualesMes.map(a => `<span class="mes-chip" style="--c:${visArea(a.categoria)[0]}">${esc(a.nombre.replace(/^[^:]+:\s*/, ''))}</span>`).join('')}</div>` : '<p class="nota">Ninguna todavía: planifica abajo los objetivos del mes.</p>')}
      ${preg(3, '¿Qué resultados trimestrales debo alcanzar?', qs.length ? `<ul class="mes-lista">${qs.map(Q => `<li><b>${esc(Q.nombre)}</b>${M.indicadores(Q).length ? `<br><span class="nota">${M.indicadores(Q).map(i => `${esc(i.nombre)}: ${metaInd(i)}`).join(' · ')}</span>` : ''}</li>`).join('')}</ul>` : `<p class="nota">El ${T.nombre} no tiene objetivos todavía. ${ui.btn('Planificar el ' + T.nombre, 'verTrim', { clase: 'btn-texto btn-peq', attrs: `data-v="${T.n}"` })}</p>`)}
      ${preg(4, '¿Cuáles son mis prioridades?', prios.length ? `<ul class="mes-lista">${prios.map(m => `<li>${esc(m.nombre)}</li>`).join('')}</ul>` : '<p class="nota">Ninguna marcada. Al planificar un objetivo del mes, ponle prioridad «Principal» si es de lo que más importa.</p>')}
      ${preg(5, '¿Qué necesito hacer para avanzar?', unicos.length ? `<ul class="mes-lista">${unicos.slice(0, 8).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${unicos.length > 8 ? `<p class="nota">y ${unicos.length - 8} más dentro de cada objetivo.</p>` : ''}` : '<p class="nota">Aparecerá aquí lo pendiente de tus objetivos del mes: submetas, acciones, hitos y tareas.</p>')}
    </div></section>`;
    // Propuesta
    let prop = '';
    const ps = propuestasMes(Mx.n); const nDesc = descartadasMes().filter(x => x.endsWith(':' + Mx.clave)).length;
    if (ps.length) prop = `<section class="tarjeta trim-prop"><div class="tarjeta-cab"><div><p class="eyebrow">Para tu aprobación</p><h3>Propuesta para ${Mx.nombre.toLowerCase()}</h3></div>${ui.btn(`Aprobar las ${ps.length}`, 'propMesTodas', { clase: 'btn-primario', icono: 'check' })}</div>
      <p class="nota">Repartí en orden, entre los tres meses del ${T.nombre}, las submetas que elegiste para cada objetivo del trimestre. <b>Las cifras las pones tú</b>. Aprueba tal cual, ajústala o déjala para después.</p>
      <div class="trim-prop-lista">${ps.map(({ Q, p: pr }) => { const an = anualDe(Q); return `<article class="trim-prop-item" style="--c:${visArea(Q.categoria)[0]}"><p class="gr-meta-area">${esc(Q.categoria)}</p><h4>${esc(pr.nombre)}</h4><p class="nota">Objetivo del ${T.nombre}: ${esc(Q.nombre)}</p>
        <p class="trim-prop-et">Submetas del año</p><ul>${pr.trabaja.map(id => `<li>${esc(((an.submetas || []).find(sm => sm.id === id) || {}).texto || '')}</li>`).join('')}</ul>
        ${pr.indSel.length ? `<p class="trim-prop-et">Indicadores a seguir</p><p>${M.indicadores(Q).map(i => esc(i.nombre)).join(' · ')} <span class="pend">· meta: la pones tú</span></p>` : ''}
        <div class="fila">${ui.btn('Aprobar', 'propMesAprobar', { clase: 'btn-sec btn-peq', icono: 'check', attrs: `data-id="${Q.id}"` })}${ui.btn('Ajustar', 'propMesAjustar', { clase: 'btn-texto btn-peq', icono: 'editar', attrs: `data-id="${Q.id}"` })}${ui.btn('Ahora no', 'propMesDescartar', { clase: 'btn-texto btn-peq', attrs: `data-id="${Q.id}"` })}</div></article>`; }).join('')}</div></section>`;
    if (nDesc) prop += `<p class="nota" style="margin:0 0 14px">${nDesc} propuesta(s) de este mes dejada(s) para después. ${ui.btn('Volver a verlas', 'propMesRestaurar', { clase: 'btn-texto btn-peq' })}</p>`;
    // Por área
    const anuales = anualesNuevas(); const grupos = u.agrupar(anuales, g => g.categoria || 'Otras');
    const areas = Object.keys(grupos).sort((a, b) => ordenArea(a) - ordenArea(b)).filter(enArea);
    const cuerpo = areas.map(a => { const [color, ilu] = visArea(a); return `<section class="meta-area" style="--c:${color}"><header class="meta-area-cab"><span class="meta-area-ilu" aria-hidden="true">${R.ilu ? R.ilu(ilu, 'sin-borde') : ic('metas')}</span><div class="flex1"><h2>${esc(a)}</h2></div></header>
      ${grupos[a].map(g => { const tq = delTrimestre(g, T.clave);
        if (!tq.length) return `<div class="trim-anual"><div class="trim-vacio"><span><span class="nota">Meta anual</span><br><b class="mes-anual">${esc(g.nombre)}</b><br><span class="pend">Primero planifica su objetivo del ${T.nombre}</span></span>${ui.btn('Ir al ' + T.nombre, 'verTrim', { clase: 'btn-texto btn-peq', attrs: `data-v="${T.n}"` })}</div></div>`;
        return tq.map(Q => { const ms = delPeriodo(Q, 'mensual', Mx.clave); return `<div class="trim-anual"><div class="trim-anual-cab"><p class="flex1"><span class="nota">Objetivo del ${T.nombre} · ${esc(g.nombre)}</span><br><b>${esc(Q.nombre)}</b></p>${ms.length ? ui.btn('Agregar otro objetivo', 'planMes', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${Q.id}"` }) : ''}</div>
          ${ms.length ? `<div class="rejilla g2">${ms.map(m => tarjeta(m, 'hija')).join('')}</div>` : `<div class="trim-vacio"><span class="pend">Sin objetivo para ${Mx.nombre.toLowerCase()}</span>${ui.btn('Planificar ' + Mx.nombre.toLowerCase(), 'planMes', { clase: 'btn-sec btn-peq', icono: 'mas', attrs: `data-id="${Q.id}"` })}</div>`}</div>`; }).join(''); }).join('')}</section>`; }).join('');
    return seg + barraRevision('mensual', Mx.inicio) + `<p class="mt-per"><b>${Mx.nombre} 2027</b> · ${T.nombre} · ${mensuales.length} objetivo(s) este mes</p>` + plan + prop + cuerpo;
  }

  function vistaSemanal() {
    const S = SEMANAS[est.sem], Mx = MESES[S.mes - 1];
    const ms = mensualesDe(S.mes); const sem = ms.flatMap(m => delPeriodo(m, 'semanal', S.clave));
    const nav = `<p class="mt-per"><b>Semana del ${esc(S.larga)}</b> · ${Mx.nombre} 2027 · ${sem.length} objetivo(s)</p>`;
    // Equilibrio por área
    const areas = AREAS.map(a => ({ a, n: sem.filter(g => g.categoria === a).length }));
    const conArea = areas.filter(x => x.n).length;
    const eq = `<p class="mt-eq">${areas.filter(x => x.n).map(x => `<span style="--c:${visArea(x.a)[0]}">${esc(CORTO[x.a] || x.a)}</span>`).join('') || '<span class="nota">Ninguna área con objetivo esta semana todavía.</span>'}<span class="nota">${conArea} de ${AREAS.length} áreas esta semana · no hace falta trabajarlas todas</span></p>`;
    // Días
    const dias = DIAS.map(([d, corto], k) => { const fecha = masDias(S.lunes, k);
      const objs = sem.filter(g => (g.dias || []).includes(d));
      const tareas = db.lista('tareas').filter(t => t.fechaLimite === fecha && !['cancelada'].includes(t.estado));
      return { d, corto, fecha, objs, tareas }; });
    const ocupados = dias.filter(x => x.objs.length).length;
    const sinDia = sem.filter(g => !(g.dias || []).length);
    const diasHtml = `<div class="sem-dias">${dias.map(x => `<div class="sem-dia ${x.fecha === u.hoy() ? 'hoy' : ''} ${x.objs.length ? '' : 'libre'}"><p class="sem-dia-cab"><b>${x.corto}</b> ${+x.fecha.slice(8)}${x.objs.length > 3 ? ' <span class="chip chip-aviso">Día cargado</span>' : ''}</p>
      ${x.objs.map(g => `<button type="button" class="sem-obj" style="--c:${visArea(g.categoria)[0]}" data-acc="abrir" data-id="${g.id}">${esc(g.nombre)}</button>`).join('') || '<p class="sem-libre">Libre</p>'}
      ${x.tareas.length ? `<p class="nota sem-tareas">${x.tareas.filter(t => t.estado === 'completada').length} de ${x.tareas.length} tarea(s)</p>` : ''}</div>`).join('')}</div>
      ${sinDia.length ? `<p class="nota" style="margin:8px 0 0">${sinDia.length} objetivo(s) sin días elegidos: puedes elegirlos con «Cambiar el plan» dentro de cada uno.</p>` : ''}
      ${ocupados === 7 ? '<p class="nota" style="margin:4px 0 0">Todos los días tienen algo. Si quieres, deja uno libre para descansar.</p>' : ''}`;
    const prios = sem.filter(g => g.prioridad === 'principal');
    const resumen = `<section class="tarjeta sem-plan"><div class="sem-bloque"><h4>Equilibrio por área</h4>${eq}</div><div class="sem-bloque"><h4>Tu semana día por día</h4>${diasHtml}</div>
      <div class="sem-bloque"><h4>Prioridades de la semana</h4>${prios.length ? `<ul class="mes-lista">${prios.map(g => `<li>${esc(g.nombre)}</li>`).join('')}</ul>` : '<p class="nota">Ninguna marcada. Al planificar un objetivo de la semana, ponle prioridad «Principal» si es de lo que más importa.</p>'}</div></section>`;
    // Propuesta
    let prop = ''; const ps = propuestasSem(est.sem); const nDesc = descartadasSem().filter(x => x.endsWith(':' + S.clave)).length;
    if (ps.length) prop = `<section class="tarjeta trim-prop"><div class="tarjeta-cab"><div><p class="eyebrow">Para tu aprobación</p><h3>Propuesta para esta semana</h3></div></div>
      <p class="nota">Repartí en orden, entre las semanas de ${Mx.nombre.toLowerCase()}, y de forma escalonada, las submetas pendientes de cada objetivo del mes, para que ninguna semana se llene; por eso no todos aparecen todas las semanas. <b>Las cifras y los días los eliges tú.</b></p>
      <div class="trim-prop-lista">${ps.map(({ m, p }) => { const an = anualDe(m); return `<article class="trim-prop-item" style="--c:${visArea(m.categoria)[0]}"><p class="gr-meta-area">${esc(m.categoria)}</p><h4>${esc(p.nombre)}</h4><p class="nota">Objetivo de ${Mx.nombre.toLowerCase()}: ${esc(m.nombre)}</p>
        <p class="trim-prop-et">Submetas del año</p><ul>${p.trabaja.map(id => `<li>${esc(((an.submetas || []).find(sm => sm.id === id) || {}).texto || '')}</li>`).join('')}</ul>
        <div class="fila">${ui.btn('Aprobar', 'propSemAprobar', { clase: 'btn-sec btn-peq', icono: 'check', attrs: `data-id="${m.id}"` })}${ui.btn('Ajustar y elegir días', 'propSemAjustar', { clase: 'btn-texto btn-peq', icono: 'editar', attrs: `data-id="${m.id}"` })}${ui.btn('Ahora no', 'propSemDescartar', { clase: 'btn-texto btn-peq', attrs: `data-id="${m.id}"` })}</div></article>`; }).join('')}</div></section>`;
    if (nDesc) prop += `<p class="nota" style="margin:0 0 14px">${nDesc} propuesta(s) de esta semana dejada(s) para después. ${ui.btn('Volver a verlas', 'propSemRestaurar', { clase: 'btn-texto btn-peq' })}</p>`;
    // Por área: objetivos del mes con sus objetivos de la semana
    let cuerpo;
    if (!ms.length) cuerpo = `<div class="trim-vacio"><span class="pend">${Mx.nombre} todavía no tiene objetivos del mes.</span>${ui.btn('Planificar ' + Mx.nombre.toLowerCase(), 'verMes', { clase: 'btn-sec btn-peq', attrs: `data-v="${Mx.n}"` })}</div>`;
    else { const grupos = u.agrupar(ms, g => g.categoria || 'Otras'); cuerpo = Object.keys(grupos).sort((a, b) => ordenArea(a) - ordenArea(b)).filter(enArea).map(a => { const [color, ilu] = visArea(a); return `<section class="meta-area" style="--c:${color}"><header class="meta-area-cab"><span class="meta-area-ilu" aria-hidden="true">${R.ilu ? R.ilu(ilu, 'sin-borde') : ic('metas')}</span><div class="flex1"><h2>${esc(a)}</h2></div></header>
      ${grupos[a].map(m => { const ss = delPeriodo(m, 'semanal', S.clave); return `<div class="trim-anual"><div class="trim-anual-cab"><p class="flex1"><span class="nota">Objetivo de ${Mx.nombre.toLowerCase()}</span><br><b>${esc(m.nombre)}</b></p>${ss.length ? ui.btn('Agregar otro objetivo', 'planSem', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${m.id}"` }) : ''}</div>
        ${ss.length ? `<div class="rejilla g2">${ss.map(g => tarjeta(g, 'hija')).join('')}</div>` : `<div class="trim-vacio"><span class="nota">Sin objetivo esta semana</span>${ui.btn('Planificar esta semana', 'planSem', { clase: 'btn-texto btn-peq', icono: 'mas', attrs: `data-id="${m.id}"` })}</div>`}</div>`; }).join('')}</section>`; }).join(''); }
    return nav + barraRevision('semanal', S.lunes) + trasladosHTML(est.sem) + resumen + prop + cuerpo;
  }

  /* ---------- Revisiones (Fase 7): lo que marcaste «Trasladar» en la revisión de la semana anterior ---------- */
  const trasDescartados = () => db.ajustes().trasladosDescartados || [];
  M.trasladosPara = i => {
    if (i < 1) return []; const S0 = SEMANAS[i - 1];
    const rv = db.lista('revisiones').find(r => r.tipo === 'semanal' && r.desde === S0.lunes); if (!rv) return [];
    return Object.entries(rv.evaluaciones || {}).filter(([id, e]) => e.trasladar).map(([id]) => db.obtener('metas', id))
      .filter(g => g && !trasDescartados().includes(`${g.id}:${SEMANAS[i].clave}`) && !db.lista('metas').some(x => x.origen === 'traslado:' + g.id));
  };
  function trasladosHTML(i) {
    const l = M.trasladosPara(i); if (!l.length) return '';
    return `<section class="tarjeta trim-prop"><div class="tarjeta-cab"><div><p class="eyebrow">De tu revisión de la semana pasada</p><h3>Para trasladar a esta semana</h3></div></div>
      <p class="nota">Lo marcaste en tu revisión. Se crea solo si lo planificas aquí; puedes ajustar el nombre, las submetas y los días.</p>
      <div class="trim-prop-lista">${l.map(g => `<article class="trim-prop-item" style="--c:${visArea(g.categoria)[0]}"><p class="gr-meta-area">${esc(g.categoria)}</p><h4>${esc(g.nombre)}</h4>
        <div class="fila">${ui.btn('Planificar en esta semana', 'trasPlan', { clase: 'btn-sec btn-peq', icono: 'mas', attrs: `data-id="${g.id}"` })}${ui.btn('Ahora no', 'trasDescartar', { clase: 'btn-texto btn-peq', attrs: `data-id="${g.id}"` })}</div></article>`).join('')}</div></section>`;
  }
  /** Enlace a la revisión del período que estás viendo. */
  function barraRevision(tipo, desde) {
    if (!R.revisiones) return '';
    const p = R.revisiones.periodo(tipo, desde); const ya = db.lista('revisiones').find(r => r.tipo === tipo && r.desde === p.desde);
    const nombre = { semanal: 'de la semana', mensual: 'del mes', trimestral: 'del trimestre', anual: 'del año' }[tipo];
    return `<div class="rv-barra-metas">${ic('revisiones')}<span class="flex1">${ya ? `Revisión ${nombre} hecha el ${esc(u.fmtFecha(String(ya.actualizado || ya.creado || '').slice(0, 10) || ya.desde))}.` : `Al terminar, haz la revisión ${nombre}: qué lograste, qué no y qué sigue.`}</span>${ui.btn(ya ? 'Ver o editar la revisión' : 'Hacer la revisión', 'irRevision', { clase: 'btn-texto btn-peq', attrs: `data-t="${tipo}" data-f="${desde}"` })}</div>`;
  }
  /* ---------- Fase 8: revisar que todo siga conectado (solo informa; no cambia nada) ---------- */
  M.revisarConexiones = () => {
    const metas = db.lista('metas'), tareas = db.lista('tareas'); const p = []; const nom = g => `«${g.nombre}»`;
    const SUP = { trimestral: 'anual', mensual: 'trimestral', semanal: 'mensual' };
    const claves = { trimestral: TRIM.map(x => x.clave), mensual: MESES.map(x => x.clave), semanal: SEMANAS.map(x => x.clave) };
    metas.filter(g => M.nuevo(g) && SUP[g.tipo]).forEach(g => {
      const padre = db.obtener('metas', g.padreId);
      if (!padre) { p.push(`${nom(g)}: su objetivo superior ya no existe.`); return; }
      if (padre.tipo !== SUP[g.tipo]) p.push(`${nom(g)} (${g.tipo}) está debajo de un objetivo ${padre.tipo}.`);
      if (!claves[g.tipo].includes(g.periodo)) p.push(`${nom(g)}: su período (${g.periodo}) no es de 2027.`);
      const an = anualDe(g); const subs = new Set(((an && an.submetas) || []).map(s => s.id));
      if ((g.trabaja || []).some(id => !subs.has(id))) p.push(`${nom(g)}: trabaja una submeta que ya no está en la meta del año.`);
      const arriba = new Set((padre.indicadores || []).map(i => i.id));
      if ((g.indicadores || []).some(i => i.deIndicador && !arriba.has(i.deIndicador))) p.push(`${nom(g)}: sigue un indicador que ya no está en su objetivo superior.`);
    });
    tareas.forEach(t => {
      if (t.objetivoId && !db.obtener('metas', t.objetivoId)) p.push(`Tarea «${t.nombre}»: su meta ya no existe.`);
      if ((t.otrasMetas || []).some(id => !db.obtener('metas', id))) p.push(`Tarea «${t.nombre}»: acompaña a una meta que ya no existe.`);
    });
    return { revisadas: metas.length + tareas.length, problemas: p };
  };

  /** Objetivos del período (para las revisiones). */
  M.objetivosDe = (tipo, desde) => {
    if (tipo === 'semanal') return M.objetivosSemana(desde);
    if (!String(desde).startsWith('2027')) return [];
    if (tipo === 'mensual') return mensualesDe(+desde.slice(5, 7)).filter(g => !g.archivada);
    if (tipo === 'trimestral') return trimestralesDe(Math.floor((+desde.slice(5, 7) - 1) / 3) + 1).filter(g => !g.archivada);
    return anualesNuevas();
  };

  function vistaResumen() {
    const anuales = db.lista('metas').filter(g => !g.archivada && g.tipo === 'anual' && M.nuevo(g));
    const vig = anuales.filter(M.vigente);
    const porEstado = k => anuales.filter(g => M.estado(g) === k).length;
    const sinInicial = vig.filter(g => g.medicion === 'cuantitativa' && M.principal(g) && vacio(M.principal(g).inicial));
    const porDefinir = vig.filter(g => !g.prioridad).length;
    const enRiesgo = vig.filter(g => M.estado(g) === 'en_riesgo');
    const idsMetas = new Set(db.lista('metas').filter(M.vigente).map(g => g.id));
    const tareasPend = R.tareas.lista().filter(t => idsMetas.has(t.objetivoId) && t.estado !== 'completada' && t.estado !== 'cancelada');
    const hoy = u.hoy();
    const proximos = [
      ...vig.flatMap(g => (g.hitos || []).filter(h => !h.hecho && h.fecha && h.fecha >= hoy).map(h => ({ fecha: h.fecha, texto: h.nombre, meta: g, tipo: 'Hito' }))),
      ...tareasPend.filter(t => t.fechaLimite && t.fechaLimite >= hoy).map(t => ({ fecha: t.fechaLimite, texto: t.nombre, meta: db.obtener('metas', t.objetivoId), tipo: 'Tarea' }))
    ].sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 6);
    const grupos = u.agrupar(vig, g => g.categoria || 'Otras');
    const areas = Object.keys(grupos).sort((a, b) => ordenArea(a) - ordenArea(b));
    const maxN = Math.max(1, ...areas.map(a => grupos[a].length));
    const falta = [porDefinir ? `la prioridad de ${porDefinir} meta(s) (principal o complementaria)` : '', sinInicial.length ? `el valor inicial del indicador principal de ${sinInicial.length} meta(s)` : ''].filter(Boolean);

    const T0 = TRIM[trimActual() - 1]; const c0 = vig.filter(g => delTrimestre(g, T0.clave).length).length; const M0 = MESES[mesActual() - 1]; const q0 = trimestralesDe(M0.trim); const cm0 = q0.filter(Q => delPeriodo(Q, 'mensual', M0.clave).length).length;
    const S0 = SEMANAS[semanaActual()]; const ms0 = mensualesDe(S0.mes); const cs0 = ms0.filter(m => delPeriodo(m, 'semanal', S0.clave).length).length;
    const cifra = (n, t) => `<span><b>${n}</b>${t}</span>`;
    const paso = (acc, v, tit, txt) => `<button type="button" class="mt-donde-i" data-acc="${acc}" data-v="${v}"><span>${tit}</span><b>${txt}</b>${ic('der')}</button>`;
    return `<div class="mt-cifras">${cifra(vig.length, 'metas en curso')}${cifra(porEstado('completado'), 'completadas')}${cifra(enRiesgo.length, 'en riesgo')}${cifra(tareasPend.length, 'tareas pendientes')}</div>
      <div class="mt-donde">${paso('verTrim', T0.n, T0.nombre + ' · ' + T0.meses, `${c0} de ${vig.length} metas planificadas`)}${paso('verMes', M0.n, M0.nombre, q0.length ? `${cm0} de ${q0.length} objetivos planificados` : 'primero el trimestre')}${paso('verSem', S0.i, 'Semana del ' + S0.corta, ms0.length ? `${cs0} de ${ms0.length} objetivos planificados` : 'primero el mes')}</div>
      <div class="gr-rejilla">
        <section class="tarjeta"><h3 class="gr-tit">Próximas fechas</h3>
          ${proximos.length ? `<ul class="gr-prox">${proximos.map(x => `<li><span class="gr-fecha">${esc(u.fmtFecha(x.fecha, 'corta'))}</span><span class="flex1">${esc(x.texto)}<br><span class="nota">${x.tipo} · ${esc(x.meta ? x.meta.nombre : '')}</span></span></li>`).join('')}</ul>` : '<p class="nota">No hay hitos ni tareas con fecha próxima.</p>'}
          ${enRiesgo.length ? `<h3 class="gr-tit" style="margin-top:16px">En riesgo</h3><ul class="gr-prox">${enRiesgo.map(g => `<li><span class="flex1">${esc(g.nombre)}</span></li>`).join('')}</ul>` : ''}</section>
      </div>
      <section class="tarjeta" style="margin-top:18px"><h3 class="gr-tit">Tus metas de 2027</h3>
        <div class="gr-metas">${anuales.filter(g => enArea(g.categoria)).sort((a, b) => ordenArea(a.categoria) - ordenArea(b.categoria)).map(g => { const ind = M.principal(g); const a = ind && M.actual(ind); const p = M.progreso(g); return `<button type="button" class="gr-meta" style="--c:${visArea(g.categoria)[0]}" data-acc="verMeta" data-id="${g.id}">
          <span class="gr-meta-area">${esc(g.categoria || '')}</span><span class="gr-meta-n">${esc(g.nombre)}</span>
          <span class="gr-meta-d">${esc(ESTADOS[M.estado(g)])}${g.prioridad ? ' · ' + esc(PRIORIDADES[g.prioridad]) : ''} · ${g.medicion === 'cuantitativa' && ind ? `${esc(ind.nombre)}: ${a ? fmtValor(a.valor, ind.unidad) : PEND.toLowerCase()}` : `${(g.submetas || []).filter(s => s.hecho).length} de ${(g.submetas || []).length} submetas`}${p !== null ? ` · ${p} %` : ''}</span></button>`; }).join('') || '<p class="nota">Todavía no hay metas anuales.</p>'}</div></section>
`;
  }

  /* ---------- Diseño: línea del tiempo, medallones por área y lo que falta completar ---------- */
  const enArea = a => !est.area || a === est.area;
  const CORTO = { 'Desarrollo profesional': 'Desarrollo', 'Finanzas personales': 'Finanzas', 'Equilibrio vida-trabajo': 'Equilibrio' };
  function lineaTiempo() {
    const T = TRIM[est.trim - 1], Mx = MESES[est.mes - 1], S = SEMANAS[est.sem];
    const it = [['resumen', 'Resumen'], ['anual', 'Año 2027'], ['trimestral', T.nombre], ['mensual', Mx.nombre], ['semanal', 'Semana del ' + S.corta]];
    const nivel = ['trimestral', 'mensual', 'semanal'].includes(est.vista);
    const ops = est.vista === 'trimestral' ? TRIM.map(x => [x.n, `${x.nombre} · ${x.meses}`]) : est.vista === 'mensual' ? MESES.map(x => [x.n, x.nombre]) : SEMANAS.map(x => [x.i, 'Semana del ' + x.corta]);
    const actual = est.vista === 'trimestral' ? est.trim : est.vista === 'mensual' ? est.mes : est.sem;
    const hoyN = est.vista === 'trimestral' ? trimActual() : est.vista === 'mensual' ? mesActual() : semanaActual();
    const pc = M.porCompletar();
    return `<div class="mt-linea-caja"><nav class="mt-linea" aria-label="Periodo">${it.map(([k, t]) => `<button type="button" class="${est.vista === k ? 'on' : ''}" data-acc="vista" data-v="${k}" aria-current="${est.vista === k ? 'true' : 'false'}">${esc(t)}</button>`).join('')}</nav>
      <div class="mt-linea-acc">${nivel ? `${ui.btnIc('izq', 'paso', 'Anterior', 'data-v="-1"')}<select class="campo mt-saltar" data-cambio="saltar" aria-label="Ir a">${ops.map(([v, t]) => `<option value="${v}" ${v === actual ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${ui.btnIc('der', 'paso', 'Siguiente', 'data-v="1"')}${actual !== hoyN ? ui.btn('Hoy', 'pasoHoy', { clase: 'btn-texto btn-peq' }) : ''}` : ''}
        ${pc.length ? `<details class="mt-pild"><summary>${pc.length} ${pc.length === 1 ? 'cosa' : 'cosas'} por completar</summary><div class="mt-pild-l"><p class="nota">Para medir con datos reales falta:</p><ul>${pc.map(x => `<li>${x}</li>`).join('')}</ul><p class="nota">Se completa dentro de cada meta (Año 2027 → la meta → Editar).</p></div></details>` : ''}</div></div>`;
  }
  /** Lo que falta para medir con datos reales (antes era un recuadro en el Resumen). */
  M.porCompletar = () => {
    const vig = anualesNuevas();
    const sinPri = vig.filter(g => !g.prioridad).length; const sinIni = vig.filter(g => g.medicion === 'cuantitativa' && M.principal(g) && vacio(M.principal(g).inicial)).length;
    return [sinPri ? `la prioridad de ${sinPri} meta(s): principal o complementaria` : '', sinIni ? `el valor inicial del indicador principal de ${sinIni} meta(s)` : ''].filter(Boolean);
  };
  function medallones() {
    const an = anualesNuevas();
    return `<div class="mt-med" role="group" aria-label="Filtrar por área">${AREAS.map(a => {
      const l = an.filter(g => g.categoria === a); const subs = l.flatMap(g => g.submetas || []); const h = subs.filter(x => x.hecho).length;
      const pct = subs.length ? Math.round(h / subs.length * 100) : 0; const [color, ilu] = visArea(a); const on = est.area === a;
      return `<button type="button" class="mt-med-i ${on ? 'on' : ''} ${est.area && !on ? 'apagado' : ''}" style="--c:${color};--p:${pct}" data-acc="area" data-v="${esc(a)}" aria-pressed="${on}" title="${esc(a)}: ${l.length} meta(s) · ${h} de ${subs.length} submetas hechas">
        <span class="mt-med-anillo"><span class="mt-med-ilu" aria-hidden="true">${R.ilu ? R.ilu(ilu, 'sin-borde') : ''}</span></span><span class="mt-med-n">${esc(CORTO[a] || a)}</span></button>`; }).join('')}</div>
      ${est.area ? `<p class="mt-filtro">Viendo solo <b>${esc(est.area)}</b> · ${ui.btn('Ver todas las áreas', 'area', { clase: 'btn-texto btn-peq', attrs: `data-v="${esc(est.area)}"` })}</p>` : ''}`;
  }

  /* ---------- Para Inicio y Agenda (Fase 6): se leen de aquí, no se copian ---------- */
  M.catTarea = catTarea;
  M.diaSemana = f => String((new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)).getDay() + 6) % 7 + 1);
  M.semanaDe = f => { const i = SEMANAS.findIndex(S => S.lunes <= f && f <= S.domingo); return i >= 0 ? SEMANAS[i] : null; };
  /** Objetivos de la semana que contiene esa fecha. */
  M.objetivosSemana = f => { const S = M.semanaDe(f); return S ? db.lista('metas').filter(g => M.nuevo(g) && g.tipo === 'semanal' && g.periodo === S.clave && !g.archivada && M.estado(g) !== 'cancelado').sort((a, b) => ordenArea(a.categoria) - ordenArea(b.categoria)) : []; };
  /** Objetivos de la semana que elegiste trabajar ese día. */
  M.objetivosDia = f => { const d = M.diaSemana(f); return M.objetivosSemana(f).filter(g => (g.dias || []).includes(d)); };
  M.DIAS = DIAS; M.AREAS = AREAS; M.colorDe = a => visArea(a)[0];
  M.mensualesDe = mensualesDe;
  /** Abrir una meta en su vista (desde Inicio o la Agenda). */
  M.abrir = id => { const g = db.obtener('metas', id); if (!g) return; est.vista = !M.nuevo(g) ? 'anual' : g.tipo === 'anual' ? 'anual' : g.tipo;
    if (g.tipo === 'trimestral') est.trim = +String(g.periodo).slice(-1) || 1; if (g.tipo === 'mensual') est.mes = +String(g.periodo).slice(5) || 1; if (g.tipo === 'semanal') est.sem = idxSemana(g.periodo);
    est.abierta = g.id; est.filtro = g.archivada ? 'archivadas' : M.vigente(g) ? 'vigentes' : 'cerradas'; est.saltar = 'meta-' + g.id; R.app.ir('metas'); };
  M.verSemana = f => { const S = M.semanaDe(f); est.vista = 'semanal'; if (S) est.sem = S.i; R.app.ir('metas'); };
  /** Mover un objetivo de un día a otro de su misma semana (arrastrándolo en la Agenda). */
  M.moverDia = (id, desde, hasta) => {
    const g = db.obtener('metas', id); if (!g) return false; const S = SEMANAS[idxSemana(g.periodo)];
    if (hasta < S.lunes || hasta > S.domingo) { ui.toast('Ese objetivo es de otra semana: solo puede moverse a un día de su semana.'); return false; }
    const a = M.diaSemana(desde), b = M.diaSemana(hasta); if (a === b) return false;
    const dias = [...new Set((g.dias || []).map(d => d === a ? b : d))].sort();
    db.actualizar('metas', g.id, { dias }); M.anotar(g.id, `Día cambiado desde la agenda: ${DIAS_LARGO[a - 1]} → ${DIAS_LARGO[b - 1]}`); return true;
  };

  R.mod.metas = {
    cambios: { saltar: el => { const v = +el.value; if (est.vista === 'trimestral') est.trim = v; else if (est.vista === 'mensual') est.mes = v; else est.sem = v; } },
    render(el) {
      el.innerHTML = ui.cabecera('Mis metas', 'Lo que quieres conseguir en 2027, por área, medido con datos reales.', ui.btn('Nueva meta', 'nueva', { clase: 'btn-primario', icono: 'mas' }), 'Mi año en un vistazo')
        + lineaTiempo() + medallones()
        + (est.vista === 'anual' ? vistaAnual() : est.vista === 'trimestral' ? vistaTrimestral() : est.vista === 'mensual' ? vistaMensual() : est.vista === 'semanal' ? vistaSemanal() : vistaResumen());
    },
    despues(el) {
      { const pa = el.querySelector('.mt-linea .on'); const fila = pa && pa.parentElement; if (fila && fila.scrollWidth > fila.clientWidth) fila.scrollLeft = pa.offsetLeft - (fila.clientWidth - pa.offsetWidth) / 2; }
      el.querySelectorAll('form[data-notas]').forEach(f => f.addEventListener('submit', e => {
        e.preventDefault(); const g = db.obtener('metas', f.dataset.notas); const v = f.querySelector('textarea').value.trim();
        if ((g.notas || '') === v) { ui.toast('No hay cambios en las notas.'); return; }
        db.actualizar('metas', g.id, { notas: v }); M.anotar(g.id, 'Notas actualizadas'); ui.toast('Notas guardadas.'); R.app.refrescar();
      }));
      if (est.saltar) { const s = document.getElementById(est.saltar); est.saltar = null; if (s) s.scrollIntoView({ block: 'start' }); }
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      trim: b => { est.trim = +b.dataset.v; },
      verTrim: b => { est.vista = 'trimestral'; est.trim = +b.dataset.v; scrollTo(0, 0); },
      planificar: b => { planificarTrimestre(db.obtener('metas', b.dataset.id), est.trim); return false; },
      planEditar: b => { const q = db.obtener('metas', b.dataset.id); planificar(db.obtener('metas', q.padreId), nivelDe(q), { previo: q }); return false; },
      mes: b => { est.mes = +b.dataset.v; },
      sem: b => { est.sem = u.clamp(est.sem + +b.dataset.v, 0, SEMANAS.length - 1); },
      semHoy: () => { est.sem = semanaActual(); },
      paso: b => { const n = +b.dataset.v; if (est.vista === 'trimestral') est.trim = u.clamp(est.trim + n, 1, 4); else if (est.vista === 'mensual') est.mes = u.clamp(est.mes + n, 1, 12); else est.sem = u.clamp(est.sem + n, 0, SEMANAS.length - 1); },
      pasoHoy: () => { if (est.vista === 'trimestral') est.trim = trimActual(); else if (est.vista === 'mensual') est.mes = mesActual(); else est.sem = semanaActual(); },
      area: b => { est.area = est.area === b.dataset.v ? '' : b.dataset.v; if (est.vista === 'resumen' && est.area) est.vista = 'anual'; },
      verSem: b => { est.vista = 'semanal'; est.sem = +b.dataset.v; scrollTo(0, 0); },
      planSem: b => { planificar(db.obtener('metas', b.dataset.id), NIVEL.semanal(est.sem)); return false; },
      propSemAprobar: b => { const m = db.obtener('metas', b.dataset.id); const p = propSemDe(m, est.sem); guardarPeriodo(m, NIVEL.semanal(est.sem), p, null, 'propuesta'); ui.toast(`Aprobada: ${p.nombre}. Elige sus días con «Cambiar el plan».`); },
      propSemAjustar: b => { const m = db.obtener('metas', b.dataset.id); planificar(m, NIVEL.semanal(est.sem), { base: propSemDe(m, est.sem) }); return false; },
      propSemDescartar: b => { db.ajustar('propSemDescartadas', [...descartadasSem(), `${b.dataset.id}:${SEMANAS[est.sem].clave}`]); },
      propSemRestaurar: () => { const c = SEMANAS[est.sem].clave; db.ajustar('propSemDescartadas', descartadasSem().filter(x => !x.endsWith(':' + c))); },
      verMes: b => { est.vista = 'mensual'; est.mes = +b.dataset.v; scrollTo(0, 0); },
      planMes: b => { planificar(db.obtener('metas', b.dataset.id), NIVEL.mensual(est.mes)); return false; },
      intencionMes: () => {
        const Mx = MESES[est.mes - 1]; const planes = db.ajustes().planesMes || {}; const p = planes[Mx.clave] || {};
        ui.editar({ titulo: `${Mx.nombre} 2027`, campos: [{ k: 'intencion', l: '¿Qué quiero conseguir este mes?', t: 'textarea', filas: 4 }], valores: { intencion: p.intencion || '' },
          guardar: v => { db.ajustar('planesMes', Object.assign({}, planes, { [Mx.clave]: Object.assign({}, p, { intencion: v.intencion, cambiado: new Date().toISOString() }) })); return true; } });
        return false;
      },
      propMesAprobar: b => { const Q = db.obtener('metas', b.dataset.id); const p = propMesDe(Q, est.mes); guardarPeriodo(Q, NIVEL.mensual(est.mes), p, null, 'propuesta'); ui.toast(`Aprobada: ${p.nombre}.`); },
      propMesAjustar: b => { const Q = db.obtener('metas', b.dataset.id); planificar(Q, NIVEL.mensual(est.mes), { base: propMesDe(Q, est.mes) }); return false; },
      propMesDescartar: b => { db.ajustar('propMesDescartadas', [...descartadasMes(), `${b.dataset.id}:${MESES[est.mes - 1].clave}`]); },
      propMesRestaurar: () => { const c = MESES[est.mes - 1].clave; db.ajustar('propMesDescartadas', descartadasMes().filter(x => !x.endsWith(':' + c))); },
      propMesTodas: async () => {
        const ps = propuestasMes(est.mes); const nm = MESES[est.mes - 1].nombre.toLowerCase();
        if (!await ui.confirmar(`Se crearán ${ps.length} objetivos para ${nm} tal como están en la propuesta, sin cifras: las metas de cada indicador las pones tú. Puedes cambiar o archivar cualquiera.`, { titulo: `Aprobar la propuesta de ${nm}`, si: 'Aprobar', peligro: false })) return false;
        ps.forEach(({ Q, p }) => guardarPeriodo(Q, NIVEL.mensual(est.mes), p, null, 'propuesta'));
        ui.toast(`${ps.length} objetivos de ${nm} creados.`);
      },
      irRevision: b => { R.revisiones.abrir(b.dataset.t, b.dataset.f); return false; },
      trasDescartar: b => { db.ajustar('trasladosDescartados', [...trasDescartados(), `${b.dataset.id}:${SEMANAS[est.sem].clave}`]); ui.toast('Quedó para después. No se creó nada.'); },
      trasPlan: b => {
        const g = db.obtener('metas', b.dataset.id); const S = SEMANAS[est.sem]; const Mx = MESES[S.mes - 1]; const an = anualDe(g);
        const padre = (() => { const p0 = db.obtener('metas', g.padreId); if (p0 && p0.periodo === Mx.clave) return p0; return mensualesDe(S.mes).find(m => an && anualDe(m) && anualDe(m).id === an.id); })();
        if (!padre) { ui.toast(`Primero planifica el objetivo de ${Mx.nombre.toLowerCase()} de esa meta; después lo trasladas.`, 'aviso'); return false; }
        const hechas = new Set((an && an.submetas || []).filter(sm => sm.hecho).map(sm => sm.id));
        const disp = new Set(subsDisponibles(padre).map(sm => sm.id));
        const deArriba = M.indicadores(padre).map(x => x.id);
        const indSel = padre.id === g.padreId ? (g.indicadores || []).filter(x => !x.archivado && x.deIndicador && deArriba.includes(x.deIndicador)).map(x => x.deIndicador) : deArriba;
        planificar(padre, NIVEL.semanal(est.sem), { base: { nombre: g.nombre, resultado: g.resultado || '', prioridad: g.prioridad || '', trabaja: (g.trabaja || []).filter(id => disp.has(id) && !hechas.has(id)), dias: [], indSel }, origen: 'traslado:' + g.id });
        return false;
      },
      hitoNuevo: b => {
        const g = db.obtener('metas', b.dataset.id);
        ui.editar({ titulo: 'Agregar hito', campos: [{ k: 'nombre', l: 'Hito', req: true, ayuda: 'Un punto de control que puedas comprobar.' }, { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'medio' }], valores: { fecha: g.fechaObjetivo || '' },
          guardar: v => { db.actualizar('metas', g.id, { hitos: [...(g.hitos || []), { id: u.id(), nombre: v.nombre, fecha: v.fecha, hecho: false }] }); M.anotar(g.id, `Hito agregado: ${v.nombre} · ${u.fmtFecha(v.fecha)}`); return true; } });
        return false;
      },
      hitoQuitar: async b => {
        const g = db.obtener('metas', b.dataset.id); const h = (g.hitos || []).find(x => x.id === b.dataset.h);
        if (!await ui.confirmar(`¿Quitar el hito «${h.nombre}»? Quedará anotado en el historial.`, { titulo: 'Quitar hito', si: 'Quitar' })) return false;
        db.actualizar('metas', g.id, { hitos: g.hitos.filter(x => x.id !== h.id) }); M.anotar(g.id, `Hito quitado: ${h.nombre}`); pts.retirar(`gh:${g.id}:${h.id}`);
      },
      proyRel: b => {
        const g = db.obtener('metas', b.dataset.id);
        ui.editar({ titulo: 'Proyectos relacionados', campos: [{ k: 'proyectos', l: 'Proyectos', t: 'chips', op: db.lista('proyectos').filter(p => p.estado !== 'terminado' || (g.proyectos || []).includes(p.id)).map(p => [p.id, p.nombre]) }], valores: { proyectos: g.proyectos || [] },
          guardar: v => { const n = id => (db.obtener('proyectos', id) || {}).nombre || '—'; const mas = v.proyectos.filter(id => !(g.proyectos || []).includes(id)), menos = (g.proyectos || []).filter(id => !v.proyectos.includes(id));
            db.actualizar('metas', g.id, { proyectos: v.proyectos }); mas.forEach(id => M.anotar(g.id, `Proyecto relacionado: ${n(id)}`)); menos.forEach(id => M.anotar(g.id, `Proyecto quitado: ${n(id)}`)); return true; } });
        return false;
      },
      propAprobar: b => { const g = db.obtener('metas', b.dataset.id); const p = propDe(g); guardarTrimestre(g, 1, { nombre: PROP_Q1[g.id].nombre, resultado: '', trabaja: p.trabaja, indSel: p.indSel }, null, 'propuesta'); ui.toast(`Aprobada: ${PROP_Q1[g.id].nombre}. Las metas de sus indicadores las pones al abrirla.`); },
      propAjustar: b => { const g = db.obtener('metas', b.dataset.id); const p = propDe(g); planificarTrimestre(g, 1, { base: { nombre: PROP_Q1[g.id].nombre, resultado: '', trabaja: p.trabaja, indSel: p.indSel } }); return false; },
      propDescartar: b => { db.ajustar('propQ1Descartadas', [...descartadas(), b.dataset.id]); },
      propRestaurar: () => { db.ajustar('propQ1Descartadas', []); },
      propTodas: async () => {
        const ps = propuestasQ1();
        if (!await ui.confirmar(`Se crearán ${ps.length} objetivos para el Q1 tal como están en la propuesta, sin cifras: las metas de cada indicador las pones tú después. Puedes cambiar o archivar cualquiera.`, { titulo: 'Aprobar la propuesta del Q1', si: 'Aprobar', peligro: false })) return false;
        ps.forEach(g => { const p = propDe(g); guardarTrimestre(g, 1, { nombre: PROP_Q1[g.id].nombre, resultado: '', trabaja: p.trabaja, indSel: p.indSel }, null, 'propuesta'); });
        ui.toast(`${ps.length} objetivos del Q1 creados.`);
      },
      filtro: b => { est.filtro = b.dataset.v; },
      nueva: () => { M.editar(); return false; },
      editar: b => { M.editar(b.dataset.id); return false; },
      abrir: b => { est.abierta = est.abierta === b.dataset.id ? null : b.dataset.id; },
      irArea: b => { const s = document.getElementById(b.dataset.v); if (s) s.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return false; },
      verArea: b => { est.vista = 'anual'; est.filtro = 'vigentes'; est.saltar = b.dataset.v; },
      verMeta: b => { est.vista = 'anual'; est.filtro = 'vigentes'; est.abierta = b.dataset.id; est.saltar = 'meta-' + b.dataset.id; },
      archivar: async b => {
        const g = db.obtener('metas', b.dataset.id);
        if (!await ui.confirmar(`«${g.nombre}» saldrá de tus metas en curso. No se borra nada: queda en Archivadas con sus tareas, indicadores e historial, y puedes sacarla cuando quieras.`, { titulo: 'Archivar meta', si: 'Archivar', peligro: false })) return false;
        db.actualizar('metas', g.id, { archivada: true, archivadaEn: u.hoy() }); M.anotar(g.id, 'Meta archivada'); est.abierta = null;
      },
      desarchivar: b => { db.actualizar('metas', b.dataset.id, { archivada: false }); M.anotar(b.dataset.id, 'Meta sacada del archivo'); },
      indNuevo: b => { editarIndicador(db.obtener('metas', b.dataset.id)); return false; },
      indEditar: b => { editarIndicador(db.obtener('metas', b.dataset.id), b.dataset.i); return false; },
      indValor: b => { registrarValor(db.obtener('metas', b.dataset.id), b.dataset.i); return false; },
      indArchivar: async b => {
        const g = db.obtener('metas', b.dataset.id); const ind = g.indicadores.find(x => x.id === b.dataset.i);
        if (!await ui.confirmar(`El indicador «${ind.nombre}» deja de mostrarse, pero conserva sus ${(ind.registros || []).length} registros y puedes recuperarlo.`, { titulo: 'Archivar indicador', si: 'Archivar', peligro: false })) return false;
        db.actualizar('metas', g.id, { indicadores: g.indicadores.map(x => x.id === ind.id ? Object.assign({}, x, { archivado: true, principal: false }) : x) }); M.anotar(g.id, `Indicador archivado: ${ind.nombre}`);
      },
      indRecuperar: b => { const g = db.obtener('metas', b.dataset.id); const ind = g.indicadores.find(x => x.id === b.dataset.i); db.actualizar('metas', g.id, { indicadores: g.indicadores.map(x => x.id === ind.id ? Object.assign({}, x, { archivado: false }) : x) }); M.anotar(g.id, `Indicador recuperado: ${ind.nombre}`); },
      subNueva: async b => {
        const txt = await ui.pedir('Nueva submeta', { etiqueta: 'Submeta' }); if (!txt) return false;
        const g = db.obtener('metas', b.dataset.id); db.actualizar('metas', g.id, { submetas: [...(g.submetas || []), { id: u.id(), texto: txt, hecho: false }] }); M.anotar(g.id, `Submeta agregada: ${txt}`);
      },
      subHecha: b => {
        const g = db.obtener('metas', b.dataset.id); const sub = (g.submetas || []).map(s => s.id === b.dataset.s ? Object.assign({}, s, { hecho: !s.hecho, hechoEn: !s.hecho ? u.hoy() : null }) : s);
        const s = sub.find(x => x.id === b.dataset.s); db.actualizar('metas', g.id, { submetas: sub });
        M.anotar(g.id, `Submeta ${s.hecho ? 'cumplida' : 'marcada como pendiente'}: ${s.texto}`);
        const clave = `gs:${g.id}:${s.id}`; s.hecho ? pts.otorgar(clave, pts.ACCIONES.accionMeta.p, 'Submeta: ' + s.texto, 'tarea') : pts.retirar(clave);
      },
      subQuitar: async b => {
        const g = db.obtener('metas', b.dataset.id); const s = g.submetas.find(x => x.id === b.dataset.s);
        if (!await ui.confirmar(`Se quitará la submeta «${s.texto}». Queda anotado en el historial de la meta.`)) return false;
        pts.retirar(`gs:${g.id}:${s.id}`); db.actualizar('metas', g.id, { submetas: g.submetas.filter(x => x.id !== s.id) }); M.anotar(g.id, `Submeta quitada: ${s.texto}`);
      },
      subATarea: b => {
        const g = db.obtener('metas', b.dataset.id); const s = (b.dataset.p ? db.obtener('metas', b.dataset.p) : g).submetas.find(x => x.id === b.dataset.s);
        R.tareas.editar(null, { nombre: s.texto, objetivoId: g.id, aporte: 'ninguno', prioridad: 'P2', categoria: catTarea(g.categoria) }); return false;
      },
      evNueva: b => {
        const g = db.obtener('metas', b.dataset.id);
        ui.editar({ titulo: 'Nueva evidencia', ancho: 'estrecho', campos: [{ k: 'fecha', l: 'Fecha', t: 'date', req: true }, { k: 'texto', l: 'Qué demuestra', req: true, t: 'textarea', filas: 2 }, { k: 'enlace', l: 'Enlace (opcional)', ph: 'https://…' }], valores: { fecha: u.hoy() },
          guardar: v => { if (v.enlace && !/^https:\/\//.test(v.enlace)) return 'El enlace debe empezar por https://'; db.actualizar('metas', g.id, { evidencias: [...(g.evidencias || []), Object.assign({ id: u.id(), creado: new Date().toISOString() }, v)] }); M.anotar(g.id, `Evidencia agregada: ${u.recorte(v.texto, 60)}`); return true; } });
        return false;
      },
      evQuitar: async b => {
        const g = db.obtener('metas', b.dataset.id); const x = g.evidencias.find(e => e.id === b.dataset.e);
        if (!await ui.confirmar('Se quitará esta evidencia. Queda anotado en el historial de la meta.')) return false;
        db.actualizar('metas', g.id, { evidencias: g.evidencias.filter(e => e.id !== x.id) }); M.anotar(g.id, `Evidencia quitada: ${u.recorte(x.texto, 60)}`);
      },
      accion: b => {
        const g = db.obtener('metas', b.dataset.id); const a = g.acciones.find(x => x.id === b.dataset.a);
        a.hecho = !a.hecho; a.hechoEn = a.hecho ? u.hoy() : null; db.actualizar('metas', g.id, { acciones: g.acciones });
        const clave = `ga:${g.id}:${a.id}`; a.hecho ? pts.otorgar(clave, pts.ACCIONES.accionMeta.p, 'Acción de meta: ' + a.texto, 'tarea') : pts.retirar(clave);
      },
      hito: b => {
        const g = db.obtener('metas', b.dataset.id); const h = g.hitos.find(x => x.id === b.dataset.h);
        h.hecho = !h.hecho; h.hechoEn = h.hecho ? u.hoy() : null; db.actualizar('metas', g.id, { hitos: g.hitos });
        if (M.nuevo(g)) M.anotar(g.id, `Hito ${h.hecho ? 'cumplido' : 'marcado como pendiente'}: ${h.nombre}`);
        const clave = `gh:${g.id}:${h.id}`; h.hecho ? pts.otorgar(clave, pts.ACCIONES.hito.p, 'Hito: ' + h.nombre, 'prioridad') : pts.retirar(clave);
      },
      tarea: b => { const t = db.obtener('tareas', b.dataset.t); R.tareas.completar(t, t.estado !== 'completada'); },
      nuevaTarea: b => { const g = db.obtener('metas', b.dataset.id); R.tareas.editar(null, { objetivoId: g.id, aporte: 'ninguno', categoria: catTarea(g.categoria), prioridad: 'P2' }); return false; },
      editarTarea: b => { R.tareas.editar(b.dataset.t); return false; }
    },
    buscar: q => db.lista('metas').filter(g => u.contiene(`${g.nombre} ${g.descripcion || ''} ${g.resultado || ''} ${(g.submetas || []).map(s => s.texto).join(' ')}`, q)).map(g => {
      const p = M.progreso(g);
      return { titulo: g.nombre, sub: `${TIPOS[g.tipo] || ''} · ${ESTADOS[M.estado(g)]}${g.archivada ? ' · archivada' : ''}${p !== null ? ` · ${p} %` : ''}`, abrir: () => { est.vista = M.nuevo(g) && g.tipo === 'trimestral' ? 'trimestral' : 'anual'; if (est.vista === 'trimestral') est.trim = +String(g.periodo).slice(-1) || 1; if (M.nuevo(g) && g.tipo === 'mensual') { est.vista = 'mensual'; est.mes = +String(g.periodo).slice(5) || 1; } if (M.nuevo(g) && g.tipo === 'semanal') { est.vista = 'semanal'; est.sem = idxSemana(g.periodo); } est.abierta = g.id; est.filtro = g.archivada ? 'archivadas' : M.vigente(g) ? 'vigentes' : 'cerradas'; est.saltar = 'meta-' + g.id; R.app.ir('metas'); } };
    })
  };
})();
