/* ==========================================================================
   Mi Biblia · texto bíblico cargado por la usuaria en cada aparato.
   - La app no trae ni genera texto bíblico: solo lee el archivo que se carga
     (hoy, la Reina-Valera 1909, de dominio público, desde OneDrive).
   - Se guarda en IndexedDB de este navegador (base aparte «reset2027-biblia»).
     No va en los respaldos ni se sincroniza: se vuelve a cargar el archivo.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u;
  const NOMBRE_BD = 'reset2027-biblia', META = 'reset2027.biblia.meta', POS = 'reset2027.biblia.pos';
  const B = R.biblia = {};
  const cache = {};   // libros ya leídos en esta sesión

  /* Otros nombres con que se escribe un libro (además de su nombre). */
  const ALIAS = { PSA: ['salmo', 'sal'], SOL: ['cantar de los cantares', 'cantico de los canticos', 'cantar'], PRO: ['prov'], ECC: ['eclesiastes', 'ecl'],
    REV: ['apocalipsis de juan', 'apoc', 'ap'], ACT: ['hechos de los apostoles'], GEN: ['gen'], EXO: ['ex'], MAT: ['mt'], MAR: ['mr', 'mc'], LUK: ['lc'], JOH: ['jn'], PHI: ['fil'] };

  function bd() {
    return new Promise((ok, mal) => {
      const r = indexedDB.open(NOMBRE_BD, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('libros', { keyPath: 'c' }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
    });
  }
  function tx(modo, fn) {
    return bd().then(db => new Promise((ok, mal) => {
      const t = db.transaction('libros', modo); const s = t.objectStore('libros'); const res = fn(s);
      t.oncomplete = () => { db.close(); ok(res && res.result !== undefined ? res.result : res); };
      t.onerror = () => { db.close(); mal(t.error); }; t.onabort = () => { db.close(); mal(t.error || new Error('Se canceló al guardar.')); };
    }));
  }

  /** Datos breves de la Biblia cargada en este aparato (o null). */
  B.meta = () => { try { return JSON.parse(localStorage.getItem(META)) || null; } catch (e) { return null; } };
  B.cargada = () => !!B.meta();
  B.libro = c => (B.meta() || { libros: [] }).libros.find(l => l.c === c) || null;

  /* Copia de la Reina-Valera 1909 guardada como archivo del link en tu cuenta de Claude (solo se lee). */
  const EN_CUENTA = '/_blob/2e0999563b4867319d61e286eff6475a';

  /** Descarga la Biblia guardada en tu cuenta (funciona al abrir la app desde su link de claude.ai). */
  B.desdeCuenta = async () => {
    let r; try { r = await fetch(EN_CUENTA); } catch (e) { r = null; }
    if (!r || !r.ok) throw new Error('No se pudo traer desde tu cuenta. Esto funciona al abrir la app desde su link de claude.ai, con internet. También puedes usar «Elegir el archivo».');
    let d; try { d = await r.json(); } catch (e) { throw new Error('La Biblia de tu cuenta no se pudo leer. Intenta de nuevo.'); }
    return guardar(d);
  };
  /** Lee el archivo elegido, lo revisa y lo guarda en este aparato. */
  B.cargarArchivo = async archivo => {
    if (!archivo) throw new Error('No se eligió ningún archivo.');
    let d; try { d = JSON.parse(await archivo.text()); } catch (e) { throw new Error('El archivo no se pudo leer. Elige «Biblia Reina-Valera 1909» de tu OneDrive.'); }
    return guardar(d);
  };
  async function guardar(d) {
    if (!d || d.formato !== 'reset2027-biblia' || !Array.isArray(d.libros) || !d.libros.length) throw new Error('Este archivo no es una Biblia preparada para la app.');
    for (const l of d.libros) if (!l.c || !l.n || !Array.isArray(l.caps) || !l.caps.length || l.caps.some(v => !Array.isArray(v) || !v.length)) throw new Error('El archivo está incompleto (' + (l.n || l.c || 'un libro') + ').');
    await tx('readwrite', s => { s.clear(); d.libros.forEach(l => s.put({ c: l.c, n: l.n, caps: l.caps })); });
    const meta = { nombre: d.nombre || 'Biblia', sigla: d.sigla || '', licencia: d.licencia || '', fuente: d.fuente || '', cargada: u.hoy(),
      libros: d.libros.map(l => ({ c: l.c, n: l.n, nc: l.caps.length })), versiculos: d.libros.reduce((s, l) => s + l.caps.reduce((a, v) => a + v.length, 0), 0) };
    localStorage.setItem(META, JSON.stringify(meta)); Object.keys(cache).forEach(k => delete cache[k]);
    return meta;
  }
  B.quitar = async () => { await tx('readwrite', s => s.clear()); localStorage.removeItem(META); Object.keys(cache).forEach(k => delete cache[k]); };

  /** Versículos de un capítulo (lista de textos) o null si no existe. */
  B.capitulo = async (c, cap) => {
    if (!cache[c]) cache[c] = await tx('readonly', s => s.get(c));
    const l = cache[c]; return l && l.caps[cap - 1] ? l.caps[cap - 1] : null;
  };

  /** Última posición de lectura en este aparato. */
  B.pos = () => { try { const p = JSON.parse(localStorage.getItem(POS)); if (p && B.libro(p.c)) return p; } catch (e) { /* nada */ } const m = B.meta(); return m ? { c: m.libros[0].c, cap: 1 } : null; };
  B.irA = (c, cap) => { const l = B.libro(c); if (!l) return; localStorage.setItem(POS, JSON.stringify({ c, cap: Math.max(1, Math.min(l.nc, cap || 1)) })); };

  /** Carga todos los libros en memoria (para buscar). */
  B.todos = async () => {
    const m = B.meta(); if (!m) return [];
    if (m.libros.some(l => !cache[l.c])) { const lista = await tx('readonly', s => s.getAll()); (lista || []).forEach(l => { cache[l.c] = l; }); }
    return m.libros.map(l => cache[l.c]).filter(Boolean);
  };
  /** Busca palabras (todas deben estar en el versículo, sin importar tildes). ambito: 'todo', 'at', 'nt' o el código de un libro. */
  B.buscar = async (q, ambito = 'todo', max = 150) => {
    const pal = u.normal(q).split(/[^a-z0-9ñ]+/).filter(p => p.length >= 2); if (!pal.length) return { total: 0, res: [] };
    const libros = await B.todos(); const res = []; let total = 0;
    libros.forEach((l, i) => {
      if (ambito === 'at' && i >= 39) return; if (ambito === 'nt' && i < 39) return; if (ambito !== 'todo' && ambito !== 'at' && ambito !== 'nt' && l.c !== ambito) return;
      l.caps.forEach((vs, ci) => vs.forEach((t, vi) => { const n = ' ' + u.normal(t).replace(/[^a-z0-9ñ]+/g, ' '); if (pal.every(p => n.includes(' ' + p))) { total++; if (res.length < max) res.push({ c: l.c, n: l.n, cap: ci + 1, v: vi + 1, t }); } }));
    });
    return { total, res, pal };
  };
  /** Texto de una cita ya interpretada: { ref, texto } (null si no existe). */
  B.texto = async ci => {
    const vs = await B.capitulo(ci.c, ci.cap); if (!vs) return null;
    if (!ci.v1) return null;
    const v2 = Math.min(ci.v2 || ci.v1, vs.length); if (ci.v1 > vs.length || v2 < ci.v1) return null;
    const m = B.meta() || {};
    return { ref: ci.n + ' ' + ci.cap + ':' + ci.v1 + (v2 > ci.v1 ? '-' + v2 : '') + (m.sigla ? ' (' + m.sigla + ')' : ''), texto: vs.slice(ci.v1 - 1, v2).join(' ') };
  };
  /** Marca las palabras buscadas dentro de un texto (ya escapado aquí). */
  B.resaltar = (t, pal) => {
    const chars = Array.from(t); const norm = chars.map(ch => { const x = u.normal(ch); return x.length === 1 ? x : ch.toLowerCase(); }).join('');
    const marca = new Array(chars.length).fill(false);
    const inicio = i => i === 0 || !/[a-z0-9ñ]/.test(norm[i - 1]);
    (pal || []).forEach(p => { let i = norm.indexOf(p); while (i >= 0) { if (inicio(i)) for (let k = i; k < i + p.length; k++) marca[k] = true; i = norm.indexOf(p, i + 1); } });
    let out = '', dentro = false;
    chars.forEach((ch, i) => { if (marca[i] && !dentro) { out += '<mark>'; dentro = true; } if (!marca[i] && dentro) { out += '</mark>'; dentro = false; } out += u.esc(ch); });
    return out + (dentro ? '</mark>' : '');
  };

  /** Interpreta «Proverbios 7», «1 Corintios 13:4-7», «Salmo 23». Devuelve { c, n, cap, v1, v2 } o null. */
  B.cita = texto => {
    const m = B.meta(); if (!m) return null;
    const t = u.normal(texto).replace(/\s+/g, ' ').trim();
    const x = t.match(/^((?:[1-3]\s?)?[a-zñ. ]+?)\.?\s*(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*-\s*(\d+))?)?$/); if (!x) return null;
    const nombre = x[1].replace(/\./g, '').replace(/^([1-3])\s?/, '$1 ').trim();
    const l = m.libros.find(b => u.normal(b.n) === nombre) || m.libros.find(b => (ALIAS[b.c] || []).includes(nombre))
      || (nombre.length >= 3 ? m.libros.find(b => u.normal(b.n).startsWith(nombre)) : null);
    if (!l) return null; const cap = +x[2]; if (cap < 1 || cap > l.nc) return null;
    return { c: l.c, n: l.n, cap, v1: x[3] ? +x[3] : null, v2: x[4] ? +x[4] : null };
  };
})();
