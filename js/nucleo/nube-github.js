/* ==========================================================================
   2027 · Sincronización con un depósito PRIVADO de GitHub
   Solo se usa en la versión instalable (GitHub Pages); en el link de Claude
   se usa nube.js. Mismo contrato: R.nube.{estado, listo, etiqueta, alGuardar,
   enviarYa, borrarTodo, fotosNuevas, fotos, fotosPendientes, enviarFotosYa,
   bajarFoto, borrarFoto, iniciar}.
   - Tus datos van en un solo archivo, datos.json, del depósito privado.
     Cada guardado es una «versión» en el historial del depósito.
   - Las fotos van como archivos en la carpeta fotos/ del mismo depósito; su
     ruta queda en la colección «fotosNube» con el prefijo «gh:».
   - La clave (token de GitHub) la pega la persona en Ajustes; se guarda solo
     en este aparato y solo se envía a api.github.com.
   - Unión de cambios por registro: lo que cambió en un solo aparato se
     conserva; si el mismo registro cambió en dos, gana el último guardado.
     Un borrado frente a una edición: se conserva la edición (no se pierde nada).
   ========================================================================== */
'use strict';
(function () {
  const db = R.db;
  const CFG = 'reset2027.github';          // { token, repo }
  const SYNC = 'reset2027.github.sync';    // { sha, etag, base, pendiente }
  const REPO = 'cvhumanconnect-svg/2027-datos';
  const ARCHIVO = 'datos.json';
  const nube = R.nube = { tipo: 'github', estado: 'local', listo: false, error: null, lugar: 'tu depósito privado de GitHub', repo: REPO };

  let enCurso = false, otraVez = false, temporizador = null, reintento = null, sondeo = null, refrescoPendiente = false;

  const leerJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const cfg = () => leerJSON(CFG, {});
  const leerSync = () => leerJSON(SYNC, {});
  const guardarSync = c => { try { localStorage.setItem(SYNC, JSON.stringify(Object.assign(leerSync(), c))); } catch (e) { /* nada */ } };
  const repo = () => cfg().repo || REPO;
  const API = () => localStorage.getItem('reset2027.github.api') || 'https://api.github.com';   // solo cambia en las pruebas
  nube.conectado = () => !!cfg().token;

  const dispositivo = (() => {
    const ua = navigator.userAgent || '';
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
    return /iPhone|Android.*Mobile/.test(ua) ? 'celular' : 'computadora';
  })();

  /* ---------- Indicador ---------- */
  nube.etiqueta = () => {
    switch (nube.estado) {
      case 'activa': return { texto: 'Sincronizado', titulo: 'Tus datos están en tu depósito privado de GitHub y llegan solos a tus otros aparatos.', error: false };
      case 'conectando': case 'subiendo': return { texto: 'Sincronizando…', titulo: 'Intercambiando cambios con tu depósito privado de GitHub.', error: false };
      case 'error': return { texto: 'Guardado solo aquí', titulo: (nube.error && nube.error.mensaje ? nube.error.mensaje + ' ' : '') + 'Tus cambios quedan en este aparato y se envían solos cuando se pueda.', error: true };
      default: return null;
    }
  };
  const avisar = () => document.dispatchEvent(new CustomEvent('r:nube'));
  const ponerEstado = (e, err) => { nube.estado = e; nube.error = err || null; avisar(); };

  /* ---------- Llamadas a GitHub ---------- */
  function error(codigo, mensaje) { return { codigo, mensaje }; }
  async function gh(ruta, { metodo = 'GET', cuerpo, accept, etag } = {}) {
    const h = { Accept: accept || 'application/vnd.github+json', Authorization: 'Bearer ' + cfg().token };
    if (etag) h['If-None-Match'] = etag;
    if (cuerpo) h['Content-Type'] = 'application/json';
    let r;
    try { r = await fetch(API() + ruta, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined, cache: 'no-store' }); }
    catch (e) { throw error('red', 'No hay conexión con GitHub.'); }
    if (r.status === 401) throw error('clave', 'La clave de GitHub no es válida o ya venció: pega una nueva en Ajustes.');
    if (r.status === 403 && r.headers.get('X-RateLimit-Remaining') === '0') throw error('limite', 'GitHub pidió esperar un rato.');
    return r;
  }
  const ruta = p => `/repos/${repo()}/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
  async function fallo(r) {
    if (r.status === 403 || r.status === 404) return error('permiso', 'La clave no tiene permiso para leer y escribir en el depósito ' + repo() + '.');
    let m = ''; try { m = (await r.json()).message || ''; } catch (e) { /* nada */ }
    return error('github', 'GitHub respondió con un error (' + r.status + (m ? ': ' + m : '') + ').');
  }

  const aB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = t => Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0));

  /** Lee datos.json. {igual} si no cambió desde la última lectura; {existe:false} si no hay. */
  async function leerRemoto(etag) {
    const r = await gh(ruta(ARCHIVO), { etag });
    if (r.status === 304) return { igual: true };
    if (r.status === 404) {
      const d = await gh(`/repos/${repo()}`);   // ¿falta el archivo o falta el permiso?
      if (!d.ok) throw await fallo(d);
      return { existe: false };
    }
    if (!r.ok) throw await fallo(r);
    const j = await r.json();
    let texto;
    if (j.content && j.encoding === 'base64') texto = new TextDecoder().decode(deB64(j.content));
    else {   // más de 1 MB: se baja aparte
      const b = await gh(`/repos/${repo()}/git/blobs/${j.sha}`, { accept: 'application/vnd.github.raw+json' });
      if (!b.ok) throw await fallo(b);
      texto = await b.text();
    }
    let estado; try { estado = JSON.parse(texto); } catch (e) { throw error('archivo', 'El archivo de datos en GitHub está dañado. No se cambió nada aquí.'); }
    if (!estado || !estado.colecciones) throw error('archivo', 'El archivo de datos en GitHub no es de esta app. No se cambió nada aquí.');
    return { existe: true, sha: j.sha, etag: r.headers.get('ETag'), estado };
  }

  async function escribirRemoto(estado, sha) {
    const texto = JSON.stringify({ app: 'RESET 2027', version: db.VERSION, actualizado: new Date().toISOString(), desde: dispositivo,
      ajustes: estado.ajustes, mascota: estado.mascota || null, creado: estado.creado || null, colecciones: estado.colecciones });
    const cuerpo = { message: 'Cambios desde ' + dispositivo, content: aB64(new TextEncoder().encode(texto)) };
    if (sha) cuerpo.sha = sha;
    const r = await gh(ruta(ARCHIVO), { metodo: 'PUT', cuerpo });
    if (r.status === 409 || r.status === 422) return { conflicto: true };   // otro aparato guardó primero
    if (!r.ok) throw await fallo(r);
    return { sha: (await r.json()).content.sha };
  }

  /* ---------- Huellas y unión de cambios ---------- */
  const hash = s => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); } return (x >>> 0).toString(36) + '.' + s.length.toString(36); };
  function huellas(e) {
    const cols = {}, aj = {};
    db.COLECCIONES.forEach(k => { const o = {}; ((e && e.colecciones && e.colecciones[k]) || []).forEach(r => { if (r && r.id) o[r.id] = hash(JSON.stringify(r)); }); cols[k] = o; });
    Object.keys((e && e.ajustes) || {}).forEach(k => { if (e.ajustes[k] !== undefined) aj[k] = hash(JSON.stringify(e.ajustes[k])); });
    return { cols, aj, masc: hash(JSON.stringify((e && e.mascota) || null)) };
  }
  const mismo = (a, b) => {
    const igualesObj = (x, y) => { const kx = Object.keys(x || {}), ky = Object.keys(y || {}); return kx.length === ky.length && kx.every(k => x[k] === y[k]); };
    return !!a && !!b && a.masc === b.masc && igualesObj(a.aj, b.aj) && db.COLECCIONES.every(k => igualesObj(a.cols[k], b.cols[k]));
  };

  /** Une lo de aquí (L) con lo de GitHub (G) sabiendo cómo estaban la última vez que coincidieron (B). */
  function unir(L, G, B) {
    const hL = huellas(L), hG = huellas(G);
    const res = { version: db.VERSION, colecciones: {}, ajustes: {}, mascota: null, creado: G.creado || L.creado || new Date().toISOString() };
    const elige = (l, g, el, eg, eb, masNuevoG) => {
      const cl = el !== eb, cg = eg !== eb;
      if (!cl) return g;
      if (!cg) return l;
      if (l !== undefined && g !== undefined) return masNuevoG() ? g : l;
      return l !== undefined ? l : g;   // borrado en un lado y cambiado en el otro: se conserva
    };
    db.COLECCIONES.forEach(k => {
      const ll = (L.colecciones && L.colecciones[k]) || [], gl = (G.colecciones && G.colecciones[k]) || [];
      const lm = new Map(ll.filter(r => r && r.id).map(r => [r.id, r])), gm = new Map(gl.filter(r => r && r.id).map(r => [r.id, r]));
      const b = (B && B.cols[k]) || {}, vistos = new Set(), out = [];
      const tomar = id => {
        if (vistos.has(id)) return; vistos.add(id);
        const l = lm.get(id), g = gm.get(id);
        const x = elige(l, g, hL.cols[k][id], hG.cols[k][id], b[id], () => String((g && g.actualizado) || '') > String((l && l.actualizado) || ''));
        if (x) out.push(x);
      };
      ll.forEach(r => r && r.id && tomar(r.id));
      gl.forEach(r => r && r.id && tomar(r.id));
      res.colecciones[k] = out;
    });
    const la = L.ajustes || {}, ga = G.ajustes || {}, ba = (B && B.aj) || {};
    // Ajustes y mascota: si cambiaron en los dos lados gana este aparato; la primera vez (sin base), gana GitHub
    // (así los valores vacíos de un aparato nuevo no reemplazan tu nombre, tu PIN, etc.).
    const ganaG = () => !B;
    new Set([...Object.keys(ga), ...Object.keys(la)]).forEach(k => {
      const v = elige(la[k], ga[k], hL.aj[k], hG.aj[k], ba[k], ganaG);
      if (v !== undefined) res.ajustes[k] = v;
    });
    const m = elige(L.mascota || undefined, G.mascota || undefined, hL.masc, hG.masc, B ? B.masc : undefined, ganaG);
    res.mascota = m === undefined ? null : m;
    return res;
  }

  const copia = e => JSON.parse(JSON.stringify({ version: e.version, colecciones: e.colecciones, ajustes: e.ajustes, mascota: e.mascota || null, creado: e.creado }));

  function pedirRefresco() {
    if (!R.app || !R.app.refrescar) return;
    const ocupado = () => document.body.classList.contains('con-modal') || !!(R.app.ocupado && R.app.ocupado()) || !!R.app.ocupadoTablero
      || !!(document.activeElement && document.activeElement.matches && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable="true"]'));
    if (ocupado()) {   // no interrumpir un formulario abierto ni lo que se está escribiendo
      if (!refrescoPendiente) { refrescoPendiente = true; const t = setInterval(() => { if (!ocupado()) { clearInterval(t); refrescoPendiente = false; R.app.refrescar(); } }, 1500); }
      return;
    }
    R.app.refrescar();
  }

  /* ---------- Sincronizar: traer, unir y enviar ---------- */
  async function sincronizar() {
    if (!nube.conectado()) return;
    if (enCurso) { otraVez = true; return; }
    enCurso = true;
    let vueltas = 0;
    try {
      do {
        otraVez = false;
        if (++vueltas > 5) throw error('conflicto', 'Otro aparato está guardando al mismo tiempo.');
        const s = leerSync();
        const B = s.base || null;
        const rem = await leerRemoto(s.sha && B ? s.etag : null);
        const hAqui = huellas(db.estado);
        let sha = null, hG = null, cambioAqui = false;

        if (rem.igual || (rem.existe && rem.sha === s.sha && B)) {
          sha = s.sha; hG = B;                                   // GitHub sigue como la última vez
        } else if (!rem.existe) {
          if (B) {                                                // el archivo se borró desde otro aparato
            const vacio = { colecciones: {}, ajustes: {}, mascota: null };
            const u = unir(db.estado, vacio, B);
            if (!mismo(huellas(u), hAqui)) { db.reemplazarEstado(u); cambioAqui = true; }
          }
        } else {
          sha = rem.sha; hG = huellas(rem.estado);
          ponerEstado('subiendo');
          const u = unir(db.estado, rem.estado, B);
          if (!mismo(huellas(u), hAqui)) { db.reemplazarEstado(u); cambioAqui = true; }
        }

        const enviar = copia(db.estado), hEnviar = huellas(enviar);
        let etag = rem.igual ? s.etag : (rem.etag || null);
        if (!mismo(hEnviar, hG)) {
          ponerEstado('subiendo');
          const w = await escribirRemoto(enviar, sha);
          if (w.conflicto) { guardarSync({ etag: null }); otraVez = true; continue; }
          sha = w.sha; etag = null;
        }
        guardarSync({ sha, etag, base: hEnviar, pendiente: !!temporizador || !mismo(huellas(db.estado), hEnviar) });
        if (cambioAqui) pedirRefresco();
        if (!mismo(huellas(db.estado), hEnviar)) otraVez = true;  // se escribió algo mientras tanto
      } while (otraVez);
      nube.listo = true;
      ponerEstado('activa');
    } catch (err) {
      console.error('Sincronización con GitHub:', err);
      ponerEstado('error', err && err.mensaje ? err : error('otro', 'No se pudo sincronizar.'));
      if (err && err.codigo !== 'clave' && err.codigo !== 'permiso' && err.codigo !== 'archivo') { clearTimeout(reintento); reintento = setTimeout(sincronizar, err.codigo === 'limite' ? 300000 : 30000); }
    } finally { enCurso = false; }
  }
  nube.sincronizarYa = () => { clearTimeout(temporizador); temporizador = null; return sincronizar(); };

  /** Llamado por la capa de datos después de cada guardado local. */
  nube.alGuardar = () => {
    if (!nube.conectado()) return;
    guardarSync({ pendiente: true });
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { temporizador = null; sincronizar(); }, 2500);
  };
  nube.enviarYa = nube.sincronizarYa;

  /* ---------- Conectar este aparato (la persona pega su clave) ---------- */
  const reales = e => db.COLECCIONES.some(k => k !== 'fotosNube' && ((e.colecciones && e.colecciones[k]) || []).some(r => r && !r.ejemplo));

  function elegirUnion() {
    return new Promise(res => {
      let listo = false;
      R.ui.modal({
        titulo: 'Ya hay datos en los dos lados', ancho: 'estrecho',
        html: `<p class="texto-confirmar">Este aparato tiene datos y tu depósito de GitHub también. ¿Qué hago?</p>
          <ul class="texto-legal"><li><b>Unirlos</b>: se juntan los de aquí con los de GitHub; si un mismo registro está en los dos, queda el que se guardó de último.</li>
          <li><b>Usar solo los de GitHub</b>: lo de este aparato se reemplaza por lo que hay en GitHub.</li></ul>`,
        botones: `<button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-sec" data-acc="github">Usar solo los de GitHub</button><button type="button" class="btn btn-primario" data-acc="unir">Unirlos</button>`,
        acciones: { unir: (b, e, m) => { listo = true; m.cerrar(); res('unir'); }, github: (b, e, m) => { listo = true; m.cerrar(); res('github'); } },
        alCerrar: () => { if (!listo) res(null); }
      });
    });
  }

  /** Devuelve '' si quedó conectado, o el motivo si no. */
  nube.conectar = async (token) => {
    token = String(token || '').trim();
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) return 'Eso no parece una clave de GitHub. Debe empezar con «github_pat_».';
    const anterior = cfg();
    localStorage.setItem(CFG, JSON.stringify({ token, repo: REPO }));
    const deshacer = m => { if (anterior.token) localStorage.setItem(CFG, JSON.stringify(anterior)); else localStorage.removeItem(CFG); return m; };
    try {
      ponerEstado('conectando');
      const d = await gh(`/repos/${REPO}`);
      if (!d.ok) { ponerEstado(anterior.token ? 'error' : 'local'); return deshacer('La clave no tiene acceso al depósito ' + REPO + '. Revisa que la creaste para ese depósito.'); }
      const info = await d.json();
      if (!info.private) { ponerEstado('local'); return deshacer('El depósito ' + REPO + ' es público. Por tu privacidad, solo se sincroniza con un depósito privado.'); }
      const rem = await leerRemoto(null);
      if (rem.existe && !reales(rem.estado)) {
        // En GitHub solo hay una app en blanco: se toma como base para que ganen tus datos y ajustes de aquí.
        guardarSync({ sha: rem.sha, etag: rem.etag, base: huellas(rem.estado), pendiente: true });
      } else if (rem.existe) {
        let modo = 'github';
        if (reales(db.estado)) { modo = await elegirUnion(); if (!modo) { ponerEstado(anterior.token ? 'error' : 'local'); return deshacer('Conexión cancelada: no se cambió nada.'); } }
        const nuevo = modo === 'unir' ? unir(db.estado, rem.estado, null) : rem.estado;
        db.reemplazarEstado(nuevo);
        guardarSync({ sha: rem.sha, etag: rem.etag, base: huellas(rem.estado), pendiente: false });
        pedirRefresco();
      } else {
        guardarSync({ sha: null, etag: null, base: null, pendiente: true });
      }
      await sincronizar();
      if (nube.estado === 'error') return nube.error.mensaje;
      iniciarSondeo();
      subirFotos();
      return '';
    } catch (err) {
      ponerEstado('local');
      return deshacer((err && err.mensaje) || 'No se pudo conectar con GitHub.');
    }
  };

  /** Quita la clave de este aparato. Los datos de aquí y los de GitHub no se tocan. */
  nube.desconectar = () => {
    localStorage.removeItem(CFG); localStorage.removeItem(SYNC);
    clearTimeout(temporizador); clearTimeout(reintento); clearInterval(sondeo);
    nube.listo = false; ponerEstado('local');
  };

  /** Borra todo lo guardado en GitHub (para «Borrar todos mis datos»). El historial del depósito sí queda. */
  nube.borrarTodo = async () => {
    if (!nube.conectado()) return;
    try {
      const f = await gh(ruta('fotos'));
      if (f.ok) for (const x of await f.json()) await gh(ruta(x.path), { metodo: 'DELETE', cuerpo: { message: 'Borrar foto', sha: x.sha } });
      const r = await gh(ruta(ARCHIVO));
      if (r.ok) { const j = await r.json(); await gh(ruta(ARCHIVO), { metodo: 'DELETE', cuerpo: { message: 'Borrar todos los datos', sha: j.sha } }); }
    } catch (e) { console.error('Sincronización con GitHub:', e); }
    localStorage.removeItem(SYNC);
  };

  /* ---------- Fotos ---------- */
  let subiendoFotos = false, otraVezFotos = false, tempFotos = null;
  const bajando = new Map();
  const rutaFoto = id => 'fotos/' + String(id).replace(/[^A-Za-z0-9_\-.]/g, '_');
  const enGithub = id => { const r = db.obtener('fotosNube', id); return r && /^gh:/.test(r.asset || '') ? r.asset.slice(3) : null; };
  function fotosUsadas() {
    const usadas = new Set();
    db.lista('suenos').forEach(s => { if (s.imagenId) usadas.add(s.imagenId); });
    db.lista('actividades').forEach(a => (a.fotos || []).forEach(f => usadas.add(f)));
    return usadas;
  }
  const avisarFotos = () => { if (R.app && R.app.clave === 'ajustes' && R.app.refrescar) R.app.refrescar(); };

  nube.fotos = { enviando: false, error: '', enviadas: 0 };
  nube.fotosNuevas = () => { if (!nube.conectado()) return; clearTimeout(tempFotos); tempFotos = setTimeout(subirFotos, 2000); };
  nube.fotosPendientes = async () => {
    const usadas = fotosUsadas(), locales = new Set(await R.img.clavesLocales());
    let enCuenta = 0, soloAqui = 0, enOtro = 0;
    usadas.forEach(k => { if (enGithub(k)) enCuenta++; else if (locales.has(k)) soloAqui++; else enOtro++; });
    return { total: usadas.size, enCuenta, soloAqui, enOtro };
  };
  nube.enviarFotosYa = async () => { await subirFotos(true); return nube.fotos; };

  async function subirFotos(aMano) {
    if (!nube.conectado()) return;
    if (subiendoFotos) { otraVezFotos = true; return; }
    subiendoFotos = true; nube.fotos.enviando = true; nube.fotos.error = ''; avisarFotos();
    let n = 0, fallos = 0, ultimo = '';
    try {
      do {
        otraVezFotos = false;
        const usadas = fotosUsadas();
        const faltan = (await R.img.clavesLocales()).filter(k => usadas.has(k) && !enGithub(k));
        for (const k of faltan) {
          const b = await R.img.obtenerLocal(k); if (!b || !b.size) continue;
          const p = rutaFoto(k);
          try {
            const r = await gh(ruta(p), { metodo: 'PUT', cuerpo: { message: 'Foto', content: aB64(new Uint8Array(await b.arrayBuffer())) } });
            if (!r.ok && r.status !== 422) throw await fallo(r);   // 422: ya estaba subida
          } catch (err) { fallos++; ultimo = (err && err.mensaje) || 'error desconocido'; if (err && (err.codigo === 'red' || err.codigo === 'clave')) break; continue; }
          const tipo = /^image\//.test(b.type) ? b.type : 'image/jpeg';
          if (db.obtener('fotosNube', k)) db.actualizar('fotosNube', k, { asset: 'gh:' + p, tipo }); else db.crear('fotosNube', { id: k, asset: 'gh:' + p, tipo });
          n++; nube.fotos.enviadas++;
        }
      } while (otraVezFotos && !fallos);
      if (n && R.ui) R.ui.toast(`${n} foto(s) enviada(s) a tu GitHub: ya llegan a tus otros aparatos.`, 'ok', 6000);
      if (fallos) { nube.fotos.error = `${fallos} foto(s) no se pudieron enviar (${ultimo})`; if (R.ui) R.ui.toast(`${fallos} foto(s) no se pudieron enviar. Se intenta otra vez más tarde, o desde Ajustes.`, 'error', 8000); }
      else if (aMano && !n && R.ui) R.ui.toast('No hay fotos de este aparato por enviar.', 'ok');
    } finally { subiendoFotos = false; nube.fotos.enviando = false; avisarFotos(); }
  }

  /** Baja una foto subida desde otro aparato (null si no está en GitHub). */
  nube.bajarFoto = id => {
    const p = enGithub(id); if (!p || !nube.conectado()) return Promise.resolve(null);
    if (bajando.has(id)) return bajando.get(id);
    const r = db.obtener('fotosNube', id);
    const pr = gh(ruta(p), { accept: 'application/vnd.github.raw+json' }).then(x => x.ok ? x.arrayBuffer() : null).then(async buf => {
      if (!buf || !buf.byteLength) return null;
      const b = new Blob([buf], { type: (r && r.tipo) || 'image/jpeg' });
      await R.img.guardarCopia(id, b); return b;
    }).catch(() => null).finally(() => bajando.delete(id));
    bajando.set(id, pr);
    return pr;
  };

  /** Fotos perdidas: las usa algún sueño o actividad, pero no están en este aparato ni en GitHub
      (por ejemplo, las que quedaron solo en la versión de Claude de otro aparato).
      Con aplicar=false solo cuenta. Sueño sin nada escrito → se borra la tarjeta; con texto → se quita solo la foto;
      actividad → se quita la foto de su lista. Nada que esté en GitHub se toca. */
  nube.fotosPerdidas = async (aplicar) => {
    const locales = new Set(await R.img.clavesLocales());
    const perdida = id => id && !locales.has(id) && !enGithub(id);
    const vacio = s => !String(s.titulo || '').trim() && !String(s.frase || '').trim() && !String(s.descripcion || '').trim();
    const r = { tarjetasBorradas: 0, fotosQuitadas: 0, actividades: 0 };
    db.lista('suenos').filter(s => perdida(s.imagenId)).forEach(s => { if (vacio(s)) r.tarjetasBorradas++; else r.fotosQuitadas++; });
    db.lista('actividades').forEach(a => { const n = (a.fotos || []).filter(perdida).length; if (n) { r.actividades++; r.fotosQuitadas += n; } });
    if (!aplicar) return r;
    const ids = new Set();
    db.lista('suenos').filter(s => perdida(s.imagenId)).forEach(s => { ids.add(s.imagenId); if (vacio(s)) db.eliminar('suenos', s.id); else db.actualizar('suenos', s.id, { imagenId: null }); });
    db.lista('actividades').forEach(a => { const f = a.fotos || []; if (f.some(perdida)) { f.filter(perdida).forEach(x => ids.add(x)); db.actualizar('actividades', a.id, { fotos: f.filter(x => !perdida(x)) }); } });
    ids.forEach(id => { if (db.obtener('fotosNube', id)) db.eliminar('fotosNube', id); });
    return r;
  };

  /** Al eliminar una foto a propósito: también se borra de GitHub. */
  nube.borrarFoto = async id => {
    const p = enGithub(id); if (!p) return;
    db.eliminar('fotosNube', id);
    try {
      const r = await gh(ruta(p));
      if (r.ok) { const j = await r.json(); await gh(ruta(p), { metodo: 'DELETE', cuerpo: { message: 'Borrar foto', sha: j.sha } }); }
    } catch (e) { console.error('Fotos:', e); }
  };

  /* ---------- Arranque ---------- */
  function iniciarSondeo() {
    clearInterval(sondeo);
    sondeo = setInterval(() => { if (!document.hidden && !enCurso && !temporizador) sincronizar(); }, 60000);   // trae los cambios de otros aparatos
  }
  nube.iniciar = () => {
    document.addEventListener('visibilitychange', () => {
      if (!nube.conectado()) return;
      if (document.hidden) { if (temporizador) nube.sincronizarYa(); return; }
      sincronizar(); subirFotos();
    });
    window.addEventListener('online', () => { if (nube.conectado()) sincronizar(); });
    if (!nube.conectado()) return;
    sincronizar().then(() => { iniciarSondeo(); subirFotos(); });
  };
})();
