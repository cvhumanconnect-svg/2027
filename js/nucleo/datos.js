/* ==========================================================================
   RESET 2027 · Capa de datos
   - Registros (texto y números): localStorage, en un solo documento JSON.
   - Fotografías: IndexedDB (no se guardan imágenes en localStorage).
   - Para migrar a una base de datos con sincronización, se reemplaza
     R.db.adaptador por otro con la misma interfaz { leer(), escribir(estado) }
     y R.img por uno que suba los archivos; los módulos no cambian.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u;
  const CLAVE = 'reset2027.datos';
  const VERSION = 1;

  /** Todas las colecciones de la aplicación. */
  const COLECCIONES = [
    'tareas', 'bandeja', 'proyectos', 'cierres', 'eventos', 'metas', 'tableros', 'suenos', 'planesDia',
    'devocional', 'planesLectura', 'peticiones', 'iglesia', 'versiculos',
    'journal', 'movimientos', 'presupuestos', 'deudas', 'ahorros', 'fijos',
    'entrenos', 'rutinas', 'planesEjercicio', 'citasMedicas', 'medicamentos', 'comidas', 'bienestar', 'habitos', 'actividades',
    'hc_clientes', 'hc_prospectos', 'hc_propuestas', 'hc_seguimientos', 'hc_servicios',
    'hc_reclutamiento', 'hc_metricas', 'hc_contenido', 'hc_hcc360',
    'revisiones', 'recompensas', 'canjes', 'xp',
    'agendaPaginas', // páginas de la agenda de papel: { id: clave de la página, el: notas y stickers, tr: trazos, tx: intención }
    'fotosNube'   // { id: clave de la foto en este aparato, asset: id del archivo guardado en tu cuenta de Claude }
  ];

  const AJUSTES_BASE = {
    nombre: 'Angélica',
    identidad: '',
    limiteFoco: 3,
    frases: [],
    clima: { ciudad: null, lat: null, lon: null, cache: null, manual: null },
    versiculo: { texto: '', referencia: '', fecha: null },
    pin: null,
    finanzaActiva: 'personal',
    ultimaCopia: null
  };

  const db = R.db = { VERSION, COLECCIONES, nuevo: false, errorGuardado: null };

  function vacio() {
    const c = {}; COLECCIONES.forEach(k => { c[k] = []; });
    return { version: VERSION, colecciones: c, ajustes: u.copia(AJUSTES_BASE), mascota: null, creado: new Date().toISOString() };
  }

  /** Completa estructuras faltantes (datos de versiones anteriores o importados). */
  function migrar(e) {
    e = e && typeof e === 'object' ? e : vacio();
    e.colecciones = e.colecciones || {};
    COLECCIONES.forEach(k => { if (!Array.isArray(e.colecciones[k])) e.colecciones[k] = []; });
    e.ajustes = Object.assign(u.copia(AJUSTES_BASE), e.ajustes || {});
    e.ajustes.clima = Object.assign(u.copia(AJUSTES_BASE.clima), e.ajustes.clima || {});
    e.ajustes.versiculo = Object.assign(u.copia(AJUSTES_BASE.versiculo), e.ajustes.versiculo || {});
    if (!Array.isArray(e.ajustes.frases)) e.ajustes.frases = [];
    if (!e.ajustes.diarioSinEjemplo) { e.colecciones.journal = e.colecciones.journal.filter(r => !r.ejemplo); e.ajustes.diarioSinEjemplo = true; }   // pedido de Angélica, 2026-12-29
    if (!e.ajustes.finanzasSinEjemplo) { ['movimientos', 'presupuestos', 'ahorros', 'deudas'].forEach(k => { e.colecciones[k] = e.colecciones[k].filter(r => !r.ejemplo); }); e.ajustes.finanzasSinEjemplo = true; }   // pedido de Angélica, 2026-12-29
    if (!e.ajustes.saludSinEjemplo) { ['entrenos', 'comidas', 'bienestar', 'rutinas'].forEach(k => { e.colecciones[k] = (e.colecciones[k] || []).filter(r => !r.ejemplo); }); e.ajustes.saludSinEjemplo = true; }
    if (!e.ajustes.habitosSinEjemplo) { e.colecciones.habitos = (e.colecciones.habitos || []).filter(r => !r.ejemplo); e.ajustes.habitosSinEjemplo = true; }
    if (!e.ajustes.actividadesSinEjemplo) { e.colecciones.actividades = (e.colecciones.actividades || []).filter(r => !r.ejemplo); e.ajustes.actividadesSinEjemplo = true; }   // pedido de Angélica, 2026-12-29   // pedido de Angélica, 2026-12-29   // pedido de Angélica, 2026-12-29
    e.mascota = e.mascota || null;
    e.version = VERSION;
    return e;
  }

  /* ---------- Adaptador de almacenamiento (intercambiable) ---------- */
  db.adaptador = {
    nombre: 'Este navegador (localStorage)',
    leer() { const t = localStorage.getItem(CLAVE); return t ? JSON.parse(t) : null; },
    escribir(estado) { localStorage.setItem(CLAVE, JSON.stringify(estado)); },
    borrar() { localStorage.removeItem(CLAVE); }
  };

  db.cargar = function () {
    let e = null;
    try { e = db.adaptador.leer(); } catch (err) { db.errorCarga = err; }
    if (!e) { db.nuevo = true; e = vacio(); }
    db.estado = migrar(e);
  };

  /** Reemplaza el estado con el que llegó de la nube y lo guarda aquí, sin volver a enviarlo. */
  db.reemplazarEstado = function (e) {
    db.estado = migrar(e);
    try { db.adaptador.escribir(db.estado); db.errorGuardado = null; } catch (err) { db.errorGuardado = err; }
    programarEspejo();
    document.dispatchEvent(new CustomEvent('r:guardado'));
  };

  /* ---------- Copia interna en IndexedDB ----------
     Segunda copia del mismo documento, en otro almacén del navegador. Si el almacenamiento local
     falta o está dañado al abrir, la app se recupera de aquí. Ambas viven en este navegador:
     borrar los datos del sitio borra las dos (por eso sigue haciendo falta la copia descargada). */
  const ESPEJO = 'reset2027-datos';
  function abrirEspejo() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB no está disponible'));
      const r = indexedDB.open(ESPEJO, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('copia');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error || new Error('No se pudo abrir IndexedDB'));
    });
  }
  async function enEspejo(modo, fn) {
    const d = await abrirEspejo();
    try {
      return await new Promise((res, rej) => { const tx = d.transaction('copia', modo); const r = fn(tx.objectStore('copia')); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
    } finally { d.close(); }
  }
  db.espejo = {
    ultima: null, error: null,
    async escribir() { try { const fecha = new Date().toISOString(); await enEspejo('readwrite', s => s.put({ fecha, estado: db.estado }, 'ultima')); db.espejo.ultima = fecha; db.espejo.error = null; } catch (e) { db.espejo.error = e; } },
    async leer() { try { return await enEspejo('readonly', s => s.get('ultima')); } catch (e) { db.espejo.error = e; return null; } },
    async borrar() { try { await enEspejo('readwrite', s => s.clear()); } catch (e) { /* sin IndexedDB */ } }
  };
  let tEspejo = null;
  const programarEspejo = () => { clearTimeout(tEspejo); tEspejo = setTimeout(db.espejo.escribir, 1500); };
  const conDatos = e => e && e.colecciones && Object.values(e.colecciones).some(l => Array.isArray(l) && l.length);
  /** Al abrir: si el almacenamiento local no tiene datos (o están dañados) y la copia interna sí, recupera de ella. */
  db.recuperarDeEspejo = async function () {
    if (!db.nuevo && !db.errorCarga) return null;
    const c = await db.espejo.leer(); if (!c || !conDatos(c.estado)) return null;
    db.estado = migrar(c.estado); db.nuevo = false; db.errorCarga = null;
    try { db.adaptador.escribir(db.estado); } catch (err) { db.errorGuardado = err; }
    db.espejo.ultima = c.fecha; return c.fecha;
  };
  /** Comprueba que lo guardado se puede volver a leer igual (almacenamiento local y copia interna). */
  db.verificar = async function () {
    if (temporizador) db.guardarYa();
    await db.espejo.escribir();
    const cuenta = e => { const o = {}; COLECCIONES.forEach(k => { o[k] = ((e && e.colecciones && e.colecciones[k]) || []).length; }); return o; };
    const actual = cuenta(db.estado);
    let local = null, errLocal = null; try { local = db.adaptador.leer(); } catch (e) { errLocal = e; }
    const c = await db.espejo.leer();
    const igual = x => x && COLECCIONES.every(k => x[k] === actual[k]);
    let persistente = null; try { persistente = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (e) { persistente = null; }
    return { actual, local: !errLocal && igual(local && cuenta(local)), espejo: !!c && igual(cuenta(c.estado)), fechaEspejo: c && c.fecha, persistente, registros: Object.values(actual).reduce((s, n) => s + n, 0) };
  };

  let temporizador = null;
  db.guardar =function () { clearTimeout(temporizador); temporizador = setTimeout(db.guardarYa, 200); };
  db.guardarYa = function () {
    clearTimeout(temporizador); temporizador = null;
    try {
      db.adaptador.escribir(db.estado);
      db.errorGuardado = null; db.ultimoGuardado = new Date();
      if (R.nube) R.nube.alGuardar();
    } catch (err) {
      programarEspejo(); // aunque el almacenamiento local falle, la copia interna guarda el cambio
      db.errorGuardado = err;
      if (R.ui) R.ui.toast('No se pudo guardar. El almacenamiento del navegador está lleno o bloqueado: exporta una copia de seguridad en Ajustes.', 'error', 8000);
    }
    document.dispatchEvent(new CustomEvent('r:guardado'));
  };
  document.addEventListener('r:guardado', () => { if (!db.errorGuardado) programarEspejo(); });
  window.addEventListener('beforeunload', () => { if (temporizador) db.guardarYa(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && temporizador) db.guardarYa(); });

  /* ---------- Operaciones de registros ---------- */
  db.lista = col => db.estado.colecciones[col];
  db.obtener = (col, id) => db.lista(col).find(x => x.id === id) || null;
  db.crear = (col, obj) => {
    const ahora = new Date().toISOString();
    const r = Object.assign({ id: u.id(), creado: ahora, actualizado: ahora }, obj);
    db.lista(col).push(r); db.guardar(); return r;
  };
  db.actualizar = (col, id, cambios) => {
    const r = db.obtener(col, id); if (!r) return null;
    Object.assign(r, cambios, { actualizado: new Date().toISOString() });
    db.guardar(); return r;
  };
  db.eliminar = (col, id) => {
    const l = db.lista(col); const i = l.findIndex(x => x.id === id);
    if (i >= 0) { l.splice(i, 1); db.guardar(); }
  };
  db.ajustes = () => db.estado.ajustes;
  db.ajustar = (k, v) => { db.estado.ajustes[k] = v; db.guardar(); };

  /* ---------- Copias de seguridad ---------- */
  db.exportar = async () => ({
    app: 'RESET 2027', formato: 1, exportado: new Date().toISOString(),
    datos: db.estado, imagenes: await R.img.exportarTodas()
  });
  db.importar = async obj => {
    if (!obj || obj.app !== 'RESET 2027' || !obj.datos || !obj.datos.colecciones) throw new Error('El archivo no es una copia de seguridad de esta app.');
    db.estado = migrar(obj.datos);
    await R.img.reemplazarTodas(obj.imagenes || {});
    db.guardarYa();
  };
  db.borrarTodo = async () => {
    if (R.nube) await R.nube.borrarTodo();
    db.adaptador.borrar(); await db.espejo.borrar(); await R.img.borrarTodas();
  };
  db.quitarEjemplos = () => {
    let n = 0;
    COLECCIONES.forEach(k => { const antes = db.lista(k).length; db.estado.colecciones[k] = db.lista(k).filter(r => !r.ejemplo); n += antes - db.lista(k).length; });
    db.guardar(); return n;
  };
  db.hayEjemplos = () => COLECCIONES.some(k => db.lista(k).some(r => r.ejemplo));
  db.tamano = () => { try { return new Blob([JSON.stringify(db.estado)]).size; } catch (e) { return 0; } };

  /* ======================================================================
     Imágenes en IndexedDB
     ====================================================================== */
  const img = R.img = { urls: new Map(), memoria: new Map(), disponible: true };
  let abriendo = null;

  function abrir() {
    if (abriendo) return abriendo;
    abriendo = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB no está disponible'));
      const r = indexedDB.open('reset2027-imagenes', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('imagenes');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error || new Error('No se pudo abrir IndexedDB'));
    }).catch(err => { img.disponible = false; throw err; });
    return abriendo;
  }
  function operar(modo, fn) {
    return abrir().then(base => new Promise((res, rej) => {
      const t = base.transaction('imagenes', modo);
      const req = fn(t.objectStore('imagenes'));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    }));
  }

  /** Reduce la foto (máx. 1600 px) para ahorrar espacio. */
  img.desdeArchivo = (file, max = 1600) => new Promise((res, rej) => {
    if (!file || !/^image\//.test(file.type)) return rej(new Error('El archivo no es una imagen.'));
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res({ blob: b, ancho: c.width, alto: c.height }) : rej(new Error('No se pudo procesar la imagen.')), 'image/jpeg', 0.86);
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la imagen.')); };
    im.src = url;
  });

  img.guardar = async blob => {
    const id = 'img_' + u.id();
    try { await operar('readwrite', s => s.put(blob, id)); }
    catch (e) { img.memoria.set(id, blob); R.ui.toast('Este navegador no permite guardar fotos de forma permanente; la foto se verá solo en esta sesión.', 'aviso', 7000); }
    if (R.nube) R.nube.fotosNuevas();
    return id;
  };
  /** Solo lo que hay en este aparato (sin bajar de la nube). */
  img.obtenerLocal = async id => {
    if (img.memoria.has(id)) return img.memoria.get(id);
    try { return await operar('readonly', s => s.get(id)); } catch (e) { return null; }
  };
  /** Guarda en este aparato una foto que llegó de la nube, para no volver a bajarla. */
  img.guardarCopia = async (id, blob) => {
    try { await operar('readwrite', s => s.put(blob, id)); } catch (e) { img.memoria.set(id, blob); }
  };
  img.clavesLocales = async () => {
    let claves = [];
    try { claves = (await operar('readonly', s => s.getAllKeys())) || []; } catch (e) { /* sin IndexedDB */ }
    return claves.concat([...img.memoria.keys()]);
  };
  img.obtener = async id => {
    const b = await img.obtenerLocal(id);
    if (b) return b;
    return R.nube ? R.nube.bajarFoto(id) : null;   // foto subida desde otro aparato
  };
  img.url = async id => {
    if (!id) return null;
    if (img.urls.has(id)) return img.urls.get(id);
    const b = await img.obtener(id); if (!b) return null;
    const url = URL.createObjectURL(b); img.urls.set(id, url); return url;
  };
  img.eliminar = async id => {
    if (!id) return;
    img.memoria.delete(id);
    if (img.urls.has(id)) { URL.revokeObjectURL(img.urls.get(id)); img.urls.delete(id); }
    try { await operar('readwrite', s => s.delete(id)); } catch (e) { /* sin IndexedDB */ }
    if (R.nube) await R.nube.borrarFoto(id);
  };
  /** Rellena todas las <img data-img="id"> de un contenedor. */
  img.pintar = raiz => {
    (raiz || document).querySelectorAll('img[data-img]').forEach(async el => {
      const url = await img.url(el.dataset.img);
      if (url) { el.src = url; el.classList.add('cargada'); return; }
      const caja = el.closest('.foto'); if (!caja || caja.classList.contains('sin-foto')) return;
      caja.classList.add('sin-foto');
      const p = document.createElement('span'); p.className = 'aviso-foto';
      p.textContent = 'Foto en camino: abre la app en el aparato donde la subiste para que llegue aquí.';
      caja.appendChild(p);
    });
  };
  const aDataURL = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
  img.exportarTodas = async () => {
    const out = {};
    try {
      const claves = await operar('readonly', s => s.getAllKeys());
      for (const k of claves || []) { const b = await img.obtenerLocal(k); if (b) out[k] = await aDataURL(b); }
    } catch (e) { /* sin IndexedDB */ }
    for (const [k, b] of img.memoria) out[k] = await aDataURL(b);
    // Fotos que están en tu cuenta pero todavía no en este aparato.
    for (const r of db.lista('fotosNube')) { if (!out[r.id]) { const b = await img.obtener(r.id); if (b) out[r.id] = await aDataURL(b); } }
    return out;
  };
  img.borrarTodas = async () => {
    img.urls.forEach(url => URL.revokeObjectURL(url)); img.urls.clear(); img.memoria.clear();
    try { await operar('readwrite', s => s.clear()); } catch (e) { /* sin IndexedDB */ }
  };
  img.reemplazarTodas = async mapa => {
    await img.borrarTodas();
    for (const [k, dataUrl] of Object.entries(mapa)) {
      const blob = await (await fetch(dataUrl)).blob();
      try { await operar('readwrite', s => s.put(blob, k)); } catch (e) { img.memoria.set(k, blob); }
    }
    if (R.nube) R.nube.fotosNuevas();
  };
})();
