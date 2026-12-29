/* ==========================================================================
   HumanConnect · Centro de mando de mi empresa
   Clientes, prospectos, propuestas, seguimientos, servicios, reclutamiento,
   Banco de Elegibles, HCC360, contenido, ingresos e indicadores.
   Los ingresos salen del libro "HumanConnect" de Finanzas (no se duplican).
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db;
  const METAS_BASE = { clientes: 15, facturacion: 150000, candidatos: 3000, seguidores: 10000 };
  const ETAPAS = { nuevo: 'Nuevo', contactado: 'Contactado', reunion: 'Reunión', propuesta: 'Propuesta enviada', ganado: 'Ganado', perdido: 'No se dio' };
  const chip = (txt, cls = '') => `<span class="chip ${cls}">${esc(txt)}</span>`;
  const op = o => ui.opciones(o);
  const fechaF = v => v ? esc(u.fmtFecha(v)) : '—';
  const monF = v => v ? esc(u.mon(v, 0)) : '—';

  const H = R.hc = {};
  H.metas = () => Object.assign({}, METAS_BASE, db.ajustes().hcMetas || {});
  H.clientesActivos = () => db.lista('hc_clientes').filter(c => c.estado === 'activo');
  H.facturado = mes => R.finanzas.totales('humanconnect', mes).ing;
  H.ultimaMetrica = () => db.lista('hc_metricas').slice().sort((a, b) => b.fecha.localeCompare(a.fecha))[0] || null;

  /* ---------- Definiciones de registros ---------- */
  const EST_CLI = { activo: 'Activo', pausado: 'En pausa', finalizado: 'Finalizado' };
  R.crud.def('hc_clientes', {
    nombre: 'cliente', nuevo: 'Nuevo cliente',
    campos: () => [{ k: 'nombre', l: 'Empresa o cliente', req: true }, { k: 'contacto', l: 'Persona de contacto', ancho: 'medio' }, { k: 'cargo', l: 'Cargo', ancho: 'medio' },
      { k: 'telefono', l: 'Teléfono', ancho: 'medio' }, { k: 'correo', l: 'Correo', t: 'email', ancho: 'medio' }, { k: 'sector', l: 'Sector', ancho: 'medio' },
      { k: 'servicio', l: 'Servicio contratado', t: 'select', op: () => [['', '—'], ...db.lista('hc_servicios').map(s => [s.nombre, s.nombre])], ancho: 'medio' },
      { k: 'estado', l: 'Estado', t: 'select', op: op(EST_CLI), ancho: 'tercio' }, { k: 'fechaInicio', l: 'Cliente desde', t: 'date', ancho: 'tercio' }, { k: 'montoMensual', l: 'Facturación mensual (RD$)', t: 'dinero', ancho: 'tercio' },
      { k: 'notas', l: 'Notas', t: 'textarea' }],
    columnas: [{ k: 'nombre', l: 'Cliente' }, { k: 'contacto', l: 'Contacto' }, { k: 'servicio', l: 'Servicio' }, { k: 'estado', l: 'Estado', fmt: v => chip(EST_CLI[v] || v, v === 'activo' ? 'chip-ok' : 'chip-gris') }, { k: 'montoMensual', l: 'Mensual', fmt: monF }],
    orden: (a, b) => (a.estado === 'activo' ? 0 : 1) - (b.estado === 'activo' ? 0 : 1) || a.nombre.localeCompare(b.nombre),
    nuevoDefault: () => ({ estado: 'activo', fechaInicio: u.hoy() })
  });
  R.crud.def('hc_prospectos', {
    nombre: 'prospecto', nuevo: 'Nuevo prospecto',
    campos: () => [{ k: 'nombre', l: 'Empresa o persona', req: true }, { k: 'contacto', l: 'Contacto', ancho: 'medio' }, { k: 'origen', l: 'Cómo llegó', t: 'select', op: ui.listaOp(['Referido', 'LinkedIn', 'Instagram', 'Sitio web', 'Evento', 'Llamada en frío', 'Otro']), ancho: 'medio' },
      { k: 'etapa', l: 'Etapa', t: 'select', op: op(ETAPAS), ancho: 'tercio' }, { k: 'valorEstimado', l: 'Valor estimado (RD$)', t: 'dinero', ancho: 'tercio' }, { k: 'servicio', l: 'Interés', ancho: 'tercio' },
      { k: 'proximoPaso', l: 'Próximo paso', ancho: 'medio' }, { k: 'fechaProximo', l: 'Fecha del próximo paso', t: 'date', ancho: 'medio' }, { k: 'notas', l: 'Notas', t: 'textarea' }],
    columnas: [{ k: 'nombre', l: 'Prospecto' }, { k: 'etapa', l: 'Etapa', fmt: v => chip(ETAPAS[v] || v) }, { k: 'proximoPaso', l: 'Próximo paso' }, { k: 'fechaProximo', l: 'Fecha', fmt: fechaF }, { k: 'valorEstimado', l: 'Valor', fmt: monF }],
    nuevoDefault: () => ({ etapa: 'nuevo' })
  });
  const EST_PRO = { borrador: 'Borrador', enviada: 'Enviada', aceptada: 'Aceptada', rechazada: 'Rechazada' };
  R.crud.def('hc_propuestas', {
    nombre: 'propuesta', nuevo: 'Nueva propuesta',
    campos: () => [{ k: 'cliente', l: 'Para', req: true, ancho: 'medio' }, { k: 'servicio', l: 'Servicio', ancho: 'medio' }, { k: 'monto', l: 'Monto (RD$)', t: 'dinero', ancho: 'tercio' }, { k: 'fechaEnvio', l: 'Enviada el', t: 'date', ancho: 'tercio' }, { k: 'vence', l: 'Vigente hasta', t: 'date', ancho: 'tercio' }, { k: 'estado', l: 'Estado', t: 'select', op: op(EST_PRO), ancho: 'medio' }, { k: 'notas', l: 'Notas', t: 'textarea' }],
    columnas: [{ k: 'cliente', l: 'Para' }, { k: 'servicio', l: 'Servicio' }, { k: 'monto', l: 'Monto', fmt: monF }, { k: 'fechaEnvio', l: 'Enviada', fmt: fechaF }, { k: 'estado', l: 'Estado', fmt: v => chip(EST_PRO[v] || v, v === 'aceptada' ? 'chip-ok' : v === 'rechazada' ? 'chip-mal' : v === 'enviada' ? 'chip-aviso' : 'chip-gris') }],
    orden: (a, b) => String(b.fechaEnvio || '').localeCompare(String(a.fechaEnvio || '')), nuevoDefault: () => ({ estado: 'borrador' })
  });
  R.crud.def('hc_seguimientos', {
    nombre: 'seguimiento', nuevo: 'Nuevo seguimiento',
    campos: () => [{ k: 'con', l: 'Con quién', req: true, ancho: 'medio' }, { k: 'tipo', l: 'Medio', t: 'select', op: ui.listaOp(['Llamada', 'Correo', 'WhatsApp', 'Reunión', 'Visita', 'Otro']), ancho: 'medio' }, { k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'medio' },
      { k: 'hecho', l: 'Ya lo hice', t: 'check', ancho: 'medio' }, { k: 'resumen', l: 'Qué se habló / qué hacer', t: 'textarea' }, { k: 'proximaAccion', l: 'Próxima acción', ancho: 'medio' }, { k: 'fechaProxima', l: 'Fecha de la próxima acción', t: 'date', ancho: 'medio' }],
    columnas: [{ k: 'fecha', l: 'Fecha', fmt: (v, r) => fechaF(v) + (!r.hecho && v < u.hoy() ? ' ' + chip('Atrasado', 'chip-mal') : '') }, { k: 'con', l: 'Con' }, { k: 'tipo', l: 'Medio' }, { k: 'resumen', l: 'Resumen', fmt: v => esc(u.recorte(v, 70)) }, { k: 'hecho', l: 'Estado', fmt: v => v ? chip('Hecho', 'chip-ok') : chip('Pendiente', 'chip-aviso') }],
    orden: (a, b) => (a.hecho ? 1 : 0) - (b.hecho ? 1 : 0) || a.fecha.localeCompare(b.fecha), nuevoDefault: () => ({ fecha: u.hoy(), tipo: 'Llamada' }),
    alGuardar: v => { if (v.hecho && v.proximaAccion && v.fechaProxima) { db.crear('hc_seguimientos', { con: v.con, tipo: v.tipo, fecha: v.fechaProxima, resumen: v.proximaAccion, hecho: false }); ui.toast('Se programó la próxima acción.'); } }
  });
  R.crud.def('hc_servicios', {
    nombre: 'servicio', nuevo: 'Nuevo servicio',
    campos: () => [{ k: 'nombre', l: 'Servicio', req: true }, { k: 'descripcion', l: 'Descripción', t: 'textarea' }, { k: 'precio', l: 'Precio (RD$)', t: 'dinero', ancho: 'tercio' }, { k: 'unidad', l: 'Por', ph: 'mes, proyecto, vacante…', ancho: 'tercio' }, { k: 'activo', l: 'Lo ofrezco actualmente', t: 'check', ancho: 'tercio' }],
    columnas: [{ k: 'nombre', l: 'Servicio' }, { k: 'descripcion', l: 'Descripción', fmt: v => esc(u.recorte(v, 80)) }, { k: 'precio', l: 'Precio', fmt: (v, r) => v ? esc(u.mon(v, 0)) + (r.unidad ? ' / ' + esc(r.unidad) : '') : '—' }, { k: 'activo', l: 'Estado', fmt: v => v ? chip('Activo', 'chip-ok') : chip('Inactivo', 'chip-gris') }],
    nuevoDefault: () => ({ activo: true })
  });
  const EST_VAC = { abierta: 'Abierta', proceso: 'En proceso', cubierta: 'Cubierta', cancelada: 'Cancelada' };
  R.crud.def('hc_reclutamiento', {
    nombre: 'vacante', nuevo: 'Nueva vacante',
    campos: () => [{ k: 'puesto', l: 'Puesto', req: true, ancho: 'medio' }, { k: 'cliente', l: 'Cliente', ancho: 'medio' }, { k: 'vacantes', l: 'Plazas', t: 'number', min: 1, ancho: 'tercio' }, { k: 'estado', l: 'Estado', t: 'select', op: op(EST_VAC), ancho: 'tercio' }, { k: 'fechaApertura', l: 'Abierta el', t: 'date', ancho: 'tercio' },
      { k: 'candidatos', l: 'Candidatos en proceso', t: 'number', min: 0, ancho: 'medio' }, { k: 'fechaCierre', l: 'Cubierta el', t: 'date', ancho: 'medio' }, { k: 'notas', l: 'Perfil y notas', t: 'textarea' }],
    columnas: [{ k: 'puesto', l: 'Puesto' }, { k: 'cliente', l: 'Cliente' }, { k: 'vacantes', l: 'Plazas' }, { k: 'candidatos', l: 'Candidatos' }, { k: 'estado', l: 'Estado', fmt: v => chip(EST_VAC[v] || v, v === 'cubierta' ? 'chip-ok' : v === 'cancelada' ? 'chip-gris' : 'chip-aviso') }, { k: 'fechaApertura', l: 'Días abierta', fmt: (v, r) => v && (r.estado === 'abierta' || r.estado === 'proceso') ? u.diasEntre(v, u.hoy()) + ' días' : '—' }],
    nuevoDefault: () => ({ estado: 'abierta', vacantes: 1, fechaApertura: u.hoy() })
  });
  R.crud.def('hc_metricas', {
    nombre: 'medición', nuevo: 'Registrar medición',
    campos: () => [{ k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' }, { k: 'candidatos', l: 'Candidatos en el Banco de Elegibles', t: 'number', min: 0, ancho: 'tercio' }, { k: 'seguidores', l: 'Seguidores orgánicos (total)', t: 'number', min: 0, ancho: 'tercio' },
      { k: 'instagram', l: 'Instagram', t: 'number', min: 0, ancho: 'tercio' }, { k: 'linkedin', l: 'LinkedIn', t: 'number', min: 0, ancho: 'tercio' }, { k: 'otras', l: 'Otras redes', t: 'number', min: 0, ancho: 'tercio' }, { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 }],
    columnas: [{ k: 'fecha', l: 'Fecha', fmt: fechaF }, { k: 'candidatos', l: 'Banco de Elegibles', fmt: v => v != null ? u.num(v) : '—' }, { k: 'seguidores', l: 'Seguidores', fmt: v => v != null ? u.num(v) : '—' }, { k: 'notas', l: 'Notas' }],
    orden: (a, b) => b.fecha.localeCompare(a.fecha), nuevoDefault: () => ({ fecha: u.hoy() }),
    validar: v => { const s = ['instagram', 'linkedin', 'otras'].map(k => v[k]).filter(x => x != null); if (v.seguidores == null && s.length) v.seguidores = s.reduce((a, b) => a + b, 0); }
  });
  const EST_CON = { idea: 'Idea', produccion: 'En producción', programado: 'Programado', publicado: 'Publicado' };
  R.crud.def('hc_contenido', {
    nombre: 'contenido', nuevo: 'Nuevo contenido',
    campos: () => [{ k: 'titulo', l: 'Tema o título', req: true }, { k: 'plataforma', l: 'Plataforma', t: 'select', op: ui.listaOp(['Instagram', 'LinkedIn', 'TikTok', 'Facebook', 'YouTube', 'Blog', 'Correo', 'Otra']), ancho: 'tercio' },
      { k: 'formato', l: 'Formato', t: 'select', op: ui.listaOp(['Carrusel', 'Reel / video', 'Publicación', 'Historia', 'Artículo', 'En vivo', 'UGC']), ancho: 'tercio' }, { k: 'estado', l: 'Estado', t: 'select', op: op(EST_CON), ancho: 'tercio' },
      { k: 'fecha', l: 'Fecha de publicación', t: 'date', ancho: 'medio' }, { k: 'enlace', l: 'Enlace', t: 'url', ancho: 'medio' }, { k: 'guion', l: 'Idea o guion', t: 'textarea' }, { k: 'resultados', l: 'Resultados (alcance, guardados, mensajes…)', t: 'textarea', filas: 2 }],
    columnas: [{ k: 'titulo', l: 'Contenido' }, { k: 'plataforma', l: 'Plataforma' }, { k: 'formato', l: 'Formato' }, { k: 'fecha', l: 'Fecha', fmt: fechaF }, { k: 'estado', l: 'Estado', fmt: v => chip(EST_CON[v] || v, v === 'publicado' ? 'chip-ok' : v === 'programado' ? 'chip-champ' : 'chip-gris') }],
    orden: (a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')), nuevoDefault: () => ({ estado: 'idea', plataforma: 'Instagram', formato: 'Carrusel' })
  });
  R.crud.def('hc_hcc360', {
    nombre: 'registro', nuevo: 'Nuevo registro HCC360°',
    campos: () => [{ k: 'titulo', l: 'Qué', req: true }, { k: 'tipo', l: 'Tipo', t: 'select', op: ui.listaOp(['Demostración', 'Cliente potencial', 'Mejora del producto', 'Pendiente técnico', 'Venta', 'Idea']), ancho: 'tercio' },
      { k: 'estado', l: 'Estado', t: 'select', op: ui.listaOp(['Pendiente', 'En curso', 'Hecho', 'Descartado']), ancho: 'tercio' }, { k: 'fecha', l: 'Fecha', t: 'date', ancho: 'tercio' }, { k: 'notas', l: 'Notas', t: 'textarea' }],
    columnas: [{ k: 'titulo', l: 'Registro' }, { k: 'tipo', l: 'Tipo' }, { k: 'fecha', l: 'Fecha', fmt: fechaF }, { k: 'estado', l: 'Estado', fmt: v => chip(v, v === 'Hecho' ? 'chip-ok' : v === 'Descartado' ? 'chip-gris' : 'chip-aviso') }],
    nuevoDefault: () => ({ estado: 'Pendiente', tipo: 'Demostración', fecha: u.hoy() })
  });

  /* ---------- Vistas ---------- */
  const est = { vista: 'panel' };
  function meta(etq, actual, objetivo, fmt, sub, icono) {
    const p = u.pct(actual, objetivo);
    return `<div class="tarjeta pila" style="gap:8px"><div class="fila entre"><span class="kpi-etq">${ic(icono)} ${esc(etq)}</span>${R.graf.anillo(p, { tam: 58, grosor: 6 })}</div><p class="kpi-val">${fmt(actual)} <span class="nota" style="font-size:14px">de ${fmt(objetivo)}</span></p>${ui.barra(p)}<p class="nota">${sub}</p></div>`;
  }
  function vPanel() {
    const m = H.metas(); const mes = u.mes(u.hoy()); const ult = H.ultimaMetrica();
    const meses = [...Array(6)].map((_, i) => u.mes(u.sumarMeses(mes + '-01', i - 5)));
    const fact = meses.map(H.facturado);
    const pros = db.lista('hc_prospectos'); const abiertos = pros.filter(p => !['ganado', 'perdido'].includes(p.etapa));
    const segs = db.lista('hc_seguimientos').filter(s => !s.hecho).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const vac = db.lista('hc_reclutamiento').filter(v => v.estado === 'abierta' || v.estado === 'proceso');
    const props = db.lista('hc_propuestas').filter(p => p.estado === 'enviada');
    const cont = db.lista('hc_contenido').filter(c => c.estado !== 'publicado' && c.fecha && c.fecha >= u.hoy()).sort((a, b) => a.fecha.localeCompare(b.fecha));
    return `<div class="rejilla g4" style="margin-bottom:18px">
        ${meta('Clientes activos', H.clientesActivos().length, m.clientes, v => u.num(v), `${abiertos.length} prospecto(s) en proceso`, 'persona')}
        ${meta('Facturación del mes', H.facturado(mes), m.facturacion, v => u.mon(v, 0), 'Ingresos del libro HumanConnect en Finanzas', 'finanzas')}
        ${meta('Banco de Elegibles', ult ? ult.candidatos || 0 : 0, m.candidatos, v => u.num(v), ult ? `Medido el ${esc(u.fmtFecha(ult.fecha))}` : 'Registra una medición', 'humanconnect')}
        ${meta('Seguidores orgánicos', ult ? ult.seguidores || 0 : 0, m.seguidores, v => u.num(v), ult ? `Medido el ${esc(u.fmtFecha(ult.fecha))}` : 'Registra una medición', 'corazon')}
      </div>
      <div class="rejilla g2">
        <div class="tarjeta"><h3>Facturación · últimos 6 meses</h3>${R.graf.barras({ etiquetas: meses.map(x => u.MESES_C[+x.slice(5) - 1]), series: [{ nombre: 'Facturado', color: '#7A2E3A', valores: fact }], meta: m.facturacion, metaEtq: 'Meta ' + u.mon(m.facturacion, 0), formato: v => u.mon(v, 0) })}<p class="nota"><a href="#finanzas" data-acc="irFinanzas">Registrar un ingreso de HumanConnect</a></p></div>
        <div class="tarjeta"><h3>Embudo comercial</h3>${Object.entries(ETAPAS).map(([k, n]) => { const c = pros.filter(p => p.etapa === k).length; return `<div class="mini-fila"><span>${esc(n)}</span><span class="fila" style="gap:8px;flex:1;justify-content:flex-end"><span style="flex:0 1 140px">${ui.barra(u.pct(c, pros.length || 1), k === 'perdido' ? 'claro' : '')}</span><b>${c}</b></span></div>`; }).join('')}
          <p class="nota" style="margin-top:8px">Valor estimado en proceso: <b>${u.mon(u.suma(abiertos, p => p.valorEstimado), 0)}</b> · ${props.length} propuesta(s) esperando respuesta</p></div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>Seguimientos pendientes</h3>${ui.btn('Nuevo', 'crud-nuevo', { clase: 'btn-sec btn-peq', icono: 'mas', attrs: 'data-col="hc_seguimientos"' })}</div>${segs.length ? segs.slice(0, 6).map(s => `<div class="mini-fila"><span>${ui.check(false, 'segHecho', `data-id="${s.id}"`, 'Marcar como hecho')}<span>${esc(s.con)} <span class="nota">· ${esc(u.recorte(s.resumen, 40))}</span></span></span><span class="${s.fecha < u.hoy() ? 'chip chip-mal' : 'nota'}">${esc(u.relativo(s.fecha))}</span></div>`).join('') : '<p class="nota">Al día con tus seguimientos.</p>'}</div>
        <div class="tarjeta"><h3>Reclutamiento y contenido</h3><p><b>${vac.length}</b> <span class="nota">vacante(s) abiertas · ${u.num(u.suma(vac, v => v.vacantes || 1))} plaza(s)</span></p>${vac.slice(0, 3).map(v => `<div class="mini-fila"><span>${esc(v.puesto)} <span class="nota">· ${esc(v.cliente || '')}</span></span><span class="nota">${v.fechaApertura ? u.diasEntre(v.fechaApertura, u.hoy()) + ' días' : ''}</span></div>`).join('')}
          <p style="margin-top:10px"><b>${cont.length}</b> <span class="nota">contenido(s) programado(s)</span></p>${cont.slice(0, 3).map(c => `<div class="mini-fila"><span>${esc(c.titulo)} <span class="nota">· ${esc(c.plataforma)}</span></span><span class="nota">${esc(u.fmtFecha(c.fecha, 'corta'))}</span></div>`).join('')}</div>
      </div>`;
  }
  function vProspectos() {
    const pros = db.lista('hc_prospectos');
    return `<div class="tabla-herr"><h3>Embudo de prospectos</h3>${ui.btn('Nuevo prospecto', 'crud-nuevo', { clase: 'btn-primario', icono: 'mas', attrs: 'data-col="hc_prospectos"' })}</div>
      <div class="embudo">${Object.entries(ETAPAS).map(([k, n]) => { const l = pros.filter(p => p.etapa === k); return `<section class="embudo-col"><h4>${esc(n)} <span class="nota">${l.length}</span></h4>${l.map(p => `
        <div class="tarjeta embudo-tarjeta"><button type="button" class="enlace" style="text-decoration:none;color:inherit;text-align:left" data-acc="crud-editar" data-col="hc_prospectos" data-id="${p.id}"><b>${esc(p.nombre)}</b>${ui.ejemplo(p)}</button>
          ${p.proximoPaso ? `<p class="nota">${esc(p.proximoPaso)}${p.fechaProximo ? ' · ' + esc(u.relativo(p.fechaProximo)) : ''}</p>` : ''}${p.valorEstimado ? `<p class="nota">${esc(u.mon(p.valorEstimado, 0))}</p>` : ''}
          <select class="campo campo-peq" data-cambio="etapa" data-id="${p.id}" aria-label="Mover a otra etapa">${Object.entries(ETAPAS).map(([e, t]) => `<option value="${e}" ${e === p.etapa ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
          ${k === 'ganado' && !db.lista('hc_clientes').some(c => c.nombre === p.nombre) ? `<button type="button" class="btn btn-primario btn-peq" data-acc="aCliente" data-id="${p.id}">Convertir en cliente</button>` : ''}</div>`).join('') || '<p class="nota">—</p>'}</section>`; }).join('')}</div>
      <div class="seccion">${R.crud.tabla('hc_prospectos', { titulo: 'Todos los prospectos' })}</div>`;
  }
  function vIndicadores() {
    const l = db.lista('hc_metricas').slice().sort((a, b) => a.fecha.localeCompare(b.fecha)); const m = H.metas();
    return `<div class="rejilla g2" style="margin-bottom:18px"><div class="tarjeta"><h3>Banco de Elegibles</h3>${l.length ? R.graf.linea({ etiquetas: l.map(x => u.fmtFecha(x.fecha, 'corta')), valores: l.map(x => x.candidatos ?? null), formato: v => u.num(v) }) : '<p class="nota">Sin mediciones.</p>'}<p class="nota">Meta: ${u.num(m.candidatos)} candidatos</p></div>
      <div class="tarjeta"><h3>Seguidores orgánicos</h3>${l.length ? R.graf.linea({ etiquetas: l.map(x => u.fmtFecha(x.fecha, 'corta')), valores: l.map(x => x.seguidores ?? null), color: '#C98B9A', formato: v => u.num(v) }) : '<p class="nota">Sin mediciones.</p>'}<p class="nota">Meta: ${u.num(m.seguidores)} seguidores</p></div></div>
      ${R.crud.tabla('hc_metricas', { titulo: 'Mediciones', vacio: 'Registra cada semana o cada mes cuántos candidatos y seguidores tienes.' })}`;
  }
  function vIngresos() {
    const l = R.finanzas.movs('humanconnect').filter(m => m.tipo === 'ingreso').sort((a, b) => b.fecha.localeCompare(a.fecha));
    return `<div class="alerta info" style="margin-bottom:14px">${ic('finanzas')}<span>Los ingresos de HumanConnect se registran en Finanzas, libro «HumanConnect», separados de tus finanzas personales y familiares.</span></div>
      <div class="tabla-herr"><h3>Ingresos de HumanConnect</h3><button type="button" class="btn btn-primario" data-acc="nuevoIngreso">${ic('mas')}Registrar ingreso</button></div>
      ${l.length ? `<div class="tabla-caja"><table class="tabla"><thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th class="num">Monto</th></tr></thead><tbody>${l.map(m => `<tr><td data-l="Fecha">${esc(u.fmtFecha(m.fecha))}</td><td data-l="Descripción">${esc(m.descripcion)}${ui.ejemplo(m)}</td><td data-l="Categoría">${esc(m.categoria)}</td><td class="num" data-l="Monto"><b>${u.mon(m.monto)}</b></td></tr>`).join('')}</tbody></table></div>` : ui.vacio('Sin ingresos registrados.')}`;
  }

  const VISTAS = [['panel', 'Panel'], ['clientes', 'Clientes'], ['prospectos', 'Prospectos'], ['propuestas', 'Propuestas'], ['seguimientos', 'Seguimientos'], ['servicios', 'Servicios'], ['reclutamiento', 'Reclutamiento'], ['indicadores', 'Banco de Elegibles y redes'], ['contenido', 'Contenido'], ['hcc360', 'HCC360°'], ['ingresos', 'Ingresos']];
  R.mod.humanconnect = {
    render(el) {
      el.innerHTML = ui.cabecera('HumanConnect Consulting', 'Clientes, ventas, reclutamiento, marca y HCC360° en un solo lugar.', ui.btn('Editar metas', 'metas', { icono: 'metas' }), 'HumanConnect')
        + ui.pestanas(VISTAS, est.vista, 'vista')
        + ({
          panel: vPanel, prospectos: vProspectos, indicadores: vIndicadores, ingresos: vIngresos,
          clientes: () => R.crud.tabla('hc_clientes', { titulo: 'Mis clientes' }), propuestas: () => R.crud.tabla('hc_propuestas', { titulo: 'Propuestas comerciales' }),
          seguimientos: () => R.crud.tabla('hc_seguimientos', { titulo: 'Seguimientos', extraAcciones: r => r.hecho ? '' : ui.btnIc('check', 'segHecho', 'Marcar como hecho', `data-id="${r.id}"`) }),
          servicios: () => R.crud.tabla('hc_servicios', { titulo: 'Mis servicios' }), reclutamiento: () => R.crud.tabla('hc_reclutamiento', { titulo: 'Vacantes y procesos de reclutamiento' }),
          contenido: () => R.crud.tabla('hc_contenido', { titulo: 'Calendario de contenido' }), hcc360: () => R.crud.tabla('hc_hcc360', { titulo: 'HCC360° · Gestión Humana 360°' })
        }[est.vista])();
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      segHecho: b => { db.actualizar('hc_seguimientos', b.dataset.id, { hecho: true }); },
      aCliente: b => { const p = db.obtener('hc_prospectos', b.dataset.id); R.crud.editar('hc_clientes', null, { nombre: p.nombre, contacto: p.contacto, servicio: p.servicio, montoMensual: p.valorEstimado, notas: p.notas }); return false; },
      nuevoIngreso: () => { R.finanzas.editarMov(null, { tipo: 'ingreso', libro: 'humanconnect', categoria: 'Clientes HumanConnect' }); return false; },
      irFinanzas: () => { db.ajustar('finanzaActiva', 'humanconnect'); R.app.ir('finanzas'); return false; },
      metas: () => {
        ui.editar({
          titulo: 'Metas de HumanConnect', ancho: 'estrecho',
          campos: [{ k: 'clientes', l: 'Clientes activos', t: 'number', min: 0, req: true, ancho: 'medio' }, { k: 'facturacion', l: 'Facturación mensual (RD$)', t: 'dinero', req: true, ancho: 'medio' }, { k: 'candidatos', l: 'Candidatos en el Banco de Elegibles', t: 'number', min: 0, req: true, ancho: 'medio' }, { k: 'seguidores', l: 'Seguidores orgánicos', t: 'number', min: 0, req: true, ancho: 'medio' }],
          valores: H.metas(), guardar: v => { db.ajustar('hcMetas', v); return true; }
        });
        return false;
      }
    },
    cambios: { etapa: el => { db.actualizar('hc_prospectos', el.dataset.id, { etapa: el.value }); if (el.value === 'ganado') ui.celebrar('¡Nuevo negocio ganado!'); } },
    buscar: q => {
      const out = [];
      [['hc_clientes', 'Cliente', 'nombre', 'clientes'], ['hc_prospectos', 'Prospecto', 'nombre', 'prospectos'], ['hc_propuestas', 'Propuesta', 'cliente', 'propuestas'], ['hc_seguimientos', 'Seguimiento', 'con', 'seguimientos'], ['hc_reclutamiento', 'Vacante', 'puesto', 'reclutamiento'], ['hc_contenido', 'Contenido', 'titulo', 'contenido'], ['hc_hcc360', 'HCC360°', 'titulo', 'hcc360'], ['hc_servicios', 'Servicio', 'nombre', 'servicios']]
        .forEach(([col, tipo, k, vista]) => db.lista(col).filter(r => u.contiene(Object.values(r).filter(v => typeof v === 'string').join(' '), q)).forEach(r => out.push({ titulo: r[k], sub: 'HumanConnect · ' + tipo, abrir: () => { est.vista = vista; R.app.ir('humanconnect'); R.crud.editar(col, r.id); } })));
      return out;
    }
  };
})();
