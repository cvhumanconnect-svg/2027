/* ==========================================================================
   Devocional · Mi espacio con Dios (privado)
   La app NUNCA genera citas ni versículos: el texto bíblico lo escribes tú,
   copiado de tu Biblia.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const PREGUNTAS = [
    ['lectura', 'Lectura', 'Ej.: Proverbios 3'], ['versiculo', 'Versículo', 'Cópialo de tu Biblia, con su referencia'],
    ['aprendi', '¿Qué aprendí?'], ['ensenando', '¿Qué me está enseñando Dios?'], ['aplico', '¿Cómo aplico esto a mi vida?'],
    ['agradezco', '¿Por qué agradezco hoy?'], ['oracion', 'Mi oración']
  ];

  const D = R.devocional = {};
  D.entrada = f => db.lista('devocional').find(e => e.fecha === f) || null;
  D.hecho = f => !!D.entrada(f);
  D.siguienteCapitulo = () => {
    for (const p of db.lista('planesLectura').filter(p => !p.archivado)) {
      const i = (p.capitulos || []).findIndex(c => !c.hecho);
      if (i >= 0) return { plan: p, i, ref: p.capitulos[i].ref };
    }
    return null;
  };
  D.marcarCapitulo = (planId, i) => {
    const p = db.obtener('planesLectura', planId); const c = p.capitulos[i];
    c.hecho = !c.hecho; c.fecha = c.hecho ? u.hoy() : null; db.actualizar('planesLectura', p.id, { capitulos: p.capitulos });
    const clave = `cap:${p.id}:${i}`;
    c.hecho ? pts.otorgar(clave, pts.ACCIONES.capitulo.p, 'Lectura: ' + c.ref, null) : pts.retirar(clave);
  };

  /** Capítulos marcados como leídos en una fecha (de todos los planes). */
  D.leidosEn = f => db.lista('planesLectura').flatMap(p => (p.capitulos || []).filter(c => c.hecho && c.fecha === f).map(c => c.ref));
  /** Abre el devocional de un día (desde la Agenda o Inicio). */
  D.abrir = f => { est.fecha = f > u.hoy() ? u.hoy() : f; est.borr = null; est.paso = D.entrada(est.fecha) ? PASOS.length : 0; est.vista = 'hoy'; R.app.ir('devocional'); };
  /** Bloque «Mi devocional» para otras secciones. Sin PIN abierto no muestra textos, solo si está hecho. */
  D.bloque = (f, clase) => {
    const hoy = u.hoy(); const e = D.entrada(f); const priv = R.app.bloqueado && R.app.bloqueado();
    const leidos = D.leidosEn(f); const sig = f === hoy ? D.siguienteCapitulo() : null;
    let h = '<div class="dvb ' + (clase || '') + '"><p class="dvb-est ' + (e ? 'ok' : '') + '">' + (e ? ic('check') + 'Devocional hecho' : f > hoy ? 'Lo podrás escribir ese día' : 'Devocional sin escribir') + '</p>';
    if (e && e.lectura && !priv) h += '<p class="dvb-l">' + esc(e.lectura) + '</p>';
    if (leidos.length && !priv) h += '<p class="dvb-n">Leíste: ' + esc(leidos.join(', ')) + '</p>';
    if (sig && !priv) h += '<p class="dvb-n">Lectura de hoy: <b>' + esc(sig.ref) + '</b></p>';
    h += '<div class="dvb-acc">';
    if (f <= hoy) h += '<button type="button" class="btn btn-texto btn-peq" data-acc="abrirDev" data-f="' + f + '">' + (e ? 'Ver mi devocional' : 'Hacer mi devocional') + '</button>';
    if (sig && !priv) h += '<button type="button" class="btn btn-texto btn-peq" data-acc="capDev" data-p="' + sig.plan.id + '" data-c="' + sig.i + '">' + ic('check') + 'Leí ' + esc(sig.ref) + '</button>';
    return h + '</div></div>';
  };

  R.crud.def('peticiones', {
    nombre: 'petición', nuevo: 'Nueva petición',
    campos: [{ k: 'texto', l: 'Mi petición', t: 'textarea', req: true }, { k: 'fecha', l: 'Desde', t: 'date', ancho: 'medio' }, { k: 'por', l: 'Por quién o por qué', ancho: 'medio' },
      { k: 'contestada', l: 'Ya fue contestada', t: 'check', ancho: 'medio' }, { k: 'fechaRespuesta', l: 'Fecha de respuesta', t: 'date', ancho: 'medio' }, { k: 'respuesta', l: '¿Cómo respondió Dios?', t: 'textarea' }],
    columnas: [{ k: 'texto', l: 'Petición' }], nuevoDefault: () => ({ fecha: u.hoy() })
  });
  R.crud.def('iglesia', {
    nombre: 'asistencia', nuevo: 'Registrar asistencia',
    campos: [{ k: 'fecha', l: 'Fecha', t: 'date', req: true, ancho: 'tercio' }, { k: 'lugar', l: 'Iglesia o lugar', ancho: 'tercio' }, { k: 'predicador', l: 'Predicador(a)', ancho: 'tercio' },
      { k: 'tema', l: 'Tema del sermón', ancho: 'medio' }, { k: 'pasaje', l: 'Pasaje(s)', ancho: 'medio' }, { k: 'notas', l: 'Notas del sermón', t: 'textarea', filas: 5 }, { k: 'aprendizaje', l: 'Aprendizaje espiritual', t: 'textarea', filas: 2 }],
    columnas: [{ k: 'fecha', l: 'Fecha', fmt: v => esc(u.fmtFecha(v)) }, { k: 'lugar', l: 'Lugar' }, { k: 'tema', l: 'Tema' }, { k: 'aprendizaje', l: 'Aprendizaje', fmt: v => esc(u.recorte(v, 80)) }],
    orden: (a, b) => b.fecha.localeCompare(a.fecha), nuevoDefault: () => ({ fecha: u.hoy() })
  });

  /* Mis versículos: los escribes tú, copiados de tu Biblia, y los ordenas por tema. */
  const TEMAS = ['Fe', 'Paz', 'Sabiduría', 'Fortaleza', 'Provisión', 'Familia', 'Trabajo', 'Amor', 'Esperanza', 'Gratitud', 'Perdón', 'Otro'];
  R.crud.def('versiculos', {
    nombre: 'versículo', nuevo: 'Nuevo versículo', ancho: 'estrecho',
    campos: () => [{ k: 'referencia', l: 'Cita', req: true, ph: 'Ej.: Juan 3:16', ancho: 'medio', ayuda: R.biblia.cargada() ? 'Escribe la cita y el texto aparece solo, de tu Biblia.' : '' },
      { k: 'tema', l: 'Tema', t: 'select', op: () => TEMAS.map(t => [t, t]), def: 'Fe', ancho: 'medio' },
      { k: 'texto', l: 'Texto del versículo', t: 'textarea', req: true, ayuda: R.biblia.cargada() ? '' : 'Cópialo tal como aparece en tu Biblia.' },
      { k: 'nota', l: '¿Por qué me habla este versículo?', t: 'textarea', filas: 2 },
      { k: 'sentir', l: 'Para cuando me siento… (opcional)', t: 'select', op: () => [['', 'Ninguno']].concat(SENTIRES().map(s => [s.k, s.n])), def: '' }],
    alAbrir: (m, form) => conCita(form),
    columnas: [{ k: 'texto', l: 'Versículo' }, { k: 'referencia', l: 'Referencia' }, { k: 'tema', l: 'Tema' }, { k: 'nota', l: 'Nota' }]
  });
  const normal = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
  /* «Cómo me siento»: los sentimientos y sus versículos viven en js/sentir.js (texto de la RV1909). */
  const SENTIRES = () => (R.SENTIR || []).flatMap(g => g.items);
  const sentirDe = k => SENTIRES().find(s => s.k === k);
  const TEMA_SENTIR = { dinero: 'Provisión', familia: 'Familia', trabajo: 'Trabajo', culpable: 'Perdón', arrepentida: 'Perdón', herida: 'Perdón', rumbo: 'Sabiduría', amada: 'Amor', miedo: 'Fortaleza', tentada: 'Fortaleza', cansada: 'Fortaleza', feliz: 'Gratitud', logro: 'Gratitud', nerviosa: 'Paz', agobiada: 'Paz', enojada: 'Paz', impaciente: 'Fe', insegura: 'Fe', envidia: 'Amor' };
  /* Al escribir la cita en un formulario, trae el texto de la Biblia cargada (si el texto está vacío o lo puso la app). */
  function conCita(form) {
    if (!R.biblia.cargada()) return;
    const ref = form.querySelector('#f-referencia'), tx = form.querySelector('#f-texto'); if (!ref || !tx) return;
    let puesto = null; const aviso = document.createElement('p'); aviso.className = 'dv-cita-aviso'; ref.parentNode.appendChild(aviso);
    const revisar = u.debounce(async () => {
      const ci = R.biblia.cita(ref.value.replace(/\(.*\)\s*$/, ''));
      if (!ref.value.trim()) { aviso.textContent = ''; return; }
      if (!ci || !ci.v1) { aviso.textContent = ci ? 'Agrega el versículo, por ejemplo ' + ci.n + ' ' + ci.cap + ':1' : 'No reconozco esa cita todavía.'; aviso.className = 'dv-cita-aviso'; return; }
      const r = await R.biblia.texto(ci);
      if (!r) { aviso.textContent = 'Ese versículo no existe en ' + ci.n + ' ' + ci.cap + '.'; aviso.className = 'dv-cita-aviso'; return; }
      if (!tx.value.trim() || tx.value === puesto) { tx.value = r.texto; puesto = r.texto; }
      aviso.textContent = '✓ ' + r.ref; aviso.className = 'dv-cita-aviso ok';
    }, 350);
    ref.addEventListener('input', revisar); ref.addEventListener('blur', () => { const ci = R.biblia.cita(ref.value); const m = R.biblia.meta(); if (ci && ci.v1 && m && m.sigla && !/\(/.test(ref.value)) ref.value = ref.value.trim() + ' (' + m.sigla + ')'; });
  }
  const versGuardado = v => v && v.texto ? db.lista('versiculos').find(x => normal(x.texto) === normal(v.texto)) : null;

  /* Planes listos: solo el libro y su número real de capítulos. La app no escribe texto bíblico. */
  const LISTOS = [
    { id: 'proverbios', nombre: 'Proverbios en un mes', libro: 'Proverbios', n: 31, ilu: 'libro', frase: 'Un capítulo de sabiduría por día.' },
    { id: 'salmos', nombre: 'Salmos, uno por día', libro: 'Salmos', n: 150, ilu: 'luna', frase: 'Oración y alabanza para cada día.' },
    { id: 'juan', nombre: 'El Evangelio de Juan', libro: 'Juan', n: 21, ilu: 'vela', frase: 'Conocer a Jesús, capítulo a capítulo.' },
    { id: 'marcos', nombre: 'El Evangelio de Marcos', libro: 'Marcos', n: 16, ilu: 'sol', frase: 'El evangelio más breve.' },
    { id: 'genesis', nombre: 'Génesis', libro: 'Génesis', n: 50, ilu: 'hoja', frase: 'Los comienzos.' },
    { id: 'romanos', nombre: 'Romanos', libro: 'Romanos', n: 16, ilu: 'pluma', frase: 'La carta de la gracia.' },
    { id: 'filipenses', nombre: 'Filipenses', libro: 'Filipenses', n: 4, ilu: 'flor', frase: 'La carta del gozo, en cuatro días.' },
    { id: 'santiago', nombre: 'Santiago', libro: 'Santiago', n: 5, ilu: 'estrella', frase: 'Una fe que se vive, en cinco días.' }
  ];
  const planListo = L => db.lista('planesLectura').find(p => p.listo === L.id || normal(p.nombre) === normal(L.nombre));

  const est = { vista: 'hoy', fecha: u.hoy(), q: '', paso: 0, borr: null, tema: '', qv: '', sentir: '', bq: '', bAmb: 'todo', bibV: 0 };
  /* Pasos del devocional guiado: las mismas 7 preguntas de siempre, repartidas en 5 pasos. */
  const PASOS = [
    { n: 'Leer', ilu: 'libro', campos: ['lectura', 'versiculo'], frase: 'Lee con calma tu pasaje de hoy.' },
    { n: 'Meditar', ilu: 'luna', campos: ['aprendi', 'ensenando'], frase: 'Piensa en lo que leíste.' },
    { n: 'Aplicar', ilu: 'hoja', campos: ['aplico'], frase: 'Llévalo a tu día.' },
    { n: 'Orar', ilu: 'vela', campos: ['oracion'], frase: 'Habla con Dios.' },
    { n: 'Agradecer', ilu: 'flor', campos: ['agradezco'], frase: 'Cierra dando gracias.' }
  ];
  const PREG = Object.fromEntries(PREGUNTAS.map(([k, l, ph]) => [k, { l, ph }]));
  const DIAS_SEM = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /* Borrador del día: lo que hay guardado + lo que vas escribiendo. Se guarda solo. */
  function borrador() {
    if (!est.borr || est.borr.fecha !== est.fecha) {
      const e = D.entrada(est.fecha) || {}; est.borr = { fecha: est.fecha };
      PREGUNTAS.forEach(([k]) => { est.borr[k] = e[k] || ''; });
    }
    return est.borr;
  }
  const pasoHecho = (b, p) => PASOS[p].campos.some(k => String(b[k] || '').trim());
  function guardarBorrador() {
    const b = borrador(); const datos = { fecha: est.fecha };
    PREGUNTAS.forEach(([k]) => { datos[k] = String(b[k] || '').trim(); });
    const ya = D.entrada(est.fecha);
    if (!PREGUNTAS.some(([k]) => datos[k])) return !!ya;
    ya ? db.actualizar('devocional', ya.id, Object.assign(datos, { ejemplo: false })) : db.crear('devocional', datos);
    pts.otorgar('dev:' + est.fecha, pts.ACCIONES.devocional.p, 'Devocional', 'devocional', est.fecha);
    return true;
  }

  function lineaDev() {
    const V = [['hoy', 'Hoy'], ['sentir', 'Cómo me siento'], ['versiculos', 'Mis versículos'], ['biblia', 'Mi Biblia'], ['entradas', 'Mis entradas'], ['peticiones', 'Oraciones'], ['planes', 'Planes de lectura'], ['iglesia', 'Iglesia y sermones'], ['gratitud', 'Gratitud']];
    return '<div class="mt-linea-caja"><nav class="mt-linea" aria-label="Secciones del devocional">' + V.map(([k, n]) => '<button type="button" class="' + (est.vista === k ? 'on' : '') + '" data-acc="vista" data-v="' + k + '"' + (est.vista === k ? ' aria-current="page"' : '') + '>' + n + '</button>').join('') + '</nav></div>';
  }

  function tarjetaVersiculo() {
    const v = db.ajustes().versiculo || {};
    return '<section class="dv-vers"><p class="dv-et">Versículo que escribiste</p>'
      + (v.texto ? '<p class="dv-vers-t">' + esc(v.texto) + '</p><p class="dv-vers-r">' + esc(v.referencia || '') + (v.fecha && v.fecha !== u.hoy() ? ' · escrito el ' + esc(u.fmtFecha(v.fecha)) : '') + '</p>'
        : '<p class="dv-vers-vacio">Escribe el versículo que quieres meditar, copiado de tu Biblia. La app no genera citas.</p>')
      + '<div class="dv-vers-acc"><button type="button" class="dv-vers-btn" data-acc="versiculo">' + ic('editar') + (v.texto ? 'Cambiar versículo' : 'Escribir versículo') + '</button>'
      + (v.texto ? (versGuardado(v) ? '<button type="button" class="dv-vers-ya" data-acc="vista" data-v="versiculos">' + ic('check') + 'Está en Mis versículos</button>' : '<button type="button" class="dv-vers-btn" data-acc="guardarVers">' + ic('mas') + 'Guardar en Mis versículos</button>') : '')
      + '</div></section>';
  }

  function pasos(b) {
    return '<ol class="dv-pasos">' + PASOS.map((p, i) => {
      const cls = i === est.paso ? 'on' : pasoHecho(b, i) ? 'hecho' : '';
      return '<li class="' + cls + '"><button type="button" data-acc="paso" data-i="' + i + '"' + (i === est.paso ? ' aria-current="step"' : '') + '><span class="dv-paso-c">' + (cls === 'hecho' ? ic('check') : R.ilu(p.ilu, 'sin-borde')) + '</span><span class="dv-paso-n">' + p.n + '</span></button></li>';
    }).join('') + '</ol>';
  }

  function campo(k, b) {
    const q = PREG[k]; const linea = k === 'lectura';
    return '<div class="dv-preg"><label for="dv-' + k + '">' + esc(q.l) + '</label>'
      + (linea ? '<input class="dv-escribe" id="dv-' + k + '" data-entrada="campo" data-k="' + k + '" value="' + esc(b[k]) + '" placeholder="' + esc(q.ph || '') + '">'
        : '<textarea class="dv-escribe" id="dv-' + k + '" data-entrada="campo" data-k="' + k + '" rows="' + (k === 'versiculo' ? 3 : 4) + '" placeholder="' + esc(q.ph || 'Escribe aquí…') + '">' + esc(b[k]) + '</textarea>') + '</div>';
  }

  function hoja(b) {
    if (est.paso >= PASOS.length) return resumenDia(b);
    const p = PASOS[est.paso]; const sig = D.siguienteCapitulo(); const v = db.ajustes().versiculo || {};
    let ayudas = '';
    if (est.paso === 0) {
      if (sig && !b.lectura) ayudas += '<button type="button" class="dv-sug" data-acc="usarLectura" data-r="' + esc(sig.ref) + '">Usar la lectura de tu plan: <b>' + esc(sig.ref) + '</b></button>';
      if (v.texto && !b.versiculo) ayudas += '<button type="button" class="dv-sug" data-acc="usarVersiculo">Usar el versículo que escribiste</button>';
    }
    let lectura = '';
    if (est.paso === 0 && R.biblia.cargada()) {
      const ci = R.biblia.cita(b.lectura) || (sig ? R.biblia.cita(sig.ref) : null);
      if (ci) lectura = '<details class="dv-bib-paso" open><summary>' + R.ilu('libro', 'sin-borde') + '<span>Leer <b>' + esc(ci.n + ' ' + ci.cap + (ci.v1 ? ':' + ci.v1 + (ci.v2 ? '-' + ci.v2 : '') : '')) + '</b> aquí</span></summary>'
        + '<div class="dv-bib-texto corto" data-biblia="' + ci.c + ':' + ci.cap + '"' + (ci.v1 ? ' data-v1="' + ci.v1 + '" data-v2="' + (ci.v2 || ci.v1) + '"' : '') + '><p class="nota">Abriendo…</p></div></details>';
    }
    const ultimo = est.paso === PASOS.length - 1;
    return '<div class="dv-hoja"><div class="dv-hoja-cab"><span class="dv-hoja-ilu">' + R.ilu(p.ilu, 'sin-borde') + '</span><div><p class="dv-et">Paso ' + (est.paso + 1) + ' de ' + PASOS.length + '</p><h2>' + p.n + '</h2><p class="nota">' + p.frase + '</p></div></div>'
      + (ayudas ? '<div class="dv-sugs">' + ayudas + '</div>' : '')
      + lectura
      + p.campos.map(k => campo(k, b)).join('')
      + '<div class="dv-hoja-pie">' + (est.paso > 0 ? '<button type="button" class="btn btn-texto" data-acc="paso" data-i="' + (est.paso - 1) + '">' + ic('izq') + 'Anterior</button>' : '<span></span>')
      + '<span class="dv-auto">Se guarda solo</span>'
      + '<button type="button" class="btn btn-primario" data-acc="paso" data-i="' + (est.paso + 1) + '">' + (ultimo ? ic('check') + 'Terminar' : 'Siguiente' + ic('der')) + '</button></div></div>';
  }

  function resumenDia(b) {
    const hay = PREGUNTAS.filter(([k]) => String(b[k] || '').trim());
    return '<div class="dv-hoja dv-fin"><div class="dv-hoja-cab"><span class="dv-hoja-ilu">' + R.ilu('flor', 'sin-borde') + '</span><div><p class="dv-et">' + esc(u.fmtFecha(est.fecha, 'larga')) + '</p><h2>' + (hay.length ? 'Tu devocional de este día' : 'Aún no has escrito nada') + '</h2></div></div>'
      + (hay.length ? '<div class="leer">' + hay.map(([k, l]) => '<p class="preg">' + esc(l) + '</p><p class="resp">' + esc(b[k]) + '</p>').join('') + '</div>' : '<p class="nota">Vuelve al primer paso para empezar.</p>')
      + '<div class="dv-hoja-pie"><button type="button" class="btn btn-sec" data-acc="paso" data-i="0">' + ic('editar') + 'Volver a escribir</button>'
      + (D.entrada(est.fecha) ? '<button type="button" class="btn btn-texto peligro" data-acc="eliminarEntrada">Eliminar este día</button>' : '') + '</div></div>';
  }

  function anilloPlan() {
    const sig = D.siguienteCapitulo();
    if (!sig) return '<div class="dv-lado"><p class="dv-et">Lectura de hoy</p><p class="nota">No tienes un plan de lectura activo.</p><button type="button" class="btn btn-texto btn-peq" data-acc="vista" data-v="planes">Crear un plan</button></div>';
    const t = sig.plan.capitulos.length, h = sig.plan.capitulos.filter(c => c.hecho).length, pc = u.pct(h, t);
    return '<div class="dv-lado dv-centro"><p class="dv-et">Lectura de hoy</p><div class="dv-anillo" style="--p:' + pc + '"><span>' + h + '<small>de ' + t + '</small></span></div>'
      + '<p class="dv-lect">' + esc(sig.ref) + '</p><p class="nota">' + esc(sig.plan.nombre) + '</p>'
      + '<button type="button" class="btn btn-sec btn-peq" data-acc="capitulo" data-p="' + sig.plan.id + '" data-c="' + sig.i + '">' + ic('check') + 'Marcar como leído</button></div>';
  }

  function mesDev() {
    const [a, m] = est.fecha.split('-').map(Number); 
    const nDias = new Date(a, m, 0).getDate(); const hueco = (new Date(a, m - 1, 1).getDay() + 6) % 7; const hoy = u.hoy();
    const hechos = new Set(db.lista('devocional').map(e => e.fecha)); let n = 0, celdas = '';
    for (let i = 0; i < hueco; i++) celdas += '<i></i>';
    for (let d = 1; d <= nDias; d++) {
      const f = a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); const h = hechos.has(f); if (h) n++;
      celdas += '<button type="button" class="dv-dia' + (h ? ' h' : '') + (f === est.fecha ? ' sel' : '') + (f > hoy ? ' fut' : '') + '" data-acc="dia" data-f="' + f + '" title="' + esc(u.fmtFecha(f)) + (h ? ' · con devocional' : '') + '"' + (f > hoy ? ' disabled' : '') + '>' + d + '</button>';
    }
    const con = db.lista('peticiones').filter(x => x.contestada).length, igl = db.lista('iglesia').filter(x => x.fecha >= u.sumarDias(hoy, -29)).length;
    return '<div class="dv-lado"><p class="dv-et">' + MESES[m - 1] + ' ' + a + '</p><div class="dv-mes">' + DIAS_SEM.map(x => '<b>' + x + '</b>').join('') + celdas + '</div>'
      + '<p class="nota dv-mes-n">' + n + ' día' + (n === 1 ? '' : 's') + ' con devocional. Sin rachas: cada día cuenta por sí solo.</p>'
      + '<p class="nota">' + con + ' oración' + (con === 1 ? '' : 'es') + ' contestada' + (con === 1 ? '' : 's') + ' · ' + igl + ' visita' + (igl === 1 ? '' : 's') + ' a la iglesia en 30 días</p></div>';
  }

  function vHoy() {
    const b = borrador();
    return '<div class="dv-hoy"><div class="dv-centro-col">' + tarjetaVersiculo()
      + '<div class="dv-fecha"><button type="button" class="btn-ic" data-acc="diaPaso" data-v="-1" aria-label="Día anterior">' + ic('izq') + '</button><label><span class="sr">Fecha del devocional</span><input type="date" class="campo" value="' + esc(est.fecha) + '" max="' + u.hoy() + '" data-cambio="fecha"></label>'
      + (est.fecha < u.hoy() ? '<button type="button" class="btn-ic" data-acc="diaPaso" data-v="1" aria-label="Día siguiente">' + ic('der') + '</button><button type="button" class="btn btn-texto btn-peq" data-acc="dia" data-f="' + u.hoy() + '">Hoy</button>' : '')
      + '<span class="dv-fecha-l">' + esc(u.fmtFecha(est.fecha, 'larga')) + '</span></div>'
      + pasos(b) + hoja(b) + '</div><aside class="dv-lado-col">' + anilloPlan() + mesDev() + '</aside></div>';
  }

  function vEntradas() {
    let l = db.lista('devocional').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (est.q) l = l.filter(e => u.contiene(PREGUNTAS.map(([k]) => e[k] || '').join(' '), est.q));
    const grupos = {}; l.forEach(e => { const k = e.fecha.slice(0, 7); (grupos[k] = grupos[k] || []).push(e); });
    return '<div class="filtros"><input class="campo campo-busca" type="search" id="dv-q" placeholder="Buscar en mis devocionales…" value="' + esc(est.q) + '" data-entrada="q" aria-label="Buscar en mis devocionales"></div>'
      + (l.length ? '<div class="dv-libreta">' + Object.keys(grupos).map(k => { const [a, m] = k.split('-').map(Number);
        return '<section class="dv-lib-mes"><h3>' + MESES[m - 1] + ' <em>' + a + '</em></h3>' + grupos[k].map(e => {
          const d = new Date(e.fecha + 'T12:00:00');
          return '<button type="button" class="dv-pag" data-acc="ver" data-f="' + e.fecha + '"><span class="dv-pag-d"><b>' + d.getDate() + '</b>' + esc(u.fmtFecha(e.fecha, 'larga').split(',')[0]) + '</span><span class="dv-pag-c"><span class="dv-pag-t">' + esc(e.lectura || 'Devocional') + ui.ejemplo(e) + '</span><span class="dv-pag-x">' + esc(u.recorte(e.aprendi || e.ensenando || e.aplico || e.oracion || e.agradezco || e.versiculo, 150)) + '</span></span></button>';
        }).join('') + '</section>'; }).join('') + '</div>' : ui.vacio(est.q ? 'No hay devocionales con esa búsqueda.' : 'Todavía no hay devocionales. Empieza en «Hoy».'));
  }
  function vSentir() {
    const s = est.sentir && sentirDe(est.sentir);
    if (!s) return '<div class="dv-sn"><div class="dv-sn-cab"><h2 class="dv-tit">¿Cómo te sientes hoy?</h2><p class="nota">Elige lo que más se parece a lo que sientes y encuentra palabras de Dios para este momento.</p></div>'
      + (R.SENTIR || []).map(g => '<section class="dv-sn-grupo"><h3 class="dv-sn-g">' + esc(g.g) + '</h3><div class="dv-sn-rej">'
        + g.items.map(x => '<button type="button" class="dv-sn-t" data-acc="sentir" data-k="' + x.k + '">' + R.ilu(x.ilu, 'sin-borde') + '<span>' + esc(x.n) + '</span></button>').join('') + '</div></section>').join('') + '</div>';
    const sug = s.vs.map(([, t]) => normal(t)); const mios = db.lista('versiculos').filter(v => v.sentir === s.k && !sug.includes(normal(v.texto)));
    const sig = (R.biblia.meta() || {}).sigla || 'RV1909';
    const tarjeta = ([ref, t], i) => {
      const ya = versGuardado({ texto: t });
      return '<article class="dv-sn-v"><p class="dv-sn-vt">' + esc(t) + '</p><p class="dv-sn-vr">' + esc(ref) + ' <small>(' + esc(sig) + ')</small></p><div class="dv-sn-va">'
        + '<button type="button" class="btn btn-texto btn-peq" data-acc="sentirMeditar" data-i="' + i + '">' + ic('corazon') + 'Meditarlo hoy</button>'
        + (ya ? '<span class="dv-sn-ya">' + ic('check') + 'En Mis versículos</span>' : '<button type="button" class="btn btn-texto btn-peq" data-acc="sentirGuardar" data-i="' + i + '">' + ic('mas') + 'Guardar en Mis versículos</button>') + '</div></article>';
    };
    return '<div class="dv-sn">'
      + '<button type="button" class="btn btn-texto" data-acc="sentir" data-k="">' + ic('izq') + 'Todos los sentimientos</button>'
      + '<header class="dv-sn-h">' + R.ilu(s.ilu, 'sin-borde') + '<div><p class="dv-et">Cuando me siento</p><h2 class="dv-tit">' + esc(s.n) + '</h2><p class="dv-sn-acoge">' + esc(s.acoge) + '</p></div></header>'
      + '<div class="dv-sn-lista">' + s.vs.map(tarjeta).join('') + '</div>'
      + '<section class="dv-sn-mios"><div class="dv-sn-mh"><h3>Mis versículos para este momento</h3>' + ui.btn('Agregar uno mío', 'sentirMio', { clase: 'btn-sec btn-peq', icono: 'mas' }) + '</div>'
      + (mios.length ? '<div class="dv-sn-lista">' + mios.map(v => '<article class="dv-sn-v mio"><p class="dv-sn-vt">' + esc(v.texto) + '</p><p class="dv-sn-vr">' + esc(v.referencia || '') + '</p>' + (v.nota ? '<p class="dv-vc-n">' + esc(v.nota) + '</p>' : '') + '<div class="dv-sn-va"><button type="button" class="btn btn-texto btn-peq" data-acc="usarVers" data-id="' + v.id + '">' + ic('corazon') + 'Meditarlo hoy</button><span class="flex1"></span>' + ui.btnIc('editar', 'crud-editar', 'Editar versículo', 'data-col="versiculos" data-id="' + v.id + '"') + ui.btnIc('borrar', 'crud-eliminar', 'Eliminar versículo', 'data-col="versiculos" data-id="' + v.id + '"') + '</div></article>').join('') + '</div>'
        : '<p class="nota">Si tienes un versículo que te ayuda cuando te sientes así, guárdalo aquí.</p>') + '</section>'
      + '<div class="dv-sn-pie"><p>¿Quieres escribir lo que sientes?</p><button type="button" class="btn btn-sec" data-acc="sentirDiario">' + ic('editar') + 'Escribir en mi Diario</button></div>'
      + (s.apoyo ? '<p class="nota dv-sn-apoyo">Si este sentimiento dura muchos días, apóyate también en alguien de confianza o en un profesional.</p>' : '')
      + '</div>';
  }
  function vVersiculos() {
    const todos = db.lista('versiculos'); const v = db.ajustes().versiculo || {};
    let l = todos.slice().sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    if (est.tema) l = l.filter(x => (x.tema || 'Otro') === est.tema);
    if (est.qv) l = l.filter(x => u.contiene([x.texto, x.referencia, x.tema, x.nota].join(' '), est.qv));
    const cuenta = t => todos.filter(x => (x.tema || 'Otro') === t).length;
    const temas = TEMAS.filter(t => cuenta(t));
    const chips = '<div class="dv-temas" role="group" aria-label="Filtrar por tema"><button type="button" class="' + (!est.tema ? 'on' : '') + '" data-acc="tema" data-t="" aria-pressed="' + !est.tema + '">Todos <small>' + todos.length + '</small></button>'
      + temas.map(t => '<button type="button" class="' + (est.tema === t ? 'on' : '') + '" data-acc="tema" data-t="' + esc(t) + '" aria-pressed="' + (est.tema === t) + '">' + esc(t) + ' <small>' + cuenta(t) + '</small></button>').join('') + '</div>';
    const tarjeta = x => {
      const hoy = normal(v.texto) === normal(x.texto);
      return '<article class="dv-vc' + (hoy ? ' hoy' : '') + '"><p class="dv-vc-tema">' + esc(x.tema || 'Otro') + (x.sentir && sentirDe(x.sentir) ? ' · ' + esc(sentirDe(x.sentir).n.toLowerCase()) : '') + (hoy ? ' · <b>meditándolo ahora</b>' : '') + ui.ejemplo(x) + '</p>'
        + '<p class="dv-vc-t">' + esc(x.texto) + '</p><p class="dv-vc-r">' + esc(x.referencia || '') + '</p>'
        + (x.nota ? '<p class="dv-vc-n">' + esc(x.nota) + '</p>' : '')
        + '<div class="dv-vc-acc">' + (hoy ? '' : '<button type="button" class="btn btn-texto btn-peq" data-acc="usarVers" data-id="' + x.id + '">' + ic('corazon') + 'Meditarlo hoy</button>')
        + '<span class="flex1"></span>' + ui.btnIc('editar', 'crud-editar', 'Editar versículo', 'data-col="versiculos" data-id="' + x.id + '"') + ui.btnIc('borrar', 'crud-eliminar', 'Eliminar versículo', 'data-col="versiculos" data-id="' + x.id + '"') + '</div></article>';
    };
    return '<div class="dv-vh"><div><h2 class="dv-tit">Mis versículos</h2><p class="nota">Los que te hablan, guardados por tema. Los escribes tú, copiados de tu Biblia.</p></div>' + ui.btn('Nuevo versículo', 'crud-nuevo', { clase: 'btn-primario', icono: 'mas', attrs: 'data-col="versiculos"' }) + '</div>'
      + (todos.length ? '<div class="filtros"><input class="campo campo-busca" type="search" id="dv-qv" placeholder="Buscar en mis versículos…" value="' + esc(est.qv) + '" data-entrada="qv" aria-label="Buscar en mis versículos"></div>' + chips : '')
      + (l.length ? '<div class="dv-vgrid">' + l.map(tarjeta).join('') + '</div>'
        : ui.vacio(todos.length ? 'No hay versículos con ese tema o búsqueda.' : 'Aún no has guardado versículos. Usa «Nuevo versículo» o, en «Hoy», «Guardar en Mis versículos».'));
  }

  function vBiblia() {
    const B = R.biblia;
    if (!B.cargada()) return '<section class="dv-bib-vacia"><span class="dv-hoja-ilu">' + R.ilu('libro', 'sin-borde') + '</span><div><h2 class="dv-tit">Mi Biblia</h2>'
      + '<p>Carga tu Biblia Reina-Valera 1909 una vez en este aparato para leerla aquí y en el paso «Leer» de tu devocional.</p>'
      + '<p class="nota">Toca el botón y espera unos segundos: la app la trae de tu cuenta de Claude, donde está guardada junto a la app.</p>'
      + '<div class="dv-bib-botones"><button type="button" class="btn btn-primario" data-acc="bibCuenta">' + ic('descargar') + 'Cargar mi Biblia</button>'
      + '<label class="btn btn-texto dv-bib-cargar">O elegir el archivo<input type="file" accept=".json,application/json,text/plain" data-cambio="cargarBiblia"></label></div>'
      + '<p class="nota">Se guarda solo en este aparato y no va en tus copias de seguridad. El archivo también está en OneDrive › RESET 2027, por si lo necesitas.</p></div></section>';
    const m = B.meta(), pos = B.pos(), l = B.libro(pos.c);
    const opL = (desde, hasta) => m.libros.slice(desde, hasta).map(x => '<option value="' + x.c + '"' + (x.c === pos.c ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('');
    const selL = '<select class="campo" data-cambio="bibLibro" aria-label="Libro">' + (m.libros.length === 66 ? '<optgroup label="Antiguo Testamento">' + opL(0, 39) + '</optgroup><optgroup label="Nuevo Testamento">' + opL(39) + '</optgroup>' : opL(0)) + '</select>';
    const selC = '<select class="campo" data-cambio="bibCap" aria-label="Capítulo">' + Array.from({ length: l.nc }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === pos.cap ? ' selected' : '') + '>Capítulo ' + (i + 1) + '</option>').join('') + '</select>';
    const i = m.libros.findIndex(x => x.c === pos.c); const primero = i === 0 && pos.cap === 1, ultimo = i === m.libros.length - 1 && pos.cap === l.nc;
    const nav = (cls) => '<div class="dv-bib-nav ' + cls + '"><button type="button" class="btn btn-texto" data-acc="bibMover" data-n="-1"' + (primero ? ' disabled' : '') + '>' + ic('izq') + 'Anterior</button><button type="button" class="btn btn-texto" data-acc="bibMover" data-n="1"' + (ultimo ? ' disabled' : '') + '>Siguiente' + ic('der') + '</button></div>';
    const amb = '<select class="campo" data-cambio="bAmb" aria-label="Dónde buscar">' + [['todo', 'Toda la Biblia'], ['at', 'Antiguo Testamento'], ['nt', 'Nuevo Testamento'], [pos.c, 'Solo ' + l.n]].map(([k, n]) => '<option value="' + k + '"' + (est.bAmb === k ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>';
    const busca = '<div class="dv-bib-busca"><input class="campo campo-busca" type="search" id="dv-bq" placeholder="Busca una palabra (paz) o una cita (Juan 3:16)" value="' + esc(est.bq) + '" data-entrada="bq" aria-label="Buscar en la Biblia">' + amb + '</div>';
    if (est.bq.trim()) return '<div class="dv-bib"><div class="dv-bib-cab"><div><h2 class="dv-tit">Mi Biblia</h2><p class="nota">' + esc(m.nombre) + '</p></div><button type="button" class="btn btn-texto" data-acc="bibVolver">' + ic('izq') + 'Volver a la lectura</button></div>'
      + busca + '<div class="dv-bib-res" data-q="' + esc(est.bq.trim()) + '"><p class="nota">Buscando…</p></div></div>';
    return '<div class="dv-bib"><div class="dv-bib-cab"><div><h2 class="dv-tit">Mi Biblia</h2><p class="nota">' + esc(m.nombre) + (m.licencia ? ' · ' + esc(m.licencia) : '') + '</p></div><div class="dv-bib-sel">' + selL + selC + '</div></div>'
      + busca + '<article class="dv-bib-hoja"><h3>' + esc(l.n) + ' <em>' + pos.cap + '</em></h3><div class="dv-bib-texto" data-biblia="' + pos.c + ':' + pos.cap + '"><p class="nota">Abriendo…</p></div>' + nav('') + '</article>'
      + '<p class="nota dv-bib-pie">Guardada en este aparato el ' + esc(u.fmtFecha(m.cargada)) + ' · ' + u.num(m.versiculos) + ' versículos. <button type="button" class="btn btn-texto btn-peq peligro" data-acc="quitarBiblia">Quitar de este aparato</button></p></div>';
  }
  /* Llena los textos de la Biblia (se leen del aparato después de pintar la página). */
  function pintarBiblia(el) {
    el.querySelectorAll('[data-biblia]').forEach(async caja => {
      const [c, cap] = caja.dataset.biblia.split(':'); const v1 = +caja.dataset.v1 || 0, v2 = +caja.dataset.v2 || 0;
      try {
        const vs = await R.biblia.capitulo(c, +cap);
        if (!vs) { caja.innerHTML = '<p class="nota">Ese capítulo no está en la Biblia cargada.</p>'; return; }
        const lista = vs.map((t, i) => [i + 1, t]).filter(([n]) => !v1 || (n >= v1 && n <= v2));
        const lib = R.biblia.libro(c), sig = (R.biblia.meta() || {}).sigla;
        const guardado = (n, t) => versGuardado({ texto: t }) ? ' guardado' : '';
        caja.innerHTML = lista.length ? '<ol class="dv-vs">' + lista.map(([n, t]) => '<li class="dv-vli' + guardado(n, t) + '" id="v-' + c + '-' + cap + '-' + n + '" data-acc="bibVers" data-c="' + c + '" data-cap="' + cap + '" data-v="' + n + '" role="button" tabindex="0" title="Toca para guardarlo o meditarlo"><span class="dv-vn">' + n + '</span><span class="dv-vt">' + esc(t) + '</span></li>').join('') + '</ol>' : '<p class="nota">Esos versículos no existen en este capítulo.</p>';
        if (est.bibV && caja.closest('.dv-bib-hoja')) { const li = caja.querySelector('#v-' + c + '-' + cap + '-' + est.bibV); est.bibV = 0; if (li) { li.classList.add('marca'); li.scrollIntoView({ block: 'center' }); } }
      } catch (e) { caja.innerHTML = '<p class="nota">No se pudo abrir la Biblia en este aparato. Vuelve a cargarla en «Mi Biblia».</p>'; }
    });
    el.querySelectorAll('.dv-bib-res[data-q]').forEach(async caja => {
      const q = caja.dataset.q; const ci = R.biblia.cita(q); let h = '';
      if (ci) h += '<button type="button" class="dv-res-cita" data-acc="bibIr" data-c="' + ci.c + '" data-cap="' + ci.cap + '" data-v="' + (ci.v1 || 0) + '">' + ic('der') + 'Ir a <b>' + esc(ci.n + ' ' + ci.cap + (ci.v1 ? ':' + ci.v1 : '')) + '</b></button>';
      try {
        const r = q.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/g, '').length >= 3 ? await R.biblia.buscar(q, est.bAmb) : { total: 0, res: [] };
        if (caja.dataset.q !== est.bq) return;
        h += r.total ? '<p class="nota dv-res-n">' + u.num(r.total) + ' versículo' + (r.total === 1 ? '' : 's') + ' con «' + esc(q) + '»' + (r.total > r.res.length ? ' · se muestran los primeros ' + r.res.length + '. Agrega otra palabra para afinar.' : '') + '</p>'
          + '<ol class="dv-res">' + r.res.map(x => '<li><button type="button" data-acc="bibIr" data-c="' + x.c + '" data-cap="' + x.cap + '" data-v="' + x.v + '"><span class="dv-res-ref">' + esc(x.n + ' ' + x.cap + ':' + x.v) + '</span><span class="dv-res-t">' + R.biblia.resaltar(x.t, r.pal) + '</span></button></li>').join('') + '</ol>'
          : (ci ? '' : '<p class="nota">No encontré versículos con «' + esc(q) + '»' + (est.bAmb !== 'todo' ? ' en esta parte de la Biblia' : '') + '.</p>');
      } catch (e) { h += '<p class="nota">No se pudo buscar en la Biblia de este aparato.</p>'; }
      caja.innerHTML = h;
    });
  }

  function vPlanes() {
    const l = db.lista('planesLectura');
    const listos = '<section class="dv-listos-caja"><h2 class="dv-tit">Planes listos</h2><p class="nota">Toca «Empezar» y la app arma el plan con los capítulos de ese libro. Tú lees en tu Biblia.</p><div class="dv-listos">'
      + LISTOS.map(L => { const ya = planListo(L);
        return '<article class="dv-listo' + (ya ? ' ya' : '') + '"><span class="dv-listo-ilu">' + R.ilu(L.ilu, 'sin-borde') + '</span><h3>' + esc(L.nombre) + '</h3><p class="dv-listo-n">' + L.n + ' lectura' + (L.n === 1 ? '' : 's') + '</p><p class="nota">' + esc(L.frase) + '</p>'
          + (ya ? '<span class="dv-listo-ya">' + ic('check') + 'Ya lo tienes</span>' : '<button type="button" class="btn btn-sec btn-peq" data-acc="empezarPlan" data-id="' + L.id + '">Empezar</button>') + '</article>'; }).join('')
      + '</div></section>';
    return listos + `<div class="tabla-herr" style="margin-top:26px"><h3>Mis planes</h3>${ui.btn('Crear mi propio plan', 'nuevoPlan', { clase: 'btn-primario', icono: 'mas' })}</div>
      ${l.length ? l.map(p => { const h = p.capitulos.filter(c => c.hecho).length; return `<article class="tarjeta" style="margin-bottom:14px"><div class="tarjeta-cab"><div><h3>${esc(p.nombre)}${ui.ejemplo(p)}</h3><p class="nota">${h} de ${p.capitulos.length} lecturas · ${u.pct(h, p.capitulos.length)} %</p></div><div class="fila">${ui.btnIc('borrar', 'eliminarPlan', 'Eliminar plan', `data-id="${p.id}"`)}</div></div>${ui.barra(u.pct(h, p.capitulos.length))}
        <div class="capitulos" style="margin-top:12px">${p.capitulos.map((c, i) => `<button type="button" class="capitulo ${c.hecho ? 'hecho' : ''}" data-acc="capitulo" data-p="${p.id}" data-c="${i}" aria-pressed="${!!c.hecho}" title="${c.fecha ? 'Leído el ' + esc(u.fmtFecha(c.fecha)) : 'Sin leer'}">${esc(c.ref)}</button>`).join('')}</div></article>`; }).join('') : ui.vacio('Crea un plan: por ejemplo, un libro completo capítulo a capítulo.')}`;
  }
  function vPeticiones() {
    const act = db.lista('peticiones').filter(p => !p.contestada).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
    const con = db.lista('peticiones').filter(p => p.contestada).sort((a, b) => String(b.fechaRespuesta).localeCompare(String(a.fechaRespuesta)));
    const item = p => `<div class="item"><div class="item-cuerpo"><div class="item-titulo">${esc(p.texto)}${ui.ejemplo(p)}</div><div class="item-meta">${p.fecha ? `<span>Desde ${esc(u.fmtFecha(p.fecha))}</span>` : ''}${p.por ? `<span>${esc(p.por)}</span>` : ''}${p.contestada && p.fechaRespuesta ? `<span class="chip chip-ok">Contestada el ${esc(u.fmtFecha(p.fechaRespuesta))}</span>` : ''}</div>${p.respuesta ? `<p class="nota" style="margin-top:4px">${esc(p.respuesta)}</p>` : ''}</div>
      <div class="item-acc">${!p.contestada ? `<button type="button" class="btn btn-sec btn-peq" data-acc="contestada" data-id="${p.id}">Contestada</button>` : ''}${ui.btnIc('editar', 'crud-editar', 'Editar', `data-col="peticiones" data-id="${p.id}"`)}${ui.btnIc('borrar', 'crud-eliminar', 'Eliminar', `data-col="peticiones" data-id="${p.id}"`)}</div></div>`;
    return `<div class="tabla-herr"><h3>Oraciones y peticiones</h3>${ui.btn('Nueva petición', 'crud-nuevo', { clase: 'btn-primario', icono: 'mas', attrs: 'data-col="peticiones"' })}</div>
      <div class="rejilla g2"><div class="tarjeta"><h3>En oración</h3>${act.length ? `<div class="lista">${act.map(item).join('')}</div>` : '<p class="nota">Sin peticiones activas.</p>'}</div>
      <div class="tarjeta"><h3>Oraciones contestadas</h3>${con.length ? `<div class="lista">${con.map(item).join('')}</div>` : '<p class="nota">Cuando Dios responda, regístralo aquí para recordarlo.</p>'}</div></div>`;
  }
  function vGratitud() {
    const l = [...db.lista('devocional').filter(e => e.agradezco).map(e => ({ f: e.fecha, t: e.agradezco, o: 'Devocional' })),
      ...db.lista('journal').filter(e => e.agradezco || e.recibi || e.detalle).map(e => ({ f: e.fecha, t: [e.agradezco, e.recibi, e.detalle].filter(Boolean).join(' · '), o: 'Diario' }))].sort((a, b) => b.f.localeCompare(a.f));
    return `<div class="tarjeta"><h3>Mi gratitud</h3><p class="nota" style="margin-bottom:10px">Todo lo que has agradecido en tus devocionales y en tu journal, en un solo lugar.</p>${l.length ? `<div class="lista">${l.map(x => `<div class="item"><span class="kpi-ic">${ic('corazon')}</span><div class="item-cuerpo"><p>${esc(x.t)}</p><div class="item-meta"><span>${esc(u.fmtFecha(x.f))}</span><span>${x.o}</span></div></div></div>`).join('')}</div>` : ui.vacio('Aún no hay registros de gratitud.')}</div>`;
  }

  R.mod.devocional = {
    privado: true,
    render(el) {
      el.innerHTML = ui.cabecera('Mi espacio con Dios', 'Tu devocionario privado: lectura, reflexión, oración y gratitud.', '', 'Devocional')
        + lineaDev()
        + ({ hoy: vHoy, sentir: vSentir, versiculos: vVersiculos, biblia: vBiblia, entradas: vEntradas, planes: vPlanes, peticiones: vPeticiones, iglesia: () => R.crud.tabla('iglesia', { titulo: 'Asistencia y notas de sermones', vacio: 'Registra tu asistencia y las notas del sermón.' }), gratitud: vGratitud }[est.vista])();
    },
    despues(el) {
      const on = el.querySelector('.mt-linea .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      pintarBiblia(el);
    },
    cambios: {
      cargarBiblia: async el => {
        const f = el.files && el.files[0]; if (!f) return false;
        ui.toast('Guardando tu Biblia en este aparato…', 'ok', 2500);
        try { const m = await R.biblia.cargarArchivo(f); ui.toast('Listo: ' + m.nombre + ' quedó guardada en este aparato.'); }
        catch (e) { ui.toast(e.message, 'error', 6000); }
      },
      bibLibro: el => { R.biblia.irA(el.value, 1); },
      bAmb: el => { est.bAmb = el.value; },
      bibCap: el => { R.biblia.irA(R.biblia.pos().c, +el.value); },
      fecha: el => { guardarBorrador(); est.fecha = el.value && el.value <= u.hoy() ? el.value : u.hoy(); est.borr = null; est.paso = 0; }
    },
    acciones: {
      vista: b => { if (est.vista === 'hoy') guardarBorrador(); est.vista = b.dataset.v; },
      paso: b => {
        const i = +b.dataset.i; const hay = guardarBorrador();
        if (i >= PASOS.length) { if (!hay) { ui.toast('Escribe al menos una respuesta.', 'aviso'); return false; } ui.toast('Devocional guardado.'); }
        est.paso = Math.max(0, Math.min(PASOS.length, i));
      },
      dia: b => { guardarBorrador(); est.fecha = b.dataset.f; est.borr = null; est.paso = D.entrada(est.fecha) ? PASOS.length : 0; est.vista = 'hoy'; },
      diaPaso: b => { guardarBorrador(); const f = u.sumarDias(est.fecha, +b.dataset.v); est.fecha = f > u.hoy() ? u.hoy() : f; est.borr = null; est.paso = D.entrada(est.fecha) ? PASOS.length : 0; },
      usarLectura: b => { borrador().lectura = b.dataset.r; guardarBorrador(); },
      usarVersiculo: () => { const v = db.ajustes().versiculo || {}; borrador().versiculo = v.texto + (v.referencia ? ' (' + v.referencia + ')' : ''); guardarBorrador(); },
      versiculo: () => {
        const v = db.ajustes().versiculo;
        ui.editar({
          titulo: 'Versículo del día', ancho: 'estrecho',
          campos: [{ k: 'referencia', l: 'Cita', req: true, ph: 'Ej.: Salmos 23:1', ayuda: R.biblia.cargada() ? 'Escribe la cita y el texto aparece solo, de tu Biblia.' : '' }, { k: 'texto', l: 'Texto del versículo', t: 'textarea', req: true, ayuda: R.biblia.cargada() ? '' : 'Cópialo tal como aparece en tu Biblia.' }],
          valores: v, guardar: x => { db.ajustar('versiculo', Object.assign(x, { fecha: u.hoy() })); return true; }, alAbrir: (m, form) => conCita(form)
        });
        return false;
      },
      capitulo: b => D.marcarCapitulo(b.dataset.p, +b.dataset.c),
      tema: b => { est.tema = b.dataset.t; },
      bibMover: b => {
        const B = R.biblia, m = B.meta(), p = B.pos(), n = +b.dataset.n; const i = m.libros.findIndex(x => x.c === p.c), l = m.libros[i];
        if (n > 0) { if (p.cap < l.nc) B.irA(p.c, p.cap + 1); else if (m.libros[i + 1]) B.irA(m.libros[i + 1].c, 1); }
        else if (p.cap > 1) B.irA(p.c, p.cap - 1); else if (m.libros[i - 1]) B.irA(m.libros[i - 1].c, m.libros[i - 1].nc);
        setTimeout(() => { const h = document.querySelector('.dv-bib-hoja'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
      },
      bibVolver: () => { est.bq = ''; },
      bibIr: b => { R.biblia.irA(b.dataset.c, +b.dataset.cap); est.bibV = +b.dataset.v || 0; est.bq = ''; est.vista = 'biblia'; if (!est.bibV) setTimeout(() => { const h = document.querySelector('.dv-bib-hoja'); if (h) h.scrollIntoView({ block: 'start' }); }, 80); },
      bibVers: async b => {
        const B = R.biblia, l = B.libro(b.dataset.c), cap = +b.dataset.cap, v = +b.dataset.v;
        const r = await B.texto({ c: b.dataset.c, n: l.n, cap, v1: v }); if (!r) return false;
        const ya = versGuardado({ texto: r.texto });
        ui.modal({
          titulo: r.ref, ancho: 'estrecho',
          html: '<p class="dv-modal-v">' + esc(r.texto) + '</p>' + (ya ? '<p class="nota">' + ic('check') + ' Ya está en Mis versículos (' + esc(ya.tema || 'Otro') + ').</p>' : ''),
          botones: '<span class="flex1"></span><button type="button" class="btn btn-sec" data-acc="meditar">' + ic('corazon') + 'Meditarlo hoy</button>' + (ya ? '' : '<button type="button" class="btn btn-primario" data-acc="guardar">' + ic('mas') + 'Guardar en Mis versículos</button>'),
          acciones: {
            meditar: (x, ev, m) => { db.ajustar('versiculo', { texto: r.texto, referencia: r.ref, fecha: u.hoy() }); m.cerrar(); ui.toast('Lo verás en «Hoy» para meditarlo.'); R.app.refrescar(); },
            guardar: (x, ev, m) => { m.cerrar(); R.crud.editar('versiculos', null, { referencia: r.ref, texto: r.texto, tema: 'Fe' }); }
          }
        });
        return false;
      },
      bibCuenta: async b => {
        b.disabled = true; b.textContent = 'Cargando tu Biblia…';
        try { const m = await R.biblia.desdeCuenta(); ui.toast('Listo: ' + m.nombre + ' quedó guardada en este aparato.'); }
        catch (e) { ui.toast(e.message, 'error', 7000); }
      },
      quitarBiblia: async () => { if (!(await ui.confirmar('Se quitará la Biblia de este aparato. Tus devocionales y versículos no cambian. Podrás volver a cargarla desde OneDrive.'))) return false; await R.biblia.quitar(); ui.toast('La Biblia se quitó de este aparato.'); },
      sentir: b => { est.sentir = b.dataset.k; setTimeout(() => { const n = document.querySelector('.mt-linea-caja'); if (n) n.scrollIntoView({ block: 'start' }); }, 60); },
      sentirMeditar: b => { const s = sentirDe(est.sentir), [ref, t] = s.vs[+b.dataset.i]; db.ajustar('versiculo', { texto: t, referencia: ref + ' (' + ((R.biblia.meta() || {}).sigla || 'RV1909') + ')', fecha: u.hoy() }); ui.toast('Lo verás en «Hoy» para meditarlo.'); },
      sentirGuardar: b => { const s = sentirDe(est.sentir), [ref, t] = s.vs[+b.dataset.i]; R.crud.editar('versiculos', null, { texto: t, referencia: ref + ' (' + ((R.biblia.meta() || {}).sigla || 'RV1909') + ')', tema: TEMA_SENTIR[s.k] || 'Esperanza', sentir: s.k }); return false; },
      sentirMio: () => { R.crud.editar('versiculos', null, { tema: TEMA_SENTIR[est.sentir] || 'Esperanza', sentir: est.sentir }); return false; },
      sentirDiario: () => { R.app.ir('journal'); return false; },
      guardarVers: () => { const v = db.ajustes().versiculo || {}; R.crud.editar('versiculos', null, { texto: v.texto, referencia: v.referencia, tema: 'Fe' }); return false; },
      usarVers: b => { const x = db.obtener('versiculos', b.dataset.id); db.ajustar('versiculo', { texto: x.texto, referencia: x.referencia || '', fecha: u.hoy() }); ui.toast('Lo verás en «Hoy» para meditarlo.'); },
      empezarPlan: b => {
        const L = LISTOS.find(x => x.id === b.dataset.id); if (!L || planListo(L)) return;
        const caps = []; for (let i = 1; i <= L.n; i++) caps.push({ ref: L.libro + ' ' + i, hecho: false });
        db.crear('planesLectura', { nombre: L.nombre, capitulos: caps, listo: L.id });
        ui.toast('Plan creado: «' + L.nombre + '».');
      },
      ver: b => {
        const e = D.entrada(b.dataset.f);
        ui.modal({
          titulo: u.fmtFecha(e.fecha, 'larga'), ancho: 'ancho',
          html: `<div class="leer">${PREGUNTAS.filter(([k]) => e[k]).map(([k, l]) => `<p class="preg">${esc(l)}</p><p class="resp">${esc(e[k])}</p>`).join('')}</div>`,
          botones: `<span class="flex1"></span><button class="btn btn-primario" data-acc="editar">Editar</button>`,
          acciones: { editar: (x, ev, m) => { est.fecha = e.fecha; est.borr = null; est.paso = 0; est.vista = 'hoy'; m.cerrar(); R.app.refrescar(); } }
        });
        return false;
      },
      eliminarEntrada: async () => {
        const e = D.entrada(est.fecha);
        if (await ui.confirmar('Se eliminará el devocional de este día.')) { pts.retirar('dev:' + e.fecha); db.eliminar('devocional', e.id); est.borr = null; est.paso = 0; } else return false;
      },
      nuevoPlan: () => {
        ui.editar({
          titulo: 'Nuevo plan de lectura', campos: [
            { k: 'nombre', l: 'Nombre del plan', req: true, ph: 'Ej.: Proverbios en un mes' },
            { k: 'libro', l: 'Libro', ancho: 'tercio', ph: 'Ej.: Proverbios' }, { k: 'desde', l: 'Desde el capítulo', t: 'number', min: 1, ancho: 'tercio' }, { k: 'hasta', l: 'Hasta el capítulo', t: 'number', min: 1, ancho: 'tercio' },
            { k: 'lista', l: 'O escribe tus lecturas', t: 'lineas', filas: 4, ayuda: 'Opcional: una lectura por línea, si no es un solo libro seguido.' }],
          valores: { desde: 1 },
          guardar: v => {
            let caps = (v.lista || []).map(x => ({ ref: x.texto, hecho: false }));
            if (!caps.length) {
              if (!v.libro || !v.desde || !v.hasta) return 'Escribe el libro y los capítulos, o una lista de lecturas.';
              if (v.hasta < v.desde || v.hasta - v.desde > 199) return 'Revisa el rango de capítulos.';
              for (let i = v.desde; i <= v.hasta; i++) caps.push({ ref: `${v.libro} ${i}`, hecho: false });
            }
            db.crear('planesLectura', { nombre: v.nombre, capitulos: caps }); return true;
          }
        });
        return false;
      },
      eliminarPlan: async b => { const p = db.obtener('planesLectura', b.dataset.id); if (await ui.confirmar(`Se eliminará el plan «${p.nombre}» y su avance.`)) { p.capitulos.forEach((c, i) => pts.retirar(`cap:${p.id}:${i}`)); db.eliminar('planesLectura', p.id); } },
      contestada: b => {
        const p = db.obtener('peticiones', b.dataset.id);
        ui.editar({
          titulo: 'Oración contestada', ancho: 'estrecho', campos: [{ k: 'fechaRespuesta', l: 'Fecha', t: 'date', req: true }, { k: 'respuesta', l: '¿Cómo respondió Dios?', t: 'textarea', filas: 4 }],
          valores: { fechaRespuesta: u.hoy() }, guardar: v => { db.actualizar('peticiones', p.id, Object.assign(v, { contestada: true })); return true; }
        });
        return false;
      }
    },
    entradas: { q: el => { est.q = el.value; }, qv: el => { est.qv = el.value; }, bq: el => { est.bq = el.value; }, campo: el => { borrador()[el.dataset.k] = el.value; guardarBorrador(); return false; } },
    buscar: q => [
      ...SENTIRES().filter(s => u.contiene(s.n, q)).map(s => ({ titulo: 'Cuando me siento: ' + s.n, sub: 'Devocional · ' + s.vs.length + ' versículos', abrir: () => { est.vista = 'sentir'; est.sentir = s.k; R.app.ir('devocional'); } })),
      ...db.lista('versiculos').filter(x => u.contiene([x.texto, x.referencia, x.tema, x.nota].join(' '), q)).map(x => ({ titulo: x.referencia || 'Versículo', sub: 'Mis versículos · ' + u.recorte(x.texto, 80), abrir: () => { est.vista = 'versiculos'; est.tema = ''; est.qv = ''; R.app.ir('devocional'); } })),
      ...db.lista('devocional').filter(e => u.contiene(PREGUNTAS.map(([k]) => e[k] || '').join(' '), q)).map(e => ({ titulo: e.lectura || 'Devocional', sub: u.fmtFecha(e.fecha) + ' · ' + (e.aprendi || ''), abrir: () => { est.fecha = e.fecha; est.borr = null; est.paso = PASOS.length; est.vista = 'hoy'; R.app.ir('devocional'); } })),
      ...db.lista('peticiones').filter(p => u.contiene(p.texto + ' ' + (p.respuesta || ''), q)).map(p => ({ titulo: p.texto, sub: p.contestada ? 'Oración contestada' : 'En oración', abrir: () => { est.vista = 'peticiones'; R.app.ir('devocional'); } })),
      ...db.lista('iglesia').filter(p => u.contiene(`${p.tema} ${p.notas} ${p.aprendizaje}`, q)).map(p => ({ titulo: p.tema || 'Sermón', sub: u.fmtFecha(p.fecha), abrir: () => { est.vista = 'iglesia'; R.app.ir('devocional'); } }))
    ]
  };
})();
