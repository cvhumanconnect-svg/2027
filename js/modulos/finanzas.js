/* ==========================================================================
   Finanzas · Mis finanzas
   Tres libros totalmente separados: personal, familiar y HumanConnect.
   Cada registro pertenece a un solo libro y los saldos nunca se mezclan.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const LIBROS = { personal: 'Personal', familiar: 'Familiar', humanconnect: 'HumanConnect' };
  const CAT_ING = ['Salario', 'Honorarios', 'Clientes HumanConnect', 'Ventas', 'Comisiones', 'Regalos', 'Reembolsos', 'Otros ingresos'];
  const CAT_GAS = ['Vivienda', 'Servicios', 'Alimentación', 'Transporte', 'Salud', 'Educación', 'Iglesia y donaciones', 'Cuidado personal', 'Ropa', 'Hogar', 'Ocio', 'Restaurantes y cafés', 'Suscripciones', 'Deudas', 'Impuestos', 'Herramientas de trabajo', 'Marketing y publicidad', 'Regalos', 'Imprevistos', 'Otros gastos'];
  const CLASES = { fijo: 'Fijo', variable: 'Variable', hormiga: 'Hormiga' };

  const F = R.finanzas = { LIBROS, CAT_GAS };   // CAT_GAS: lo usa Actividades para registrar su costo (2026-12-29)
  const libro = () => db.ajustes().finanzaActiva || 'personal';
  F.movs = (lib, mes) => db.lista('movimientos').filter(m => m.libro === lib && (!mes || u.mes(m.fecha) === mes));
  F.totales = (lib, mes) => { const l = F.movs(lib, mes); const ing = u.suma(l.filter(m => m.tipo === 'ingreso'), m => m.monto); const gas = u.suma(l.filter(m => m.tipo === 'gasto'), m => m.monto); return { ing, gas, bal: u.r2(ing - gas) }; };
  F.saldoAhorro = a => u.r2((a.movimientos || []).reduce((s, x) => s + (x.tipo === 'retiro' ? -x.monto : x.monto), 0));
  F.ahorrado = lib => u.suma(db.lista('ahorros').filter(a => a.libro === lib), F.saldoAhorro);
  F.saldoDeuda = d => u.r2(Math.max(0, (d.montoInicial || 0) - (d.pagos || []).reduce((s, p) => s + p.monto, 0)));
  F.presupuesto = (lib, mes) => db.lista('presupuestos').filter(p => p.libro === lib && p.mes === mes);
  /** Categorías cuyo gasto superó o está por superar lo presupuestado. */
  F.alertas = (lib, mes) => F.presupuesto(lib, mes).map(p => {
    const g = u.suma(F.movs(lib, mes).filter(m => m.tipo === 'gasto' && m.categoria === p.categoria), m => m.monto);
    return { p, gastado: g, pct: p.monto > 0 ? Math.round(g / p.monto * 100) : 0 };
  }).filter(x => x.pct >= 85).sort((a, b) => b.pct - a.pct);

  /* ---------- Formularios ---------- */
  const camposMov = tipo => [
    { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' },
    { k: 'monto', l: 'Monto (RD$)', t: 'dinero', req: true, ancho: 'tercio' },
    { k: 'libro', l: 'Libro', t: 'select', op: ui.opciones(LIBROS), ancho: 'tercio', ayuda: 'Personal, familiar y HumanConnect nunca se mezclan.' },
    { k: 'descripcion', l: 'Descripción', req: true, ancho: 'medio' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(tipo === 'ingreso' ? CAT_ING : CAT_GAS), ancho: 'medio' },
    ...(tipo === 'gasto' ? [{ k: 'clase', l: 'Tipo de gasto', t: 'select', op: ui.opciones(CLASES), ancho: 'medio', ayuda: 'Hormiga: pequeños gastos que se acumulan sin notarlo.' }] : []),
    { k: 'metodo', l: 'Forma de pago', t: 'select', op: ui.listaOp(['Efectivo', 'Tarjeta de débito', 'Tarjeta de crédito', 'Transferencia', 'Otro']), ancho: 'medio' },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }
  ];
  F.editarMov = (id, defaults = {}) => {
    const m = id ? db.obtener('movimientos', id) : null; const tipo = m ? m.tipo : defaults.tipo || 'gasto';
    ui.editar({
      titulo: m ? `Editar ${tipo}` : tipo === 'ingreso' ? 'Registrar ingreso' : 'Registrar gasto', campos: camposMov(tipo),
      valores: m || Object.assign({ fecha: u.hoy(), libro: libro(), categoria: tipo === 'ingreso' ? CAT_ING[0] : 'Alimentación', clase: 'variable', metodo: 'Tarjeta de débito' }, defaults),
      guardar: v => {
        if (!(v.monto > 0)) return 'El monto debe ser mayor que cero.';
        if (m) db.actualizar('movimientos', m.id, Object.assign(v, { ejemplo: false }));
        else {
          db.crear('movimientos', Object.assign(v, { tipo }));
          if (tipo === 'gasto') { const a = F.alertas(v.libro, u.mes(v.fecha)).find(x => x.p.categoria === v.categoria); if (a) ui.toast(`${v.categoria}: llevas ${a.pct} % del presupuesto del mes.`, a.pct >= 100 ? 'error' : 'aviso', 5000); }
        }
        return true;
      },
      eliminar: m ? () => db.eliminar('movimientos', m.id) : null
    });
  };

  R.crud.def('presupuestos', {
    nombre: 'sobre', nuevo: 'Nuevo sobre',
    campos: () => [{ k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(CAT_GAS), ancho: 'medio' }, { k: 'monto', l: 'Cuánto pones en este sobre (RD$)', t: 'dinero', req: true, ancho: 'medio' }, { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }],
    columnas: [{ k: 'categoria', l: 'Categoría' }],
    validar: (v, r) => { const mes = r ? r.mes : est.mes; if (db.lista('presupuestos').some(p => p.libro === (r ? r.libro : libro()) && p.mes === mes && p.categoria === v.categoria && (!r || p.id !== r.id))) return 'Esa categoría ya tiene presupuesto este mes.'; if (!(v.monto > 0)) return 'El monto debe ser mayor que cero.'; },
    alCrear: n => db.actualizar('presupuestos', n.id, { libro: libro(), mes: est.mes })
  });

  function editarAhorro(id) {
    const a = id ? db.obtener('ahorros', id) : null;
    ui.editar({
      titulo: a ? 'Editar meta de ahorro' : 'Nueva meta de ahorro',
      campos: [{ k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: Fondo de emergencia' }, { k: 'objetivo', l: 'Meta (RD$)', t: 'dinero', req: true, ancho: 'medio' }, { k: 'fechaLimite', l: 'Fecha límite', t: 'date', ancho: 'medio' },
        { k: 'libro', l: 'Libro', t: 'select', op: ui.opciones(LIBROS), ancho: 'medio' }, { k: 'metaId', l: 'Meta relacionada', t: 'select', op: () => [['', '— Ninguna —'], ...R.metas.opciones()], ancho: 'medio' }, { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }],
      valores: a || { libro: libro() },
      guardar: v => { if (!(v.objetivo > 0)) return 'La meta debe ser mayor que cero.'; a ? db.actualizar('ahorros', a.id, Object.assign(v, { ejemplo: false })) : db.crear('ahorros', Object.assign(v, { movimientos: [] })); return true; },
      eliminar: a ? () => db.eliminar('ahorros', a.id) : null
    });
  }
  function movAhorro(id, tipo) {
    const a = db.obtener('ahorros', id); const saldo = F.saldoAhorro(a);
    ui.editar({
      titulo: tipo === 'retiro' ? `Retirar de «${a.nombre}»` : `Aportar a «${a.nombre}»`, ancho: 'estrecho',
      campos: [{ k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'medio' }, { k: 'monto', l: 'Monto (RD$)', t: 'dinero', req: true, ancho: 'medio' }, { k: 'motivo', l: tipo === 'retiro' ? 'Motivo del retiro' : 'Nota', req: tipo === 'retiro', t: 'textarea', filas: 2, ayuda: tipo === 'retiro' ? 'Obligatorio: así sabrás para qué usaste tu ahorro.' : '' }],
      valores: { fecha: u.hoy() },
      guardar: v => {
        if (!(v.monto > 0)) return 'El monto debe ser mayor que cero.';
        if (tipo === 'retiro' && v.monto > saldo) return `No puedes retirar más de lo ahorrado (${u.mon(saldo)}).`;
        const mv = Object.assign({ id: u.id(), tipo }, v); a.movimientos = [...(a.movimientos || []), mv];
        db.actualizar('ahorros', a.id, { movimientos: a.movimientos });
        if (tipo === 'aporte') pts.otorgar(`ah:${a.id}:${mv.id}`, pts.ACCIONES.finanzas.p, 'Aporte al ahorro: ' + a.nombre, 'finanzas', v.fecha);
        if (tipo === 'aporte' && F.saldoAhorro(a) >= a.objetivo) ui.celebrar(`¡Lograste tu meta «${a.nombre}»!`);
        return true;
      }
    });
  }
  function editarDeuda(id) {
    const d = id ? db.obtener('deudas', id) : null;
    ui.editar({
      titulo: d ? 'Editar deuda' : 'Nueva deuda',
      campos: [{ k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: Tarjeta de crédito' }, { k: 'acreedor', l: 'Acreedor', ancho: 'medio' }, { k: 'libro', l: 'Libro', t: 'select', op: ui.opciones(LIBROS), ancho: 'medio' },
        { k: 'montoInicial', l: 'Monto total (RD$)', t: 'dinero', req: true, ancho: 'tercio' }, { k: 'cuota', l: 'Cuota (RD$)', t: 'dinero', ancho: 'tercio' }, { k: 'diaPago', l: 'Día de pago', t: 'number', min: 1, max: 31, ancho: 'tercio' },
        { k: 'tasa', l: 'Tasa de interés anual (%) según tu contrato', t: 'number', min: 0, ancho: 'medio', ayuda: 'Solo informativa: la app no calcula intereses.' }, { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }],
      valores: d || { libro: libro() },
      guardar: v => { if (!(v.montoInicial > 0)) return 'El monto debe ser mayor que cero.'; d ? db.actualizar('deudas', d.id, Object.assign(v, { ejemplo: false })) : db.crear('deudas', Object.assign(v, { pagos: [] })); return true; },
      eliminar: d ? () => db.eliminar('deudas', d.id) : null
    });
  }
  function pagarDeuda(id) {
    const d = db.obtener('deudas', id); const saldo = F.saldoDeuda(d);
    ui.editar({
      titulo: `Pago a «${d.nombre}»`, ancho: 'estrecho',
      campos: [{ k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'medio' }, { k: 'monto', l: 'Monto (RD$)', t: 'dinero', req: true, ancho: 'medio' }, { k: 'gasto', l: 'Registrarlo también como gasto del mes', t: 'check' }, { k: 'nota', l: 'Nota', t: 'textarea', filas: 2 }],
      valores: { fecha: u.hoy(), monto: Math.min(d.cuota || saldo, saldo), gasto: true },
      guardar: v => {
        if (!(v.monto > 0)) return 'El monto debe ser mayor que cero.';
        if (v.monto > saldo) return `El pago supera el saldo pendiente (${u.mon(saldo)}).`;
        const p = { id: u.id(), fecha: v.fecha, monto: v.monto, nota: v.nota };
        db.actualizar('deudas', d.id, { pagos: [...(d.pagos || []), p] });
        if (v.gasto) db.crear('movimientos', { libro: d.libro, tipo: 'gasto', fecha: v.fecha, monto: v.monto, descripcion: 'Pago: ' + d.nombre, categoria: 'Deudas', clase: 'fijo', metodo: 'Transferencia', notas: v.nota, deudaId: d.id });
        pts.otorgar(`dp:${d.id}:${p.id}`, pts.ACCIONES.finanzas.p, 'Pago de deuda: ' + d.nombre, 'finanzas', v.fecha);
        if (F.saldoDeuda(db.obtener('deudas', d.id)) === 0) ui.celebrar(`¡Saldaste «${d.nombre}»!`);
        return true;
      }
    });
  }

  /* ---------- Vistas ---------- */
  const est = { vista: 'resumen', mes: u.mes(u.hoy()), anio: u.hoy().slice(0, 4), tipo: '', cat: '', clase: '' };
  const selMes = () => `<div class="fila">${ui.btnIc('izq', 'mes', 'Mes anterior', 'data-n="-1"')}<b style="min-width:140px;text-align:center">${esc(u.fmtMes(est.mes))}</b>${ui.btnIc('der', 'mes', 'Mes siguiente', 'data-n="1"')}</div>`;

  /* ---------- Anotar en 2 toques (Fase 2, 2026-12-29) ---------- */
  const METODOS = ['Efectivo', 'Tarjeta de débito', 'Tarjeta de crédito', 'Transferencia', 'Otro'];
  F.anotarRapido = (tipoIni = 'gasto') => {
    const st = { tipo: tipoIni, libro: libro(), hormiga: false };
    const usados = (lib, tipo) => { const desde = u.sumarDias(u.hoy(), -120); const n = {}; db.lista('movimientos').filter(m => m.libro === lib && m.tipo === tipo && m.fecha >= desde).forEach(m => { n[m.categoria] = (n[m.categoria] || 0) + 1; }); return n; };
    const cuerpo = () => {
      const base = st.tipo === 'ingreso' ? CAT_ING : CAT_GAS; const n = usados(st.libro, st.tipo);
      const cats = base.slice().sort((a, b) => (n[b] || 0) - (n[a] || 0) || base.indexOf(a) - base.indexOf(b));
      return `<div class="fn-r">
        <div class="segmento fn-r-tipo" role="group" aria-label="Tipo">${[['gasto', 'Gasto'], ['ingreso', 'Ingreso']].map(([k, t]) => `<button type="button" class="${st.tipo === k ? 'activo' : ''}" data-acc="rTipo" data-v="${k}" aria-pressed="${st.tipo === k}">${t}</button>`).join('')}</div>
        <label class="fn-r-monto"><span>RD$</span><input id="fn-r-monto" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0" aria-label="Monto en RD$"></label>
        <input id="fn-r-desc" class="campo fn-r-desc" placeholder="¿Qué fue? (opcional)" aria-label="Descripción (opcional)" maxlength="120">
        <p class="fn-r-lib">Se anota hoy en ${Object.entries(LIBROS).map(([k, t]) => `<button type="button" class="${st.libro === k ? 'activo' : ''}" data-acc="rLib" data-v="${k}" aria-pressed="${st.libro === k}">${esc(t)}</button>`).join('')}</p>
        ${st.tipo === 'gasto' ? `<label class="fn-r-hor"><input type="checkbox" id="fn-r-hor" ${st.hormiga ? 'checked' : ''}> Es un gasto hormiga (algo pequeño que se repite)</label>` : ''}
        <p class="fn-r-ayuda">Toca la categoría y queda anotado:</p>
        <div class="fn-r-cats">${cats.map(c => `<button type="button" data-acc="rCat" data-c="${esc(c)}">${F.iluCat(c)}<span>${esc(c)}</span></button>`).join('')}</div>
        <p class="fn-r-error" id="fn-r-err" role="alert" hidden></p>
      </div>`;
    };
    const leer = mm => ({ monto: Number((mm.cuerpo.querySelector('#fn-r-monto') || {}).value || 0), desc: ((mm.cuerpo.querySelector('#fn-r-desc') || {}).value || '').trim(), hor: !!(mm.cuerpo.querySelector('#fn-r-hor') || {}).checked });
    const pintar = mm => { const v = leer(mm); st.hormiga = v.hor; mm.cuerpo.innerHTML = cuerpo(); const mi = mm.cuerpo.querySelector('#fn-r-monto'); if (v.monto) mi.value = v.monto; mm.cuerpo.querySelector('#fn-r-desc').value = v.desc; mi.focus(); };
    const m = ui.modal({
      titulo: 'Anotar', ancho: 'estrecho', html: cuerpo(),
      botones: `<button type="button" class="btn btn-texto" data-acc="rMas">Agregar más detalles</button><button type="button" class="btn" data-cerrar>Cerrar</button>`,
      acciones: {
        rTipo: (b, e, mm) => { st.tipo = b.dataset.v; pintar(mm); },
        rLib: (b, e, mm) => { st.libro = b.dataset.v; pintar(mm); },
        rCat: (b, e, mm) => {
          const v = leer(mm); const err = mm.cuerpo.querySelector('#fn-r-err');
          if (!(v.monto > 0)) { err.textContent = 'Primero escribe el monto.'; err.hidden = false; mm.cuerpo.querySelector('#fn-r-monto').focus(); return; }
          if (!/^\d+([.,]\d{1,2})?$/.test(String((mm.cuerpo.querySelector('#fn-r-monto') || {}).value || '').trim())) { err.textContent = 'El monto puede tener hasta 2 decimales.'; err.hidden = false; return; }
          const c = b.dataset.c; const fecha = u.hoy();
          db.crear('movimientos', Object.assign({ libro: st.libro, tipo: st.tipo, fecha, monto: v.monto, descripcion: v.desc || c, categoria: c }, st.tipo === 'gasto' ? { clase: v.hor ? 'hormiga' : 'variable' } : {}));
          mm.cerrar(); R.app.refrescar();
          const a = st.tipo === 'gasto' ? F.alertas(st.libro, u.mes(fecha)).find(x => x.p.categoria === c) : null;
          if (a) ui.toast(`Anotado. ${c}: llevas ${a.pct} % del presupuesto del mes.`, a.pct >= 100 ? 'error' : 'aviso', 5000);
          else ui.toast(`Anotado: ${u.mon(v.monto, 0)} en ${c}${st.libro !== libro() ? ' (' + LIBROS[st.libro] + ')' : ''}.`);
        },
        rMas: (b, e, mm) => { const v = leer(mm); mm.cerrar(); F.editarMov(null, Object.assign({ tipo: st.tipo, libro: st.libro, fecha: u.hoy() }, v.monto > 0 ? { monto: v.monto } : {}, v.desc ? { descripcion: v.desc } : {}, st.tipo === 'gasto' ? { clase: v.hor ? 'hormiga' : 'variable' } : {})); }
      }
    });
    m.cuerpo.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'fn-r-monto') { e.preventDefault(); const d = m.cuerpo.querySelector('#fn-r-desc'); if (d) d.focus(); } });
    setTimeout(() => { const i = m.cuerpo.querySelector('#fn-r-monto'); if (i) i.focus(); }, 60);
  };

  /* ---------- Gastos fijos del mes (Fase 2) ---------- */
  F.venceEn = (f, mes) => { const ult = +u.finMes(mes + '-01').slice(8); return `${mes}-${String(Math.min(Math.max(1, +f.dia || 1), ult)).padStart(2, '0')}`; };
  F.fijosMes = (lib, mes) => db.lista('fijos').filter(f => f.libro === lib && f.activo !== false && (!f.creado || u.mes(f.creado.slice(0, 10)) <= mes))
    .map(f => ({ f, vence: F.venceEn(f, mes), pago: db.lista('movimientos').find(m => m.fijoId === f.id && u.mes(m.fecha) === mes) || null }))
    .sort((a, b) => a.vence.localeCompare(b.vence) || a.f.nombre.localeCompare(b.f.nombre));
  function editarFijo(id) {
    const f = id ? db.obtener('fijos', id) : null;
    ui.editar({
      titulo: f ? 'Editar gasto fijo' : 'Nuevo gasto fijo',
      campos: [{ k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: Internet', ancho: 'medio' }, { k: 'monto', l: 'Monto de cada mes (RD$)', t: 'dinero', req: true, ancho: 'medio', ayuda: 'Si un mes cambia (como la luz), lo corriges al marcarlo pagado.' },
        { k: 'dia', l: 'Día del mes en que se paga', t: 'number', min: 1, max: 31, req: true, ancho: 'tercio', ayuda: 'Si el mes tiene menos días, se toma el último.' }, { k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(CAT_GAS), ancho: 'tercio' }, { k: 'libro', l: 'Libro', t: 'select', op: ui.opciones(LIBROS), ancho: 'tercio' },
        { k: 'metodo', l: 'Forma de pago', t: 'select', op: [['', '— Sin indicar —'], ...ui.listaOp(METODOS)], ancho: 'medio' }, { k: 'activo', l: 'Activo: aparece cada mes', t: 'check', ancho: 'medio' }, { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }],
      valores: f || { libro: libro(), categoria: 'Servicios', activo: true },
      guardar: v => {
        if (!(v.monto > 0)) return 'El monto debe ser mayor que cero.';
        if (!(v.dia >= 1 && v.dia <= 31 && Number.isInteger(v.dia))) return 'El día debe ser un número del 1 al 31.';
        f ? db.actualizar('fijos', f.id, v) : db.crear('fijos', v); return true;
      },
      eliminar: f ? () => db.eliminar('fijos', f.id) : null
    });
  }
  function pagarFijo(id, mes) {
    const f = db.obtener('fijos', id); if (!f) return;
    if (db.lista('movimientos').some(m => m.fijoId === f.id && u.mes(m.fecha) === mes)) { ui.toast('Ese gasto ya está marcado como pagado este mes.', 'aviso'); return; }
    const fecha = mes === u.mes(u.hoy()) ? u.hoy() : F.venceEn(f, mes);
    db.crear('movimientos', { libro: f.libro, tipo: 'gasto', fecha, monto: f.monto, descripcion: f.nombre, categoria: f.categoria || 'Servicios', clase: 'fijo', metodo: f.metodo || '', notas: '', fijoId: f.id });
    ui.toast(`${f.nombre}: pagado. Si el monto fue distinto, tócalo para corregirlo.`, 'ok', 4500);
  }
  function cajaFijos() {
    const lib = libro(); const l = F.fijosMes(lib, est.mes); const hoy = u.hoy();
    if (!db.lista('fijos').some(f => f.libro === lib)) return `<section class="fn-caja fn-fijos fn-fijos-vacio">${R.ilu('casa', 'sin-borde')}<div><h3>Mis gastos fijos</h3><p class="nota">Anota una sola vez lo que pagas cada mes (alquiler, internet, luz…). Cada mes aparecerán aquí para marcarlos con «Ya lo pagué».</p></div>${ui.btn('Agregar gasto fijo', 'nuevoFijo', { icono: 'mas' })}</section>`;
    if (!l.length) return `<section class="fn-caja fn-fijos"><div class="fila entre"><h3>Gastos fijos del mes</h3>${ui.btn('Administrar', 'vista', { clase: 'btn-texto btn-peq', attrs: 'data-v="fijos"' })}</div><p class="nota">No hay gastos fijos activos para este mes.</p></section>`;
    const pag = l.filter(x => x.pago); const falta = u.suma(l.filter(x => !x.pago), x => x.f.monto);
    return `<section class="fn-caja fn-fijos"><div class="fila entre"><h3>Gastos fijos del mes</h3><button type="button" class="btn btn-texto btn-peq" data-acc="vista" data-v="fijos">Administrar${ic('der')}</button></div>
      <p class="fn-fijos-av"><b>${pag.length} de ${l.length}</b> pagados${falta > 0 ? ` · faltan <b>${monB(falta)}</b>` : ' · ¡todo al día!'}</p>
      <div class="fn-uso-b"><span style="width:${Math.round(pag.length / l.length * 100)}%"></span></div>
      <ul class="fn-fl">${l.map(x => { const d = +x.vence.slice(8); const pasado = !x.pago && x.vence < hoy;
        return `<li class="${x.pago ? 'pagado' : ''}">${F.iluCat(x.f.categoria)}<span><b>${esc(x.f.nombre)}</b><small class="${pasado ? 'vencio' : ''}">${x.pago ? `Pagado el ${esc(u.fmtFecha(x.pago.fecha, 'corta'))}` : pasado ? `Venció el ${d}` : `Vence el ${d}`}</small></span>
          <em>${monB(x.pago ? x.pago.monto : x.f.monto)}</em>${x.pago ? `<button type="button" class="fn-fl-ok" data-acc="editarMov" data-id="${x.pago.id}" aria-label="Pagado: ver o corregir">${ic('check')}</button>` : `<button type="button" class="btn btn-peq" data-acc="pagarFijo" data-id="${x.f.id}">Ya lo pagué</button>`}</li>`; }).join('')}</ul></section>`;
  }
  function vFijos() {
    const l = db.lista('fijos').filter(f => f.libro === libro()).sort((a, b) => (a.activo === false) - (b.activo === false) || (+a.dia || 0) - (+b.dia || 0));
    const tot = u.suma(l.filter(f => f.activo !== false), f => f.monto);
    return `<div class="tabla-herr"><h3>Mis gastos fijos · ${esc(LIBROS[libro()])}</h3>${ui.btn('Nuevo gasto fijo', 'nuevoFijo', { clase: 'btn-primario', icono: 'mas' })}</div>
      <p class="nota" style="margin:-4px 0 14px">Lo que pagas cada mes. En el Resumen aparecen para marcarlos con «Ya lo pagué»; eso crea el gasto del mes (tipo fijo) sin escribirlo otra vez.</p>
      ${l.length ? `<p class="fn-fijos-av" style="margin-bottom:12px">Suman <b>${monB(tot)}</b> al mes (${l.filter(f => f.activo !== false).length} activos).</p><div class="rejilla g2">${l.map(f => `<article class="fn-caja fn-fc ${f.activo === false ? 'inactivo' : ''}">${F.iluCat(f.categoria)}<div><h4>${esc(f.nombre)}</h4><p class="nota">Día ${esc(String(f.dia))} · ${esc(f.categoria || '')}${f.metodo ? ' · ' + esc(f.metodo) : ''}${f.activo === false ? ' · <b>pausado</b>' : ''}</p></div><b>${monB(f.monto)}</b>${ui.btnIc('editar', 'editarFijo', 'Editar', `data-id="${f.id}"`)}</article>`).join('')}</div>`
        : ui.vacio('Todavía no tienes gastos fijos en este libro.', ui.btn('Agregar el primero', 'nuevoFijo', { clase: 'btn-primario', icono: 'mas' }))}`;
  }

  /* ---------- Pagos del calendario: fijos y cuotas de deudas (Fase 3, 2026-12-29) ---------- */
  // Se leen de Finanzas, no se copian. Una deuda aparece solo si tiene «Día de pago» y saldo pendiente.
  F.pagosEnRango = (desde, hasta) => {
    const out = []; let mes = u.mes(desde); const ult = u.mes(hasta); let guard = 0;
    while (mes <= ult && guard++ < 30) {
      db.lista('fijos').filter(f => f.activo !== false && (!f.creado || u.mes(f.creado.slice(0, 10)) <= mes)).forEach(f => {
        const fecha = F.venceEn(f, mes); if (fecha < desde || fecha > hasta) return;
        const pago = db.lista('movimientos').find(m => m.fijoId === f.id && u.mes(m.fecha) === mes);
        out.push({ tipo: 'fijo', clave: 'fijo:' + f.id, id: f.id, fecha, nombre: f.nombre, monto: pago ? pago.monto : f.monto, libro: f.libro, categoria: f.categoria, hecho: !!pago, pagoFecha: pago ? pago.fecha : null });
      });
      db.lista('deudas').filter(d => +d.diaPago >= 1 && (!d.creado || u.mes(d.creado.slice(0, 10)) <= mes)).forEach(d => {
        const fecha = F.venceEn({ dia: d.diaPago }, mes); if (fecha < desde || fecha > hasta) return;
        const pagoMes = (d.pagos || []).find(p => u.mes(p.fecha) === mes);
        if (!pagoMes && F.saldoDeuda(d) <= 0) return;
        out.push({ tipo: 'deuda', clave: 'deuda:' + d.id, id: d.id, fecha, nombre: 'Cuota: ' + d.nombre, monto: pagoMes ? pagoMes.monto : Math.min(d.cuota || F.saldoDeuda(d), F.saldoDeuda(d) || d.cuota || 0), libro: d.libro, categoria: 'Deudas', hecho: !!pagoMes, pagoFecha: pagoMes ? pagoMes.fecha : null });
      });
      mes = u.mes(u.sumarMeses(mes + '-01', 1));
    }
    return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
  };
  /** Lo que vence pronto: pendientes de este mes ya vencidos y los de los próximos `dias` días. */
  F.vencePronto = (dias = 7) => { const hoy = u.hoy(); return F.pagosEnRango(u.inicioMes(hoy), u.sumarDias(hoy, dias)).filter(p => !p.hecho); };
  F.cuandoVence = p => { const hoy = u.hoy(); const n = u.diasEntre(hoy, p.fecha); return n < 0 ? `venció el ${+p.fecha.slice(8)}` : n === 0 ? 'vence hoy' : n === 1 ? 'vence mañana' : `vence el ${u.fmtFecha(p.fecha, 'corta')}`; };
  F.abrirPago = (clave, fecha) => {
    const [tipo, id] = String(clave).split(':'); const mes = u.mes(fecha);
    const p = F.pagosEnRango(u.inicioMes(fecha), u.finMes(fecha)).find(x => x.clave === clave);
    if (!p) { R.app.ir('finanzas'); return; }
    const m = ui.modal({
      titulo: p.nombre, ancho: 'estrecho',
      html: `<div class="fn-pago">${F.iluCat(p.categoria)}<p class="fn-pago-m">${monB(p.monto)}</p><p class="nota">${esc(LIBROS[p.libro] || '')} · ${p.tipo === 'fijo' ? 'Gasto fijo' : 'Cuota de deuda'}</p>
        <p class="fn-pago-e ${p.hecho ? 'ok' : ''}">${p.hecho ? `${ic('check')} Pagado el ${esc(u.fmtFecha(p.pagoFecha, 'corta'))}` : esc(u.cap(F.cuandoVence(p)))}</p></div>`,
      botones: `<button type="button" class="btn btn-texto" data-acc="ver">Ver en Finanzas</button>${!p.hecho ? `<button type="button" class="btn btn-primario" data-acc="pagar">${p.tipo === 'fijo' ? 'Ya lo pagué' : 'Registrar pago'}</button>` : ''}`,
      acciones: {
        ver: (b, e, mm) => { mm.cerrar(); db.ajustar('finanzaActiva', p.libro); est.vista = p.tipo === 'fijo' ? 'resumen' : 'deudas'; est.mes = mes; R.app.ir('finanzas'); },
        pagar: (b, e, mm) => { mm.cerrar(); if (tipo === 'fijo') { pagarFijo(id, mes); R.app.refrescar(); } else pagarDeuda(id); }
      }
    });
    return m;
  };
  function avisoVence() {
    const l = F.vencePronto(7).filter(p => p.libro === libro()); if (!l.length || est.mes !== u.mes(u.hoy())) return '';
    return `<div class="fn-vence">${ic('reloj')}<span><b>Vence pronto:</b> ${l.slice(0, 4).map(p => `<button type="button" data-acc="abrirPago" data-c="${esc(p.clave)}" data-f="${p.fecha}">${esc(p.nombre)} <small>(${esc(F.cuandoVence(p))})</small></button>`).join(', ')}${l.length > 4 ? ` y ${l.length - 4} más` : ''}</span></div>`;
  }
  /* ---------- Gráficas de Finanzas: estilo «libro contable» (propuesta A, elegida por Angélica, 2026-12-29) ---------- */
  /** «Mi mes»: una barra reparte lo que entró en salió, ahorré y libre. */
  F.barraLibro = ({ ing, gas, ahorro }) => {
    const ah = Math.max(0, ahorro || 0);
    if (!(ing > 0)) return gas > 0 || ah > 0 ? `<div class="fn-bl"><div class="fn-bl-b"><span style="flex:1;background:#7A2E3A"></span></div><p class="nota">Todavía no registras ingresos este mes: no hay con qué comparar lo que salió.</p></div>` : '';
    const libre = Math.max(0, ing - gas - ah); const pasa = gas + ah > ing;
    const seg = [['salió', gas, '#7A2E3A'], ['ahorré', ah, '#6B7144'], ['libre', libre, '#E9DFC9']];
    return `<div class="fn-bl"><p class="fn-bl-et">Lo que entró · ${monB(ing)}</p>
      <div class="fn-bl-b" role="img" aria-label="${esc(seg.map(([n, v]) => `${n} ${u.mon(v, 0)}`).join(', '))}">${seg.filter(x => x[1] > 0).map(([n, v, c]) => `<span style="flex:${v};background:${c}" title="${esc(n)}"></span>`).join('')}</div>
      <div class="fn-bl-l">${seg.map(([n, v, c]) => `<div><i style="background:${c}"></i><b>${monB(v)}</b><small>${n}${ing > 0 ? ` · ${Math.round(v / ing * 100)} %` : ''}</small></div>`).join('')}</div>
      ${pasa ? `<p class="nota fn-bl-pasa">Lo que salió y lo ahorrado suman ${monB(gas + ah - ing)} más de lo que entró este mes.</p>` : ''}</div>`;
  };
  /** Barra horizontal de una meta de ahorro. */
  F.barraAhorro = (pct, ahorrado, meta) => `<div class="fn-ba"><b class="fn-num">${Math.round(pct || 0)}<small>%</small></b><div class="fn-ba-b"><span style="width:${Math.max(0, Math.min(100, pct || 0))}%"></span></div><small>${monB(ahorrado)} de ${monB(meta)}</small></div>`;
  /** Deuda en bloques: uno por cuota (o de 10 % si no hay cuota o son demasiadas). */
  F.bloquesDeuda = d => {
    const total = d.montoInicial || 0, saldo = F.saldoDeuda(d), pag = Math.max(0, total - saldo);
    let n = d.cuota > 0 ? Math.ceil(total / d.cuota) : 0; const porCuota = n >= 2 && n <= 36; if (!porCuota) n = 10;
    const unidad = total / n; const llenos = Math.floor(pag / unidad + 1e-9); const parte = pag / unidad - llenos;
    const color = saldo === 0 ? '#6B7144' : '#7A2E3A';
    const bloques = [...Array(n)].map((_, i) => `<span style="background:${i < llenos ? color : i === llenos && parte > 0.05 ? '#E6D3D3' : '#EEEAE2'}"></span>`).join('');
    const faltan = porCuota ? Math.max(0, Math.ceil(saldo / d.cuota - 1e-9)) : null;
    const titulo = saldo === 0 ? `<b class="fn-num">${porCuota ? n : 100}<small>${porCuota ? '' : '%'}</small></b><span class="fn-bd-t"><i>saldada</i></span>`
      : porCuota ? `<b class="fn-num">${faltan}</b><span class="fn-bd-t">${faltan === 1 ? 'cuota falta' : 'cuotas faltan'}</span>` : `<b class="fn-num">${total ? Math.round(pag / total * 100) : 0}<small>%</small></b><span class="fn-bd-t">pagado</span>`;
    return `<div class="fn-bd"><p class="fn-bd-n">${titulo}</p><div class="fn-bd-b" style="grid-template-columns:repeat(${n},1fr)">${bloques}</div><small>${monB(pag)} pagado de ${monB(total)}${porCuota ? '' : ' · cada bloque es el 10 %'}</small></div>`;
  };

  /* ---------- Resumen: «Mi mes» (Fase 1, 2026-12-29) ---------- */
  const ILU_CAT = { 'Vivienda': 'casa', 'Hogar': 'casa', 'Servicios': 'sol', 'Alimentación': 'hoja', 'Restaurantes y cafés': 'taza', 'Transporte': 'avion', 'Salud': 'latido', 'Educación': 'libro',
    'Iglesia y donaciones': 'vela', 'Cuidado personal': 'flor', 'Ropa': 'mariposa', 'Ocio': 'estrella', 'Suscripciones': 'sobre', 'Deudas': 'sobre', 'Impuestos': 'pluma', 'Herramientas de trabajo': 'maletin',
    'Marketing y publicidad': 'camara', 'Regalos': 'corazon', 'Imprevistos': 'nube', 'Salario': 'maletin', 'Honorarios': 'pluma', 'Clientes HumanConnect': 'maletin', 'Ventas': 'planta', 'Comisiones': 'planta', 'Reembolsos': 'arcoiris' };
  F.iluCat = c => R.ilu(ILU_CAT[c] || 'chispas', 'sin-borde');
  const monB = n => esc(u.mon(n, 0)).replace('RD$ ', () => 'RD$&nbsp;');
  function vResumen() {
    const lib = libro(); const t = F.totales(lib, est.mes); const l = F.movs(lib, est.mes); const gastos = l.filter(m => m.tipo === 'gasto');
    const meses = [...Array(6)].map((_, i) => u.mes(u.sumarMeses(est.mes + '-01', i - 5)));
    const serie = meses.map(m => F.totales(lib, m));
    const porCat = Object.entries(u.agrupar(gastos, m => m.categoria)).map(([k, x]) => ({ etq: k, valor: u.suma(x, m => m.monto) })).sort((a, b) => b.valor - a.valor);
    const colClase = { fijo: '#7A2E3A', variable: '#C9A96E', hormiga: '#B9827F' };
    const porClase = Object.keys(CLASES).map(k => ({ k, etq: CLASES[k], valor: u.suma(gastos.filter(m => (m.clase || 'variable') === k), m => m.monto), color: colClase[k] }));
    const al = F.alertas(lib, est.mes); const hormiga = porClase[2].valor;
    const ahorroMes = u.suma(db.lista('ahorros').filter(a => a.libro === lib).flatMap(a => a.movimientos || []).filter(x => u.mes(x.fecha) === est.mes), x => x.tipo === 'retiro' ? -x.monto : x.monto);
    const deudas = db.lista('deudas').filter(d => d.libro === lib); const debo = u.suma(deudas, F.saldoDeuda);
    const nomMes = u.cap(u.MESES[+est.mes.slice(5) - 1]), esHoy = est.mes === u.mes(u.hoy());
    // Frase del mes
    let frase;
    if (!l.length) frase = `<p class="fn-frase">${esHoy ? 'Este mes' : 'En ' + esc(nomMes)} todavía no hay movimientos en el libro <b>${esc(LIBROS[lib])}</b>.</p><p class="nota">Registra un ingreso o un gasto y aquí verás cómo va tu mes.</p>`;
    else frase = `<p class="fn-frase">${esHoy ? 'Este mes' : 'En ' + esc(nomMes)} ${esHoy ? 'han entrado' : 'entraron'} <b class="ing">${monB(t.ing)}</b> y ${esHoy ? 'han salido' : 'salieron'} <b class="gas">${monB(t.gas)}</b>.</p>`
      + `<p class="fn-queda ${t.bal < 0 ? 'neg' : ''}">${t.bal >= 0 ? (esHoy ? 'Te quedan' : 'Te quedaron') + ` <b>${monB(t.bal)}</b>` : `Gastaste <b>${monB(-t.bal)}</b> más de lo que entró`}</p>`;
    const uso = t.ing > 0 ? Math.min(100, Math.round(t.gas / t.ing * 100)) : (t.gas > 0 ? 100 : 0);
    const barra = l.length || ahorroMes > 0 ? F.barraLibro({ ing: t.ing, gas: t.gas, ahorro: ahorroMes }) : '';
    const chips = `<div class="fn-chips"><button type="button" data-acc="vista" data-v="ahorro">${R.ilu('planta', 'sin-borde')}<span><small>Ahorraste este mes</small><b>${monB(ahorroMes)}</b></span></button>`
      + `<button type="button" data-acc="vista" data-v="deudas">${R.ilu('sobre', 'sin-borde')}<span><small>Deudas pendientes</small><b>${monB(debo)}</b></span></button>`
      + (hormiga > 0 ? `<button type="button" data-acc="filtroHormiga">${R.ilu('chispas', 'sin-borde')}<span><small>Gastos hormiga</small><b>${monB(hormiga)}</b></span></button>` : '') + '</div>';
    const maxCat = porCat.length ? porCat[0].valor : 0;
    const cats = porCat.length ? `<ul class="fn-cats">${porCat.slice(0, 8).map(c => `<li>${F.iluCat(c.etq)}<div><p><span>${esc(c.etq)}</span><b>${monB(c.valor)}</b></p><div class="fn-cat-b"><span style="width:${maxCat ? Math.max(3, Math.round(c.valor / maxCat * 100)) : 0}%"></span></div></div><small>${u.pct(c.valor, t.gas)} %</small></li>`).join('')}</ul>${porCat.length > 8 ? `<p class="nota">y ${porCat.length - 8} categoría(s) más en Movimientos.</p>` : ''}` : '<p class="nota">Sin gastos este mes.</p>';
    const clases = t.gas ? `<div class="fn-clase-b">${porClase.filter(c => c.valor > 0).map(c => `<span style="flex:${c.valor};background:${c.color}" title="${esc(c.etq)}"></span>`).join('')}</div><ul class="fn-clase-l">${porClase.map(c => `<li><i style="background:${c.color}"></i>${esc(c.etq)}<b>${monB(c.valor)}</b></li>`).join('')}</ul>${hormiga > 0 ? `<p class="nota">Lo hormiga es el ${u.pct(hormiga, t.gas)} % de tus gastos del mes.</p>` : ''}` : '<p class="nota">Sin gastos este mes.</p>';
    const maxM = Math.max(1, ...serie.map(s => Math.max(s.ing, s.gas)));
    const seis = `<div class="fn-seis">${meses.map((m, i) => `<div class="${m === est.mes ? 'aqui' : ''}"><div class="fn-seis-b"><span class="i" style="height:${Math.round(serie[i].ing / maxM * 100)}%" title="Ingresos ${esc(u.mon(serie[i].ing, 0))}"></span><span class="g" style="height:${Math.round(serie[i].gas / maxM * 100)}%" title="Gastos ${esc(u.mon(serie[i].gas, 0))}"></span></div><small>${u.MESES_C[+m.slice(5) - 1]}</small></div>`).join('')}</div><p class="fn-ley"><i class="i"></i>Entró <i class="g"></i>Salió</p>`;
    const ult = l.length ? `<ul class="fn-ult">${l.slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado || '').localeCompare(String(a.creado || ''))).slice(0, 7).map(m => `<li><button type="button" data-acc="editarMov" data-id="${m.id}">${F.iluCat(m.categoria)}<span><b>${esc(u.recorte(m.descripcion, 40))}</b><small>${esc(m.categoria || '')} · ${esc(u.fmtFecha(m.fecha, 'corta'))}</small></span><em class="${m.tipo}">${m.tipo === 'ingreso' ? '+' : '−'}${monB(m.monto)}</em></button></li>`).join('')}</ul><button type="button" class="btn btn-texto btn-peq" data-acc="vista" data-v="movimientos">Ver todos los movimientos${ic('der')}</button>` : '<p class="nota">Sin movimientos este mes.</p>';
    return `<div class="fila entre fn-barra">${selMes()}<span class="fila">${ui.btn('Ingreso', 'ingreso', { icono: 'mas' })}${ui.btn('Gasto con detalles', 'gasto', { icono: 'mas' })}${ui.btn('Anotar rápido', 'rapido', { clase: 'btn-primario', icono: 'mas' })}</span></div>
      ${avisoVence()}
      <section class="fn-mes"><div class="fn-mes-t"><p class="fn-et">Mi mes · ${esc(nomMes)} ${est.mes.slice(0, 4)} · ${esc(LIBROS[lib])}</p>${frase}${barra}${chips}</div></section>
      ${al.map(a => `<div class="alerta ${a.pct >= 100 ? 'mal' : 'aviso'}" style="margin-bottom:8px">${ic('alerta')}<span><b>${esc(a.p.categoria)}</b>: ${u.mon(a.gastado, 0)} de ${u.mon(a.p.monto, 0)} (${a.pct} %). ${a.pct >= 100 ? 'Superaste el presupuesto de esta categoría.' : 'Estás cerca del límite.'}</span></div>`).join('')}
      ${cajaFijos()}
      <div class="fn-rej">
        <section class="fn-caja"><h3>¿En qué se fue el dinero?</h3>${cats}</section>
        <section class="fn-caja"><h3>Últimos movimientos</h3>${ult}</section>
        <section class="fn-caja"><h3>Fijos, variables y hormiga</h3>${clases}</section>
        <section class="fn-caja"><h3>Mis últimos 6 meses</h3>${seis}</section>
      </div>`;
  }
  function vMovimientos() {
    let l = F.movs(libro(), est.mes);
    if (est.tipo) l = l.filter(m => m.tipo === est.tipo); if (est.cat) l = l.filter(m => m.categoria === est.cat); if (est.clase) l = l.filter(m => m.tipo === 'gasto' && (m.clase || 'variable') === est.clase);
    l = l.slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    const cats = [...new Set(F.movs(libro(), est.mes).map(m => m.categoria))].sort();
    const op = (v, a, t) => `<option value="${esc(a)}" ${v === a ? 'selected' : ''}>${esc(t)}</option>`;
    return `<div class="fila entre" style="margin-bottom:12px">${selMes()}<span class="fila">${ui.btn('CSV', 'csv', { icono: 'descargar' })}${ui.btn('Ingreso', 'ingreso', { icono: 'mas' })}${ui.btn('Gasto', 'gasto', { clase: 'btn-primario', icono: 'mas' })}</span></div>
      <div class="filtros"><select class="campo" data-cambio="filtro" data-f="tipo" aria-label="Tipo"><option value="">Ingresos y gastos</option>${op(est.tipo, 'ingreso', 'Solo ingresos')}${op(est.tipo, 'gasto', 'Solo gastos')}</select>
        <select class="campo" data-cambio="filtro" data-f="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${cats.map(c => op(est.cat, c, c)).join('')}</select>
        <select class="campo" data-cambio="filtro" data-f="clase" aria-label="Tipo de gasto"><option value="">Fijos, variables y hormiga</option>${Object.entries(CLASES).map(([k, v]) => op(est.clase, k, v)).join('')}</select></div>
      ${l.length ? `<div class="tabla-caja"><table class="tabla"><thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Tipo</th><th class="num">Monto</th><th></th></tr></thead><tbody>
      ${l.map(m => `<tr><td data-l="Fecha">${esc(u.fmtFecha(m.fecha))}</td><td data-l="Descripción">${esc(m.descripcion)}${ui.ejemplo(m)}${m.notas ? `<br><span class="nota">${esc(u.recorte(m.notas, 60))}</span>` : ''}</td><td data-l="Categoría">${esc(m.categoria)}</td><td data-l="Tipo">${m.tipo === 'ingreso' ? '<span class="chip chip-ok">Ingreso</span>' : `<span class="chip chip-gris">${esc(CLASES[m.clase] || 'Variable')}</span>`}</td>
        <td class="num" data-l="Monto" style="color:${m.tipo === 'ingreso' ? 'var(--ok)' : 'inherit'}"><b>${m.tipo === 'ingreso' ? '+' : '−'}${u.mon(m.monto)}</b></td><td class="td-acc">${ui.btnIc('editar', 'editarMov', 'Editar', `data-id="${m.id}"`)}</td></tr>`).join('')}
      </tbody></table></div><p class="nota" style="margin-top:8px">${l.length} movimiento(s) · ingresos ${u.mon(u.suma(l.filter(m => m.tipo === 'ingreso'), m => m.monto))} · gastos ${u.mon(u.suma(l.filter(m => m.tipo === 'gasto'), m => m.monto))}</p>` : ui.vacio('No hay movimientos con estos filtros.')}`;
  }
  /* ---------- Plan del mes por sobres (Fase 4, 2026-12-29): cada sobre es un presupuesto de categoría ---------- */
  F.planMes = (lib, mes) => {
    const ps = F.presupuesto(lib, mes); const g = F.movs(lib, mes).filter(m => m.tipo === 'gasto'); const t = F.totales(lib, mes);
    const ahorro = u.suma(db.lista('ahorros').filter(a => a.libro === lib).flatMap(a => a.movimientos || []).filter(x => u.mes(x.fecha) === mes), x => x.tipo === 'retiro' ? -x.monto : x.monto);
    const fijos = F.fijosMes(lib, mes);
    const sobres = ps.map(p => {
      const gastado = u.suma(g.filter(m => m.categoria === p.categoria), m => m.monto);
      const fijosPend = u.suma(fijos.filter(x => !x.pago && (x.f.categoria || 'Otros gastos') === p.categoria), x => x.f.monto);
      return { p, gastado, queda: u.r2(p.monto - gastado), fijosPend };
    }).sort((a, b) => b.p.monto - a.p.monto || a.p.categoria.localeCompare(b.p.categoria));
    const repartido = u.suma(ps, p => p.monto);
    return { sobres, ing: t.ing, repartido, ahorro: Math.max(0, ahorro), porRepartir: u.r2(t.ing - repartido - Math.max(0, ahorro)), sinSobre: Object.entries(u.agrupar(g.filter(m => !ps.some(p => p.categoria === m.categoria)), m => m.categoria)) };
  };
  const COL_SOBRE = ['#7A2E3A', '#5E3A4E', '#B9827F', '#C9A96E', '#A79B8C', '#8E5A4E', '#6E5F7A', '#B89A8A'];
  function vPresupuesto() {
    const lib = libro(); const pl = F.planMes(lib, est.mes); const ps = pl.sobres;
    const herr = `<div class="fila entre fn-barra">${selMes()}<span class="fila">${!ps.length ? ui.btn('Copiar del mes anterior', 'copiarPres', { icono: 'copia' }) + ui.btn('Empezar con mis gastos fijos', 'sobresFijos', { icono: 'mas' }) : ''}${ps.length > 1 ? ui.btn('Mover dinero', 'moverSobre') : ''}${ui.btn('Nuevo sobre', 'crud-nuevo', { clase: 'btn-primario', icono: 'mas', attrs: 'data-col="presupuestos"' })}</span></div>`;
    const seg = ps.map((x, i) => [x.p.categoria, x.p.monto, COL_SOBRE[i % COL_SOBRE.length]]);
    if (pl.ahorro > 0) seg.push(['Ahorro', pl.ahorro, '#6B7144']);
    if (pl.porRepartir > 0) seg.push(['Por repartir', pl.porRepartir, '#E9DFC9']);
    const base = Math.max(pl.ing, pl.repartido + pl.ahorro);
    const reparto = `<section class="fn-mes fn-plan"><p class="fn-et">Plan del mes · ${esc(u.fmtMes(est.mes))} · ${esc(LIBROS[lib])}</p>
      ${pl.ing > 0 ? `<p class="fn-frase">Este mes entró <b class="ing">${monB(pl.ing)}</b>. ${pl.porRepartir > 0 ? `Te falta repartir <b>${monB(pl.porRepartir)}</b>.` : pl.porRepartir === 0 ? 'Ya repartiste todo en sobres.' : `Tus sobres pasan lo que entró por <b class="gas">${monB(-pl.porRepartir)}</b>.`}</p>`
        : `<p class="fn-frase">Todavía no registras ingresos en ${esc(u.fmtMes(est.mes))}.</p><p class="nota">Puedes armar tus sobres igual; cuando anotes lo que entra, verás cuánto te falta repartir.</p>`}
      ${base > 0 && seg.length ? `<div class="fn-bl" style="max-width:none"><div class="fn-bl-b" role="img" aria-label="${esc(seg.map(([n, v]) => `${n} ${u.mon(v, 0)}`).join(', '))}">${seg.map(([n, v, c]) => `<span style="flex:${v};background:${c}" title="${esc(n)} · ${esc(u.mon(v, 0))}"></span>`).join('')}</div>
        <div class="fn-plan-l">${seg.map(([n, v, c]) => `<span><i style="background:${c}"></i>${esc(n)} <b>${monB(v)}</b></span>`).join('')}</div></div>` : ''}
      ${pl.ahorro > 0 ? `<p class="nota">El ahorro cuenta lo que aportaste a tus metas de ahorro este mes.</p>` : ''}</section>`;
    const tarjetas = ps.length ? `<div class="fn-sobres">${ps.map((x, i) => { const pc = x.p.monto > 0 ? x.gastado / x.p.monto * 100 : (x.gastado > 0 ? 100 : 0); const pasa = x.queda < 0; const col = COL_SOBRE[i % COL_SOBRE.length];
        return `<article class="fn-sobre ${pasa ? 'pasa' : ''}" style="--sc:${col}"><header><h4>${esc(x.p.categoria)}${ui.ejemplo(x.p)}</h4><span class="fila">${ui.btnIc('editar', 'crud-editar', 'Editar sobre', `data-col="presupuestos" data-id="${x.p.id}"`)}${ui.btnIc('borrar', 'crud-eliminar', 'Eliminar sobre', `data-col="presupuestos" data-id="${x.p.id}"`)}</span></header>
          <p class="fn-sobre-q">${pasa ? `<small>te pasaste</small><b>${monB(-x.queda)}</b>` : `<small>quedan</small><b>${monB(x.queda)}</b>`}</p>
          <div class="fn-ba-b"><span style="width:${Math.min(100, pc)}%;background:${pasa ? '#7A2E3A' : col}"></span></div>
          <p class="fn-sobre-d"><span>Gastado ${monB(x.gastado)}</span><span>de ${monB(x.p.monto)}</span></p>
          ${x.fijosPend > 0 ? `<p class="nota fn-sobre-f">Gastos fijos por pagar aquí: ${monB(x.fijosPend)}</p>` : ''}${x.p.notas ? `<p class="nota">${esc(x.p.notas)}</p>` : ''}</article>`; }).join('')}</div>`
      : ui.vacio('Reparte lo que entra en sobres: uno por cada cosa en la que gastas (casa, comida, transporte…). Cada sobre te dice cuánto le queda.');
    const sin = pl.sinSobre.length ? `<section class="fn-caja" style="margin-top:16px"><h3>Gastos sin sobre este mes</h3>${pl.sinSobre.map(([c, l]) => `<div class="mini-fila"><span>${esc(c)}</span><b>${monB(u.suma(l, m => m.monto))}</b></div>`).join('')}<p class="nota">Crea un sobre para esa categoría si quieres controlarla.</p></section>` : '';
    return herr + reparto + tarjetas + sin;
  }
  function moverSobre() {
    const ps = F.planMes(libro(), est.mes).sobres; if (ps.length < 2) return;
    const op = ps.map(x => `<option value="${x.p.id}">${esc(x.p.categoria)} · ${esc(u.mon(x.p.monto, 0))}</option>`).join('');
    const m0 = ui.modal({ titulo: 'Mover dinero entre sobres', ancho: 'estrecho', html: `<p class="nota">Pasa dinero de un sobre a otro. El total repartido no cambia.</p>
      <label class="etq" for="f-de">Sacar de</label><select class="campo" id="f-de">${op}</select><label class="etq" for="f-a">Pasar a</label><select class="campo" id="f-a">${op}</select>
      <label class="etq" for="f-monto">Monto (RD$)</label><input class="campo" id="f-monto" inputmode="decimal" autocomplete="off"><p class="error-form" id="f-err" aria-live="polite"></p>`,
      botones: `<button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-primario" data-acc="mover">Mover</button>`,
      acciones: { mover: (b, e, m) => {
        const de = m.cuerpo.querySelector('#f-de').value, a = m.cuerpo.querySelector('#f-a').value, txt = m.cuerpo.querySelector('#f-monto').value.replace(/[,\s]/g, '');
        const err = t => { m.cuerpo.querySelector('#f-err').textContent = t; };
        if (de === a) return err('Elige dos sobres distintos.');
        if (!/^\d+(\.\d{1,2})?$/.test(txt) || +txt <= 0) return err('Escribe un monto válido (hasta 2 decimales).');
        const pd = db.obtener('presupuestos', de), pa = db.obtener('presupuestos', a); const n = +txt;
        if (n > pd.monto) return err(`El sobre ${pd.categoria} solo tiene ${u.mon(pd.monto, 0)}.`);
        db.actualizar('presupuestos', de, { monto: u.r2(pd.monto - n) }); db.actualizar('presupuestos', a, { monto: u.r2(pa.monto + n) });
        m.cerrar(); ui.toast(`Moviste ${u.mon(n, 0)} de ${pd.categoria} a ${pa.categoria}.`, 'ok'); R.app.refrescar();
      } } });
    m0.cuerpo.querySelector('#f-a').selectedIndex = 1;
  }

  async function sobresFijos() {
    const lib = libro(); const porCat = u.agrupar(F.fijosMes(lib, est.mes).map(x => x.f), f => f.categoria || 'Otros gastos');
    const l = Object.entries(porCat).map(([c, fs]) => [c, u.r2(u.suma(fs, f => f.monto))]);
    if (!l.length) { ui.toast('Todavía no tienes gastos fijos en este libro. Agrégalos en la pestaña Gastos fijos.', 'aviso', 5000); return; }
    const ok = await ui.confirmar(`Se crearán ${l.length} ${l.length === 1 ? 'sobre' : 'sobres'} con lo que suman tus gastos fijos: ${l.map(([c, v]) => `${c} ${u.mon(v, 0)}`).join(', ')}. Luego puedes cambiar los montos y agregar más.`, { titulo: 'Empezar con mis gastos fijos', si: 'Crear sobres' });
    if (!ok) return;
    l.forEach(([c, v]) => db.crear('presupuestos', { libro: lib, mes: est.mes, categoria: c, monto: v }));
    R.app.refrescar();
  }

  function vAhorro() {
    const l = db.lista('ahorros').filter(a => a.libro === libro());
    return `<div class="tabla-herr"><h3>Mis metas de ahorro · ${esc(LIBROS[libro()])}</h3>${ui.btn('Nueva meta de ahorro', 'nuevoAhorro', { clase: 'btn-primario', icono: 'mas' })}</div>
      ${l.length ? `<div class="rejilla g2">${l.map(a => { const s = F.saldoAhorro(a); const p = u.pct(s, a.objetivo); const meta = a.metaId ? db.obtener('metas', a.metaId) : null;
        const dias = a.fechaLimite ? u.diasEntre(u.hoy(), a.fechaLimite) : null; const falta = Math.max(0, a.objetivo - s);
        const porMes = dias && dias > 0 && falta > 0 ? falta / Math.max(1, Math.ceil(dias / 30)) : null;
        return `<article class="tarjeta pila" style="gap:10px"><div class="fila entre"><div><h3>${esc(a.nombre)}${ui.ejemplo(a)}</h3>${meta ? `<a class="nota" href="#metas">${ic('metas')} ${esc(meta.nombre)}</a>` : ''}</div>${F.barraAhorro(p, s, a.objetivo)}</div>
          <div class="fila" style="gap:18px"><span><span class="nota">Ahorrado</span><br><b>${u.mon(s, 0)}</b></span><span><span class="nota">Meta</span><br><b>${u.mon(a.objetivo, 0)}</b></span><span><span class="nota">Falta</span><br><b>${u.mon(falta, 0)}</b></span>${a.fechaLimite ? `<span><span class="nota">Fecha límite</span><br><b>${esc(u.fmtFecha(a.fechaLimite))}</b></span>` : ''}</div>
          ${porMes ? `<p class="nota">Para llegar a tiempo: unos ${u.mon(porMes, 0)} por mes.</p>` : ''}
          <details><summary class="nota">Historial (${(a.movimientos || []).length})</summary>${(a.movimientos || []).slice().reverse().map(x => `<div class="mini-fila"><span>${esc(u.fmtFecha(x.fecha))}${x.motivo ? ` · <span class="nota">${esc(x.motivo)}</span>` : ''}</span><b style="color:${x.tipo === 'retiro' ? 'var(--mal)' : 'var(--ok)'}">${x.tipo === 'retiro' ? '−' : '+'}${u.mon(x.monto, 0)}</b></div>`).join('') || '<p class="nota">Sin movimientos.</p>'}</details>
          <div class="fila">${ui.btn('Aportar', 'aportar', { clase: 'btn-primario btn-peq', icono: 'mas', attrs: `data-id="${a.id}"` })}${ui.btn('Retirar', 'retirar', { clase: 'btn-sec btn-peq', attrs: `data-id="${a.id}"` })}${ui.btnIc('editar', 'editarAhorro', 'Editar', `data-id="${a.id}"`)}</div></article>`; }).join('')}</div>` : ui.vacio('Crea una meta de ahorro: fondo de emergencia, un viaje, tu casa…')}`;
  }
  function vDeudas() {
    const l = db.lista('deudas').filter(d => d.libro === libro());
    return `<div class="tabla-herr"><h3>Mis deudas · ${esc(LIBROS[libro()])}</h3>${ui.btn('Nueva deuda', 'nuevaDeuda', { clase: 'btn-primario', icono: 'mas' })}</div>
      ${l.length ? `<div class="rejilla g2">${l.map(d => { const s = F.saldoDeuda(d); const pag = u.r2(d.montoInicial - s); const p = u.pct(pag, d.montoInicial);
        return `<article class="tarjeta pila" style="gap:10px"><div class="fila entre"><div><h3>${esc(d.nombre)}${ui.ejemplo(d)}</h3><p class="nota">${esc(d.acreedor || '')}${d.diaPago ? ` · paga el día ${d.diaPago}` : ''}${d.tasa ? ` · ${u.num(d.tasa, 2)} % anual` : ''}</p></div>${s === 0 ? '<span class="chip chip-ok">Saldada</span>' : ''}</div>
          ${F.bloquesDeuda(d)}<div class="fila" style="gap:18px"><span><span class="nota">Pagado</span><br><b>${u.mon(pag, 0)}</b></span><span><span class="nota">Pendiente</span><br><b>${u.mon(s, 0)}</b></span>${d.cuota ? `<span><span class="nota">Cuota</span><br><b>${u.mon(d.cuota, 0)}</b></span>` : ''}${d.cuota && s ? `<span><span class="nota">Cuotas restantes aprox.</span><br><b>${Math.ceil(s / d.cuota)}</b></span>` : ''}</div>
          <details><summary class="nota">Pagos (${(d.pagos || []).length})</summary>${(d.pagos || []).slice().reverse().map(x => `<div class="mini-fila"><span>${esc(u.fmtFecha(x.fecha))}${x.nota ? ` · <span class="nota">${esc(x.nota)}</span>` : ''}</span><b>${u.mon(x.monto, 0)}</b></div>`).join('') || '<p class="nota">Sin pagos.</p>'}</details>
          <div class="fila">${s > 0 ? ui.btn('Registrar pago', 'pagar', { clase: 'btn-primario btn-peq', icono: 'check', attrs: `data-id="${d.id}"` }) : ''}${ui.btnIc('editar', 'editarDeuda', 'Editar', `data-id="${d.id}"`)}</div></article>`; }).join('')}</div>` : ui.vacio('Sin deudas registradas en este libro.')}
      <p class="nota seccion">La app solo lleva el saldo con los pagos que registras; no calcula intereses ni cargos.</p>`;
  }

  /* ---------- Mi año en dinero (Fase B, 2026-12-29) ---------- */
  function vAnio() {
    const lib = libro(), an = est.anio, hoy = u.hoy();
    const meses = [...Array(12)].map((_, i) => `${an}-${String(i + 1).padStart(2, '0')}`);
    const serie = meses.map(m => ({ m, ...F.totales(lib, m) }));
    const movs = db.lista('movimientos').filter(m => m.libro === lib && String(m.fecha).slice(0, 4) === an);
    const ing = u.suma(serie, x => x.ing), gas = u.suma(serie, x => x.gas), bal = u.r2(ing - gas);
    const ahorro = u.suma(db.lista('ahorros').filter(a => a.libro === lib).flatMap(a => a.movimientos || []).filter(x => String(x.fecha).slice(0, 4) === an), x => x.tipo === 'retiro' ? -x.monto : x.monto);
    const pagadoDeudas = u.suma(db.lista('deudas').filter(d => d.libro === lib).flatMap(d => d.pagos || []).filter(p => String(p.fecha).slice(0, 4) === an), p => p.monto);
    const nom = m => u.cap(u.MESES[+m.slice(5) - 1]);
    const selAnio = `<div class="fila">${ui.btnIc('izq', 'anio', 'Año anterior', 'data-n="-1"')}<b style="min-width:80px;text-align:center">${esc(an)}</b>${ui.btnIc('der', 'anio', 'Año siguiente', 'data-n="1"')}</div>`;
    const cab = `<div class="fila entre fn-barra">${selAnio}</div>`;
    if (!movs.length) return cab + `<section class="fn-mes"><p class="fn-et">Mi año · ${esc(an)} · ${esc(LIBROS[lib])}</p><p class="fn-frase">Todavía no hay movimientos de ${esc(an)} en el libro <b>${esc(LIBROS[lib])}</b>.</p><p class="nota">Cuando registres ingresos y gastos, aquí verás tu año completo mes a mes.</p></section>`;
    const enCurso = an === hoy.slice(0, 4);
    const frase = `<p class="fn-frase">En ${esc(an)} ${enCurso ? 'han entrado' : 'entraron'} <b class="ing">${monB(ing)}</b> y ${enCurso ? 'han salido' : 'salieron'} <b class="gas">${monB(gas)}</b>.</p>`
      + `<p class="fn-queda ${bal < 0 ? 'neg' : ''}">${bal >= 0 ? (enCurso ? 'Te quedan' : 'Te quedaron') + ` <b>${monB(bal)}</b>` : `Salieron <b>${monB(-bal)}</b> más de lo que entró`}</p>`;
    const cifras = [['Entró', ing, ''], ['Salió', gas, 'gas'], ['Ahorraste', ahorro, 'ok'], ['Pagaste en deudas', pagadoDeudas, '']];
    const resumen = `<div class="fn-an-cif">${cifras.map(([n, v, c]) => `<div class="${c}"><small>${n}</small><b>${monB(v)}</b></div>`).join('')}</div>`;
    const maxM = Math.max(1, ...serie.map(x => Math.max(x.ing, x.gas)));
    const futuro = m => m > hoy.slice(0, 7);
    const barras = `<div class="fn-doce" role="img" aria-label="${esc(serie.map(x => `${nom(x.m)}: entró ${u.mon(x.ing, 0)}, salió ${u.mon(x.gas, 0)}`).join('; '))}">${serie.map(x => `<button type="button" data-acc="irMes" data-m="${x.m}" class="${futuro(x.m) ? 'fut' : ''}" title="${esc(nom(x.m))}: entró ${esc(u.mon(x.ing, 0))} · salió ${esc(u.mon(x.gas, 0))}"><span class="fn-doce-b"><i class="i" style="height:${x.ing / maxM * 100}%"></i><i class="g" style="height:${x.gas / maxM * 100}%"></i></span><small>${esc(nom(x.m).slice(0, 3))}</small></button>`).join('')}</div>
      <div class="fn-doce-l"><span><i class="i"></i>Entró</span><span><i class="g"></i>Salió</span><span class="nota">Toca un mes para verlo.</span></div>`;
    const conMov = serie.filter(x => x.ing || x.gas);
    const mejor = conMov.filter(x => x.bal > 0).sort((a, b) => b.bal - a.bal)[0];
    const masGasto = conMov.filter(x => x.gas > 0).sort((a, b) => b.gas - a.gas)[0];
    const destacados = `<ul class="fn-an-dest">
      <li><small>Tu mejor mes</small>${mejor ? `<b>${esc(nom(mejor.m))}</b><span>te quedaron ${monB(mejor.bal)}</span>` : `<b>—</b><span>ningún mes cerró con dinero libre</span>`}</li>
      <li><small>El mes de más gasto</small>${masGasto ? `<b>${esc(nom(masGasto.m))}</b><span>salieron ${monB(masGasto.gas)}</span>` : '<b>—</b><span>sin gastos</span>'}</li>
      <li><small>Promedio de gasto al mes</small><b>${monB(conMov.length ? u.r2(gas / conMov.length) : 0)}</b><span>en ${conMov.length} ${conMov.length === 1 ? 'mes con movimientos' : 'meses con movimientos'}</span></li></ul>`;
    const porCat = Object.entries(u.agrupar(movs.filter(m => m.tipo === 'gasto'), m => m.categoria)).map(([k, x]) => ({ etq: k, valor: u.suma(x, m => m.monto) })).sort((a, b) => b.valor - a.valor);
    const top = porCat.slice(0, 5); const maxC = top.length ? top[0].valor : 0;
    const cats = top.length ? `<ol class="fn-an-top">${top.map((c, i) => `<li><span class="fn-an-pos">${i + 1}</span><div><p><span>${esc(c.etq)}</span><b>${monB(c.valor)}</b></p><div class="fn-ba-b"><span style="width:${maxC ? Math.max(3, c.valor / maxC * 100) : 0}%;background:#7A2E3A"></span></div></div><small>${u.pct(c.valor, gas)} %</small></li>`).join('')}</ol>${porCat.length > 5 ? `<p class="nota">y ${porCat.length - 5} categorías más.</p>` : ''}` : ui.vacio('Sin gastos en este año.');
    return cab + `<section class="fn-mes"><p class="fn-et">Mi año · ${esc(an)} · ${esc(LIBROS[lib])}</p>${frase}${resumen}</section>
      <section class="fn-caja" style="margin-bottom:16px"><h3>Mes a mes</h3>${barras}</section>
      <div class="fn-rej"><section class="fn-caja"><h3>Lo que destaca</h3>${destacados}</section><section class="fn-caja"><h3>Dónde más gastaste</h3>${cats}</section></div>`;
  }

  R.mod.finanzas = {
    render(el) {
      const lib = libro();
      el.innerHTML = ui.cabecera('Mis finanzas', 'Ingresos, gastos, presupuesto, ahorro y deudas. Cada libro lleva sus propias cuentas.', '', 'Finanzas')
        + `<div class="segmento" role="tablist" aria-label="Libro" style="margin-bottom:16px">${Object.entries(LIBROS).map(([k, n]) => `<button type="button" class="${lib === k ? 'activo' : ''}" data-acc="libro" data-v="${k}" aria-pressed="${lib === k}">${esc(n)}</button>`).join('')}</div>`
        + ui.pestanas([['resumen', 'Resumen'], ['anio', 'Mi año'], ['movimientos', 'Movimientos'], ['fijos', 'Gastos fijos'], ['presupuesto', 'Plan del mes'], ['ahorro', 'Ahorro'], ['deudas', 'Deudas']], est.vista, 'vista')
        + ({ resumen: vResumen, anio: vAnio, movimientos: vMovimientos, fijos: vFijos, presupuesto: vPresupuesto, ahorro: vAhorro, deudas: vDeudas }[est.vista])();
    },
    acciones: {
      libro: b => { db.ajustar('finanzaActiva', b.dataset.v); est.cat = ''; },
      moverSobre: () => { moverSobre(); return false; },
      sobresFijos: () => { sobresFijos(); return false; },
      vista: b => { est.vista = b.dataset.v; if (b.dataset.v === 'anio') est.anio = est.mes.slice(0, 4); },
      anio: b => { est.anio = String(+est.anio + +b.dataset.n); },
      irMes: b => { est.mes = b.dataset.m; est.vista = 'resumen'; },
      mes: b => { est.mes = u.mes(u.sumarMeses(est.mes + '-01', +b.dataset.n)); est.cat = ''; },
      ingreso: () => { F.editarMov(null, { tipo: 'ingreso', fecha: est.mes === u.mes(u.hoy()) ? u.hoy() : est.mes + '-01' }); return false; },
      gasto: () => { F.editarMov(null, { tipo: 'gasto', fecha: est.mes === u.mes(u.hoy()) ? u.hoy() : est.mes + '-01' }); return false; },
      editarMov: b => { F.editarMov(b.dataset.id); return false; },
      rapido: () => { F.anotarRapido(); return false; },
      abrirPago: b => { F.abrirPago(b.dataset.c, b.dataset.f); return false; },
      nuevoFijo: () => { editarFijo(); return false; },
      editarFijo: b => { editarFijo(b.dataset.id); return false; },
      pagarFijo: b => { pagarFijo(b.dataset.id, est.mes); },
      filtroHormiga: () => { est.vista = 'movimientos'; est.tipo = ''; est.cat = ''; est.clase = 'hormiga'; },
      copiarPres: () => {
        const ant = u.mes(u.sumarMeses(est.mes + '-01', -1)); const l = F.presupuesto(libro(), ant);
        if (!l.length) { ui.toast('El mes anterior no tiene presupuesto.', 'aviso'); return false; }
        l.forEach(p => db.crear('presupuestos', { libro: p.libro, mes: est.mes, categoria: p.categoria, monto: p.monto, notas: p.notas }));
        ui.toast(`Se copiaron ${l.length} categorías.`);
      },
      nuevoAhorro: () => { editarAhorro(); return false; },
      editarAhorro: b => { editarAhorro(b.dataset.id); return false; },
      aportar: b => { movAhorro(b.dataset.id, 'aporte'); return false; },
      retirar: b => { movAhorro(b.dataset.id, 'retiro'); return false; },
      nuevaDeuda: () => { editarDeuda(); return false; },
      editarDeuda: b => { editarDeuda(b.dataset.id); return false; },
      pagar: b => { pagarDeuda(b.dataset.id); return false; },
      csv: () => {
        const l = F.movs(libro(), est.mes).sort((a, b) => a.fecha.localeCompare(b.fecha));
        u.descargar(`reset2027-finanzas-${libro()}-${est.mes}.csv`, u.csv(l, [{ l: 'Fecha', k: 'fecha' }, { l: 'Libro', v: m => LIBROS[m.libro] }, { l: 'Tipo', k: 'tipo' }, { l: 'Descripción', k: 'descripcion' }, { l: 'Categoría', k: 'categoria' }, { l: 'Clase', v: m => m.tipo === 'gasto' ? CLASES[m.clase] || '' : '' }, { l: 'Forma de pago', k: 'metodo' }, { l: 'Monto', v: m => (m.tipo === 'gasto' ? -m.monto : m.monto).toFixed(2) }, { l: 'Notas', k: 'notas' }]), 'text/csv;charset=utf-8');
        return false;
      }
    },
    cambios: { filtro: el => { est[el.dataset.f] = el.value; } },
    buscar: q => [
      ...db.lista('movimientos').filter(m => u.contiene(`${m.descripcion} ${m.categoria} ${m.notas || ''}`, q)).map(m => ({ titulo: m.descripcion, sub: `${LIBROS[m.libro]} · ${m.tipo === 'ingreso' ? '+' : '−'}${u.mon(m.monto)} · ${u.fmtFecha(m.fecha)}`, abrir: () => { R.app.ir('finanzas'); F.editarMov(m.id); } })),
      ...db.lista('fijos').filter(f => u.contiene(`${f.nombre} ${f.categoria || ''}`, q)).map(f => ({ titulo: f.nombre, sub: `Gasto fijo · día ${f.dia} · ${u.mon(f.monto, 0)}`, abrir: () => { db.ajustar('finanzaActiva', f.libro); est.vista = 'fijos'; R.app.ir('finanzas'); } })),
      ...db.lista('ahorros').filter(a => u.contiene(a.nombre, q)).map(a => ({ titulo: a.nombre, sub: `Ahorro · ${u.mon(F.saldoAhorro(a), 0)} de ${u.mon(a.objetivo, 0)}`, abrir: () => { db.ajustar('finanzaActiva', a.libro); est.vista = 'ahorro'; R.app.ir('finanzas'); } }))
    ]
  };
})();
