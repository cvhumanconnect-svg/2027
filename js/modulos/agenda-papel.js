/* ==========================================================================
   Agenda de papel
   Las vistas Día, Semana y Mes se ven como una agenda abierta: se escribe
   sobre los renglones, se arrastran los eventos y se decora cada página con
   lápiz, resaltador, subrayado, notas adhesivas, stickers, washi tape y
   polaroids del Tablero de sueños.
   - Los eventos son los mismos de la agenda (no se copian).
   - Lo que se pone en una página se guarda en la colección «agendaPaginas»
     (un registro por página: id = clave de la página) y se sincroniza.
   - Las posiciones van en proporción de la página (no en píxeles), así se
     ven en el mismo lugar en la PC, el iPad y el celular.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, esc = u.esc, db = R.db;
  const COL = 'agendaPaginas';
  const NS = 'http://www.w3.org/2000/svg';
  const P = R.papel = {};

  /* ---------- Paleta de herramientas (colores de la identidad) ---------- */
  const COLORES = {
    lapiz: [['#34332F', 'Carbón'], ['#7A2E3A', 'Burdeos'], ['#5E3A4E', 'Ciruela'], ['#6B7144', 'Oliva'], ['#A79B8C', 'Topo']],
    resaltador: [['#E9B8B3', 'Rosa'], ['#CDD09A', 'Oliva claro'], ['#E6D3AE', 'Avena'], ['#CFA9B8', 'Ciruela claro']],
    nota: [['#F3E7C6', 'Crema'], ['#F0D9D3', 'Rosa'], ['#DFE2C9', 'Salvia'], ['#E7DCE3', 'Lila suave']],
    sticker: [['#7A2E3A', 'Burdeos'], ['#5E3A4E', 'Ciruela'], ['#6B7144', 'Oliva'], ['#B9827F', 'Rosa'], ['#34332F', 'Carbón']],
    washi: [['#B9827F', 'Rosa'], ['#6B7144', 'Oliva'], ['#5E3A4E', 'Ciruela'], ['#A79B8C', 'Topo']]
  };
  COLORES.pestana = [['#B9827F', 'Rosa'], ['#C9A96E', 'Miel'], ['#7A2E3A', 'Burdeos'], ['#6B7144', 'Oliva'], ['#8E6F86', 'Ciruela']];
  COLORES.texto = COLORES.lapiz; COLORES.subrayar = COLORES.lapiz;
  const GROSOR = [[2, 'Fino'], [3.5, 'Medio'], [6, 'Grueso']];

  /* Stickers de línea (sin emojis), 100×100 */
  const FORMAS = {
    corazon: '<path d="M50 82C20 62 10 45 18 30 26 16 44 18 50 32 56 18 74 16 82 30 90 45 80 62 50 82Z"/>',
    estrella: '<path d="M50 12 61 38 89 40 67 58 74 86 50 71 26 86 33 58 11 40 39 38Z"/>',
    chispa: '<path d="M50 12C53 40 60 47 88 50 60 53 53 60 50 88 47 60 40 53 12 50 40 47 47 40 50 12Z"/>',
    check: '<circle cx="50" cy="50" r="36"/><path d="M33 51 45 63 68 38"/>',
    flecha: '<path d="M14 64C34 42 56 38 82 46M66 32 82 46 68 61"/>',
    cafe: '<path d="M22 42H70V62C70 76 60 84 46 84 32 84 22 76 22 62Z"/><path d="M70 47C84 47 84 64 70 64M38 16C33 23 42 27 37 34M52 16C47 23 56 27 51 34"/>',
    avion: '<path d="M12 52 88 20 66 84 50 60Z"/><path d="M50 60 88 20"/>',
    pastel: '<path d="M22 82H78V54H22Z"/><path d="M22 67C30 73 38 61 46 67 54 73 62 61 70 67 74 70 76 69 78 67M50 54V41M50 28C45 33 45 38 50 41 55 38 55 33 50 28"/>',
    flor: '<circle cx="50" cy="50" r="9"/><circle cx="50" cy="27" r="13"/><circle cx="70" cy="39" r="13"/><circle cx="70" cy="61" r="13"/><circle cx="50" cy="73" r="13"/><circle cx="30" cy="61" r="13"/><circle cx="30" cy="39" r="13"/>',
    sol: '<circle cx="50" cy="50" r="16"/><path d="M50 14V24M50 76V86M14 50H24M76 50H86M25 25 32 32M68 68 75 75M25 75 32 68M68 32 75 25"/>',
    luna: '<path d="M60 16A35 35 0 1 0 84 66 27 27 0 1 1 60 16Z"/>',
    gota: '<path d="M50 14C64 34 74 48 74 60A24 24 0 0 1 26 60C26 48 36 34 50 14Z"/>'
  };
  const NOMBRE_FORMA = { corazon: 'Corazón', estrella: 'Estrella', chispa: 'Chispa', check: 'Hecho', flecha: 'Flecha', cafe: 'Café', avion: 'Viaje', pastel: 'Pastel', flor: 'Flor', sol: 'Sol', luna: 'Luna', gota: 'Gota' };
  const PALABRAS = ['¡Logrado!', 'Importante', 'Hoy sí', 'Gracias', 'Mi momento', 'No olvidar', 'Descanso', 'Fe'];
  const PATRONES = [['rayas', 'Rayas'], ['puntos', 'Puntos'], ['cuadros', 'Cuadros'], ['liso', 'Liso']];

  const HERR = [
    ['mover', 'Mover y escribir', '<path d="M5 3l14 8-6 1.6L10.5 19z"/>'],
    ['texto', 'Texto a mano', '<path d="M4 19h16M7 15l5-11 5 11M9 11h6"/>'],
    ['lapiz', 'Lápiz', '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>'],
    ['resaltador', 'Resaltador', '<path d="M9 14l-3 6h6l1-2"/><path d="M8.5 14.5 16 4l4 3-7.5 10.5z"/>'],
    ['subrayar', 'Subrayar', '<path d="M7 4v6a5 5 0 0 0 10 0V4M5 20h14"/>'],
    ['nota', 'Nota adhesiva', '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>'],
    ['pestana', 'Banderita adhesiva (sale por el borde)', '<path d="M3 7h13l5 5-5 5H3z"/><path d="M8 7v10"/>'],
    ['sticker', 'Stickers', '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'],
    ['washi', 'Washi tape', '<path d="M3 9l16-4 2 7-16 4z"/><path d="M7 8.5l1.5 6M11 7.5l1.5 6M15 6.5l1.5 6"/>'],
    ['polaroid', 'Foto de mi tablero', '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M7 6h10v9H7z"/>'],
    ['borrador', 'Borrador', '<path d="M16 3l5 5-11 11H5l-2-2z"/><path d="M10 9l5 5M9 21h12"/>']
  ];

  const est = P.est = {
    h: 'mover', sel: null, editando: false, arrastrando: false,
    color: { lapiz: '#34332F', resaltador: '#E9B8B3', subrayar: '#7A2E3A', nota: '#F3E7C6', pestana: '#B9827F', sticker: '#7A2E3A', washi: '#B9827F', texto: '#34332F' },
    grosor: 3.5, sub: 'recta', forma: 'corazon', patron: 'rayas',
    hist: [], rehacer: []
  };

  const r1 = n => Math.round(n * 10) / 10;
  const icono = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  P.svgForma = (f, color) => svgForma(f, color);
  P.formas = () => Object.keys(FORMAS).map(f => [f, (typeof NOMBRE_FORMA !== 'undefined' && NOMBRE_FORMA[f]) || f]);
  const svgForma = (f, color) => `<svg viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FORMAS[f] || FORMAS.estrella}</svg>`;

  /* ---------- Datos de cada página ---------- */
  function leer(clave) {
    const r = db.obtener(COL, clave);
    return { el: u.copia((r && r.el) || []), tr: u.copia((r && r.tr) || []), tx: (r && r.tx) || '' };
  }
  function escribir(clave, d) {
    const r = db.obtener(COL, clave); const datos = { el: d.el, tr: d.tr, tx: d.tx || '' };
    if (r) db.actualizar(COL, clave, datos); else db.crear(COL, Object.assign({ id: clave }, datos));
  }
  /** Aplica un cambio a una página, lo guarda, lo anota para deshacer y repinta esa página. */
  function cambiar(clave, fn, antes) {
    const previo = antes || leer(clave); const nuevo = leer(clave); fn(nuevo);
    if (JSON.stringify(previo) === JSON.stringify(nuevo)) return;
    escribir(clave, nuevo);
    est.hist.push({ t: 'pag', clave, antes: previo, despues: nuevo }); if (est.hist.length > 80) est.hist.shift();
    est.rehacer.length = 0; repintar(clave); pintarHist();
  }

  /* ---------- Página: estructura común ---------- */
  /** Hoja con su capa de trazos y su capa de elementos. `alto` en unidades de 1000 de ancho. */
  function hoja(clave, alto, clase, contenido) {
    return `<section class="hoja ${clase}" data-pag="${esc(clave)}" data-h="${alto}" style="--prop:${1000 / alto}">
      <div class="hoja-cont">${contenido}</div>
      <svg class="hoja-trazos" viewBox="0 0 1000 ${alto}" preserveAspectRatio="none" aria-hidden="true"></svg>
      <div class="hoja-capa"></div></section>`;
  }

  /* ---------- Tapa del libro con pestañas (meses arriba, secciones al lado) ---------- */
  const COL_PEST = ['#E9C9C4', '#E6D3AE', '#D5D8B4', '#DCC7D3'];
  function tapa(vista, fecha, libro) {
    const y = u.fecha(fecha).getFullYear(), mActual = u.fecha(fecha).getMonth();
    const meses = u.MESES_C.map((m, i) => `<button type="button" class="pest-mes ${i === mActual ? 'activa' : ''}" style="--c:${COL_PEST[i % 4]}" data-acc="irPestMes" data-f="${y}-${String(i + 1).padStart(2, '0')}-01" aria-label="${esc(u.cap(u.MESES[i]))} ${y}"><span class="largo">${esc(u.cap(m))}</span><span class="corto" aria-hidden="true">${esc(u.MESES[i][0].toUpperCase())}</span></button>`).join('');
    const lado = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']].map(([k, n], i) => `<button type="button" class="pest-lado ${vista === k ? 'activa' : ''}" style="--c:${['#B9827F', '#C9A96E', '#7A2E3A', '#8E6F86'][i]}" data-acc="vista" data-v="${k}">${n}</button>`).join('');
    return `<div class="tapa tapa-${vista}"><nav class="pest-meses" aria-label="Meses">${meses}</nav><nav class="pest-lados" aria-label="Secciones de la agenda">${lado}</nav>${libro}</div>`;
  }

  /* ---------- Eventos sobre el papel ---------- */
  const titulo = o => o.ev ? o.ev.titulo : o.titulo;
  const inicio = o => o.ev ? o.ev.inicio : o.inicio;
  const categoria = o => o.ev ? o.ev.categoria : o.categoria;
  function evHTML(o, extra = '') {
    const h = inicio(o);
    const datos = o.derivado ? `data-der="${o.derivado}" data-id="${o.id}"` : `data-id="${o.ev.id}"`;
    return `<div class="pl-ev ${o.hecho ? 'hecho' : ''} ${o.cancelado ? 'cancelado' : ''} ${o.derivado ? 'derivado' : ''}" ${datos} data-f="${o.fecha}" style="--cat:${R.catColor(categoria(o))};${extra}" tabindex="0" role="button" aria-label="${esc(titulo(o))}${h ? ', ' + esc(u.fmtHora(h)) : ''}">
      <span class="pl-punto" aria-hidden="true"></span>${h ? `<span class="pl-hora">${esc(u.fmtHora(h))}</span>` : ''}<span class="pl-tit">${esc(titulo(o))}</span>${o.derivado ? `<span class="pl-tipo">${o.derivado === 'tarea' ? 'tarea' : o.derivado === 'meta' ? 'meta' : o.derivado === 'ejercicio' ? (o.hecho ? 'hecho' : 'ejercicio') : o.derivado === 'cita' ? 'cita' : o.derivado === 'pago' ? (o.hecho ? 'pagado' : 'pago') : 'actividad'}</span>` : ''}</div>`;
  }

  /* Marca discreta del devocional hecho ese día (sin rachas). */
  const marcaDev = d => R.devocional && R.devocional.hecho(d) ? `<button type="button" class="pl-dev" data-acc="abrirDev" data-f="${d}" title="Devocional hecho · abrirlo" aria-label="Devocional hecho el ${esc(u.fmtFecha(d))}">${ui.ic('devocional')}</button>` : '';
  function bloqueDia(d, occ) {
    const fd = u.fecha(d); const l = occ.filter(o => o.fecha === d);
    return `<div class="pl-dia ${d === u.hoy() ? 'hoy' : ''}" data-dia="${d}">
      <header class="pl-dia-cab"><button type="button" class="pl-num" data-acc="irDia" data-f="${d}" title="Abrir el día">${fd.getDate()}</button><span class="pl-dnom">${u.DIAS[fd.getDay()]}</span>${d === u.hoy() ? '<span class="pl-hoy">hoy</span>' : ''}${marcaDev(d)}</header>
      <div class="pl-lista renglones" data-escribir="${d}">${l.map(o => evHTML(o)).join('')}</div></div>`;
  }

  /* ---------- Vista Semana: dos páginas ---------- */
  P.semana = (fecha, occ) => {
    const l0 = u.lunes(fecha); const dias = u.rango(l0, u.sumarDias(l0, 6));
    const f0 = u.fecha(l0), f6 = u.fecha(dias[6]);
    const mes = f0.getMonth() === f6.getMonth() ? u.cap(u.MESES[f0.getMonth()]) : `${u.cap(u.MESES[f0.getMonth()])} · ${u.cap(u.MESES[f6.getMonth()])}`;
    const claveI = `sem-${l0}-i`, intencion = leer(claveI).tx;
    const izq = `<header class="pl-pag-cab"><span class="pl-etq">Semana del ${f0.getDate()} al ${f6.getDate()}</span><h2 class="pl-mes">${esc(mes)} <em>${f6.getFullYear()}</em></h2></header>
      <div class="pl-intencion"><span class="pl-etq">Intención de la semana</span><div class="pl-int-txt renglones" contenteditable="plaintext-only" spellcheck="true" data-intencion="${claveI}" aria-label="Intención de la semana">${esc(intencion)}</div></div>
      ${dias.slice(0, 3).map(d => bloqueDia(d, occ)).join('')}`;
    const der = `<header class="pl-pag-cab der"><span class="pl-etq">Mi agenda 2027</span></header>${dias.slice(3).map(d => bloqueDia(d, occ)).join('')}`;
    return tapa('semana', fecha, `<div class="libro">${hoja(claveI, 1400, 'izq', izq)}<div class="espiral" aria-hidden="true"></div>${hoja(`sem-${l0}-d`, 1400, 'der', der)}</div>`);
  };

  /* ---------- Vista Día: horario a la izquierda, notas a la derecha ---------- */
  const H_INI = 6, H_FIN = 22, MIN_TOTAL = (H_FIN - H_INI) * 60;
  P.dia = (fecha, occ) => {
    const fd = u.fecha(fecha); const l = occ.filter(o => o.fecha === fecha);
    const conHora = l.filter(o => inicio(o) && u.minutos(inicio(o)) >= H_INI * 60 && u.minutos(inicio(o)) < H_FIN * 60);
    const sinHora = l.filter(o => !conHora.includes(o));
    const horas = u.rango ? Array.from({ length: H_FIN - H_INI }, (_, i) => H_INI + i) : [];
    const bloques = conHora.map(o => {
      const ini = u.minutos(inicio(o)); const fin = o.ev && o.ev.fin ? Math.max(u.minutos(o.ev.fin), ini + 30) : (o.fin ? Math.max(u.minutos(o.fin), ini + 30) : ini + Math.max(30, o.dur || 60));
      const top = (ini - H_INI * 60) / MIN_TOTAL * 100, alto = (Math.min(fin, H_FIN * 60) - ini) / MIN_TOTAL * 100;
      return evHTML(o, `top:${top}%;height:${alto}%`);
    }).join('');
    const izq = `<header class="pl-pag-cab"><span class="pl-etq">${esc(u.cap(u.DIAS[fd.getDay()]))}</span><h2 class="pl-mes"><span class="pl-num-grande">${fd.getDate()}</span> ${esc(u.cap(u.MESES[fd.getMonth()]))} <em>${fd.getFullYear()}</em></h2></header>
      <div class="pl-todo-dia"><span class="pl-etq">Todo el día</span><div class="pl-lista" data-escribir="${fecha}">${sinHora.map(o => evHTML(o)).join('')}</div></div>
      <div class="pl-horas" data-dia="${fecha}" data-escribir-hora="${fecha}">${horas.map(h => `<div class="pl-hora-fila"><span>${esc(u.fmtHora(String(h).padStart(2, '0') + ':00'))}</span></div>`).join('')}<div class="pl-bloques">${bloques}</div></div>`;
    const plan = db.lista('planesDia').find(p => p.fecha === fecha);
    const prior = plan ? (plan.prioridades || []).map(x => x.taskId ? ((db.obtener('tareas', x.taskId) || {}).nombre || '') : x.texto).filter(Boolean) : [];
    const tareas = R.tareas.lista().filter(t => (t.fechaLimite === fecha || t.planFecha === fecha) && R.tareas.abierta(t));
    const der = `<header class="pl-pag-cab der"><span class="pl-etq">Mi día</span></header>
      <div class="pl-caja"><span class="pl-etq">Objetivo principal</span><p class="pl-mano">${plan && plan.objetivo ? esc(plan.objetivo) : '<span class="pl-vacio">Sin definir. Puedes planificarlo desde Inicio.</span>'}</p></div>
      <div class="pl-caja"><span class="pl-etq">Prioridades</span>${prior.length ? `<ol class="pl-mano pl-ol">${prior.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : '<p class="pl-vacio">Sin prioridades para este día.</p>'}</div>
      <div class="pl-caja"><span class="pl-etq">Tareas con fecha de hoy</span>${tareas.length ? `<ul class="pl-mano pl-ol">${tareas.map(t => `<li>${esc(t.nombre)}</li>`).join('')}</ul>` : '<p class="pl-vacio">Ninguna.</p>'}</div>
      <div class="pl-caja"><span class="pl-etq">Mi devocional</span>${R.devocional ? R.devocional.bloque(fecha, 'en-papel') : ''}</div>
      <div class="pl-notas"><span class="pl-etq">Notas</span><div class="renglones pl-notas-rengl"></div></div>`;
    return tapa('dia', fecha, `<div class="libro">${hoja(`dia-${fecha}-i`, 1400, 'izq', izq)}<div class="espiral" aria-hidden="true"></div>${hoja(`dia-${fecha}-d`, 1400, 'der', der)}</div>`);
  };

  /* ---------- Vista Mes: una hoja apaisada ---------- */
  P.mes = (fecha, occ) => {
    const ini = u.inicioMes(fecha), fin = u.finMes(fecha); const desde = u.lunes(ini), hasta = u.sumarDias(u.lunes(fin), 6);
    const fd = u.fecha(ini); const dias = u.rango(desde, hasta); const filas = dias.length / 7;
    const cont = `<header class="pl-pag-cab"><span class="pl-etq">Mes</span><h2 class="pl-mes">${esc(u.cap(u.MESES[fd.getMonth()]))} <em>${fd.getFullYear()}</em></h2></header>
      <div class="pl-mes-rejilla" style="--filas:${filas}">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<span class="pl-mes-cab">${d}</span>`).join('')}
      ${dias.map(d => { const l = occ.filter(o => o.fecha === d); return `<div class="pl-celda ${u.mes(d) !== u.mes(fecha) ? 'fuera' : ''} ${d === u.hoy() ? 'hoy' : ''}" data-dia="${d}">
        <button type="button" class="pl-num" data-acc="irDia" data-f="${d}" title="Abrir el día">${u.fecha(d).getDate()}</button>${marcaDev(d)}
        <div class="pl-lista" data-escribir="${d}">${l.slice(0, 3).map(o => evHTML(o)).join('')}${l.length > 3 ? `<button type="button" class="pl-mas" data-acc="irDia" data-f="${d}">+${l.length - 3} más</button>` : ''}</div></div>`; }).join('')}</div>`;
    return tapa('mes', fecha, `<div class="libro unico"><div class="hoja-desliza">${hoja(`mes-${u.mes(fecha)}`, 700, 'apaisada', cont)}</div></div>`);
  };

  /* ---------- Barra de herramientas ---------- */
  function puntos(tipo) {
    return (COLORES[tipo] || []).map(([c, n]) => `<button type="button" class="pl-color ${est.color[tipo] === c ? 'activo' : ''}" style="--c:${c}" data-pl="color" data-tipo="${tipo}" data-v="${c}" aria-label="${esc(n)}" title="${esc(n)}"></button>`).join('');
  }
  function opciones() {
    const h = est.h;
    if (h === 'mover') return '<span class="pl-ayuda">Arrastra los eventos a otro día u hora. Toca un renglón vacío para escribir un evento.</span>';
    if (h === 'texto') return puntos('texto') + '<span class="pl-ayuda">Toca la hoja donde quieras escribir.</span>';
    if (h === 'lapiz') return puntos('lapiz') + '<span class="pl-sep"></span>' + GROSOR.map(([g, n]) => `<button type="button" class="pl-op ${est.grosor === g ? 'activo' : ''}" data-pl="grosor" data-v="${g}">${n}</button>`).join('');
    if (h === 'resaltador') return puntos('resaltador') + '<span class="pl-ayuda">Pasa sobre lo que quieras resaltar.</span>';
    if (h === 'subrayar') return puntos('subrayar') + '<span class="pl-sep"></span>' + [['recta', 'Recta'], ['ondulada', 'Ondulada']].map(([k, n]) => `<button type="button" class="pl-op ${est.sub === k ? 'activo' : ''}" data-pl="sub" data-v="${k}">${n}</button>`).join('');
    if (h === 'nota') return puntos('nota') + '<span class="pl-ayuda">Toca la hoja para pegar la nota.</span>';
    if (h === 'pestana') return puntos('pestana') + '<span class="pl-ayuda">Toca cerca del borde: la banderita se pega y sobresale de la hoja.</span>';
    if (h === 'sticker') return puntos('sticker') + '<span class="pl-sep"></span>'
      + Object.keys(FORMAS).map(f => `<button type="button" class="pl-stk ${est.forma === f ? 'activo' : ''}" data-pl="forma" data-v="${f}" aria-label="${esc(NOMBRE_FORMA[f])}" title="${esc(NOMBRE_FORMA[f])}">${svgForma(f, est.color.sticker)}</button>`).join('')
      + PALABRAS.map(p => `<button type="button" class="pl-stk palabra ${est.forma === 'p:' + p ? 'activo' : ''}" data-pl="forma" data-v="p:${esc(p)}" style="--c:${est.color.sticker}">${esc(p)}</button>`).join('');
    if (h === 'washi') return puntos('washi') + '<span class="pl-sep"></span>' + PATRONES.map(([k, n]) => `<button type="button" class="pl-op ${est.patron === k ? 'activo' : ''}" data-pl="patron" data-v="${k}">${n}</button>`).join('');
    if (h === 'polaroid') return '<span class="pl-ayuda">Toca la hoja y elige una foto de tu Tablero de sueños.</span>';
    if (h === 'borrador') return '<span class="pl-ayuda">Pasa sobre un trazo para borrarlo, o toca una nota o sticker para quitarlo.</span>';
    return '';
  }
  P.barra = () => `<div class="pl-barra" role="toolbar" aria-label="Herramientas de la agenda">
      <div class="pl-herr">${HERR.map(([k, n, d]) => `<button type="button" class="pl-btn ${est.h === k ? 'activo' : ''}" data-pl="herr" data-v="${k}" aria-pressed="${est.h === k}" aria-label="${esc(n)}" title="${esc(n)}">${icono(d)}</button>`).join('')}
        <span class="flex1"></span>
        <button type="button" class="pl-btn" data-pl="deshacer" aria-label="Deshacer" title="Deshacer (Ctrl+Z)">${icono('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}</button>
        <button type="button" class="pl-btn" data-pl="rehacer" aria-label="Rehacer" title="Rehacer (Ctrl+Y)">${icono('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>')}</button></div>
      <div class="pl-opc">${opciones()}</div></div>`;

  function pintarBarra() {
    const b = document.querySelector('.pl-barra'); if (!b) return;
    b.querySelectorAll('[data-pl="herr"]').forEach(x => { const a = x.dataset.v === est.h; x.classList.toggle('activo', a); x.setAttribute('aria-pressed', a); });
    b.querySelector('.pl-opc').innerHTML = opciones();
    const libro = document.querySelector('.papel'); if (libro) libro.dataset.h = est.h;
    pintarHist();
  }
  function pintarHist() {
    const b = document.querySelector('.pl-barra'); if (!b) return;
    b.querySelector('[data-pl="deshacer"]').disabled = !est.hist.length;
    b.querySelector('[data-pl="rehacer"]').disabled = !est.rehacer.length;
  }

  /* ---------- Anotaciones: pintar ---------- */
  function puntosDe(s) { return String(s.p || '').split(' ').filter(Boolean).map(q => q.split(',').map(Number)); }
  function dTrazo(s) {
    const p = puntosDe(s); if (!p.length) return '';
    if (s.h === 'ond') {
      const [a, b] = [p[0], p[p.length - 1]]; const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); const y = a[1]; const paso = 14, amp = 4;
      let d = `M${x0} ${y}`; for (let x = x0, i = 0; x < x1; x += paso, i++) d += ` Q${x + paso / 2} ${y + (i % 2 ? amp : -amp)} ${Math.min(x + paso, x1)} ${y}`;
      return d;
    }
    if (p.length === 1) return `M${p[0][0]} ${p[0][1]} l0.1 0`;
    let d = `M${p[0][0]} ${p[0][1]}`;
    for (let i = 1; i < p.length - 1; i++) d += ` Q${p[i][0]} ${p[i][1]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`;
    const z = p[p.length - 1]; return d + ` L${z[0]} ${z[1]}`;
  }
  function pathTrazo(s) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', dTrazo(s)); path.setAttribute('stroke', s.c); path.setAttribute('fill', 'none');
    path.setAttribute('stroke-width', s.g); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('class', s.h === 'res' ? 'tr-res' : 'tr-lin');
    return path;
  }
  function htmlEl(o, sel) {
    const asas = sel ? `<button type="button" class="pl-asa quitar" data-asa="quitar" aria-label="Quitar">×</button><span class="pl-asa girar" data-asa="girar" aria-label="Girar" title="Girar"></span><span class="pl-asa tam" data-asa="tam" aria-label="Cambiar tamaño" title="Cambiar tamaño"></span>` : '';
    const editable = sel ? 'contenteditable="plaintext-only" spellcheck="true"' : '';
    let dentro = '';
    if (o.t === 'nota') dentro = `<div class="pl-tx" data-tx ${editable}>${esc(o.tx || '')}</div>`;
    else if (o.t === 'pestana') dentro = `<div class="pl-ban-pega" aria-hidden="true"></div><div class="pl-tx" data-tx ${editable}>${esc(o.tx || '')}</div>`;
    else if (o.t === 'texto') dentro = `<div class="pl-tx" data-tx ${editable}>${esc(o.tx || '')}</div>`;
    else if (o.t === 'sticker') dentro = String(o.f).startsWith('p:') ? `<span class="pl-palabra">${esc(o.f.slice(2))}</span>` : svgForma(o.f, o.c);
    else if (o.t === 'washi') dentro = `<div class="pl-cinta pat-${o.pt || 'rayas'}"></div>`;
    else if (o.t === 'polaroid') dentro = `<figure class="pl-pola"><div class="foto"><img data-img="${esc(o.img)}" alt=""></div><figcaption class="pl-tx" data-tx ${editable}>${esc(o.tx || '')}</figcaption></figure>`;
    return `<div class="pl-el pl-${o.t} ${o.lado ? 'lado-' + o.lado : ''} ${sel ? 'sel' : ''}" data-id="${o.id}" style="left:${o.x}%;top:${o.y}%;width:${o.w}%;--rot:${o.r || 0}deg;--c:${o.c || 'transparent'}">${dentro}${asas}</div>`;
  }
  function pintarHoja(hojaEl) {
    // Si se está escribiendo dentro de esta hoja, primero se guarda lo escrito
    const a = document.activeElement; if (a && hojaEl.contains(a) && a.blur) a.blur();
    const d = leer(hojaEl.dataset.pag);
    const svg = hojaEl.querySelector('.hoja-trazos'); svg.innerHTML = '';
    d.tr.forEach((s, i) => { const p = pathTrazo(s); p.dataset.i = i; svg.appendChild(p); });
    const capa = hojaEl.querySelector('.hoja-capa');
    capa.innerHTML = d.el.map(o => htmlEl(o, est.sel === o.id)).join('');
    R.img.pintar(capa);
  }
  function repintar(clave) { document.querySelectorAll('.hoja').forEach(h => { if (h.dataset.pag === clave) pintarHoja(h); }); }
  function repintarTodas() { document.querySelectorAll('.papel .hoja').forEach(pintarHoja); }

  /* ---------- Utilidades de puntero ---------- */
  function enPagina(hojaEl, e) {
    const r = hojaEl.getBoundingClientRect(); const alto = +hojaEl.dataset.h;
    return { x: (e.clientX - r.left) / r.width * 1000, y: (e.clientY - r.top) / r.height * alto, px: (e.clientX - r.left) / r.width * 100, py: (e.clientY - r.top) / r.height * 100, r };
  }
  function arrastre(alMover, alSoltar) {
    est.arrastrando = true;
    const mover = e => { e.preventDefault(); alMover(e); };
    const soltar = e => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar); est.arrastrando = false; alSoltar(e); };
    window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
  }

  /* ---------- Lápiz, resaltador y subrayado ---------- */
  function trazar(hojaEl, e) {
    const svg = hojaEl.querySelector('.hoja-trazos'); const h = est.h;
    const tipo = h === 'resaltador' ? 'res' : h === 'subrayar' ? (est.sub === 'ondulada' ? 'ond' : 'sub') : 'lap';
    const s = { h: tipo, c: est.color[h], g: tipo === 'res' ? 22 : tipo === 'lap' ? est.grosor * 1.4 : 3.2, p: '' };
    const p0 = enPagina(hojaEl, e); const pts = [[r1(p0.x), r1(p0.y)]];
    const path = pathTrazo(s); svg.appendChild(path);
    const recta = tipo === 'sub' || tipo === 'ond';
    arrastre(ev => {
      const p = enPagina(hojaEl, ev);
      if (recta) pts.splice(1, 1, [r1(p.x), pts[0][1]]);
      else { const z = pts[pts.length - 1]; if (Math.hypot(p.x - z[0], p.y - z[1]) >= 2.5) pts.push([r1(p.x), r1(p.y)]); }
      s.p = pts.map(q => q.join(',')).join(' '); path.setAttribute('d', dTrazo(s));
    }, () => {
      if (recta && pts.length < 2) { path.remove(); return; }
      s.p = pts.map(q => q.join(',')).join(' ');
      cambiar(hojaEl.dataset.pag, d => d.tr.push(s));
    });
  }

  /* ---------- Borrador ---------- */
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1]; const l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0;
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }
  function borrar(hojaEl, e) {
    const clave = hojaEl.dataset.pag; const antes = leer(clave); const quitar = new Set();
    const el = e.target.closest('.pl-el');
    if (el) { cambiar(clave, d => { d.el = d.el.filter(o => o.id !== el.dataset.id); }); return; }
    let previo = null;
    const probar = ev => {
      const actual = enPagina(hojaEl, ev);
      // Entre un movimiento y otro se revisan puntos intermedios (un gesto rápido no se salta los trazos)
      const pasos = previo ? Math.max(1, Math.ceil(Math.hypot(actual.x - previo.x, actual.y - previo.y) / 6)) : 1;
      for (let k = 1; k <= pasos; k++) probarEn(previo ? { x: previo.x + (actual.x - previo.x) * k / pasos, y: previo.y + (actual.y - previo.y) * k / pasos } : actual);
      previo = actual;
    };
    const probarEn = p => {
      antes.tr.forEach((s, i) => {
        if (quitar.has(i)) return; const pts = puntosDe(s); const tol = 10 + s.g / 2;
        const toca = pts.length === 1 ? Math.hypot(p.x - pts[0][0], p.y - pts[0][1]) < tol : pts.some((q, k) => k && distSeg(p.x, p.y, pts[k - 1], q) < tol + (s.h === 'ond' ? 5 : 0));
        if (toca) { quitar.add(i); const n = hojaEl.querySelector(`.hoja-trazos path[data-i="${i}"]`); if (n) n.style.opacity = '0'; }
      });
    };
    probar(e);
    arrastre(probar, () => { if (quitar.size) cambiar(clave, d => { d.tr = d.tr.filter((_, i) => !quitar.has(i)); }, antes); });
  }

  /* ---------- Poner notas, texto, stickers, washi y fotos ---------- */
  const ANCHO = { pestana: 30, nota: 24, texto: 36, sticker: 11, palabra: 22, washi: 28, polaroid: 26 };
  function poner(hojaEl, e) {
    const p = enPagina(hojaEl, e); const h = est.h;
    const crear = extra => {
      const w = extra.w || ANCHO[h];
      const o = Object.assign({ id: u.id(), t: h, x: r1(Math.max(0, Math.min(100 - w, p.px - w / 2))), y: r1(Math.max(0, p.py - 3)), w, r: h === 'nota' ? r1(Math.random() * 4 - 2) : h === 'washi' ? -6 : 0 }, extra);
      est.sel = o.id; est.h = 'mover';
      cambiar(hojaEl.dataset.pag, d => d.el.push(o)); pintarBarra();
      // Se enfoca al soltar el dedo o el mouse (si se enfoca antes, el mismo toque le quita el foco)
      if (h === 'nota' || h === 'texto' || h === 'pestana') {
        let hecho = false; const listo = () => { if (hecho) return; hecho = true; window.removeEventListener('pointerup', listo); enfocar(o.id); };
        window.addEventListener('pointerup', listo); setTimeout(listo, 450);
      }
    };
    if (h === 'nota') crear({ c: est.color.nota, tx: '' });
    else if (h === 'pestana') {
      // Se pega en el borde exterior de la hoja más cercano y sobresale
      const w = ANCHO.pestana; const lado = hojaEl.classList.contains('izq') ? 'izq' : hojaEl.classList.contains('der') ? 'der' : (p.px < 50 ? 'izq' : 'der');
      crear({ c: est.color.pestana, tx: '', x: lado === 'der' ? r1(100 - w * 0.55) : r1(-w * 0.45), y: r1(Math.max(1, Math.min(94, p.py - 2))), r: 0, lado });
    }
    else if (h === 'texto') crear({ c: est.color.texto, tx: '' });
    else if (h === 'sticker') crear(String(est.forma).startsWith('p:') ? { f: est.forma, c: est.color.sticker, w: ANCHO.palabra } : { f: est.forma, c: est.color.sticker });
    else if (h === 'washi') crear({ c: est.color.washi, pt: est.patron });
    else if (h === 'polaroid') elegirFoto(img => crear({ img, tx: '' }));
  }
  function elegirFoto(listo) {
    const fotos = db.lista('suenos').filter(s => s.imagenId);
    if (!fotos.length) { ui.toast('Primero sube fotos a tu Tablero de sueños.', 'aviso', 5000); return; }
    const m = ui.modal({
      titulo: 'Elige una foto de tu tablero', ancho: 'ancho',
      html: `<div class="pl-fotos">${fotos.map(s => `<button type="button" class="pl-foto-op foto" data-acc="elegir" data-img="${esc(s.imagenId)}" aria-label="${esc(s.titulo || 'Foto')}"><img data-img="${esc(s.imagenId)}" alt=""></button>`).join('')}</div>`,
      acciones: { elegir: (b, e, mm) => { mm.cerrar(); listo(b.dataset.img); } }
    });
    R.img.pintar(m.capa);
  }
  function enfocar(id) {
    setTimeout(() => {
      const t = document.querySelector(`.pl-el[data-id="${id}"] [data-tx]`); if (!t) return;
      t.focus({ preventScroll: true }); const sel = window.getSelection(); sel.selectAllChildren(t); sel.collapseToEnd();
    }, 30);
  }
  function seleccionar(id) {
    if (est.sel === id) return;
    const previa = est.sel; est.sel = id;
    document.querySelectorAll('.papel .hoja').forEach(h => {
      if ((previa && h.querySelector(`.pl-el[data-id="${previa}"]`)) || (id && h.querySelector(`.pl-el[data-id="${id}"]`))) pintarHoja(h);
    });
  }

  /* ---------- Mover, girar y cambiar el tamaño de un elemento ---------- */
  function moverEl(hojaEl, nodo, e, asa) {
    const clave = hojaEl.dataset.pag; const id = nodo.dataset.id; const d0 = leer(clave); const o = d0.el.find(x => x.id === id); if (!o) return;
    const r = hojaEl.getBoundingClientRect(); const ini = { x: e.clientX, y: e.clientY }; let movido = false;
    const nr = nodo.getBoundingClientRect(); const cx = nr.left + nr.width / 2, cy = nr.top + nr.height / 2;
    const ang0 = Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
    const n = { x: o.x, y: o.y, w: o.w, r: o.r || 0 };
    arrastre(ev => {
      const dx = (ev.clientX - ini.x) / r.width * 100, dy = (ev.clientY - ini.y) / r.height * 100;
      if (!movido && Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) < 4) return; movido = true;
      if (asa === 'tam') { n.w = r1(Math.max(5, Math.min(95, o.w + dx))); nodo.style.width = n.w + '%'; }
      else if (asa === 'girar') { n.r = r1((o.r || 0) + Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI - ang0); nodo.style.setProperty('--rot', n.r + 'deg'); }
      else { n.x = r1(Math.max(-o.w * 0.6, Math.min(100 - o.w * 0.4, o.x + dx))); n.y = r1(Math.max(-3, Math.min(97, o.y + dy))); nodo.style.left = n.x + '%'; nodo.style.top = n.y + '%'; }
    }, () => {
      if (movido) cambiar(clave, d => { const x = d.el.find(q => q.id === id); if (x) Object.assign(x, n); }, d0);
      else if (!asa) { if (est.sel !== id) seleccionar(id); }
    });
  }

  /* ---------- Arrastrar eventos a otro día u hora ---------- */
  function destinoEn(x, y) {
    const t = document.elementFromPoint(x, y); if (!t) return null;
    const horas = t.closest('.pl-horas'); if (horas) return { nodo: horas, fecha: horas.dataset.dia, horas };
    const dia = t.closest('[data-dia]'); return dia ? { nodo: dia, fecha: dia.dataset.dia } : null;
  }
  function moverEv(chip, e) {
    const ini = { x: e.clientX, y: e.clientY }; const cr = chip.getBoundingClientRect(); const offY = e.clientY - cr.top;
    let fantasma = null, destino = null;
    arrastre(ev => {
      if (!fantasma && Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) < 6) return;
      if (!fantasma) {
        fantasma = chip.cloneNode(true); fantasma.classList.add('pl-fantasma'); fantasma.style.cssText += `;width:${cr.width}px;height:${cr.height}px;top:0;left:0`;
        document.body.appendChild(fantasma); chip.classList.add('arrastrado');
      }
      fantasma.style.transform = `translate(${ev.clientX - (ini.x - cr.left)}px, ${ev.clientY - offY}px)`;
      const d = destinoEn(ev.clientX, ev.clientY);
      if (destino && (!d || d.nodo !== destino.nodo)) destino.nodo.classList.remove('destino');
      destino = d; if (d) d.nodo.classList.add('destino');
      if (d && d.horas) { const hr = d.horas.getBoundingClientRect(); d.min = Math.round((H_INI * 60 + (ev.clientY - offY - hr.top) / hr.height * MIN_TOTAL) / 15) * 15; d.min = Math.max(H_INI * 60, Math.min(H_FIN * 60 - 15, d.min)); }
    }, () => {
      if (!fantasma) { abrir(chip); return; }
      fantasma.remove(); chip.classList.remove('arrastrado'); if (destino) destino.nodo.classList.remove('destino');
      if (destino) soltarEv(chip.dataset, destino);
    });
  }
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  function soltarEv(ds, dest) {
    const fecha = dest.fecha, min = dest.min;
    if (ds.der === 'tarea') {
      const t = db.obtener('tareas', ds.id); if (!t) return;
      // En el horario: queda planeada a esa hora. En un día: se mueve su plan o, si no tiene, su fecha límite.
      if (min != null) {
        const dur = t.planHora && t.planFin ? u.minutos(t.planFin) - u.minutos(t.planHora) : null;
        db.actualizar('tareas', t.id, { planFecha: fecha, planHora: hm(min), planFin: dur ? hm(Math.min(min + dur, 23 * 60 + 59)) : (t.planFin && t.planHora ? null : t.planFin || null) });
        R.tareas.anotar(t.id, `Planeada desde la agenda: ${u.fmtFecha(fecha)} a las ${u.fmtHora(hm(min))}`);
        ui.toast(`Tarea planeada a las ${u.fmtHora(hm(min))}.`);
      }
      else if (fecha === ds.f) return;
      else if (t.planFecha) { db.actualizar('tareas', t.id, { planFecha: fecha }); ui.toast('Tarea movida a ese día (su fecha límite no cambia).'); }
      else { db.actualizar('tareas', t.id, { fechaLimite: fecha }); ui.toast('Fecha límite de la tarea cambiada.'); }
      R.app.refrescar(); return;
    }
    if (ds.der === 'cita') { const c = { fecha }; if (min != null) c.hora = hm(min); db.actualizar('citasMedicas', ds.id, c); ui.toast('Cita médica movida.'); R.app.refrescar(); return; }
    if (ds.der === 'ejercicio') { if (fecha !== ds.f || min != null) ui.toast('El plan de ejercicio se cambia desde Salud: edita sus días u hora.', 'aviso', 4500); return; }
    if (ds.der === 'pago') { if (fecha !== ds.f || min != null) ui.toast('Los pagos se mueven desde Finanzas: cambia el día del gasto fijo o de la deuda.', 'aviso', 4500); return; }
    if (ds.der === 'meta') { if (R.metas.moverDia(ds.id, ds.f, fecha)) R.app.refrescar(); return; }
    if (ds.der === 'actividad') { const c = { fecha }; if (min != null) c.hora = hm(min); db.actualizar('actividades', ds.id, c); R.app.refrescar(); return; }
    const ev = db.obtener('eventos', ds.id); if (!ev) return;
    let ini = ev.inicio, fin = ev.fin;
    if (min != null) { const dur = ev.inicio && ev.fin ? u.minutos(ev.fin) - u.minutos(ev.inicio) : null; ini = hm(min); fin = dur != null ? hm(Math.min(min + dur, 23 * 60 + 59)) : ev.fin; }
    if (fecha === ds.f && ini === ev.inicio) return;
    const serie = ev.repeticion && ev.repeticion !== 'no';
    if (!serie) {
      const antes = { fecha: ev.fecha, inicio: ev.inicio, fin: ev.fin }, despues = { fecha, inicio: ini, fin };
      db.actualizar('eventos', ev.id, despues);
      est.hist.push({ t: 'ev', id: ev.id, antes, despues }); est.rehacer.length = 0;
      R.app.refrescar(); return;
    }
    ui.modal({
      titulo: 'Mover evento repetido', ancho: 'estrecho', html: `<p>«${esc(ev.titulo)}» se repite. ¿Qué quieres mover?</p>`,
      botones: '<button class="btn btn-sec" data-cerrar>Cancelar</button><span class="flex1"></span><button class="btn btn-sec" data-acc="una">Solo esta vez</button><button class="btn btn-primario" data-acc="serie">Toda la serie</button>',
      acciones: {
        una: (b, e, m) => {
          db.actualizar('eventos', ev.id, { excepciones: [...(ev.excepciones || []), ds.f] });
          const copia = Object.assign({}, ev, { fecha, inicio: ini, fin, repeticion: 'no', completadas: [], excepciones: [], estado: 'programado', ejemplo: false }); delete copia.id; db.crear('eventos', copia);
          m.cerrar(); R.app.refrescar();
        },
        serie: (b, e, m) => { db.actualizar('eventos', ev.id, { fecha: u.sumarDias(ev.fecha, u.diasEntre(ds.f, fecha)), inicio: ini, fin }); m.cerrar(); R.app.refrescar(); }
      }
    });
  }

  /* ---------- Abrir un evento (completar, reprogramar, editar, eliminar) ---------- */
  function abrir(chip) {
    const ds = chip.dataset;
    if (ds.der === 'tarea') { R.tareas.editar(ds.id); return; }
    if (ds.der === 'meta') { R.metas.abrir(ds.id); return; }
    if (ds.der === 'pago') { R.finanzas.abrirPago(ds.id, ds.f); return; }
    if (ds.der === 'ejercicio') { R.salud.abrirPlanDia(ds.id, ds.f); return; }
    if (ds.der === 'cita') { R.salud.editarCita(ds.id); return; }
    if (ds.der) { R.app.ir('actividades'); return; }
    const ev = db.obtener('eventos', ds.id); if (!ev) return;
    const hecho = ev.estado === 'completado' || (ev.completadas || []).includes(ds.f);
    const acc = R.mod.agenda.acciones; const arg = { dataset: { id: ev.id, f: ds.f } };
    const correr = async (fn, m) => { m.cerrar(); const r = await fn(arg); if (r !== false) R.app.refrescar(); };
    ui.modal({
      titulo: ev.titulo, ancho: 'estrecho',
      html: `<p class="nota">${esc(u.fmtFecha(ds.f, 'larga'))}${ev.inicio ? ' · ' + esc(u.fmtHora(ev.inicio)) + (ev.fin ? ' a ' + esc(u.fmtHora(ev.fin)) : '') : ' · Todo el día'}</p>
        <p class="nota">${esc(ev.categoria || '')}${ev.ubicacion ? ' · ' + esc(ev.ubicacion) : ''}${ev.repeticion && ev.repeticion !== 'no' ? ' · se repite' : ''}</p>
        ${ev.descripcion ? `<p style="margin-top:8px">${esc(ev.descripcion)}</p>` : ''}${ev.notas ? `<p class="nota" style="margin-top:6px"><i>${esc(ev.notas)}</i></p>` : ''}`,
      botones: `<button class="btn btn-texto peligro" data-acc="eliminar">Eliminar</button><span class="flex1"></span><button class="btn btn-sec" data-acc="reprogramar">Reprogramar</button><button class="btn btn-sec" data-acc="editar">Editar</button><button class="btn btn-primario" data-acc="completar">${hecho ? 'Marcar pendiente' : 'Completado'}</button>`,
      acciones: {
        completar: (b, e, m) => correr(acc.completar, m),
        reprogramar: (b, e, m) => correr(acc.reprogramar, m),
        editar: (b, e, m) => correr(acc.editar, m),
        eliminar: (b, e, m) => correr(acc.eliminar, m)
      }
    });
  }

  /* ---------- Escribir un evento sobre un renglón ---------- */
  function escribirEn(zona, e, conHora) {
    if (zona.querySelector('.pl-escribe')) return;
    const fecha = zona.dataset.escribir || zona.dataset.escribirHora;
    let inicioHM = null;
    const caja = document.createElement('input');
    caja.className = 'pl-escribe'; caja.type = 'text'; caja.setAttribute('aria-label', 'Escribe el evento y pulsa Enter'); caja.placeholder = 'Escribe y pulsa Enter…'; caja.maxLength = 120;
    if (conHora) {
      const hr = zona.getBoundingClientRect(); const m = Math.floor((H_INI * 60 + (e.clientY - hr.top) / hr.height * MIN_TOTAL) / 30) * 30;
      inicioHM = hm(Math.max(H_INI * 60, Math.min(H_FIN * 60 - 30, m)));
      caja.style.top = ((u.minutos(inicioHM) - H_INI * 60) / MIN_TOTAL * 100) + '%'; caja.classList.add('en-hora'); caja.placeholder = `${u.fmtHora(inicioHM)} · escribe y pulsa Enter…`;
      zona.querySelector('.pl-bloques').appendChild(caja);
    } else zona.appendChild(caja);
    est.editando = true; caja.focus();
    let listo = false;
    const terminar = guardar => {
      if (listo) return; listo = true; est.editando = false;
      const t = caja.value.trim(); caja.remove();
      if (guardar && t) {
        const fin = inicioHM ? hm(u.minutos(inicioHM) + 60) : '';
        db.crear('eventos', { titulo: t, fecha, inicio: inicioHM || '', fin, tipo: 'evento', categoria: 'Personal', prioridad: 'P3', estado: 'programado', repeticion: 'no', completadas: [], excepciones: [] });
        R.app.refrescar();
      }
    };
    caja.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); terminar(true); } if (ev.key === 'Escape') terminar(false); });
    caja.addEventListener('blur', () => terminar(true));
  }

  /* ---------- Deshacer y rehacer ---------- */
  function aplicar(paso, cual) {
    if (paso.t === 'pag') { escribir(paso.clave, paso[cual]); repintar(paso.clave); return; }
    if (paso.t === 'ev' && db.obtener('eventos', paso.id)) { db.actualizar('eventos', paso.id, paso[cual]); R.app.refrescar(); }
  }
  function deshacer() { const p = est.hist.pop(); if (!p) return; est.rehacer.push(p); est.sel = null; aplicar(p, 'antes'); pintarHist(); }
  function rehacer() { const p = est.rehacer.pop(); if (!p) return; est.hist.push(p); est.sel = null; aplicar(p, 'despues'); pintarHist(); }

  /* ---------- Conexión con la vista ---------- */
  function alPresionar(e) {
    if (e.button && e.button !== 0) return;
    const hojaEl = e.target.closest('.hoja'); if (!hojaEl) return;
    const h = est.h;
    if (e.target.closest('[data-intencion]') || e.target.closest('.pl-escribe')) return;
    if (h === 'borrador') { e.preventDefault(); borrar(hojaEl, e); return; }
    if (h === 'lapiz' || h === 'resaltador' || h === 'subrayar') { e.preventDefault(); trazar(hojaEl, e); return; }
    if (h !== 'mover') { e.preventDefault(); poner(hojaEl, e); return; }
    // Mover y escribir
    const asa = e.target.closest('[data-asa]'); const nodo = e.target.closest('.pl-el');
    if (asa && nodo) {
      e.preventDefault();
      if (asa.dataset.asa === 'quitar') { const id = nodo.dataset.id; est.sel = null; cambiar(hojaEl.dataset.pag, d => { d.el = d.el.filter(o => o.id !== id); }); return; }
      moverEl(hojaEl, nodo, e, asa.dataset.asa); return;
    }
    if (nodo) {
      if (nodo.classList.contains('sel') && e.target.closest('[data-tx]')) return;   // escribir dentro de la nota
      e.preventDefault(); moverEl(hojaEl, nodo, e, null); return;
    }
    if (est.sel) seleccionar(null);
    const chip = e.target.closest('.pl-ev');
    if (chip) { if (e.target.closest('button')) return; e.preventDefault(); moverEv(chip, e); return; }
    if (e.target.closest('button, a, [contenteditable]')) return;
    const zonaHora = e.target.closest('[data-escribir-hora]'); const zona = e.target.closest('[data-escribir]');
    if (zona || zonaHora) {
      const ini = { x: e.clientX, y: e.clientY };
      const arriba = ev => { window.removeEventListener('pointerup', arriba); if (Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) < 8) escribirEn(zona || zonaHora, ev, !zona && !!zonaHora); };
      window.addEventListener('pointerup', arriba);
    }
  }
  function alClicBarra(e) {
    const b = e.target.closest('[data-pl]'); if (!b) return;
    const k = b.dataset.pl, v = b.dataset.v;
    if (k === 'herr') { est.h = v; if (v !== 'mover') est.sel = null; repintarTodas(); }
    else if (k === 'color') est.color[b.dataset.tipo] = v;
    else if (k === 'grosor') est.grosor = +v;
    else if (k === 'sub') est.sub = v;
    else if (k === 'forma') est.forma = v;
    else if (k === 'patron') est.patron = v;
    else if (k === 'deshacer') { deshacer(); return; }
    else if (k === 'rehacer') { rehacer(); return; }
    pintarBarra();
  }
  // Texto de notas, polaroids y la intención de la semana
  let antesTexto = null;
  function alEnfocar(e) {
    const t = e.target.closest('[data-tx], [data-intencion]'); if (!t) return;
    est.editando = true; const h = t.closest('.hoja'); antesTexto = h ? leer(h.dataset.pag) : null;
  }
  function alDesenfocar(e) {
    const t = e.target.closest('[data-tx], [data-intencion]'); if (!t) return;
    est.editando = false; const h = t.closest('.hoja'); if (!h) return;
    const texto = (t.innerText || '').replace(/\n+$/, '');
    if (t.dataset.intencion) { cambiar(h.dataset.pag, d => { d.tx = texto; }, antesTexto); return; }
    const id = t.closest('.pl-el').dataset.id;
    const siguiente = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(`.pl-el[data-id="${id}"]`);
    const d0 = antesTexto; const actual = leer(h.dataset.pag); const o = actual.el.find(x => x.id === id);
    if (o && (o.tx || '') !== texto) cambiar(h.dataset.pag, d => { const x = d.el.find(q => q.id === id); if (x) x.tx = texto; }, d0);
    // Una nota de texto que quedó vacía se quita sola
    if (o && o.t === 'texto' && !texto && !siguiente) cambiar(h.dataset.pag, d => { d.el = d.el.filter(q => q.id !== id); });
  }
  let tecladoListo = false;
  function teclado(e) {
    if (!R.app || R.app.clave !== 'agenda' || !document.querySelector('.papel')) return;
    const escribiendo = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (document.body.classList.contains('con-modal') || escribiendo) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); deshacer(); }
    else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); rehacer(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && est.sel) {
      const n = document.querySelector(`.pl-el[data-id="${est.sel}"]`); const h = n && n.closest('.hoja');
      if (h) { e.preventDefault(); const id = est.sel; est.sel = null; cambiar(h.dataset.pag, d => { d.el = d.el.filter(o => o.id !== id); }); }
    }
    else if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('pl-ev')) abrir(e.target);
  }

  /** Lo llama la vista de la agenda después de pintar. */
  P.despues = raiz => {
    const libro = raiz.querySelector('.papel'); if (!libro) return;
    libro.dataset.h = est.h;
    repintarTodas(); pintarHist();
    libro.addEventListener('pointerdown', alPresionar);
    libro.addEventListener('focusin', alEnfocar);
    libro.addEventListener('focusout', alDesenfocar);
    raiz.querySelector('.pl-barra').addEventListener('click', alClicBarra);
    if (!tecladoListo) { tecladoListo = true; document.addEventListener('keydown', teclado); }
    R.app.ocupado = () => R.app.clave === 'agenda' && (est.editando || est.arrastrando);
  };

  /** Búsqueda: texto escrito en notas, polaroids e intención de la semana. */
  P.buscar = q => {
    const out = [];
    db.lista(COL).forEach(r => {
      const textos = [r.tx || ''].concat((r.el || []).map(o => o.tx || '')).filter(t => t && u.contiene(t, q));
      if (!textos.length) return;
      const m = String(r.id).match(/^(sem|dia|mes)-(\d{4}-\d{2}(?:-\d{2})?)/); if (!m) return;
      const vista = m[1] === 'sem' ? 'semana' : m[1];
      const fecha = m[1] === 'mes' ? m[2] + '-01' : m[2];
      out.push({ titulo: textos[0].slice(0, 80), sub: `Nota en la agenda · ${u.fmtFecha(fecha)}`, abrir: () => { R.agenda.est.vista = vista; R.agenda.est.fecha = fecha; R.app.ir('agenda'); } });
    });
    return out;
  };
})();
