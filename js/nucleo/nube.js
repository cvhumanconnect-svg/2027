/* ==========================================================================
   RESET 2027 · Sincronización con la cuenta de Claude
   Solo funciona cuando la app se abre desde su link de claude.ai: ahí la
   página puede guardar en un espacio privado de la cuenta (capacidad «db»).
   - Este navegador sigue guardando una copia local (localStorage) para abrir
     rápido y para no perder nada si no hay conexión.
   - En la nube: un documento «meta» (ajustes, mascota, cuántos registros
     hay por colección) y un documento por registro, en
     data/users/<tu id>/meta/<colección>/<id>. Ese espacio es privado de tu
     cuenta: ni siquiera quien comparte el link lo puede leer.
   - Las fotos se suben como archivos del link (capacidad «assets»); su id va en la colección
     «fotosNube». Cada aparato guarda además su copia en IndexedDB.
   Abierta como archivo (sin claude.ai) todo sigue igual que antes: local.
   ========================================================================== */
'use strict';
(function () {
  const db = R.db;
  const CLAVE_SYNC = 'reset2027.nube';
  const nube = R.nube = { estado: 'local', listo: false, error: null };

  let api = null, metaRef = null, base = null;
  let enCurso = false, otraVez = false, remotoNuevo = false, refrescoPendiente = false;
  let temporizador = null, reintento = null;

  const dispositivo = (() => {
    try {
      let d = localStorage.getItem('reset2027.dispositivo');
      if (!d) { d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('reset2027.dispositivo', d); }
      return d;
    } catch (e) { return 'd' + Math.random().toString(36).slice(2, 10); }
  })();

  function leerSync() { try { return JSON.parse(localStorage.getItem(CLAVE_SYNC)) || {}; } catch (e) { return {}; } }
  function guardarSync(cambios) { try { localStorage.setItem(CLAVE_SYNC, JSON.stringify(Object.assign(leerSync(), cambios))); } catch (e) { /* nada */ } }

  const seg = id => String(id).replace(/[^A-Za-z0-9_\-.~:@+]/g, c => '+' + c.charCodeAt(0).toString(16) + '+');
  const colRef = k => metaRef.collection(k);

  /** Fotografía comparable del estado: cada registro como texto JSON. */
  function foto(e) {
    const cols = {};
    db.COLECCIONES.forEach(k => {
      const o = {};
      ((e && e.colecciones && e.colecciones[k]) || []).forEach(r => { if (r && r.id) o[r.id] = JSON.stringify(r); });
      cols[k] = o;
    });
    const meta = e && e.ajustes ? JSON.stringify({ ajustes: e.ajustes, mascota: e.mascota || null, creado: e.creado || null }) : '';
    return { cols, meta };
  }

  /* ---------- Indicador ---------- */
  nube.etiqueta = () => {
    switch (nube.estado) {
      case 'activa': return { texto: 'Guardado en tu cuenta', titulo: 'Tus datos se guardan en tu cuenta de Claude y se ven igual en cada aparato donde abras este link.', error: false };
      case 'conectando': return { texto: 'Sincronizando…', titulo: 'Conectando con tu cuenta de Claude.', error: false };
      case 'subiendo': return { texto: 'Sincronizando…', titulo: 'Enviando tus cambios a tu cuenta.', error: false };
      case 'error': return { texto: 'Guardado solo aquí', titulo: 'No se pudo conectar con tu cuenta. Los cambios quedan en este aparato y se envían solos cuando vuelva la conexión.', error: true };
      default: return null;
    }
  };
  function avisar() { document.dispatchEvent(new CustomEvent('r:nube')); }
  function ponerEstado(e, err) { nube.estado = e; nube.error = err || null; avisar(); }

  /* ---------- Leer de la nube ---------- */
  async function traer(meta) {
    const e = { version: db.VERSION, colecciones: {}, ajustes: meta.ajustes || {}, mascota: meta.mascota || null, creado: meta.creado || new Date().toISOString() };
    for (const k of db.COLECCIONES) {
      e.colecciones[k] = [];
      if (!(meta.cuentas && meta.cuentas[k])) continue;
      let ultimo = null;
      for (;;) {
        let q = colRef(k).orderBy('o').limit(500);
        if (ultimo) q = colRef(k).where('o', '>', ultimo).orderBy('o').limit(500);
        const s = await q.get();
        if (s.metadata.fromCache) throw { code: 'unavailable', message: 'Lectura incompleta' };
        s.docs.forEach(d => { const b = d.data(); if (b && b.d) e.colecciones[k].push(JSON.parse(JSON.stringify(b.d))); });
        if (s.size < 500) break;
        ultimo = s.docs[s.docs.length - 1].data().o;
      }
    }
    return e;
  }

  function aplicar(estadoNube, meta) {
    db.reemplazarEstado(estadoNube);
    base = foto(db.estado);
    guardarSync({ remoto: meta.actualizado, pendiente: false });
    if (R.metas2027 && !R.metas2027.cargado()) R.metas2027.cargar();   // datos de la nube anteriores al plan de metas 2027
    pedirRefresco();
  }

  function pedirRefresco() {
    if (!R.app || !R.app.refrescar) return;
    const ocupado = () => document.body.classList.contains('con-modal') || !!(R.app.ocupado && R.app.ocupado()) || !!R.app.ocupadoTablero
      || !!(document.activeElement && document.activeElement.matches && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable="true"]'));
    if (ocupado()) {   // no interrumpir un formulario abierto ni lo que se está escribiendo o arrastrando
      if (!refrescoPendiente) { refrescoPendiente = true; const t = setInterval(() => { if (!ocupado()) { clearInterval(t); refrescoPendiente = false; R.app.refrescar(); } }, 1500); }
      return;
    }
    R.app.refrescar();
  }

  /* ---------- Enviar a la nube (solo lo que cambió) ---------- */
  async function empujar() {
    if (!nube.listo || !base) return;
    if (enCurso) { otraVez = true; return; }
    enCurso = true;
    try {
      do {
        otraVez = false;
        const ahora = foto(db.estado);
        const ops = [];
        db.COLECCIONES.forEach(k => {
          const a = ahora.cols[k], b = base.cols[k] || {};
          Object.keys(a).forEach(id => { if (a[id] !== b[id]) ops.push({ k, id, val: a[id] }); });
          Object.keys(b).forEach(id => { if (!(id in a)) ops.push({ k, id, val: null }); });
        });
        if (!ops.length && ahora.meta === base.meta) break;
        ponerEstado('subiendo');
        for (let i = 0; i < ops.length; i += 6) {
          await Promise.all(ops.slice(i, i + 6).map(async op => {
            const ref = colRef(op.k).doc(seg(op.id));
            if (op.val === null) await ref.delete();
            else await ref.set({ o: seg(op.id), d: JSON.parse(op.val) });
            base.cols[op.k] = base.cols[op.k] || {};
            if (op.val === null) delete base.cols[op.k][op.id]; else base.cols[op.k][op.id] = op.val;
          }));
        }
        const cuentas = {};
        db.COLECCIONES.forEach(k => { const n = Object.keys(ahora.cols[k]).length; if (n) cuentas[k] = n; });
        const m = JSON.parse(ahora.meta);
        const actualizado = new Date().toISOString();
        await metaRef.set({ version: db.VERSION, ajustes: m.ajustes, mascota: m.mascota, creado: m.creado, cuentas, actualizado, dispositivo });
        base.meta = ahora.meta;
        guardarSync({ remoto: actualizado, pendiente: !!temporizador });
      } while (otraVez);
      ponerEstado('activa');
      if (remotoNuevo) { remotoNuevo = false; enCurso = false; await recargarDeNube(); return; }
    } catch (err) {
      console.error('Sincronización:', err);
      ponerEstado('error', err);
      if (err && err.code === 'quota_exceeded' && R.ui) R.ui.toast('Se llenó el espacio de tu cuenta para esta app: los cambios nuevos quedan solo en este aparato.', 'error', 9000);
      programarReintento();
    } finally { enCurso = false; }
  }

  function programarReintento() { clearTimeout(reintento); reintento = setTimeout(() => { if (nube.listo) empujar(); else conectar(); }, 30000); }

  async function recargarDeNube() {
    try {
      const s = await metaRef.get();
      if (!s.exists || s.metadata.fromCache) return;
      aplicar(await traer(s.data()), s.data());
      ponerEstado('activa');
    } catch (err) { console.error('Sincronización:', err); ponerEstado('error', err); programarReintento(); }
  }

  /** Llamado por la capa de datos después de cada guardado local. */
  nube.alGuardar = () => {
    if (nube.estado === 'local' && !api) return;
    guardarSync({ pendiente: true });
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { temporizador = null; empujar(); }, 1200);
  };
  nube.enviarYa = () => { clearTimeout(temporizador); temporizador = null; return empujar(); };

  /** Borra todo lo guardado en la nube (para «Borrar todos mis datos»). */
  nube.borrarTodo = async () => {
    if (!nube.listo || !base) return;
    const a = await fotosApi();
    if (a) for (const r of db.lista('fotosNube')) { try { await a.delete(r.asset); } catch (e) { /* sigue */ } }
    nube.listo = false;
    const ops = [];
    db.COLECCIONES.forEach(k => Object.keys(base.cols[k] || {}).forEach(id => ops.push(colRef(k).doc(seg(id)))));
    for (let i = 0; i < ops.length; i += 6) await Promise.all(ops.slice(i, i + 6).map(r => r.delete()));
    await metaRef.delete();
    guardarSync({ remoto: null, pendiente: false });
  };

  /* ---------- Fotos ----------
     Cada foto se sube una vez como archivo del link (capacidad «assets») y su id queda en la
     colección sincronizada «fotosNube». Otro aparato la baja la primera vez que la muestra y
     se guarda una copia local. */
  let apiFotos;            // undefined = sin preguntar; null = no disponible
  let subiendoFotos = false, otraVezFotos = false, tempFotos = null;
  const bajando = new Map();

  async function fotosApi() {
    if (apiFotos === undefined) { try { apiFotos = await window.claude.use('assets'); } catch (e) { apiFotos = null; } }
    return apiFotos;
  }
  const assetDe = id => { const r = db.obtener('fotosNube', id); return r && r.asset ? r.asset : null; };

  nube.fotosNuevas = () => { if (!api) return; clearTimeout(tempFotos); tempFotos = setTimeout(subirFotos, 1500); };

  /** Estado de las fotos para Ajustes: cuántas faltan por enviar y el último error. */
  nube.fotos = { enviando: false, error: '', enviadas: 0 };
  nube.fotosPendientes = async () => {
    const usadas = fotosUsadas();
    const locales = new Set(await R.img.clavesLocales());
    let enCuenta = 0, soloAqui = 0, enOtro = 0;
    usadas.forEach(k => { if (assetDe(k)) enCuenta++; else if (locales.has(k)) soloAqui++; else enOtro++; });
    return { total: usadas.size, enCuenta, soloAqui, enOtro };
  };
  nube.enviarFotosYa = async () => { apiFotos = undefined; await subirFotos(true); return nube.fotos; };
  function fotosUsadas() {
    const usadas = new Set();
    db.lista('suenos').forEach(s => { if (s.imagenId) usadas.add(s.imagenId); });
    db.lista('actividades').forEach(a => (a.fotos || []).forEach(f => usadas.add(f)));
    return usadas;
  }
  const avisarFotos = () => { if (R.app && R.app.clave === 'ajustes' && R.app.refrescar) R.app.refrescar(); };

  async function subirFotos(aMano) {
    if (!nube.listo) return;
    if (subiendoFotos) { otraVezFotos = true; return; }
    const a = await fotosApi();
    if (!a) {
      nube.fotos.error = 'Claude no dio permiso para guardar archivos en este link.';
      const hay = (await R.img.clavesLocales()).some(k => !assetDe(k));
      avisarFotos();
      if ((hay || aMano) && R.ui) R.ui.toast('Las fotos de este aparato no se pudieron enviar a tu cuenta (Claude no dio permiso para guardar archivos aquí). Prueba abriendo el link en Safari o Chrome con tu cuenta.', 'error', 10000);
      return;
    }
    subiendoFotos = true; nube.fotos.enviando = true; nube.fotos.error = ''; avisarFotos();
    let n = 0, fallos = 0, ultimoError = '';
    try {
      do {
        otraVezFotos = false;
        // Solo las fotos que algún registro usa (las de tarjetas ya borradas no se suben).
        const usadas = fotosUsadas();
        const faltan = (await R.img.clavesLocales()).filter(k => usadas.has(k) && !assetDe(k));
        for (const k of faltan) {
          const b = await R.img.obtenerLocal(k); if (!b || !b.size) continue;
          const tipo = /^image\/(png|jpeg|gif|webp)$/.test(b.type) ? b.type : 'image/jpeg';
          // Se envía con su tipo dentro del archivo (upload recibe un solo archivo).
          const archivo = b.type === tipo ? b : new Blob([b], { type: tipo });
          let r;
          try { r = await a.upload(archivo); }
          catch (err) {
            console.error('Fotos:', err);
            fallos++; ultimoError = (err && (err.message || err.code)) || 'error desconocido';
            if (err && err.code === 'quota_or_state') break;
            continue;   // una foto que falla no frena las demás
          }
          if (!r || !r.id) { fallos++; ultimoError = 'Claude no devolvió el archivo guardado.'; continue; }
          if (db.obtener('fotosNube', k)) db.actualizar('fotosNube', k, { asset: r.id }); else db.crear('fotosNube', { id: k, asset: r.id });
          n++; nube.fotos.enviadas++;
          if (n % 5 === 0) { avisar(); avisarFotos(); }
        }
      } while (otraVezFotos && !fallos);
      if (n) avisar();
      if (n && R.ui) R.ui.toast(`${n} foto(s) enviada(s) a tu cuenta: ya se ven en tus otros aparatos.`, 'ok', 6000);
      if (fallos) {
        nube.fotos.error = `${fallos} foto(s) no se pudieron enviar (${ultimoError}).`;
        if (R.ui) R.ui.toast(/quota/i.test(ultimoError)
          ? 'Se llenó el espacio para fotos de tu cuenta: las fotos nuevas se quedan solo en este aparato.'
          : `${fallos} foto(s) no se pudieron enviar a tu cuenta. Puedes intentarlo de nuevo en Ajustes → Fotos en tu cuenta.`, 'error', 9000);
      } else if (aMano && !n && R.ui) R.ui.toast('No hay fotos de este aparato por enviar.', 'ok');
    } catch (err) {
      console.error('Fotos:', err);
      nube.fotos.error = (err && (err.message || err.code)) || 'error desconocido';
      if (R.ui) R.ui.toast('No se pudieron enviar las fotos a tu cuenta. Puedes intentarlo de nuevo en Ajustes → Fotos en tu cuenta.', 'error', 8000);
    } finally { subiendoFotos = false; nube.fotos.enviando = false; avisarFotos(); }
  }

  /** Baja una foto que se subió desde otro aparato (null si no está en la nube). */
  nube.bajarFoto = id => {
    const asset = assetDe(id); if (!asset) return Promise.resolve(null);
    if (bajando.has(id)) return bajando.get(id);
    const p = fetch('/_blob/' + asset).then(r => r.ok ? r.blob() : null).then(async b => {
      if (b && b.size) { await R.img.guardarCopia(id, b); return b; }
      return null;
    }).catch(() => null).finally(() => bajando.delete(id));
    bajando.set(id, p);
    return p;
  };

  /** Al eliminar una foto a propósito: también se borra de tu cuenta. */
  nube.borrarFoto = async id => {
    const asset = assetDe(id); if (!asset) return;
    db.eliminar('fotosNube', id);
    const a = await fotosApi();
    if (a) try { await a.delete(asset); } catch (e) { console.error('Fotos:', e); }
  };

  /* ---------- Arranque ---------- */
  async function primeraSincronizacion() {
    const s = await metaRef.get();
    if (s.metadata.fromCache) throw { code: 'unavailable', message: 'Sin respuesta de la nube' };
    const sync = leerSync();
    if (!s.exists) {
      // Primer aparato: sube todo lo que hay aquí.
      base = foto({ colecciones: {} }); base.meta = '';
      nube.listo = true;
      await empujar();
    } else if (sync.pendiente && sync.remoto && s.data().actualizado === sync.remoto) {
      // Hubo cambios aquí que no alcanzaron a subir y nadie cambió nada en otro aparato: ganan los de aquí.
      const enNube = await traer(s.data());
      base = foto(enNube);
      nube.listo = true;
      await empujar();
    } else {
      aplicar(await traer(s.data()), s.data());
      nube.listo = true;
      ponerEstado('activa');
    }
  }

  let escuchando = false;
  function escuchar() {
    if (escuchando) return; escuchando = true;
    metaRef.onSnapshot(s => {
      if (!s.exists || s.metadata.fromCache || s.metadata.hasPendingWrites || !nube.listo) return;
      const m = s.data();
      if (m.dispositivo === dispositivo || m.actualizado === leerSync().remoto) return;
      if (enCurso || temporizador) { remotoNuevo = true; return; }   // primero sube lo de aquí
      recargarDeNube();
    }, err => { console.error('Sincronización:', err); escuchando = false; });
  }

  let conectando = false;
  async function conectar() {
    if (conectando || nube.listo) return;
    conectando = true;
    ponerEstado('conectando');
    const limite = setTimeout(() => { if (nube.estado === 'conectando') ponerEstado('error', { code: 'unavailable' }); }, 15000);
    try {
      if (!api) {
        api = await window.claude.use('db');
        const usuario = await window.claude.use('user');
        const uid = usuario && await usuario.id();
        if (!api || !uid) { api = null; clearTimeout(limite); ponerEstado('local'); return; }
        metaRef = api.doc('data/users/' + uid + '/meta');
      }
      await primeraSincronizacion();
      escuchar();
      subirFotos();   // fotos de este aparato que todavía no están en tu cuenta
    } catch (err) {
      console.error('Sincronización:', err);
      ponerEstado('error', err);
      programarReintento();
    } finally { clearTimeout(limite); conectando = false; }
  }

  nube.iniciar = (intento = 0) => {
    if (!window.claude || typeof window.claude.use !== 'function') {
      // Abierta como archivo no existe «claude»: se queda solo local. En claude.ai puede tardar un poco en aparecer.
      if (intento < 20) setTimeout(() => nube.iniciar(intento + 1), 250);
      return;
    }
    conectar();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (temporizador) nube.enviarYa(); return; }
      if (!nube.listo) conectar(); else if (leerSync().pendiente) empujar(); else recargarSiCambio();
      if (nube.listo) subirFotos();
    });
  };

  async function recargarSiCambio() {
    try {
      const s = await metaRef.get();
      if (!s.exists || s.metadata.fromCache) return;
      const m = s.data();
      if (m.dispositivo !== dispositivo && m.actualizado !== leerSync().remoto && !enCurso && !temporizador) recargarDeNube();
    } catch (e) { /* se intenta de nuevo al volver */ }
  }
})();
