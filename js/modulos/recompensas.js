/* ==========================================================================
   Recompensas · Sistema de recompensas
   Niveles por experiencia acumulada y una tienda de premios personales,
   saludables y dentro del presupuesto.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;
  const TIPOS = ['Descanso', 'Experiencia', 'Relación', 'Aprendizaje', 'Autocuidado', 'Compra dentro del presupuesto'];

  R.crud.def('recompensas', {
    nombre: 'recompensa', nuevo: 'Nueva recompensa',
    campos: [
      { k: 'nombre', l: 'Recompensa', req: true, ph: 'Ej.: Salir a tomar café' },
      { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 2 },
      { k: 'condicion', l: '¿Cuándo me la regalo?', t: 'select', op: [['puntos', 'Cuando junte los puntos'], ['meta', 'Cuando logre un objetivo']], def: 'puntos', ancho: 'mitad' },
      { k: 'metaId', l: 'Objetivo', t: 'select', op: () => [['', '— Elige un objetivo —'], ...R.metas.opciones()], ancho: 'mitad', ayuda: 'Solo si es «cuando logre un objetivo».' },
      { k: 'costo', l: 'Costo en puntos', t: 'number', min: 1, ancho: 'tercio', ayuda: 'Solo si es «cuando junte los puntos».' },
      { k: 'tipo', l: 'Tipo', t: 'select', op: ui.listaOp(TIPOS), ancho: 'tercio' },
      { k: 'presupuesto', l: 'Presupuesto máximo (RD$)', t: 'dinero', ancho: 'tercio', ayuda: 'Opcional: para que el premio no se convierta en una compra impulsiva.' }
    ],
    columnas: [{ k: 'nombre', l: 'Recompensa' }, { k: 'costo', l: 'Puntos' }],
    validar: v => (v.condicion === 'meta' ? (!v.metaId ? 'Elige el objetivo que la desbloquea.' : null) : (!(v.costo >= 1) ? 'El costo debe ser al menos 1 punto.' : null))
  });

  const est = { vista: 'tienda' };

  /** Recompensa que se desbloquea al lograr un objetivo (no gasta puntos). */
  function premioMeta(r, canjes) {
    const g = db.obtener('metas', r.metaId); const hecha = canjes.some(c => c.recompensaId === r.id);
    const p = g ? (R.metas.progreso(g) ?? 0) : 0, lista = g && (R.metas.lograda(g) || p >= 100);
    return `<article class="tarjeta premio premio-meta"><p class="eyebrow">${esc(r.tipo || 'Recompensa')} · por un objetivo</p><h3>${esc(r.nombre)}</h3>${r.descripcion ? `<p class="nota">${esc(r.descripcion)}</p>` : ''}
      <p class="premio-obj">${ic('metas')}${g ? esc(g.nombre) : 'El objetivo ya no existe'}</p>${r.presupuesto ? `<p class="nota">Tope: ${u.mon(r.presupuesto)}</p>` : ''}
      ${g ? ui.barra(p, lista ? '' : 'champ') : ''}<p class="nota">${hecha ? 'Ya la disfrutaste.' : !g ? 'Edítala y elige otro objetivo.' : lista ? '¡Lo lograste! Ya puedes disfrutarla.' : `Llevas ${p} % del objetivo.`}</p>
      <div class="fila">${hecha ? '' : `<button type="button" class="btn ${lista ? 'btn-primario' : 'btn-sec'} btn-peq" data-acc="disfrutar" data-id="${r.id}" ${lista ? '' : 'disabled'}>Disfrutar</button>`}${ui.btnIc('editar', 'crud-editar', 'Editar', `data-col="recompensas" data-id="${r.id}"`)}${ui.btnIc('borrar', 'crud-eliminar', 'Eliminar', `data-col="recompensas" data-id="${r.id}"`)}</div></article>`;
  }
  R.mod.recompensas = {
    render(el) {
      const nv = pts.nivel(); const saldo = pts.saldo();
      const semana = pts.ganadosEntre(u.sumarDias(u.hoy(), -6), u.hoy());
      const on = pts.activo();
      const premios = db.lista('recompensas').slice().sort((a, b) => (a.condicion === 'meta') - (b.condicion === 'meta') || (a.costo || 0) - (b.costo || 0));
      const canjes = db.lista('canjes').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));
      const log = db.lista('xp').slice().sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado)).slice(0, 40);
      let cuerpo = '';
      if (est.vista === 'tienda') {
        cuerpo = `<div class="tabla-herr"><h3>Mi tienda de recompensas</h3>${ui.btn('Nueva recompensa', 'nueva', { clase: 'btn-primario', icono: 'mas' })}</div>
          <p class="nota" style="margin-bottom:14px">Premios que celebran tu esfuerzo. Elige recompensas sanas: descanso, experiencias, tiempo de calidad. Si tienen costo económico, pon un tope de presupuesto.</p>
          ${premios.length ? `<div class="rejilla g-auto">${premios.map(r => {
            if (r.condicion === 'meta') return premioMeta(r, canjes);
            const veces = canjes.filter(c => c.recompensaId === r.id).length; const alcanza = on && saldo >= r.costo;
            return `<article class="tarjeta premio"><p class="eyebrow">${esc(r.tipo || 'Recompensa')}</p><h3>${esc(r.nombre)}${ui.ejemplo(r)}</h3>${r.descripcion ? `<p class="nota">${esc(r.descripcion)}</p>` : ''}
              <p class="premio-costo">${u.num(r.costo)} <span class="nota">puntos</span></p>${r.presupuesto ? `<p class="nota">Tope: ${u.mon(r.presupuesto)}</p>` : ''}
              ${on ? ui.barra(u.pct(saldo, r.costo), alcanza ? '' : 'champ') : ''}<p class="nota">${!on ? 'Los puntos están apagados.' : alcanza ? '¡Ya la puedes canjear!' : `Te faltan ${u.num(r.costo - saldo)} puntos`}${veces ? ` · canjeada ${veces} vez/veces` : ''}</p>
              <div class="fila"><button type="button" class="btn ${alcanza ? 'btn-primario' : 'btn-sec'} btn-peq" data-acc="canjear" data-id="${r.id}" ${alcanza ? '' : 'disabled'}>Canjear</button>${ui.btnIc('editar', 'crud-editar', 'Editar', `data-col="recompensas" data-id="${r.id}"`)}${ui.btnIc('borrar', 'crud-eliminar', 'Eliminar', `data-col="recompensas" data-id="${r.id}"`)}</div></article>`;
          }).join('')}</div>` : ui.vacio('Crea tu primera recompensa.')}
          ${canjes.length ? `<section class="seccion"><h2>Recompensas disfrutadas</h2><div class="tarjeta lista">${canjes.slice(0, 20).map(c => `<div class="item"><div class="item-cuerpo"><div class="item-titulo">${esc(c.nombre)}</div><div class="item-meta"><span>${esc(u.fmtFecha(c.fecha))}</span><span>${u.num(c.costo)} puntos</span></div></div></div>`).join('')}</div></section>` : ''}`;
      } else if (est.vista === 'niveles') {
        const N = pts.niveles();
        cuerpo = `<form class="tarjeta" id="form-niveles"><h3>Mis puntos</h3>
          <label class="interruptor" style="margin:8px 0 4px"><input type="checkbox" id="nv-activo" ${on ? 'checked' : ''}><span class="interruptor-pista"></span><span>Usar puntos y niveles</span></label>
          <p class="nota">Son opcionales. Apagados, no se muestran ni se celebran en ninguna parte; se siguen anotando en silencio para que no pierdas nada si los vuelves a encender. Nunca se quitan puntos por tareas pendientes.</p>
          <h3 style="margin-top:22px">Mis niveles</h3><p class="nota" style="margin-bottom:10px">Ponles el nombre y la frase que te inspiren, y desde cuántos XP empieza cada uno.</p>
          <div class="nv-lista">${N.map((n, i) => `<div class="nv-fila"><span class="nv-num">${i + 1}</span><input class="campo" id="nv-n${i}" value="${esc(n.n)}" aria-label="Nombre del nivel ${i + 1}" required>
            <label class="nv-desde"><span>desde</span><input class="campo" type="number" min="0" step="10" id="nv-d${i}" value="${n.desde}" ${i === 0 ? 'disabled' : ''} aria-label="XP desde los que empieza el nivel ${i + 1}"><span>XP</span></label>
            <input class="campo nv-frase" id="nv-f${i}" value="${esc(n.frase)}" aria-label="Frase del nivel ${i + 1}"></div>`).join('')}</div>
          <div class="fila" style="gap:8px;margin-top:14px"><button type="submit" class="btn btn-primario">Guardar</button><button type="button" class="btn btn-sec" data-acc="nivelesFabrica">Volver a los de fábrica</button></div></form>`;
      } else if (est.vista === 'historial') {
        cuerpo = `<div class="tarjeta lista">${log.length ? log.map(x => `<div class="item"><div class="item-cuerpo"><div class="item-titulo">${esc(x.descripcion || '')}</div><div class="item-meta"><span>${esc(u.fmtFecha(x.fecha))}</span></div></div><b style="color:${x.puntos > 0 ? 'var(--exito)' : 'var(--gris)'}">${x.puntos > 0 ? '+' : ''}${u.num(x.puntos)}</b></div>`).join('') : ui.vacio('Aún no has ganado puntos. Completa una tarea para empezar.')}</div>`;
      } else {
        cuerpo = `<div class="rejilla g2"><div class="tarjeta"><h3>Tareas: según su importancia</h3><p class="nota" style="margin-bottom:10px">Base por prioridad × dificultad (fácil ×1, media ×1.25, difícil ×1.5) + 1 punto por cada 15 min estimados (máx. 8) + 6 si está ligada a una meta. Cada prioridad tiene una franja fija, así una tarea trivial nunca vale más que una importante.</p>
          <table class="tabla"><thead><tr><th>Prioridad</th><th class="num">Puntos</th></tr></thead><tbody>${Object.entries(pts.PRIORIDADES).map(([k, v]) => `<tr><td><span class="pri pri-${k}">${k}</span> ${esc(v.corto)}</td><td class="num">${v.min}–${v.max}</td></tr>`).join('')}</tbody></table></div>
          <div class="tarjeta"><h3>Otras acciones completadas</h3><table class="tabla"><tbody>${Object.values(pts.ACCIONES).map(a => `<tr><td>${esc(a.n)}</td><td class="num">${a.p}</td></tr>`).join('')}</tbody></table>
          <p class="nota" style="margin-top:10px">Crear tareas no da puntos: solo completarlas. Si desmarcas algo, sus puntos se retiran.</p></div></div>`;
      }
      if (!on) {
        el.innerHTML = ui.cabecera('Recompensas', 'Premios que celebran tu esfuerzo, a tu ritmo y sin presión.', '', 'Sistema de recompensas')
          + `<section class="tarjeta pila" style="margin-bottom:18px"><p class="nota">Los puntos y niveles están apagados. Tus recompensas por objetivos siguen funcionando.</p><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-sec btn-peq" data-acc="vista" data-v="niveles">Encenderlos</button></div></section>`
          + ui.pestanas([['tienda', 'Tienda'], ['niveles', 'Mis puntos y niveles']], est.vista === 'historial' || est.vista === 'reglas' ? 'tienda' : est.vista, 'vista') + (est.vista === 'historial' || est.vista === 'reglas' ? '' : cuerpo);
        return;
      }
      el.innerHTML = ui.cabecera('Recompensas', 'Celebra el esfuerzo y la constancia. Los puntos llegan al completar, nunca al crear.', '', 'Sistema de recompensas')
        + `<section class="tarjeta morada pila" style="margin-bottom:18px"><div class="fila entre"><div><p class="eyebrow" style="color:var(--champagne)">Tu nivel</p><h2 style="font-size:40px">${esc(nv.n)}</h2><p class="nota" style="font-size:14px;margin-top:4px"><i>${esc(nv.frase)}</i></p></div>
          <div class="fila" style="gap:28px"><div><p class="nota">Experiencia total</p><p class="kpi-val" style="color:#fff">${u.num(nv.xp)} XP</p></div><div><p class="nota">Puntos para usar</p><p class="kpi-val" style="color:var(--champagne)">${u.num(saldo)}</p></div><div><p class="nota">Últimos 7 días</p><p class="kpi-val" style="color:#fff">+${u.num(semana)}</p></div></div></div>
          ${ui.barra(nv.pct, 'claro')}<p class="nota">${nv.siguiente ? `Faltan ${u.num(nv.faltan)} XP para ${esc(nv.siguiente.n)}` : 'Llegaste al nivel más alto. Sigue disfrutando el camino.'}</p></section>
        <div class="niveles" style="margin-bottom:22px">${pts.niveles().map((n, i) => `<div class="nivel ${i === nv.idx ? 'actual' : i < nv.idx ? 'alcanzado' : ''}"><b>${esc(n.n)}</b><span class="nota">desde ${u.num(n.desde)} XP</span></div>`).join('')}</div>`
        + ui.pestanas([['tienda', 'Tienda'], ['historial', 'Historial de puntos'], ['reglas', 'Cómo se ganan'], ['niveles', 'Mis puntos y niveles']], est.vista, 'vista') + cuerpo;
    },
    despues(el) {
      const f = el.querySelector('#form-niveles'); if (!f) return;
      f.addEventListener('submit', e => {
        e.preventDefault();
        const N = pts.NIVELES.map((d, i) => ({ n: f.querySelector('#nv-n' + i).value.trim() || d.n, desde: i === 0 ? 0 : Math.round(+f.querySelector('#nv-d' + i).value), frase: f.querySelector('#nv-f' + i).value.trim() }));
        for (let i = 1; i < N.length; i++) if (!(N[i].desde > N[i - 1].desde)) { ui.toast(`«${N[i].n}» debe empezar con más XP que «${N[i - 1].n}».`, 'error'); return; }
        db.ajustar('puntos', f.querySelector('#nv-activo').checked);
        db.ajustar('niveles', N); ui.toast('Guardado.'); R.app.refrescar();
      });
    },
    acciones: {
      vista: b => { est.vista = b.dataset.v; },
      nivelesFabrica: async () => { if (!(await ui.confirmar('Tus niveles volverán a Semilla, Crecimiento, Constancia, Disciplina y Transformación.', { titulo: 'Niveles de fábrica', si: 'Volver', peligro: false }))) return false; db.ajustar('niveles', null); },
      disfrutar: async b => {
        const r = db.obtener('recompensas', b.dataset.id); if (!r) return false;
        if (!(await ui.confirmar(`Lograste tu objetivo: disfruta «${r.nombre}».${r.presupuesto ? ` Recuerda tu tope: ${u.mon(r.presupuesto)}.` : ''}`, { titulo: 'Disfrutar recompensa', si: 'La disfruté', peligro: false }))) return false;
        db.crear('canjes', { recompensaId: r.id, nombre: r.nombre, costo: 0, metaId: r.metaId, fecha: u.hoy() }); ui.toast(`Disfruta: ${r.nombre}.`);
      },
      nueva: () => { R.crud.editar('recompensas'); return false; },
      canjear: async b => {
        const r = db.obtener('recompensas', b.dataset.id);
        const ok = await ui.confirmar(`Canjear «${r.nombre}» por ${r.costo} puntos.${r.presupuesto ? ` Recuerda tu tope: ${u.mon(r.presupuesto)}.` : ''} ¡Te lo mereces!`, { titulo: 'Canjear recompensa', si: 'Canjear', peligro: false });
        if (!ok) return false;
        if (!pts.gastar(r.costo, 'Recompensa: ' + r.nombre)) { ui.toast('No te alcanzan los puntos todavía.', 'aviso'); return; }
        db.crear('canjes', { recompensaId: r.id, nombre: r.nombre, costo: r.costo, fecha: u.hoy() });
        ui.toast(`Disfruta: ${r.nombre}.`);
      }
    },
    buscar: q => db.lista('recompensas').filter(r => u.contiene(r.nombre + ' ' + (r.descripcion || ''), q)).map(r => ({ titulo: r.nombre, sub: r.costo + ' puntos', abrir: () => R.app.ir('recompensas') }))
  };
})();
