/* ==========================================================================
   Salud y bienestar · Mi salud
   Registro de ejercicio, alimentación y bienestar con gráficos semanales y
   mensuales. No da recomendaciones médicas ni impone metas físicas.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const TIPOS = ['Fuerza', 'Caminata', 'Carrera', 'Aire libre', 'Movilidad y estiramiento', 'Clase o baile', 'Descanso activo'];
  const GRUPOS = ['Piernas', 'Glúteos', 'Espalda', 'Pecho', 'Hombros', 'Brazos', 'Abdomen', 'Cuerpo completo', 'Cardio'];
  const MOMENTOS = ['Desayuno', 'Merienda de la mañana', 'Almuerzo', 'Merienda de la tarde', 'Cena', 'Otro'];
  const AZUCAR = { sin: 'Sin azúcar añadida', poca: 'Poca', moderada: 'Moderada', alta: 'Alta' };
  const EMOCIONES = ['Plena', 'Tranquila', 'Agradecida', 'Motivada', 'Cansada', 'Ansiosa', 'Triste', 'Frustrada'];

  const S = R.salud = {};
  S.entrenosDe = f => db.lista('entrenos').filter(e => e.fecha === f);
  S.comidasDe = f => db.lista('comidas').filter(c => c.fecha === f).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  S.bienestarDe = f => db.lista('bienestar').find(b => b.fecha === f) || null;
  S.sumarAgua = (f, n) => {
    const b = S.bienestarDe(f);
    if (b) db.actualizar('bienestar', b.id, { agua: Math.max(0, (b.agua || 0) + n) });
    else if (n > 0) db.crear('bienestar', { fecha: f, agua: n });
  };

  /* ---------- Editor de ejercicios (series, repeticiones, peso) ---------- */
  function filaEj(e = {}) {
    return `<div class="fila ej-fila" style="margin-bottom:6px;flex-wrap:nowrap"><input class="campo" placeholder="Ejercicio" value="${esc(e.nombre || '')}" aria-label="Ejercicio" style="flex:2;min-width:0">
      <input class="campo" type="number" min="0" placeholder="Series" value="${esc(e.series ?? '')}" aria-label="Series" style="flex:1;min-width:0"><input class="campo" type="number" min="0" placeholder="Reps" value="${esc(e.reps ?? '')}" aria-label="Repeticiones" style="flex:1;min-width:0">
      <input class="campo" type="number" min="0" step="any" placeholder="Peso (lb)" value="${esc(e.peso ?? '')}" aria-label="Peso en libras" style="flex:1;min-width:0"><button type="button" class="icono-btn ej-quitar" aria-label="Quitar ejercicio">${ic('cerrar')}</button></div>`;
  }
  function editorEj(lista = [], conRutinas = true) {
    const rutinas = db.lista('rutinas');
    return `<div class="form-campo completo" style="margin-top:14px"><div class="fila entre"><span class="etq">Ejercicios</span>${conRutinas && rutinas.length ? `<select class="campo" id="ej-rutina" style="width:auto"><option value="">Cargar una rutina…</option>${rutinas.map(r => `<option value="${r.id}">${esc(r.nombre)}</option>`).join('')}</select>` : ''}</div>
      <div id="ej-filas">${(lista.length ? lista : [{}]).map(filaEj).join('')}</div><button type="button" class="btn btn-texto btn-peq" id="ej-mas">${ic('mas')}Agregar ejercicio</button></div>`;
  }
  function conectarEj(m) {
    const c = m.capa, filas = c.querySelector('#ej-filas');
    c.querySelector('#ej-mas').onclick = () => filas.insertAdjacentHTML('beforeend', filaEj());
    filas.addEventListener('click', e => { const b = e.target.closest('.ej-quitar'); if (b) b.closest('.ej-fila').remove(); });
    const sel = c.querySelector('#ej-rutina');
    if (sel) sel.onchange = () => { const r = db.obtener('rutinas', sel.value); if (r) filas.innerHTML = (r.ejercicios || []).map(filaEj).join('') || filaEj(); };
  }
  function leerEj(form) {
    return [...form.querySelectorAll('.ej-fila')].map(f => { const [n, s, r, p] = f.querySelectorAll('input'); return { nombre: n.value.trim(), series: s.value === '' ? null : +s.value, reps: r.value === '' ? null : +r.value, peso: p.value === '' ? null : +p.value }; }).filter(e => e.nombre);
  }

  const CAMPOS_EN = [
    { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' },
    { k: 'tipo', l: 'Tipo', t: 'select', op: ui.listaOp(TIPOS), ancho: 'tercio' },
    { k: 'duracion', l: 'Duración (min)', t: 'number', min: 0, req: true, ancho: 'tercio' },
    { k: 'distancia', l: 'Distancia (km)', t: 'number', min: 0, ancho: 'tercio' },
    { k: 'intensidad', l: 'Cómo se sintió', t: 'select', op: [['suave', 'Suave'], ['moderada', 'Moderada'], ['intensa', 'Intensa']], ancho: 'tercio' },
    { k: 'lugar', l: 'Lugar', ancho: 'tercio' },
    { k: 'grupos', l: 'Grupo muscular', t: 'chips', op: ui.listaOp(GRUPOS) },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
  ];
  S.editarEntreno = (id, defaults = {}) => {
    const e = id ? db.obtener('entrenos', id) : null;
    ui.editar({
      titulo: e ? 'Editar entrenamiento' : 'Registrar entrenamiento', ancho: 'ancho', campos: CAMPOS_EN,
      valores: e || Object.assign({ fecha: u.hoy(), tipo: 'Fuerza', intensidad: 'moderada', grupos: [] }, defaults),
      extraHTML: editorEj(e ? e.ejercicios : (defaults.ejercicios || [])), alAbrir: conectarEj,
      guardar: (v, form) => {
        v.ejercicios = leerEj(form);
        if (e) db.actualizar('entrenos', e.id, Object.assign(v, { ejemplo: false }));
        else { const n = db.crear('entrenos', v); pts.otorgar('en:' + n.id, pts.ACCIONES.entreno.p, 'Entrenamiento: ' + v.tipo, 'entreno', v.fecha); }
        return true;
      },
      eliminar: e ? () => { pts.retirar('en:' + e.id); db.eliminar('entrenos', e.id); } : null
    });
  };
  function editarRutina(id) {
    const r = id ? db.obtener('rutinas', id) : null;
    ui.editar({
      titulo: r ? 'Editar rutina' : 'Nueva rutina', campos: [{ k: 'nombre', l: 'Nombre de la rutina', req: true }, { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 2 }],
      valores: r || {}, extraHTML: editorEj(r ? r.ejercicios : [], false), alAbrir: conectarEj,
      guardar: (v, form) => { v.ejercicios = leerEj(form); r ? db.actualizar('rutinas', r.id, v) : db.crear('rutinas', v); return true; },
      eliminar: r ? () => db.eliminar('rutinas', r.id) : null
    });
  }

  const CAMPOS_CO = [
    { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' },
    { k: 'hora', l: 'Hora', t: 'time', ancho: 'tercio' },
    { k: 'momento', l: 'Comida', t: 'select', op: ui.listaOp(MOMENTOS), ancho: 'tercio' },
    { k: 'descripcion', l: '¿Qué comí?', req: true, t: 'textarea', filas: 2 },
    { k: 'azucar', l: 'Azúcar', t: 'select', op: ui.opciones(AZUCAR), ancho: 'medio' },
    { k: 'saludable', l: 'La considero una comida saludable para mí', t: 'check', ancho: 'medio' },
    { k: 'notas', l: 'Notas (cómo me sentí, hambre, antojos)', t: 'textarea', filas: 2 }
  ];
  S.editarComida = id => {
    const c = id ? db.obtener('comidas', id) : null;
    ui.editar({
      titulo: c ? 'Editar comida' : 'Registrar comida', campos: CAMPOS_CO,
      valores: c || { fecha: u.hoy(), hora: u.ahoraHM(), momento: 'Almuerzo', azucar: 'sin', saludable: true },
      guardar: v => {
        let n;
        if (c) { db.actualizar('comidas', c.id, Object.assign(v, { ejemplo: false })); n = c; if (!v.saludable) pts.retirar('co:' + c.id); }
        else n = db.crear('comidas', v);
        const ya = db.lista('xp').filter(x => x.clave.startsWith('co:') && x.fecha === v.fecha).length;
        if (v.saludable && ya < 3) pts.otorgar('co:' + n.id, pts.ACCIONES.comida.p, 'Comida saludable', 'comida', v.fecha);
        return true;
      },
      eliminar: c ? () => { pts.retirar('co:' + c.id); db.eliminar('comidas', c.id); } : null
    });
  };

  const CAMPOS_BI = [
    { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' },
    { k: 'sueno', l: 'Horas de sueño', t: 'number', min: 0, max: 24, paso: 0.5, ancho: 'tercio' },
    { k: 'agua', l: 'Vasos de agua', t: 'number', min: 0, ancho: 'tercio' },
    { k: 'energia', l: 'Nivel de energía (1 a 5)', t: 'range', min: 1, max: 5, def: 3, ancho: 'medio' },
    { k: 'emocion', l: 'Estado emocional', t: 'select', op: ui.listaOp(EMOCIONES), ancho: 'medio' },
    { k: 'descanso', l: 'Me di un momento de descanso', t: 'check', ancho: 'medio' },
    { k: 'autocuidado', l: 'Autocuidado de hoy', ph: 'Ej.: mascarilla, caminar sin teléfono', ancho: 'medio' },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
  ];
  S.editarBienestar = (f = u.hoy()) => {
    const b = S.bienestarDe(f);
    ui.editar({
      titulo: 'Mi bienestar del día', campos: CAMPOS_BI, valores: b || { fecha: f, energia: 3, emocion: 'Tranquila', agua: 0 },
      guardar: v => {
        const otro = S.bienestarDe(v.fecha);
        if (otro && (!b || otro.id !== b.id)) return 'Ya hay un registro para ese día. Ábrelo desde la lista para editarlo.';
        b ? db.actualizar('bienestar', b.id, Object.assign(v, { ejemplo: false })) : db.crear('bienestar', v);
        pts.otorgar('bi:' + v.fecha, pts.ACCIONES.bienestar.p, 'Registro de bienestar', null, v.fecha);
        return true;
      },
      eliminar: b ? () => { pts.retirar('bi:' + b.fecha); db.eliminar('bienestar', b.id); } : null
    });
  };

  /* ---------- Anotar rápido (Fase 2, 2026-12-29): cada toque guarda ---------- */
  S.anotarRapido = () => {
    const st = { fecha: u.hoy(), tipo: (db.lista('entrenos').slice().sort((a, b) => String(b.creado || '').localeCompare(String(a.creado || '')))[0] || {}).tipo || 'Caminata', msg: '' };
    const p = (acc, txt, sel, extra = '') => `<button type="button" class="sl-p ${sel ? 'si' : ''}" data-acc="${acc}" aria-pressed="${!!sel}" ${extra}>${esc(txt)}</button>`;
    const guardarBi = (cambios) => {
      const b = S.bienestarDe(st.fecha);
      b ? db.actualizar('bienestar', b.id, Object.assign(cambios, { ejemplo: false })) : db.crear('bienestar', Object.assign({ fecha: st.fecha, agua: 0 }, cambios));
      pts.otorgar('bi:' + st.fecha, pts.ACCIONES.bienestar.p, 'Registro de bienestar', null, st.fecha);
    };
    const pintar = m => {
      const b = S.bienestarDe(st.fecha) || {}; const en = S.entrenosDe(st.fecha); const min = u.suma(en, e => e.duracion || 0);
      const hoy = u.hoy(), ayer = u.sumarDias(hoy, -1);
      m.cuerpo.innerHTML = `<div class="sl-r">
        <div class="sl-r-fecha">${p('dia', 'Hoy', st.fecha === hoy, `data-f="${hoy}"`)}${p('dia', 'Ayer', st.fecha === ayer, `data-f="${ayer}"`)}</div>
        <section><h4>Agua</h4><div class="sl-r-agua">${ui.btnIc('izq', 'agua', 'Un vaso menos', 'data-n="-1"')}<b>${b.agua || 0}</b><span>${(b.agua || 0) === 1 ? 'vaso' : 'vasos'}</span>${ui.btnIc('mas', 'agua', 'Un vaso más', 'data-n="1"')}</div></section>
        <section><h4>¿Cuántas horas dormiste?</h4><div class="sl-r-ps">${[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(h => p('sueno', nf(h) + ' h', b.sueno != null && +b.sueno === h, `data-v="${h}"`)).join('')}
          <span class="sl-r-otro"><input class="campo" id="r-sueno" inputmode="decimal" placeholder="Otro" aria-label="Otras horas de sueño" value="${b.sueno != null && ![5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].includes(+b.sueno) ? esc(b.sueno) : ''}">${p('suenoOtro', 'Guardar', false)}</span></div></section>
        <section><h4>Energía</h4><div class="sl-r-ps">${[1, 2, 3, 4, 5].map(n => p('energia', String(n), +b.energia === n, `data-v="${n}"`)).join('')}<span class="nota">1 muy baja · 5 muy alta</span></div></section>
        <section><h4>¿Cómo te sientes?</h4><div class="sl-r-ps">${EMOCIONES.map(e => p('emocion', e, b.emocion === e, `data-v="${esc(e)}"`)).join('')}</div></section>
        <section><h4>Me moví</h4><div class="sl-r-ps">${TIPOS.map(t => p('tipo', t, st.tipo === t, `data-v="${esc(t)}"`)).join('')}</div>
          <p class="nota" style="margin:8px 0 6px">Toca los minutos para guardarlo:</p><div class="sl-r-ps">${[10, 15, 20, 30, 45, 60].map(n => p('mover', n + ' min', false, `data-v="${n}"`)).join('')}
          <span class="sl-r-otro"><input class="campo" id="r-min" inputmode="numeric" placeholder="Min" aria-label="Otros minutos"> ${p('moverOtro', 'Guardar', false)}</span></div>
          ${en.length ? `<p class="nota sl-r-hecho">${st.fecha === hoy ? 'Hoy' : 'Ayer'}: ${en.map(e => `${esc(e.tipo)} ${u.num(e.duracion)} min`).join(' · ')} (${u.num(min)} min)</p>` : ''}</section>
        <p class="sl-r-msg" aria-live="polite">${esc(st.msg)}</p></div>`;
    };
    const listo = (m, msg) => { st.msg = msg; pintar(m); R.app.refrescar(); };
    const crearEn = (m, n) => { const e = db.crear('entrenos', { fecha: st.fecha, tipo: st.tipo, duracion: n, intensidad: 'moderada', grupos: [], ejercicios: [] }); pts.otorgar('en:' + e.id, pts.ACCIONES.entreno.p, 'Entrenamiento: ' + st.tipo, 'entreno', st.fecha); listo(m, `Guardado: ${st.tipo}, ${n} min.`); };
    const m = ui.modal({ titulo: 'Anotar rápido', ancho: 'estrecho', html: '',
      botones: `<button type="button" class="btn btn-sec" data-acc="detalle">Más detalles</button><button type="button" class="btn btn-primario" data-cerrar>Listo</button>`,
      acciones: {
        dia: (b, e, m) => { st.fecha = b.dataset.f; st.msg = ''; pintar(m); },
        agua: (b, e, m) => { S.sumarAgua(st.fecha, +b.dataset.n); listo(m, ''); },
        sueno: (b, e, m) => { guardarBi({ sueno: +b.dataset.v }); listo(m, `Guardado: dormiste ${nf(+b.dataset.v)} h.`); },
        suenoOtro: (b, e, m) => { const v = m.cuerpo.querySelector('#r-sueno').value.replace(',', '.').trim(); if (!/^\d{1,2}(\.\d)?$/.test(v) || +v > 24) { st.msg = 'Escribe las horas entre 0 y 24 (por ejemplo 6.5).'; return pintar(m); } guardarBi({ sueno: +v }); listo(m, `Guardado: dormiste ${nf(+v)} h.`); },
        energia: (b, e, m) => { guardarBi({ energia: +b.dataset.v }); listo(m, `Guardado: energía ${b.dataset.v} de 5.`); },
        emocion: (b, e, m) => { guardarBi({ emocion: b.dataset.v }); listo(m, `Guardado: te sientes ${b.dataset.v.toLowerCase()}.`); },
        tipo: (b, e, m) => { st.tipo = b.dataset.v; st.msg = ''; pintar(m); },
        mover: (b, e, m) => crearEn(m, +b.dataset.v),
        moverOtro: (b, e, m) => { const v = m.cuerpo.querySelector('#r-min').value.trim(); if (!/^\d{1,3}$/.test(v) || +v < 1) { st.msg = 'Escribe los minutos (un número entero).'; return pintar(m); } crearEn(m, +v); },
        detalle: (b, e, m) => { m.cerrar(); S.editarBienestar(st.fecha); }
      } });
    pintar(m);
  };

  /* ---------- Plan semanal de ejercicio (Fase 3, 2026-12-29): aparece en la Agenda; sin penalidades ---------- */
  const DIAS_P = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];
  const diasTxt = p => DIAS_P.filter(([n]) => (p.dias || []).map(Number).includes(n)).map(x => x[1]).join(', ');
  S.entrenoDePlan = (planId, f) => db.lista('entrenos').find(e => e.planId === planId && e.fecha === f) || null;
  S.planesEnRango = (desde, hasta) => {
    const out = [];
    db.lista('planesEjercicio').filter(p => p.activo !== false && (p.dias || []).length).forEach(p => {
      const ini = p.desde && p.desde > desde ? p.desde : desde;
      if (ini > hasta) return;
      u.rango(ini, hasta).forEach(f => { if (!(p.dias || []).map(Number).includes(u.diaSemana(f))) return; const e = S.entrenoDePlan(p.id, f); out.push({ plan: p, fecha: f, hecho: !!e, entreno: e }); });
    });
    return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.plan.hora || '99').localeCompare(String(b.plan.hora || '99')));
  };
  S.editarPlan = id => {
    const p = id ? db.obtener('planesEjercicio', id) : null; const rut = db.lista('rutinas');
    ui.editar({
      titulo: p ? 'Editar plan de ejercicio' : 'Nuevo plan de ejercicio',
      campos: [
        { k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: Caminata de la mañana', ancho: 'medio' },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ui.listaOp(TIPOS), ancho: 'medio' },
        { k: 'dias', l: 'Días de la semana', t: 'chips', op: DIAS_P.map(([n, t]) => [String(n), t]) },
        { k: 'duracion', l: 'Minutos', t: 'number', min: 1, req: true, ancho: 'tercio' },
        { k: 'hora', l: 'Hora (opcional)', t: 'time', ancho: 'tercio' },
        { k: 'rutinaId', l: 'Rutina (opcional)', t: 'select', op: [['', 'Sin rutina'], ...rut.map(r => [r.id, r.nombre])], ancho: 'tercio' },
        { k: 'activo', l: 'Plan activo (aparece en la Agenda)', t: 'check' },
        { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
      ],
      valores: p || { tipo: 'Caminata', duracion: 30, dias: [], activo: true },
      guardar: v => {
        v.dias = (v.dias || []).map(String);
        if (!v.dias.length) return 'Elige al menos un día de la semana.';
        if (!(+v.duracion > 0)) return 'Escribe los minutos.';
        if (p) db.actualizar('planesEjercicio', p.id, v); else db.crear('planesEjercicio', Object.assign(v, { desde: u.hoy() }));
        return true;
      },
      eliminar: p ? () => db.eliminar('planesEjercicio', p.id) : null
    });
  };
  S.marcarPlan = (planId, f, duracion) => {
    const p = db.obtener('planesEjercicio', planId); if (!p || S.entrenoDePlan(planId, f)) return null;
    const r = p.rutinaId ? db.obtener('rutinas', p.rutinaId) : null;
    const e = db.crear('entrenos', { fecha: f, tipo: p.tipo || 'Caminata', duracion: +duracion || +p.duracion, intensidad: 'moderada', grupos: [], ejercicios: r ? (r.ejercicios || []).map(x => Object.assign({}, x)) : [], planId, notas: p.nombre });
    pts.otorgar('en:' + e.id, pts.ACCIONES.entreno.p, 'Entrenamiento: ' + (p.tipo || ''), 'entreno', f);
    return e;
  };
  S.abrirPlanDia = (planId, f) => {
    const p = db.obtener('planesEjercicio', planId); if (!p) { ui.toast('Ese plan de ejercicio ya no existe.', 'aviso'); return; }
    const e = S.entrenoDePlan(planId, f); const r = p.rutinaId ? db.obtener('rutinas', p.rutinaId) : null;
    const det = `<p class="nota" style="margin:0 0 10px">${esc(u.fmtFecha(f))}${p.hora ? ' · ' + esc(u.fmtHora(p.hora)) : ''} · ${esc(p.tipo || '')} · ${u.num(p.duracion)} min${r ? ' · rutina ' + esc(r.nombre) : ''}</p>${p.notas ? `<p class="nota"><i>${esc(p.notas)}</i></p>` : ''}`;
    if (e) {
      ui.modal({ titulo: p.nombre, ancho: 'estrecho', html: det + `<p class="sl-pl-ok">${ic('check')} Hecho: ${esc(e.tipo)}, ${u.num(e.duracion)} min.</p>`,
        botones: `<button type="button" class="btn btn-texto peligro" data-acc="quitar">Quitar el registro</button><span class="flex1"></span><button type="button" class="btn btn-sec" data-acc="ver">Ver en Salud</button><button type="button" class="btn btn-primario" data-cerrar>Listo</button>`,
        acciones: {
          quitar: async (b, ev, m) => { if (!(await ui.confirmar('Se quitará el entrenamiento registrado para este día.'))) return; pts.retirar('en:' + e.id); db.eliminar('entrenos', e.id); m.cerrar(); R.app.refrescar(); },
          ver: (b, ev, m) => { m.cerrar(); est.vista = 'ejercicio'; R.app.ir('salud'); }
        } });
      return;
    }
    ui.modal({ titulo: p.nombre, ancho: 'estrecho', html: det + `<label class="etq" for="pl-min">Minutos que hiciste</label><input class="campo" id="pl-min" inputmode="numeric" value="${esc(p.duracion)}"><p class="error-form" id="pl-err" aria-live="polite"></p><p class="nota">Si hoy no se pudo, no pasa nada: el plan sigue para los próximos días.</p>`,
      botones: `<button type="button" class="btn btn-texto" data-acc="editar">Editar plan</button><span class="flex1"></span><button type="button" class="btn btn-sec" data-cerrar>Hoy no</button><button type="button" class="btn btn-primario" data-acc="hecho">Lo hice</button>`,
      acciones: {
        hecho: (b, ev, m) => { const v = m.cuerpo.querySelector('#pl-min').value.trim(); if (!/^\d{1,3}$/.test(v) || +v < 1) { m.cuerpo.querySelector('#pl-err').textContent = 'Escribe los minutos (un número entero).'; return; } S.marcarPlan(planId, f, +v); m.cerrar(); ui.toast(`Registrado: ${p.nombre}, ${v} min.`, 'ok'); R.app.refrescar(); },
        editar: (b, ev, m) => { m.cerrar(); S.editarPlan(planId); }
      } });
  };
  function cajaPlan() {
    const planes = db.lista('planesEjercicio'); const hoy = u.hoy(); const l0 = u.lunes(hoy); const sem = u.rango(l0, u.sumarDias(l0, 6));
    const occ = S.planesEnRango(sem[0], sem[6]);
    const lista = planes.length ? `<ul class="sl-planes">${planes.map(p => { const o = occ.filter(x => x.plan.id === p.id);
      return `<li class="${p.activo === false ? 'pausa' : ''}"><div><b>${esc(p.nombre)}</b><small>${esc(diasTxt(p) || 'sin días')} · ${u.num(p.duracion)} min${p.hora ? ' · ' + esc(u.fmtHora(p.hora)) : ''}${p.activo === false ? ' · en pausa' : ''}</small></div>
        <span class="sl-pl-sem" aria-label="Esta semana: ${o.filter(x => x.hecho).length} de ${o.length}">${o.map(x => `<button type="button" class="${x.hecho ? 'si' : x.fecha < hoy ? 'paso' : ''}" data-acc="abrirPlan" data-id="${p.id}" data-f="${x.fecha}" title="${esc(u.fmtFecha(x.fecha, 'corta'))}${x.hecho ? ' · hecho' : ''}">${esc(u.DIAS_C[u.diaSemana(x.fecha)].slice(0, 2))}</button>`).join('')}</span>
        ${ui.btnIc('editar', 'editarPlan', 'Editar plan', `data-id="${p.id}"`)}</li>`; }).join('')}</ul>`
      : '<p class="nota">Elige qué días quieres moverte (por ejemplo, caminar lunes, miércoles y viernes). Aparecerá en tu Agenda y en Inicio para marcarlo como hecho.</p>';
    return `<section class="fn-caja" style="margin-bottom:16px"><div class="fila entre"><h3>Mi plan semanal</h3>${ui.btn('Nuevo plan', 'nuevoPlan', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>${lista}</section>`;
  }

  /* ---------- Citas y medicamentos (Fase 4, 2026-12-29): solo registra lo que indica tu médico ---------- */
  const TIPOS_CITA = ['Consulta', 'Chequeo', 'Estudio o laboratorio', 'Odontología', 'Terapia', 'Vacuna', 'Otra'];
  const ESTADOS_CITA = { pendiente: 'Pendiente', hecha: 'Fui', cancelada: 'Cancelada' };
  const AVISO_MED = 'Escribe solo lo que te indicó tu médico. Esta app no da consejos médicos ni revisa dosis; los avisos se ven solo mientras la app está abierta.';
  S.tituloCita = c => `${c.tipo || 'Cita'}${c.especialidad ? ' · ' + c.especialidad : c.medico ? ' · ' + c.medico : ''}`;
  S.citasEnRango = (desde, hasta) => db.lista('citasMedicas').filter(c => c.fecha >= desde && c.fecha <= hasta && c.estado !== 'cancelada');
  S.editarCita = (id, def = {}) => {
    const c = id ? db.obtener('citasMedicas', id) : null;
    ui.editar({
      titulo: c ? 'Cita médica' : 'Nueva cita médica',
      campos: [
        { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' }, { k: 'hora', l: 'Hora', t: 'time', ancho: 'tercio' },
        { k: 'tipo', l: 'Tipo', t: 'select', op: ui.listaOp(TIPOS_CITA), ancho: 'tercio' },
        { k: 'medico', l: 'Médico o profesional', ancho: 'medio' }, { k: 'especialidad', l: 'Especialidad', ph: 'Ej.: Ginecología', ancho: 'medio' },
        { k: 'lugar', l: 'Lugar', ancho: 'medio' }, { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS_CITA), ancho: 'medio' },
        { k: 'motivo', l: 'Motivo o qué preguntar', t: 'textarea', filas: 2 },
        { k: 'notas', l: 'Notas después de la cita (lo que te indicaron)', t: 'textarea', filas: 2 }
      ],
      valores: c || Object.assign({ fecha: u.hoy(), tipo: 'Consulta', estado: 'pendiente' }, def),
      guardar: v => { c ? db.actualizar('citasMedicas', c.id, v) : db.crear('citasMedicas', v); return true; },
      eliminar: c ? () => db.eliminar('citasMedicas', c.id) : null
    });
  };
  const leerHoras = t => String(t || '').split(/[,;\s]+/).filter(Boolean).map(h => { const m = h.match(/^(\d{1,2}):?(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : null; });
  S.medsDelDia = f => db.lista('medicamentos').filter(m => m.activo !== false && (!m.desde || m.desde <= f) && (!m.hasta || m.hasta >= f))
    .flatMap(m => ((m.horas || []).length ? m.horas : ['']).map(h => ({ m, hora: h, tomada: (m.tomas || []).includes(`${f}|${h}`) })))
    .sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99') || a.m.nombre.localeCompare(b.m.nombre));
  S.marcarToma = (id, f, h) => { const m = db.obtener('medicamentos', id); if (!m) return; const k = `${f}|${h}`; const t = m.tomas || []; db.actualizar('medicamentos', id, { tomas: t.includes(k) ? t.filter(x => x !== k) : [...t, k] }); };
  S.editarMed = id => {
    const m = id ? db.obtener('medicamentos', id) : null;
    ui.editar({
      titulo: m ? 'Medicamento' : 'Nuevo medicamento',
      campos: [
        { k: 'nombre', l: 'Nombre', req: true, ancho: 'medio' }, { k: 'recetadoPor', l: 'Indicado por', ph: 'Nombre del médico', ancho: 'medio' },
        { k: 'indicacion', l: 'Cómo te lo indicó tu médico', t: 'textarea', filas: 2, ph: 'Ej.: 1 tableta con el desayuno' },
        { k: 'horasTxt', l: 'Horas (opcional)', ph: 'Ej.: 08:00, 20:00', ancho: 'tercio', ayuda: 'Separa varias horas con comas.' },
        { k: 'desde', l: 'Desde', t: 'date', ancho: 'tercio' }, { k: 'hasta', l: 'Hasta (opcional)', t: 'date', ancho: 'tercio' },
        { k: 'activo', l: 'Lo estoy tomando ahora', t: 'check' },
        { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
      ],
      valores: m ? Object.assign({}, m, { horasTxt: (m.horas || []).join(', ') }) : { desde: u.hoy(), activo: true },
      extraHTML: `<p class="nota sl-aviso-med">${esc(AVISO_MED)}</p>`,
      guardar: v => {
        const hs = leerHoras(v.horasTxt); if (hs.includes(null)) return 'Escribe las horas así: 08:00, 20:00.';
        if (v.hasta && v.desde && v.hasta < v.desde) return 'La fecha «hasta» no puede ser antes de «desde».';
        v.horas = [...new Set(hs)].sort(); delete v.horasTxt;
        m ? db.actualizar('medicamentos', m.id, v) : db.crear('medicamentos', Object.assign(v, { tomas: [] }));
        return true;
      },
      eliminar: m ? () => db.eliminar('medicamentos', m.id) : null
    });
  };
  function listaTomas(f) {
    const l = S.medsDelDia(f);
    return l.length ? `<ul class="sl-tomas">${l.map(x => `<li class="${x.tomada ? 'si' : ''}">${ui.check(x.tomada, 'toma', `data-id="${x.m.id}" data-f="${f}" data-h="${x.hora}"`, x.tomada ? 'Marcar como no tomada' : 'Marcar como tomada')}<span><b>${esc(x.m.nombre)}</b><small>${esc([x.hora ? u.fmtHora(x.hora) : '', x.m.indicacion].filter(Boolean).join(' · '))}</small></span></li>`).join('')}</ul>` : '';
  }
  function vCitas() {
    const hoy = u.hoy(); const citas = db.lista('citasMedicas').slice().sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    const prox = citas.filter(c => c.fecha >= hoy && c.estado !== 'cancelada' && c.estado !== 'hecha'), pas = citas.filter(c => !prox.includes(c)).reverse();
    const filaC = c => `<li><button type="button" data-acc="cita" data-id="${c.id}"><span class="sl-c-f"><b>${u.fecha(c.fecha).getDate()}</b><small>${esc(u.MESES[u.fecha(c.fecha).getMonth()].slice(0, 3))}</small></span><span><b>${esc(S.tituloCita(c))}</b><small>${[c.hora ? u.fmtHora(c.hora) : '', c.medico, c.lugar].filter(Boolean).map(esc).join(' · ')}${c.fecha < hoy && c.estado === 'pendiente' ? ' · <i>¿fuiste? márcala</i>' : ''}</small></span><em class="sl-c-e ${c.estado}">${esc(ESTADOS_CITA[c.estado] || '')}</em></button></li>`;
    const meds = db.lista('medicamentos').slice().sort((a, b) => (b.activo !== false) - (a.activo !== false) || a.nombre.localeCompare(b.nombre));
    const pc = prox[0]; const tomasH = S.medsDelDia(hoy); const tomadas = tomasH.filter(x => x.tomada).length; const activos = meds.filter(m => m.activo !== false).length;
    const frC = pc ? `Tu próxima cita es <b>${esc(S.tituloCita(pc))}</b>, ${pc.fecha === hoy ? '<b>hoy</b>' : `el <b>${esc(u.DIAS[u.fecha(pc.fecha).getDay()])} ${u.fecha(pc.fecha).getDate()} de ${esc(u.MESES[u.fecha(pc.fecha).getMonth()])}</b>`}${pc.hora ? ` a las ${esc(u.fmtHora(pc.hora))}` : ''}.` : 'No tienes citas próximas anotadas.';
    return portada({ et: 'Citas y medicamentos', frase: frC.replace(/\.\.$/, '.'),
      cifras: [
        { n: pc ? u.fecha(pc.fecha).getDate() : '—', u: pc ? ' ' + esc(u.MESES[u.fecha(pc.fecha).getMonth()].slice(0, 3)) : '', viz: '', pie: pc ? 'próxima cita' : 'sin citas próximas' },
        { n: prox.length, viz: '', pie: prox.length === 1 ? 'cita próxima' : 'citas próximas' },
        { n: activos, viz: '', pie: activos === 1 ? 'medicamento activo' : 'medicamentos activos' },
        { n: tomasH.length ? tomadas : '—', u: tomasH.length ? ` / ${tomasH.length}` : '', viz: tomasH.length ? blq(tomadas, tomasH.length, '#C9A96E') : '', pie: tomasH.length ? 'tomas de hoy' : 'sin tomas hoy' }
      ],
      acc: b1('Nueva cita', 'nuevaCita') + b2('Nuevo medicamento', 'nuevoMed') }) + `<p class="nota sl-aviso-med">${ic('corazon')}${esc(AVISO_MED)}</p>
      <div class="fn-rej">
        <section class="fn-caja"><div class="fila entre"><h3>Próximas citas</h3>${ui.btn('Nueva cita', 'nuevaCita', { clase: 'btn-primario btn-peq', icono: 'mas' })}</div>
          ${prox.length ? `<ul class="sl-citas">${prox.map(filaC).join('')}</ul>` : '<p class="nota">No tienes citas próximas. Cuando agendes una, aparecerá aquí y en tu Agenda.</p>'}
          ${pas.length ? `<details class="sl-pas"><summary>Citas anteriores (${pas.length})</summary><ul class="sl-citas">${pas.map(filaC).join('')}</ul></details>` : ''}</section>
        <section class="fn-caja"><div class="fila entre"><h3>Medicamentos de hoy</h3>${ui.btn('Nuevo medicamento', 'nuevoMed', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>
          ${listaTomas(hoy) || '<p class="nota">No hay medicamentos para hoy.</p>'}
          ${meds.length ? `<h4 class="sl-sub">Mis medicamentos</h4><ul class="sl-meds">${meds.map(m => `<li class="${m.activo === false ? 'pausa' : ''}"><span><b>${esc(m.nombre)}</b><small>${esc([(m.horas || []).map(h => u.fmtHora(h)).join(', '), m.recetadoPor ? 'indicado por ' + m.recetadoPor : '', m.activo === false ? 'ya no lo tomo' : m.hasta ? 'hasta ' + u.fmtFecha(m.hasta, 'corta') : ''].filter(Boolean).join(' · '))}</small></span>${ui.btnIc('editar', 'med', 'Editar medicamento', `data-id="${m.id}"`)}</li>`).join('')}</ul>` : ''}</section>
      </div>`;
  }

  const est = { vista: 'hoy', periodo: 7 };

  function itemEntreno(e) {
    return `<div class="item"><span class="kpi-ic">${ic('salud')}</span><div class="item-cuerpo"><div class="item-titulo">${esc(e.tipo)} · ${u.num(e.duracion)} min${ui.ejemplo(e)}</div>
      <div class="item-meta"><span>${esc(u.fmtFecha(e.fecha))}</span>${e.distancia ? `<span>${u.num(e.distancia, 2)} km</span>` : ''}${(e.grupos || []).length ? `<span>${esc(e.grupos.join(', '))}</span>` : ''}${e.intensidad ? `<span>${esc(e.intensidad)}</span>` : ''}</div>
      ${(e.ejercicios || []).length ? `<p class="nota" style="margin-top:4px">${e.ejercicios.map(x => `${esc(x.nombre)}${x.series ? ` ${x.series}×${x.reps ?? '—'}` : ''}${x.peso ? ` · ${u.num(x.peso, 1)} lb` : ''}`).join(' · ')}</p>` : ''}${e.notas ? `<p class="nota"><i>${esc(e.notas)}</i></p>` : ''}</div>
      <div class="item-acc">${ui.btnIc('editar', 'editarEn', 'Editar', `data-id="${e.id}"`)}</div></div>`;
  }
  function itemComida(c) {
    return `<div class="item"><span class="kpi-ic">${ic('comida')}</span><div class="item-cuerpo"><div class="item-titulo">${esc(c.momento)}${c.hora ? ` · ${esc(u.fmtHora(c.hora))}` : ''}${ui.ejemplo(c)}</div>
      <p>${esc(c.descripcion)}</p><div class="item-meta"><span>${esc(u.fmtFecha(c.fecha))}</span><span class="chip ${c.azucar === 'alta' ? 'chip-aviso' : 'chip-gris'}">Azúcar: ${esc(AZUCAR[c.azucar] || '—')}</span>${c.saludable ? '<span class="chip chip-ok">Saludable</span>' : ''}</div>${c.notas ? `<p class="nota"><i>${esc(c.notas)}</i></p>` : ''}</div>
      <div class="item-acc">${ui.btnIc('editar', 'editarCo', 'Editar', `data-id="${c.id}"`)}</div></div>`;
  }

  /* ---------- Estilo sobrio (Fase 1, 2026-12-29): columnas finas por día ---------- */
  const nf = (n, d = 1) => u.num(Math.round(n * 10 ** d) / 10 ** d, d);
  function columnas(dias, vals, { color = '#7A2E3A', max, fmt = v => u.num(v), etq, valores = true } = {}) {
    const tope = max || Math.max(1, ...vals.filter(v => v != null));
    return `<div class="sl-col" style="grid-template-columns:repeat(${dias.length},minmax(0,1fr))" role="img" aria-label="${esc(dias.map((f, i) => `${u.fmtFecha(f, 'corta')}: ${vals[i] == null ? 'sin dato' : fmt(vals[i])}`).join('; '))}">${dias.map((f, i) => { const v = vals[i];
      return `<div title="${esc(u.fmtFecha(f, 'corta'))}: ${esc(v == null ? 'sin dato' : fmt(v))}">${valores ? `<b>${v == null || v === 0 ? '' : esc(fmt(v))}</b>` : ''}<span class="sl-col-b">${v ? `<i style="height:${Math.max(3, v / tope * 100)}%;background:${color}"></i>` : ''}</span><small>${esc(etq ? etq(f, i) : '')}</small></div>`; }).join('')}</div>`;
  }
  function frasDia(min, agua, sueno) {
    const p = [];
    if (min > 0) p.push(`te moviste <b>${u.num(min)} minutos</b>`);
    if (agua > 0) p.push(`tomaste <b>${agua} ${agua === 1 ? 'vaso' : 'vasos'} de agua</b>`);
    if (sueno != null) p.push(`dormiste <b>${nf(sueno)} h</b>`);
    if (!p.length) return 'Todavía no registras nada hoy. Cada pequeño cuidado cuenta.';
    return 'Hoy ' + (p.length > 1 ? p.slice(0, -1).join(', ') + ' y ' + p[p.length - 1] : p[0]) + '.';
  }
  /* ---------- Mi día: portada de revista + cuaderno de la semana (2026-12-29) ---------- */
  const tinte = (hex, t) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(.18, Math.min(1, t)).toFixed(2)})`; };
  function cuadernoSemana(dias, hoy) {
    const filas = [
      ['Agua', '#C9A96E', d => { const b = S.bienestarDe(d); return b && b.agua ? b.agua : null; }, v => `${v} ${v === 1 ? 'vaso' : 'vasos'}`, v => String(v)],
      ['Sueño', '#5E3A4E', d => { const b = S.bienestarDe(d); return b && b.sueno != null ? +b.sueno : null; }, v => `${nf(v)} h de sueño`, v => nf(v)],
      ['Movimiento', '#6B7144', d => { const m = u.suma(S.entrenosDe(d), e => e.duracion || 0); return m || null; }, v => `${u.num(v)} min de movimiento`, v => u.num(v)],
      ['Ánimo', '#B9827F', d => { const b = S.bienestarDe(d); return b && (b.energia || b.emocion) ? (b.energia ? +b.energia : 3) : null; }, (v, d) => { const b = S.bienestarDe(d); return [b.emocion, b.energia ? `energía ${b.energia} de 5` : ''].filter(Boolean).join(', '); }, (v, d) => { const b = S.bienestarDe(d); return b.energia ? String(b.energia) : '·'; }]
    ];
    const cab = dias.map(d => { const fd = u.fecha(d); return `<span class="sl-cu-dia ${d === hoy ? 'hoy' : ''}">${esc(u.DIAS_C[fd.getDay()])}<b>${fd.getDate()}</b></span>`; }).join('');
    const cuerpo = filas.map(([nom, col, val, txt, cor]) => { const vs = dias.map(val); const tope = nom === 'Sueño' ? 9 : nom === 'Ánimo' ? 5 : Math.max(1, ...vs.filter(v => v != null));
      return `<span class="sl-cu-et"><i style="background:${col}"></i>${nom}</span>${dias.map((d, k) => { const v = vs[k]; const t = v == null ? '' : txt(v, d);
        return `<button type="button" class="sl-cu-c ${v == null ? 'vacio' : ''}" data-acc="bienestar" data-f="${d}" style="${v == null ? '' : `background:${tinte(col, v / tope)};color:${v / tope > .7 ? '#fff' : '#34332F'}`}" aria-label="${esc(u.fmtFecha(d, 'corta'))}, ${esc(nom)}: ${esc(t || 'sin anotar')}" title="${esc(t || 'Sin anotar')}">${v == null ? '' : esc(cor(v, d))}</button>`; }).join('')}`; }).join('');
    return `<section class="fn-caja sl-cuaderno"><div class="fila entre"><h3>Mi semana <i>en salud</i></h3><span class="nota">Toca un cuadro para ver o anotar ese día</span></div>
      <div class="sl-cu" role="group" aria-label="Cuaderno de bienestar de los últimos 7 días"><span></span>${cab}${cuerpo}</div></section>`;
  }
  function tarjetasHoy(f) {
    const t = [];
    S.planesEnRango(f, f).forEach(x => t.push({ h: x.plan.hora || '', col: '#6B7144', tit: x.plan.nombre, sub: `${u.num(x.plan.duracion)} min · ${x.hecho ? 'hecho' : 'ejercicio de hoy'}`, hecho: x.hecho, attrs: `data-acc="abrirPlan" data-id="${x.plan.id}" data-f="${f}"` }));
    S.citasEnRango(f, f).forEach(c => t.push({ h: c.hora || '', col: '#7A2E3A', tit: S.tituloCita(c), sub: [c.lugar, c.estado === 'hecha' ? 'fui' : 'cita'].filter(Boolean).join(' · '), hecho: c.estado === 'hecha', attrs: `data-acc="cita" data-id="${c.id}"` }));
    S.medsDelDia(f).forEach(x => t.push({ h: x.hora, col: '#C9A96E', tit: x.m.nombre, sub: x.tomada ? 'tomado' : 'por tomar · toca para marcar', hecho: x.tomada, attrs: `data-acc="toma" data-id="${x.m.id}" data-f="${f}" data-h="${x.hora}" aria-pressed="${x.tomada}"` }));
    t.sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
    if (!t.length) return `<div class="sl-hoy-vacio"><span>Hoy no tienes ejercicio, citas ni medicamentos programados.</span>${ui.btn('Plan de ejercicio', 'nuevoPlan', { clase: 'btn-texto btn-peq' })}${ui.btn('Cita o medicamento', 'vista', { clase: 'btn-texto btn-peq', attrs: 'data-v="citas"' })}</div>`;
    return `<div class="sl-tarj">${t.map(x => `<button type="button" class="${x.hecho ? 'si' : ''}" style="--tc:${x.col}" ${x.attrs}><small>${x.h ? esc(u.fmtHora(x.h)) : 'Hoy'}</small><b>${esc(x.tit)}</b><span>${x.hecho ? ic('check') : ''}${esc(x.sub)}</span></button>`).join('')}</div>`;
  }
  /* ---------- Portada de revista reutilizable para todas las pestañas (2026-12-29) ---------- */
  const blq = (k, tot, col) => `<span class="sl-rv-bl" style="--bc:${col}" aria-hidden="true">${Array.from({ length: tot }, (x, i) => `<i class="${i < k ? 'si' : ''}"></i>`).join('')}</span>`;
  const barra = (pct, col = '#B9827F') => `<span class="sl-rv-barra" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></span>`;
  function portada({ et, frase, cifras, acc = '' }) {
    return `<section class="sl-revista"><p class="sl-rv-et">${esc(et)}</p><p class="sl-rv-frase">${frase}</p>
      <div class="sl-rv-cif">${cifras.map(c => `<div><span class="sl-rv-n ${c.txt ? 'sl-rv-emo' : ''}">${c.n}${c.u ? `<small>${c.u}</small>` : ''}</span>${c.viz || ''}<small class="sl-rv-pie">${c.pie}</small></div>`).join('')}</div>
      ${acc ? `<div class="sl-rv-acc">${acc}</div>` : ''}</section>`;
  }
  const b1 = (t, a, ic2 = 'mas', attrs = '') => ui.btn(t, a, { clase: 'btn-peq sl-rv-b1', icono: ic2, attrs });
  const b2 = (t, a, attrs = '') => ui.btn(t, a, { clase: 'btn-peq sl-rv-b2', attrs });
  const ultimos7 = () => u.rango(u.sumarDias(u.hoy(), -6), u.hoy());
  const promedio = l => { const v = l.filter(x => x != null); return v.length ? u.suma(v) / v.length : null; };
  const masFrecuente = l => { const g = Object.entries(u.agrupar(l.filter(Boolean), x => x)).sort((a, b) => b[1].length - a[1].length); return g.length ? g[0][0] : null; };

  function vHoy() {
    const f = u.hoy(); const b = S.bienestarDe(f); const en = S.entrenosDe(f); const co = S.comidasDe(f);
    const min = u.suma(en, e => e.duracion || 0), agua = b ? b.agua || 0 : 0, sueno = b && b.sueno != null ? b.sueno : null;
    const ener = b && b.energia ? +b.energia : 0;
    const vasos = agua ? `<span class="sl-rv-bl" aria-hidden="true">${Array.from({ length: Math.min(agua, 16) }, () => '<i class="si"></i>').join('')}</span>` : '<span class="sl-rv-bl vacio" aria-hidden="true"><i></i></span>';
    const dias = u.rango(u.sumarDias(f, -6), f);
    const fd = u.fecha(f);
    return `<section class="sl-revista">
        <p class="sl-rv-et">${esc(u.DIAS[fd.getDay()])} ${fd.getDate()} de ${esc(u.MESES[fd.getMonth()])}</p>
        <p class="sl-rv-frase">${frasDia(min, agua, sueno)}</p>
        <div class="sl-rv-cif">
          <div><span class="sl-rv-n">${agua}</span>${vasos}<small class="sl-rv-pie"><span class="sl-agua">${ui.btnIc('izq', 'agua', 'Un vaso menos', 'data-n="-1"')}${agua === 1 ? 'vaso' : 'vasos'} de agua${ui.btnIc('mas', 'agua', 'Un vaso más', 'data-n="1"')}</span></small></div>
          <div><span class="sl-rv-n">${sueno != null ? nf(sueno) : '—'}<small>${sueno != null ? ' h' : ''}</small></span><span class="sl-rv-barra" aria-hidden="true"><i style="width:${sueno != null ? Math.min(100, sueno / 12 * 100) : 0}%"></i></span><small class="sl-rv-pie">de sueño</small></div>
          <div><span class="sl-rv-n">${ener || '—'}<small>${ener ? ' / 5' : ''}</small></span>${blq(ener, 5, '#F7F5F0')}<small class="sl-rv-pie">energía</small></div>
          <div><span class="sl-rv-n sl-rv-emo">${esc(b && b.emocion || '—')}</span><small class="sl-rv-pie">cómo me siento</small></div>
        </div>
        ${b && b.autocuidado ? `<p class="sl-rv-nota">Autocuidado: ${esc(b.autocuidado)}</p>` : ''}
        <div class="sl-rv-acc">${ui.btn('Anotar rápido', 'rapido', { clase: 'btn-peq sl-rv-b1', icono: 'mas' })}${ui.btn(b && (b.emocion || b.sueno != null) ? 'Editar mi bienestar' : 'Registrar mi bienestar', 'bienestar', { clase: 'btn-peq sl-rv-b2' })}</div>
      </section>
      ${tarjetasHoy(f)}
      ${cuadernoSemana(dias, f)}
      <div class="fn-rej">
        <section class="fn-caja"><div class="fila entre"><h3>Movimiento de hoy</h3>${ui.btn('Registrar', 'entreno', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>${en.length ? `<div class="lista">${en.map(itemEntreno).join('')}</div>` : '<p class="nota">Sin entrenamiento hoy. Una caminata corta también cuenta.</p>'}</section>
        <section class="fn-caja"><div class="fila entre"><h3>Comidas de hoy</h3>${ui.btn('Registrar', 'comida', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>${co.length ? `<div class="lista">${co.map(itemComida).join('')}</div>` : '<p class="nota">Aún no registras comidas hoy.</p>'}</section>
      </div>
      <p class="nota sl-amable">${ic('corazon')}Aquí no hay metas obligatorias ni comparaciones. Cada pequeño cuidado cuenta, y los días de descanso también son salud.</p>`;
  }
  function vEjercicio() {
    const l = db.lista('entrenos').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    const rut = db.lista('rutinas'); const dias = ultimos7(); const hoy = u.hoy();
    const mins = dias.map(d => u.suma(S.entrenosDe(d), e => e.duracion || 0)); const tot = u.suma(mins); const conMov = mins.filter(m => m > 0).length;
    const lun = u.lunes(hoy); const pl = S.planesEnRango(lun, u.sumarDias(lun, 6)); const plH = pl.filter(x => x.hecho).length;
    const mes = l.filter(e => e.fecha.slice(0, 7) === hoy.slice(0, 7));
    const frase = tot ? `En los últimos 7 días te moviste <b>${u.num(tot)} minutos</b> en <b>${conMov} ${conMov === 1 ? 'día' : 'días'}</b>.` : 'En los últimos 7 días no hay movimiento anotado. Una caminata corta también cuenta.';
    return portada({ et: 'Ejercicio · últimos 7 días', frase,
      cifras: [
        { n: u.num(tot), u: ' min', viz: blq(conMov, 7, '#C9A96E'), pie: 'de movimiento' },
        { n: conMov, u: ' / 7', viz: blq(conMov, 7, '#F7F5F0'), pie: 'días con movimiento' },
        { n: pl.length ? plH : '—', u: pl.length ? ` / ${pl.length}` : '', viz: pl.length ? blq(plH, pl.length, '#B9827F') : '', pie: pl.length ? 'de tu plan esta semana' : 'sin plan semanal' },
        { n: mes.length, viz: '', pie: `${mes.length === 1 ? 'entrenamiento' : 'entrenamientos'} en ${esc(u.MESES[+hoy.slice(5, 7) - 1])}` }
      ],
      acc: b1('Registrar entrenamiento', 'entreno') + b2('Nuevo plan', 'nuevoPlan') }) + cajaPlan() + `<div class="fn-rej sl-rej-2a1">
      <section class="fn-caja"><div class="fila entre"><h3>Entrenamientos</h3>${ui.btn('Registrar', 'entreno', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>${l.length ? `<div class="lista">${l.slice(0, 60).map(itemEntreno).join('')}</div>` : '<p class="nota">Sin entrenamientos registrados.</p>'}</section>
      <section class="fn-caja"><div class="fila entre"><h3>Mis rutinas</h3>${ui.btn('Nueva', 'rutina', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>${rut.length ? `<div class="lista">${rut.map(r => `<div class="item"><div class="item-cuerpo"><div class="item-titulo">${esc(r.nombre)}${ui.ejemplo(r)}</div><p class="nota">${(r.ejercicios || []).map(x => esc(x.nombre)).join(' · ')}</p></div><div class="item-acc">${ui.btnIc('salud', 'usarRutina', 'Registrar entrenamiento con esta rutina', `data-id="${r.id}"`)}${ui.btnIc('editar', 'rutina', 'Editar', `data-id="${r.id}"`)}</div></div>`).join('')}</div>` : '<p class="nota">Guarda tus rutinas para registrarlas en un clic.</p>'}</section></div>`;
  }
  function vAlimentacion() {
    const g = u.agrupar(db.lista('comidas').slice().sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || ''))), c => c.fecha);
    const dias = Object.keys(g).slice(0, 21); const d7 = ultimos7();
    const sem = d7.flatMap(d => S.comidasDe(d)); const hoyC = S.comidasDe(u.hoy());
    const sal = sem.filter(c => c.saludable).length, alta = sem.filter(c => c.azucar === 'alta').length; const conReg = d7.filter(d => S.comidasDe(d).length).length;
    const frase = sem.length ? `En los últimos 7 días anotaste <b>${sem.length} ${sem.length === 1 ? 'comida' : 'comidas'}</b>${sal ? `, <b>${sal} ${sal === 1 ? 'saludable' : 'saludables'}</b>` : ''}.` : 'En los últimos 7 días no hay comidas anotadas. Anotar sin juzgar también es cuidarte.';
    return portada({ et: 'Alimentación · últimos 7 días', frase,
      cifras: [
        { n: hoyC.length, viz: blq(Math.min(hoyC.length, 8), Math.max(hoyC.length, 1), '#C9A96E'), pie: hoyC.length === 1 ? 'comida hoy' : 'comidas hoy' },
        { n: conReg, u: ' / 7', viz: blq(conReg, 7, '#F7F5F0'), pie: 'días con registro' },
        { n: sal, viz: sem.length ? barra(sal / sem.length * 100, '#A9B07E') : '', pie: 'saludables' },
        { n: alta, viz: sem.length ? barra(alta / sem.length * 100) : '', pie: 'con azúcar alta' }
      ],
      acc: b1('Registrar comida', 'comida') })
      + (dias.length ? `<div class="sl-dias">${dias.map(f => `<section class="fn-caja"><p class="sl-dia-cab">${esc(u.fmtFecha(f, 'dia'))}<small>${g[f].length} ${g[f].length === 1 ? 'comida' : 'comidas'}</small></p><div class="lista">${g[f].map(itemComida).join('')}</div></section>`).join('')}</div>` : '<section class="fn-caja"><p class="nota">Sin comidas registradas.</p></section>');
  }
  function vBienestar() {
    const l = db.lista('bienestar').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    const d7 = ultimos7(); const bi = d7.map(d => S.bienestarDe(d));
    const pS = promedio(bi.map(b => b && b.sueno != null ? +b.sueno : null)), pA = promedio(bi.map(b => b && b.agua ? +b.agua : null)), pE = promedio(bi.map(b => b && b.energia ? +b.energia : null));
    const emo = masFrecuente(bi.map(b => b && b.emocion));
    const p = []; if (pS != null) p.push(`dormiste <b>${nf(pS)} h</b> de promedio`); if (emo) p.push(`te sentiste más <b>${esc(emo)}</b>`);
    const frase = p.length ? 'En los últimos 7 días ' + p.join(' y ') + '.' : 'En los últimos 7 días no hay bienestar anotado. Empieza con cómo te sientes hoy.';
    return portada({ et: 'Bienestar · últimos 7 días', frase,
      cifras: [
        { n: pS != null ? nf(pS) : '—', u: pS != null ? ' h' : '', viz: barra(pS != null ? pS / 12 * 100 : 0), pie: 'sueño promedio' },
        { n: pA != null ? nf(pA) : '—', viz: blq(pA != null ? Math.round(pA) : 0, Math.max(1, Math.round(pA || 0)), '#C9A96E'), pie: 'vasos de agua al día' },
        { n: pE != null ? nf(pE) : '—', u: pE != null ? ' / 5' : '', viz: blq(pE != null ? Math.round(pE) : 0, 5, '#F7F5F0'), pie: 'energía promedio' },
        { n: esc(emo || '—'), txt: true, pie: 'cómo me sentí más' }
      ],
      acc: b1('Registrar hoy', 'bienestar') + b2('Anotar rápido', 'rapido') })
      + cuadernoSemana(d7, u.hoy())
      + `<section class="fn-caja"><h3>Mi bienestar día a día</h3>${l.length ? `<div class="tabla-caja"><table class="tabla"><thead><tr><th>Fecha</th><th class="num">Sueño</th><th class="num">Agua</th><th class="num">Energía</th><th>Emoción</th><th>Autocuidado</th><th></th></tr></thead><tbody>
      ${l.map(b => `<tr><td data-l="Fecha">${esc(u.fmtFecha(b.fecha))}${ui.ejemplo(b)}</td><td class="num" data-l="Sueño">${b.sueno != null ? u.num(b.sueno, 1) + ' h' : '—'}</td><td class="num" data-l="Agua">${b.agua ?? '—'}</td><td class="num" data-l="Energía">${b.energia ?? '—'}</td><td data-l="Emoción">${esc(b.emocion || '—')}</td><td data-l="Autocuidado">${esc(b.autocuidado || '')}${b.descanso ? ' <span class="chip chip-ok">Descanso</span>' : ''}</td><td class="td-acc">${ui.btnIc('editar', 'bienestar', 'Editar', `data-f="${b.fecha}"`)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="nota">Sin registros todavía.</p>'}</section>`;
  }
  function vEvolucion() {
    const n = est.periodo; const dias = u.rango(u.sumarDias(u.hoy(), -(n - 1)), u.hoy());
    const cada = n <= 7 ? 1 : 5; const etq = (f, i) => n <= 7 ? u.DIAS_C[u.diaSemana(f)] : (i % cada === 0 || i === n - 1 ? String(u.fecha(f).getDate()) : '');
    const bi = dias.map(f => S.bienestarDe(f));
    const min = dias.map(f => u.suma(S.entrenosDe(f), e => e.duracion || 0));
    const sueno = bi.map(b => b && b.sueno != null ? +b.sueno : null);
    const agua = bi.map(b => b ? b.agua || 0 : 0);
    const energia = bi.map(b => b && b.energia ? +b.energia : null);
    const azucar = dias.map(f => S.comidasDe(f).filter(c => c.azucar === 'moderada' || c.azucar === 'alta').length);
    const emociones = Object.entries(u.agrupar(bi.filter(b => b && b.emocion), b => b.emocion)).map(([k, l]) => [k, l.length]).sort((a, b) => b[1] - a[1]);
    const prom = l => { const v = l.filter(x => x != null); return v.length ? u.suma(v) / v.length : null; };
    const val = n <= 7;
    const caja = (t, cifra, sub, graf) => `<section class="fn-caja"><h3>${t}</h3><p class="sl-cifra">${cifra}<small>${sub}</small></p>${graf}</section>`;
    const pS = prom(sueno), pE = prom(energia), pA = prom(bi.map(b => b && b.agua != null ? b.agua : null));
    const maxE = emociones.length ? emociones[0][1] : 0;
    const conMovE = min.filter(m => m > 0).length; const emoE = emociones.length ? emociones[0][0] : null;
    const frE = u.suma(min) || pS != null || emoE ? `En ${n === 7 ? 'esta semana' : 'estos 30 días'} sumaste <b>${u.num(u.suma(min))} minutos</b> de movimiento${pS != null ? `, dormiste <b>${nf(pS)} h</b> de promedio` : ''}${emoE ? ` y te sentiste más <b>${esc(emoE)}</b>` : ''}.` : `Todavía no hay datos en ${n === 7 ? 'esta semana' : 'estos 30 días'}. Lo que anotes aparecerá aquí.`;
    return portada({ et: `Mi evolución · ${n === 7 ? 'últimos 7 días' : 'últimos 30 días'}`, frase: frE,
      cifras: [
        { n: u.num(u.suma(min)), u: ' min', viz: barra(conMovE / n * 100, '#C9A96E'), pie: `${conMovE} ${conMovE === 1 ? 'día' : 'días'} con movimiento` },
        { n: pS != null ? nf(pS) : '—', u: pS != null ? ' h' : '', viz: barra(pS != null ? pS / 12 * 100 : 0), pie: 'sueño promedio' },
        { n: pA != null ? nf(pA) : '—', viz: '', pie: 'vasos de agua al día' },
        { n: pE != null ? nf(pE) : '—', u: pE != null ? ' / 5' : '', viz: blq(pE != null ? Math.round(pE) : 0, 5, '#F7F5F0'), pie: 'energía promedio' }
      ] }) + `<div class="fila entre" style="margin-bottom:14px"><div class="segmento"><button type="button" class="${n === 7 ? 'activo' : ''}" data-acc="periodo" data-v="7">Semana</button><button type="button" class="${n === 30 ? 'activo' : ''}" data-acc="periodo" data-v="30">Mes</button></div><span class="nota">Información para observarte con calma, no para compararte.</span></div>
      <div class="fn-rej sl-evo">
        ${caja('Minutos de actividad', `<b>${u.num(u.suma(min))}</b>`, ` min · ${dias.filter((f, i) => min[i] > 0).length} día(s) con movimiento`, columnas(dias, min, { color: '#7A2E3A', fmt: v => u.num(v) + ' min', etq, valores: val }))}
        ${caja('Horas de sueño', `<b>${pS != null ? nf(pS) : '—'}</b>`, pS != null ? ' h de promedio' : ' sin registros', columnas(dias, sueno, { color: '#5E3A4E', max: 12, fmt: v => nf(v) + ' h', etq, valores: val }))}
        ${caja('Vasos de agua', `<b>${pA != null ? nf(pA) : '—'}</b>`, pA != null ? ' vasos de promedio' : ' sin registros', columnas(dias, agua, { color: '#6B7144', fmt: v => u.num(v), etq, valores: val }))}
        ${caja('Energía (1 a 5)', `<b>${pE != null ? nf(pE) : '—'}</b>`, pE != null ? ' de promedio' : ' sin registros', columnas(dias, energia, { color: '#C9A96E', max: 5, fmt: v => v + ' / 5', etq, valores: val }))}
        ${caja('Comidas con azúcar moderada o alta', `<b>${u.num(u.suma(azucar))}</b>`, ' en el período', columnas(dias, azucar, { color: '#B9827F', fmt: v => u.num(v), etq, valores: val }))}
        <section class="fn-caja"><h3>Cómo me he sentido</h3>${emociones.length ? `<ul class="sl-emos">${emociones.map(([k, v]) => `<li><span>${esc(k)}</span><div class="fn-ba-b"><span style="width:${v / maxE * 100}%;background:#5E3A4E"></span></div><b>${v} ${v === 1 ? 'día' : 'días'}</b></li>`).join('')}</ul>` : '<p class="nota">Todavía no registras cómo te sientes en este período.</p>'}</section>
      </div>`;
  }

  R.mod.salud = {
    render(el) {
      el.innerHTML = ui.cabecera('Mi salud', 'Ejercicio, alimentación y bienestar, registrados con amabilidad.', ui.btn('Registrar comida', 'comida', { icono: 'comida' }) + ui.btn('Registrar entrenamiento', 'entreno', { icono: 'mas' }) + ui.btn('Anotar rápido', 'rapido', { clase: 'btn-primario', icono: 'mas' }), 'Salud y bienestar')
        + ui.pestanas([['hoy', 'Hoy'], ['ejercicio', 'Ejercicio'], ['alimentacion', 'Alimentación'], ['bienestar', 'Bienestar'], ['citas', 'Citas y medicamentos'], ['evolucion', 'Evolución']], est.vista, 'vista')
        + ({ hoy: vHoy, ejercicio: vEjercicio, alimentacion: vAlimentacion, bienestar: vBienestar, citas: vCitas, evolucion: vEvolucion }[est.vista])();
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      rapido: () => { S.anotarRapido(); return false; },
      nuevoPlan: () => { S.editarPlan(); return false; },
      nuevaCita: () => { S.editarCita(); return false; },
      cita: b => { S.editarCita(b.dataset.id); return false; },
      nuevoMed: () => { S.editarMed(); return false; },
      med: b => { S.editarMed(b.dataset.id); return false; },
      toma: b => { S.marcarToma(b.dataset.id, b.dataset.f, b.dataset.h); },
      editarPlan: b => { S.editarPlan(b.dataset.id); return false; },
      abrirPlan: b => { S.abrirPlanDia(b.dataset.id, b.dataset.f); return false; },
      periodo: b => { est.periodo = +b.dataset.v; },
      entreno: () => { S.editarEntreno(); return false; },
      editarEn: b => { S.editarEntreno(b.dataset.id); return false; },
      comida: () => { S.editarComida(); return false; },
      editarCo: b => { S.editarComida(b.dataset.id); return false; },
      bienestar: b => { S.editarBienestar(b.dataset.f || u.hoy()); return false; },
      agua: b => { S.sumarAgua(u.hoy(), +b.dataset.n); },
      rutina: b => { editarRutina(b.dataset.id); return false; },
      usarRutina: b => { const r = db.obtener('rutinas', b.dataset.id); S.editarEntreno(null, { tipo: 'Fuerza', ejercicios: r.ejercicios }); return false; }
    },
    buscar: q => [
      ...db.lista('entrenos').filter(e => u.contiene(`${e.tipo} ${e.notas || ''} ${(e.ejercicios || []).map(x => x.nombre).join(' ')}`, q)).map(e => ({ titulo: `${e.tipo} · ${e.duracion} min`, sub: u.fmtFecha(e.fecha), abrir: () => { R.app.ir('salud'); S.editarEntreno(e.id); } })),
      ...db.lista('comidas').filter(c => u.contiene(`${c.descripcion} ${c.notas || ''}`, q)).map(c => ({ titulo: c.descripcion, sub: `${c.momento} · ${u.fmtFecha(c.fecha)}`, abrir: () => { R.app.ir('salud'); S.editarComida(c.id); } }))
    ]
  };
})();
