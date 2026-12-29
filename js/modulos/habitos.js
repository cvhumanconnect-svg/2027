/* ==========================================================================
   Hábitos · Mis hábitos
   Hábitos a construir y a reducir. Los días de descanso no rompen nada:
   la "racha amable" se salta los descansos y los días no programados, y
   un día sin marcar solo invita a retomar, sin castigos.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const CATS = ['Espiritualidad', 'Salud', 'Desarrollo personal', 'Profesional', 'Finanzas', 'Educación', 'Relaciones'];
  const FREC = { diaria: 'Todos los días', dias: 'Días específicos', semanal: 'Varias veces por semana' };
  const DIAS_OP = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']];

  const H = R.habitos = {};
  H.lista = () => db.lista('habitos');
  H.programado = (h, f) => {
    if (h.inicio && f < h.inicio) return false;
    if (h.frecuencia === 'dias') return (h.dias || []).includes(String(u.diaSemana(f)));
    return true;
  };
  H.estadoDia = (h, f) => (h.registros || {})[f] || null;
  H.marcar = (h, f, valor) => {
    const reg = Object.assign({}, h.registros || {});
    if (valor) reg[f] = valor; else delete reg[f];
    db.actualizar('habitos', h.id, { registros: reg });
    const clave = `hb:${h.id}:${f}`;
    if (valor === 'hecho') pts.otorgar(clave, pts.ACCIONES.habito.p, 'Hábito: ' + h.nombre, 'habito', f); else pts.retirar(clave);
  };
  /* ---------- Fase 3 (2026-12-29): hábitos con cantidad ---------- */
  H.conCantidad = h => h.medida === 'cantidad' && +h.meta > 0;
  H.cantidad = (h, f) => +((h.cantidades || {})[f] || 0);
  H.fmt = n => String(+(+n).toFixed(2));
  H.textoCant = (h, f) => `${H.fmt(H.cantidad(h, f))} de ${H.fmt(h.meta)} ${h.unidad || ''}`.trim();
  /** Guarda la cantidad del día. Al llegar a la meta queda «hecho» (con sus puntos); si baja de la meta, se desmarca. Lo parcial se guarda sin castigo. */
  H.ponerCantidad = (h, f, n) => {
    n = Math.max(0, Math.round((+n || 0) * 100) / 100);
    const c = Object.assign({}, h.cantidades || {}); if (n > 0) c[f] = n; else delete c[f];
    db.actualizar('habitos', h.id, { cantidades: c });
    const h2 = db.obtener('habitos', h.id); const e = H.estadoDia(h2, f);
    if (n >= +h.meta && e !== 'hecho') H.marcar(h2, f, 'hecho');
    else if (n < +h.meta && e === 'hecho') H.marcar(h2, f, null);
  };
  H.sumar = (h, f, dir) => H.ponerCantidad(h, f, H.cantidad(h, f) + dir * (+h.paso > 0 ? +h.paso : 1));
  /** Cantidad de un día del calendario (para corregir días anteriores). */
  H.editarCantidad = (id, f) => {
    const h = db.obtener('habitos', id);
    ui.editar({ titulo: `${h.nombre} · ${u.fmtFecha(f, 'dia')}`, campos: [
      { k: 'n', l: `Cuántos ${h.unidad || ''} (meta: ${H.fmt(h.meta)})`.replace('  ', ' '), t: 'number', min: 0 },
      { k: 'descanso', l: 'Fue día de descanso (no cuenta en contra)', t: 'check' }],
      valores: { n: H.cantidad(h, f), descanso: H.estadoDia(h, f) === 'descanso' },
      guardar: v => {
        if (v.n !== null && v.n < 0) return 'La cantidad no puede ser negativa.';
        H.ponerCantidad(h, f, v.n || 0);
        const h2 = db.obtener('habitos', id); const e = H.estadoDia(h2, f);
        if (v.descanso && e !== 'hecho') H.marcar(h2, f, 'descanso'); else if (!v.descanso && e === 'descanso') H.marcar(h2, f, null);
        return true;
      } });
  };
  /** % de cumplimiento en los últimos N días (los descansos no cuentan en contra). */
  H.consistencia = (h, n = 30) => {
    const dias = u.rango(u.sumarDias(u.hoy(), -(n - 1)), u.hoy()).filter(f => !h.inicio || f >= h.inicio);
    if (h.frecuencia === 'semanal') {
      const sem = u.agrupar(dias, f => u.lunes(f)); const meta = Math.max(1, +h.vecesSemana || 3);
      const l = Object.values(sem).map(ds => Math.min(1, ds.filter(f => H.estadoDia(h, f) === 'hecho').length / meta));
      return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length * 100) : 0;
    }
    const prog = dias.filter(f => H.programado(h, f) && H.estadoDia(h, f) !== 'descanso');
    return u.pct(prog.filter(f => H.estadoDia(h, f) === 'hecho').length, prog.length);
  };
  /** Racha amable: días programados cumplidos seguidos, saltando descansos y el día de hoy si aún no se marca. */
  H.racha = h => {
    let f = u.hoy(), n = 0, guard = 0;
    if (H.estadoDia(h, f) !== 'hecho') f = u.sumarDias(f, -1);
    if (h.frecuencia === 'semanal') {
      const meta = Math.max(1, +h.vecesSemana || 3); let l = u.lunes(u.hoy()); let semanas = 0;
      const cuenta = lun => u.rango(lun, u.sumarDias(lun, 6)).filter(x => H.estadoDia(h, x) === 'hecho').length;
      if (cuenta(l) < meta) l = u.sumarDias(l, -7);
      while (cuenta(l) >= meta && guard++ < 200) { semanas++; l = u.sumarDias(l, -7); }
      return { n: semanas, unidad: semanas === 1 ? 'semana' : 'semanas' };
    }
    while (guard++ < 1000) {
      if (h.inicio && f < h.inicio) break;
      const e = H.estadoDia(h, f);
      if (!H.programado(h, f) || e === 'descanso') { f = u.sumarDias(f, -1); continue; }
      if (e === 'hecho') { n++; f = u.sumarDias(f, -1); } else break;
    }
    return { n, unidad: n === 1 ? 'día' : 'días' };
  };
  /** Patrones: el día de la semana en que más y menos lo cumples (últimos 70 días). */
  H.patrones = h => {
    const dias = u.rango(u.sumarDias(u.hoy(), -69), u.hoy()).filter(f => H.programado(h, f) && H.estadoDia(h, f) !== 'descanso');
    const g = u.agrupar(dias, f => u.diaSemana(f));
    const tasas = Object.entries(g).filter(([, l]) => l.length >= 3).map(([d, l]) => ({ d: +d, t: l.filter(f => H.estadoDia(h, f) === 'hecho').length / l.length }));
    if (tasas.length < 3) return null;
    tasas.sort((a, b) => b.t - a.t);
    return { mejor: u.DIAS[tasas[0].d], peor: u.DIAS[tasas[tasas.length - 1].d], tMejor: Math.round(tasas[0].t * 100), tPeor: Math.round(tasas[tasas.length - 1].t * 100) };
  };

  const CAMPOS = [
    { k: 'nombre', l: 'Hábito', req: true, ph: 'Ej.: Leer la Biblia 10 minutos' },
    { k: 'tipo', l: 'Quiero…', t: 'select', op: [['construir', 'Construirlo (hacerlo más)'], ['reducir', 'Reducirlo (marcar los días que lo evito)']], ancho: 'medio' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(CATS), ancho: 'medio' },
    { k: 'medida', l: 'Cómo lo marco', t: 'select', op: [['si', 'Sí o no (lo hice o no)'], ['cantidad', 'Con cantidad (ej.: 8 vasos, 30 minutos)']], def: 'si', ancho: 'medio' },
    { k: 'meta', l: 'Meta del día (si es con cantidad)', t: 'number', min: 0, ancho: 'medio', ph: 'Ej.: 8' },
    { k: 'unidad', l: 'Unidad (si es con cantidad)', ancho: 'medio', ph: 'Ej.: vasos, minutos, páginas' },
    { k: 'paso', l: 'Cuánto suma cada toque', t: 'number', min: 0, ancho: 'medio', ph: 'Ej.: 1, o 10 para minutos' },
    { k: 'frecuencia', l: 'Frecuencia', t: 'select', op: ui.opciones(FREC), def: 'diaria', ancho: 'medio' },
    { k: 'vecesSemana', l: 'Veces por semana (si es varias por semana)', t: 'number', min: 1, max: 7, ancho: 'medio' },
    { k: 'dias', l: 'Días (si es en días específicos)', t: 'chips', op: DIAS_OP },
    { k: 'inicio', l: 'Desde', t: 'date', ancho: 'medio' },
    { k: 'activo', l: 'Activo', t: 'check', ancho: 'medio' },
    { k: 'nota', l: 'Por qué es importante para mí', t: 'textarea', filas: 2 }
  ];
  H.editar = id => {
    const h = id ? db.obtener('habitos', id) : null;
    ui.editar({
      titulo: h ? 'Editar hábito' : 'Nuevo hábito', campos: CAMPOS,
      valores: h ? Object.assign({ medida: 'si', paso: 1 }, h) : { medida: 'si', paso: 1, tipo: 'construir', categoria: 'Desarrollo personal', frecuencia: 'diaria', vecesSemana: 3, inicio: u.hoy(), activo: true, dias: [] },
      guardar: v => {
        if (v.frecuencia === 'dias' && !v.dias.length) return 'Elige al menos un día.';
        if (v.frecuencia === 'semanal' && !(v.vecesSemana >= 1 && v.vecesSemana <= 7)) return 'Indica entre 1 y 7 veces por semana.';
        if (v.medida === 'cantidad') {
          if (v.tipo === 'reducir') return 'Los hábitos con cantidad son para construir. Para reducir, usa «Sí o no».';
          if (!(v.meta > 0)) return 'Escribe la meta del día (por ejemplo, 8).';
          if (!String(v.unidad || '').trim()) return 'Escribe la unidad (por ejemplo, vasos o minutos).';
          if (!(v.paso > 0)) v.paso = 1;
          if (v.paso > v.meta) return 'Lo que suma cada toque no puede ser mayor que la meta.';
          v.unidad = String(v.unidad).trim();
        }
        h ? db.actualizar('habitos', h.id, Object.assign(v, { ejemplo: false })) : db.crear('habitos', Object.assign(v, { registros: {} }));
        return true;
      },
      eliminar: h ? () => { Object.keys(h.registros || {}).forEach(f => pts.retirar(`hb:${h.id}:${f}`)); db.eliminar('habitos', h.id); } : null
    });
  };

  const est = { vista: 'hoy', semana: 0 };

  /* ---------- Diseño como Salud (Fase 1, 2026-12-29): portada de revista + cuaderno ---------- */
  const COL_CAT = { 'Espiritualidad': '#C9A96E', 'Salud': '#6B7144', 'Desarrollo personal': '#5E3A4E', 'Profesional': '#7A2E3A', 'Finanzas': '#A9782A', 'Educación': '#5E7FA3', 'Relaciones': '#B9827F' };
  const colCat = c => COL_CAT[c] || '#7A2E3A';
  const blq = (k, tot, col) => `<span class="sl-rv-bl" style="--bc:${col}" aria-hidden="true">${Array.from({ length: Math.min(tot, 21) }, (x, i) => `<i class="${i < k ? 'si' : ''}"></i>`).join('')}</span>`;
  const barra = (pct, col = '#B9827F') => `<span class="sl-rv-barra" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${col}"></i></span>`;
  function portada({ et, frase, cifras, acc = '' }) {
    return `<section class="sl-revista"><p class="sl-rv-et">${esc(et)}</p><p class="sl-rv-frase">${frase}</p>
      <div class="sl-rv-cif">${cifras.map(c => `<div><span class="sl-rv-n">${c.n}${c.u ? `<small>${c.u}</small>` : ''}</span>${c.viz || ''}<small class="sl-rv-pie">${c.pie}</small></div>`).join('')}</div>
      ${acc ? `<div class="sl-rv-acc">${acc}</div>` : ''}</section>`;
  }
  /** Lo programado y lo cumplido de un hábito en una lista de días (hasta hoy; los descansos no cuentan). */
  H.cumplido = (h, dias) => {
    const hasta = dias.filter(f => f <= u.hoy() && (!h.inicio || f >= h.inicio));
    if (!hasta.length) return { hechos: 0, prog: 0 };
    const hechos = hasta.filter(f => H.estadoDia(h, f) === 'hecho').length;
    if (h.frecuencia === 'semanal') { const meta = Math.max(1, +h.vecesSemana || 3); return { hechos: Math.min(hechos, meta), prog: meta }; }
    const prog = hasta.filter(f => H.programado(h, f) && H.estadoDia(h, f) !== 'descanso').length;
    return { hechos: Math.min(hechos, prog), prog };
  };
  function ordenados(l) { return l.slice().sort((a, b) => CATS.indexOf(a.categoria) - CATS.indexOf(b.categoria) || a.nombre.localeCompare(b.nombre)); }

  /* ---------- Fase 2 (2026-12-29): Hoy, marcar con un toque ---------- */
  function vHoy() {
    const hoy = u.hoy(); const fd = u.fecha(hoy);
    const act = ordenados(H.lista().filter(h => h.activo !== false));
    if (!act.length) return ui.vacio('Crea tu primer hábito. Empieza con uno pequeño.', ui.btn('Nuevo hábito', 'nuevo', { clase: 'btn-primario', icono: 'mas' }));
    const lun = u.lunes(hoy); const sem = u.rango(lun, u.sumarDias(lun, 6));
    const deHoy = act.filter(h => H.programado(h, hoy));
    const semCumplida = h => h.frecuencia === 'semanal' && H.estadoDia(h, hoy) !== 'hecho' && sem.filter(f => f < hoy && H.estadoDia(h, f) === 'hecho').length >= Math.max(1, +h.vecesSemana || 3);
    const lista = deHoy.filter(h => !semCumplida(h)); const listos = deHoy.filter(semCumplida);
    const hechos = lista.filter(h => H.estadoDia(h, hoy) === 'hecho').length, desc = lista.filter(h => H.estadoDia(h, hoy) === 'descanso').length;
    const pend = lista.length - hechos - desc;
    const proximos = act.filter(h => h.inicio && h.inicio > hoy).map(h => h.inicio).sort();
    const et = `Hábitos · ${u.DIAS[fd.getDay()]} ${fd.getDate()} de ${u.MESES[fd.getMonth()]}`;
    if (!deHoy.length) {
      const f0 = proximos[0];
      return portada({ et, frase: f0 ? `Tus hábitos empiezan el <b>${esc(u.DIAS[u.fecha(f0).getDay()])} ${u.fecha(f0).getDate()} de ${esc(u.MESES[u.fecha(f0).getMonth()])}</b>. Ese día aparecerán aquí para marcarlos con un toque.` : 'Hoy no te toca ningún hábito. <b>Descansar también cuenta.</b>',
        cifras: [{ n: act.length, pie: act.length === 1 ? 'hábito activo' : 'hábitos activos' }, { n: '—', pie: 'por marcar hoy' }, { n: '—', pie: 'hechos hoy' }, { n: '—', pie: 'en descanso' }],
        acc: ui.btn('Ver mi semana', 'vista', { clase: 'btn-peq sl-rv-b1', attrs: 'data-v="semana"' }) });
    }
    const frase = !hechos && !desc ? `Hoy te ${lista.length === 1 ? 'toca <b>1 hábito</b>' : `tocan <b>${lista.length} hábitos</b>`}. Toca cada tarjeta cuando lo hagas.`
      : pend ? `Llevas <b>${hechos} de ${lista.length}</b> hábitos de hoy. Lo que no se pueda hoy, no pasa nada.` : `Marcaste <b>todos tus hábitos de hoy</b>. Gracias por cuidarte.`;
    const tarjeta = h => { if (H.conCantidad(h)) return tarjetaCant(h); const e = H.estadoDia(h, hoy); const c = H.cumplido(h, sem);
      const sub = [h.tipo === 'reducir' ? 'reducir' : '', h.frecuencia === 'semanal' ? `${c.hechos} de ${c.prog} esta semana` : '', e === 'descanso' ? 'en descanso' : ''].filter(Boolean).join(' · ') || (h.frecuencia === 'dias' ? 'hoy te toca' : 'todos los días');
      return `<div class="hb-hoy-c ${e || ''}" style="--cc:${colCat(h.categoria)}"><button type="button" class="hb-hoy-m" data-acc="hoyMarcar" data-id="${h.id}" aria-pressed="${e === 'hecho'}" aria-label="${esc(h.nombre)}: ${e === 'hecho' ? 'hecho, toca para desmarcar' : 'toca para marcar como hecho'}">
        <span class="hb-hoy-t"><small>${esc(h.categoria || '')}</small><b>${esc(h.nombre)}</b><em>${esc(sub)}</em></span><span class="hb-hoy-ok" aria-hidden="true">${e === 'descanso' ? ic('luna') : ic('check')}</span></button>
        <button type="button" class="hb-hoy-d" data-acc="hoyDescanso" data-id="${h.id}" aria-pressed="${e === 'descanso'}">${e === 'descanso' ? 'Quitar descanso' : 'Descanso'}</button></div>`; };
    const tarjetaCant = h => { const e = H.estadoDia(h, hoy); const n = H.cantidad(h, hoy); const pc = Math.min(100, n / h.meta * 100); const paso = H.fmt(+h.paso > 0 ? h.paso : 1);
      return `<div class="hb-hoy-c cant ${e || ''}" style="--cc:${colCat(h.categoria)}"><div class="hb-hoy-m">
        <span class="hb-hoy-t"><small>${esc(h.categoria || '')}</small><b>${esc(h.nombre)}</b><em>${e === 'hecho' ? 'meta cumplida · ' : e === 'descanso' ? 'en descanso · ' : ''}${esc(H.textoCant(h, hoy))}</em><span class="hb-cant-b" aria-hidden="true"><i style="width:${pc}%"></i></span></span>
        <button type="button" class="hb-hoy-ok hb-mas" data-acc="hoyMas" data-id="${h.id}" aria-label="Sumar ${paso} ${esc(h.unidad || '')} a ${esc(h.nombre)}">${e === 'hecho' ? ic('check') : '+' + paso}</button></div>
        <div class="hb-hoy-pie"><button type="button" class="hb-hoy-d" data-acc="hoyDescanso" data-id="${h.id}" aria-pressed="${e === 'descanso'}">${e === 'descanso' ? 'Quitar descanso' : 'Descanso'}</button>${n > 0 ? `<button type="button" class="hb-hoy-d" data-acc="hoyMenos" data-id="${h.id}" aria-label="Restar ${paso} ${esc(h.unidad || '')}">− ${paso}</button>` : ''}</div></div>`; };
    return portada({ et, frase,
      cifras: [
        { n: hechos, u: ` / ${lista.length}`, viz: blq(hechos, lista.length, '#C9A96E'), pie: 'hechos hoy' },
        { n: pend, pie: 'por marcar' },
        { n: desc, pie: 'en descanso' },
        { n: listos.length, pie: 'semanales ya cumplidos' }
      ] })
      + `<div class="hb-hoy">${lista.map(tarjeta).join('')}</div>`
      + (listos.length ? `<section class="fn-caja hb-listos"><h3>Ya cumpliste esta semana</h3><p class="nota">Estos hábitos semanales ya llegaron a su meta. Si los haces hoy también, tócalos.</p><div class="hb-hoy">${listos.map(tarjeta).join('')}</div></section>` : '')
      + '<p class="nota sl-amable">Toca una tarjeta para marcarla como hecha y vuelve a tocarla para desmarcarla. En los hábitos con cantidad, el botón «+» suma y al llegar a la meta queda hecho; lo que hagas sin llegar también se guarda. «Descanso» no cuenta en contra.</p>';
  }

  function vSemana() {
    const lun = u.sumarDias(u.lunes(u.hoy()), 7 * est.semana); const dias = u.rango(lun, u.sumarDias(lun, 6)); const hoy = u.hoy();
    const l = ordenados(H.lista().filter(h => h.activo !== false));
    if (!l.length) return ui.vacio('Crea tu primer hábito. Empieza con uno pequeño.', ui.btn('Nuevo hábito', 'nuevo', { clase: 'btn-primario', icono: 'mas' }));
    const cs = l.map(h => H.cumplido(h, dias)); const tH = u.suma(cs, c => c.hechos), tP = u.suma(cs, c => c.prog);
    const deHoy = l.filter(h => H.programado(h, hoy) && H.estadoDia(h, hoy) !== 'descanso'); const hoyH = deHoy.filter(h => H.estadoDia(h, hoy) === 'hecho').length;
    const rachas = l.map(h => ({ h, r: H.racha(h) })).sort((a, b) => b.r.n - a.r.n); const mr = rachas[0];
    const prom = Math.round(u.suma(l, h => H.consistencia(h)) / l.length);
    const esta = est.semana === 0;
    const proximos = l.filter(h => h.inicio && h.inicio > hoy).map(h => h.inicio).sort(); const empiezan = proximos.length === l.length ? proximos[0] : null;
    const frase = empiezan ? `Tus hábitos empiezan el <b>${esc(u.DIAS[u.fecha(empiezan).getDay()])} ${u.fecha(empiezan).getDate()} de ${esc(u.MESES[u.fecha(empiezan).getMonth()])}</b>. Todo está listo.` : tH ? `${esta ? 'Esta semana' : 'Esa semana'} cumpliste <b>${tH} de ${tP}</b> ${tP === 1 ? 'hábito programado' : 'hábitos programados'}${esta ? ' hasta hoy' : ''}.` : (esta ? 'Esta semana empieza ahora. <b>Un hábito pequeño</b> a la vez.' : 'Esa semana no hay hábitos marcados.');
    let catPrev = '';
    const filas = l.map(h => {
      const c = H.cumplido(h, dias); const cab = h.categoria !== catPrev ? `<p class="hb-cat" style="--cc:${colCat(h.categoria)}">${esc(h.categoria || 'Sin categoría')}</p>` : ''; catPrev = h.categoria;
      return `${cab}<button type="button" class="hb-nom" data-acc="editar" data-id="${h.id}"><b>${esc(h.nombre)}</b>${ui.ejemplo(h)}<small>${h.tipo === 'reducir' ? 'Reducir · ' : ''}${h.frecuencia === 'semanal' ? `${c.hechos} de ${c.prog} esta semana` : h.frecuencia === 'dias' ? 'días específicos' : 'todos los días'}${H.conCantidad(h) ? ` · meta ${H.fmt(h.meta)} ${esc(h.unidad || '')}` : ''}</small></button>
        ${dias.map(d => { const e = H.estadoDia(h, d); const prog = H.programado(h, d); const futuro = d > hoy;
          const cant = H.conCantidad(h); const n = cant ? H.cantidad(h, d) : 0; const parcial = cant && n > 0 && e !== 'hecho';
          return `<button type="button" class="celda-h ${e || ''} ${parcial ? 'parcial' : ''} ${prog ? '' : 'no-prog'} ${d === hoy ? 'hoy' : ''}" style="--cc:${colCat(h.categoria)}" data-acc="celda" data-id="${h.id}" data-f="${d}" ${futuro ? 'disabled' : ''} aria-label="${esc(h.nombre)}, ${esc(u.fmtFecha(d, 'dia'))}: ${cant ? esc(H.textoCant(h, d)) : e === 'hecho' ? 'hecho' : e === 'descanso' ? 'descanso' : 'sin marcar'}" title="${cant ? 'Toca para escribir la cantidad de ese día' : 'Toca: hecho → descanso → sin marcar'}">${e === 'descanso' ? ic('luna') : parcial ? `<span class="celda-n">${H.fmt(n)}</span>` : ic('check')}</button>`; }).join('')}
        <span class="h-pct">${H.consistencia(h)} %</span>`;
    }).join('');
    return portada({ et: `Hábitos · ${u.fmtFecha(lun, 'corta')} al ${u.fmtFecha(dias[6], 'corta')}`, frase,
      cifras: [
        { n: deHoy.length ? hoyH : '—', u: deHoy.length ? ` / ${deHoy.length}` : '', viz: deHoy.length ? blq(hoyH, deHoy.length, '#C9A96E') : '', pie: deHoy.length ? 'hábitos de hoy' : 'nada programado hoy' },
        { n: tP ? tH : '—', u: tP ? ` / ${tP}` : '', viz: barra(tP ? tH / tP * 100 : 0, '#A9B07E'), pie: esta ? 'cumplidos esta semana' : 'cumplidos esa semana' },
        { n: mr.r.n, u: ' ' + mr.r.unidad, viz: '', pie: mr.r.n ? `mejor racha: ${esc(mr.h.nombre)}` : 'racha amable' },
        { n: prom, u: ' %', viz: barra(prom, '#B9827F'), pie: 'constancia de los últimos 30 días' }
      ],
      acc: ui.btn('Nuevo hábito', 'nuevo', { clase: 'btn-peq sl-rv-b1', icono: 'mas' }) })
      + `<section class="fn-caja hb-cuaderno"><div class="fila entre"><h3>Mi semana <i>de hábitos</i></h3><div class="hb-nav">${ui.btnIc('izq', 'semana', 'Semana anterior', 'data-n="-1"')}<button type="button" class="btn btn-sec btn-peq" data-acc="semana" data-n="0">Esta semana</button>${est.semana < 0 ? ui.btnIc('der', 'semana', 'Semana siguiente', 'data-n="1"') : ''}</div></div>
        <div class="habito-semana"><span class="hb-vacio"></span>${dias.map(d => `<span class="cab ${d === hoy ? 'hoy' : ''}">${u.DIAS_C[u.diaSemana(d)]}<b>${u.fecha(d).getDate()}</b></span>`).join('')}<span class="cab h-pct">30 días</span>${filas}</div>
        <p class="nota" style="margin-top:12px">Toca un cuadro: <b>hecho</b> → <b>descanso</b> (luna, no cuenta en contra) → sin marcar. En los hábitos con cantidad, el cuadro abre la cantidad de ese día; el número indica lo que hiciste sin llegar a la meta. Los cuadros punteados son días en que ese hábito no toca.</p></section>`;
  }
  function mapa(h) {
    const fin = u.hoy(); const ini = u.lunes(u.sumarDias(fin, -7 * 15));
    return `<div class="mapa-calor hb-mapa" style="--cc:${colCat(h.categoria)}" aria-label="Últimas 16 semanas">${u.rango(ini, u.sumarDias(u.lunes(fin), 6)).map(f => { const e = H.estadoDia(h, f); const cls = f > fin ? 'n' : e === 'hecho' ? 'h' : e === 'descanso' ? 'd' : H.conCantidad(h) && H.cantidad(h, f) > 0 ? 'p' : H.programado(h, f) ? '' : 'n'; return `<i class="${cls}" title="${esc(u.fmtFecha(f))}"></i>`; }).join('')}</div>`;
  }
  function vEstadisticas() {
    const l = ordenados(H.lista());
    if (!l.length) return ui.vacio('Aún no hay hábitos.');
    const act = l.filter(h => h.activo !== false);
    const p30 = act.length ? Math.round(u.suma(act, h => H.consistencia(h)) / act.length) : 0, p90 = act.length ? Math.round(u.suma(act, h => H.consistencia(h, 90)) / act.length) : 0;
    const top = act.slice().sort((a, b) => H.consistencia(b) - H.consistencia(a))[0];
    return portada({ et: 'Hábitos · estadísticas y patrones', frase: top && H.consistencia(top) ? `Tu hábito más constante del último mes es <b>${esc(top.nombre)}</b>.` : 'Con unos días de registros verás aquí <b>tus patrones</b>.',
      cifras: [
        { n: act.length, viz: '', pie: act.length === 1 ? 'hábito activo' : 'hábitos activos' },
        { n: p30, u: ' %', viz: barra(p30, '#A9B07E'), pie: 'constancia de los últimos 30 días' },
        { n: p90, u: ' %', viz: barra(p90, '#B9827F'), pie: 'constancia de los últimos 90 días' },
        { n: l.length - act.length, viz: '', pie: 'en pausa' }
      ] })
      + `<div class="hb-stats">${l.map(h => {
      const r = H.racha(h); const p = H.patrones(h); const c = H.consistencia(h); const c90 = H.consistencia(h, 90);
      return `<section class="fn-caja hb-st ${h.activo === false ? 'pausa' : ''}" style="--cc:${colCat(h.categoria)}"><p class="hb-st-et">${esc(h.categoria || '')}${h.tipo === 'reducir' ? ' · reducir' : ''}${H.conCantidad(h) ? ` · meta ${H.fmt(h.meta)} ${esc(h.unidad || '')}` : ''}${h.activo === false ? ' · en pausa' : ''}</p>
        <div class="fila entre" style="align-items:flex-start"><h3>${esc(h.nombre)}</h3>${ui.btnIc('editar', 'editar', 'Editar hábito', `data-id="${h.id}"`)}</div>
        <div class="hb-st-cif"><div><b>${c}<small> %</small></b><span>últimos 30 días</span></div><div><b>${c90}<small> %</small></b><span>últimos 90 días</span></div><div><b>${r.n}</b><span>${r.unidad} de racha amable</span></div></div>
        ${mapa(h)}
        ${p ? `<p class="nota">Lo cumples más los <b>${esc(p.mejor)}</b> (${p.tMejor} %) y menos los <b>${esc(p.peor)}</b> (${p.tPeor} %). ${p.tPeor < 50 ? `¿Qué podrías preparar desde antes para los ${esc(p.peor)}?` : ''}</p>` : '<p class="nota">Con unas semanas más de registros verás tus patrones.</p>'}
        ${r.n === 0 && c > 0 ? '<p class="nota">Ayer no se marcó. No pasa nada: hoy es un buen día para retomar.</p>' : ''}
        ${h.nota ? `<p class="nota"><i>${esc(h.nota)}</i></p>` : ''}</section>`;
    }).join('')}</div>`;
  }

  R.mod.habitos = {
    render(el) {
      el.innerHTML = ui.cabecera('Mis hábitos', 'Lo que repites con cariño se vuelve parte de ti. Descansar no rompe tu progreso.', ui.btn('Exportar CSV', 'csv', { icono: 'descargar' }) + ui.btn('Nuevo hábito', 'nuevo', { clase: 'btn-primario', icono: 'mas' }), 'Seguimiento de hábitos')
        + ui.pestanas([['hoy', 'Hoy'], ['semana', 'Calendario semanal'], ['stats', 'Estadísticas y patrones']], est.vista, 'vista')
        + ({ hoy: vHoy, semana: vSemana, stats: vEstadisticas }[est.vista] || vHoy)();
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      hoyMarcar: b => { const h = db.obtener('habitos', b.dataset.id); H.marcar(h, u.hoy(), H.estadoDia(h, u.hoy()) === 'hecho' ? null : 'hecho'); },
      hoyMas: b => { H.sumar(db.obtener('habitos', b.dataset.id), u.hoy(), 1); },
      hoyMenos: b => { H.sumar(db.obtener('habitos', b.dataset.id), u.hoy(), -1); },
      hoyDescanso: b => { const h = db.obtener('habitos', b.dataset.id); H.marcar(h, u.hoy(), H.estadoDia(h, u.hoy()) === 'descanso' ? null : 'descanso'); },
      semana: b => { const n = +b.dataset.n; est.semana = n === 0 ? 0 : Math.min(0, est.semana + n); },
      nuevo: () => { H.editar(); return false; },
      editar: b => { H.editar(b.dataset.id); return false; },
      celda: b => { const h = db.obtener('habitos', b.dataset.id); if (H.conCantidad(h)) { H.editarCantidad(h.id, b.dataset.f); return false; } const e = H.estadoDia(h, b.dataset.f); H.marcar(h, b.dataset.f, e === null ? 'hecho' : e === 'hecho' ? 'descanso' : null); },
      csv: () => {
        const filas = []; H.lista().forEach(h => [...new Set(Object.keys(h.registros || {}).concat(Object.keys(h.cantidades || {})))].forEach(f => filas.push({ habito: h.nombre, categoria: h.categoria, fecha: f, estado: H.estadoDia(h, f) || 'parcial', cantidad: H.conCantidad(h) || (h.cantidades || {})[f] ? `${H.fmt(H.cantidad(h, f))} ${h.unidad || ''}`.trim() : '' })));
        filas.sort((a, b) => a.fecha.localeCompare(b.fecha));
        u.descargar(`reset2027-habitos-${u.hoy()}.csv`, u.csv(filas, [{ l: 'Hábito', k: 'habito' }, { l: 'Categoría', k: 'categoria' }, { l: 'Fecha', k: 'fecha' }, { l: 'Estado', k: 'estado' }, { l: 'Cantidad', k: 'cantidad' }]), 'text/csv;charset=utf-8');
        return false;
      }
    },
    buscar: q => H.lista().filter(h => u.contiene(h.nombre + ' ' + (h.nota || ''), q)).map(h => ({ titulo: h.nombre, sub: `${FREC[h.frecuencia]} · ${H.consistencia(h)} % en 30 días`, abrir: () => { R.app.ir('habitos'); H.editar(h.id); } }))
  };
})();
