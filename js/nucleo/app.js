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

  const reducir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- Fotos de cada sección (las eliges tú; cada sección tiene su propio diseño) ----------
     Las fotos viven en el Tablero de sueños; cada una guarda en «secciones» dónde quieres verla.
     Sin fotos elegidas, la sección solo muestra una camarita con «+». */
  /** Categoría que reciben las fotos nuevas subidas desde cada sección. */
  const CAT_SECCION = {
    devocional: 'Mi vida espiritual', journal: 'Mi matrimonio y familia', finanzas: 'Finanzas y libertad económica',
    salud: 'Mi salud y cuerpo', habitos: 'Educación y crecimiento', actividades: 'Viajes y experiencias', humanconnect: 'HumanConnect Consulting'
  };
  /** Diseño de cada sección y cuántas fotos muestra. */
  const DISENO = {
    home: ['abanico', 3], agenda: ['cinta', 3], tareas: ['sellos', 4], metas: ['pelicula', 4], devocional: ['arcos', 3],
    journal: ['album', 3], finanzas: ['marco', 3], salud: ['circulos', 3], habitos: ['cinta', 3], actividades: ['cordel', 4],
    humanconnect: ['pelicula', 4], revisiones: ['abanico', 3]
  };
  app.fotosSeccion = { DISENO, CAT_SECCION };
  const NOMBRE = k => (MENU.find(m => m[0] === k) || [k, k])[1];
  const enSeccion = (s, k) => Array.isArray(s.secciones) && s.secciones.includes(k);
  function fotosDe(k) { return R.db.lista('suenos').filter(s => s.imagenId && enSeccion(s, k)).sort((a, b) => String(a.creado).localeCompare(String(b.creado))); }
  /** Número que cambia cada día (si elegiste más fotos de las que caben, rotan a diario). */
  function semillaDia(clave) { let h = 0; for (const c of u.hoy() + clave) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  function ponerEnSeccion(s, k, si) {
    const l = Array.isArray(s.secciones) ? s.secciones.filter(x => x !== k) : [];
    R.db.actualizar('suenos', s.id, { secciones: si ? l.concat(k) : l });
  }
  /** Sube fotos nuevas: van al Tablero de sueños y a esta sección. */
  async function subirFotos(files, k) {
    if (!R.db.lista('tableros').length) R.db.crear('tableros', { nombre: 'Mi vida 2027' });
    const tab = R.db.lista('tableros')[0].id, categoria = CAT_SECCION[k] || 'Mi estilo de vida ideal';
    let n = R.db.lista('suenos').filter(s => s.tableroId === tab).length, ok = 0;
    for (const f of files) {
      try {
        const r = await R.img.desdeArchivo(f); const id = await R.img.guardar(r.blob);
        R.db.crear('suenos', { tableroId: tab, imagenId: id, titulo: '', frase: '', descripcion: '', categoria, metaId: '', secciones: [k], x: 30 + (n * 70) % 620, y: 30 + Math.floor(n / 4) * 220 + (n % 4) * 20, w: 260, z: n + 1 });
        n++; ok++;
      } catch (err) { ui.toast(`${f.name}: ${err.message}`, 'error', 5000); }
    }
    if (ok) ui.toast(`${ok} foto(s) en ${NOMBRE(k)}. También quedan en tu Tablero de sueños.`);
    app.refrescar();
  }
  /** Ventana para elegir qué fotos se ven en esta sección (de tu tablero) o subir nuevas. */
  function elegirFotos(k) {
    const todas = R.db.lista('suenos').filter(s => s.imagenId).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    const elegidas = new Set(todas.filter(s => enSeccion(s, k)).map(s => s.id));
    const cabe = DISENO[k][1];
    const m = ui.modal({
      titulo: `Fotos de ${NOMBRE(k)}`, ancho: 'ancho',
      html: `<p class="nota" style="margin:0 0 14px">Toca las fotos de tu Tablero de sueños que quieres ver aquí, o sube nuevas. Caben ${cabe} a la vez; si eliges más, cambian cada día.</p>
        <div class="elegir-fotos">${todas.length ? todas.map(s => `<button type="button" class="elegir-foto ${elegidas.has(s.id) ? 'si' : ''}" data-id="${esc(s.id)}" aria-pressed="${elegidas.has(s.id)}" title="${esc(s.titulo || s.categoria || '')}"><img data-img="${esc(s.imagenId)}" alt="${esc(s.titulo || 'Foto de tu tablero')}"><span class="elegir-marca" aria-hidden="true">${ic('check')}</span></button>`).join('') : '<p class="nota">Todavía no tienes fotos en tu Tablero de sueños. Sube la primera.</p>'}</div>
        <input type="file" accept="image/*" multiple hidden data-subir-seccion>`,
      botones: `<button type="button" class="btn btn-sec" data-acc="subir">${ic('foto')}Subir fotos nuevas</button><button type="button" class="btn btn-primario" data-acc="listo">Listo</button>`,
      acciones: {
        subir: () => m.cuerpo.querySelector('[data-subir-seccion]').click(),
        listo: () => { todas.forEach(s => { if (enSeccion(s, k) !== elegidas.has(s.id)) ponerEnSeccion(s, k, elegidas.has(s.id)); }); m.cerrar(); app.refrescar(); }
      }
    });
    R.img.pintar(m.cuerpo);
    m.cuerpo.querySelectorAll('.elegir-foto').forEach(b => b.onclick = () => {
      const si = !elegidas.has(b.dataset.id); si ? elegidas.add(b.dataset.id) : elegidas.delete(b.dataset.id);
      b.classList.toggle('si', si); b.setAttribute('aria-pressed', si);
    });
    m.cuerpo.querySelector('[data-subir-seccion]').onchange = e => {
      const f = [...e.target.files]; if (!f.length) return;
      todas.forEach(s => { if (enSeccion(s, k) !== elegidas.has(s.id)) ponerEnSeccion(s, k, elegidas.has(s.id)); });
      m.cerrar(); subirFotos(f, k);
    };
  }
  /** Dibujo de cada diseño. f = fotos; cada una trae su <img>. */
  function fotoImg(s) { return `<img data-img="${esc(s.imagenId)}" alt="${esc(s.titulo || 'Foto')}">`; }
  const pie = s => esc(u.recorte(s.titulo || s.frase || '', 18));
  const DIBUJO = {
    cordel: f => { const k = f.length, g = [-5, 3, -2, 4], alto = i => { const t = (i + .5) / k; return Math.round(72 * t * (1 - t)); };
      return `<div class="cordel"><svg class="cordel-hilo" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0,4 Q50,40 100,4"/></svg><div class="cordel-fotos">${f.map((s, i) => `<figure class="instax pieza" style="--giro:${g[i]}deg;margin-top:${alto(i)}px;animation-delay:${-i * 1.7}s"><span class="pinza" aria-hidden="true"></span>${fotoImg(s)}<figcaption>${pie(s)}</figcaption></figure>`).join('')}</div></div>`; },
    abanico: f => `<div class="abanico n${f.length}">${f.map((s, i) => `<figure class="abanico-foto pieza" style="--i:${i - (f.length - 1) / 2}">${fotoImg(s)}<figcaption>${pie(s)}</figcaption></figure>`).join('')}</div>`,
    cinta: f => `<div class="cinta-fotos">${f.map((s, i) => `<figure class="cinta-foto pieza" style="--giro:${[-3, 2, -1.5][i % 3]}deg"><span class="washi w${i % 3}" aria-hidden="true"></span>${fotoImg(s)}</figure>`).join('')}</div>`,
    sellos: f => `<div class="sellos">${f.map((s, i) => `<figure class="sello pieza" style="--giro:${[-4, 3, -2, 5][i]}deg">${fotoImg(s)}</figure>`).join('')}<span class="matasellos" aria-hidden="true">2027</span></div>`,
    pelicula: f => `<div class="pelicula">${f.map(s => `<figure class="cuadro-pelicula pieza">${fotoImg(s)}</figure>`).join('')}</div>`,
    arcos: f => `<div class="arcos">${f.map((s, i) => `<figure class="arco pieza ${i === 1 ? 'alto' : ''}">${fotoImg(s)}</figure>`).join('')}</div>`,
    album: f => `<div class="album">${f.map((s, i) => `<figure class="album-foto pieza" style="--giro:${[-2, 1.5, -1][i]}deg"><span class="esq e1"></span><span class="esq e2"></span><span class="esq e3"></span><span class="esq e4"></span>${fotoImg(s)}${s.titulo ? `<figcaption>${pie(s)}</figcaption>` : ''}</figure>`).join('')}</div>`,
    marco: f => `<div class="marcos">${f.map((s, i) => `<figure class="marco pieza ${i === 0 ? 'grande' : ''}">${fotoImg(s)}</figure>`).join('')}</div>`,
    circulos: f => `<div class="circulos">${f.map((s, i) => `<figure class="circulo pieza c${i}">${fotoImg(s)}</figure>`).join('')}</div>`
  };
  function collage() {
    const k = app.clave; if (!DISENO[k]) return;
    let caja = vista.querySelector('[data-collage]');
    const cab = vista.querySelector('.cab-vista');
    if (!caja && cab) { caja = document.createElement('div'); caja.dataset.collage = k; cab.appendChild(caja); }
    if (!caja) return;
    const [diseno, cabe] = DISENO[k];
    const todas = fotosDe(k), ini = todas.length ? semillaDia(k) % todas.length : 0;
    const f = [...Array(Math.min(cabe, todas.length))].map((_, i) => todas[(ini + i) % todas.length]);
    const boton = `<button type="button" class="camarita" data-camarita aria-label="${f.length ? 'Cambiar las fotos de esta sección' : 'Agregar fotos a esta sección'}" title="${f.length ? 'Cambiar fotos' : 'Agregar fotos'}">${ic('camaraMas')}</button>`;
    caja.className = 'fotos-seccion ' + (f.length ? 'con-fotos diseno-' + diseno : 'sin-fotos');
    if (cab) cab.classList.toggle('con-collage', !!f.length);
    caja.innerHTML = (f.length ? DIBUJO[diseno](f) : '') + boton;
    caja.querySelector('[data-camarita]').onclick = () => elegirFotos(k);
    caja.querySelectorAll('.pieza').forEach((p, i) => {
      p.setAttribute('role', 'link'); p.tabIndex = 0; p.title = 'Ver en tu Tablero de sueños';
      const ver = () => { if (R.suenos) R.suenos.resaltar(f[i].categoria || ''); app.ir('suenos'); };
      p.onclick = ver; p.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ver(); } };
    });
    R.img.pintar(caja);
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
    document.getElementById('abrir-menu').onclick = abrirMenu;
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
