/* ==========================================================================
   Inicio · Mi centro de control
   Muestra solo lo importante de hoy: saludo, clima real, frase, plan del
   día, agenda, tareas por prioridad, hábitos, bienestar e indicadores.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  /** Pensamientos propios de la app (no son citas de nadie). Editables en Ajustes. */
  const FRASES_BASE = [
    'La constancia de hoy es la libertad de mañana.', 'No tienes que hacerlo todo hoy; solo lo importante.',
    'Avanzar despacio sigue siendo avanzar.', 'Descansar también es parte del plan.',
    'Pequeñas decisiones, repetidas con amor, construyen una vida.', 'Hoy elijo la paciencia conmigo misma.',
    'Lo que riegas, crece.', 'Disciplina es recordar lo que de verdad quieres.',
    'Un día imperfecto no borra tu progreso.', 'Ordena tu día y tu mente te lo agradecerá.',
    'Lo que haces cada día dice más que lo que planeas cada año.', 'Sé amable contigo: estás aprendiendo.'
  ];
  R.home = { FRASES_BASE };
  R.home.frase = () => {
    const l = db.ajustes().frases.length ? db.ajustes().frases : FRASES_BASE;
    const d = u.fecha(u.hoy()); const dia = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    return l[dia % l.length];
  };
  const plan = (f = u.hoy()) => db.lista('planesDia').find(p => p.fecha === f);
  R.home.plan = plan;

  function saludo() { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; }

  /** Elementos del día para medir el cumplimiento (acciones, no intenciones). */
  function cumplimiento(f = u.hoy()) {
    const p = plan(f); const partes = [];
    if (p) (p.prioridades || []).forEach(x => partes.push({ g: 'Prioridades', hecho: x.taskId ? db.obtener('tareas', x.taskId)?.estado === 'completada' : !!x.hecho }));
    R.habitos.lista().filter(h => h.activo !== false && R.habitos.programado(h, f)).forEach(h => { const e = R.habitos.estadoDia(h, f); if (e !== 'descanso') partes.push({ g: 'Hábitos', hecho: e === 'hecho' }); });
    R.agenda.ocurrencias(f, f, { derivados: false }).filter(o => !o.cancelado).forEach(o => partes.push({ g: 'Agenda', hecho: o.hecho }));
    R.tareas.lista().filter(t => t.estado !== 'cancelada' && (t.fechaLimite === f || t.completadaEn === f)).forEach(t => { if (!(p && (p.prioridades || []).some(x => x.taskId === t.id))) partes.push({ g: 'Tareas', hecho: t.estado === 'completada' }); });
    const g = u.agrupar(partes, x => x.g);
    return { pct: u.pct(partes.filter(x => x.hecho).length, partes.length), total: partes.length, hechos: partes.filter(x => x.hecho).length, grupos: Object.entries(g).map(([k, l]) => `${k}: ${l.filter(x => x.hecho).length}/${l.length}`) };
  }
  R.home.cumplimiento = cumplimiento;

  function progresoSemana() {
    const desde = u.lunes(u.hoy()); let tot = 0, ok = 0;
    u.rango(desde, u.hoy()).forEach(f => { const c = cumplimiento(f); tot += c.total; ok += c.hechos; });
    return u.pct(ok, tot);
  }

  function planificar() {
    const p = plan() || { prioridades: [] };
    const tareas = R.tareas.ordenadas(R.tareas.accionable);
    const sugeridas = tareas.slice(0, 3);
    const filas = [0, 1, 2].map(i => {
      const x = p.prioridades[i] || (plan() ? {} : (sugeridas[i] ? { taskId: sugeridas[i].id } : {}));
      return `<div class="form-campo"><label class="etq" for="pp-t${i}">Prioridad ${i + 1}</label>
        <select class="campo" id="pp-t${i}"><option value="">— Escribir una propia —</option>${tareas.map(t => `<option value="${t.id}" ${x.taskId === t.id ? 'selected' : ''}>${t.prioridad} · ${esc(u.recorte(t.nombre, 60))}</option>`).join('')}</select>
        <input class="campo" id="pp-x${i}" style="margin-top:6px" placeholder="O escribe la prioridad" value="${esc(x.taskId ? '' : (x.texto || ''))}"></div>`;
    }).join('');
    const m = ui.modal({
      titulo: 'Planificar mi día', ancho: 'ancho',
      html: `<p class="nota" style="margin-bottom:12px">Elige un objetivo principal y como máximo tres prioridades. Te sugerimos las más importantes de tu lista; cámbialas si quieres.</p>
        <form id="form-plan" class="pila" style="gap:14px"><div class="form-campo"><label class="etq" for="pp-obj">Objetivo principal del día</label><input class="campo" id="pp-obj" value="${esc(p.objetivo || '')}" placeholder="Si hoy solo logro una cosa, que sea…"></div>
        ${filas}
        <div class="form-rejilla"><div class="form-campo medio"><label class="etq" for="pp-tp">Tiempo personal</label><input class="campo" id="pp-tp" value="${esc(p.tiempoPersonal || '')}" placeholder="Ej.: 7:00 p. m. caminar y leer"></div>
        <div class="form-campo medio"><label class="etq" for="pp-notas">Nota para mí</label><input class="campo" id="pp-notas" value="${esc(p.notas || '')}"></div></div></form>`,
      botones: `<span class="flex1"></span><button class="btn btn-sec" data-cerrar>Cancelar</button><button class="btn btn-primario" data-acc="guardar">Guardar mi plan</button>`,
      acciones: {
        guardar: (b, e, mm) => {
          const c = mm.capa; const prev = plan();
          const prioridades = [0, 1, 2].map(i => {
            const taskId = c.querySelector('#pp-t' + i).value; const texto = c.querySelector('#pp-x' + i).value.trim();
            const antes = prev && prev.prioridades[i];
            return taskId ? { taskId } : texto ? { texto, hecho: antes && antes.texto === texto ? !!antes.hecho : false } : null;
          }).filter(Boolean);
          const datos = { fecha: u.hoy(), objetivo: c.querySelector('#pp-obj').value.trim(), prioridades, tiempoPersonal: c.querySelector('#pp-tp').value.trim(), notas: c.querySelector('#pp-notas').value.trim() };
          prev ? db.actualizar('planesDia', prev.id, datos) : db.crear('planesDia', datos);
          mm.cerrar(); ui.toast('Tu día está planificado. Paso a paso.'); R.app.refrescar();
        }
      }
    });
    return m;
  }

  /* Mi espacio con Dios en Inicio: tu versículo (el que escribiste) y la lectura de hoy. */
  function espacioDios(hoy) {
    const priv = R.app.bloqueado(); const v = db.ajustes().versiculo || {};
    const vers = priv ? '<p class="ini-dev-vacio">Tu versículo está en tu espacio privado. Ábrelo con tu PIN para verlo aquí.</p>'
      : v.texto ? `<p class="ini-dev-t">${esc(v.texto)}</p><p class="ini-dev-r">${esc(v.referencia || '')}</p>`
      : '<p class="ini-dev-vacio">Escribe en el Devocional el versículo que quieres meditar, copiado de tu Biblia.</p>';
    return `<section class="ini-dev"><div class="ini-dev-v"><p class="eyebrow">Mi espacio con Dios</p>${vers}</div>
      <div class="ini-dev-d"><p class="eyebrow">Hoy</p>${R.devocional.bloque(hoy)}</div></section>`;
  }

  R.mod.home = {
    render(el) {
      const a = db.ajustes(); const hoy = u.hoy(); const p = plan();
      const c = cumplimiento(); const nv = pts.nivel();
      const occ = R.agenda.ocurrencias(hoy, hoy); const { atrasados, proximos } = R.agenda.alertas();
      const tareas = R.tareas.ordenadas(R.tareas.accionable).slice(0, 5);
      const habitos = R.habitos.lista().filter(h => h.activo !== false && R.habitos.programado(h, hoy));
      const entrenos = R.salud.entrenosDe(hoy); const comidas = R.salud.comidasDe(hoy); const bien = R.salud.bienestarDe(hoy);
      const cap = R.devocional.siguienteCapitulo(); const devHoy = R.devocional.hecho(hoy);
      const semana = u.rango(u.lunes(hoy), hoy);
      const tareasSemana = R.tareas.lista().filter(t => t.completadaEn && t.completadaEn >= semana[0]).length;
      const minSemana = u.suma(db.lista('entrenos').filter(e => e.fecha >= semana[0] && e.fecha <= hoy), e => e.duracion);
      const habHoy = habitos.filter(h => R.habitos.estadoDia(h, hoy) === 'hecho').length;
      const metasAct = db.lista('metas').filter(g => R.metas.vigente(g) && g.tipo === 'anual'), pctMetas = metasAct.map(R.metas.progreso).filter(p => p !== null);
      const mascota = db.estado.mascota;

      const prioridadesHTML = p && p.prioridades.length ? p.prioridades.map((x, i) => {
        const t = x.taskId ? db.obtener('tareas', x.taskId) : null; const hecho = t ? t.estado === 'completada' : !!x.hecho;
        return `<div class="prioridad-dia"><span class="prioridad-num">${i + 1}</span>${ui.check(hecho, 'prioridad', `data-i="${i}"`)}<span class="${hecho ? 'nota' : ''}" style="${hecho ? 'text-decoration:line-through' : ''}">${esc(t ? t.nombre : x.texto || '(tarea eliminada)')}</span>${t ? `<span class="pri pri-${t.prioridad}" style="margin-left:auto">${t.prioridad}</span>` : ''}</div>`;
      }).join('') : '<p class="nota">Aún no has elegido tus tres prioridades de hoy.</p>';

      el.innerHTML = `
      <section class="hero">
        <div class="saludo"><p class="eyebrow">Mi centro de control · ${esc(u.fmtFecha(hoy, 'larga'))}</p><div class="saludo-fila"><h1>${esc(saludo())},<br><em>${esc(a.nombre || 'querida')}</em></h1>${mascota ? `<a href="#mascota" class="saludo-mascota" title="${esc(mascota.nombre)} te saluda"><span class="saludo-globo" aria-hidden="true">¡Hola!</span>${R.mascota.svg(mascota, { tam: 104, saludando: true })}</a>` : ''}</div>
          <p class="frase-dia">${esc(R.home.frase())}</p>
          ${a.identidad ? `<p class="identidad"><b>Quién soy en 2027</b>${esc(a.identidad)}</p>` : `<p class="nota" style="margin-top:12px"><a href="#ajustes">Escribe tu declaración de identidad 2027</a> para verla aquí cada día.</p>`}
          <div class="tarjeta clima-hero" id="clima-home" aria-live="polite"></div>
        </div>
        <div data-collage="home"></div>
      </section>

      <section class="rejilla g3">
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('estrella')}Mi día</h3>${ui.btn('Planificar mi día', 'planificar', { clase: 'btn-primario btn-peq', icono: 'editar' })}</div>
          ${p && p.objetivo ? `<p class="eyebrow">Objetivo principal</p><p class="foco-dia">${esc(p.objetivo)}</p>` : ''}
          <div style="margin-top:8px">${prioridadesHTML}</div>
          ${p && p.tiempoPersonal ? `<p class="nota" style="margin-top:10px">${ic('corazon')} <b>Tiempo personal:</b> ${esc(p.tiempoPersonal)}</p>` : ''}
          ${p && p.notas ? `<p class="nota" style="margin-top:4px"><i>${esc(p.notas)}</i></p>` : ''}
        </div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('agenda')}Agenda de hoy</h3><a class="btn btn-texto btn-peq" href="#agenda">Ver agenda</a></div>
          ${atrasados.length ? `<div class="alerta mal" style="margin-bottom:8px">${ic('alerta')}<span>${atrasados.length} pendiente(s) de días anteriores en tu agenda.</span></div>` : ''}
          ${proximos.length ? `<div class="alerta info" style="margin-bottom:8px">${ic('reloj')}<span>Pronto: ${proximos.map(o => esc(o.ev.titulo) + ' · ' + esc(u.fmtHora(o.ev.inicio))).join(', ')}</span></div>` : ''}
          ${(() => { const vp = R.finanzas.vencePronto(7); return vp.length ? `<div class="alerta aviso ini-vence" style="margin-bottom:8px">${ic('finanzas')}<span><b>Pagos que vencen pronto:</b> ${vp.slice(0, 4).map(x => `<button type="button" data-acc="abrirPago" data-c="${esc(x.clave)}" data-f="${x.fecha}">${esc(x.nombre)} · ${esc(u.mon(x.monto, 0))} <small>(${esc(R.finanzas.cuandoVence(x))})</small></button>`).join(' ')}${vp.length > 4 ? ` <a href="#finanzas">y ${vp.length - 4} más</a>` : ''}</span></div>` : ''; })()}
          ${occ.length ? occ.map(o => o.derivado
            ? (o.derivado === 'cita' ? `<div class="mini-fila"><button type="button" class="ini-plan" data-acc="abrirCita" data-id="${o.id}">${ic('reloj')}<span>${esc(o.titulo)}</span></button><span class="nota">${o.inicio ? esc(u.fmtHora(o.inicio)) : 'cita médica'}</span></div>` : o.derivado === 'ejercicio' ? `<div class="mini-fila"><button type="button" class="ini-plan ${o.hecho ? 'si' : ''}" data-acc="abrirPlan" data-id="${o.id}" data-f="${o.fecha}">${ic(o.hecho ? 'check' : 'salud')}<span style="${o.hecho ? 'text-decoration:line-through;color:var(--gris-claro)' : ''}">${esc(o.titulo)}</span></button><span class="nota">${o.hecho ? 'hecho' : (o.inicio ? esc(u.fmtHora(o.inicio)) : 'ejercicio')}</span></div>` : `<div class="mini-fila"><span>${ic(o.derivado === 'tarea' ? 'tareas' : o.derivado === 'meta' ? 'metas' : o.derivado === 'pago' ? 'finanzas' : 'actividades')}${esc(o.titulo)}</span><span class="nota">${o.derivado === 'tarea' ? 'vence hoy' : o.derivado === 'pago' ? (o.hecho ? 'pagado' : 'pago de hoy') : (o.inicio ? esc(u.fmtHora(o.inicio)) : 'actividad')}</span></div>`)
            : `<div class="mini-fila"><span>${ui.check(o.hecho, 'evento', `data-id="${o.ev.id}"`)}<span style="${o.hecho ? 'text-decoration:line-through;color:var(--gris-claro)' : ''}">${esc(o.ev.titulo)}</span></span><span class="nota">${o.ev.inicio ? esc(u.fmtHora(o.ev.inicio)) : 'todo el día'}</span></div>`).join('') : '<p class="nota">Día libre en tu agenda.</p>'}
        </div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('grafico')}Cumplimiento de hoy</h3></div>
          <div class="cumplimiento">${R.graf.anillo(c.pct, { tam: 104 })}<div><p><b>${c.hechos} de ${c.total}</b> acciones</p><ul>${c.grupos.map(g => `<li>${esc(g)}</li>`).join('') || '<li>Planifica tu día para empezar.</li>'}</ul></div></div>
          <p class="nota" style="margin-top:10px">Se mide por lo que haces, no por lo que planeas. Un día a medias también cuenta.</p>
        </div>
      </section>

      ${espacioDios(hoy)}

      ${metasSemana(hoy)}

      <section class="rejilla g3" style="margin-top:18px">
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('tareas')}Qué sigue</h3><a class="btn btn-texto btn-peq" href="#tareas">Mis tareas</a></div>
          ${tareas.length ? tareas.map(t => `<div class="mini-fila"><span>${ui.check(false, 'tarea', `data-id="${t.id}"`, 'Completar')}<span>${esc(u.recorte(t.nombre, 48))}</span></span><span class="pri pri-${t.prioridad}">${t.prioridad}</span></div>`).join('') : '<p class="nota">No hay tareas pendientes.</p>'}
        </div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('habitos')}Hábitos de hoy</h3><a class="btn btn-texto btn-peq" href="#habitos">Ver todos</a></div>
          ${habitos.length ? habitos.map(h => { const e = R.habitos.estadoDia(h, hoy); if (R.habitos.conCantidad(h)) return `<div class="mini-fila ini-hab-c ${e || ''}"><span><span class="check ${e === 'hecho' ? 'hecho' : ''}" aria-hidden="true">${ic('check')}</span><span>${esc(h.nombre)}<small class="nota"> · ${esc(R.habitos.textoCant(h, hoy))}</small></span></span><span class="ini-hab-b">${R.habitos.cantidad(h, hoy) > 0 ? `<button type="button" class="btn btn-sec btn-peq" data-acc="habitoMenos" data-id="${h.id}" aria-label="Restar a ${esc(h.nombre)}">−</button>` : ''}<button type="button" class="btn btn-sec btn-peq" data-acc="habitoMas" data-id="${h.id}" aria-label="Sumar a ${esc(h.nombre)}">+${R.habitos.fmt(+h.paso > 0 ? h.paso : 1)}</button></span></div>`; return `<button type="button" class="mini-fila ini-hab ${e || ''}" data-acc="habito" data-id="${h.id}" aria-pressed="${e === 'hecho'}"><span><span class="check ${e === 'hecho' ? 'hecho' : ''}" aria-hidden="true">${ic('check')}</span><span>${esc(h.nombre)}</span></span><span class="nota">${e === 'hecho' ? 'hecho' : e === 'descanso' ? 'descanso' : h.tipo === 'reducir' ? 'reducir' : ''}</span></button>`; }).join('') : '<p class="nota">No hay hábitos programados hoy.</p>'}
        </div>
        <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('salud')}Bienestar de hoy</h3></div>
          <div class="mini-fila"><span>${ic('salud')}Entrenamiento</span>${entrenos.length ? `<span class="chip chip-ok">${u.num(u.suma(entrenos, e => e.duracion))} min</span>` : `<button type="button" class="btn btn-texto btn-peq" data-acc="entreno">Registrar</button>`}</div>
          <div class="mini-fila"><span>${ic('devocional')}Lectura bíblica</span>${devHoy ? '<span class="chip chip-ok">Devocional hecho</span>' : cap ? `<button type="button" class="btn btn-texto btn-peq" data-acc="capitulo" data-p="${cap.plan.id}" data-c="${cap.i}">Leí ${esc(cap.ref)}</button>` : '<a class="btn btn-texto btn-peq" href="#devocional">Abrir</a>'}</div>
          <div class="mini-fila"><span>${ic('comida')}Comidas registradas</span><span class="contador"><b>${comidas.length}</b><button type="button" class="btn btn-texto btn-peq" data-acc="comida">Agregar</button></span></div>
          <div class="mini-fila"><span>${ic('agua')}Agua (vasos)</span><span class="contador">${ui.btnIc('izq', 'agua', 'Un vaso menos', 'data-n="-1"')}<b>${bien ? bien.agua || 0 : 0}</b>${ui.btnIc('mas', 'agua', 'Un vaso más', 'data-n="1"')}</span></div>
          <div class="mini-fila"><span>${ic('corazon')}Tiempo personal</span><span class="nota">${p && p.tiempoPersonal ? esc(u.recorte(p.tiempoPersonal, 26)) : 'sin planificar'}</span></div>
        </div>
      </section>

      <section class="seccion"><h2>Indicadores rápidos</h2>
        <div class="kpis">
          ${ui.kpi('Tareas completadas', u.num(tareasSemana), 'esta semana', 'tareas')}
          ${ui.kpi('Metas anuales en curso', metasAct.length, pctMetas.length ? `avance medible ${Math.round(pctMetas.reduce((s, p) => s + p, 0) / pctMetas.length)} %` : (metasAct.length ? 'avance por medir' : ''), 'metas')}
          ${ui.kpi('Ahorro acumulado', u.mon(R.finanzas.ahorrado('personal'), 0), 'finanzas personales', 'finanzas')}
          ${ui.kpi('Actividad física', u.num(minSemana) + ' min', 'esta semana', 'salud')}
          ${ui.kpi('Hábitos cumplidos', `${habHoy}/${habitos.length}`, 'hoy', 'habitos')}
          ${ui.kpi('Progreso de la semana', progresoSemana() + ' %', 'acciones cumplidas', 'grafico')}
          ${ui.kpi('Nivel', esc(nv.n), `${u.num(pts.saldo())} puntos para usar`, 'puntos')}
        </div>
      </section>

      <section class="rejilla g2 seccion">
        <a class="tarjeta mascota-mini-tarjeta" href="#mascota">${mascota ? R.mascota.svg(mascota, { tam: 84 }) : `<span class="vacio-adorno">${ic('mascota')}</span>`}
          <div><p class="eyebrow">Mi mascota</p>${mascota ? (() => { const s = R.mascota.estado(mascota); return `<h3>${esc(mascota.nombre)} está ${esc(s.animo.toLowerCase())}</h3><p class="nota">Felicidad ${s.felicidad} · energía ${s.energia}. Cuidarla también es cuidarte.</p>`; })() : '<h3>Adopta a tu compañera</h3><p class="nota">Una mascota que crece contigo, sin culpas.</p>'}</div></a>
        <div class="tarjeta"><p class="eyebrow">Tu nivel</p><div class="fila entre"><h3>${esc(nv.n)}</h3><span class="nota">${u.num(nv.xp)} XP</span></div>${ui.barra(nv.pct)}<p class="nota" style="margin-top:6px">${nv.siguiente ? `Faltan ${u.num(nv.faltan)} XP para ${esc(nv.siguiente.n)}.` : 'Nivel máximo.'} <i>${esc(nv.frase)}</i></p></div>
      </section>
      ${copiaRecordatorio()}`;
    },
    despues(el) { R.clima.pintar(el.querySelector('#clima-home')); },
    acciones: {
      abrirPago: b => { R.finanzas.abrirPago(b.dataset.c, b.dataset.f); return false; },
      abrirPlan: b => { R.salud.abrirPlanDia(b.dataset.id, b.dataset.f); return false; },
      abrirCita: b => { R.salud.editarCita(b.dataset.id); return false; },
      toma: b => { R.salud.marcarToma(b.dataset.id, b.dataset.f, b.dataset.h); },
      planificar: () => { planificar(); return false; },
      abrirDev: b => { R.devocional.abrir(b.dataset.f); return false; },
      capDev: b => R.devocional.marcarCapitulo(b.dataset.p, +b.dataset.c),
      abrirMeta: b => { R.metas.abrir(b.dataset.id); return false; },
      verSemana: b => { R.metas.verSemana(b.dataset.f); return false; },
      prioridad: b => {
        const p = plan(); const x = p.prioridades[+b.dataset.i];
        if (x.taskId) { const t = db.obtener('tareas', x.taskId); if (t) R.tareas.completar(t, t.estado !== 'completada'); }
        else { x.hecho = !x.hecho; db.actualizar('planesDia', p.id, { prioridades: p.prioridades }); const clave = `pd:${p.fecha}:${+b.dataset.i}`; x.hecho ? pts.otorgar(clave, pts.PRIORIDADES.P2.min, 'Prioridad del día: ' + x.texto, 'prioridad') : pts.retirar(clave); }
      },
      evento: b => { const ev = db.obtener('eventos', b.dataset.id); const hoy = u.hoy(); const ya = ev.estado === 'completado' || (ev.completadas || []).includes(hoy); R.agenda.completar(ev, hoy, !ya); },
      tarea: b => { R.tareas.completar(db.obtener('tareas', b.dataset.id), true); },
      habitoMas: b => { R.habitos.sumar(db.obtener('habitos', b.dataset.id), u.hoy(), 1); },
      habitoMenos: b => { R.habitos.sumar(db.obtener('habitos', b.dataset.id), u.hoy(), -1); },
      habito: b => { const h = db.obtener('habitos', b.dataset.id); R.habitos.marcar(h, u.hoy(), R.habitos.estadoDia(h, u.hoy()) === 'hecho' ? null : 'hecho'); },
      entreno: () => { R.salud.editarEntreno(); return false; },
      comida: () => { R.salud.editarComida(); return false; },
      agua: b => { R.salud.sumarAgua(u.hoy(), +b.dataset.n); },
      capitulo: b => { R.devocional.marcarCapitulo(b.dataset.p, +b.dataset.c); }
    }
  };

  /** Mis metas esta semana: se lee de Metas (objetivos de la semana, sus días y sus áreas). Sin cifras inventadas. */
  function metasSemana(hoy) {
    const M = R.metas; if (!M || !M.objetivosSemana) return '';
    const f = hoy < '2027-01-01' ? '2027-01-01' : hoy; const S = M.semanaDe(f); if (!S) return '';
    const l = M.objetivosSemana(f); const deHoy = M.objetivosDia(hoy);
    const esHoy = hoy >= S.lunes && hoy <= S.domingo;
    const areas = M.AREAS.map(a => ({ a, n: l.filter(g => g.categoria === a).length }));
    const fila = g => { const p = M.progreso(g); const el = M.elementos(g); const h = el.filter(x => x.hecho).length;
      return `<button type="button" class="hm-obj" style="--c:${M.colorDe(g.categoria)}" data-acc="abrirMeta" data-id="${g.id}"><span class="hm-obj-area">${esc(g.categoria)}</span><b>${esc(g.nombre)}</b><span class="nota">${el.length ? `${h} de ${el.length} hechas` : 'sin pasos todavía'}${p !== null && g.medicion === 'cuantitativa' ? ` · ${p} %` : ''}${(g.dias || []).length ? ' · ' + g.dias.map(d => M.DIAS[d - 1][1]).join(' ') : ''}</span></button>`; };
    if (!l.length) return `<section class="tarjeta hm-metas seccion"><div class="tarjeta-cab"><div><p class="eyebrow">Mis metas · semana del ${esc(S.corta)}</p><h3>Tu semana todavía está en blanco</h3></div><button type="button" class="btn btn-sec btn-peq" data-acc="verSemana" data-f="${f}">Planificar la semana</button></div>
      <p class="nota">Elige qué objetivos del mes trabajarás esta semana y en qué días. Sin llenar todos los días.</p></section>`;
    return `<section class="tarjeta hm-metas seccion"><div class="tarjeta-cab"><div><p class="eyebrow">Mis metas · semana del ${esc(S.corta)}</p><h3>${esHoy ? (deHoy.length ? 'Hoy le dedicas tiempo a' : 'Hoy no tienes objetivos asignados') : 'Tu primera semana de 2027'}</h3></div><button type="button" class="btn btn-texto btn-peq" data-acc="verSemana" data-f="${f}">Ver la semana</button></div>
      ${esHoy && deHoy.length ? `<div class="hm-objs">${deHoy.map(fila).join('')}</div>` : esHoy ? '<p class="nota">Un día sin objetivos también es parte del plan.</p>' : ''}
      ${(() => { const resto = esHoy ? l.filter(g => !deHoy.includes(g)) : l; return resto.length ? `<details class="hm-resto" ${esHoy ? '' : 'open'}><summary>${esHoy ? 'El resto de la semana' : 'Objetivos de esa semana'} (${resto.length})</summary><div class="hm-objs">${resto.map(fila).join('')}</div></details>` : ''; })()}
      <div class="hm-areas" aria-label="Equilibrio por área">${areas.map(x => `<span class="hm-area ${x.n ? 'con' : ''}" style="--c:${M.colorDe(x.a)}" title="${esc(x.a)}: ${x.n ? x.n + ' objetivo(s)' : 'esta semana no'}">${esc(x.a)}</span>`).join('')}</div></section>`;
  }

  function copiaRecordatorio() {
    const ult = db.ajustes().ultimaCopia; const dias = ult ? u.diasEntre(u.iso(new Date(ult)), u.hoy()) : null;
    if (dias !== null && dias < 14) return '';
    return `<div class="alerta info seccion">${ic('copia')}<span>${ult ? `Tu última copia de seguridad fue hace ${dias} días.` : 'Todavía no has hecho una copia de seguridad.'}${R.nube && (R.nube.tipo === 'github' ? R.nube.conectado() : R.nube.listo) ? ` Tus datos y fotos están en ${R.nube.lugar || 'tu cuenta de Claude'}, pero una copia propia nunca sobra:` : ' Tus datos viven solo en este navegador:'} <a href="#ajustes">exporta una copia</a> de vez en cuando.</span></div>`;
  }
})();
