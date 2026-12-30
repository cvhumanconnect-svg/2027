/* ==========================================================================
   RESET 2027 · Interfaz común
   Íconos de línea, ventanas, confirmaciones, avisos, formularios,
   gráficos SVG sin librerías y tablas de registros reutilizables.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u;
  const ui = R.ui = {};

  /* ---------- Íconos (trazo fino, 24×24) ---------- */
  const P = {
    microfono: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    agenda: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
    tareas: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1.3 1.3L7.2 5"/><path d="m3.5 12 1.3 1.3L7.2 11"/><path d="m3.5 18 1.3 1.3L7.2 17"/>',
    suenos: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    metas: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    mascota: '<circle cx="6.5" cy="10" r="1.8"/><circle cx="10" cy="5.8" r="1.8"/><circle cx="14.5" cy="5.8" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M8 16.5c0-2.4 1.9-4.5 4.2-4.5s4.3 2.1 4.3 4.5c0 1.6-1.2 2.6-2.6 2.6-.9 0-1.2-.5-1.7-.5s-.9.5-1.8.5C9.1 19.1 8 18 8 16.5Z"/>',
    recompensas: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8C10.5 4.5 7 4 7 6.2S10 8 12 8c2 0 5 .4 5-1.8S13.5 4.5 12 8"/>',
    devocional: '<path d="M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2Z"/><path d="M12 6.5v14"/>',
    journal: '<path d="M20 4c-6.5 0-11.5 4.2-13.3 10.2L5 20l5.8-1.7C16.8 16.5 20 11 20 4Z"/><path d="M5 20 13 12"/>',
    finanzas: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18v3"/><rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M16 14h2"/>',
    salud: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    habitos: '<path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.5"/><path d="M4 20v-4.5h4.5"/>',
    actividades: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    carpeta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    humanconnect: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    revisiones: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10.5h6M9 14.5h4"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    mas: '<path d="M12 5v14M5 12h14"/>',
    editar: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    borrar: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    cerrar: '<path d="M6 6l12 12M18 6 6 18"/>',
    izq: '<path d="m15 5-7 7 7 7"/>',
    der: '<path d="m9 5 7 7-7 7"/>',
    abajo: '<path d="m5 9 7 7 7-7"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lugar: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    alerta: '<path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    descargar: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 20h16"/>',
    subir: '<path d="M12 16V5m0 0-4 4m4-4 4 4M4 20h16"/>',
    estrella: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z"/>',
    candado: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    nube: '<path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7 18Z"/>',
    corazon: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
    flecha: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    bloqueo: '<circle cx="12" cy="12" r="9"/><path d="m5.8 5.8 12.4 12.4"/>',
    persona: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    pasos: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    agua: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
    luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    comida: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>',
    grafico: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-7"/>',
    copia: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4V8Z"/><circle cx="12" cy="13" r="3.5"/>',
    camaraMas: '<path d="M3 9h3l2-3h5"/><path d="M21 13v6H3V9"/><circle cx="12" cy="14" r="3"/><path d="M18 3v6M15 6h6"/>',
    texto: '<path d="M5 6h14M12 6v13M9 19h6"/>',
    mover: '<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>',
    puntos: '<circle cx="12" cy="12" r="8.5"/><path d="m12 7.5 1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4L12 7.5Z"/>',
    ojo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    hoja: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14Z"/><path d="M5 19 13 11"/>',
    ubicacion: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/>',
    tarjeta: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
    pausa: '<path d="M9 5v14M15 5v14"/>',
    reprogramar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M9 15h6m-2-2 2 2-2 2"/>'
  };
  ui.ic = (nombre, clase = '') => `<svg class="ic ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nombre] || P.estrella}</svg>`;
  const ic = ui.ic, esc = u.esc;

  /* ---------- Avisos breves ---------- */
  ui.toast = (texto, tipo = 'ok', ms = 3200) => {
    let cont = document.getElementById('avisos');
    if (!cont) { cont = document.createElement('div'); cont.id = 'avisos'; cont.className = 'avisos'; cont.setAttribute('role', 'status'); document.body.appendChild(cont); }
    const t = document.createElement('div'); t.className = 'aviso-flot ' + tipo; t.textContent = texto;
    cont.appendChild(t); setTimeout(() => { t.classList.add('sale'); setTimeout(() => t.remove(), 400); }, ms);
  };
  /** Celebración discreta al ganar puntos. */
  ui.celebrar = (texto) => {
    const c = document.createElement('div'); c.className = 'celebra'; c.innerHTML = `${ic('puntos')}<span>${esc(texto)}</span>`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 2400);
  };

  /* ---------- Ventanas (modales apilables) ---------- */
  const pila = [];
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pila.length) pila[pila.length - 1].cerrar(); });

  ui.modal = ({ titulo, html, ancho = '', botones = '', acciones = {}, alCerrar }) => {
    const capa = document.createElement('div'); capa.className = 'capa';
    capa.innerHTML = `<div class="modal ${ancho}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <header class="modal-cab"><h3>${esc(titulo)}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${ic('cerrar')}</button></header>
      <div class="modal-cuerpo">${html}</div>${botones ? `<footer class="modal-pie">${botones}</footer>` : ''}</div>`;
    const previo = document.activeElement;
    document.body.appendChild(capa); document.body.classList.add('con-modal');
    const m = {
      capa, cuerpo: capa.querySelector('.modal-cuerpo'),
      cerrar() {
        const i = pila.indexOf(m); if (i >= 0) pila.splice(i, 1);
        capa.remove(); if (!pila.length) document.body.classList.remove('con-modal');
        if (alCerrar) alCerrar(); if (previo && previo.focus) try { previo.focus(); } catch (e) { /* nada */ }
      }
    };
    pila.push(m);
    capa.addEventListener('click', async e => {
      if (e.target.closest('[data-cerrar]')) return m.cerrar();
      const b = e.target.closest('[data-acc]');
      if (b && acciones[b.dataset.acc]) { e.preventDefault(); await acciones[b.dataset.acc](b, e, m); }
    });
    setTimeout(() => { const f = capa.querySelector('input:not([type=hidden]):not([type=checkbox]),textarea,select,button.btn-primario'); if (f) f.focus(); }, 30);
    return m;
  };

  ui.confirmar = (texto, { titulo = '¿Estás segura?', si = 'Eliminar', no = 'Cancelar', peligro = true } = {}) => new Promise(res => {
    let decidido = false;
    const m = ui.modal({
      titulo, ancho: 'estrecho',
      html: `<p class="texto-confirmar">${esc(texto)}</p>`,
      botones: `<button type="button" class="btn btn-sec" data-acc="no">${esc(no)}</button><button type="button" class="btn ${peligro ? 'btn-peligro' : 'btn-primario'}" data-acc="si">${esc(si)}</button>`,
      acciones: { si: (b, e, m) => { decidido = true; m.cerrar(); res(true); }, no: (b, e, m) => { decidido = true; m.cerrar(); res(false); } },
      alCerrar: () => { if (!decidido) res(false); }
    });
    setTimeout(() => m.capa.querySelector('[data-acc="no"]').focus(), 40);
  });

  /** Pide un texto corto. Devuelve null si se cancela. */
  ui.pedir = (titulo, { etiqueta = '', valor = '', req = true, area = false, ayuda = '' } = {}) => new Promise(res => {
    let listo = false;
    const campo = area ? `<textarea id="pedir-valor" rows="4" class="campo">${esc(valor)}</textarea>` : `<input id="pedir-valor" class="campo" value="${esc(valor)}">`;
    const mm = ui.modal({
      titulo, ancho: 'estrecho',
      html: `<form id="pedir-form"><label class="etq" for="pedir-valor">${esc(etiqueta)}</label>${campo}${ayuda ? `<p class="ayuda">${esc(ayuda)}</p>` : ''}<p class="error-form" hidden></p></form>`,
      botones: `<button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-primario" data-acc="ok">Guardar</button>`,
      acciones: { ok: (b, e, m) => enviar(m) },
      alCerrar: () => { if (!listo) res(null); }
    });
    const capa = mm.capa;
    function enviar(m) {
      const v = capa.querySelector('#pedir-valor').value.trim();
      if (req && !v) { const er = capa.querySelector('.error-form'); er.textContent = 'Este dato es obligatorio.'; er.hidden = false; return; }
      listo = true; m.cerrar(); res(v);
    }
    capa.querySelector('#pedir-form').addEventListener('submit', e => { e.preventDefault(); enviar(mm); });
  });

  /* ---------- Formularios declarativos ----------
     campo: { k, l, t: text|number|date|time|textarea|select|check|chips|tags|lineas|range|dinero,
              op: [[valor, etiqueta]], req, ph, ayuda, ancho: 'medio'|'tercio'|'completo', min, max, paso, filas } */
  ui.formulario = (campos, v = {}) => `<div class="form-rejilla">${campos.map(c => campoHTML(c, v[c.k])).join('')}</div><p class="error-form" hidden></p>`;

  function campoHTML(c, valor) {
    const id = 'f-' + c.k;
    const req = c.req ? ' <span class="req" aria-hidden="true">*</span>' : '';
    const lab = `<label class="etq" for="${id}">${esc(c.l)}${req}</label>`;
    const ayuda = c.ayuda ? `<p class="ayuda">${esc(c.ayuda)}</p>` : '';
    const ph = c.ph ? ` placeholder="${esc(c.ph)}"` : '';
    const cls = `form-campo ${c.ancho || ''}`;
    if (c.t === 'separador') return `<div class="form-campo completo form-sep"><h4>${esc(c.l)}</h4>${ayuda}</div>`;
    if (c.t === 'textarea') return `<div class="${cls || 'completo'} ${c.ancho ? '' : 'completo'}">${lab}<textarea id="${id}" class="campo" rows="${c.filas || 3}"${ph}>${esc(valor ?? '')}</textarea>${ayuda}</div>`;
    if (c.t === 'select') {
      const ops = (typeof c.op === 'function' ? c.op() : c.op) || [];
      return `<div class="${cls}">${lab}<select id="${id}" class="campo">${ops.map(([val, et]) => `<option value="${esc(val)}" ${String(valor ?? c.def ?? '') === String(val) ? 'selected' : ''}>${esc(et)}</option>`).join('')}</select>${ayuda}</div>`;
    }
    if (c.t === 'check') return `<div class="${cls} campo-check"><label class="interruptor"><input type="checkbox" id="${id}" ${valor ? 'checked' : ''}><span class="interruptor-pista"></span><span>${esc(c.l)}</span></label>${ayuda}</div>`;
    if (c.t === 'chips') {
      const sel = Array.isArray(valor) ? valor : [];
      const ops = (typeof c.op === 'function' ? c.op() : c.op) || [];
      return `<div class="${cls} completo"><span class="etq">${esc(c.l)}</span><div class="chips-sel" id="${id}" role="group" aria-label="${esc(c.l)}">${ops.map(([val, et]) => `<label class="chip-sel"><input type="checkbox" value="${esc(val)}" ${sel.includes(val) ? 'checked' : ''}><span>${esc(et)}</span></label>`).join('')}</div>${ayuda}</div>`;
    }
    if (c.t === 'tags') return `<div class="${cls}">${lab}<input id="${id}" class="campo" value="${esc((valor || []).join(', '))}"${ph || ' placeholder="Separadas por comas"'}>${ayuda}</div>`;
    if (c.t === 'lineas') {
      const txt = (valor || []).map(x => typeof x === 'string' ? x : x.texto).join('\n');
      return `<div class="${cls} completo">${lab}<textarea id="${id}" class="campo" rows="${c.filas || 4}"${ph || ' placeholder="Una por línea"'}>${esc(txt)}</textarea>${ayuda || '<p class="ayuda">Escribe una por línea.</p>'}</div>`;
    }
    if (c.t === 'range') return `<div class="${cls}">${lab}<div class="rango"><input type="range" id="${id}" min="${c.min ?? 0}" max="${c.max ?? 100}" step="${c.paso ?? 1}" value="${esc(valor ?? c.def ?? c.min ?? 0)}" oninput="this.nextElementSibling.textContent=this.value"><output>${esc(valor ?? c.def ?? c.min ?? 0)}</output></div>${ayuda}</div>`;
    const tipo = c.t === 'dinero' ? 'number' : (c.t || 'text');
    const extra = c.t === 'dinero' ? ' step="0.01" min="0" inputmode="decimal"' : (tipo === 'number' ? ` step="${c.paso ?? 'any'}"${c.min !== undefined ? ` min="${c.min}"` : ''}${c.max !== undefined ? ` max="${c.max}"` : ''} inputmode="decimal"` : '');
    return `<div class="${cls}">${lab}<input id="${id}" type="${tipo}" class="campo" value="${esc(valor ?? c.def ?? '')}"${ph}${extra}>${ayuda}</div>`;
  }

  /** Lee y valida un formulario creado con ui.formulario. Devuelve null si hay errores. */
  ui.leerFormulario = (raiz, campos, previo = {}) => {
    const out = {}; const errores = [];
    raiz.querySelectorAll('.campo.invalido').forEach(x => x.classList.remove('invalido'));
    for (const c of campos) {
      if (c.t === 'separador') continue;
      const el = raiz.querySelector('#f-' + c.k); if (!el) continue;
      let v;
      if (c.t === 'check') v = el.checked;
      else if (c.t === 'chips') v = [...el.querySelectorAll('input:checked')].map(i => i.value);
      else if (c.t === 'tags') v = el.value.split(',').map(s => s.trim()).filter(Boolean);
      else if (c.t === 'lineas') {
        const antes = previo[c.k] || [];
        v = el.value.split('\n').map(s => s.trim()).filter(Boolean).map(texto => {
          const ya = antes.find(x => (x.texto || x) === texto);
          return ya && typeof ya === 'object' ? ya : { id: u.id(), texto, hecho: false };
        });
      }
      else if (c.t === 'number' || c.t === 'dinero' || c.t === 'range') v = el.value === '' ? null : Number(el.value);
      else v = el.value.trim();
      const vacio = v === null || v === '' || (Array.isArray(v) && !v.length);
      if (c.req && vacio) { errores.push(`«${c.l}» es obligatorio.`); el.classList.add('invalido'); }
      if ((c.t === 'number' || c.t === 'dinero') && v !== null && isNaN(v)) { errores.push(`«${c.l}» debe ser un número.`); el.classList.add('invalido'); }
      if (c.t === 'dinero' && v !== null && v < 0) { errores.push(`«${c.l}» no puede ser negativo.`); el.classList.add('invalido'); }
      if (c.t === 'dinero' && v !== null) v = u.r2(v);
      out[c.k] = v;
    }
    const er = raiz.querySelector('.error-form');
    if (errores.length) { if (er) { er.innerHTML = errores.map(esc).join('<br>'); er.hidden = false; } return null; }
    if (er) er.hidden = true;
    return out;
  };

  /** Ventana con formulario: guardar(obj) devuelve true o un texto de error. */
  ui.editar = ({ titulo, campos, valores = {}, guardar, eliminar, textoGuardar = 'Guardar', ancho = '', extraHTML = '', alAbrir }) => {
    const m = ui.modal({
      titulo, ancho,
      html: `<form class="form-modal" novalidate>${ui.formulario(campos, valores)}${extraHTML}<button type="submit" hidden></button></form>`,
      botones: `${eliminar ? `<button type="button" class="btn btn-texto peligro" data-acc="eliminar">${ic('borrar')}Eliminar</button>` : ''}<span class="flex1"></span><button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-primario" data-acc="guardar">${esc(textoGuardar)}</button>`,
      acciones: {
        guardar: () => enviar(),
        eliminar: async () => { if (await ui.confirmar('Este registro se eliminará y no se puede recuperar.')) { await eliminar(); m.cerrar(); R.app.refrescar(); } }
      }
    });
    const form = m.capa.querySelector('form');
    async function enviar() {
      const datos = ui.leerFormulario(form, campos, valores); if (!datos) return;
      const r = await guardar(datos, form);
      if (r === true || r === undefined) { m.cerrar(); R.app.refrescar(); }
      else if (typeof r === 'string') { const er = form.querySelector('.error-form'); er.textContent = r; er.hidden = false; }
    }
    form.addEventListener('submit', e => { e.preventDefault(); enviar(); });
    if (alAbrir) alAbrir(m, form);
    return m;
  };

  /* ---------- Piezas visuales ---------- */
  ui.vacio = (texto, boton = '') => `<div class="vacio"><span class="vacio-adorno" aria-hidden="true">${ic('hoja')}</span><p>${esc(texto)}</p>${boton}</div>`;
  ui.barra = (pct, clase = '') => `<div class="progreso ${clase}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${u.clamp(pct, 0, 100)}%"></span></div>`;
  ui.check = (hecho, acc, attrs = '', etiqueta = 'Marcar como hecho') => `<button type="button" class="check ${hecho ? 'hecho' : ''}" data-acc="${acc}" ${attrs} aria-pressed="${hecho ? 'true' : 'false'}" aria-label="${esc(etiqueta)}">${ic('check')}</button>`;
  ui.ejemplo = r => r && r.ejemplo ? '<span class="chip chip-ejemplo" title="Dato de ejemplo: puedes editarlo o eliminarlo">Ejemplo</span>' : '';
  ui.pestanas = (lista, activa, acc) => `<div class="pestanas" role="tablist">${lista.map(([k, l]) => `<button type="button" role="tab" class="pestana ${k === activa ? 'activa' : ''}" aria-selected="${k === activa}" data-acc="${acc}" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
  /** Título editorial: una palabra en cursiva burdeos. Marca la palabra con *así*; si no, se usa la última. */
  ui.tituloEditorial = titulo => {
    const t = String(titulo || '');
    const m = t.match(/^(.*)\*([^*]+)\*(.*)$/);
    if (m) return `${esc(m[1])}<em>${esc(m[2])}</em>${esc(m[3])}`;
    const i = t.trimEnd().lastIndexOf(' ');
    return i < 0 ? `<em>${esc(t)}</em>` : `${esc(t.slice(0, i + 1))}<em>${esc(t.slice(i + 1))}</em>`;
  };
  ui.cabecera = (titulo, sub = '', acciones = '', eyebrow = '') => `<header class="cab-vista"><div class="cab-texto">${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h1>${ui.tituloEditorial(titulo)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="cab-acciones">${acciones}</div></header>`;
  ui.kpi = (etq, valor, sub = '', icono = '') => `<div class="kpi">${icono ? `<span class="kpi-ic">${ic(icono)}</span>` : ''}<div><p class="kpi-etq">${esc(etq)}</p><p class="kpi-val">${valor}</p>${sub ? `<p class="kpi-sub">${sub}</p>` : ''}</div></div>`;
  ui.btn = (texto, acc, { clase = 'btn-sec', icono = '', attrs = '' } = {}) => `<button type="button" class="btn ${clase}" data-acc="${acc}" ${attrs}>${icono ? ic(icono) : ''}${esc(texto)}</button>`;
  ui.btnIc = (icono, acc, etiqueta, attrs = '', clase = '') => `<button type="button" class="icono-btn ${clase}" data-acc="${acc}" ${attrs} aria-label="${esc(etiqueta)}" title="${esc(etiqueta)}">${ic(icono)}</button>`;
  ui.opciones = obj => Object.entries(obj).map(([k, v]) => [k, typeof v === 'string' ? v : v.n]);
  ui.listaOp = arr => arr.map(x => [x, x]);

  /* ---------- Gráficos SVG ---------- */
  const g = R.graf = {};
  g.COLORES = ['#7A2E3A', '#A79B8C', '#5E3A4E', '#B9827F', '#6B7144', '#34332F', '#DDD4C6', '#8E877C'];

  /** Barras agrupadas. series: [{nombre, color, valores}] */
  g.barras = ({ etiquetas, series, alto = 200, formato = v => u.num(v), meta = null, metaEtq = '' }) => {
    const W = 640, H = alto, pi = 44, pd = 10, ps = 14, pb = 28;
    const todos = series.flatMap(s => s.valores).concat(meta ? [meta] : []);
    let max = Math.max(1, ...todos.map(v => Number(v) || 0));
    const paso = escala(max); max = Math.ceil(max / paso) * paso;
    const ancho = (W - pi - pd) / etiquetas.length;
    const bw = Math.min(26, (ancho * 0.7) / series.length);
    const y = v => H - pb - (v / max) * (H - pb - ps);
    let svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de barras">`;
    for (let v = 0; v <= max; v += paso) svg += `<line x1="${pi}" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" class="g-rejilla"/><text x="${pi - 6}" y="${y(v) + 4}" class="g-eje" text-anchor="end">${esc(compacto(v))}</text>`;
    etiquetas.forEach((et, i) => {
      const x0 = pi + i * ancho + (ancho - bw * series.length) / 2;
      series.forEach((s, j) => {
        const v = Number(s.valores[i]) || 0; const yy = y(v);
        svg += `<rect x="${x0 + j * bw}" y="${yy}" width="${bw - 3}" height="${Math.max(0, H - pb - yy)}" rx="3" fill="${s.color}"><title>${esc(s.nombre)} · ${esc(et)}: ${esc(formato(v))}</title></rect>`;
      });
      svg += `<text x="${pi + i * ancho + ancho / 2}" y="${H - 9}" class="g-eje" text-anchor="middle">${esc(et)}</text>`;
    });
    if (meta) svg += `<line x1="${pi}" x2="${W - pd}" y1="${y(meta)}" y2="${y(meta)}" class="g-meta"/><text x="${W - pd}" y="${y(meta) - 5}" class="g-eje g-meta-t" text-anchor="end">${esc(metaEtq)}</text>`;
    svg += '</svg>';
    const ley = series.length > 1 ? `<div class="leyenda">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.nombre)}</span>`).join('')}</div>` : '';
    return svg + ley;
  };

  /** Línea con área suave. valores pueden ser null (sin dato). */
  g.linea = ({ etiquetas, valores, color = '#7A2E3A', alto = 180, formato = v => u.num(v, 1), min = 0, max = null, cadaEtq = 1 }) => {
    const W = 640, H = alto, pi = 40, pd = 14, ps = 14, pb = 28;
    const nums = valores.filter(v => v !== null && v !== undefined);
    let mx = max ?? Math.max(1, ...nums); const paso = escala(mx - min); mx = Math.ceil(mx / paso) * paso;
    const x = i => pi + (etiquetas.length === 1 ? (W - pi - pd) / 2 : i * (W - pi - pd) / (etiquetas.length - 1));
    const y = v => H - pb - ((v - min) / (mx - min || 1)) * (H - pb - ps);
    let svg = `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de línea">`;
    for (let v = min; v <= mx; v += paso) svg += `<line x1="${pi}" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" class="g-rejilla"/><text x="${pi - 6}" y="${y(v) + 4}" class="g-eje" text-anchor="end">${esc(compacto(v))}</text>`;
    const pts = valores.map((v, i) => v === null || v === undefined ? null : [x(i), y(v), v, i]).filter(Boolean);
    if (pts.length) {
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      svg += `<path d="${d} L${pts[pts.length - 1][0]},${H - pb} L${pts[0][0]},${H - pb} Z" fill="${color}" opacity=".09"/>`;
      svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach((p, k) => { svg += `<circle cx="${p[0]}" cy="${p[1]}" r="${k === pts.length - 1 ? 4.5 : 2.6}" fill="${k === pts.length - 1 ? color : '#fff'}" stroke="${color}" stroke-width="1.6"><title>${esc(etiquetas[p[3]])}: ${esc(formato(p[2]))}</title></circle>`; });
    }
    etiquetas.forEach((et, i) => { if (i % cadaEtq === 0 || i === etiquetas.length - 1) svg += `<text x="${x(i)}" y="${H - 9}" class="g-eje" text-anchor="middle">${esc(et)}</text>`; });
    return svg + '</svg>';
  };

  /** Dona con leyenda. items: [{etq, valor, color}] */
  g.dona = (items, centro = '', formato = v => u.num(v)) => {
    const total = items.reduce((s, x) => s + (Number(x.valor) || 0), 0);
    if (!total) return '<p class="nota">Sin datos para este período.</p>';
    const R0 = 70, r = 46, C = 90; let a = -Math.PI / 2; let svg = `<svg class="grafico dona" viewBox="0 0 180 180" role="img" aria-label="Gráfico circular">`;
    items.forEach((it, i) => {
      const f = (Number(it.valor) || 0) / total; if (!f) return;
      const a2 = a + f * Math.PI * 2 - (f === 1 ? 0.0001 : 0);
      const L = f > 0.5 ? 1 : 0;
      const p = (rad, ang) => [C + rad * Math.cos(ang), C + rad * Math.sin(ang)];
      const [x1, y1] = p(R0, a), [x2, y2] = p(R0, a2), [x3, y3] = p(r, a2), [x4, y4] = p(r, a);
      svg += `<path d="M${x1},${y1} A${R0},${R0} 0 ${L} 1 ${x2},${y2} L${x3},${y3} A${r},${r} 0 ${L} 0 ${x4},${y4} Z" fill="${it.color || g.COLORES[i % g.COLORES.length]}"><title>${esc(it.etq)}: ${esc(formato(it.valor))} (${Math.round(f * 100)} %)</title></path>`;
      a = a2;
    });
    svg += `<text x="90" y="95" text-anchor="middle" class="dona-centro">${esc(centro)}</text></svg>`;
    const ley = `<ul class="leyenda-lista">${items.filter(x => x.valor).map((it, i) => `<li><i style="background:${it.color || g.COLORES[i % g.COLORES.length]}"></i><span>${esc(it.etq)}</span><b>${esc(formato(it.valor))}</b></li>`).join('')}</ul>`;
    return `<div class="dona-caja">${svg}${ley}</div>`;
  };

  /** Anillo de progreso. */
  g.anillo = (pct, { tam = 96, grosor = 8, color = '#7A2E3A', texto = null } = {}) => {
    const r = (tam - grosor) / 2, c = 2 * Math.PI * r, p = u.clamp(pct, 0, 100);
    return `<svg class="anillo" width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}" role="img" aria-label="${p} por ciento"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="#EFE6D8" stroke-width="${grosor}"/><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/><text x="50%" y="50%" dy=".36em" text-anchor="middle" class="anillo-t">${esc(texto ?? p + '%')}</text></svg>`;
  };

  function escala(max) { if (max <= 0) return 1; const e = Math.pow(10, Math.floor(Math.log10(max))); const n = max / e; return (n <= 2 ? 0.5 : n <= 5 ? 1 : 2) * e; }
  function compacto(v) { const a = Math.abs(v); if (a >= 1e6) return u.num(v / 1e6, 1) + 'M'; if (a >= 1e3) return u.num(v / 1e3, 1) + 'k'; return u.num(v, 1); }

  /* ======================================================================
     Tablas de registros reutilizables (crear, editar, eliminar, filtrar)
     R.crud.def(col, { nombre, campos, columnas, orden, nuevoDefault })
     ====================================================================== */
  const crud = R.crud = { defs: {}, busqueda: {} };
  crud.def = (col, d) => { crud.defs[col] = d; };
  crud.tabla = (col, { filtro = () => true, vacio = 'Todavía no hay registros.', extraAcciones = null, titulo = null } = {}) => {
    const d = crud.defs[col]; const q = crud.busqueda[col] || '';
    let filas = R.db.lista(col).filter(filtro);
    if (q) filas = filas.filter(r => d.columnas.some(c => u.contiene(r[c.k], q)));
    if (d.orden) filas = filas.slice().sort(d.orden);
    const cab = `<div class="tabla-herr">${titulo ? `<h3>${esc(titulo)}</h3>` : ''}<input class="campo campo-busca" type="search" id="busca-${col}" placeholder="Buscar…" value="${esc(q)}" data-entrada="crud-buscar" data-col="${col}" aria-label="Buscar en ${esc(d.nombre)}"><button type="button" class="btn btn-primario" data-acc="crud-nuevo" data-col="${col}">${ic('mas')}${esc(d.nuevo || 'Agregar')}</button></div>`;
    if (!filas.length) return cab + ui.vacio(q ? 'No hay coincidencias.' : vacio);
    return cab + `<div class="tabla-caja"><table class="tabla"><thead><tr>${d.columnas.map(c => `<th>${esc(c.l)}</th>`).join('')}<th class="th-acc"><span class="sr">Acciones</span></th></tr></thead><tbody>${filas.map(r => `<tr>${d.columnas.map((c, i) => `<td data-l="${esc(c.l)}">${c.fmt ? c.fmt(r[c.k], r) : esc(r[c.k] ?? '')}${i === 0 ? ui.ejemplo(r) : ''}</td>`).join('')}<td class="td-acc">${extraAcciones ? extraAcciones(r) : ''}${ui.btnIc('editar', 'crud-editar', 'Editar', `data-col="${col}" data-id="${r.id}"`)}${ui.btnIc('borrar', 'crud-eliminar', 'Eliminar', `data-col="${col}" data-id="${r.id}"`)}</td></tr>`).join('')}</tbody></table></div>`;
  };
  crud.editar = (col, id, valoresIniciales = {}) => {
    const d = crud.defs[col]; const r = id ? R.db.obtener(col, id) : null;
    const valores = r || Object.assign({}, typeof d.nuevoDefault === 'function' ? d.nuevoDefault() : (d.nuevoDefault || {}), valoresIniciales);
    ui.editar({
      titulo: r ? `Editar · ${d.nombre}` : (d.nuevo || 'Agregar'), campos: typeof d.campos === 'function' ? d.campos() : d.campos, valores, ancho: d.ancho || '', alAbrir: d.alAbrir,
      guardar: obj => {
        if (d.validar) { const e = d.validar(obj, r); if (e) return e; }
        if (r) R.db.actualizar(col, r.id, Object.assign(obj, { ejemplo: false }));
        else { const n = R.db.crear(col, obj); if (d.alCrear) d.alCrear(n); }
        if (d.alGuardar) d.alGuardar(obj, r);
        return true;
      },
      eliminar: r ? () => { R.db.eliminar(col, r.id); if (d.alEliminar) d.alEliminar(r); } : null
    });
  };
})();
