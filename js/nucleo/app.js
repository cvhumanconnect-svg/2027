/* ==========================================================================
   RESET 2027 · Arranque, navegación, buscador global y acciones comunes
   Cada módulo se registra en R.mod.<clave> con:
     { titulo, icono, render(el), acciones:{}, cambios:{}, entradas:{},
       privado?: true, buscar?(q) → [{titulo, sub, abrir()}] }
   Los botones usan data-acc="nombre": la acción se busca en el módulo
   visible y, si no está, en las acciones comunes. Al terminar, la vista
   se vuelve a pintar (salvo que la acción devuelva false).
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc;
  R.mod = R.mod || {};

  const MENU = [
    ['home', 'Inicio'], ['agenda', 'Agenda'], ['tareas', 'Mis tareas'], ['suenos', 'Tablero de sueños'], ['metas', 'Metas'],
    ['mascota', 'Mi mascota'], ['recompensas', 'Recompensas'], ['devocional', 'Devocional'], ['journal', 'Diario'],
    ['finanzas', 'Finanzas'], ['salud', 'Salud'], ['habitos', 'Hábitos'], ['actividades', 'Actividades'],
    ['humanconnect', 'HumanConnect'], ['revisiones', 'Revisiones'], ['ajustes', 'Ajustes']
  ];
  // Barra inferior: en el celular se ven los 3 primeros + «Más»; en el iPad, todos.
  const MOVIL = ['home', 'agenda', 'tareas', 'suenos', 'metas', 'finanzas'];

  /* Identidad por área (solo cambia el carácter visual; el menú sigue igual) */
  const AREA = {
    suenos: 'vision', metas: 'vision', mascota: 'vision', recompensas: 'vision', devocional: 'vision', journal: 'vision',
    salud: 'vision', habitos: 'vision', actividades: 'vision',
    finanzas: 'negocio', humanconnect: 'negocio',
    home: 'planner', agenda: 'planner', tareas: 'planner', revisiones: 'planner', ajustes: 'planner'
  };
  /* Agregar rápido (botón «+» en iPad y celular): sección y botón que se abre allí */
  const RAPIDO = [
    ['Tarea', 'tareas', 'nueva', 'tareas'], ['Evento', 'agenda', 'nuevo', 'agenda'], ['Meta', 'metas', 'nueva', 'metas'],
    ['Hábito', 'habitos', 'nuevo', 'habitos'], ['Gasto', 'finanzas', 'rapido', 'finanzas'], ['Salud', 'salud', 'rapido', 'salud'], ['Fotos al tablero', 'suenos', 'subir', 'suenos'],
    ['Página del diario', 'journal', '', 'journal']
  ];

  const app = R.app = { actual: null, clave: null };
  const vista = document.getElementById('vista');

  /* ---------- Emojis del menú ---------- */
  const EMOJI = {
    home: '🏡', agenda: '📅', tareas: '✅', suenos: '✨', metas: '🎯', mascota: '🐱', recompensas: '🎁', devocional: '🙏',
    journal: '📖', finanzas: '💰', salud: '💪', habitos: '🌱', actividades: '🌸', humanconnect: '💼', revisiones: '🪞', ajustes: '⚙️'
  };
  const MASCOTA_EMOJI = { gato: '🐱', conejo: '🐰', perro: '🐶', oso: '🧸' };
  app.emoji = k => {
    const e = k === 'mascota' && R.db.estado && R.db.estado.mascota ? (MASCOTA_EMOJI[R.db.estado.mascota.especie] || EMOJI.mascota) : EMOJI[k] || '•';
    return `<span class="emoji" aria-hidden="true">${e}</span>`;
  };

  /* ---------- Navegación ---------- */
  function pintarMenu() {
    document.getElementById('menu').innerHTML = MENU.map(([k, n]) =>
      `<a href="#${k}" class="menu-item ${k === app.clave ? 'activo' : ''}" ${k === app.clave ? 'aria-current="page"' : ''}>${ic(k)}<span>${esc(n)}</span></a>`).join('');
    document.getElementById('nav-movil').innerHTML = MOVIL.map(k => {
      const n = MENU.find(m => m[0] === k)[1];
      return `<a href="#${k}" class="${k === app.clave ? 'activo' : ''}">${ic(k)}<span>${esc(n)}</span></a>`;
    }).join('') + `<button type="button" id="mas-movil">${ic('menu')}<span>Más</span></button>`;
    document.getElementById('mas-movil').onclick = abrirMenu;
    pintarPie();
  }
  function pintarPie() {
    const nv = R.pts.nivel(); const saldo = R.pts.saldo();
    const on = R.pts.activo();
    document.getElementById('lateral-pie').innerHTML = !on ? '' : `<a href="#recompensas" class="pie-nivel"><span class="pie-etq">Nivel</span><b>${esc(nv.n)}</b>${ui.barra(nv.pct, 'fina claro')}<span class="pie-etq">${u.num(nv.xp)} XP · ${u.num(saldo)} puntos para usar</span></a>`;
    const m = R.db.estado.mascota;
    document.getElementById('barra-der').innerHTML = `<span class="guardado" id="guardado"></span>
      ${on ? `<a class="chip-puntos" href="#recompensas" title="Puntos disponibles">${ic('puntos')}${u.num(saldo)}</a>` : ''}
      ${m ? `<a class="mini-mascota" href="#mascota" title="${esc(m.nombre)}">${R.mascota.svg(m, { tam: 34, mini: true })}</a>` : ''}`;
    pintarGuardado();
  }
  /** Aviso de guardado: local, o en la cuenta de Claude cuando la sincronización está activa. */
  function pintarGuardado() {
    const g = document.getElementById('guardado'); if (!g) return;
    const n = R.nube && R.nube.etiqueta();
    const error = !!R.db.errorGuardado || !!(n && n.error);
    g.classList.toggle('error', error);
    if (R.db.errorGuardado) { g.innerHTML = `${ic('alerta')}Sin guardar`; g.title = 'No se pudo guardar en este navegador.'; return; }
    if (n) { g.innerHTML = `${ic(n.error ? 'alerta' : 'check')}${esc(n.texto)}`; g.title = n.titulo; return; }
    g.innerHTML = `${ic('check')}Guardado`; g.title = 'Tus datos se guardan solos en este navegador';
  }
  function abrirMenu() { document.getElementById('lateral').classList.add('abierto'); document.getElementById('velo').hidden = false; }
  function cerrarMenu() { document.getElementById('lateral').classList.remove('abierto'); document.getElementById('velo').hidden = true; }

  app.ir = (clave) => { if (location.hash !== '#' + clave) location.hash = clave; else mostrar(); };

  function mostrar() {
    const clave = (location.hash || '#home').slice(1).split('?')[0];
    const nueva = R.mod[clave] ? clave : 'home';
    const cambio = nueva !== app.clave;
    app.clave = nueva; app.actual = R.mod[nueva];
    cerrarMenu(); cerrarMas(); pintarMenu();
    document.body.dataset.area = AREA[nueva] || 'planner';
    app.animar = cambio;
    document.title = `${MENU.find(m => m[0] === nueva)[1]} · 2027`;
    pintar();
    if (cambio) { window.scrollTo(0, 0); vista.focus({ preventScroll: true }); }
  }

  function pintar() {
    const mod = app.actual;
    if (mod.privado && bloqueado()) { vista.innerHTML = pantallaBloqueo(); return; }
    try { mod.render(vista); }
    catch (err) { console.error(err); vista.innerHTML = `<div class="tarjeta"><h2>Algo salió mal al mostrar esta sección</h2><p class="nota">${esc(err.message)}</p><p class="nota">Tus datos siguen guardados. Prueba recargar la página.</p></div>`; }
    R.img.pintar(vista);
    if (mod.despues) try { mod.despues(vista); } catch (e) { console.error(e); }
    try { collage(); revelar(); } catch (e) { console.error(e); }
    app.animar = false;
  }

  /* ---------- Fotos de cada área (tus fotos del Tablero de sueños, por categoría) ---------- */
  const reducir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Categorías del Tablero de sueños que muestra cada sección (la primera es la que reciben las fotos nuevas). */
  const FOTOS_AREA = {
    agenda: ['Mi estilo de vida ideal'], tareas: ['Mi estilo de vida ideal'],
    devocional: ['Mi vida espiritual'], journal: ['Mi matrimonio y familia', 'Mi hogar'],
    finanzas: ['Finanzas y libertad económica'], salud: ['Mi salud y cuerpo'],
    habitos: ['Educación y crecimiento', 'Mi salud y cuerpo'], actividades: ['Viajes y experiencias', 'Mi matrimonio y familia'],
    humanconnect: ['HumanConnect Consulting', 'Mi marca personal'],
    home: null, metas: null, revisiones: null   // null = una mezcla de todas
  };
  app.fotosArea = FOTOS_AREA;
  function fotosTablero(cats) {
    return R.db.lista('suenos').filter(s => s.imagenId && (!cats || cats.includes(s.categoria)))
      .sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
  }
  /** Número que cambia cada día (así las fotos de cada sección rotan a diario). */
  function semillaDia(clave) { let h = 0; for (const c of u.hoy() + clave) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  /** Guarda fotos nuevas en el Tablero de sueños con la categoría de la sección. */
  async function subirFotosArea(files, categoria) {
    if (!R.db.lista('tableros').length) R.db.crear('tableros', { nombre: 'Mi vida 2027' });
    const tab = R.db.lista('tableros')[0].id;
    let n = R.db.lista('suenos').filter(s => s.tableroId === tab).length, ok = 0;
    for (const f of files) {
      try {
        const r = await R.img.desdeArchivo(f); const id = await R.img.guardar(r.blob);
        R.db.crear('suenos', { tableroId: tab, imagenId: id, titulo: '', frase: '', descripcion: '', categoria, metaId: '', x: 30 + (n * 70) % 620, y: 30 + Math.floor(n / 4) * 220 + (n % 4) * 20, w: 260, z: n + 1 });
        n++; ok++;
      } catch (err) { ui.toast(`${f.name}: ${err.message}`, 'error', 5000); }
    }
    if (ok) ui.toast(`${ok} foto(s) agregada(s) a «${categoria}» en tu Tablero de sueños.`);
    app.refrescar();
  }
  function collage() {
    let caja = vista.querySelector('[data-collage]');
    // Cada sección con fotos lleva un pequeño collage en la cabecera
    if (!caja && app.clave in FOTOS_AREA) {
      const cab = vista.querySelector('.cab-vista');
      if (cab) { caja = document.createElement('div'); caja.className = 'collage collage-cab'; caja.dataset.collage = app.clave; cab.appendChild(caja); cab.classList.add('con-collage'); }
    }
    if (!caja) return;
    const cats = FOTOS_AREA[app.clave] || null;
    const destino = cats ? cats[0] : 'Mi estilo de vida ideal';
    const nombre = cats ? cats.map(c => `«${c}»`).join(' o ') : 'tu Tablero de sueños';
    const fotos = fotosTablero(cats);
    const n = caja.classList.contains('collage-grande') ? 4 : 3;
    const ini = fotos.length ? semillaDia(app.clave) % fotos.length : 0;
    const elegidas = [...Array(Math.min(n, fotos.length))].map((_, i) => fotos[(ini + i) % fotos.length]);
    const agregar = `<button type="button" class="collage-agregar" data-collage-subir title="Las fotos se guardan en tu Tablero de sueños con la categoría «${esc(destino)}»">${ic('foto')}Agregar fotos</button><input type="file" accept="image/*" multiple hidden data-collage-archivo>`;
    const vacio = texto => `<div class="bloque-color"><span class="bloque-anio">2027</span><span class="bloque-texto">${texto}</span></div>${agregar}`;
    const preparar = () => {
      const bt = caja.querySelector('[data-collage-subir]'), inp = caja.querySelector('[data-collage-archivo]');
      if (bt) bt.onclick = () => inp.click();
      if (inp) inp.onchange = () => { const f = [...inp.files]; if (f.length) subirFotosArea(f, destino); };
    };
    if (!elegidas.length) { caja.innerHTML = vacio(`Aún no hay fotos de ${esc(nombre)}. Agrégalas aquí y se guardarán en tu Tablero de sueños.`); preparar(); return; }
    caja.innerHTML = elegidas.map((s, i) => `<figure class="polaroid p${i + 1}" data-ver-cat="${esc(s.categoria || '')}" role="link" tabindex="0" title="Ver en tu Tablero de sueños"><img data-img="${esc(s.imagenId)}" alt="${esc(s.titulo || 'Foto de tu tablero de sueños')}">${s.titulo || s.frase ? `<figcaption>${esc(u.recorte(s.titulo || s.frase, 28))}</figcaption>` : ''}</figure>`).join('') + agregar;
    preparar();
    caja.querySelectorAll('[data-ver-cat]').forEach(f => {
      const ver = () => { if (R.suenos) R.suenos.resaltar(f.dataset.verCat); app.ir('suenos'); };
      f.onclick = ver; f.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ver(); } };
    });
    R.img.pintar(caja);
    // Si ninguna foto está en este aparato, se muestra el bloque de color
    setTimeout(() => {
      if (!caja.isConnected) return;
      caja.querySelectorAll('.polaroid').forEach(f => { if (!f.querySelector('img.cargada')) f.remove(); });
      if (!caja.querySelector('.polaroid')) { caja.innerHTML = vacio('Tus fotos aparecerán aquí cuando lleguen a este aparato.'); preparar(); }
    }, 4000);
    if (!reducir() && window.matchMedia('(hover: hover)').matches) {
      caja.onmousemove = e => { const r = caja.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; caja.style.setProperty('--mx', (x * 10).toFixed(2) + 'px'); caja.style.setProperty('--my', (y * 10).toFixed(2) + 'px'); };
      caja.onmouseleave = () => { caja.style.setProperty('--mx', '0px'); caja.style.setProperty('--my', '0px'); };
    }
  }

  /* ---------- Aparición suave al desplazarse (solo al entrar a una sección) ---------- */
  let observador = null;
  function revelar() {
    if (!app.animar || reducir() || !('IntersectionObserver' in window)) return;
    vista.classList.remove('entrando'); void vista.offsetWidth; vista.classList.add('entrando');
    if (observador) observador.disconnect();
    observador = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observador.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    const alto = window.innerHeight;
    vista.querySelectorAll(':scope > section, :scope > .rejilla, :scope > .seccion, :scope > .tarjeta, .rejilla > .tarjeta').forEach(el => {
      if (el.getBoundingClientRect().top < alto) return;   // lo que ya se ve no espera
      el.classList.add('revelar'); observador.observe(el);
    });
  }

  /* ---------- Botón «+» (iPad y celular) ---------- */
  function cerrarMas() { const m = document.getElementById('menu-mas'), b = document.getElementById('boton-mas'); if (m) m.hidden = true; if (b) { b.setAttribute('aria-expanded', 'false'); b.classList.remove('abierto'); } }
  function prepararMas() {
    const b = document.getElementById('boton-mas'), m = document.getElementById('menu-mas');
    b.innerHTML = ic('mas');
    m.innerHTML = `<p class="eyebrow">Agregar</p>` + RAPIDO.map(([n, mod, acc, icono], i) => `<button type="button" role="menuitem" data-i="${i}">${ic(icono)}<span>${esc(n)}</span></button>`).join('');
    b.onclick = () => { const abrir = m.hidden; cerrarMas(); if (abrir) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); b.classList.add('abierto'); m.querySelector('button').focus(); } };
    m.onclick = e => {
      const x = e.target.closest('[data-i]'); if (!x) return;
      const [, mod, acc] = RAPIDO[+x.dataset.i]; cerrarMas(); app.ir(mod);
      if (acc) setTimeout(() => { const bt = vista.querySelector(`[data-acc="${acc}"]`); if (bt) bt.click(); }, 60);
    };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) { cerrarMas(); b.focus(); } });
    document.addEventListener('click', e => { if (!m.hidden && !e.target.closest('#menu-mas, #boton-mas')) cerrarMas(); });
  }

  /** Vuelve a pintar la vista actual conservando el desplazamiento y el foco. */
  app.refrescar = () => {
    const y = window.scrollY; const a = document.activeElement;
    const idFoco = a && a.id && vista.contains(a) ? a.id : null; const sel = idFoco && 'selectionStart' in a ? a.selectionStart : null;
    pintar(); pintarPie();
    window.scrollTo(0, y);
    if (idFoco) { const el = document.getElementById(idFoco); if (el) { el.focus({ preventScroll: true }); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) { /* nada */ } } }
  };

  /* ---------- Espacios privados (PIN) ---------- */
  function bloqueado() { const pin = R.db.ajustes().pin; return pin && sessionStorage.getItem('r27-abierto') !== pin; }
  app.bloqueado = () => !!bloqueado();   // Inicio y Agenda lo usan para no mostrar lo privado con el PIN cerrado
  function pantallaBloqueo() {
    return `<div class="bloqueo tarjeta">${ic('candado', 'grande')}<h2>Espacio privado</h2><p class="nota">Escribe tu PIN para abrir Diario y Devocional en esta sesión.</p>
      <form id="form-pin" class="fila-form"><input type="password" inputmode="numeric" class="campo" id="pin-entrada" aria-label="PIN" autocomplete="off"><button class="btn btn-primario" type="submit">Abrir</button></form><p class="error-form" id="pin-error" hidden>PIN incorrecto.</p></div>`;
  }
  app.hashPin = async t => {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('reset2027:' + t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
    catch (e) { let h = 0; for (const ch of 'reset2027:' + t) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'h' + h; }
  };
  vista.addEventListener('submit', async e => {
    if (e.target.id !== 'form-pin') return;
    e.preventDefault();
    const h = await app.hashPin(document.getElementById('pin-entrada').value);
    if (h === R.db.ajustes().pin) { sessionStorage.setItem('r27-abierto', h); pintar(); }
    else document.getElementById('pin-error').hidden = false;
  });

  /* ---------- Acciones comunes ---------- */
  app.globales = {
    'clima-config': () => { R.clima.configurar(); return false; },
    'clima-manual': () => { R.clima.manual(); return false; },
    'crud-nuevo': b => { R.crud.editar(b.dataset.col); return false; },
    'crud-editar': b => { R.crud.editar(b.dataset.col, b.dataset.id); return false; },
    'crud-eliminar': async b => { if (await ui.confirmar('Este registro se eliminará y no se puede recuperar.')) { const d = R.crud.defs[b.dataset.col]; const r = R.db.obtener(b.dataset.col, b.dataset.id); R.db.eliminar(b.dataset.col, b.dataset.id); if (d && d.alEliminar && r) d.alEliminar(r); } },
    'ir': b => { app.ir(b.dataset.v); return false; }
  };
  const entradasGlobales = { 'crud-buscar': el => { R.crud.busqueda[el.dataset.col] = el.value; } };

  async function ejecutar(fn, el, e) {
    try { const r = await fn.call(app.actual, el, e); if (r !== false) app.refrescar(); }
    catch (err) { console.error(err); ui.toast('No se pudo completar: ' + err.message, 'error', 6000); }
  }
  vista.addEventListener('click', e => {
    const b = e.target.closest('[data-acc]'); if (!b || !vista.contains(b)) return;
    const fn = (app.actual.acciones || {})[b.dataset.acc] || app.globales[b.dataset.acc];
    if (!fn) return; e.preventDefault(); ejecutar(fn, b, e);
  });
  vista.addEventListener('change', e => {
    const el = e.target.closest('[data-cambio]'); if (!el) return;
    const fn = (app.actual.cambios || {})[el.dataset.cambio]; if (fn) ejecutar(fn, el, e);
  });
  const alEscribir = u.debounce((el, e) => {
    const fn = (app.actual.entradas || {})[el.dataset.entrada] || entradasGlobales[el.dataset.entrada];
    if (fn) ejecutar(fn, el, e);
  }, 220);
  vista.addEventListener('input', e => { const el = e.target.closest('[data-entrada]'); if (el) alEscribir(el, e); });

  /* ---------- Buscador global ---------- */
  const buscador = document.getElementById('buscar-global'), caja = document.getElementById('resultados');
  let resultados = [];
  const buscar = u.debounce(() => {
    const q = buscador.value.trim();
    if (q.length < 2) { caja.hidden = true; return; }
    resultados = [];
    MENU.forEach(([k, n]) => {
      const m = R.mod[k];
      if (!m || !m.buscar || (m.privado && bloqueado())) return;
      try { m.buscar(q).forEach(r => resultados.push(Object.assign({ modulo: n }, r))); } catch (e) { console.error(e); }
    });
    caja.innerHTML = resultados.length
      ? resultados.slice(0, 30).map((r, i) => `<button type="button" class="resultado" data-i="${i}"><span class="res-mod">${esc(r.modulo)}</span><span class="res-tit">${esc(r.titulo)}</span>${r.sub ? `<span class="res-sub">${esc(u.recorte(r.sub, 90))}</span>` : ''}</button>`).join('')
      : `<p class="nota res-vacio">Sin resultados para «${esc(q)}».${R.db.ajustes().pin && bloqueado() ? ' Diario y Devocional no se buscan hasta abrirlos con tu PIN.' : ''}</p>`;
    caja.hidden = false;
  }, 200);
  buscador.addEventListener('input', buscar);
  buscador.addEventListener('keydown', e => { if (e.key === 'Escape') { caja.hidden = true; buscador.blur(); } if (e.key === 'Enter' && resultados[0]) abrirResultado(0); });
  caja.addEventListener('click', e => { const b = e.target.closest('.resultado'); if (b) abrirResultado(+b.dataset.i); });
  function abrirResultado(i) { const r = resultados[i]; caja.hidden = true; buscador.value = ''; if (r && r.abrir) r.abrir(); }
  document.addEventListener('click', e => { if (!e.target.closest('.buscador')) caja.hidden = true; });

  /* ---------- Arranque ---------- */
  async function arrancar() {
    document.getElementById('abrir-menu').innerHTML = ic('menu');
    document.getElementById('buscador-ic').innerHTML = ic('buscar');
    document.getElementById('velo').onclick = cerrarMenu;
    prepararMas();
    R.db.cargar();
    let recuperado = null;
    if (R.db.nuevo || R.db.errorCarga) { try { recuperado = await R.db.recuperarDeEspejo(); } catch (e) { recuperado = null; } }
    if (R.db.nuevo && R.ejemplos) R.ejemplos.cargar();
    const plan = !R.db.errorCarga && R.plan2027 ? R.plan2027.cargar() : null;
    const metas27 = !R.db.errorCarga && R.metas2027 ? R.metas2027.cargar() : null;
    if (R.mascota) R.mascota.aplicarTiempo();
    document.addEventListener('r:guardado', pintarGuardado);
    document.addEventListener('r:nube', pintarGuardado);
    window.addEventListener('hashchange', mostrar);
    let anchoPrevio = window.innerWidth;
    window.addEventListener('resize', u.debounce(() => { if (Math.abs(window.innerWidth - anchoPrevio) > 40 && app.actual && app.actual.alRedimensionar) { anchoPrevio = window.innerWidth; app.refrescar(); } }, 250));
    mostrar();
    if (R.nube && !R.db.errorCarga) R.nube.iniciar();
    if (plan) ui.toast(`Tu plan 2027 ya está cargado: ${plan.metas} metas, ${plan.tareas} tareas, ${plan.habitos} hábitos y ${plan.eventos} recordatorios.`, 'ok', 9000);
    if (metas27 && metas27.creadas) ui.toast(`Tus ${metas27.creadas} metas de 2027 ya están en Metas. Las ${metas27.archivadas} del plan anterior quedaron archivadas (no se borró nada).`, 'ok', 9000);
    if (recuperado) ui.toast(`Tus datos se recuperaron de la copia interna de este navegador (${u.fmtFecha(u.iso(new Date(recuperado)), 'larga')}).`, 'ok', 9000);
    else if (!R.db.errorCarga) R.db.espejo.escribir();
    if (R.db.errorCarga) ui.toast('No se pudieron leer los datos guardados. Si tienes una copia de seguridad, impórtala en Ajustes.', 'error', 9000);
  }
  arrancar();
})();
