/* ==========================================================================
   RESET 2027 · Utilidades generales (fechas, formatos, texto, descargas)
   Todo el código usa un único espacio de nombres global: window.R
   (scripts clásicos para que funcione abriendo index.html con doble clic).
   ========================================================================== */
'use strict';
window.R = window.R || {};
R.mod = R.mod || {}; // módulos de pantalla (cada archivo de js/modulos agrega el suyo)

(function () {
  const pad = n => String(n).padStart(2, '0');
  const u = R.u = {};

  u.id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------- Fechas (siempre en hora local, formato AAAA-MM-DD) ---------- */
  u.iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  u.hoy = () => u.iso(new Date());
  u.fecha = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  u.sumarDias = (iso, n) => { const d = u.fecha(iso); d.setDate(d.getDate() + n); return u.iso(d); };
  u.sumarMeses = (iso, n) => {
    const d = u.fecha(iso); const dia = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dia, ult)); return u.iso(d);
  };
  u.diasEntre = (a, b) => Math.round((u.fecha(b) - u.fecha(a)) / 864e5);
  u.lunes = iso => { const d = u.fecha(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return u.iso(d); };
  u.mes = iso => String(iso).slice(0, 7);
  u.inicioMes = iso => u.mes(iso) + '-01';
  u.finMes = iso => { const d = u.fecha(u.inicioMes(iso)); return u.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
  u.diaSemana = iso => u.fecha(iso).getDay();
  u.rango = (desde, hasta) => { const out = []; let d = desde; while (d <= hasta) { out.push(d); d = u.sumarDias(d, 1); } return out; };

  u.DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  u.DIAS_C = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  u.MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  u.MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  u.cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

  u.fmtFecha = (iso, modo = 'media') => {
    if (!iso) return '';
    const d = u.fecha(iso);
    if (modo === 'larga') return `${u.cap(u.DIAS[d.getDay()])}, ${d.getDate()} de ${u.MESES[d.getMonth()]} de ${d.getFullYear()}`;
    if (modo === 'dia') return `${u.cap(u.DIAS[d.getDay()])} ${d.getDate()} de ${u.MESES[d.getMonth()]}`;
    if (modo === 'corta') return `${d.getDate()} ${u.MESES_C[d.getMonth()]}`;
    return `${d.getDate()} ${u.MESES_C[d.getMonth()]} ${d.getFullYear()}`;
  };
  u.fmtMes = m => { const [y, mm] = String(m).split('-').map(Number); return `${u.cap(u.MESES[mm - 1])} ${y}`; };
  u.fmtHora = hm => {
    if (!hm) return '';
    const [h, m] = hm.split(':').map(Number);
    const ap = h >= 12 ? 'p. m.' : 'a. m.'; const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${pad(m)} ${ap}`;
  };
  u.ahoraHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  u.minutos = hm => { if (!hm) return null; const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
  u.relativo = iso => {
    const n = u.diasEntre(u.hoy(), iso);
    if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === -1) return 'ayer';
    if (n > 1 && n < 7) return `en ${n} días`; if (n < -1 && n > -30) return `hace ${-n} días`;
    return u.fmtFecha(iso);
  };

  /* ---------- Números y dinero ---------- */
  u.r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  u.mon = (n, dec = 2) => 'RD$ ' + (Number(n) || 0).toLocaleString('es-DO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  u.num = (n, dec = 0) => (Number(n) || 0).toLocaleString('es-DO', { minimumFractionDigits: 0, maximumFractionDigits: dec });
  u.pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0;
  u.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  u.suma = (arr, fn = x => x) => u.r2(arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0));

  /* ---------- Texto ---------- */
  u.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  u.normal = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  u.recorte = (s, n = 120) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  u.parrafos = s => u.esc(s).replace(/\n/g, '<br>');
  u.contiene = (texto, q) => u.normal(texto).includes(u.normal(q));

  /* ---------- Varios ---------- */
  u.debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  u.agrupar = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {});
  u.copia = o => JSON.parse(JSON.stringify(o));

  /** Descarga un archivo generado en el navegador. */
  u.descargar = async (nombre, contenido, mime = 'text/plain;charset=utf-8') => {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: mime });
    // Abierta desde su link de Claude: la página no puede descargar sola; se pide permiso a Claude.
    if (window.claude && typeof window.claude.use === 'function') {
      let d = null; try { d = await window.claude.use('downloads'); } catch (e) { d = null; }
      if (d) {
        try { await d.save({ filename: nombre.replace(/\.doc$/, '.html'), data: blob }); }
        catch (err) { if (err && err.code !== 'declined' && R.ui) R.ui.toast('No se pudo descargar el archivo aquí. Ábrelo desde la versión de tu computadora para descargarlo.', 'error', 7000); }
        return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };

  /** Convierte filas a CSV (con BOM para que Excel lea bien las tildes). */
  u.csv = (filas, columnas) => {
    const celda = v => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const cab = columnas.map(c => celda(c.l)).join(',');
    const cuerpo = filas.map(f => columnas.map(c => celda(typeof c.v === 'function' ? c.v(f) : f[c.k])).join(',')).join('\n');
    return '\ufeff' + cab + '\n' + cuerpo;
  };

  /* ---------- Categorías de vida (agenda, tareas, metas) con su color ---------- */
  R.CATEGORIAS = {
    'Personal': '#8E6FB8', 'Espiritual': '#C2A27A', 'Salud': '#7E9C86', 'HumanConnect': '#7A2E3A',
    'Marca personal': '#C98B9A', 'UGC': '#B7798A', 'Educación': '#5E7FA3', 'Finanzas': '#A9782A',
    'Matrimonio y familia': '#9E3F4A', 'Social': '#6F9A9A', 'Ocio': '#9A8F82'
  };
  R.catOpciones = () => Object.keys(R.CATEGORIAS).map(c => [c, c]);
  R.catColor = c => R.CATEGORIAS[c] || '#7A2E3A';

  u.leerArchivoTexto = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); });
})();
