/* ==========================================================================
   Actividades · Disfrutar mi vida
   Lista de deseos, actividades programadas (aparecen en la Agenda) y
   recuerdos vividos con fotografías: "Momentos vividos".
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const CATS = ['Con mi esposo', 'Con amistades', 'Salidas', 'Restaurantes', 'Cafeterías', 'Viajes', 'Naturaleza', 'Culturales', 'Iglesia', 'Hobbies', 'Experiencias personales', 'Gratuitas'];
  const ESTADOS = { deseada: 'Quiero hacerlo', programada: 'Programada', vivida: 'Vivida' };

  const CAMPOS = [
    { k: 'titulo', l: 'Actividad', req: true, ph: 'Ej.: Picnic en el Jardín Botánico' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(CATS), ancho: 'medio' },
    { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS), ancho: 'medio' },
    { k: 'fecha', l: 'Fecha', t: 'date', ancho: 'tercio', ayuda: 'Las programadas aparecen en tu Agenda.' },
    { k: 'hora', l: 'Hora', t: 'time', ancho: 'tercio' },
    { k: 'lugar', l: 'Lugar', ancho: 'tercio' },
    { k: 'conQuien', l: 'Con quién', ancho: 'medio' },
    { k: 'presupuesto', l: 'Presupuesto estimado (RD$)', t: 'dinero', ancho: 'medio' },
    { k: 'costoReal', l: 'Costo real (si ya la viviste)', t: 'dinero', ancho: 'medio' },
    { k: 'gratuita', l: 'Es gratuita', t: 'check', ancho: 'medio' },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2 },
    { k: 'recuerdo', l: 'Mi recuerdo (cómo se sintió, qué quiero recordar)', t: 'textarea', filas: 3 }
  ];
  /* ---------- Fase 3 (2026-12-29): el costo real, como gasto en Finanzas (solo si ella lo elige; sin duplicar) ---------- */
  const CAT_FIN = { 'Restaurantes': 'Restaurantes y cafés', 'Cafeterías': 'Restaurantes y cafés', 'Iglesia': 'Iglesia y donaciones' };
  const gastoDe = a => a ? db.lista('movimientos').find(m => m.actividadId === a.id && m.tipo === 'gasto') || null : null;
  /** Pregunta si registrar el costo real como gasto. Solo pregunta sola una vez por actividad; después queda el botón del álbum. */
  function ofrecerGasto(id) {
    const a = db.obtener('actividades', id); const F = R.finanzas;
    if (!a || !F || !(+a.costoReal > 0) || gastoDe(a)) return;
    if (a.finanzas !== 'preguntado') db.actualizar('actividades', a.id, { finanzas: 'preguntado' });
    const cats = F.CAT_GAS || ['Ocio']; const sug = CAT_FIN[a.categoria] || 'Ocio';
    ui.editar({
      titulo: '¿Lo registro en Finanzas?', textoGuardar: 'Registrar gasto',
      campos: [
        { k: 'libro', l: 'Libro', t: 'select', op: ui.opciones(F.LIBROS), ancho: 'medio' },
        { k: 'categoria', l: 'Categoría del gasto', t: 'select', op: ui.listaOp(cats), ancho: 'medio' },
        { k: 'metodo', l: 'Forma de pago', t: 'select', op: ui.listaOp(['Efectivo', 'Tarjeta de débito', 'Tarjeta de crédito', 'Transferencia', 'Otro']), ancho: 'medio' }],
      valores: { libro: db.ajustes().finanzaActiva || 'personal', categoria: cats.includes(sug) ? sug : cats[0], metodo: 'Tarjeta de débito' },
      extraHTML: `<p class="nota fin-aviso">Se registrará un gasto de <b>${esc(u.mon(a.costoReal))}</b> el <b>${esc(u.fmtFecha(a.fecha || u.hoy()))}</b>: «${esc(a.titulo)}». Queda unido a esta actividad: si cambias el costo o la borras, te preguntaré qué hacer con el gasto. Si no quieres registrarlo, toca «Cancelar»: no te lo vuelvo a preguntar solo, y podrás hacerlo después desde el álbum.</p>`,
      guardar: v => {
        if (gastoDe(a)) return true;
        db.crear('movimientos', { libro: v.libro, tipo: 'gasto', fecha: a.fecha || u.hoy(), monto: +a.costoReal, descripcion: a.titulo, categoria: v.categoria, clase: 'variable', metodo: v.metodo, notas: 'Desde Actividades', actividadId: a.id });
        ui.toast(`Gasto registrado en Finanzas (${F.LIBROS[v.libro]}).`);
        return true;
      }
    });
  }
  /** Después de guardar: ofrecer el gasto o, si ya existe y cambió el costo o la fecha, preguntar si se actualiza. */
  async function trasGuardar(id) {
    const a = db.obtener('actividades', id); if (!a) return;
    const g = gastoDe(a);
    if (!g) { if (a.estado === 'vivida' && +a.costoReal > 0 && a.finanzas !== 'preguntado') ofrecerGasto(id); return; }
    const costo = +a.costoReal || 0, fecha = a.fecha || g.fecha;
    if (costo === +g.monto && fecha === g.fecha) return;
    if (!costo) {
      if (await ui.confirmar(`Quitaste el costo de «${a.titulo}». ¿Borro también su gasto de ${u.mon(g.monto)} en Finanzas?`, { titulo: 'Gasto en Finanzas', si: 'Sí, borrarlo', no: 'No, dejarlo' })) { db.eliminar('movimientos', g.id); ui.toast('Gasto borrado de Finanzas.'); }
      else db.actualizar('movimientos', g.id, { actividadId: null });
    } else if (await ui.confirmar(`El gasto en Finanzas dice ${u.mon(g.monto)} el ${u.fmtFecha(g.fecha)}. ¿Lo cambio a ${u.mon(costo)} el ${u.fmtFecha(fecha)}?`, { titulo: 'Gasto en Finanzas', si: 'Sí, actualizarlo', no: 'No, dejarlo igual', peligro: false })) {
      db.actualizar('movimientos', g.id, { monto: costo, fecha }); ui.toast('Gasto actualizado en Finanzas.');
    }
    R.app.refrescar();
  }
  const lineaFin = a => { if (a.estado !== 'vivida' || !(+a.costoReal > 0)) return ''; const g = gastoDe(a);
    return g ? `<p class="fin-linea">${ic('finanzas')}En Finanzas: ${esc(u.mon(g.monto, 0))} · ${esc((R.finanzas && R.finanzas.LIBROS[g.libro]) || g.libro)}</p>` : `<button type="button" class="fin-linea fin-btn" data-acc="aFinanzas" data-id="${a.id}">${ic('finanzas')}Registrar el costo en Finanzas</button>`; };

  function guardarPuntos(a) {
    const clave = 'ac:' + a.id;
    if (a.estado === 'vivida') pts.otorgar(clave, pts.ACCIONES.actividad.p, 'Actividad vivida: ' + a.titulo, 'ocio', a.fecha || u.hoy()); else pts.retirar(clave);
  }
  function editar(id, defaults = {}) {
    const a = id ? db.obtener('actividades', id) : null;
    ui.editar({
      titulo: a ? 'Editar actividad' : 'Nueva actividad', campos: CAMPOS,
      valores: a || Object.assign({ categoria: 'Salidas', estado: 'deseada' }, defaults),
      guardar: v => {
        if (v.estado === 'programada' && !v.fecha) return 'Para programarla, indica la fecha.';
        if (v.estado === 'vivida' && !v.fecha) v.fecha = u.hoy();
        let r; if (a) { db.actualizar('actividades', a.id, Object.assign(v, { ejemplo: false })); r = db.obtener('actividades', a.id); } else r = db.crear('actividades', Object.assign(v, { fotos: [] }));
        guardarPuntos(r); setTimeout(() => trasGuardar(r.id), 60); return true;
      },
      eliminar: a ? async () => {
        const g = gastoDe(a);
        if (g) { if (await ui.confirmar(`Esta actividad tiene un gasto de ${u.mon(g.monto)} en Finanzas. ¿Lo borro también?`, { titulo: 'Gasto en Finanzas', si: 'Sí, borrarlo', no: 'No, dejarlo' })) db.eliminar('movimientos', g.id); else db.actualizar('movimientos', g.id, { actividadId: null }); }
        for (const f of a.fotos || []) await R.img.eliminar(f); pts.retirar('ac:' + a.id); db.eliminar('actividades', a.id);
      } : null
    });
  }

  const est = { vista: 'deseos', cat: '' };
  const filtrar = l => est.cat ? l.filter(a => a.categoria === est.cat) : l;

  function tarjeta(a) {
    const foto = (a.fotos || [])[0];
    return `<article class="tarjeta actividad pila" style="gap:8px">${foto ? `<div class="foto-portada"><img data-img="${foto}" alt="${esc(a.titulo)}"></div>` : ''}
      <div class="fila entre"><span class="chip chip-champ">${esc(a.categoria)}</span>${a.gratuita ? '<span class="chip chip-ok">Gratis</span>' : ''}</div>
      <h3>${esc(a.titulo)}${ui.ejemplo(a)}</h3>
      <div class="item-meta">${a.fecha ? `<span>${ic('agenda')}${esc(u.fmtFecha(a.fecha, 'dia'))}${a.hora ? ' · ' + esc(u.fmtHora(a.hora)) : ''}</span>` : ''}${a.lugar ? `<span>${ic('lugar')}${esc(a.lugar)}</span>` : ''}${a.conQuien ? `<span>${ic('persona')}${esc(a.conQuien)}</span>` : ''}${a.presupuesto ? `<span>${esc(u.mon(a.presupuesto, 0))}</span>` : ''}</div>
      ${a.notas ? `<p class="nota">${esc(u.recorte(a.notas, 120))}</p>` : ''}
      <div class="fila">${a.estado === 'deseada' ? ui.btn('Programar', 'programar', { clase: 'btn-sec btn-peq', icono: 'agenda', attrs: `data-id="${a.id}"` }) : ''}${a.estado !== 'vivida' ? ui.btn('¡La viví!', 'vivida', { clase: 'btn-primario btn-peq', icono: 'corazon', attrs: `data-id="${a.id}"` }) : ''}${ui.btnIc('editar', 'editar', 'Editar', `data-id="${a.id}"`)}</div></article>`;
  }
  function vLista(estado, vacio) {
    let l = filtrar(db.lista('actividades').filter(a => a.estado === estado));
    l = l.slice().sort((a, b) => estado === 'programada' ? String(a.fecha).localeCompare(String(b.fecha)) : String(b.creado || '').localeCompare(String(a.creado || '')));
    return l.length ? `<div class="rejilla g3">${l.map(tarjeta).join('')}</div>` : ui.vacio(vacio);
  }
  /* ---------- Fase 1 (2026-12-29): álbum de recuerdos ---------- */
  const vividasFiltradas = () => filtrar(db.lista('actividades').filter(a => a.estado === 'vivida' && a.fecha)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creado || '').localeCompare(String(a.creado || '')));
  /** Misma fecha hace N meses (si el mes es más corto, su último día). */
  function haceMeses(n) {
    const d = u.fecha(u.hoy()); const y = d.getFullYear(), m = d.getMonth() - n; const ult = new Date(y, m + 1, 0).getDate();
    const x = new Date(y, m, Math.min(d.getDate(), ult)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  /** Recuerdos vividos alrededor (±3 días) de la misma fecha hace un mes y hace un año. */
  function haceTiempo(l) {
    const cerca = f => l.filter(a => a.fecha >= u.sumarDias(f, -3) && a.fecha <= u.sumarDias(f, 3));
    return [['Hace un año', cerca(haceMeses(12))], ['Hace un mes', cerca(haceMeses(1))]].filter(([, xs]) => xs.length);
  }
  function pagina(a) {
    const fotos = a.fotos || [];
    return `<article class="al-pag ${fotos.length ? '' : 'sin'}">
      ${fotos.length ? `<button type="button" class="al-portada" data-acc="verFoto" data-id="${a.id}" data-i="0" aria-label="Ver las fotos de ${esc(a.titulo)} en grande"><img data-img="${fotos[0]}" alt="${esc(a.titulo)}">${fotos.length > 1 ? `<span class="al-cuenta">${ic('foto')}${fotos.length}</span>` : ''}</button>
        ${fotos.length > 1 ? `<div class="al-miniaturas">${fotos.slice(1, 6).map((f, k) => `<button type="button" class="foto" data-acc="verFoto" data-id="${a.id}" data-i="${k + 1}" aria-label="Ver foto ${k + 2}"><img data-img="${f}" alt=""></button>`).join('')}${fotos.length > 6 ? `<button type="button" class="al-mas" data-acc="verFoto" data-id="${a.id}" data-i="6">+${fotos.length - 6}</button>` : ''}</div>` : ''}`
        : `<button type="button" class="al-vacia" data-acc="fotos" data-id="${a.id}">${ic('foto')}<span>Agrega fotos de este momento</span></button>`}
      <div class="al-txt"><p class="al-et">${esc(u.fmtFecha(a.fecha, 'dia'))} · ${esc(a.categoria || '')}</p>
        <h3>${esc(a.titulo)}${ui.ejemplo(a)}</h3>
        ${a.recuerdo ? `<p class="al-rec">${esc(a.recuerdo)}</p>` : `<button type="button" class="al-escribir" data-acc="editar" data-id="${a.id}">Escribe cómo se sintió este momento…</button>`}
        <div class="item-meta">${a.lugar ? `<span>${ic('lugar')}${esc(a.lugar)}</span>` : ''}${a.conQuien ? `<span>${ic('persona')}${esc(a.conQuien)}</span>` : ''}${a.costoReal ? `<span>Costó ${esc(u.mon(a.costoReal, 0))}</span>` : ''}</div>
        ${lineaFin(a)}
        <div class="fila">${fotos.length ? ui.btn('Agregar fotos', 'fotos', { clase: 'btn-sec btn-peq', icono: 'foto', attrs: `data-id="${a.id}"` }) : ''}${ui.btn('Editar', 'editar', { clase: 'btn-texto btn-peq', icono: 'editar', attrs: `data-id="${a.id}"` })}</div></div></article>`;
  }
  function vVividas() {
    const l = vividasFiltradas();
    if (!l.length) return ui.vacio(est.cat ? 'Todavía no hay momentos vividos en esta categoría.' : 'Cuando vivas una actividad, guárdala aquí con fotos y un recuerdo. Tu álbum se irá llenando solo.', ui.btn('Guardar un momento vivido', 'nueva', { clase: 'btn-primario', icono: 'corazon' }));
    const anio = u.hoy().slice(0, 4); const esteAnio = l.filter(a => String(a.fecha).startsWith(anio)).length; const nFotos = u.suma(l, a => (a.fotos || []).length);
    const ht = haceTiempo(l);
    return `<div class="tarjeta morada al-cab"><p class="eyebrow" style="color:var(--champagne)">Mi álbum de momentos vividos</p><h2>${esteAnio} ${esteAnio === 1 ? 'momento vivido' : 'momentos vividos'} en ${anio}</h2><p class="nota">${l.length} en total · ${nFotos} ${nFotos === 1 ? 'foto' : 'fotos'}. La vida no solo se planifica: también se disfruta.</p></div>
      ${carrusel(l)}
      ${ht.map(([t, xs]) => `<section class="al-recordar"><p class="al-et">${t}</p><div class="al-rec-lista">${xs.map(a => `<button type="button" class="al-rec-c" data-acc="${(a.fotos || []).length ? 'verFoto' : 'editar'}" data-id="${a.id}" data-i="0">${(a.fotos || []).length ? `<img data-img="${a.fotos[0]}" alt="">` : `<span class="al-rec-ic">${ic('corazon')}</span>`}<span><b>${esc(a.titulo)}</b><small>${esc(u.fmtFecha(a.fecha, 'dia'))}${t === 'Hace un año' ? ' de ' + a.fecha.slice(0, 4) : ''}${a.recuerdo ? ' · ' + esc(u.recorte(a.recuerdo, 70)) : ''}</small></span></button>`).join('')}</div></section>`).join('')}
      ${Object.entries(u.agrupar(l, a => u.mes(a.fecha))).map(([m, xs]) => `<section class="al-mes"><div class="al-mes-cab"><h3 class="al-mes-t">${esc(u.fmtMes(m))}<small>${xs.length} ${xs.length === 1 ? 'momento' : 'momentos'}</small></h3>${xs.length > 1 ? `<span class="al-fila-nav">${ui.btnIc('izq', 'fila', 'Anteriores', 'data-d="-1"')}${ui.btnIc('der', 'fila', 'Siguientes', 'data-d="1"')}</span>` : ''}</div><div class="al-rejilla al-fila">${xs.map(pagina).join('')}</div></section>`).join('')}`;
  }
  /* Carrusel de recuerdos (2026-12-29, pedido de Angélica: «bonito, dinámico, creativo»). Hasta 12, los más recientes. */
  const TONOS = ['#5E3A4E', '#6B7144', '#7A2E3A', '#8C6A4F', '#4F5B6E'];
  let autoCar = null;
  function carrusel(l) {
    const xs = l.slice(0, 12);
    return `<section class="al-car" aria-roledescription="carrusel" aria-label="Mis momentos vividos">
      <div class="al-car-pista" tabindex="0">${xs.map((a, i) => { const f = (a.fotos || [])[0];
        return `<article class="al-car-s ${f ? '' : 'sin'} ${i === 0 ? 'activa' : ''}" style="--tono:${TONOS[i % TONOS.length]}" aria-roledescription="diapositiva" aria-label="${i + 1} de ${xs.length}: ${esc(a.titulo)}">
          ${f ? `<button type="button" class="al-car-foto" data-acc="verFoto" data-id="${a.id}" data-i="0" aria-label="Ver las fotos de ${esc(a.titulo)}"><img data-img="${f}" alt="${esc(a.titulo)}"></button>` : `<span class="al-car-comilla" aria-hidden="true">“</span>`}
          <div class="al-car-txt"><p class="al-car-et">${esc(u.fmtFecha(a.fecha, 'dia'))} ${a.fecha.slice(0, 4)} · ${esc(a.categoria || '')}</p>
            <h3>${esc(a.titulo)}</h3>${a.recuerdo ? `<p class="al-car-rec">${esc(u.recorte(a.recuerdo, 180))}</p>` : ''}
            <div class="al-car-acc">${(a.fotos || []).length ? `<button type="button" class="al-car-b" data-acc="verFoto" data-id="${a.id}" data-i="0">${ic('foto')}${a.fotos.length} ${a.fotos.length === 1 ? 'foto' : 'fotos'}</button>` : `<button type="button" class="al-car-b" data-acc="fotos" data-id="${a.id}">${ic('foto')}Agregar fotos</button>`}<button type="button" class="al-car-b" data-acc="editar" data-id="${a.id}">${ic('editar')}${a.recuerdo ? 'Editar' : 'Escribir mi recuerdo'}</button></div></div></article>`; }).join('')}</div>
      ${xs.length > 1 ? `<button type="button" class="al-car-nav izq" data-car="-1" aria-label="Recuerdo anterior">${ic('izq')}</button><button type="button" class="al-car-nav der" data-car="1" aria-label="Recuerdo siguiente">${ic('der')}</button>
      <div class="al-car-puntos">${xs.map((a, i) => `<button type="button" class="${i === 0 ? 'si' : ''}" data-car-ir="${i}" aria-label="Ir al recuerdo ${i + 1}"></button>`).join('')}</div>` : ''}</section>`;
  }
  /** Mueve el carrusel: flechas, puntos, deslizar (nativo) y avance solo cada 6 s (se detiene al tocarlo, con el visor abierto o si prefieres menos movimiento). */
  function iniciarCarrusel(el) {
    clearInterval(autoCar); autoCar = null;
    const car = el.querySelector('.al-car'); if (!car) return;
    const pista = car.querySelector('.al-car-pista'); const s = [...pista.children]; const puntos = [...car.querySelectorAll('[data-car-ir]')];
    const actual = () => Math.round(pista.scrollLeft / Math.max(1, pista.clientWidth));
    const ir = i => { i = (i + s.length) % s.length; pista.scrollTo({ left: s[i].offsetLeft, behavior: 'smooth' }); };
    let t; pista.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const i = actual(); s.forEach((x, k) => x.classList.toggle('activa', k === i)); puntos.forEach((p, k) => p.classList.toggle('si', k === i)); }, 60); }, { passive: true });
    car.addEventListener('click', e => { const b = e.target.closest('[data-car],[data-car-ir]'); if (!b) return; pausa = true; ir(b.dataset.car ? actual() + +b.dataset.car : +b.dataset.carIr); });
    pista.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual() + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual() - 1); } });
    let pausa = false;
    ['mouseenter', 'touchstart', 'focusin'].forEach(ev => car.addEventListener(ev, () => { pausa = true; }, { passive: true }));
    car.addEventListener('mouseleave', () => { pausa = false; });
    if (s.length < 2 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    autoCar = setInterval(() => {
      if (!document.body.contains(car)) { clearInterval(autoCar); return; }
      if (pausa || document.hidden || document.querySelector('.al-visor, .capa')) return;
      ir(actual() + 1);
    }, 6000);
  }
  /** Fotos a pantalla completa: flechas, teclado (← → Esc) y deslizar con el dedo. Recorre todas las fotos del álbum visible. */
  function visor(idAct, i0) {
    const lista = []; vividasFiltradas().forEach(a => (a.fotos || []).forEach((f, k) => lista.push({ a, f, k })));
    if (!lista.length) { const a = db.obtener('actividades', idAct); (a && a.fotos || []).forEach((f, k) => lista.push({ a, f, k })); }
    let i = Math.max(0, lista.findIndex(x => x.a.id === idAct && x.k === i0)); if (!lista.length) return;
    const capa = document.createElement('div'); capa.className = 'al-visor'; capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Fotos del álbum');
    const previo = document.activeElement;
    const pintar = () => {
      const x = lista[i];
      capa.innerHTML = `<div class="al-v-barra"><span>${i + 1} de ${lista.length}</span><span class="al-v-acc"><button type="button" class="al-v-btn" data-v="quitar">Quitar esta foto</button><button type="button" class="al-v-btn al-v-x" data-v="cerrar" aria-label="Cerrar">${ic('cerrar')}</button></span></div>
        <div class="al-v-foto">${lista.length > 1 ? `<button type="button" class="al-v-nav izq" data-v="ant" aria-label="Foto anterior">${ic('izq')}</button>` : ''}<img data-img="${x.f}" alt="Foto de ${esc(x.a.titulo)}">${lista.length > 1 ? `<button type="button" class="al-v-nav der" data-v="sig" aria-label="Foto siguiente">${ic('der')}</button>` : ''}</div>
        <div class="al-v-pie"><b>${esc(x.a.titulo)}</b><span>${esc(u.fmtFecha(x.a.fecha, 'dia'))}${x.a.lugar ? ' · ' + esc(x.a.lugar) : ''}</span>${x.a.recuerdo ? `<i>${esc(u.recorte(x.a.recuerdo, 160))}</i>` : ''}</div>`;
      R.img.pintar(capa); const c = capa.querySelector('[data-v="cerrar"]'); if (c) c.focus();
    };
    const cerrar = () => { document.removeEventListener('keydown', tecla); capa.remove(); document.body.classList.remove('al-visor-abierto'); R.app.refrescar(); if (previo && previo.focus) try { previo.focus(); } catch (e) {} };
    const mover = d => { i = (i + d + lista.length) % lista.length; pintar(); };
    const tecla = e => { if (e.key === 'Escape') cerrar(); else if (e.key === 'ArrowLeft') mover(-1); else if (e.key === 'ArrowRight') mover(1); };
    capa.addEventListener('click', async e => {
      const b = e.target.closest('[data-v]'); if (!b) { if (e.target === capa || e.target.classList.contains('al-v-foto')) cerrar(); return; }
      const v = b.dataset.v;
      if (v === 'cerrar') cerrar(); else if (v === 'ant') mover(-1); else if (v === 'sig') mover(1);
      else if (v === 'quitar') {
        if (!await ui.confirmar('Se quitará esta foto del recuerdo.')) return;
        const x = lista[i]; const a = db.obtener('actividades', x.a.id); await R.img.eliminar(x.f);
        db.actualizar('actividades', a.id, { fotos: (a.fotos || []).filter(f => f !== x.f) });
        lista.splice(i, 1); if (!lista.length) { cerrar(); return; } if (i >= lista.length) i = 0; pintar();
      }
    });
    let x0 = null; capa.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    capa.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) mover(dx < 0 ? 1 : -1); });
    document.addEventListener('keydown', tecla); document.body.appendChild(capa); document.body.classList.add('al-visor-abierto'); pintar();
  }
  function vResumen() {
    const l = db.lista('actividades'); const viv = l.filter(a => a.estado === 'vivida');
    const porCat = CATS.map(c => ({ etq: c, valor: viv.filter(a => a.categoria === c).length }));
    const gasto = u.suma(viv.filter(a => String(a.fecha).startsWith(u.hoy().slice(0, 4))), a => a.costoReal || 0);
    return `<div class="kpis">${ui.kpi('En mi lista de deseos', l.filter(a => a.estado === 'deseada').length, '', 'estrella')}${ui.kpi('Programadas', l.filter(a => a.estado === 'programada').length, '', 'agenda')}${ui.kpi('Vividas este año', viv.filter(a => String(a.fecha).startsWith(u.hoy().slice(0, 4))).length, '', 'corazon')}${ui.kpi('Gastado en disfrutar', u.mon(gasto, 0), 'este año, según el costo real', 'tarjeta')}${ui.kpi('Gratuitas vividas', viv.filter(a => a.gratuita).length, '', 'hoja')}</div>
      <div class="rejilla g2 seccion"><div class="tarjeta"><h3>Lo que más disfruto</h3>${R.graf.dona(porCat, viv.length + ' vividas')}</div>
      <div class="tarjeta"><h3>Ideas sin estrenar</h3><p class="nota" style="margin-bottom:8px">Categorías en las que todavía no has vivido nada.</p><div class="fila" style="gap:6px">${CATS.filter(c => !viv.some(a => a.categoria === c)).map(c => `<button type="button" class="chip" data-acc="nuevaEn" data-c="${esc(c)}" style="border:0;cursor:pointer">${ic('mas')}${esc(c)}</button>`).join('') || '<span class="nota">¡Has probado de todo!</span>'}</div></div></div>`;
  }

  /* ---------- Fase 2 (2026-12-29): «¿Qué hacemos?» — propone algo de TU lista de deseos (nunca inventa ideas) ---------- */
  const TOPES = [500, 1000, 2500, 5000];
  const fq = { precio: '', quien: '', cat: '' };
  function programarAct(id) {
    editar(id); setTimeout(() => { const sel = document.querySelector('.capa:last-child #f-estado'); if (sel) sel.value = 'programada'; const f = document.querySelector('.capa:last-child #f-fecha'); if (f) f.focus(); }, 40);
  }
  const normal = t => String(t || '').trim().toLowerCase();
  function candidatas() {
    return db.lista('actividades').filter(a => a.estado === 'deseada').filter(a => {
      const gratis = a.gratuita || a.categoria === 'Gratuitas';
      if (fq.precio === 'gratis' && !gratis) return false;
      if (fq.precio && fq.precio !== 'gratis' && !gratis && a.presupuesto && +a.presupuesto > +fq.precio) return false;
      if (fq.quien && normal(a.conQuien) !== fq.quien) return false;
      if (fq.cat && a.categoria !== fq.cat) return false;
      return true;
    });
  }
  function queHacemos() {
    let actual = null;
    const deseos = () => db.lista('actividades').filter(a => a.estado === 'deseada');
    const elegir = () => { const l = candidatas(); const otras = l.length > 1 && actual ? l.filter(a => a.id !== actual) : l; const a = otras.length ? otras[Math.floor(Math.random() * otras.length)] : null; actual = a ? a.id : null; return { a, n: l.length }; };
    const cuerpo = r => {
      const ds = deseos();
      if (!ds.length) return `<div class="qh-vacio"><p class="qh-frase">Tu lista de deseos está vacía.</p><p class="nota">Las ideas salen de lo que tú anotas: un café nuevo, una tarde de museo, un viaje. Anota algunas y vuelve aquí cuando no sepas qué hacer.</p><div class="fila">${ui.btn('Anotar una idea', 'qhNueva', { clase: 'btn-primario', icono: 'mas' })}</div></div>`;
      const mq = new Map(); ds.forEach(a => { const k = normal(a.conQuien); if (k && !mq.has(k)) mq.set(k, a.conQuien.trim()); }); const quienes = [...mq.entries()].sort((x, y) => x[1].localeCompare(y[1]));
      const cats = CATS.filter(c => ds.some(a => a.categoria === c));
      const sel = (k, op, et) => `<label class="qh-f"><span>${et}</span><select class="campo" data-qh="${k}">${op.map(([v, t]) => `<option value="${esc(v)}" ${fq[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
      const filtros = `<div class="qh-filtros">${sel('precio', [['', 'Cualquier precio'], ['gratis', 'Solo gratis'], ...TOPES.map(t => [String(t), 'Hasta ' + u.mon(t, 0)])], 'Presupuesto')}${sel('quien', [['', 'Con cualquiera'], ...quienes], 'Con quién')}${sel('cat', [['', 'Cualquier categoría'], ...cats.map(c => [c, c])], 'Categoría')}</div>`;
      const a = r.a;
      if (!a) return filtros + `<div class="qh-vacio"><p class="qh-frase">Ninguna idea de tu lista cumple estos filtros.</p><p class="nota">Prueba con otro presupuesto o categoría, o anota una idea nueva que encaje.</p><div class="fila">${ui.btn('Quitar filtros', 'qhLimpiar', { clase: 'btn-sec' })}${ui.btn('Anotar una idea', 'qhNueva', { clase: 'btn-primario', icono: 'mas' })}</div></div>`;
      const gratis = a.gratuita || a.categoria === 'Gratuitas';
      return filtros + `<article class="qh-idea"><p class="qh-et">${esc(a.categoria || '')}${gratis ? ' · Gratis' : ''}</p><h3>${esc(a.titulo)}</h3>
        <div class="item-meta">${a.lugar ? `<span>${ic('lugar')}${esc(a.lugar)}</span>` : ''}${a.conQuien ? `<span>${ic('persona')}${esc(a.conQuien)}</span>` : ''}${!gratis ? `<span>${a.presupuesto ? esc(u.mon(a.presupuesto, 0)) : 'Sin presupuesto anotado'}</span>` : ''}</div>
        ${a.notas ? `<p class="qh-nota">${esc(u.recorte(a.notas, 200))}</p>` : ''}
        <p class="nota qh-cuenta">${r.n === 1 ? 'Es la única idea de tu lista que cumple estos filtros.' : `Una de ${r.n} ideas de tu lista que cumplen estos filtros.`}</p></article>
        <div class="qh-acc">${r.n > 1 ? ui.btn('Otra idea', 'qhOtra', { clase: 'btn-sec', icono: 'reprogramar' }) : ''}${ui.btn('Programarla', 'qhProgramar', { clase: 'btn-primario', icono: 'agenda', attrs: `data-id="${a.id}"` })}</div>`;
    };
    const m = ui.modal({ titulo: '¿Qué hacemos?', html: '<div class="qh"></div>', acciones: {
      qhOtra: (b, e, mm) => { pintar(); },
      qhLimpiar: () => { fq.precio = fq.quien = fq.cat = ''; actual = null; pintar(); },
      qhProgramar: (b, e, mm) => { mm.cerrar(); programarAct(b.dataset.id); },
      qhNueva: (b, e, mm) => { mm.cerrar(); editar(null, { estado: 'deseada' }); }
    } });
    const caja = m.cuerpo.querySelector('.qh');
    const pintar = () => { caja.innerHTML = cuerpo(elegir()); const idea = caja.querySelector('.qh-idea'); if (idea) { idea.classList.remove('entra'); void idea.offsetWidth; idea.classList.add('entra'); } };
    caja.addEventListener('change', e => { const s2 = e.target.closest('[data-qh]'); if (!s2) return; fq[s2.dataset.qh] = s2.value; actual = null; pintar(); });
    pintar();
  }

  R.mod.actividades = {
    render(el) {
      el.innerHTML = ui.cabecera('Disfrutar mi vida', 'Planes, salidas y experiencias. Descansar y disfrutar también es parte de tu crecimiento.', ui.btn('¿Qué hacemos?', 'queHacemos', { icono: 'estrella' }) + ui.btn('Nueva actividad', 'nueva', { clase: 'btn-primario', icono: 'mas' }), 'Actividades')
        + ui.pestanas([['deseos', 'Lista de deseos'], ['programadas', 'Programadas'], ['vividas', 'Momentos vividos'], ['resumen', 'Resumen']], est.vista, 'vista')
        + (est.vista !== 'resumen' ? `<div class="filtros"><select class="campo" data-cambio="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${CATS.map(c => `<option ${est.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` : '')
        + (est.vista === 'deseos' ? (db.lista('actividades').some(a => a.estado === 'deseada') ? `<div class="qh-invita"><span><b>¿No sabes qué hacer hoy?</b> Te propongo algo de tu lista según tu presupuesto y con quién estás.</span>${ui.btn('¿Qué hacemos?', 'queHacemos', { clase: 'btn-primario btn-peq', icono: 'estrella' })}</div>` : '') + vLista('deseada', 'Anota lo que quieres vivir: un café nuevo, un viaje, una tarde de museo.') : est.vista === 'programadas' ? vLista('programada', 'Nada programado. Elige algo de tu lista de deseos.') : est.vista === 'vividas' ? vVividas() : vResumen())
        + '<input type="file" id="act-fotos" accept="image/*" multiple hidden>';
    },
    despues(el) {
      iniciarCarrusel(el);
      const inp = el.querySelector('#act-fotos');
      inp.addEventListener('change', async () => {
        const a = db.obtener('actividades', inp.dataset.id); if (!a) return;
        const nuevas = [];
        for (const f of inp.files) { try { const r = await R.img.desdeArchivo(f); nuevas.push(await R.img.guardar(r.blob)); } catch (e) { ui.toast(`${f.name}: ${e.message}`, 'error', 5000); } }
        if (nuevas.length) { db.actualizar('actividades', a.id, { fotos: [...(a.fotos || []), ...nuevas] }); ui.toast(`${nuevas.length} foto(s) guardada(s).`); }
        R.app.refrescar();
      });
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      nueva: () => { editar(null, est.vista === 'programadas' ? { estado: 'programada' } : est.vista === 'vividas' ? { estado: 'vivida', fecha: u.hoy() } : {}); return false; },
      nuevaEn: b => { editar(null, { categoria: b.dataset.c, gratuita: b.dataset.c === 'Gratuitas' }); return false; },
      editar: b => { editar(b.dataset.id); return false; },
      programar: b => { programarAct(b.dataset.id); return false; },
      queHacemos: () => { queHacemos(); return false; },
      vivida: b => {
        const a = db.obtener('actividades', b.dataset.id);
        db.actualizar('actividades', a.id, { estado: 'vivida', fecha: a.fecha && a.fecha <= u.hoy() ? a.fecha : u.hoy() });
        guardarPuntos(db.obtener('actividades', a.id)); ui.toast('¡Qué bueno! Guarda fotos y un recuerdo en «Momentos vividos». Si escribes el costo real, te ofrezco pasarlo a Finanzas.', 'ok', 5000); setTimeout(() => trasGuardar(a.id), 60);
        est.vista = 'vividas';
      },
      fila: b => { const f = b.closest('.al-mes').querySelector('.al-fila'); f.scrollBy({ left: +b.dataset.d * Math.max(260, f.clientWidth * .8), behavior: 'smooth' }); return false; },
      aFinanzas: b => { ofrecerGasto(b.dataset.id); return false; },
      verFoto: b => { visor(b.dataset.id, +b.dataset.i || 0); return false; },
      fotos: b => { const inp = document.getElementById('act-fotos'); inp.dataset.id = b.dataset.id; inp.value = ''; inp.click(); return false; },
      quitarFoto: async b => {
        if (!await ui.confirmar('Se quitará esta foto del recuerdo.')) return false;
        const a = db.obtener('actividades', b.dataset.id); await R.img.eliminar(b.dataset.f);
        db.actualizar('actividades', a.id, { fotos: (a.fotos || []).filter(f => f !== b.dataset.f) });
      }
    },
    cambios: { cat: el => { est.cat = el.value; } },
    buscar: q => db.lista('actividades').filter(a => u.contiene(`${a.titulo} ${a.lugar || ''} ${a.notas || ''} ${a.recuerdo || ''} ${a.conQuien || ''}`, q)).map(a => ({ titulo: a.titulo, sub: `${ESTADOS[a.estado]} · ${a.categoria}${a.fecha ? ' · ' + u.fmtFecha(a.fecha) : ''}`, abrir: () => { R.app.ir('actividades'); editar(a.id); } }))
  };
})();
