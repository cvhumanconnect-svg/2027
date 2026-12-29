/* ==========================================================================
   Agenda · Agenda inteligente
   Vistas día, semana, mes y año. Eventos con repetición; además muestra
   (sin copiarlas) las tareas con fecha límite y las actividades programadas.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  const TIPOS = { evento: 'Evento', cita: 'Cita', recordatorio: 'Recordatorio', tarea: 'Tarea', importante: 'Fecha importante', laboral: 'Compromiso laboral', personal: 'Compromiso personal' };
  const REPETIR = { no: 'No se repite', diaria: 'Cada día', semanal: 'Cada semana', mensual: 'Cada mes', anual: 'Cada año' };
  const ESTADOS = { programado: 'Programado', completado: 'Completado', cancelado: 'Cancelado' };

  const A = R.agenda = { TIPOS };

  /** Expande los eventos (con repeticiones) en el rango [desde, hasta]. */
  A.ocurrencias = (desde, hasta, { derivados = true } = {}) => {
    const out = [];
    db.lista('eventos').forEach(ev => {
      const rep = ev.repeticion || 'no'; const fin = ev.hasta && ev.hasta < hasta ? ev.hasta : hasta;
      const exc = ev.excepciones || [];
      const agregar = f => { if (f >= desde && f <= fin && !exc.includes(f)) out.push({ ev, fecha: f, hecho: ev.estado === 'completado' || (ev.completadas || []).includes(f), cancelado: ev.estado === 'cancelado' }); };
      if (rep === 'no') { agregar(ev.fecha); return; }
      let f = ev.fecha, n = 0;
      const pasar = { diaria: x => u.sumarDias(x, 1), semanal: x => u.sumarDias(x, 7), mensual: x => u.sumarMeses(ev.fecha, ++n), anual: x => u.sumarMeses(ev.fecha, 12 * ++n) }[rep];
      if (rep === 'diaria' && f < desde) f = desde > ev.fecha ? desde : f;
      if (rep === 'semanal' && f < desde) f = u.sumarDias(ev.fecha, Math.floor(u.diasEntre(ev.fecha, desde) / 7) * 7);
      let guard = 0;
      while (f <= fin && guard++ < 800) { agregar(f); f = pasar(f); }
    });
    if (derivados) {
      // Una tarea planeada («Planear mi día») se ve en su día y hora; si no, en su fecha límite
      R.tareas.lista().filter(t => R.tareas.abierta(t)).forEach(t => {
        const f = t.planFecha || t.fechaLimite; if (!f || f < desde || f > hasta) return;
        out.push({ derivado: 'tarea', id: t.id, fecha: f, inicio: t.planFecha ? t.planHora || undefined : undefined, dur: R.tareas.duracion(t) || 60, fin: t.planFecha && t.planHora && t.planFin ? t.planFin : undefined, titulo: t.nombre, categoria: t.categoria, prioridad: t.prioridad, hecho: false });
      });
      // Objetivos de la semana, en los días que elegiste (se leen de Metas)
      if (R.metas && R.metas.objetivosDia) u.rango(desde, hasta).forEach(f => R.metas.objetivosDia(f).forEach(g => out.push({ derivado: 'meta', id: g.id, fecha: f, titulo: g.nombre, categoria: R.metas.catTarea(g.categoria), area: g.categoria, hecho: M_hecho(g) })));
      db.lista('actividades').filter(a => a.estado === 'programada' && a.fecha && a.fecha >= desde && a.fecha <= hasta)
        .forEach(a => out.push({ derivado: 'actividad', id: a.id, fecha: a.fecha, inicio: a.hora, titulo: a.titulo, categoria: 'Ocio', hecho: false }));
      // Pagos del mes (gastos fijos y cuotas de deudas), leídos de Finanzas
      if (R.salud && R.salud.citasEnRango) R.salud.citasEnRango(desde, hasta).forEach(c => out.push({ derivado: 'cita', id: c.id, fecha: c.fecha, titulo: R.salud.tituloCita(c), inicio: c.hora || '', categoria: 'Salud', hecho: c.estado === 'hecha' }));
      if (R.salud && R.salud.planesEnRango) R.salud.planesEnRango(desde, hasta).forEach(x => out.push({ derivado: 'ejercicio', id: x.plan.id, fecha: x.fecha, titulo: `${x.plan.nombre} · ${u.num(x.plan.duracion)} min`, inicio: x.plan.hora || '', categoria: 'Salud', hecho: x.hecho }));
      if (R.finanzas && R.finanzas.pagosEnRango) R.finanzas.pagosEnRango(desde, hasta).forEach(p => out.push({ derivado: 'pago', id: p.clave, fecha: p.fecha, titulo: `${p.nombre} · ${u.mon(p.monto, 0)}`, categoria: 'Finanzas', hecho: p.hecho }));
    }
    return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || String(inicio(a) || '99').localeCompare(String(inicio(b) || '99')));
  };
  const M_hecho = g => R.metas.estado(g) === 'completado';
  /** Franja con los objetivos de la semana (día y semana de la agenda). */
  A.franjaMetas = fecha => {
    if (!R.metas || !R.metas.objetivosSemana) return '';
    const S = R.metas.semanaDe(fecha); if (!S) return '';
    const l = R.metas.objetivosSemana(fecha); const sinDia = l.filter(g => !(g.dias || []).length);
    if (!l.length) return `<div class="ag-metas vacia"><span>${ic('metas')}<b>Metas de la semana del ${esc(S.corta)}</b> · todavía no planificas esta semana.</span><button type="button" class="btn btn-texto btn-peq" data-acc="verSemanaMetas" data-f="${fecha}">Planificar en Metas</button></div>`;
    return `<div class="ag-metas"><span class="ag-metas-tit">${ic('metas')}<b>Metas de la semana</b> · ${l.length} objetivo(s)${sinDia.length ? ` · ${sinDia.length} sin día` : ''}</span>
      <div class="ag-metas-l">${l.map(g => `<button type="button" class="ag-meta" style="--c:${R.metas.colorDe(g.categoria)}" data-acc="abrirMeta" data-id="${g.id}" title="${esc(g.nombre)}">${esc(u.recorte(g.nombre, 40))}<span>${(g.dias || []).length ? g.dias.map(d => R.metas.DIAS[d - 1][1]).join(' ') : 'sin día'}</span></button>`).join('')}</div>
      <p class="nota" style="margin:0">Aparecen en los días que elegiste. Arrástralos a otro día de la misma semana para cambiarlo.</p></div>`;
  };
  const inicio = o => o.ev ? o.ev.inicio : o.inicio;
  const titulo = o => o.ev ? o.ev.titulo : o.titulo;
  const categoria = o => o.ev ? o.ev.categoria : o.categoria;

  /** Atrasados (no completados, ya pasados) y próximos (en las próximas 2 horas). */
  A.alertas = () => {
    const hoy = u.hoy(), ahora = u.minutos(u.ahoraHM());
    const atrasados = A.ocurrencias(u.sumarDias(hoy, -14), hoy, { derivados: false }).filter(o => !o.hecho && !o.cancelado && (o.fecha < hoy || (o.ev.fin && u.minutos(o.ev.fin) < ahora)) && o.ev.tipo !== 'importante');
    const proximos = A.ocurrencias(hoy, hoy, { derivados: false }).filter(o => !o.hecho && !o.cancelado && o.ev.inicio && u.minutos(o.ev.inicio) >= ahora && u.minutos(o.ev.inicio) - ahora <= 120);
    return { atrasados, proximos };
  };

  A.completar = (ev, fecha, hecho) => {
    const clave = `ev:${ev.id}:${fecha}`;
    if ((ev.repeticion || 'no') === 'no') db.actualizar('eventos', ev.id, { estado: hecho ? 'completado' : 'programado' });
    else { const l = new Set(ev.completadas || []); hecho ? l.add(fecha) : l.delete(fecha); db.actualizar('eventos', ev.id, { completadas: [...l] }); }
    if (hecho) pts.otorgar(clave, pts.ACCIONES.evento.p, 'Agenda: ' + ev.titulo, ev.categoria === 'Ocio' || ev.categoria === 'Social' ? 'ocio' : null, fecha);
    else pts.retirar(clave);
  };

  const CAMPOS = [
    { k: 'titulo', l: 'Título', req: true },
    { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 2 },
    { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' },
    { k: 'inicio', l: 'Hora de inicio', t: 'time', ancho: 'tercio' },
    { k: 'fin', l: 'Hora de finalización', t: 'time', ancho: 'tercio' },
    { k: 'tipo', l: 'Tipo', t: 'select', op: ui.opciones(TIPOS), def: 'evento', ancho: 'tercio' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: R.catOpciones, def: 'Personal', ancho: 'tercio' },
    { k: 'prioridad', l: 'Prioridad', t: 'select', op: [['P1', 'P1 · Crítica'], ['P2', 'P2 · Alta'], ['P3', 'P3 · Media'], ['P4', 'P4 · Baja']], def: 'P3', ancho: 'tercio' },
    { k: 'ubicacion', l: 'Ubicación', ancho: 'medio' },
    { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS), def: 'programado', ancho: 'medio' },
    { k: 'repeticion', l: 'Repetición', t: 'select', op: ui.opciones(REPETIR), def: 'no', ancho: 'medio' },
    { k: 'hasta', l: 'Repetir hasta (opcional)', t: 'date', ancho: 'medio' },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
  ];

  A.editar = (id, defaults = {}, { alGuardar, titulo: tituloNuevo, alAbrir } = {}) => {
    const ev = id ? db.obtener('eventos', id) : null;
    ui.editar({
      titulo: ev ? 'Editar evento' : (tituloNuevo || 'Nuevo evento'), ancho: 'ancho', campos: CAMPOS, alAbrir,
      valores: ev || Object.assign({ fecha: est.fecha, tipo: 'evento', categoria: 'Personal', prioridad: 'P3', estado: 'programado', repeticion: 'no' }, defaults),
      guardar: v => {
        if (v.inicio && v.fin && v.fin < v.inicio) return 'La hora de finalización debe ser después de la de inicio.';
        if (v.hasta && v.hasta < v.fecha) return '«Repetir hasta» no puede ser antes de la fecha del evento.';
        if (ev) {
          if (ev.estado === 'completado' && v.estado !== 'completado') pts.retirar(`ev:${ev.id}:${ev.fecha}`);
          db.actualizar('eventos', ev.id, Object.assign(v, { ejemplo: false }));
          if (v.estado === 'completado' && ev.repeticion === 'no') pts.otorgar(`ev:${ev.id}:${v.fecha}`, pts.ACCIONES.evento.p, 'Agenda: ' + v.titulo, null, v.fecha);
        } else {
          const n = db.crear('eventos', Object.assign(v, { completadas: [], excepciones: [] }));
          if (v.estado === 'completado') pts.otorgar(`ev:${n.id}:${v.fecha}`, pts.ACCIONES.evento.p, 'Agenda: ' + v.titulo, null, v.fecha);
          if (alGuardar) alGuardar(n);
        }
        return true;
      },
      eliminar: ev ? () => { db.eliminar('eventos', ev.id); } : null
    });
  };

  /* ---------- Estado de la vista ---------- */
  // La agenda es de 2027: mientras sea 2026 abre en el 1 de enero de 2027
  const inicio2027 = () => (u.hoy() < '2027-01-01' ? '2027-01-01' : u.hoy());
  const est = A.est = { vista: 'semana', fecha: inicio2027(), cat: '' };

  function chip(o, clase) {
    const hecho = o.hecho ? 'hecho' : '';
    const deriv = o.derivado ? 'derivado' : '';
    const t = `${inicio(o) ? u.fmtHora(inicio(o)) + ' · ' : ''}${titulo(o)}`;
    return `<span class="${clase} ${hecho} ${deriv}" style="--cat:${R.catColor(categoria(o))}" title="${esc(t)}">${esc(t)}</span>`;
  }
  function filtrar(l) { return est.cat ? l.filter(o => categoria(o) === est.cat) : l; }

  function filaDia(o) {
    const cat = categoria(o); const color = R.catColor(cat);
    if (o.derivado) {
      return `<div class="ev-fila" style="--cat:${color}"><div class="ev-hora">${o.inicio ? esc(u.fmtHora(o.inicio)) : 'Sin hora'}</div><span class="chip chip-champ">${o.derivado === 'tarea' ? 'Tarea' : o.derivado === 'ejercicio' ? 'Ejercicio' : o.derivado === 'cita' ? 'Cita' : o.derivado === 'pago' ? 'Pago' : o.derivado === 'meta' ? 'Meta' : 'Actividad'}</span>
        <div class="item-cuerpo"><div class="item-titulo">${esc(o.titulo)}</div><div class="item-meta">${o.derivado === 'tarea' ? `<span class="pri pri-${o.prioridad}">${o.prioridad}</span> fecha límite` : o.derivado === 'ejercicio' ? (o.hecho ? 'Hecho' : 'Plan de ejercicio') : o.derivado === 'cita' ? 'Cita médica' : o.derivado === 'pago' ? (o.hecho ? 'Pagado' : 'Finanzas') : 'Actividades'}</div></div>
        <div class="item-acc">${o.derivado === 'cita' ? `<button type="button" class="btn btn-texto btn-peq" data-acc="abrirCita" data-id="${o.id}">Abrir</button>` : o.derivado === 'ejercicio' ? `<button type="button" class="btn btn-texto btn-peq" data-acc="abrirPlan" data-id="${o.id}" data-f="${o.fecha}">${o.hecho ? 'Abrir' : 'Marcar'}</button>` : o.derivado === 'pago' ? `<button type="button" class="btn btn-texto btn-peq" data-acc="abrirPago" data-id="${o.id}" data-f="${o.fecha}">Abrir</button>` : o.derivado === 'tarea' ? `<button type="button" class="btn btn-texto btn-peq" data-acc="abrirTarea" data-id="${o.id}">Abrir</button>` : '<a class="btn btn-texto btn-peq" href="#actividades">Abrir</a>'}</div></div>`;
    }
    const ev = o.ev;
    return `<div class="ev-fila ${o.hecho ? 'hecho' : ''}" style="--cat:${color}">
      <div class="ev-hora">${ev.inicio ? esc(u.fmtHora(ev.inicio)) : 'Todo el día'}${ev.fin ? `<small>hasta ${esc(u.fmtHora(ev.fin))}</small>` : ''}</div>
      ${ui.check(o.hecho, 'completar', `data-id="${ev.id}" data-f="${o.fecha}"`, o.hecho ? 'Marcar como pendiente' : 'Marcar como completado')}
      <div class="item-cuerpo"><div class="item-titulo">${esc(ev.titulo)}${ui.ejemplo(ev)}</div>
        <div class="item-meta"><span class="chip" style="background:${color}1A;color:${color}">${esc(cat)}</span><span>${esc(TIPOS[ev.tipo] || 'Evento')}</span>
        ${ev.ubicacion ? `<span>${ic('lugar')}${esc(ev.ubicacion)}</span>` : ''}${ev.repeticion && ev.repeticion !== 'no' ? `<span>${ic('habitos')}${esc(REPETIR[ev.repeticion])}</span>` : ''}
        ${o.cancelado ? '<span class="chip chip-gris">Cancelado</span>' : ''}<span class="pri pri-${ev.prioridad || 'P3'}">${ev.prioridad || 'P3'}</span></div>
        ${ev.descripcion ? `<p class="nota" style="margin-top:4px">${esc(ev.descripcion)}</p>` : ''}${ev.notas ? `<p class="nota" style="margin-top:4px"><i>${esc(ev.notas)}</i></p>` : ''}</div>
      <div class="item-acc">${ui.btnIc('reprogramar', 'reprogramar', 'Reprogramar', `data-id="${ev.id}" data-f="${o.fecha}"`)}${ui.btnIc('editar', 'editar', 'Editar', `data-id="${ev.id}"`)}${ui.btnIc('borrar', 'eliminar', 'Eliminar', `data-id="${ev.id}" data-f="${o.fecha}"`)}</div></div>`;
  }

  function vDia() {
    const l = filtrar(A.ocurrencias(est.fecha, est.fecha));
    return `<div class="dia-linea">${l.length ? l.map(filaDia).join('') : ui.vacio('Nada programado este día.', ui.btn('Agregar evento', 'nuevo', { clase: 'btn-primario', icono: 'mas' }))}</div>`;
  }
  function vSemana() {
    const l0 = u.lunes(est.fecha); const dias = u.rango(l0, u.sumarDias(l0, 6));
    const occ = filtrar(A.ocurrencias(dias[0], dias[6]));
    return `<div class="cal-semana">${dias.map(d => {
      const l = occ.filter(o => o.fecha === d); const fd = u.fecha(d);
      return `<div class="sem-col ${d === u.hoy() ? 'hoy' : ''}"><button type="button" class="sem-cab" data-acc="irDia" data-f="${d}"><span>${u.DIAS_C[fd.getDay()]}</span><b>${fd.getDate()}</b></button>
        ${l.map(o => o.derivado
          ? `<a class="sem-ev derivado" style="--cat:${R.catColor(categoria(o))};text-decoration:none;color:inherit" href="#${o.derivado === 'tarea' ? 'tareas' : o.derivado === 'ejercicio' || o.derivado === 'cita' ? 'salud' : o.derivado === 'pago' ? 'finanzas' : 'actividades'}"><b>${esc(o.titulo)}</b><span class="nota">${o.derivado === 'tarea' ? 'Tarea ' + o.prioridad : o.derivado === 'ejercicio' ? (o.hecho ? 'Hecho' : 'Ejercicio') : o.derivado === 'cita' ? 'Cita médica' : o.derivado === 'pago' ? (o.hecho ? 'Pagado' : 'Pago') : 'Actividad'}</span></a>`
          : `<button type="button" class="sem-ev ${o.hecho ? 'hecho' : ''}" style="--cat:${R.catColor(categoria(o))}" data-acc="editar" data-id="${o.ev.id}"><b>${esc(o.ev.titulo)}</b><span class="nota">${o.ev.inicio ? esc(u.fmtHora(o.ev.inicio)) : 'Todo el día'}</span></button>`).join('')}
        <button type="button" class="btn btn-texto btn-peq" data-acc="nuevo" data-f="${d}">${ic('mas')}Agregar</button></div>`;
    }).join('')}</div>`;
  }
  function vMes() {
    const ini = u.inicioMes(est.fecha), fin = u.finMes(est.fecha);
    const desde = u.lunes(ini); const hasta = u.sumarDias(u.lunes(fin), 6);
    const occ = filtrar(A.ocurrencias(desde, hasta));
    return `<div class="cal-mes">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<div class="cal-cab">${d}</div>`).join('')}
      ${u.rango(desde, hasta).map(d => {
        const l = occ.filter(o => o.fecha === d);
        return `<button type="button" class="cal-dia ${u.mes(d) !== u.mes(est.fecha) ? 'fuera' : ''} ${d === u.hoy() ? 'hoy' : ''}" data-acc="irDia" data-f="${d}" aria-label="${esc(u.fmtFecha(d, 'larga'))}, ${l.length} elementos"><span class="cal-num">${u.fecha(d).getDate()}</span>${l.slice(0, 3).map(o => chip(o, 'ev-chip')).join('')}${l.length > 3 ? `<span class="ev-mas">+${l.length - 3} más</span>` : ''}</button>`;
      }).join('')}</div>`;
  }
  function vAnio() {
    const y = u.fecha(est.fecha).getFullYear();
    const occ = filtrar(A.ocurrencias(`${y}-01-01`, `${y}-12-31`)); const con = new Set(occ.map(o => o.fecha));
    return `<div class="cal-anio">${u.MESES.map((m, i) => {
      const ini = `${y}-${String(i + 1).padStart(2, '0')}-01`; const fin = u.finMes(ini);
      const vacios = (u.fecha(ini).getDay() + 6) % 7;
      return `<div class="mini-mes"><h4 data-acc="irMes" data-f="${ini}" role="button" tabindex="0">${u.cap(m)}</h4><div class="mini-rejilla">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span>${d}</span>`).join('')}${'<i></i>'.repeat(vacios)}
        ${u.rango(ini, fin).map(d => `<button type="button" class="${con.has(d) ? 'con' : ''} ${d === u.hoy() ? 'hoy' : ''}" data-acc="irDia" data-f="${d}" aria-label="${esc(u.fmtFecha(d, 'larga'))}">${u.fecha(d).getDate()}</button>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }

  /** Día, semana y mes se ven como una agenda de papel (agenda-papel.js). */
  function papel() {
    const rango = est.vista === 'dia' ? [est.fecha, est.fecha]
      : est.vista === 'semana' ? [u.lunes(est.fecha), u.sumarDias(u.lunes(est.fecha), 6)]
      : [u.lunes(u.inicioMes(est.fecha)), u.sumarDias(u.lunes(u.finMes(est.fecha)), 6)];
    const occ = filtrar(A.ocurrencias(rango[0], rango[1]));
    return `<div class="papel" data-vista="${est.vista}">${R.papel.barra()}${R.papel[est.vista](est.fecha, occ)}</div>`;
  }
  // Se conservan las vistas de lista por si se necesitan (no se usan en pantalla).
  A.lista = { vDia, vSemana, vMes };

  function tituloVista() {
    const d = u.fecha(est.fecha);
    if (est.vista === 'dia') return u.fmtFecha(est.fecha, 'larga');
    if (est.vista === 'semana') { const l = u.lunes(est.fecha), dm = u.sumarDias(l, 6); return `${u.fmtFecha(l, 'corta')} – ${u.fmtFecha(dm, 'media')}`; }
    if (est.vista === 'mes') return u.fmtMes(u.mes(est.fecha));
    return String(d.getFullYear());
  }
  function mover(n) {
    est.fecha = est.vista === 'dia' ? u.sumarDias(est.fecha, n) : est.vista === 'semana' ? u.sumarDias(est.fecha, 7 * n) : est.vista === 'mes' ? u.sumarMeses(u.inicioMes(est.fecha), n) : u.sumarMeses(est.fecha, 12 * n);
  }

  R.mod.agenda = {
    render(el) {
      const { atrasados, proximos } = A.alertas();
      const alertas = (atrasados.length ? `<div class="alerta mal">${ic('alerta')}<span><b>${atrasados.length} pendiente(s) atrasado(s):</b> ${atrasados.slice(0, 4).map(o => `${esc(o.ev.titulo)} (${esc(u.fmtFecha(o.fecha, 'corta'))})`).join(' · ')}. Complétalos o reprográmalos sin culpa.</span></div>` : '')
        + (proximos.length ? `<div class="alerta info">${ic('reloj')}<span><b>Próximamente:</b> ${proximos.map(o => `${esc(o.ev.titulo)} a las ${esc(u.fmtHora(o.ev.inicio))}`).join(' · ')}</span></div>` : '');
      const seg = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']].map(([k, n]) => `<button type="button" class="${est.vista === k ? 'activo' : ''}" data-acc="vista" data-v="${k}">${n}</button>`).join('');
      el.innerHTML = ui.cabecera('Mi *agenda*', 'Escribe sobre los renglones, arrastra tus eventos y decora cada página. Las tareas con fecha, las actividades programadas, tu plan de ejercicio, tus citas médicas y tus pagos del mes también aparecen aquí.', ui.btn('Nuevo evento', 'nuevo', { clase: 'btn-primario', icono: 'mas' }), 'Agenda inteligente')
        + (alertas ? `<div class="alertas">${alertas}</div>` : '')
        + `<div class="agenda-herr">${ui.btnIc('izq', 'mover', 'Anterior', 'data-n="-1"')}<button type="button" class="btn btn-sec btn-peq" data-acc="hoy">${u.hoy() < '2027-01-01' ? 'Inicio 2027' : 'Hoy'}</button>${ui.btnIc('der', 'mover', 'Siguiente', 'data-n="1"')}
          <span class="agenda-titulo">${esc(tituloVista())}</span><span class="flex1"></span>
          <select class="campo" style="width:auto" data-cambio="cat" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>${Object.keys(R.CATEGORIAS).map(c => `<option ${est.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          <div class="segmento" role="group" aria-label="Vista">${seg}</div></div>`
        + (est.vista === 'dia' || est.vista === 'semana' ? A.franjaMetas(est.fecha) : '')
        + (est.vista === 'anio' ? vAnio() : papel());
    },
    acciones: {
      abrirTarea: b => { R.tareas.editar(b.dataset.id); return false; },
      abrirPago: b => { R.finanzas.abrirPago(b.dataset.id, b.dataset.f); return false; },
      abrirPlan: b => { R.salud.abrirPlanDia(b.dataset.id, b.dataset.f); return false; },
      abrirCita: b => { R.salud.editarCita(b.dataset.id); return false; },
      abrirDev: b => { R.devocional.abrir(b.dataset.f); return false; },
      capDev: b => R.devocional.marcarCapitulo(b.dataset.p, +b.dataset.c),
      abrirMeta: b => { R.metas.abrir(b.dataset.id); return false; },
      verSemanaMetas: b => { R.metas.verSemana(b.dataset.f); return false; },
      vista: b => { est.vista = b.dataset.v; },
      mover: b => mover(+b.dataset.n),
      hoy: () => { est.fecha = inicio2027(); },
      irDia: b => { est.fecha = b.dataset.f; est.vista = 'dia'; },
      irMes: b => { est.fecha = b.dataset.f; est.vista = 'mes'; },
      irPestMes: b => { est.fecha = b.dataset.f; if (est.vista === 'anio') est.vista = 'mes'; },
      nuevo: b => { A.editar(null, b.dataset.f ? { fecha: b.dataset.f } : {}); return false; },
      editar: b => { A.editar(b.dataset.id); return false; },
      completar: b => { const ev = db.obtener('eventos', b.dataset.id); const ya = ev.estado === 'completado' || (ev.completadas || []).includes(b.dataset.f); A.completar(ev, b.dataset.f, !ya); },
      reprogramar: b => {
        const ev = db.obtener('eventos', b.dataset.id); const f = b.dataset.f; const serie = ev.repeticion && ev.repeticion !== 'no';
        ui.editar({
          titulo: 'Reprogramar', ancho: 'estrecho', textoGuardar: 'Reprogramar',
          campos: [{ k: 'fecha', l: 'Nueva fecha', t: 'date', req: true, ancho: 'medio' }, { k: 'inicio', l: 'Hora de inicio', t: 'time', ancho: 'medio' }, { k: 'fin', l: 'Hora de finalización', t: 'time', ancho: 'medio' }].concat(serie ? [{ k: 'alcance', l: 'Aplicar a', t: 'select', op: [['una', 'Solo esta vez'], ['serie', 'Toda la serie (cambia el inicio)']], ancho: 'medio' }] : []),
          valores: { fecha: f, inicio: ev.inicio, fin: ev.fin, alcance: 'una' },
          guardar: v => {
            if (serie && v.alcance === 'una') {
              db.actualizar('eventos', ev.id, { excepciones: [...(ev.excepciones || []), f] });
              const copia = Object.assign({}, ev, { fecha: v.fecha, inicio: v.inicio, fin: v.fin, repeticion: 'no', completadas: [], excepciones: [], estado: 'programado', ejemplo: false });
              delete copia.id; db.crear('eventos', copia);
            } else db.actualizar('eventos', ev.id, { fecha: v.fecha, inicio: v.inicio, fin: v.fin, estado: ev.estado === 'cancelado' ? 'programado' : ev.estado });
            est.fecha = v.fecha; return true;
          }
        });
        return false;
      },
      eliminar: async b => {
        const ev = db.obtener('eventos', b.dataset.id);
        if (ev.repeticion && ev.repeticion !== 'no') {
          const m = ui.modal({
            titulo: 'Eliminar evento repetido', ancho: 'estrecho', html: `<p>«${esc(ev.titulo)}» se repite. ¿Qué quieres eliminar?</p>`,
            botones: `<button class="btn btn-sec" data-cerrar>Cancelar</button><span class="flex1"></span><button class="btn btn-sec" data-acc="una">Solo este día</button><button class="btn btn-peligro" data-acc="todo">Toda la serie</button>`,
            acciones: {
              una: (x, e, m) => { db.actualizar('eventos', ev.id, { excepciones: [...(ev.excepciones || []), b.dataset.f] }); m.cerrar(); R.app.refrescar(); },
              todo: (x, e, m) => { db.eliminar('eventos', ev.id); m.cerrar(); R.app.refrescar(); }
            }
          });
          return false;
        }
        if (await ui.confirmar(`Se eliminará «${ev.titulo}».`)) db.eliminar('eventos', ev.id);
      }
    },
    despues: el => R.papel.despues(el),
    cambios: { cat: el => { est.cat = el.value; } },
    buscar: q => R.papel.buscar(q).concat(db.lista('eventos').filter(e => u.contiene(`${e.titulo} ${e.descripcion || ''} ${e.ubicacion || ''} ${e.notas || ''}`, q)).map(e => ({ titulo: e.titulo, sub: `${u.fmtFecha(e.fecha)}${e.inicio ? ' · ' + u.fmtHora(e.inicio) : ''} · ${e.categoria}`, abrir: () => { est.fecha = e.fecha; est.vista = 'dia'; R.app.ir('agenda'); } })))
  };
})();
