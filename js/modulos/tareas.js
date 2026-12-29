/* ==========================================================================
   Mis tareas · Tareas por prioridad
   Orden SIEMPRE por importancia: P1 → P2 → P3 → P4, luego fecha límite.
   Una tarea de menor prioridad solo sube si se marca "adelantar" con una
   razón escrita, que queda visible.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  const ESTADOS = { pendiente: 'Pendiente', en_curso: 'En curso', pospuesta: 'Pospuesta', bloqueada: 'Bloqueada', delegada: 'Delegada', completada: 'Completada', cancelada: 'Cancelada' };
  const CONTEXTOS = { computadora: 'Computadora', telefono: 'Teléfono', llamadas: 'Llamadas', fuera: 'Fuera de casa', tramites: 'Trámites', profunda: 'Concentración profunda', rapida: 'Actividades rápidas' };
  const CUANDO = { atr: 'Atrasadas', hoy: 'Hoy', semana: 'Esta semana', luego: 'Más adelante', sin: 'Sin fecha' };
  const PASOS_SUGERIDOS = ['Definir cómo se ve «terminada»', 'Reunir lo que necesito', 'Hacer la primera parte (45 min)', 'Hacer la segunda parte', 'Revisar y cerrar'];

  const REPETIR = { no: 'No se repite', diaria: 'Cada día', laborables: 'De lunes a viernes', semanal: 'Cada semana', mensual: 'Cada mes', anual: 'Cada año', personalizada: 'Personalizada…' };
  const UNIDADES = { dias: ['día', 'días'], semanas: ['semana', 'semanas'], meses: ['mes', 'meses'], anios: ['año', 'años'] };
  const DIAS_CORTOS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']];
  /** Campos que forman «la serie» de una tarea que se repite (lo que hereda la próxima). */
  const CAMPOS_SERIE = ['nombre', 'descripcion', 'prioridad', 'categoria', 'contexto', 'notas', 'tiempo', 'dificultad', 'objetivoId', 'otrasMetas', 'sumarArriba', 'recompensaId', 'subtareas', 'repetir', 'repCada', 'repUnidad', 'repDias', 'repHasta'];
  const CAMPOS_REGLA = ['repetir', 'repCada', 'repUnidad', 'repDias', 'repHasta'];
  const RESALTES = [['#E9B8B3', 'Rosa'], ['#CDD09A', 'Oliva'], ['#E6D3AE', 'Miel'], ['#CFA9B8', 'Malva']];
  const T = R.tareas = { ESTADOS, REPETIR, CONTEXTOS, CUANDO };
  T.lista = () => db.lista('tareas');
  T.cerrada = t => t.estado === 'completada' || t.estado === 'cancelada';
  T.abierta = t => !T.cerrada(t);
  /** Fecha que manda: la programada («Planear mi día») si es antes que la límite. */
  T.cuando = t => [t.planFecha, t.fechaLimite].filter(Boolean).sort()[0] || null;
  T.grupoFecha = t => {
    if (T.vencida(t)) return 'atr'; const f = T.cuando(t); if (!f) return 'sin';
    const hoy = u.hoy(); if (f <= hoy) return 'hoy';
    const domingo = u.sumarDias(u.lunes(hoy), 6); return f <= domingo ? 'semana' : 'luego';
  };
  /** Historial de cambios importantes de cada tarea (queda guardado en la tarea). */
  T.anotar = (id, texto) => {
    const t = db.obtener('tareas', id); if (!t) return;
    db.actualizar('tareas', id, { historial: (t.historial || []).concat({ f: new Date().toISOString(), t: texto }).slice(-80) });
  };
  T.esperando = t => t.estado === 'bloqueada' || t.estado === 'delegada' || (t.estado === 'pospuesta' && t.posponerHasta && t.posponerHasta > u.hoy());
  T.accionable = t => T.abierta(t) && !T.esperando(t);
  T.adelantada = t => !!(t.adelantar && t.razon);
  T.vencida = t => T.abierta(t) && !!t.fechaLimite && t.fechaLimite < u.hoy();
  T.orden = (a, b) => {
    const h = T.cerrada(a) - T.cerrada(b); if (h) return h;
    const ad = T.adelantada(b) - T.adelantada(a); if (ad) return ad;
    const p = String(a.prioridad || 'P3').localeCompare(String(b.prioridad || 'P3')); if (p) return p;
    const fa = a.fechaLimite || '9999', fb = b.fechaLimite || '9999'; if (fa !== fb) return fa < fb ? -1 : 1;
    return String(a.creado).localeCompare(String(b.creado));
  };
  T.ordenadas = (f = () => true) => T.lista().filter(f).sort(T.orden);
  T.limite = () => Math.max(1, Number(db.ajustes().limiteFoco) || 3);
  /* ---------- Tiempo disponible y carga del día ---------- */
  /** Minutos que dijiste tener para tareas ese día (Ajustes). null = no configurado: no se supone nada. */
  T.disponible = fecha => {
    const tt = db.ajustes().tiempoTareas; if (!tt) return null;
    const h = tt[u.diaSemana(fecha)]; return h === null || h === undefined || h === '' ? null : Math.round(+h * 60);
  };
  /** Minutos de una tarea: los de su horario planeado (desde–hasta) o, si no, su tiempo estimado. */
  T.duracion = t => t.planHora && t.planFin && t.planFin > t.planHora ? u.minutos(t.planFin) - u.minutos(t.planHora) : (+t.tiempo || 0);
  T.delDia = fecha => T.lista().filter(t => T.accionable(t) && (t.planFecha === fecha || (!t.planFecha && t.fechaLimite === fecha)));
  /** Carga: tareas programadas o que vencen ese día, sumando solo las que tienen tiempo estimado. */
  T.carga = (fecha, lista = T.delDia(fecha)) => {
    const con = lista.filter(t => T.duracion(t) > 0);
    const requerido = con.reduce((a, t) => a + T.duracion(t), 0), disponible = T.disponible(fecha);
    const nivel = disponible === null ? 'sin' : disponible === 0 ? (requerido ? 'sobre' : 'libre') : requerido > disponible ? 'sobre' : requerido >= disponible * 0.8 ? 'justo' : 'bien';
    return { fecha, tareas: lista, requerido, disponible, sinEstimar: lista.length - con.length, nivel };
  };
  T.horas = min => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`; };

  /* ---------- Foco inteligente: recomienda, pero tú decides ---------- */
  const PESO_PRI = { P1: 40, P2: 28, P3: 14, P4: 4 };
  T.puntaje = t => {
    const hoy = u.hoy(), r = []; let p = PESO_PRI[t.prioridad] || 14;
    if (T.adelantada(t)) { p += 1000; r.push('La adelantaste: ' + t.razon); }
    if (T.vencida(t)) { const d = u.diasEntre(t.fechaLimite, hoy); p += 25 + Math.min(d, 10); r.push(`Atrasada ${d} día${d === 1 ? '' : 's'}`); }
    else if (t.fechaLimite) {
      const d = u.diasEntre(hoy, t.fechaLimite);
      if (d === 0) { p += 25; r.push('Vence hoy'); } else if (d <= 3) { p += 10; r.push(`Vence en ${d} día${d === 1 ? '' : 's'}`); } else if (d <= 7) p += 4;
    }
    if (t.planFecha === hoy) { p += 20; r.push('Está en tu plan de hoy'); }
    if (t.estado === 'en_curso') { p += 8; r.push('Ya la empezaste'); }
    const meta = t.objetivoId ? db.obtener('metas', t.objetivoId) : null;
    if (meta) { p += 6; r.push('Te acerca a «' + u.recorte(meta.nombre, 32) + '»'); }
    const edad = t.creado ? u.diasEntre(u.iso(new Date(t.creado)), hoy) : 0;
    if (edad >= 14) { p += Math.min(Math.floor(edad / 14) * 2, 8); r.push(`Lleva ${edad} días esperando`); }
    if (t.prioridad === 'P1' || t.prioridad === 'P2') r.unshift(pts.PRIORIDADES[t.prioridad].n);
    return { p, razones: r };
  };
  /** Recomendación del foco de hoy: primero las que tú pusiste, luego las de mayor puntaje que caben en tu tiempo. */
  T.recomendar = () => {
    const hoy = u.hoy(), lim = T.limite(), disp = T.disponible(hoy);
    const acc = T.lista().filter(T.accionable);
    const fijadas = acc.filter(t => t.focoFecha === hoy).map(t => Object.assign({ t, fijada: true }, T.puntaje(t))).sort((a, b) => b.p - a.p);
    let resto = acc.filter(t => t.focoFecha !== hoy && t.fueraFocoFecha !== hoy).map(t => Object.assign({ t }, T.puntaje(t)));
    let libre = disp === null ? null : disp - fijadas.reduce((a, x) => a + (+x.t.tiempo || 0), 0);
    const out = [...fijadas];
    if (libre !== null) resto.forEach(x => {
      const m = +x.t.tiempo || 0;
      if (m && m > libre && x.p < 1000) x.p -= 12; else if (m && m <= libre) x.razones.push('Cabe en tu tiempo de hoy');
      if (x.t.dificultad === 'dificil' && libre < 90) x.p -= 5;
    });
    resto.sort((a, b) => b.p - a.p || T.orden(a.t, b.t));
    for (const x of resto) {
      if (out.length >= lim) break;
      out.push(x); if (libre !== null) libre -= (+x.t.tiempo || 0);
    }
    return out;
  };
  T.foco = () => T.recomendar().map(x => x.t);
  T.esGrande = t => !(t.subtareas || []).length && T.abierta(t) && !t.noDividir && ((+t.tiempo || 0) >= 120 || t.dificultad === 'dificil');
  T.importantesHoy = () => T.lista().filter(t => T.accionable(t) && (t.prioridad === 'P1' || t.prioridad === 'P2') && t.fechaLimite && t.fechaLimite <= u.hoy());

  /** Próxima fecha de una tarea que se repite (nunca antes de hoy). */
  T.siguienteFecha = (base, regla) => {
    const r = typeof regla === 'string' ? { repetir: regla } : (regla || {});
    const rep = r.repetir, cada = Math.max(1, Math.round(+r.repCada || 1)), uni = r.repUnidad || 'dias';
    const dias = (r.repDias || []).map(Number);
    const hoy = u.hoy(); let f = base, n = 0, g = 0;
    do {
      n++;
      if (rep === 'mensual') f = u.sumarMeses(base, n);
      else if (rep === 'anual') f = u.sumarMeses(base, 12 * n);
      else if (rep === 'semanal') f = u.sumarDias(f, 7);
      else if (rep === 'personalizada') {
        if (uni === 'meses') f = u.sumarMeses(base, cada * n);
        else if (uni === 'anios') f = u.sumarMeses(base, 12 * cada * n);
        else if (uni === 'semanas' && dias.length) {
          // Días marcados de la semana, cada N semanas contando desde la semana de la fecha base
          const l0 = u.lunes(base);
          do { f = u.sumarDias(f, 1); } while (!(dias.includes(u.diaSemana(f)) && (Math.round(u.diasEntre(l0, u.lunes(f)) / 7) % cada === 0)) && g++ < 3000);
        }
        else f = u.sumarDias(f, uni === 'semanas' ? 7 * cada : cada);
      }
      else { f = u.sumarDias(f, 1); if (rep === 'laborables') while ([0, 6].includes(u.diaSemana(f))) f = u.sumarDias(f, 1); }
    } while (f < hoy && g++ < 3000);
    return f;
  };
  const repite = t => t.repetir && t.repetir !== 'no';
  T.repite = repite;
  /** Texto de la regla: «Cada 2 semanas: lun y jue · hasta 30 jun». */
  T.textoRegla = t => {
    if (!repite(t)) return REPETIR.no;
    let x;
    if (t.repetir !== 'personalizada') x = REPETIR[t.repetir];
    else {
      const n = Math.max(1, Math.round(+t.repCada || 1)), un = UNIDADES[t.repUnidad || 'dias'] || UNIDADES.dias;
      x = n === 1 ? `Cada ${un[0]}` : `Cada ${n} ${un[1]}`;
      if ((t.repUnidad === 'semanas') && (t.repDias || []).length) x += ': ' + DIAS_CORTOS.filter(([k]) => t.repDias.includes(k)).map(([, d]) => d.toLowerCase()).join(', ');
    }
    if (t.repHasta) x += ' · hasta ' + u.fmtFecha(t.repHasta, 'corta');
    if (t.repPausada) x += ' · en pausa';
    return x;
  };

  /* ---------- Aporte a una meta: solo el que tú eliges (nunca automático) ---------- */
  T.APORTES = { ninguno: 'La acompaña (no cambia su avance)', paso: 'Cuenta como un paso del plan', numero: 'Suma a su indicador numérico' };
  /** Aporte de una tarea a su meta. Las vinculadas antes de existir esta opción conservan la regla de entonces: contaban como paso. */
  T.aporte = t => !t.objetivoId ? 'ninguno' : (t.aporte || 'paso');
  /** Todas las metas de una tarea: la principal y las que también acompaña (sin duplicar la tarea). */
  T.metasDe = t => [...new Set([t.objetivoId, ...(t.otrasMetas || [])].filter(Boolean))];
  function aplicarAporte(t) {
    if (!t || T.aporte(t) !== 'numero' || t.aporteAplicado) return;
    const m = db.obtener('metas', t.objetivoId), n = +t.aporteCant; if (!m || !(n > 0)) return;
    const r = R.metas.sumar(m, n, `Tarea completada: ${t.nombre}`);
    if (!r) { T.anotar(t.id, `No sumó a «${m.nombre}»: su indicador principal no tiene valor inicial ni registros, o se lee de otra sección.`); return; }
    T.anotar(t.id, `Sumó ${u.num(n, 2)} ${r.unidad} a «${m.nombre}» (queda en ${u.num(r.nuevo, 2)})`.replace(/\s+/g, ' '));
    // El mismo resultado se refleja arriba (mes, trimestre, año) si así lo elegiste: es un solo hecho visto en cada periodo, no un ingreso nuevo.
    const cadena = [];
    if (t.sumarArriba !== false && R.metas.cadenaArriba) R.metas.cadenaArriba(m).forEach(({ meta, ind }) => {
      const x = R.metas.sumarIndicador(meta, ind, n, `Tarea completada: ${t.nombre}`);
      if (x) { cadena.push({ metaId: meta.id, indId: ind.id }); T.anotar(t.id, `También sumó ${u.num(n, 2)} en «${ind.nombre}» de «${meta.nombre}» (queda en ${u.num(x.nuevo, 2)})`); }
      else T.anotar(t.id, `No sumó en «${meta.nombre}»: «${ind.nombre}» todavía no tiene valor inicial.`);
    });
    db.actualizar('tareas', t.id, { aporteAplicado: { metaId: m.id, cant: n, cadena } });
  }
  T.revertirAporte = t => {
    if (!t || !t.aporteAplicado) return;
    const { metaId, cant } = t.aporteAplicado, m = db.obtener('metas', metaId);
    if (m) { const r = R.metas.sumar(m, -cant, `Se restó al desmarcar la tarea: ${t.nombre}`); if (r) T.anotar(t.id, `Se restaron ${u.num(cant, 2)} de «${m.nombre}» al desmarcarla (queda en ${u.num(r.nuevo, 2)})`); }
    (t.aporteAplicado.cadena || []).forEach(({ metaId: id, indId }) => { const mm = db.obtener('metas', id); const ind = mm && (mm.indicadores || []).find(x => x.id === indId); if (ind) { const r = R.metas.sumarIndicador(mm, ind, -cant, `Se restó al desmarcar la tarea: ${t.nombre}`); if (r) T.anotar(t.id, `También se restaron ${u.num(cant, 2)} en «${mm.nombre}»`); } });
    db.actualizar('tareas', t.id, { aporteAplicado: null });
  };

  T.completar = (t, hecho = true) => {
    if (hecho) {
      db.actualizar('tareas', t.id, { estado: 'completada', completadaEn: u.hoy(), estadoPrevio: t.estado });
      pts.otorgar('t:' + t.id, pts.deTarea(t), 'Tarea: ' + t.nombre, (t.prioridad === 'P1' || t.prioridad === 'P2') ? 'prioridad' : 'tarea');
      T.anotar(t.id, 'Completada');
      T.metasDe(t).forEach(id => { const g = db.obtener('metas', id); if (g && R.metas.nuevo(g)) R.metas.anotar(id, `Tarea completada: ${t.nombre}`); });
      aplicarAporte(db.obtener('tareas', t.id));
      // Si se repite, aparece sola la próxima (una sola vez por tarea)
      if (repite(t) && !t.siguienteId && t.repPausada) {
        T.anotar(t.id, 'No se creó la próxima: la repetición está en pausa');
        ui.toast('Lista. La repetición está en pausa: no se creó la próxima.');
      } else if (repite(t) && !t.siguienteId) {
        // La próxima hereda la serie (si esta vez se cambió algo «solo esta vez», hereda lo de siempre)
        const plantilla = Object.assign({}, t, t.serie || {});
        const fecha = T.siguienteFecha(t.fechaRitmo || t.fechaLimite || u.hoy(), plantilla);
        if (plantilla.repHasta && fecha > plantilla.repHasta) {
          T.anotar(t.id, 'Era la última: la repetición terminó el ' + u.fmtFecha(plantilla.repHasta));
          ui.toast('Lista. Era la última vez: la repetición terminó.');
        } else {
          const copia = {};
          Object.keys(plantilla).forEach(k => { if (!['id', 'creado', 'actualizado', 'completadaEn', 'estadoPrevio', 'siguienteId', 'planFecha', 'planHora', 'posponerHasta', 'motivoPosponer', 'ejemplo', 'historial', 'vecesPospuesta', 'vecesReprogramada', 'adelantar', 'razon', 'serie', 'fechaRitmo', 'focoFecha', 'fueraFocoFecha', 'canceladaEn', 'resalte', 'sticker', 'stickerColor', 'aporteAplicado', 'planFin', 'tiempoReal', 'quietaRevisada', 'descartada'].includes(k)) copia[k] = plantilla[k]; });
          copia.historial = [{ f: new Date().toISOString(), t: 'Creada al completar la anterior (se repite)' }];
          Object.assign(copia, { estado: 'pendiente', anteriorId: t.id, serieId: t.serieId || t.id, fechaLimite: fecha, subtareas: (plantilla.subtareas || []).map(x => ({ id: u.id(), texto: x.texto || x, hecho: false })) });
          const n = db.crear('tareas', copia); db.actualizar('tareas', t.id, { siguienteId: n.id, serieId: t.serieId || t.id });
          ui.toast(`¡Lista! La próxima vez queda para el ${u.fmtFecha(copia.fechaLimite)}.`);
        }
      }
    } else {
      db.actualizar('tareas', t.id, { estado: t.estadoPrevio && t.estadoPrevio !== 'completada' ? t.estadoPrevio : 'pendiente', completadaEn: null });
      pts.retirar('t:' + t.id);
      T.anotar(t.id, 'Marcada otra vez como pendiente');
      T.metasDe(t).forEach(id => { const g = db.obtener('metas', id); if (g && R.metas.nuevo(g)) R.metas.anotar(id, `Tarea marcada otra vez como pendiente: ${t.nombre}`); });
      T.revertirAporte(db.obtener('tareas', t.id));
      // Al desmarcarla se quita la próxima que se había creado (si aún no se tocó)
      if (t.siguienteId) {
        const sig = db.obtener('tareas', t.siguienteId);
        if (sig && sig.estado !== 'completada' && !sig.siguienteId) db.eliminar('tareas', sig.id);
        db.actualizar('tareas', t.id, { siguienteId: null });
      }
    }
  };

  /* ---------- Anotar rápido: entiende fecha, prioridad, #categoría, tiempo y repetición ---------- */
  T.interpretar = texto => {
    let s = ' ' + String(texto || '').trim() + ' '; const r = { dudas: [] }; let m;
    const quitar = re => { const x = s.match(re); if (x) s = s.replace(re, ' '); return x; };
    if ((m = quitar(/\s[pP]([1-4])(?=\s)/))) r.prioridad = 'P' + m[1];
    if ((m = quitar(/\s(?:cada|todos\s+los|todas\s+las)\s+(\d+)\s+(d[ií]as?|semanas?|mes(?:es)?|a[ñn]os?)(?=\s)/i))) {
      const n = +m[1], w = u.normal(m[2]); r.repetir = 'personalizada'; r.repCada = n;
      r.repUnidad = w.startsWith('d') ? 'dias' : w.startsWith('s') ? 'semanas' : w.startsWith('m') ? 'meses' : 'anios';
    }
    else if ((m = quitar(/\s(?:cada|todos\s+los)\s+((?:(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?)(?:\s*,\s*|\s+y\s+)?)+)(?=\s)/i))) {
      const nom = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
      r.repetir = 'personalizada'; r.repCada = 1; r.repUnidad = 'semanas';
      r.repDias = [...new Set(u.normal(m[1]).split(/\s*,\s*|\s+y\s+|\s+/).map(x => x.replace(/^(sabado|domingo)s$/, '$1')).map(x => String(nom.indexOf(x))).filter(x => x !== '-1'))];
    }
    else if (quitar(/\s(?:cada\s+d[ií]a|diari[oa]|todos\s+los\s+d[ií]as)(?=\s)/i)) r.repetir = 'diaria';
    else if (quitar(/\s(?:de\s+lunes\s+a\s+viernes|d[ií]as\s+laborables)(?=\s)/i)) r.repetir = 'laborables';
    else if (quitar(/\s(?:cada\s+semana|semanal(?:mente)?)(?=\s)/i)) r.repetir = 'semanal';
    else if (quitar(/\s(?:cada\s+mes|mensual(?:mente)?)(?=\s)/i)) r.repetir = 'mensual';
    else if (quitar(/\s(?:cada\s+a[ñn]o|anual(?:mente)?)(?=\s)/i)) r.repetir = 'anual';
    if ((m = quitar(/\s(\d+(?:[.,]\d+)?)\s?(h|hr|hrs|horas?|min|mins|minutos?)(?=\s)/i))) { const n = parseFloat(m[1].replace(',', '.')); r.tiempo = Math.round(/^h/i.test(m[2]) ? n * 60 : n); }
    const hoy = u.hoy(), dos = n => String(n).padStart(2, '0');
    if (quitar(/\s(?:para\s+)?pasado\s+ma[ñn]ana(?=\s)/i)) r.fechaLimite = u.sumarDias(hoy, 2);
    else if (quitar(/\s(?:para\s+)?ma[ñn]ana(?=\s)/i)) r.fechaLimite = u.sumarDias(hoy, 1);
    else if (quitar(/\s(?:para\s+)?hoy(?=\s)/i)) r.fechaLimite = hoy;
    else if ((m = quitar(/\s(?:para\s+)?(?:el\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=\s)/i))) {
      const obj = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'].indexOf(u.normal(m[1]));
      let x = u.sumarDias(hoy, 1); while (u.diaSemana(x) !== obj) x = u.sumarDias(x, 1); r.fechaLimite = x;
      r.dudas.push(`«${m[1]}» lo tomé como el próximo: ${u.fmtFecha(x, 'larga')}.`);
    } else if ((m = quitar(/\s(?:para\s+)?(?:el\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/))) {
      const d = +m[1], mo = +m[2]; let y = m[3] ? +m[3] : 0; if (y && y < 100) y += 2000;
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        if (!y) { y = +hoy.slice(0, 4); if (`${y}-${dos(mo)}-${dos(d)}` < hoy) y++; r.dudas.push(`No escribiste el año: supuse ${y}.`); }
        r.fechaLimite = `${y}-${dos(mo)}-${dos(d)}`;
      }
    }
    if ((m = quitar(/\s#([A-Za-zÁÉÍÓÚÑáéíóúñü]+)(?=\s)/))) {
      const k = u.normal(m[1]); const junto = c => u.normal(c).replace(/\s+/g, '');
      const c = Object.keys(R.CATEGORIAS).find(c => junto(c) === k) || Object.keys(R.CATEGORIAS).find(c => junto(c).startsWith(k));
      if (c) r.categoria = c; else { r.sinCategoria = m[1]; r.dudas.push(`No encontré la categoría «${m[1]}»: elígela al confirmar.`); }
    }
    // Expresiones de fecha que no interpreto sin preguntar
    const amb = s.match(/\b(pr[oó]xima\s+semana|la\s+semana\s+que\s+viene|fin\s+de\s+mes|este\s+fin\s+de\s+semana|fin\s+de\s+semana|el\s+\d{1,2}(?![\d\/])|en\s+\d+\s+d[ií]as|luego|pronto|despu[eé]s)\b/i);
    if (amb) r.dudas.push(`No interpreté «${amb[1]}» como fecha: elígela al confirmar.`);
    const nom = s.replace(/\s+/g, ' ').trim(); r.nombre = nom.charAt(0).toUpperCase() + nom.slice(1);
    return r;
  };
  T.describir = r => {
    if (!r.nombre) return 'Escribe y pulsa Enter: se guarda en tu Inbox. Puedes agregar: hoy, mañana, el lunes, 15/1 · p1 a p4 · #categoría · 30min o 2h · cada día, cada semana, cada mes.';
    const p = [`«${r.nombre}»`]; if (r.prioridad) p.push(r.prioridad); if (r.categoria) p.push(r.categoria);
    if (r.fechaLimite) p.push(u.fmtFecha(r.fechaLimite, 'larga'));
    if (r.tiempo) p.push(u.num(r.tiempo) + ' min');
    if (r.repetir) p.push(T.textoRegla(r).toLowerCase());
    return 'Entendí: ' + p.join(' · ') + (r.dudas.length ? ' · Revisa: ' + r.dudas.join(' ') : '');
  };

  const HORIZ = { anual: 'Anual', trimestral: 'Trimestral', mensual: 'Mensual', semanal: 'Semanal' };
  const opMetas = () => [['', '— Ninguno —'], ...db.lista('metas').filter(m => R.metas.vigente(m) || m.id === (opMetas.actual || '')).sort((a, b) => Object.keys(HORIZ).indexOf(a.tipo) - Object.keys(HORIZ).indexOf(b.tipo)).map(m => [m.id, R.metas.etiqueta ? R.metas.etiqueta(m) : `${HORIZ[m.tipo] || 'Meta'} · ${m.nombre}`])];
  const opOtras = () => R.metas.opcionesTarea(opOtras.actual || []).map(m => [m.id, R.metas.etiqueta(m)]);
  const opProyectos = () => [['', '— Sin proyecto —'], ...db.lista('proyectos').filter(p => p.estado !== 'terminado').map(p => [p.id, `${p.nombre} · ${p.area || 'Otros proyectos'}`])];
  const opRecompensas = () => [['', '— Ninguna —'], ...db.lista('recompensas').map(r => [r.id, `${r.nombre} (${r.costo} pts)`])];

  T.campos = () => [
    { k: 'nombre', l: 'Nombre', req: true, ph: 'Ej.: Enviar propuesta a cliente' },
    { k: 'descripcion', l: 'Descripción', t: 'textarea' },
    { k: 'prioridad', l: 'Prioridad', t: 'select', op: Object.entries(pts.PRIORIDADES).map(([k, v]) => [k, v.n]), def: 'P3', ancho: 'medio', ayuda: 'P1 urgente o con consecuencias · P2 acerca a tus objetivos · P3 puede esperar · P4 opcional u ocio.' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: R.catOpciones, def: 'Personal', ancho: 'medio' },
    { k: 'contexto', l: 'Contexto', t: 'select', op: [['', '— Sin contexto —'], ...Object.entries(CONTEXTOS)], ancho: 'medio', ayuda: 'Dónde o cómo se hace: te ayuda a filtrar.' },
    { k: 'notas', l: 'Notas', t: 'textarea', filas: 2, ancho: 'medio' },
    { k: 'fechaLimite', l: 'Fecha límite', t: 'date', ancho: 'tercio' },
    { k: 'tiempo', l: 'Tiempo estimado (min)', t: 'number', min: 0, ancho: 'tercio' },
    { k: 'tiempoReal', l: 'Tiempo real (min, opcional)', t: 'number', min: 0, ancho: 'tercio', ayuda: 'Lo que de verdad te llevó.' },
    { k: 'dificultad', l: 'Dificultad', t: 'select', op: ui.opciones(pts.DIFICULTAD), def: 'facil', ancho: 'tercio' },
    { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS), def: 'pendiente', ancho: 'tercio' },
    { k: 'repetir', l: 'Se repite', t: 'select', op: ui.opciones(REPETIR), def: 'no', ancho: 'tercio', ayuda: 'Al completarla aparece sola la próxima.' },
    { k: 'repCada', l: 'Cada cuánto', t: 'number', min: 1, paso: 1, def: 1, ancho: 'tercio' },
    { k: 'repUnidad', l: 'Unidad', t: 'select', op: Object.entries(UNIDADES).map(([k, v]) => [k, u.cap(v[1])]), def: 'semanas', ancho: 'tercio' },
    { k: 'repDias', l: 'Qué días de la semana (opcional)', t: 'chips', op: DIAS_CORTOS, ayuda: 'Si no marcas ninguno, se repite el mismo día de la semana.' },
    { k: 'repHasta', l: 'Repetir hasta (opcional)', t: 'date', ancho: 'tercio', ayuda: 'Vacío = sin fin.' },
    { k: 'planFecha', l: 'En mi día (opcional)', t: 'date', ancho: 'tercio', ayuda: 'El día en que la harás. Aparece en tu agenda.' },
    { k: 'planHora', l: 'Desde', t: 'time', ancho: 'tercio' },
    { k: 'planFin', l: 'Hasta', t: 'time', ancho: 'tercio' },
    { k: 'proyectoId', l: 'Proyecto', t: 'select', op: opProyectos, ancho: 'tercio' },
    { k: 'objetivoId', l: 'Objetivo relacionado', t: 'select', op: opMetas, ancho: 'tercio' },
    { k: 'aporte', l: '¿Cómo aporta a ese objetivo?', t: 'select', op: () => Object.entries(T.APORTES), def: 'ninguno', ancho: 'tercio', ayuda: 'Tú decides si al completarla avanza el objetivo.' },
    { k: 'aporteCant', l: 'Cuánto suma al completarla', t: 'number', min: 0, ancho: 'tercio' },
    { k: 'sumarArriba', l: 'Sumar también en el mes, el trimestre y el año', t: 'check', def: true, ancho: 'completo' },
    { k: 'otrasMetas', l: 'También acompaña a (opcional)', t: 'chips', op: opOtras, ayuda: 'La misma tarea, sin duplicarla: aparece en cada una de estas metas y queda en su historial al completarla. No cambia su avance.' },
    { k: 'recompensaId', l: 'Recompensa asignada', t: 'select', op: opRecompensas, ancho: 'tercio', ayuda: 'Un premio de tu tienda que te darás al terminarla.' },
    { k: 'subtareas', l: 'Subtareas', t: 'lineas', filas: 3 },
    { k: 'adelantar', l: 'Ponerla por encima de tareas más importantes', t: 'check', ancho: 'medio' },
    { k: 'razon', l: 'Razón para adelantarla', ancho: 'medio', ph: 'Obligatoria si la adelantas' }
  ];

  const fmtF = f => f ? u.fmtFecha(f) : 'sin fecha';
  /** Lista legible de lo que cambió (para el historial). */
  function cambios(t, v) {
    const c = [];
    if (t.prioridad !== v.prioridad) c.push(`Prioridad: ${t.prioridad || '—'} → ${v.prioridad}`);
    if ((t.fechaLimite || null) !== (v.fechaLimite || null)) c.push(`Fecha límite: ${fmtF(t.fechaLimite)} → ${fmtF(v.fechaLimite)}`);
    if (t.estado !== v.estado && v.estado !== 'completada') c.push(`Estado: ${ESTADOS[t.estado] || t.estado} → ${ESTADOS[v.estado]}`);
    if ((t.categoria || '') !== (v.categoria || '')) c.push(`Categoría: ${t.categoria || '—'} → ${v.categoria}`);
    if (T.textoRegla(t) !== T.textoRegla(Object.assign({}, t, v))) c.push(`Repetición: ${T.textoRegla(t)} → ${T.textoRegla(Object.assign({}, t, v))}`);
    const pl = x => x.planFecha ? u.fmtFecha(x.planFecha) + (x.planHora ? ' ' + u.fmtHora(x.planHora) + (x.planFin ? '–' + u.fmtHora(x.planFin) : '') : '') : 'sin día';
    if (pl(t) !== pl(v)) c.push(`En mi día: ${pl(t)} → ${pl(v)}`);
    if ((t.proyectoId || '') !== (v.proyectoId || '')) { const n = id => id ? ((db.obtener('proyectos', id) || {}).nombre || '—') : 'sin proyecto'; c.push(`Proyecto: ${n(t.proyectoId)} → ${n(v.proyectoId)}`); }
    if ((t.objetivoId || '') !== (v.objetivoId || '') || T.aporte(t) !== (v.aporte || 'ninguno')) { const n = id => id ? ((db.obtener('metas', id) || {}).nombre || '—') : 'ninguno'; c.push(`Objetivo: ${n(t.objetivoId)} → ${n(v.objetivoId)}${v.objetivoId ? ' (' + T.APORTES[v.aporte || 'ninguno'].toLowerCase() + ')' : ''}`); }
    { const n = id => (db.obtener('metas', id) || {}).nombre || '—'; const a = t.otrasMetas || [], b = v.otrasMetas || [];
      b.filter(id => !a.includes(id)).forEach(id => c.push(`También acompaña a: ${n(id)}`)); a.filter(id => !b.includes(id)).forEach(id => c.push(`Ya no acompaña a: ${n(id)}`)); }
    if (v.adelantar && (!t.adelantar || t.razon !== v.razon)) c.push(`Adelantada. Razón: «${v.razon}»`);
    if (!v.adelantar && t.adelantar) c.push('Ya no está adelantada');
    return c;
  }
  const historialHTML = t => {
    const h = (t && t.historial) || []; if (!t) return '';
    const cuando = f => { const d = new Date(f); return isNaN(d) ? '' : d.toLocaleString('es-DO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
    const filas = [...h].reverse().map(x => `<li><time>${esc(cuando(x.f))}</time> ${esc(x.t)}</li>`).join('');
    return `<details class="t-hist"><summary>Historial de la tarea (${h.length + 1})</summary><ol>${filas}<li><time>${esc(cuando(t.creado))}</time> Creada</li></ol></details>`;
  };

  /** Formulario de tarea. opciones: titulo, aviso (HTML arriba), alGuardar(tarea) al crearla. */
  T.editar = (id, defaults = {}, { titulo, aviso, alGuardar } = {}) => {
    const t = id ? db.obtener('tareas', id) : null;
    opMetas.actual = t ? t.objetivoId : (defaults.objetivoId || '');
    opOtras.actual = t ? (t.otrasMetas || []) : (defaults.otrasMetas || []);
    const enSerie = t && repite(t) && T.abierta(t);
    const campos = T.campos();
    if (enSerie) campos.unshift({ k: 'alcance', l: 'Esta tarea se repite. Lo que cambies aquí aplica a:', t: 'select', op: [['esta', 'Solo esta vez'], ['futuras', 'Esta vez y las próximas']], def: 'esta', ayuda: 'Las veces anteriores ya completadas nunca cambian. Un cambio en la forma de repetirse siempre aplica a las próximas.' });
    ui.editar({
      titulo: t ? 'Editar tarea' : (titulo || 'Nueva tarea'), ancho: 'ancho', campos,
      valores: t ? Object.assign({}, t, { alcance: 'esta', aporte: T.aporte(t), sumarArriba: t.sumarArriba !== false }) : Object.assign({ prioridad: 'P3', categoria: 'Personal', dificultad: 'facil', estado: 'pendiente', sumarArriba: true }, defaults),
      extraHTML: historialHTML(t),
      alAbrir: (m, form) => {
        if (aviso) form.insertAdjacentHTML('afterbegin', `<div class="alerta suave t-aviso">${aviso}</div>`);
        const sel = form.querySelector('#f-repetir'), unidad = form.querySelector('#f-repUnidad');
        const caja = k => form.querySelector('#f-' + k)?.closest('.form-campo');
        const ver = () => {
          const p = sel.value === 'personalizada', r = sel.value !== 'no';
          ['repCada', 'repUnidad'].forEach(k => { if (caja(k)) caja(k).hidden = !p; });
          if (caja('repDias')) caja('repDias').hidden = !(p && unidad.value === 'semanas');
          if (caja('repHasta')) caja('repHasta').hidden = !r;
        };
        sel.addEventListener('change', ver); unidad.addEventListener('change', ver); ver();
        const obj = form.querySelector('#f-objetivoId'), ap = form.querySelector('#f-aporte');
        const verAporte = () => {
          if (caja('aporte')) caja('aporte').hidden = !obj.value;
          if (caja('aporteCant')) caja('aporteCant').hidden = !(obj.value && ap.value === 'numero');
          const m = obj.value && db.obtener('metas', obj.value), et = caja('aporteCant') && caja('aporteCant').querySelector('label');
          const un = m ? (R.metas.nuevo(m) ? (R.metas.principal(m) || {}).unidad : m.metaUnidad) : '';
          if (et) et.textContent = 'Cuánto suma al completarla' + (un ? ` (${un})` : '');
          const cad = m && R.metas.cadenaArriba ? R.metas.cadenaArriba(m) : [];
          if (caja('sumarArriba')) { caja('sumarArriba').hidden = !(obj.value && ap.value === 'numero' && cad.length);
            const l = caja('sumarArriba').querySelector('label span:last-child') || caja('sumarArriba').querySelector('label'); if (l && cad.length) l.textContent = 'Sumar también en: ' + cad.map(x => R.metas.etiqueta(x.meta).split(' · ')[0]).join(', '); }
          form.querySelectorAll('#f-otrasMetas input').forEach(i => { i.closest('.chip-sel').hidden = i.value === obj.value; });
        };
        obj.addEventListener('change', verAporte); ap.addEventListener('change', verAporte); verAporte();
      },
      guardar: v => {
        if (v.adelantar && !v.razon) return 'Para poner una tarea por encima de otras más importantes escribe la razón.';
        if ((v.planHora || v.planFin) && !v.planFecha) return 'Para ponerle hora, elige también el día en «En mi día».';
        if (v.planFin && !v.planHora) return 'Escribe también la hora de inicio («Desde»).';
        if (v.planHora && v.planFin && v.planFin <= v.planHora) return 'La hora «Hasta» debe ser después de «Desde».';
        if (!v.objetivoId) { v.aporte = 'ninguno'; v.aporteCant = null; }
        v.otrasMetas = (v.otrasMetas || []).filter(id => id !== v.objetivoId);
        if (t && t.aporteAplicado && (t.sumarArriba !== false) !== (v.sumarArriba !== false)) return 'Esta tarea ya sumó a sus indicadores. Para cambiar dónde suma, márcala primero como pendiente (se restará) y luego edítala.';
        if (v.aporte === 'numero') {
          const m = db.obtener('metas', v.objetivoId);
          if (!(+v.aporteCant > 0)) return 'Escribe cuánto suma al indicador al completarla (mayor que 0).';
          if (m && !R.metas.nuevo(m) && !m.metaObjetivo) return `«${m.nombre}» no tiene meta numérica. Ponle una en Metas o elige otra forma de aportar.`;
          if (m && R.metas.nuevo(m)) { const ind = R.metas.principal(m); if (!ind) return `«${m.nombre}» no tiene indicador principal. Agrégalo en Metas o elige otra forma de aportar.`; if (ind.fuente) return `El indicador de «${m.nombre}» se lee de otra sección: no se le puede sumar desde una tarea.`; if (!R.metas.actual(ind) && R.metas.inicialDe(ind) === null) return `El indicador «${ind.nombre}» de «${m.nombre}» todavía no tiene valor inicial. Complétalo en Metas para que esta tarea pueda sumarle.`; }
        } else v.aporteCant = null;
        if (t && t.aporteAplicado && (v.objetivoId !== t.objetivoId || v.aporte !== 'numero' || +v.aporteCant !== +t.aporteAplicado.cant)) return 'Esta tarea ya sumó a su indicador. Para cambiar cómo aporta, márcala primero como pendiente (se restará) y luego edítala.';
        if (!v.adelantar) v.razon = '';
        if (v.repetir === 'personalizada' && !(v.repCada >= 1)) return 'Escribe cada cuánto se repite (1 o más).';
        if (v.repetir !== 'personalizada') { v.repCada = null; v.repDias = []; }
        if (v.repetir === 'no') v.repHasta = null;
        if (v.repHasta && v.fechaLimite && v.repHasta < v.fechaLimite) return 'La fecha «repetir hasta» no puede ser antes de la fecha límite.';
        const alcance = v.alcance; delete v.alcance;
        if (enSerie) {
          const cambioRegla = CAMPOS_REGLA.some(k => JSON.stringify(t[k] ?? null) !== JSON.stringify(v[k] ?? null));
          const cambioSerie = CAMPOS_SERIE.some(k => JSON.stringify(t[k] ?? null) !== JSON.stringify(v[k] ?? null));
          const base = Object.assign({}, t, t.serie || {});
          if (alcance === 'futuras') { v.serie = null; v.fechaRitmo = null; if (cambioSerie) T.anotar(t.id, 'Cambio aplicado a esta vez y a las próximas'); }
          else {
            // Solo esta vez: la serie conserva lo de siempre (y la regla nueva, si cambió)
            const serie = {}; CAMPOS_SERIE.forEach(k => { serie[k] = base[k] ?? null; });
            if (cambioRegla) CAMPOS_REGLA.forEach(k => { serie[k] = v[k] ?? null; });
            v.serie = serie;
            if ((t.fechaLimite || null) !== (v.fechaLimite || null) && !t.fechaRitmo) v.fechaRitmo = t.fechaLimite || null;
            if (cambioSerie) T.anotar(t.id, 'Cambio aplicado solo a esta vez' + (cambioRegla ? ' (la forma de repetirse cambió para las próximas)' : ''));
          }
        }
        if (v.estado === 'cancelada' && (!t || t.estado !== 'cancelada')) v.canceladaEn = u.hoy();
        if (v.estado === 'completada' && (!t || t.estado !== 'completada')) {
          const n = t ? db.actualizar('tareas', t.id, Object.assign(v, { ejemplo: false, estado: t.estado })) : db.crear('tareas', Object.assign(v, { estado: 'pendiente' }));
          if (t) cambios(t, v).forEach(x => T.anotar(t.id, x)); else if (alGuardar) alGuardar(n);
          T.completar(db.obtener('tareas', n.id), true); return true;
        }
        if (t) {
          if (t.estado === 'completada' && v.estado !== 'completada') { pts.retirar('t:' + t.id); T.revertirAporte(t); }
          const c = cambios(t, v); db.actualizar('tareas', t.id, Object.assign(v, { ejemplo: false })); c.forEach(x => T.anotar(t.id, x));
        } else { const n = db.crear('tareas', v); if (alGuardar) alGuardar(n); }
        return true;
      },
      eliminar: t ? () => { pts.retirar('t:' + t.id); db.eliminar('tareas', t.id); } : null
    });
  };

  /* ---------- Pintado de una tarea ---------- */
  const estado = { vista: 'ahora', dia: null, desde: null, menu: null, pjAbiertos: new Set(), areasAbiertas: null, abiertas: new Set(), f: { q: '', cat: '', pri: '', est: '', meta: '', ctx: '', cuando: '', agr: 'fecha' } };

  const stickerHTML = t => t.sticker && R.papel && R.papel.svgForma ? `<span class="t-sticker" aria-hidden="true">${R.papel.svgForma(t.sticker, t.stickerColor || '#7A2E3A')}</span>` : '';
  const TITULO_PRI = { P1: 'Urgentes', P2: 'Importantes', P3: 'Pueden esperar', P4: 'Opcionales' };
  T.TITULO_PRI = TITULO_PRI;
  T.html = (t, { grande = false, compacta = false, razones = null, fijada = false, focoBtn = '' } = {}) => {
    const hecho = t.estado === 'completada', cancelada = t.estado === 'cancelada';
    const subs = t.subtareas || []; const subH = subs.filter(s => s.hecho).length;
    const meta = t.objetivoId ? db.obtener('metas', t.objetivoId) : null;
    const prem = t.recompensaId ? db.obtener('recompensas', t.recompensaId) : null;
    const extra = {
      bloqueada: `<span class="chip chip-mal">${ic('bloqueo')}Bloqueada${t.motivoBloqueo ? ': ' + esc(u.recorte(t.motivoBloqueo, 50)) : ''}</span>`,
      delegada: `<span class="chip chip-gris">${ic('persona')}Delegada a ${esc(t.delegadaA || '—')}</span>`,
      pospuesta: `<span class="chip chip-champ">${ic('reloj')}Pospuesta hasta ${esc(u.fmtFecha(t.posponerHasta, 'corta'))}</span>`,
      en_curso: '<span class="chip">En curso</span>',
      cancelada: `<span class="chip chip-gris">${ic('cerrar')}Cancelada${t.canceladaEn ? ' el ' + esc(u.fmtFecha(t.canceladaEn, 'corta')) : ''}</span>`
    }[t.estado] || '';
    const reactivar = !compacta && T.esperando(t) ? `<button type="button" class="btn-mini" data-acc="reanudar" data-id="${t.id}">${ic('flecha')}Reactivar</button>` : '';
    // Pistas cortas a la derecha de la línea
    const pistas = [];
    if (T.vencida(t)) pistas.push(`<span class="p-antes">desde ${esc(u.fmtFecha(t.fechaLimite, 'corta'))}</span>`);
    else if (t.planFecha && !hecho) pistas.push(`<span>${ic('agenda')}${esc(u.relativo(t.planFecha))}${t.planHora ? ' ' + esc(u.fmtHora(t.planHora)) : ''}</span>`);
    else if (t.fechaLimite && !hecho && !cancelada) pistas.push(`<span>${esc(u.relativo(t.fechaLimite))}</span>`);
    if (hecho && t.completadaEn) pistas.push(`<span>${esc(u.relativo(t.completadaEn))}</span>`);
    if ({ bloqueada: 1, delegada: 1, pospuesta: 1, en_curso: 1, cancelada: 1 }[t.estado]) pistas.push(`<span class="p-est">${esc(ESTADOS[t.estado].toLowerCase())}</span>`);
    if (repite(t)) pistas.push(`<span title="${esc(T.textoRegla(t))}">${ic(t.repPausada ? 'pausa' : 'reprogramar')}</span>`);
    if (subs.length) pistas.push(`<span title="Pasos hechos">${subH}/${subs.length}</span>`);
    if (T.esGrande(t)) pistas.push(`<span title="Tarea grande: puedes dividirla en pasos">${ic('pasos')}</span>`);
    const abierta = estado.abiertas.has(t.id) || estado.menu === t.id;
    return `<div class="tarea tq-fila franja-${t.prioridad} ${hecho ? 'hecho' : ''} ${cancelada ? 'hecho cancelada' : ''} ${T.vencida(t) ? 'atrasada' : ''} ${abierta ? 'abierta' : ''} ${grande ? 'grande-foco' : ''}" data-tarea="${t.id}" style="--cat:${R.catColor(t.categoria)}">
      ${ui.check(hecho, 'completar', `data-id="${t.id}"`, hecho ? 'Marcar como pendiente' : 'Completar tarea')}
      <div class="item-cuerpo">
        <button type="button" class="t-linea" data-acc="abrir" data-id="${t.id}" aria-expanded="${abierta}" title="Ver detalles">
          <span class="item-titulo"><span class="t-nombre ${t.resalte ? 'con-res' : ''}" ${t.resalte ? `style="--res:${esc(t.resalte)}"` : ''}>${esc(t.nombre)}</span>${stickerHTML(t)}${ui.ejemplo(t)}</span>
          <span class="t-pistas">${pistas.join('')}</span>
        </button>
        ${razones ? `<p class="por-que">${fijada ? '<b>La elegiste tú</b>' : '<b>Por qué:</b> ' + esc(razones.filter(x => !x.startsWith('La adelantaste')).join(' · ') || 'Es de lo más importante que tienes')}</p>` : ''}
        ${compacta ? '' : `<div class="t-detalle">
        <div class="item-meta">
          <span class="pri pri-${t.prioridad}" title="${esc(pts.PRIORIDADES[t.prioridad]?.n)}">${t.prioridad}</span>
          <span class="chip" style="background:${R.catColor(t.categoria)}1A;color:${R.catColor(t.categoria)}">${esc(t.categoria || '')}</span>
          ${t.fechaLimite ? (T.vencida(t) ? `<span class="vencida etq-atrasada">${ic('alerta')}<b>Atrasada</b> · venció ${esc(u.relativo(t.fechaLimite))}</span>` : `<span>${ic('agenda')}Límite: ${esc(u.relativo(t.fechaLimite))}</span>`) : ''}
          ${T.proyecto(t.proyectoId) ? `<button type="button" class="chip chip-champ" data-acc="pjVer" data-id="${t.proyectoId}">${ic('carpeta')}${esc(u.recorte(T.proyecto(t.proyectoId).nombre, 34))}</button>` : ''}
          ${t.contexto && CONTEXTOS[t.contexto] ? `<span class="chip chip-gris">${esc(CONTEXTOS[t.contexto])}</span>` : ''}
          ${t.tiempo ? `<span>${ic('reloj')}${u.num(t.tiempo)} min</span>` : ''}
          ${pts.activo() ? `<span title="Puntos al completarla">${ic('puntos')}${hecho ? '' : '+'}${pts.deTarea(t)}</span>` : ''}
          ${extra}${reactivar}
          ${repite(t) ? `<span class="chip chip-gris ${t.repPausada ? 'chip-pausa' : ''}" title="Se repite">${ic(t.repPausada ? 'pausa' : 'reprogramar')}${esc(T.textoRegla(t))}</span>` : ''}
          ${t.planFecha && !hecho ? `<span class="chip chip-champ">${ic('agenda')}En mi día: ${esc(u.relativo(t.planFecha))}${t.planHora ? ' · ' + esc(u.fmtHora(t.planHora)) : ''}</span>` : ''}
          ${meta ? `<a href="#metas" class="chip chip-champ" title="${esc(T.metasDe(t).map(id => (db.obtener('metas', id) || {}).nombre || '').join(' · '))}">${ic('metas')}${esc(u.recorte(meta.nombre, 30))}${(t.otrasMetas || []).length ? ` +${t.otrasMetas.length}` : ''}</a>` : ''}
          ${prem ? `<span class="chip chip-champ">${ic('recompensas')}${esc(prem.nombre)}</span>` : ''}
        </div>
        ${T.adelantada(t) ? `<span class="razon">Adelantada: ${esc(t.razon)}</span>` : ''}
        ${t.descripcion ? `<p class="nota" style="margin-top:6px">${esc(u.recorte(t.descripcion, 220))}</p>` : ''}
        ${t.notas ? `<p class="t-notas">${esc(u.recorte(t.notas, 240))}</p>` : ''}
        ${subs.length ? `<div class="subtareas"><span class="nota">${subH} de ${subs.length} pasos</span><span class="pasos-barra" aria-hidden="true"><i style="width:${Math.round(subH / subs.length * 100)}%"></i></span>${subs.map(s => `<div class="subtarea ${s.hecho ? 'hecho' : ''}">${ui.check(s.hecho, 'sub', `data-id="${t.id}" data-sub="${s.id}"`, 'Marcar paso')}<span>${esc(s.texto)}</span></div>`).join('')}</div>` : ''}
        ${T.esGrande(t) ? `<div class="sugerencia-fila"><button type="button" class="sugerencia" data-acc="dividir" data-id="${t.id}">${ic('pasos')}${(+t.tiempo || 0) >= 120 ? `Lleva ${T.horas(+t.tiempo)}` : 'Es difícil'}: ¿la divides en pasos pequeños?</button><button type="button" class="btn-mini" data-acc="noDividir" data-id="${t.id}">No, gracias</button></div>` : ''}
        <div class="t-botones">${focoBtn === 'quitar' ? `<button type="button" class="btn-mini" data-acc="fueraFoco" data-id="${t.id}">${ic('cerrar')}Quitar de mi foco de hoy</button>` : focoBtn === 'poner' ? `<button type="button" class="btn-mini" data-acc="alFoco" data-id="${t.id}">${ic('estrella')}Al foco de hoy</button>` : ''}<button type="button" class="btn-mini" data-acc="editar" data-id="${t.id}">${ic('editar')}Editar</button></div>
        </div>`}
      </div>
      ${compacta ? '' : `<div class="item-acc menu-acc">${ui.btnIc('menu', 'menu', 'Más acciones', `data-id="${t.id}" aria-expanded="${estado.menu === t.id}"`)}
        ${estado.menu === t.id ? menuHTML(t) : ''}</div>`}
    </div>`;
  };

  /* ---------- Notas adhesivas del foco ---------- */
  const PAPELES = ['#F2D9D5', '#EEE3C6', '#E4E6DC', '#E8DFEA'];
  const WASHI = [
    c => `<rect width="64" height="16" fill="${c}"/><path d="M0 4h64M0 12h64" stroke="#fff" stroke-width="1" stroke-dasharray="3 3"/>`,
    c => `<rect width="64" height="16" fill="${c}"/>${[8, 24, 40, 56].map(x => `<circle cx="${x}" cy="8" r="2" fill="#fff"/>`).join('')}`,
    c => `<rect width="64" height="16" fill="${c}"/>${[0, 10, 20, 30, 40, 50, 60].map(x => `<path d="M${x} 16 L${x + 8} 0" stroke="#fff" stroke-width="1.2"/>`).join('')}`,
    c => `<rect width="64" height="16" fill="${c}"/><path d="M0 8h64" stroke="#fff" stroke-width="5" opacity=".45"/>`
  ];
  function postHTML(x, i) {
    const t = x.t, subs = t.subtareas || [];
    const datos = [];
    if (T.vencida(t)) datos.push('pendiente desde ' + esc(u.fmtFecha(t.fechaLimite, 'corta')));
    else if (t.fechaLimite === u.hoy()) datos.push('<b>vence hoy</b>');
    else if (t.fechaLimite) datos.push('límite ' + esc(u.relativo(t.fechaLimite)));
    if (t.planHora && t.planFecha === u.hoy()) datos.push(esc(u.fmtHora(t.planHora)));
    if (t.tiempo) datos.push(esc(T.horas(+t.tiempo)));
    if (subs.length) datos.push(`${subs.filter(s => s.hecho).length}/${subs.length} pasos`);
    const motivo = x.fijada ? 'la elegiste tú' : (x.razones.filter(r => !r.startsWith('La adelantaste') && !/^P\d/.test(r))[0] || pts.PRIORIDADES[t.prioridad].n);
    const rot = [-2.6, 1.8, -1.2, 2.4][i % 4];
    return `<article class="postit" data-tarea="${t.id}" style="--pc:${PAPELES[i % 4]};--rot:${rot}deg">
      <svg class="washi" viewBox="0 0 64 16" aria-hidden="true">${WASHI[i % 4](RESALTES[i % 4][0])}</svg>
      <span class="post-num" aria-hidden="true">${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][i] || i + 1}</span>
      <div class="post-cab">${ui.check(false, 'completar', `data-id="${t.id}"`, 'Completar tarea')}
        <div class="item-acc menu-acc">${ui.btnIc('menu', 'menu', 'Más acciones', `data-id="${t.id}" aria-expanded="${estado.menu === t.id}"`)}${estado.menu === t.id ? menuHTML(t) : ''}</div></div>
      <button type="button" class="post-titulo" data-acc="editar" data-id="${t.id}"><span class="t-nombre">${esc(t.nombre)}</span></button>
      ${datos.length ? `<p class="post-datos">${datos[0]}</p>` : ''}
      <p class="post-porque" title="${esc(motivo)}">${esc(u.recorte(motivo.charAt(0).toLowerCase() + motivo.slice(1), 44))}</p>
      <button type="button" class="post-quitar" data-acc="fueraFoco" data-id="${t.id}" title="Quitar de mi foco de hoy" aria-label="Quitar «${esc(t.nombre)}» de mi foco de hoy">${ic('cerrar')}</button>
    </article>`;
  }

  /* ---------- Taza del tiempo del día ---------- */
  function tazaHTML(c) {
    const sin = c.disponible === null;
    const r = sin ? 0 : c.disponible ? Math.min(1, c.requerido / c.disponible) : (c.requerido ? 1 : 0);
    const alto = Math.round(40 * r), y = 76 - alto, sobre = c.nivel === 'sobre';
    const vapor = sobre ? 'var(--burdeos)' : 'var(--topo)';
    const leyenda = sin ? (c.requerido ? T.horas(c.requerido) + ' por hacer' : 'nada estimado hoy') : `${T.horas(c.requerido)} de ${T.horas(c.disponible)}`;
    return `<figure class="taza ${sobre ? 'taza-sobre' : ''}" role="img" aria-label="${sin ? 'Tiempo disponible sin configurar' : `Necesitas ${T.horas(c.requerido)} y tienes ${T.horas(c.disponible)}`}">
      <svg viewBox="0 0 84 96" aria-hidden="true">
        <clipPath id="taza-c"><path d="M12 30 h46 v34 a14 14 0 0 1 -14 14 h-18 a14 14 0 0 1 -14 -14 z"/></clipPath>
        <rect x="12" y="${y}" width="46" height="${alto + 4}" fill="${sobre ? '#C98F8F' : '#C9A877'}" opacity=".7" clip-path="url(#taza-c)" class="taza-cafe"/>
        <path d="M12 30 h46 v34 a14 14 0 0 1 -14 14 h-18 a14 14 0 0 1 -14 -14 z" fill="none" stroke="#34332F" stroke-width="1.5"/>
        <path d="M58 38 h6 a8 8 0 0 1 0 16 h-6" fill="none" stroke="#34332F" stroke-width="1.5"/>
        <path d="M6 82 h60" stroke="#A79B8C" stroke-width="1.2"/>
        <g class="vapor" fill="none" stroke="${vapor}" stroke-width="1.3" stroke-linecap="round"><path d="M26 22 q5 -6 0 -12"/><path d="M36 22 q5 -7 0 -15"/><path d="M46 22 q5 -6 0 -12"/></g>
        ${sobre ? '<path d="M58 34 q4 6 0 10" stroke="#7A2E3A" fill="none" stroke-width="1.4"/><circle cx="58" cy="48" r="1.8" fill="#7A2E3A"/>' : ''}
      </svg>
      <figcaption>${leyenda}</figcaption></figure>`;
  }
  function mensajeDia(c) {
    if (c.disponible === null) return `<p class="tq-mano tq-msg">↳ ¿cuánto tiempo tienes hoy para tareas? ${ui.btn('Dímelo aquí', 'irAjustes', { clase: 'btn-texto btn-peq', icono: 'reloj' })}</p>`;
    const m = { bien: 'tu día está bien: hay espacio para respirar', justo: 'tu día está justo: deja un respiro', sobre: `hoy tienes más de lo que cabe (te faltan ${T.horas(c.requerido - c.disponible)}): elige con calma y protege tu descanso`, libre: 'hoy lo marcaste sin tiempo para tareas' }[c.nivel];
    return `<p class="tq-mano tq-msg ${c.nivel === 'sobre' ? 'tq-msg-sobre' : ''}">↳ ${m}</p>`;
  }

  function menuHTML(t) {
    const b = (acc, icono, txt, cls = '') => `<button type="button" data-acc="${acc}" data-id="${t.id}" class="${cls}">${ic(icono)}${txt}</button>`;
    return `<div class="menu-acc-lista">${b('editar', 'editar', 'Editar')}${b('resaltar', 'texto', 'Resaltar')}${b('sticker', 'estrella', 'Ponerle un sticker')}
      ${T.abierta(t) ? b('dividir', 'pasos', 'Dividir en pasos') + b('posponer', 'reloj', 'Posponer') + b('reprogramar', 'reprogramar', 'Reprogramar fecha') + b('delegar', 'persona', 'Delegar')
        + (t.estado === 'bloqueada' ? b('reanudar', 'flecha', 'Desbloquear') : b('bloquear', 'bloqueo', 'Marcar bloqueada'))
        + (t.estado === 'pospuesta' || t.estado === 'delegada' ? b('reanudar', 'flecha', 'Volver a pendiente') : '')
        + (t.estado !== 'en_curso' && t.estado !== 'bloqueada' ? b('enCurso', 'pausa', 'Marcar en curso') : '')
        + (repite(t) ? (t.repPausada ? b('repReanudar', 'flecha', 'Reanudar la repetición') : b('repPausar', 'pausa', 'Pausar la repetición')) + b('repTerminar', 'cerrar', 'Terminar la repetición') : '')
        + b('cancelar', 'cerrar', 'Cancelar tarea') + b('descartar', 'borrar', 'Descartar (ya no es necesaria)') : ''}
      ${t.estado === 'cancelada' ? b('reabrir', 'flecha', 'Volver a pendiente') : ''}
      ${b('eliminar', 'borrar', 'Eliminar', 'peligro')}</div>`;
  }

  /* ---------- Vistas ---------- */
  function cargaHTML(c, titulo, marcadas = false) {
    const dia = c.fecha === u.hoy() ? 'hoy' : 'ese día';
    const dentro = marcadas ? `${c.tareas.length} tarea(s) marcadas` : c.tareas.length ? `${c.tareas.length} tarea(s) programadas o que vencen ${dia}` : `No hay tareas programadas ni que venzan ${dia}`;
    const sinEst = c.sinEstimar ? ` · ${c.sinEstimar} sin tiempo estimado (no las sumé)` : '';
    if (c.disponible === null) return `<div class="carga carga-sin"><div><b>${titulo}:</b> necesitas ${T.horas(c.requerido)}. <span class="nota">${dentro}${sinEst}.</span></div>
      <p class="nota">No sé cuánto tiempo tienes para tareas ${dia}, así que no te digo si es mucho. ${ui.btn('Decirle mi tiempo disponible', 'irAjustes', { clase: 'btn-texto btn-peq', icono: 'reloj' })}</p></div>`;
    const pct = c.disponible ? Math.min(100, Math.round(c.requerido / c.disponible * 100)) : (c.requerido ? 100 : 0);
    const txt = { bien: 'Tu día está bien.', justo: 'Tu día está justo: deja un respiro.', sobre: 'Día sobrecargado.', libre: 'Ese día lo marcaste sin tiempo para tareas.' }[c.nivel];
    return `<div class="carga carga-${c.nivel}" role="status"><div class="carga-fila"><b>${titulo}:</b> <span>Tienes ${T.horas(c.disponible)} · necesitas ${T.horas(c.requerido)}</span><span class="carga-estado">${c.nivel === 'sobre' ? ic('alerta') : ''}${txt}</span></div>
      <span class="carga-barra" aria-hidden="true"><i style="width:${pct}%"></i></span>
      <p class="nota">${dentro}${sinEst}.${c.nivel === 'sobre' ? ` Te faltan ${T.horas(c.requerido - c.disponible)}: pasa alguna a otro día con «Planear mi día» o «Reprogramar», y protege un espacio para descansar y para ti.` : ''}</p></div>`;
  }
  T.cargaHTML = cargaHTML;
  /** Fecha de cada tarea para la vista por día: la que planeaste, o su fecha límite. */
  const fechaDe = t => t.planFecha || t.fechaLimite || '';
  function diaHTML(idsFoco) {
    const hoy = u.hoy();
    if (!estado.dia || estado.dia < hoy) estado.dia = hoy;
    if (!estado.desde || estado.desde < hoy) estado.desde = hoy;
    if (estado.dia < estado.desde || estado.dia > u.sumarDias(estado.desde, 6)) estado.desde = estado.dia;
    const d = estado.dia, esHoy = d === hoy;
    const dias = Array.from({ length: 7 }, (_, i) => u.sumarDias(estado.desde, i));
    let h = `<nav class="tq-semana" aria-label="Elegir día">
      <button type="button" class="tq-sem-flecha" data-acc="diaSem" data-n="-7" aria-label="Semana anterior" ${estado.desde <= hoy ? 'disabled' : ''}>${ic('izq')}</button>
      ${dias.map(x => { const n = T.delDia(x).length, fx = u.fecha(x); return `<button type="button" class="tq-sem-dia ${x === d ? 'activo' : ''} ${x === hoy ? 'hoy' : ''}" data-acc="diaVer" data-d="${x}" aria-pressed="${x === d}" aria-label="${esc(u.fmtFecha(x, 'larga'))}: ${n} tarea(s)"><small>${x === hoy ? 'hoy' : esc(u.DIAS[fx.getDay()].slice(0, 3))}</small><b>${fx.getDate()}</b>${x === d ? '<svg class="tq-circulo" viewBox="0 0 60 60" aria-hidden="true"><path d="M31 6 C14 5 5 17 6 31 C7 46 19 55 33 54 C47 53 55 41 54 28 C53 15 43 6 27 8" fill="none" stroke="#7A2E3A" stroke-width="1.8" stroke-linecap="round"/></svg>' : ''}<span class="tq-puntos" aria-hidden="true">${'<i></i>'.repeat(Math.min(n, 4))}</span></button>`; }).join('')}
      <button type="button" class="tq-sem-flecha" data-acc="diaSem" data-n="7" aria-label="Semana siguiente">${ic('der')}</button></nav>`;
    const lista = T.delDia(d).sort(T.orden);
    const hechas = T.lista().filter(t => t.estado === 'completada' && t.completadaEn === d);
    const titulo = esHoy ? 'Para hoy' : d === u.sumarDias(hoy, 1) ? 'Para mañana' : 'Para el ' + u.fmtFecha(d, 'larga');
    h += `<h3 class="tq-sec tq-dia-tit"><span class="tq-subr">${esc(titulo)}<svg viewBox="0 0 120 10" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7 C30 2 70 2 118 5" fill="none" stroke="#B9827F" stroke-width="2" stroke-linecap="round"/></svg></span>${lista.length ? ` <span class="cuenta">${lista.length}</span>` : ''}${esHoy ? '' : ui.btn('Volver a hoy', 'diaHoy', { clase: 'btn-texto btn-peq' })}</h3>`;
    if (lista.length || hechas.length) h += `<div class="tq-lista">${lista.map(t => T.html(t, { focoBtn: esHoy ? (idsFoco.has(t.id) ? '' : 'poner') : '' })).join('')}${hechas.map(t => T.html(t)).join('')}</div>`;
    if (!lista.length) h += `<div class="tq-vacio">${ilustracion(hechas.length ? 'hoja' : 'taza')}<p class="tq-mano">${hechas.length ? 'todo lo de este día está hecho' : esHoy ? 'nada programado para hoy' : 'día libre de tareas'}</p><p class="nota">${esHoy ? 'Tu foco de la izquierda es lo que te recomiendo hacer. Si quieres, trae algo con «Planear mi día».' : 'Puedes programar algo aquí desde «Editar» o «Planear mi día».'}</p></div>`;
    if (esHoy) {
      const antes = T.ordenadas(t => T.accionable(t) && fechaDe(t) && fechaDe(t) < hoy);
      const sinFecha = T.ordenadas(t => T.accionable(t) && !fechaDe(t));
      const espera = T.ordenadas(T.esperando);
      const plegado = (clave, tit, ayuda, l) => l.length ? `<details class="tq-plegado" data-pleg="${clave}" ${estado.plegados && estado.plegados[clave] ? 'open' : ''}><summary><span class="tq-mano">${tit}</span> <span class="cuenta">${l.length}</span>${ic('abajo')}</summary><p class="tq-ayuda">${ayuda}</p><div class="tq-lista">${l.map(t => T.html(t, { focoBtn: idsFoco.has(t.id) ? '' : 'poner' })).join('')}</div></details>` : '';
      h += '<div class="tq-mas">'
        + plegado('antes', 'De días anteriores', 'Quedaron sin hacer y no pasa nada. Sin prisa: cuando quieras, dale un día nuevo a cada una (≡ → Reprogramar) o cancélala si ya no va.', antes)
        + plegado('sin', 'Sin fecha', 'Ideas y pendientes sin día. Aparecerán en un día cuando se lo pongas.', sinFecha)
        + plegado('espera', 'En espera', 'Bloqueadas, delegadas o pospuestas: no cuentan para hoy.', espera)
        + '</div>';
    }
    return h;
  }
  function vistaAhora() {
    const lim = T.limite(); const rec = T.recomendar(); const foco = rec.map(x => x.t); const idsFoco = new Set(foco.map(t => t.id));
    const espera = T.ordenadas(T.esperando);
    const imp = T.importantesHoy();
    const barras = Array.from({ length: Math.max(lim, imp.length) }, (_, i) => `<i class="${i < Math.min(foco.length, lim) ? 'lleno' : ''} ${i >= lim ? 'excede' : ''}"></i>`).join('');
    const tarde = new Date().getHours() >= 17, hoy = u.hoy(), c = T.carga(hoy);
    const fijadas = rec.filter(x => x.fijada).length, manual = T.lista().some(t => t.focoFecha === hoy || t.fueraFocoFecha === hoy);
    const fd = u.fecha(hoy);
    // Página izquierda: mi día
    let izq = `<svg class="tq-clip" viewBox="0 0 24 60" aria-hidden="true"><path d="M7 52 V12 a5 5 0 0 1 10 0 v38 a8 8 0 0 1 -16 0 V18" fill="none" stroke="#A79B8C" stroke-width="1.8" stroke-linecap="round"/></svg><div class="tq-dia"><div><p class="tq-mano tq-rotulo">mi día</p>
        <p class="tq-fecha">${esc(u.cap(u.DIAS[fd.getDay()]))} <i>${fd.getDate()}</i></p>
        <p class="tq-mes"><i>${esc(u.MESES[fd.getMonth()])}, ${fd.getFullYear()}</i></p></div>${tazaHTML(c)}</div>
      ${mensajeDia(c)}
      ${c.sinEstimar ? `<p class="tq-detalle-carga">${c.sinEstimar} de hoy sin tiempo estimado: no las sumé en la taza</p>` : ''}
      <div class="tq-acciones"><button type="button" class="tq-acc ${tarde ? '' : 'sugerida'}" data-acc="planear">${ic('agenda')}planear mi día</button><button type="button" class="tq-acc ${tarde ? 'sugerida' : ''}" data-acc="cierre">${ic('luna')}cerrar mi día</button></div>
      <div class="tq-sec tq-sec-foco"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2 l2.4 5 5.4.6-4 3.7 1.1 5.4L10 14l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>Foco de hoy
        <span class="limite" title="Límite de tareas prioritarias por día">${barras}<span class="nota">${Math.min(foco.length, lim)} de ${lim}</span></span></div>
      <details class="tq-como"><summary>¿cómo las elijo?</summary><p class="tq-ayuda">Te las recomiendo según prioridad, fechas, atraso, objetivos${T.disponible(hoy) !== null ? ', tu tiempo' : ''} y dificultad. Tú decides: quita una con la ✕ o trae otra desde la lista${matchMedia('(pointer: fine)').matches ? ' (también puedes arrastrarlas)' : ''}.</p></details>${manual ? ui.btn('Volver a mi recomendación', 'focoReset', { clase: 'btn-texto btn-peq tq-reset' }) : ''}`;
    if (fijadas > lim) izq += `<p class="tq-aviso">${ic('alerta')}Elegiste ${fijadas} y tu límite es ${lim}. Si lo decides tú, está bien: solo revisa que tu día sea realista.</p>`;
    if (imp.length > lim) izq += `<p class="tq-aviso">${ic('alerta')}Tienes ${imp.length} tareas críticas o altas para hoy o de días anteriores, y tu límite es ${lim}. Reprograma alguna: hacer menos, pero bien, también es disciplina.</p>`;
    const huecos = Math.max(0, lim - foco.length);
    izq += `<div class="postits" data-zona="foco">${rec.map(postHTML).join('')}${Array.from({ length: huecos }, () => `<div class="postit postit-vacio">${ic('mas')}<span>espacio libre</span><small>trae una tarea con «Al foco de hoy»</small></div>`).join('')}</div>
      <div class="tq-garabato" aria-hidden="true"><svg viewBox="0 0 120 34"><path d="M6 26 q8-16 16 0 t16 0" fill="none" stroke="#A79B8C" stroke-width="1.2"/><path d="M60 26 c6-14 22-14 28 0 c-8 6-20 6-28 0z" fill="none" stroke="#6B7144" stroke-width="1.2"/><path d="M74 26 v-11" stroke="#6B7144" stroke-width="1.2"/><path d="M100 22 l4-8 4 8 -8-5h8z" fill="none" stroke="#B9827F" stroke-width="1.1"/></svg><span class="tq-mano">menos pendientes, más intención</span></div>`;
    // Página derecha: solo las tareas del día elegido (lo demás queda plegado, sin presión)
    let der = capturaHTML() + diaHTML(idsFoco);
    return { izq, der };
  }
  /** Vista «Hoy»: una lista limpia. Los días y las horas viven en la Agenda. */
  function vistaHoy() {
    const lim = T.limite(), rec = T.recomendar(), foco = rec.map(x => x.t), idsFoco = new Set(foco.map(t => t.id));
    const hoy = u.hoy(), c = T.carga(hoy), imp = T.importantesHoy();
    const fijadas = rec.filter(x => x.fijada).length, manual = T.lista().some(t => t.focoFecha === hoy || t.fueraFocoFecha === hoy);
    const fd = u.fecha(hoy);
    const tiempo = c.disponible === null
      ? (c.requerido ? `${T.horas(c.requerido)} de tareas estimadas` : '')
      : { bien: `${T.horas(c.requerido)} de ${T.horas(c.disponible)}: hay espacio`, justo: `${T.horas(c.requerido)} de ${T.horas(c.disponible)}: justo`, sobre: `${T.horas(c.requerido)} de ${T.horas(c.disponible)}: más de lo que cabe`, libre: 'Hoy sin tiempo para tareas' }[c.nivel];
    const hechasHoy = T.lista().filter(t => t.estado === 'completada' && t.completadaEn === hoy).length;
    const abiertasHoy = new Set([...foco, ...T.delDia(hoy)].filter(T.abierta).map(t => t.id)).size;
    const total = hechasHoy + abiertasHoy, pct = total ? Math.round(hechasHoy / total * 100) : 0;
    const hora = new Date().getHours();
    const momento = hora < 12 ? ['Buenos días', 'sol'] : hora < 19 ? ['Buenas tardes', 'tarde'] : ['Buenas noches', 'luna'];
    const dibujo = { sol: '<circle cx="20" cy="20" r="7"/><path d="M20 4v5M20 31v5M4 20h5M31 20h5M8.7 8.7l3.5 3.5M27.8 27.8l3.5 3.5M8.7 31.3l3.5-3.5M27.8 12.2l3.5-3.5"/>', tarde: '<path d="M6 28h28"/><path d="M11 28a9 9 0 0 1 18 0"/><path d="M20 9v4M9 14l3 3M31 14l-3 3"/>', luna: '<path d="M26 7a13 13 0 1 0 7 19A11 11 0 0 1 26 7z"/><path d="M31 9l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>' }[momento[1]];
    const frase = !total ? 'Un día libre de pendientes.' : pct === 100 ? 'Hiciste todo lo de hoy.' : hechasHoy ? `Vas ${hechasHoy} de ${total}. Sigue a tu ritmo.` : 'Empieza por la primera de tu foco.';
    const pctAntes = estado.anillo === undefined ? pct : estado.anillo; estado.anillo = pct;
    const C = 2 * Math.PI * 34;
    let h = `<header class="tl-hoy-cab">
        <div class="tl-saludo"><svg class="tl-momento tl-${momento[1]}" viewBox="0 0 40 40" aria-hidden="true">${dibujo}</svg>
          <div><p class="tl-hola">${momento[0]}</p><p class="tl-fecha">${esc(u.cap(u.DIAS[fd.getDay()]))} ${fd.getDate()} de ${esc(u.MESES[fd.getMonth()])}</p>
          <p class="tl-frase">${esc(frase)}</p>${tiempo ? `<p class="tl-tiempo ${c.nivel === 'sobre' ? 'sobre' : ''}">${ic('reloj')}${esc(tiempo)}</p>` : ''}</div></div>
        <figure class="tl-anillo ${pct === 100 ? 'lleno' : ''}" role="img" aria-label="Hiciste ${hechasHoy} de ${total} tareas de hoy">
          <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="tl-anillo-fondo"/><circle cx="40" cy="40" r="34" class="tl-anillo-arco" data-pct="${pct}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pctAntes / 100)).toFixed(1)}" transform="rotate(-90 40 40)"/></svg>
          <figcaption><b>${hechasHoy}</b><span>de ${total}</span></figcaption></figure>
        <div class="tl-hoy-acc"><button type="button" class="tl-link" data-acc="planear">${ic('agenda')}Planear mi día</button><button type="button" class="tl-link ${T.cierreDe(hoy) ? 'hecho' : hora >= 17 ? 'sugerido' : ''}" data-acc="cierre">${ic(T.cierreDe(hoy) ? 'check' : 'luna')}${T.cierreDe(hoy) ? 'Día cerrado' : 'Cerrar mi día'}</button><button type="button" class="tl-link ${[5, 6, 0].includes(fd.getDay()) && !db.lista('revisiones').some(r => r.tipo === 'semanal' && r.desde === u.lunes(hoy)) ? 'sugerido' : ''}" data-acc="irRevision">${ic('revisiones')}Revisión semanal</button></div>
      </header>`;
    // Foco
    h += `<section class="tl-bloque tl-foco" data-zona="foco"><div class="tl-tit"><h3>Foco de hoy</h3><span class="tl-n">${Math.min(foco.length, lim)} de ${lim}</span>
        ${manual ? ui.btn('Volver a mi recomendación', 'focoReset', { clase: 'btn-texto btn-peq' }) : ''}
        ${matchMedia('(pointer: fine)').matches ? '<span class="tl-pista">arrastra para cambiar tu foco</span>' : ''}<details class="tl-como"><summary aria-label="¿Cómo las elijo?">?</summary><p>Te las recomiendo según prioridad, fechas, objetivos${T.disponible(hoy) !== null ? ', tu tiempo' : ''} y dificultad. Tú decides: quítalas o trae otras con «Al foco de hoy».</p></details></div>`;
    if (fijadas > lim) h += `<p class="tq-aviso">${ic('alerta')}Elegiste ${fijadas} y tu límite es ${lim}. Si lo decides tú, está bien: solo revisa que tu día sea realista.</p>`;
    if (imp.length > lim) h += `<p class="tq-aviso">${ic('alerta')}Tienes ${imp.length} tareas críticas o altas para hoy o de días anteriores, y tu límite es ${lim}. Reprograma alguna.</p>`;
    h += foco.length ? `<ol class="tq-lista tl-numerada">${rec.map(x => `<li>${T.html(x.t, { focoBtn: 'quitar' })}</li>`).join('')}</ol>` : `<div class="tl-vacio tl-vacio-dib">${ilustracion('taza')}<p>Tu foco está libre. Trae una tarea con «Al foco de hoy» o arrástrala aquí.</p></div>`;
    h += '</section>';
    // Para hoy (sin repetir las del foco)
    const lista = T.delDia(hoy).filter(t => !idsFoco.has(t.id)).sort(T.orden);
    const hechas = T.lista().filter(t => t.estado === 'completada' && t.completadaEn === hoy);
    h += `<section class="tl-bloque tl-resto"><div class="tl-tit"><h3>También para hoy</h3>${lista.length ? `<span class="tl-n">${lista.length}</span>` : ''}</div>`;
    h += lista.length ? `<div class="tq-lista">${lista.map(t => T.html(t, { focoBtn: 'poner' })).join('')}</div>` : `<div class="tl-vacio tl-vacio-dib">${ilustracion('hoja')}<p>Nada más programado para hoy. Respira.</p></div>`;
    if (hechas.length) h += `<details class="tl-plegado" data-pleg="hechasHoy" ${estado.plegados && estado.plegados.hechasHoy ? 'open' : ''}><summary>Hechas hoy <span>${hechas.length}</span>${ic('abajo')}</summary><div class="tq-lista">${hechas.map(t => T.html(t)).join('')}</div></details>`;
    h += '</section>';
    // Lo demás, guardado
    const prox = T.ordenadas(t => T.accionable(t) && fechaDe(t) > hoy && fechaDe(t) <= u.sumarDias(hoy, 7));
    const antes = T.ordenadas(t => T.accionable(t) && fechaDe(t) && fechaDe(t) < hoy && !idsFoco.has(t.id));
    const sinFecha = T.ordenadas(t => T.accionable(t) && !fechaDe(t) && !idsFoco.has(t.id));
    const espera = T.ordenadas(T.esperando);
    const plegado = (clave, tit, ayuda, l, porDia) => l.length ? `<details class="tl-plegado" data-pleg="${clave}" ${estado.plegados && estado.plegados[clave] ? 'open' : ''}><summary>${tit} <span>${l.length}</span>${ic('abajo')}</summary>${ayuda ? `<p class="tq-ayuda">${ayuda}</p>` : ''}${porDia
      ? Object.entries(u.agrupar(l.sort((a, b) => fechaDe(a).localeCompare(fechaDe(b))), fechaDe)).map(([d, ts]) => `<p class="tl-dia">${esc(u.cap(u.relativo(d)))}</p><div class="tq-lista">${ts.map(t => T.html(t, { focoBtn: 'poner' })).join('')}</div>`).join('')
      : `<div class="tq-lista">${l.map(t => T.html(t, { focoBtn: idsFoco.has(t.id) ? '' : 'poner' })).join('')}</div>`}</details>` : '';
    const quietas = T.quietas();
    if (quietas.length) {
      const bq = (acc, txt, id) => `<button type="button" class="tl-q-btn" data-acc="${acc}" data-id="${id}">${txt}</button>`;
      h += `<details class="tl-quietas" data-pleg="quietas" ${estado.plegados && estado.plegados.quietas ? 'open' : ''}>
        <summary><svg class="tl-pluma" viewBox="0 0 40 40" aria-hidden="true"><path d="M33 6C20 8 11 17 9 31l3-3c3-1 8-1 12-5-3 0-5-1-6-1 4-1 9-4 11-8-3 1-5 1-6 1 5-3 9-6 10-9z"/><path d="M9 31l-3 3"/></svg>
          <span><b>${quietas.length} tarea${quietas.length > 1 ? 's' : ''} quieta${quietas.length > 1 ? 's' : ''}</b><small>¿siguen en pie? Solo es un aviso: tú decides.</small></span>${ic('abajo')}</summary>
        <div class="tl-q-lista">${quietas.map(q => `<article class="tl-quieta" style="--cat:${R.catColor(q.t.categoria)}"><p class="tl-q-nombre">${esc(q.t.nombre)}</p><p class="tl-q-razon">${esc(u.cap(q.razones.join(' · ')))}</p>
          <div class="tl-q-acc">${bq('sigueEnPie', 'Sigue en pie', q.t.id)}${bq('reprogramar', 'Reprogramar', q.t.id)}${q.t.subtareas && q.t.subtareas.length ? '' : bq('dividir', 'Dividir', q.t.id)}${q.t.estado === 'delegada' ? '' : bq('delegar', 'Delegar', q.t.id)}${bq('cancelar', 'Cancelar', q.t.id)}${bq('descartar', 'Descartar', q.t.id)}</div></article>`).join('')}</div></details>`;
    }
    h += `<div class="tl-mas">${plegado('prox', 'Próximos 7 días', '', prox, true)}${plegado('antes', 'De días anteriores', 'Quedaron sin hacer y no pasa nada. Dale un día nuevo a cada una (≡ → Reprogramar) o cancélala si ya no va.', antes)}${plegado('sin', 'Sin fecha', 'Pendientes sin día. Aparecen en la Agenda cuando les pones uno.', sinFecha)}${plegado('espera', 'En espera', 'Bloqueadas, delegadas o pospuestas: no cuentan para hoy.', espera)}</div>`;
    const resto = T.ordenadas(T.abierta).length;
    if (resto) h += `<button type="button" class="tl-link tl-ver-todas" data-acc="vista" data-v="todas">Ver todas mis tareas (${resto})</button>`;
    return h;
  }
  /** Dibujos a línea para los espacios vacíos. */
  function ilustracion(tipo) {
    const d = {
      hoja: '<path d="M14 50 C14 22 40 10 58 8 C58 30 46 52 14 50z" fill="none" stroke="#6B7144" stroke-width="1.4"/><path d="M14 50 L44 22" stroke="#6B7144" stroke-width="1.2"/>',
      taza: '<path d="M14 24 h34 v22 a10 10 0 0 1 -10 10 h-14 a10 10 0 0 1 -10 -10z" fill="none" stroke="#34332F" stroke-width="1.4"/><path d="M48 30 h5 a6 6 0 0 1 0 12 h-5" fill="none" stroke="#34332F" stroke-width="1.4"/><path d="M26 18 q4-5 0-10 M34 18 q4-5 0-10" fill="none" stroke="#A79B8C" stroke-width="1.2"/>',
      sobre: '<rect x="8" y="16" width="50" height="34" rx="3" fill="none" stroke="#34332F" stroke-width="1.4"/><path d="M8 18 l25 18 25-18" fill="none" stroke="#34332F" stroke-width="1.4"/><path d="M48 10 l2 4 4 .5-3 3 1 4-4-2-4 2 1-4-3-3 4-.5z" fill="none" stroke="#B9827F" stroke-width="1.1"/>'
    }[tipo] || '';
    return `<svg class="tq-ilus" viewBox="0 0 66 60" aria-hidden="true">${d}</svg>`;
  }
  T.ilustracion = ilustracion;

  /* ---------- Todas: búsqueda, filtros y agrupación ---------- */
  const filtrosActivos = () => Object.entries(estado.f).some(([k, v]) => k !== 'agr' && v);
  function filtrar(l) {
    const f = estado.f;
    if (f.q) l = l.filter(t => u.contiene([t.nombre, t.descripcion, t.notas, ...(t.subtareas || []).map(x => x.texto)].filter(Boolean).join(' '), f.q));
    if (f.cat) l = l.filter(t => t.categoria === f.cat);
    if (f.pri) l = l.filter(t => t.prioridad === f.pri);
    if (f.ctx) l = l.filter(t => (t.contexto || '') === (f.ctx === '-' ? '' : f.ctx));
    if (f.meta) l = l.filter(t => T.metasDe(t).includes(f.meta));
    if (f.proy) l = l.filter(t => f.proy === '-' ? !T.proyecto(t.proyectoId) : t.proyectoId === f.proy);
    return l;
  }
  const sel = (id, op, v, todo) => `<select class="campo" id="${id}" data-cambio="filtro" data-f="${id.slice(3)}" aria-label="${todo}"><option value="">${todo}</option>${op.map(([k, n]) => `<option value="${esc(k)}" ${v === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const filtrosHTML = (conEstado, conCuando) => { const f = estado.f; return `<div class="filtros"><input class="campo campo-busca" type="search" id="tf-q" placeholder="Buscar en tareas, notas y pasos…" value="${esc(f.q)}" data-entrada="buscar" aria-label="Buscar tarea">
      <details class="tl-filtros" ${filtrosActivos() && Object.entries(estado.f).some(([k, v]) => k !== 'agr' && k !== 'q' && v) ? 'open' : ''}><summary>${ic('filtro')}Filtrar</summary><div class="tl-filtros-c">
      ${conCuando ? sel('tf-cuando', Object.entries(CUANDO), f.cuando, 'Cualquier fecha') : ''}
      ${sel('tf-pri', Object.keys(pts.PRIORIDADES).map(k => [k, pts.PRIORIDADES[k].n]), f.pri, 'Todas las prioridades')}
      ${conEstado ? sel('tf-est', Object.entries(ESTADOS).filter(([k]) => k !== 'completada'), f.est, 'Abiertas (todos los estados)') : ''}
      ${sel('tf-cat', R.catOpciones(), f.cat, 'Todas las categorías')}
      ${db.lista('proyectos').length ? sel('tf-proy', [['-', 'Sin proyecto'], ...db.lista('proyectos').map(p => [p.id, p.nombre])], f.proy || '', 'Todos los proyectos') : ''}
      ${sel('tf-ctx', [...Object.entries(CONTEXTOS), ['-', 'Sin contexto']], f.ctx, 'Todos los contextos')}
      ${sel('tf-meta', opMetas().slice(1), f.meta, 'Todos los objetivos')}
      </div></details>
      ${filtrosActivos() ? '<button type="button" class="btn btn-texto btn-peq" data-acc="limpiar">Quitar filtros</button>' : ''}</div>`; };
  function vistaTodas() {
    const f = estado.f;
    let l = filtrar(T.lista().filter(t => f.est ? t.estado === f.est : T.abierta(t)));
    if (f.cuando) l = l.filter(t => T.grupoFecha(t) === f.cuando);
    const agr = f.agr || 'fecha';
    const agrupar = `<div class="agrupar" role="group" aria-label="Agrupar por">Agrupar por: ${[['fecha', 'Fecha'], ['prioridad', 'Prioridad'], ['ninguno', 'Sin agrupar']].map(([k, n]) => `<button type="button" class="pild ${agr === k ? 'activa' : ''}" data-acc="agrupar" data-v="${k}" aria-pressed="${agr === k}">${n}</button>`).join('')}</div>`;
    let cuerpo;
    if (!l.length) cuerpo = ui.vacio(filtrosActivos() ? 'No hay tareas con estos filtros.' : 'No hay tareas abiertas.');
    else if (agr === 'fecha') {
      const g = u.agrupar(l, T.grupoFecha);
      const porFecha = (a, b) => String(T.cuando(a) || '9999').localeCompare(String(T.cuando(b) || '9999')) || T.orden(a, b);
      const desc = { atr: 'Su fecha límite ya pasó', hoy: u.cap(u.fmtFecha(u.hoy(), 'larga')), semana: 'Hasta el domingo', luego: 'Después de esta semana', sin: 'Cuando tengas espacio' };
      cuerpo = Object.keys(CUANDO).filter(k => g[k]).map(k => `<section class="grupo-pri grupo-fecha g-${k}"><h3>${k === 'atr' ? ic('alerta') : ''}${CUANDO[k]} <span class="cuenta">${g[k].length}</span> <small>${esc(desc[k])}</small></h3><div class="foco">${g[k].sort(k === 'sin' ? T.orden : porFecha).map(t => T.html(t)).join('')}</div></section>`).join('');
    } else if (agr === 'prioridad') {
      const g = u.agrupar(l.sort(T.orden), t => t.prioridad || 'P3');
      cuerpo = ['P1', 'P2', 'P3', 'P4'].filter(p => g[p]).map(p => `<section class="grupo-pri"><h3><span class="pri pri-${p}">${p}</span>${TITULO_PRI[p]} <span class="cuenta">${g[p].length}</span></h3><div class="foco">${g[p].map(t => T.html(t)).join('')}</div></section>`).join('');
    } else cuerpo = `<div class="foco">${l.sort(T.orden).map(t => T.html(t)).join('')}</div>`;
    return filtrosHTML(true, true) + agrupar + `<p class="nota" style="margin:6px 0 10px">${l.length} tarea(s)</p>` + cuerpo;
  }
  function vistaHechas() {
    const l = filtrar(T.lista().filter(t => t.estado === 'completada')).sort((a, b) => String(b.completadaEn).localeCompare(String(a.completadaEn)));
    const c = filtrar(T.lista().filter(t => t.estado === 'cancelada')).sort((a, b) => String(b.canceladaEn || '').localeCompare(String(a.canceladaEn || '')));
    const g = u.agrupar(l, t => t.completadaEn || '—');
    const dias = Object.keys(g).sort().reverse().map(d => `<section class="grupo-pri"><h3>${d === '—' ? 'Sin fecha' : esc(u.cap(u.fmtFecha(d, 'larga')))} <span class="cuenta">${g[d].length}</span></h3><div class="foco">${g[d].map(t => T.html(t)).join('')}</div></section>`).join('');
    return filtrosHTML(false, false) + (l.length ? dias : ui.vacio('Todavía no hay tareas completadas con estos filtros.'))
      + (c.length ? `<details class="grupo-pri canceladas"><summary><h3>Canceladas <span class="cuenta">${c.length}</span></h3></summary><div class="foco">${c.map(t => T.html(t)).join('')}</div></details>` : '');
  }

  /* ---------- Inbox: captura sin formulario; luego se decide qué es cada cosa ---------- */
  const B = T.bandeja = {
    lista: () => db.lista('bandeja'),
    nuevas: () => B.lista().filter(e => e.estado !== 'archivada' && e.tipo !== 'idea').sort((a, b) => String(b.creado).localeCompare(String(a.creado))),
    ideas: () => B.lista().filter(e => e.estado !== 'archivada' && e.tipo === 'idea').sort((a, b) => String(b.creado).localeCompare(String(a.creado))),
    archivadas: () => B.lista().filter(e => e.estado === 'archivada').sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado))),
    guardar: texto => { texto = String(texto || '').trim(); return texto ? db.crear('bandeja', { texto, nota: '', tipo: 'entrada', estado: 'nueva' }) : null; }
  };
  function entradaHTML(e) {
    const r = T.interpretar(e.texto); const idea = e.tipo === 'idea', arch = e.estado === 'archivada';
    const b = (acc, icono, txt, cls = '') => `<button type="button" class="btn-mini ${cls}" data-acc="${acc}" data-id="${e.id}">${ic(icono)}${txt}</button>`;
    return `<article class="entrada ${idea ? 'es-idea' : ''}">
      <div class="entrada-texto">${esc(e.texto)}</div>
      ${e.nota ? `<p class="entrada-nota">${esc(e.nota)}</p>` : ''}
      ${!arch ? `<p class="entrada-lectura">${esc(T.describir(r))}</p>` : ''}
      <div class="entrada-pie"><time>${esc(u.relativo(u.iso(new Date(e.creado))))}</time>
        <div class="entrada-acc">${arch ? b('bRestaurar', 'flecha', 'Volver al Inbox') : b('bTarea', 'tareas', 'Convertir en tarea', 'fuerte') + b('bEvento', 'agenda', 'En evento') + b('bProyecto', 'carpeta', 'En proyecto') + (idea ? b('bInbox', 'flecha', 'No es idea') : b('bIdea', 'estrella', 'Es una idea')) + b('bNota', 'editar', e.nota ? 'Editar nota' : 'Nota') + b('bArchivar', 'copia', 'Archivar')}${b('bBorrar', 'borrar', 'Eliminar', 'peligro')}</div></div>
    </article>`;
  }
  function vistaInbox() {
    const n = B.nuevas(), ideas = B.ideas(), arch = B.archivadas();
    let h = `<p class="nota inbox-ayuda">Anota aquí todo lo que se te ocurra, sin pensar dónde va. Después, con calma, conviértelo en tarea o evento, guárdalo como idea o archívalo. Al convertir, la entrada sale del Inbox (no se duplica).</p>`;
    h += n.length ? `<div class="entradas">${n.map(entradaHTML).join('')}</div>` : ui.vacio('Tu Inbox está vacío. Escribe arriba lo que tengas en la cabeza y pulsa Enter.');
    if (ideas.length) h += `<section class="grupo-pri"><h3>${ic('estrella')}Ideas guardadas <span class="cuenta">${ideas.length}</span></h3><div class="entradas">${ideas.map(entradaHTML).join('')}</div></section>`;
    if (arch.length) h += `<details class="grupo-pri canceladas"><summary><h3>Archivadas <span class="cuenta">${arch.length}</span></h3></summary><div class="entradas">${arch.map(entradaHTML).join('')}</div></details>`;
    return h;
  }
  function convertirEnTarea(e) {
    const r = T.interpretar(e.texto);
    const aviso = `<b>Revisa antes de guardar.</b> Esto es lo que entendí de «${esc(e.texto)}».${r.dudas.length ? '<ul>' + r.dudas.map(d => `<li>${esc(d)}</li>`).join('') + '</ul>' : ' Corrige lo que haga falta.'}`;
    T.editar(null, { nombre: r.nombre || e.texto, prioridad: r.prioridad || 'P3', categoria: r.categoria || 'Personal', fechaLimite: r.fechaLimite || '', tiempo: r.tiempo || null, repetir: r.repetir || 'no', notas: e.nota || '' },
      { titulo: 'Convertir en tarea', aviso, alGuardar: n => { T.anotar(n.id, `Creada desde ${e.id ? 'el Inbox' : 'la captura rápida'}: «${e.texto}»`); if (e.id) { db.eliminar('bandeja', e.id); ui.toast('Convertida en tarea. Salió del Inbox.'); } else ui.toast('Tarea creada.'); } });
  }
  function convertirEnEvento(e) {
    const r = T.interpretar(e.texto);
    R.agenda.editar(null, { titulo: r.nombre || e.texto, fecha: r.fechaLimite || '', categoria: r.categoria || 'Personal', prioridad: r.prioridad || 'P3', notas: e.nota || '' }, {
      titulo: 'Convertir en evento',
      alAbrir: (m, form) => form.insertAdjacentHTML('afterbegin', `<div class="alerta suave t-aviso"><b>Revisa antes de guardar.</b> ${r.fechaLimite ? '' : 'Elige la fecha: no la escribiste.'}${r.dudas.map(d => ' ' + esc(d)).join('')}</div>`),
      alGuardar: () => { db.eliminar('bandeja', e.id); ui.toast('Convertida en evento de tu agenda. Salió del Inbox.'); }
    });
  }

  /* ---------- Por área ---------- */
  /* ---------- Fase 4: tareas quietas, cierre y resumen del período ---------- */
  // Criterios del aviso de «tareas quietas» (decisión de diseño, no regla: se pueden ajustar).
  const QUIETA = { sinMovimiento: 30, vecesMovida: 3, diasAtraso: 14, diasBloqueada: 7, irrelevante: 60, silencio: 30 };
  T.QUIETA = QUIETA;
  const diaDe = x => x ? (String(x).length > 10 ? u.iso(new Date(x)) : String(x)) : '';
  const diasDesde = x => x ? u.diasEntre(diaDe(x), u.hoy()) : 0;
  const ultimoToque = t => [t.creado, ...(t.historial || []).map(x => x.f)].filter(Boolean).map(String).sort().pop();
  /** Tareas abiertas que parecen abandonadas, con el porqué. Nunca decide nada: solo avisa. */
  T.quietas = () => {
    const hoy = u.hoy();
    return T.lista().filter(t => T.abierta(t) && !(t.quietaRevisada && u.diasEntre(t.quietaRevisada, hoy) < QUIETA.silencio)).map(t => {
      const r = [];
      if (t.estado === 'bloqueada') {
        const b = (t.historial || []).filter(x => /^Bloqueada/.test(x.t)).pop(); const d = diasDesde(b ? b.f : t.actualizado);
        if (d >= QUIETA.diasBloqueada) r.push(`lleva ${d} días bloqueada`);
      }
      const veces = (t.vecesPospuesta || 0) + (t.vecesReprogramada || 0);
      if (veces >= QUIETA.vecesMovida) r.push(`la has movido ${veces} veces`);
      if (t.fechaLimite && t.fechaLimite < hoy && t.estado !== 'bloqueada') { const d = u.diasEntre(t.fechaLimite, hoy); if (d >= QUIETA.diasAtraso) r.push(`su fecha pasó hace ${d} días`); }
      const quieta = diasDesde(ultimoToque(t));
      if (!repite(t) && !r.length && quieta >= QUIETA.sinMovimiento && !(t.planFecha && t.planFecha >= hoy) && !(t.fechaLimite && t.fechaLimite >= hoy)) r.push(`sin movimiento hace ${quieta} días`);
      if (!repite(t) && !t.fechaLimite && !t.planFecha && !t.objetivoId && !T.proyecto(t.proyectoId) && (t.prioridad === 'P3' || t.prioridad === 'P4') && quieta >= QUIETA.irrelevante) r.push('sin fecha, proyecto ni objetivo: quizá ya no es relevante');
      return r.length ? { t, razones: r } : null;
    }).filter(Boolean);
  };
  /** Resumen de Mis tareas entre dos fechas (para el cierre y la revisión semanal). */
  T.resumenPeriodo = (desde, hasta) => {
    const dentro = f => f && f >= desde && f <= hasta, L = T.lista(), fin = hasta > u.hoy() ? u.hoy() : hasta;
    const movida = t => (t.historial || []).some(x => dentro(diaDe(x.f)) && /^(Pospuesta|Pasada a mañana|Movida al|Fecha límite:)/.test(x.t));
    const hechas = L.filter(t => t.estado === 'completada' && dentro(t.completadaEn));
    const canc = L.filter(t => t.estado === 'cancelada' && dentro(t.canceladaEn));
    const porArea = Object.entries(u.agrupar(hechas, T.areaDe)).map(([a, l]) => [a, l.length]).sort((a, b) => b[1] - a[1]);
    const metas = [...new Set(hechas.filter(t => t.objetivoId && T.aporte(t) !== 'ninguno').map(t => t.objetivoId))].map(id => db.obtener('metas', id)).filter(Boolean).map(g => g.nombre);
    return {
      creadas: L.filter(t => dentro(diaDe(t.creado))).length, hechas: hechas.length,
      pendientes: L.filter(T.abierta).length, pospuestas: L.filter(movida).length,
      canceladas: canc.filter(t => !t.descartada).length, descartadas: canc.filter(t => t.descartada).length,
      atrasadas: L.filter(t => T.abierta(t) && t.fechaLimite && t.fechaLimite < fin).length,
      estimado: u.suma(hechas, t => +t.tiempo || 0), real: u.suma(hechas, t => +t.tiempoReal || 0), conReal: hechas.filter(t => +t.tiempoReal > 0).length,
      porArea, metas
    };
  };

  /* ---------- Proyectos y áreas ---------- */
  // Áreas de vida y negocio. Las tareas sin proyecto se ubican por su categoría (no se cambia ninguna categoría).
  const AREAS_T = [
    ['HumanConnect Consulting', ['HumanConnect']], ['UGC Business', ['UGC', 'Marca personal']], ['Desarrollo profesional', ['Educación']],
    ['Personal', ['Personal', 'Finanzas']], ['Salud y bienestar', ['Salud']], ['Espiritualidad', ['Espiritual']],
    ['Matrimonio y familia', ['Matrimonio y familia']], ['Recreación', ['Ocio', 'Social']], ['Otros proyectos', []]
  ];
  T.AREAS = AREAS_T.map(a => a[0]);
  const AREA_DE_CAT = {}; AREAS_T.forEach(([a, cats]) => cats.forEach(c => { AREA_DE_CAT[c] = a; }));
  const colorArea = a => { const x = AREAS_T.find(z => z[0] === a); return x && x[1][0] ? R.catColor(x[1][0]) : '#8A6E8F'; };
  const ESTADOS_PJ = { activo: 'Activo', pausa: 'En pausa', terminado: 'Terminado' };
  T.proyecto = id => id ? db.obtener('proyectos', id) : null;
  T.areaDe = t => { const p = T.proyecto(t.proyectoId); return p ? (p.area || 'Otros proyectos') : (AREA_DE_CAT[t.categoria] || 'Otros proyectos'); };
  const fechaDeT = t => t.planFecha || t.fechaLimite || '';
  T.resumenProyecto = p => {
    const l = T.lista().filter(t => t.proyectoId === p.id && t.estado !== 'cancelada');
    const hechas = l.filter(t => t.estado === 'completada').length, abiertas = l.filter(T.abierta);
    const proximas = abiertas.filter(t => fechaDeT(t) >= u.hoy()).sort((a, b) => fechaDeT(a).localeCompare(fechaDeT(b))).slice(0, 2);
    return { total: l.length, hechas, pendientes: abiertas.length, pasadas: abiertas.filter(T.vencida).length, proximas, pct: l.length ? Math.round(hechas / l.length * 100) : 0, abiertas };
  };

  T.editarProyecto = (id, defaults = {}, { alGuardar } = {}) => {
    const p = id ? db.obtener('proyectos', id) : null;
    ui.editar({
      titulo: p ? 'Editar proyecto' : 'Nuevo proyecto', ancho: 'ancho',
      campos: [
        { k: 'nombre', l: 'Nombre del proyecto', req: true, ph: 'Ej.: Lanzar el servicio de reclutamiento' },
        { k: 'area', l: 'Área', t: 'select', op: () => T.AREAS.map(a => [a, a]), def: 'Otros proyectos', ancho: 'tercio' },
        { k: 'estado', l: 'Estado', t: 'select', op: ui.opciones(ESTADOS_PJ), def: 'activo', ancho: 'tercio' },
        { k: 'fechaObjetivo', l: 'Fecha objetivo (opcional)', t: 'date', ancho: 'tercio' },
        { k: 'descripcion', l: 'De qué se trata', t: 'textarea', filas: 2 },
        { k: 'objetivoId', l: 'Objetivo relacionado (Metas)', t: 'select', op: opMetas, ancho: 'medio' },
        { k: 'clienteId', l: 'Cliente de HumanConnect (opcional)', t: 'select', op: () => [['', '— Ninguno —'], ...db.lista('hc_clientes').map(c => [c.id, c.nombre])], ancho: 'medio', ayuda: 'Lo conecta con HumanConnect.' }
      ],
      valores: p || Object.assign({ area: 'Otros proyectos', estado: 'activo' }, defaults),
      guardar: v => {
        if (p) {
          if (p.estado !== v.estado) v.historial = [...(p.historial || []), { f: new Date().toISOString(), t: `Estado: ${ESTADOS_PJ[p.estado] || '—'} → ${ESTADOS_PJ[v.estado]}` }];
          db.actualizar('proyectos', p.id, v);
        } else { const n = db.crear('proyectos', Object.assign(v, { historial: [] })); if (alGuardar) alGuardar(n); }
        return true;
      },
      eliminar: p ? async () => {
        const n = T.lista().filter(t => t.proyectoId === p.id);
        n.forEach(t => { db.actualizar('tareas', t.id, { proyectoId: null }); T.anotar(t.id, `Se eliminó su proyecto «${p.nombre}»`); });
        db.eliminar('proyectos', p.id);
        ui.toast(n.length ? `Proyecto eliminado. Sus ${n.length} tarea(s) siguen en tu lista, sin proyecto.` : 'Proyecto eliminado.');
      } : null
    });
  };

  function proyectoHTML(p) {
    const r = T.resumenProyecto(p), abierto = estado.pjAbiertos.has(p.id);
    const meta = p.objetivoId ? db.obtener('metas', p.objetivoId) : null, cli = p.clienteId ? db.obtener('hc_clientes', p.clienteId) : null;
    const prox = r.proximas[0];
    const estadoTxt = p.estado === 'pausa' ? 'en pausa' : p.estado === 'terminado' ? 'terminado' : '';
    return `<article class="pj ${abierto ? 'abierto' : ''} ${p.estado !== 'activo' ? 'pj-quieto' : ''}" style="--cat:${colorArea(p.area)}">
      <header class="pj-cab">
        <h4>${esc(p.nombre)}${estadoTxt ? ` <small>${estadoTxt}</small>` : ''}</h4>
        ${ui.btnIc('editar', 'pjEditar', 'Editar proyecto', `data-id="${p.id}"`, 'pj-editar')}
      </header>
      <div class="pj-avance"><span style="width:${r.pct}%"></span></div>
      <p class="pj-cifras"><span>${r.hechas} de ${r.total} hechas</span><span>${r.pendientes} por hacer</span>${r.pasadas ? `<span class="pj-pasada">${r.pasadas} desde antes</span>` : ''}</p>
      ${prox ? `<p class="pj-linea"><span class="pj-et">Próximo</span><span class="pj-txt">${esc(prox.nombre)}</span><span class="pj-fecha">${esc(u.fmtFecha(fechaDeT(prox), 'corta'))}</span></p>` : ''}
      ${meta && u.normal(meta.nombre.replace(/^Proyecto \d+ HumanConnect:\s*/, '')) !== u.normal(p.nombre) ? `<p class="pj-linea"><span class="pj-et">Objetivo</span><a class="pj-txt" href="#metas" data-acc="irMeta">${esc(meta.nombre.replace(/^Proyecto \d+ HumanConnect:\s*/, ''))}</a></p>` : ''}
      ${cli ? `<p class="pj-linea"><span class="pj-et">Cliente</span><span class="pj-txt">${esc(cli.nombre)}</span></p>` : ''}
      <footer class="pj-pie"><button type="button" class="pj-btn" data-acc="pjAbrir" data-id="${p.id}" aria-expanded="${abierto}">${abierto ? 'Ocultar tareas' : 'Ver tareas'}</button><button type="button" class="pj-btn" data-acc="pjTarea" data-id="${p.id}">${ic('mas')}Tarea</button></footer>
      ${abierto ? `<div class="tq-lista pj-tareas">${r.abiertas.sort(T.orden).map(t => T.html(t)).join('') || '<p class="nota">Sin tareas pendientes.</p>'}</div>` : ''}
    </article>`;
  }
  function sugerenciaPlan() {
    if (db.ajustes().sugProyectosPlan === 'no') return '';
    const usadas = new Set(db.lista('proyectos').map(p => p.origenMetaId).filter(Boolean));
    const metas = db.lista('metas').filter(m => /^hc-p\d+$/.test(m.plan2027 || '') && !usadas.has(m.id));
    if (!metas.length) return '';
    return `<div class="pj-sug">${ic('humanconnect')}<div><p><b>Tu Plan 2027 tiene ${metas.length} proyecto(s) de HumanConnect guardados como metas.</b> ¿Quieres verlos también aquí como proyectos? Las metas no cambian; sus tareas quedan enlazadas al proyecto.</p>
      <p class="nota">${metas.map(m => esc(m.nombre)).join(' · ')}</p>
      <div class="fila">${ui.btn('Sí, crearlos como proyectos', 'pjDelPlan', { clase: 'btn-primario btn-peq' })}${ui.btn('No, gracias', 'pjNoPlan', { clase: 'btn-texto btn-peq' })}</div></div></div>`;
  }
  function vistaProyectos() {
    const todos = db.lista('proyectos'), activos = todos.filter(p => p.estado !== 'terminado'), terminados = todos.filter(p => p.estado === 'terminado');
    const sueltas = T.ordenadas(t => T.abierta(t) && !T.proyecto(t.proyectoId));
    const lunes = u.lunes(u.hoy());
    let h = sugerenciaPlan();
    const datos = T.AREAS.map(a => {
      const pj = activos.filter(p => (p.area || 'Otros proyectos') === a);
      const su = sueltas.filter(t => (AREA_DE_CAT[t.categoria] || 'Otros proyectos') === a);
      const pend = su.length + pj.reduce((s, p) => s + T.resumenProyecto(p).pendientes, 0);
      return { a, pj, su, pend, id: 'pj-' + u.normal(a).replace(/\s+/g, '-') };
    });
    h += `<nav class="pj-indice" aria-label="Áreas">${datos.map(d => `<button type="button" class="pj-ind ${d.pend || d.pj.length ? '' : 'vacia'}" style="--cat:${colorArea(d.a)}" data-acc="pjIr" data-a="${esc(d.a)}"><span class="pj-ind-n">${d.pend}</span><span class="pj-ind-a">${esc(d.a)}</span>${d.pj.length ? `<span class="pj-ind-p">${d.pj.length} proyecto${d.pj.length > 1 ? 's' : ''}</span>` : ''}</button>`).join('')}</nav>
      <div class="pj-barra">${ui.btn('Nuevo proyecto', 'pjNuevo', { clase: 'btn-sec btn-peq', icono: 'mas' })}</div>`;
    h += datos.filter(d => d.pj.length || d.su.length || (estado.areasAbiertas && estado.areasAbiertas.has(d.a))).map(d => {
      const abierta = estado.areasAbiertas ? estado.areasAbiertas.has(d.a) : d.pj.length > 0;
      return `<details class="pj-area" id="${d.id}" data-area="${esc(d.a)}" style="--cat:${colorArea(d.a)}" ${abierta ? 'open' : ''}>
        <summary><h3>${esc(d.a)}</h3><span class="pj-area-n">${d.pend} por hacer</span>${ic('abajo')}</summary>
        <div class="pj-area-cuerpo">
          ${d.pj.length ? `<div class="pj-rejilla">${d.pj.map(proyectoHTML).join('')}</div>` : ''}
          ${d.su.length ? `<details class="pj-sueltas" ${d.pj.length ? '' : 'open'}><summary>Tareas sin proyecto <span>${d.su.length}</span></summary><div class="tq-lista">${d.su.map(t => T.html(t)).join('')}</div></details>` : ''}
          <button type="button" class="pj-btn pj-nuevo-area" data-acc="pjNuevo" data-area="${esc(d.a)}">${ic('mas')}Nuevo proyecto en ${esc(d.a)}</button>
        </div></details>`;
    }).join('');
    if (!activos.length && !sueltas.length) h += ui.vacio('Todavía no hay proyectos. Crea el primero con «Nuevo proyecto».');
    if (terminados.length) h += `<details class="tq-plegado"><summary><span class="tq-mano">Proyectos terminados</span> <span class="cuenta">${terminados.length}</span>${ic('abajo')}</summary><div class="pj-rejilla">${terminados.map(proyectoHTML).join('')}</div></details>`;
    return h;
  }

  /* ---------- Tablero ---------- */
  const COLUMNAS = [['pendiente', 'Pendiente', 'Lo que espera su turno'], ['en_curso', 'En curso', 'En lo que estás ahora'], ['completada', 'Hecho', 'Últimos 7 días']];
  const columnaDe = t => t.estado === 'completada' ? 'completada' : t.estado === 'en_curso' ? 'en_curso' : 'pendiente';
  const ASA = '<svg viewBox="0 0 12 20" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="4" r="1.5"/><circle cx="9" cy="4" r="1.5"/><circle cx="3" cy="10" r="1.5"/><circle cx="9" cy="10" r="1.5"/><circle cx="3" cy="16" r="1.5"/><circle cx="9" cy="16" r="1.5"/></g></svg>';
  function tarjetaTB(t) {
    const hecho = t.estado === 'completada', subs = t.subtareas || [], pj = T.proyecto(t.proyectoId), f = fechaDe(t);
    const pie = [];
    if (f && !hecho) pie.push(`<span class="${T.vencida(t) ? 'tb-antes' : ''}">${ic('agenda')}${esc(u.relativo(f))}</span>`);
    if (hecho && t.completadaEn) pie.push(`<span>${ic('check')}${esc(u.relativo(t.completadaEn))}</span>`);
    if (subs.length) pie.push(`<span>${ic('pasos')}${subs.filter(s => s.hecho).length}/${subs.length}</span>`);
    if (t.tiempo && !hecho) pie.push(`<span>${ic('reloj')}${esc(T.horas(+t.tiempo))}</span>`);
    return `<article class="tb-tarjeta tb2 ${hecho ? 'hecho' : ''}" data-tarea="${t.id}" style="--cat:${R.catColor(t.categoria)}">
      <div class="tb2-cab"><span class="tb2-pri tb2-${t.prioridad}">${esc(pts.PRIORIDADES[t.prioridad]?.corto || t.prioridad)}</span><span class="tb2-cat">${esc(t.categoria || '')}</span>
        <button type="button" class="tb-asa" data-acc="moverA" data-id="${t.id}" aria-label="Mover «${esc(t.nombre)}» a otra columna" title="Arrástrala o toca aquí para moverla">${ASA}</button></div>
      <div class="tb2-cuerpo">${ui.check(hecho, 'completar', `data-id="${t.id}"`, hecho ? 'Marcar como pendiente' : 'Completar tarea')}<button type="button" class="tb2-nombre" data-acc="editar" data-id="${t.id}"><span class="t-nombre ${t.resalte ? 'con-res' : ''}" ${t.resalte ? `style="--res:${esc(t.resalte)}"` : ''}>${esc(t.nombre)}</span>${stickerHTML(t)}</button></div>
      ${pj ? `<p class="tb2-pj">${ic('carpeta')}${esc(u.recorte(pj.nombre, 36))}</p>` : ''}
      ${pie.length ? `<p class="tb2-pie">${pie.join('')}</p>` : ''}
    </article>`;
  }
  function vistaTablero() {
    const hace7 = u.sumarDias(u.hoy(), -6), lim = estado.tbMas || {};
    const filtradas = filtrar(T.lista());
    const cuando = estado.f.cuando ? filtradas.filter(t => t.estado === 'completada' || T.grupoFecha(t) === estado.f.cuando) : filtradas;
    const ids = new Set(cuando.map(t => t.id));
    const cols = COLUMNAS.map(([k, n, ayuda]) => {
      const todas = T.ordenadas(t => ids.has(t.id) && columnaDe(t) === k && (k !== 'completada' || (t.completadaEn && t.completadaEn >= hace7)) && t.estado !== 'cancelada');
      const tope = lim[k] ? todas.length : 12, vis = todas.slice(0, tope);
      return `<section class="tb-col tb2-col" data-col="${k}" aria-label="${n}"><header><h3>${n}</h3><span class="tb2-n">${todas.length}</span><p>${ayuda}</p></header>
        <div class="tb-lista">${vis.map(tarjetaTB).join('') || '<p class="tb-vacio">Suelta aquí una tarjeta</p>'}
        ${todas.length > tope ? `<button type="button" class="tb2-mas" data-acc="tbMas" data-c="${k}">Ver ${todas.length - tope} más</button>` : ''}</div></section>`;
    }).join('');
    return `${filtrosHTML(false, true)}<div class="tablero tb2">${cols}</div>`;
  }

  T.moverAColumna = (id, destino) => {
    const t = db.obtener('tareas', id); if (!t) return;
    const actual = columnaDe(t); if (actual === destino) return;
    if (destino === 'completada') T.completar(t, true);
    else {
      if (actual === 'completada') T.completar(t, false);
      db.actualizar('tareas', id, { estado: destino, posponerHasta: null });
    }
  };
  function activarTablero(el) {
    const tab = el.querySelector('.tablero'); if (!tab) return;
    tab.addEventListener('pointerdown', e => {
      const asa = e.target.closest('.tb-asa'); if (!asa || e.button > 0) return;
      const card = asa.closest('.tb-tarjeta'); const x0 = e.clientX, y0 = e.clientY;
      let fant = null, col = null, dx = 0, dy = 0;
      const mover = ev => {
        if (!fant) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          const r = card.getBoundingClientRect(); dx = x0 - r.left; dy = y0 - r.top;
          fant = card.cloneNode(true); fant.classList.add('tb-fantasma'); fant.style.width = r.width + 'px'; document.body.appendChild(fant); card.classList.add('tb-origen');
          R.app.ocupadoTablero = true;
        }
        ev.preventDefault();
        fant.style.left = (ev.clientX - dx) + 'px'; fant.style.top = (ev.clientY - dy) + 'px';
        fant.style.visibility = 'hidden'; const bajo = document.elementFromPoint(ev.clientX, ev.clientY); fant.style.visibility = '';
        const c = bajo && bajo.closest('.tb-col'); if (col && col !== c) col.classList.remove('destino'); col = c; if (c) c.classList.add('destino');
        if (ev.clientY < 90) window.scrollBy(0, -14); else if (ev.clientY > window.innerHeight - 110) window.scrollBy(0, 14);
        const lista = tab; if (ev.clientX < 30) lista.scrollBy(-16, 0); else if (ev.clientX > window.innerWidth - 30) lista.scrollBy(16, 0);
      };
      const soltar = () => {
        window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        if (!fant) return; // fue un toque: lo atiende el clic (elegir columna)
        asa.dataset.arrastrado = '1'; setTimeout(() => { delete asa.dataset.arrastrado; }, 400);
        fant.remove(); card.classList.remove('tb-origen'); R.app.ocupadoTablero = false;
        if (col) { col.classList.remove('destino'); T.moverAColumna(card.dataset.tarea, col.dataset.col); R.app.refrescar(); }
      };
      window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    });
  }

  function activarFoco(el) {
    const hojas = el.querySelector('.tl-hoy'); if (!hojas) return;
    hojas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.button > 0) return;
      if (e.target.closest('button:not(.t-linea):not(.post-titulo), a, input, .menu-acc')) return;
      const card = e.target.closest('.tq-fila[data-tarea]'); if (!card || card.classList.contains('hecho')) return;
      const esPost = !!card.closest('.tl-foco'); const x0 = e.clientX, y0 = e.clientY;
      let fant = null, zona = null, dx = 0, dy = 0;
      const mover = ev => {
        if (!fant) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          const r = card.getBoundingClientRect(); dx = x0 - r.left; dy = y0 - r.top;
          fant = card.cloneNode(true); fant.classList.add('tq-fantasma'); fant.style.width = Math.min(r.width, 320) + 'px'; document.body.appendChild(fant); card.classList.add('tq-origen');
          R.app.ocupadoTablero = true; hojas.classList.add('arrastrando');
        }
        ev.preventDefault();
        fant.style.left = (ev.clientX - dx) + 'px'; fant.style.top = (ev.clientY - dy) + 'px';
        fant.style.visibility = 'hidden'; const bajo = document.elementFromPoint(ev.clientX, ev.clientY); fant.style.visibility = '';
        const z = bajo && bajo.closest(esPost ? '.tl-resto, .tl-mas' : '.tl-foco');
        if (zona && zona !== z) zona.classList.remove('destino'); zona = z; if (z) z.classList.add('destino');
      };
      const soltar = () => {
        window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        if (!fant) return;
        const bloquear = ev => { ev.stopPropagation(); ev.preventDefault(); };
        card.addEventListener('click', bloquear, { capture: true, once: true }); setTimeout(() => card.removeEventListener('click', bloquear, { capture: true }), 300);
        fant.remove(); card.classList.remove('tq-origen'); hojas.classList.remove('arrastrando'); R.app.ocupadoTablero = false;
        if (zona) {
          zona.classList.remove('destino'); const id = card.dataset.tarea;
          if (esPost) { db.actualizar('tareas', id, { focoFecha: null, fueraFocoFecha: u.hoy() }); ui.toast('Fuera de tu foco de hoy.'); }
          else { db.actualizar('tareas', id, { focoFecha: u.hoy(), fueraFocoFecha: null }); ui.toast('En tu foco de hoy.'); }
          R.app.refrescar();
        }
      };
      window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    });
  }

  /* ---------- Planear mi día ---------- */
  T.planearDia = f => planearDia(f || u.hoy());
  function planearDia(fecha) {
    const H0 = 6, H1 = 23, PX = 52; // horas visibles y alto de cada hora
    const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const foco = new Set(fecha === u.hoy() ? T.foco().map(t => t.id) : []);
    const lista = T.ordenadas(t => T.abierta(t) && (T.accionable(t) || t.planFecha === fecha))
      .sort((a, b) => ((b.planFecha === fecha) - (a.planFecha === fecha)) || (foco.has(b.id) - foco.has(a.id)) || ((b.fechaLimite === fecha) - (a.fechaLimite === fecha)) || T.orden(a, b));
    // Estado del plan mientras lo armas: nada se guarda hasta «Guardar»
    const principales = lista.filter(t => t.planFecha === fecha || foco.has(t.id) || (t.fechaLimite && t.fechaLimite <= fecha));
    const otras = lista.filter(t => !principales.includes(t));
    const plan = new Map(lista.map(t => [t.id, { inc: t.planFecha === fecha, ini: t.planFecha === fecha ? t.planHora || '' : '', fin: t.planFecha === fecha ? t.planFin || '' : '' }]));
    const durDe = (t, p) => p.ini && p.fin && p.fin > p.ini ? u.minutos(p.fin) - u.minutos(p.ini) : (+t.tiempo || 0);
    const eventos = R.agenda ? R.agenda.ocurrencias(fecha, fecha, { derivados: false }).filter(o => !o.cancelado) : [];
    const fijos = eventos.filter(o => o.ev.inicio).map(o => ({ titulo: o.ev.titulo, a: u.minutos(o.ev.inicio), z: o.ev.fin ? Math.max(u.minutos(o.ev.fin), u.minutos(o.ev.inicio) + 15) : u.minutos(o.ev.inicio) + 60, cat: o.ev.categoria }));
    const todoElDia = eventos.filter(o => !o.ev.inicio);
    const actividades = db.lista('actividades').filter(a => a.estado === 'programada' && a.fecha === fecha && a.hora).map(a => ({ titulo: a.titulo, a: u.minutos(a.hora), z: u.minutos(a.hora) + 60, cat: 'Ocio' }));
    const ocupados = [...fijos, ...actividades];
    let armada = null; // tarea elegida para ponerla con un toque en el horario
    const de = id => lista.find(t => t.id === id);

    const choques = () => {
      const bloques = [...plan].filter(([, p]) => p.inc && p.ini).map(([id, p]) => { const t = de(id); const a = u.minutos(p.ini); return { id, titulo: t.nombre, a, z: a + Math.max(15, durDe(t, p) || 60) }; });
      const out = [];
      bloques.forEach((b, i) => {
        ocupados.forEach(o => { if (b.a < o.z && b.z > o.a) out.push({ id: b.id, txt: `«${b.titulo}» se cruza con «${o.titulo}» (${u.fmtHora(hm(o.a))}–${u.fmtHora(hm(o.z))})` }); });
        bloques.slice(i + 1).forEach(c => { if (b.a < c.z && b.z > c.a) out.push({ id: b.id, otro: c.id, txt: `«${b.titulo}» y «${c.titulo}» están a la misma hora` }); });
      });
      return out;
    };
    const filaHTML = t => {
      const p = plan.get(t.id), d = +t.tiempo || 0;
      return `<div class="pd-fila ${p.inc ? 'elegida' : ''} ${armada === t.id ? 'armada' : ''}" data-fila="${t.id}" style="--cat:${R.catColor(t.categoria)}">
        <label class="pd-elige"><input type="checkbox" data-plan="${t.id}" ${p.inc ? 'checked' : ''} aria-label="Incluir «${esc(t.nombre)}» en este día"></label>
        <button type="button" class="pd-nombre" data-armar="${t.id}" title="Arrástrala al horario, o tócala y luego toca la hora"><span class="pd-punto" aria-hidden="true"></span><span class="pd-txt">${esc(t.nombre)}</span>${foco.has(t.id) ? `<span class="pd-foco" title="En tu foco de hoy">${ic('estrella')}</span>` : ''}</button>
        <span class="pd-min" title="Tiempo estimado">${d ? T.horas(d) : ''}</span>
        <span class="pd-horas"><input type="time" class="campo" data-ini="${t.id}" value="${esc(p.ini)}" step="900" aria-label="Desde"><span>–</span><input type="time" class="campo" data-fin="${t.id}" value="${esc(p.fin)}" step="900" aria-label="Hasta"></span>
      </div>`;
    };
    const horarioHTML = () => {
      const ch = choques(), conChoque = new Set(ch.flatMap(c => [c.id, c.otro]).filter(Boolean));
      const top = m => (m - H0 * 60) / 60 * PX;
      const horas = Array.from({ length: H1 - H0 }, (_, i) => `<div class="pd-hora" data-min="${(H0 + i) * 60}"><span>${esc(u.fmtHora(hm((H0 + i) * 60)))}</span><i data-min="${(H0 + i) * 60 + 30}"></i></div>`).join('');
      const fij = ocupados.filter(o => o.z > H0 * 60 && o.a < H1 * 60).map(o => `<div class="pd-bloque pd-fijo" style="top:${top(Math.max(o.a, H0 * 60))}px;height:${Math.max(18, top(Math.min(o.z, H1 * 60)) - top(Math.max(o.a, H0 * 60)))}px;--cat:${R.catColor(o.cat)}"><b>${esc(o.titulo)}</b><small>${esc(u.fmtHora(hm(o.a)))} · de tu agenda</small></div>`).join('');
      const tar = [...plan].filter(([, p]) => p.inc && p.ini).map(([id, p]) => {
        const t = de(id), a = u.minutos(p.ini), z = a + Math.max(15, durDe(t, p) || 60);
        return `<div class="pd-bloque pd-tarea ${conChoque.has(id) ? 'choque' : ''}" data-bloque="${id}" style="top:${top(a)}px;height:${Math.max(22, top(Math.min(z, H1 * 60)) - top(a))}px;--cat:${R.catColor(t.categoria)}" title="Arrástrala para cambiar la hora"><b>${esc(t.nombre)}</b><small>${esc(u.fmtHora(p.ini))}${p.fin ? '–' + esc(u.fmtHora(p.fin)) : ' · ' + (t.tiempo ? T.horas(+t.tiempo) : '1 h aprox.')}</small></div>`;
      }).join('');
      const sinHora = [...plan].filter(([, p]) => p.inc && !p.ini).map(([id]) => `<button type="button" class="pd-suelta" data-armar="${id}">${esc(de(id).nombre)}</button>`).join('');
      const ahora = fecha === u.hoy() ? u.minutos(u.ahoraHM()) : null;
      return `${todoElDia.length ? `<p class="pd-todo"><b>Todo el día:</b> ${todoElDia.map(o => esc(o.ev.titulo)).join(' · ')}</p>` : ''}
        ${sinHora ? `<div class="pd-sinhora"><span class="tq-mano">sin hora:</span> ${sinHora}</div>` : ''}
        <div class="pd-rejilla" style="height:${(H1 - H0) * PX}px">${horas}${fij}${tar}${ahora !== null && ahora > H0 * 60 && ahora < H1 * 60 ? `<div class="pd-ahora" style="top:${top(ahora)}px" aria-hidden="true"></div>` : ''}</div>
        ${ch.length ? `<div class="pd-choques" role="status">${ch.map(c => `<p>${ic('alerta')}${esc(c.txt)}</p>`).join('')}</div>` : ''}`;
    };
    const cargaCaja = () => {
      const elegidas = [...plan].filter(([, p]) => p.inc).map(([id, p]) => Object.assign({}, de(id), { planHora: p.ini, planFin: p.fin }));
      return cargaHTML(T.carga(fecha, elegidas), fecha === u.hoy() ? 'Tu día' : 'Ese día', true);
    };
    const titulo = fecha === u.hoy() ? 'hoy' : fecha === u.sumarDias(u.hoy(), 1) ? 'mañana' : u.fmtFecha(fecha, 'larga');
    const m = ui.modal({
      titulo: 'Planear mi día', ancho: 'ancho planificador',
      html: `<div class="pd-cab"><button type="button" class="icono-btn" data-acc="dia" data-n="-1" aria-label="Día anterior" ${fecha <= u.hoy() ? 'disabled' : ''}>${ic('izq')}</button>
          <p class="pd-dia"><span class="tq-mano">plan para</span> <b>${esc(titulo)}</b></p>
          <button type="button" class="icono-btn" data-acc="dia" data-n="1" aria-label="Día siguiente">${ic('der')}</button>
          <input type="date" id="plan-fecha" class="campo" value="${fecha}" min="${u.hoy()}" aria-label="Elegir otro día"></div>
        <div id="plan-carga">${cargaCaja()}</div>
        ${lista.length ? `<div class="pd-cuerpo">
          <section class="pd-lista" aria-label="Tus tareas"><p class="pd-ayuda">Marca lo que harás y arrástralo al horario.</p>${principales.map(filaHTML).join('') || '<p class="nota">Nada planeado ni con fecha para este día todavía. Elige abajo.</p>'}${otras.length ? `<details class="pd-otras"><summary><span class="tq-mano">más tareas para elegir</span> <span class="cuenta">${otras.length}</span>${ic('abajo')}</summary>${otras.map(filaHTML).join('')}</details>` : ''}</section>
          <section class="pd-horario" aria-label="Horario del día">${horarioHTML()}</section></div>` : ui.vacio('No hay tareas pendientes para planear.')}`,
      botones: `${lista.length ? '<button type="button" class="btn btn-sec" data-acc="auto">Acomodar en mis huecos</button>' : ''}<span class="espacio"></span><button type="button" class="btn btn-sec" data-cerrar>Cancelar</button>${lista.length ? '<button type="button" class="btn btn-sec" data-acc="guardar">Guardar</button><button type="button" class="btn btn-primario" data-acc="guardar" data-ver="1">Guardar y ver mi agenda</button>' : ''}`,
      acciones: {
        dia: (b, e, mm) => { mm.cerrar(); planearDia(u.sumarDias(fecha, +b.dataset.n)); },
        auto: () => {
          let elegidas = [...plan].filter(([, p]) => p.inc).map(([id]) => id);
          if (!elegidas.length) { elegidas = lista.filter(t => foco.has(t.id)).map(t => t.id); elegidas.forEach(id => { plan.get(id).inc = true; }); }
          const ocupado = ocupados.map(o => [o.a, o.z]);
          elegidas.forEach(id => { const p = plan.get(id); if (p.ini) { const a = u.minutos(p.ini); ocupado.push([a, a + (durDe(de(id), p) || 60)]); } });
          let desde = 9 * 60; if (fecha === u.hoy()) desde = Math.max(desde, Math.ceil((u.minutos(u.ahoraHM()) + 10) / 15) * 15);
          let sinLugar = 0;
          elegidas.forEach(id => {
            const p = plan.get(id); if (p.ini) return;
            const dur = Math.min(+de(id).tiempo || 60, 240);
            let s = desde; while (s + dur <= 21 * 60 && ocupado.some(([a, z]) => s < z && s + dur > a)) s += 15;
            if (s + dur > 21 * 60) { sinLugar++; return; }
            p.ini = hm(s); p.fin = hm(s + dur); ocupado.push([s, s + dur]);
          });
          pintar(true);
          ui.toast(sinLugar ? `Acomodé lo que cabía hasta las 9:00 p. m.; ${sinLugar} quedaron sin hora.` : 'Listo: revisa las horas y muévelas si quieres.');
        },
        guardar: (b, e, mm) => {
          for (const [id, p] of plan) if (p.inc && p.ini && p.fin && p.fin <= p.ini) { ui.toast(`En «${de(id).nombre}» la hora «hasta» debe ser después de «desde».`, 'error'); return; }
          let n = 0;
          for (const [id, p] of plan) {
            const t = db.obtener('tareas', id); if (!t) continue;
            if (p.inc) {
              n++; const nuevo = { planFecha: fecha, planHora: p.ini || null, planFin: p.ini && p.fin ? p.fin : null };
              if (t.planFecha !== nuevo.planFecha || (t.planHora || null) !== nuevo.planHora || (t.planFin || null) !== nuevo.planFin) {
                db.actualizar('tareas', id, nuevo);
                T.anotar(id, `Planeada para el ${u.fmtFecha(fecha)}${nuevo.planHora ? ', ' + u.fmtHora(nuevo.planHora) + (nuevo.planFin ? '–' + u.fmtHora(nuevo.planFin) : '') : ' (sin hora)'}`);
              }
            } else if (t.planFecha === fecha) { db.actualizar('tareas', id, { planFecha: null, planHora: null, planFin: null }); T.anotar(id, `Quitada del plan del ${u.fmtFecha(fecha)}`); }
          }
          mm.cerrar(); ui.toast(n ? `Tu plan quedó en la agenda: ${n} tarea(s).` : 'Plan del día vacío.');
          if (b.dataset.ver && R.agenda) { R.agenda.est.fecha = fecha; R.agenda.est.vista = 'dia'; R.app.ir('agenda'); } else R.app.refrescar();
        }
      }
    });
    const caja = s => m.capa.querySelector(s);
    function pintar(lista2) {
      const h = caja('.pd-horario'); if (h) { const sc = h.scrollTop; h.innerHTML = horarioHTML(); h.scrollTop = sc; }
      const c = caja('#plan-carga'); if (c) c.innerHTML = cargaCaja();
      if (lista2) lista.forEach(t => { const f = caja(`[data-fila="${t.id}"]`); if (f) { const p = plan.get(t.id); f.classList.toggle('elegida', p.inc); f.classList.toggle('armada', armada === t.id); f.querySelector('[data-plan]').checked = p.inc; f.querySelector('[data-ini]').value = p.ini; f.querySelector('[data-fin]').value = p.fin; } });
    }
    const poner = (id, min) => {
      const t = de(id), p = plan.get(id); if (!t) return;
      const dur = p.ini && p.fin && p.fin > p.ini ? u.minutos(p.fin) - u.minutos(p.ini) : Math.min(+t.tiempo || 60, 480);
      const a = Math.max(H0 * 60, Math.min(min, H1 * 60 - 15));
      Object.assign(p, { inc: true, ini: hm(a), fin: hm(Math.min(a + dur, 23 * 60 + 59)) });
      armada = null; pintar(true);
    };
    const minDe = (ev) => { const r = caja('.pd-rejilla').getBoundingClientRect(); return Math.round(((ev.clientY - r.top) / PX * 60 + H0 * 60) / 15) * 15; };
    // Al abrir, el horario se ubica cerca de la primera hora ocupada (o de ahora)
    setTimeout(() => {
      const h = caja('.pd-horario'); if (!h) return;
      const prim = [...[...plan].filter(([, p]) => p.inc && p.ini).map(([, p]) => u.minutos(p.ini)), ...ocupados.map(o => o.a), fecha === u.hoy() ? u.minutos(u.ahoraHM()) : 8 * 60];
      h.scrollTop = Math.max(0, (Math.min(...prim) - H0 * 60 - 30) / 60 * PX);
    }, 40);
    m.capa.addEventListener('click', e => {
      if (e.target.closest('[data-acc="irAjustes"]')) { m.cerrar(); R.app.ir('ajustes'); return; }
      const arm = e.target.closest('[data-armar]');
      if (arm && !arm.dataset.movida) { armada = armada === arm.dataset.armar ? null : arm.dataset.armar; pintar(true); if (armada) ui.toast('Ahora toca la hora en el horario.'); return; }
      const bl = e.target.closest('.pd-tarea');
      if (bl && !bl.dataset.movida) { armada = bl.dataset.bloque; pintar(true); caja(`[data-fila="${armada}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      if (armada && e.target.closest('.pd-rejilla') && !e.target.closest('.pd-bloque')) poner(armada, minDe(e));
    });
    m.capa.addEventListener('change', e => {
      const x = e.target;
      if (x.id === 'plan-fecha' && x.value && x.value !== fecha) { m.cerrar(); planearDia(x.value < u.hoy() ? u.hoy() : x.value); return; }
      if (x.dataset.plan) { const p = plan.get(x.dataset.plan); p.inc = x.checked; if (!x.checked) { p.ini = ''; p.fin = ''; } pintar(true); }
      if (x.dataset.ini !== undefined && x.dataset.ini) {
        const id = x.dataset.ini, p = plan.get(id); p.ini = x.value; p.inc = p.inc || !!x.value;
        if (x.value && !p.fin) p.fin = hm(Math.min(u.minutos(x.value) + (+de(id).tiempo || 60), 23 * 60 + 59));
        if (!x.value) p.fin = '';
        pintar(true);
      }
      if (x.dataset.fin !== undefined && x.dataset.fin) {
        const p = plan.get(x.dataset.fin); p.fin = x.value;
        if (p.ini && p.fin && p.fin <= p.ini) ui.toast('La hora «hasta» debe ser después de «desde».', 'error');
        pintar(false);
      }
    });
    // Arrastrar: de la lista al horario, o un bloque a otra hora
    m.capa.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const origen = e.target.closest('.pd-nombre, .pd-tarea, .pd-suelta'); if (!origen) return;
      const id = origen.dataset.armar || origen.dataset.bloque; const x0 = e.clientX, y0 = e.clientY;
      let fant = null, marca = null;
      const mover = ev => {
        if (!fant) {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          fant = document.createElement('div'); fant.className = 'pd-fantasma'; fant.textContent = de(id).nombre; document.body.appendChild(fant);
          marca = document.createElement('div'); marca.className = 'pd-marca'; caja('.pd-rejilla').appendChild(marca);
          if (origen.classList.contains('pd-tarea')) origen.classList.add('moviendo');
        }
        ev.preventDefault();
        fant.style.left = ev.clientX + 12 + 'px'; fant.style.top = ev.clientY + 8 + 'px';
        const r = caja('.pd-rejilla').getBoundingClientRect(), dentro = ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
        marca.hidden = !dentro;
        if (dentro) { const mm = minDe(ev); marca.style.top = (mm - H0 * 60) / 60 * PX + 'px'; marca.dataset.t = u.fmtHora(hm(Math.max(H0 * 60, mm))); }
        const h = caja('.pd-horario'), rh = h.getBoundingClientRect();
        if (ev.clientY < rh.top + 30) h.scrollBy(0, -12); else if (ev.clientY > rh.bottom - 30) h.scrollBy(0, 12);
      };
      const soltar = ev => {
        window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        if (!fant) return;
        const dentro = !marca.hidden; fant.remove(); marca.remove(); origen.classList.remove('moviendo');
        origen.dataset.movida = '1'; setTimeout(() => { delete origen.dataset.movida; }, 300);
        if (dentro) poner(id, minDe(ev));
      };
      window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    });
  }

  /* ---------- Cerrar mi día ---------- */
  /** Cierre del día: mirar lo que pasó y decidir, una por una, qué sigue. Nada se mueve solo. */
  const DECISIONES = [['mantener', 'Mantener'], ['man', 'Mañana'], ['otra', 'Otro día'], ['bloqueada', 'Bloqueada'], ['soltar', 'Sin fecha'], ['cancelar', 'Cancelar'], ['descartar', 'Descartar']];
  T.cierreDe = fecha => db.lista('cierres').find(c => c.fecha === fecha);
  function cerrarDia() {
    const hoy = u.hoy(), man = u.sumarDias(hoy, 1), previo = T.cierreDe(hoy);
    const hechas = T.lista().filter(t => t.estado === 'completada' && t.completadaEn === hoy).sort(T.orden);
    const l = T.ordenadas(t => T.accionable(t) && ((t.fechaLimite && t.fechaLimite <= hoy) || (t.planFecha && t.planFecha <= hoy) || t.focoFecha === hoy));
    const bloqueadas = T.lista().filter(t => t.estado === 'bloqueada').length;
    const atrasadas = l.filter(T.vencida).length;
    const principal = t => t.prioridad === 'P1' || t.prioridad === 'P2' || (t.objetivoId && T.aporte(t) !== 'ninguno') || !!T.proyecto(t.proyectoId);
    const logros = hechas.filter(principal);
    const estimado = u.suma(hechas, t => +t.tiempo || 0);
    const real = () => u.suma(hechas, t => +(m.capa.querySelector(`[data-real="${t.id}"]`)?.value || 0));
    const dato = (n, txt, cls = '') => `<div class="cd-dato ${cls}"><b>${n}</b><span>${txt}</span></div>`;
    const fila = t => `<div class="cd-fila" data-fila="${t.id}" style="--cat:${R.catColor(t.categoria)}">
        <p class="cd-nombre"><span class="pd-punto"></span>${esc(t.nombre)}${T.vencida(t) ? `<small>desde ${esc(u.fmtFecha(t.fechaLimite, 'corta'))}</small>` : ''}</p>
        <div class="cd-opciones" role="radiogroup" aria-label="¿Qué hago con «${esc(t.nombre)}»?">${DECISIONES.map(([k, n], i) => `<label class="cd-op cd-${k}"><input type="radio" name="cd-${t.id}" value="${k}" ${i === 0 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
        <div class="cd-extra" data-extra="${t.id}" hidden><input type="date" class="campo" data-otra="${t.id}" min="${man}" value="${u.sumarDias(hoy, 2)}" aria-label="Nueva fecha" hidden><input class="campo" data-motivo="${t.id}" placeholder="¿Qué la bloquea?" aria-label="Qué la bloquea" hidden></div>
      </div>`;
    const m = ui.modal({
      titulo: 'Cerrar mi día', ancho: 'ancho cierre-dia',
      html: `<div class="cd-cab"><svg class="tl-momento tl-luna" viewBox="0 0 40 40" aria-hidden="true"><path d="M26 7a13 13 0 1 0 7 19A11 11 0 0 1 26 7z"/><path d="M31 9l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/></svg>
          <div><p class="tl-hola">${previo ? 'ya cerraste hoy, puedes revisarlo' : 'antes de descansar'}</p><p class="cd-titulo">${esc(u.cap(u.fmtFecha(hoy, 'larga')))}</p></div></div>
        <div class="cd-datos">${dato(hechas.length, 'completadas', 'ok')}${dato(l.length, 'pendientes de hoy')}${dato(atrasadas, 'de días anteriores')}${dato(bloqueadas, 'bloqueadas')}
          <div class="cd-dato cd-tiempo"><b id="cd-real">${estimado ? T.horas(estimado) : '—'}</b><span>estimado${hechas.length ? ' · <i id="cd-real-txt">real: escríbelo abajo</i>' : ''}</span></div></div>
        ${hechas.length ? `<section class="cd-bloque"><h3>Lo que lograste</h3>${logros.length ? `<p class="cd-logros">${ic('estrella')}${logros.map(t => esc(t.nombre)).slice(0, 4).join(' · ')}</p>` : ''}
          <div class="cd-hechas">${hechas.map(t => `<div class="cd-hecha"><span class="cd-ok">${ic('check')}</span><span class="cd-hn">${esc(t.nombre)}</span><label class="cd-real"><span>tiempo real</span><input type="number" class="campo" min="0" step="5" data-real="${t.id}" value="${esc(t.tiempoReal || '')}" placeholder="${t.tiempo ? esc(t.tiempo) : 'min'}" aria-label="Minutos que te llevó «${esc(t.nombre)}»"></label></div>`).join('')}</div>
          <p class="nota">El tiempo real es opcional: sirve para estimar mejor la próxima vez.</p></section>`
        : '<p class="cd-vacio">Hoy no marcaste tareas completadas, y también está bien: descansar es parte del plan.</p>'}
        ${l.length ? `<section class="cd-bloque"><h3>Lo que quedó</h3><p class="nota">Lo que no se hizo no es un fracaso. Decide una por una; si no eliges, se queda como está.</p><div class="cd-lista">${l.map(fila).join('')}</div></section>` : '<p class="cd-vacio">No quedó nada pendiente de hoy.</p>'}
        <section class="cd-bloque"><label class="cd-nota-l" for="cd-nota">Una línea sobre tu día (opcional)</label><input id="cd-nota" class="campo" value="${esc(previo && previo.nota || '')}" placeholder="Ej.: avancé mucho con HumanConnect"></section>`,
      botones: '<button type="button" class="btn btn-sec" data-cerrar>Ahora no</button><button type="button" class="btn btn-primario" data-acc="listo">Cerrar el día</button>',
      acciones: {
        listo: (b, e, mm) => {
          for (const t of l) { const v = mm.capa.querySelector(`[name="cd-${t.id}"]:checked`).value; if (v === 'bloqueada' && !mm.capa.querySelector(`[data-motivo="${t.id}"]`).value.trim()) { ui.toast(`Escribe qué bloquea «${t.nombre}».`, 'error'); mm.capa.querySelector(`[data-motivo="${t.id}"]`).focus(); return; } }
          const decisiones = [];
          hechas.forEach(t => { const x = mm.capa.querySelector(`[data-real="${t.id}"]`); const n = x && x.value !== '' ? Math.max(0, Math.round(+x.value)) : null; if ((t.tiempoReal || null) !== n) db.actualizar('tareas', t.id, { tiempoReal: n }); });
          l.forEach(t => {
            const v = mm.capa.querySelector(`[name="cd-${t.id}"]:checked`).value; decisiones.push({ id: t.id, nombre: t.nombre, accion: v });
            if (v === 'mantener') return;
            if (v === 'man' || v === 'otra') {
              let d = v === 'man' ? man : (mm.capa.querySelector(`[data-otra="${t.id}"]`).value || man); if (d < man) d = man;
              const c = { vecesReprogramada: (t.vecesReprogramada || 0) + 1, focoFecha: null };
              if (t.fechaLimite && t.fechaLimite <= hoy) c.fechaLimite = d;
              if (!t.fechaLimite || t.fechaLimite <= hoy || (t.planFecha && t.planFecha <= hoy) || t.focoFecha === hoy) { c.planFecha = d; c.planHora = null; c.planFin = null; }
              db.actualizar('tareas', t.id, c); T.anotar(t.id, v === 'man' ? 'Pasada a mañana en el cierre del día' : `Movida al ${u.fmtFecha(d)} en el cierre del día`);
              decisiones[decisiones.length - 1].fecha = d; return;
            }
            if (v === 'bloqueada') { const mo = mm.capa.querySelector(`[data-motivo="${t.id}"]`).value.trim(); db.actualizar('tareas', t.id, { estado: 'bloqueada', motivoBloqueo: mo }); T.anotar(t.id, `Bloqueada: «${mo}»`); return; }
            if (v === 'soltar') { db.actualizar('tareas', t.id, { fechaLimite: null, planFecha: null, planHora: null, planFin: null, focoFecha: null }); T.anotar(t.id, 'Sin fecha desde el cierre del día'); return; }
            if (v === 'cancelar') { db.actualizar('tareas', t.id, { estado: 'cancelada', canceladaEn: hoy, planFecha: null, planHora: null, planFin: null }); T.anotar(t.id, 'Cancelada en el cierre del día'); return; }
            if (v === 'descartar') { db.actualizar('tareas', t.id, { estado: 'cancelada', descartada: true, canceladaEn: hoy, planFecha: null, planHora: null, planFin: null }); T.anotar(t.id, 'Descartada en el cierre del día: ya no era necesaria'); }
          });
          const registro = { fecha: hoy, completadas: hechas.map(t => t.id), pendientes: l.length, atrasadas, bloqueadas, estimado, real: real(), decisiones: (previo ? (previo.decisiones || []).filter(d => !decisiones.some(x => x.id === d.id)) : []).concat(decisiones.filter(d => d.accion !== 'mantener')), nota: mm.capa.querySelector('#cd-nota').value.trim() };
          previo ? db.actualizar('cierres', previo.id, registro) : db.crear('cierres', registro);
          const movidas = decisiones.filter(d => d.accion !== 'mantener').length;
          mm.cerrar(); ui.toast(movidas ? `Día cerrado: decidiste sobre ${movidas} tarea(s). Buen descanso.` : 'Día cerrado. Buen descanso.'); R.app.refrescar();
        }
      }
    });
    const pintarReal = () => { const r = real(), x = m.capa.querySelector('#cd-real-txt'); if (x) x.textContent = r ? `real: ${T.horas(r)}` : 'real: escríbelo abajo'; };
    pintarReal();
    m.capa.addEventListener('input', e => { if (e.target.dataset.real !== undefined) pintarReal(); });
    m.capa.addEventListener('change', e => {
      const x = e.target; if (x.type !== 'radio') return;
      const id = x.name.slice(3), ex = m.capa.querySelector(`[data-extra="${id}"]`);
      ex.hidden = !['otra', 'bloqueada'].includes(x.value);
      m.capa.querySelector(`[data-otra="${id}"]`).hidden = x.value !== 'otra';
      m.capa.querySelector(`[data-motivo="${id}"]`).hidden = x.value !== 'bloqueada';
      m.capa.querySelector(`[data-fila="${id}"]`).dataset.dec = x.value;
    });
  }


  function elegirResalte(t) {
    const m = ui.modal({
      titulo: 'Resaltar tarea', ancho: 'estrecho',
      html: `<p class="nota">Elige el color del resaltador para «${esc(t.nombre)}».</p><div class="res-ops">${RESALTES.map(([c, n]) => `<button type="button" class="res-op ${t.resalte === c ? 'activo' : ''}" data-acc="poner" data-c="${c}" aria-label="${n}"><span class="t-nombre con-res" style="--res:${c}">${n}</span></button>`).join('')}<button type="button" class="res-op" data-acc="poner" data-c="">Sin resaltar</button></div>`,
      acciones: { poner: (b, e, mm) => { db.actualizar('tareas', t.id, { resalte: b.dataset.c || null }); mm.cerrar(); R.app.refrescar(); } }
    });
    return m;
  }
  function elegirSticker(t) {
    const formas = R.papel && R.papel.formas ? R.papel.formas() : [];
    const COLS = [['#7A2E3A', 'Burdeos'], ['#5E3A4E', 'Ciruela'], ['#6B7144', 'Oliva'], ['#B9827F', 'Rosa'], ['#C9A96E', 'Miel']];
    let color = t.stickerColor || COLS[0][0];
    const pintar = () => `<div class="stk-colores">${COLS.map(([c, n]) => `<button type="button" class="pl-color ${c === color ? 'activo' : ''}" style="--c:${c}" data-acc="color" data-c="${c}" aria-label="${n}"></button>`).join('')}</div>
      <div class="stk-ops">${formas.map(([f, n]) => `<button type="button" class="pl-stk ${t.sticker === f ? 'activo' : ''}" data-acc="poner" data-f="${f}" aria-label="${esc(n)}" title="${esc(n)}">${R.papel.svgForma(f, color)}</button>`).join('')}</div>
      <button type="button" class="btn btn-sec btn-peq" data-acc="poner" data-f="">Quitar sticker</button>`;
    const m = ui.modal({
      titulo: 'Ponerle un sticker', ancho: 'estrecho', html: `<div class="stk-caja">${pintar()}</div>`,
      acciones: {
        color: (b, e, mm) => { color = b.dataset.c; mm.capa.querySelector('.stk-caja').innerHTML = pintar(); },
        poner: (b, e, mm) => { db.actualizar('tareas', t.id, { sticker: b.dataset.f || null, stickerColor: b.dataset.f ? color : null }); mm.cerrar(); R.app.refrescar(); }
      }
    });
    return m;
  }
  function moverA(id) {
    const t = db.obtener('tareas', id); if (!t) return;
    ui.modal({
      titulo: 'Mover a…', ancho: 'estrecho',
      html: `<p class="nota">«${esc(t.nombre)}»</p><div class="mover-ops">${COLUMNAS.map(([k, n]) => `<button type="button" class="btn ${columnaDe(t) === k ? 'btn-primario' : 'btn-sec'}" data-acc="a" data-c="${k}">${n}</button>`).join('')}</div>`,
      acciones: { a: (b, e, mm) => { mm.cerrar(); T.moverAColumna(id, b.dataset.c); R.app.refrescar(); } }
    });
  }

  /* ---------- Anotar rápido (campo arriba de la lista) ---------- */
  const PESTANAS = [['ahora', 'Hoy', 'Lo de hoy', '#7A2E3A'], ['inbox', 'Inbox', 'Inbox', '#A79B8C'], ['todas', 'Todas', 'Todas', '#B9965B'], ['area', 'Proyectos', 'Proyectos y áreas', '#6B7144'], ['tablero', 'Tablero', 'Tablero', '#8A6E8F'], ['hechas', 'Hechas', 'Completadas', '#5E3A4E']];
  const capturaHTML = () => `<div class="captura ${estado.borrador ? 'con-texto' : ''}"><label class="sr" for="tq-rapida">Anotar en el Inbox</label>
    <div class="captura-fila">${ic('mas')}<input id="tq-rapida" class="captura-campo" placeholder="anota algo y pulsa Enter…" title="Ejemplo: «Enviar propuesta a cliente mañana P1»" autocomplete="off" enterkeyhint="done" value="${esc(estado.borrador || '')}"><button type="button" class="btn btn-sec btn-peq" data-acc="rapidaTarea" title="Abre la tarea para confirmarla antes de guardarla">Crear tarea</button><button type="button" class="btn btn-primario btn-peq" data-acc="rapida">Al Inbox</button></div>
    <p class="captura-vista" id="tq-vista" aria-live="polite">${esc(T.describir(T.interpretar(estado.borrador || '')))}</p></div>`;
  function agregarRapida() {
    const inp = document.getElementById('tq-rapida'); if (!inp) return;
    const e = B.guardar(inp.value);
    if (!e) { ui.toast('Escribe primero qué quieres anotar.', 'error'); inp.focus(); return; }
    estado.borrador = ''; estado.enfocarRapida = true; ui.toast('Guardado en tu Inbox.'); R.app.refrescar();
  }
  function activarCaptura(el) {
    const inp = el.querySelector('#tq-rapida'); if (!inp) return;
    const vista = el.querySelector('#tq-vista');
    inp.addEventListener('input', () => { estado.borrador = inp.value; vista.textContent = T.describir(T.interpretar(inp.value)); inp.closest('.captura').classList.toggle('con-texto', !!inp.value.trim()); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); agregarRapida(); } });
    if (estado.enfocarRapida) { estado.enfocarRapida = false; inp.focus({ preventScroll: true }); }
  }

  /* ---------- Exportación (CSV para Excel) ---------- */
  const COLS_CSV = [
    { l: 'ID', k: 'id' }, { l: 'Tarea', k: 'nombre' }, { l: 'Descripción', k: 'descripcion' },
    { l: 'Estado', v: t => t.descartada ? 'Descartada' : ESTADOS[t.estado] || t.estado }, { l: 'Prioridad', k: 'prioridad' },
    { l: 'Categoría', k: 'categoria' }, { l: 'Contexto', v: t => CONTEXTOS[t.contexto] || t.contexto || '' },
    { l: 'Proyecto ID', k: 'proyectoId' }, { l: 'Proyecto', v: t => T.proyecto(t.proyectoId)?.nombre || '' },
    { l: 'Objetivo ID', k: 'objetivoId' }, { l: 'Objetivo', v: t => db.obtener('metas', t.objetivoId)?.nombre || '' }, { l: 'También acompaña a', v: t => (t.otrasMetas || []).map(id => db.obtener('metas', id)?.nombre || '').join(' | ') },
    { l: 'Fecha límite', k: 'fechaLimite' }, { l: 'Planificada para', k: 'planFecha' }, { l: 'Hora inicio', k: 'planHora' }, { l: 'Hora fin', k: 'planFin' },
    { l: 'Tiempo estimado (min)', k: 'tiempo' }, { l: 'Tiempo real (min)', k: 'tiempoReal' }, { l: 'Dificultad', k: 'dificultad' },
    { l: 'Creada', v: t => (t.creado || '').slice(0, 10) }, { l: 'Completada', k: 'completadaEn' }, { l: 'Cancelada', k: 'canceladaEn' },
    { l: 'Veces pospuesta', v: t => t.vecesPospuesta || 0 }, { l: 'Veces reprogramada', v: t => t.vecesReprogramada || 0 },
    { l: 'Motivo de bloqueo', k: 'motivoBloqueo' }, { l: 'Delegada a', k: 'delegadaA' },
    { l: 'Se repite', v: t => repite(t) ? T.textoRegla(t) : '' }, { l: 'Serie ID', k: 'serie' },
    { l: 'Pasos', v: t => (t.subtareas || []).length ? `${t.subtareas.filter(s => s.hecho).length}/${t.subtareas.length}` : '' },
    { l: 'Notas', k: 'notas' }, { l: 'Puntos', v: t => t.estado === 'completada' ? pts.deTarea(t) : '' }
  ];
  /** En el período si se creó, se planificó, vencía, se completó o se canceló entre esas fechas. */
  const enPeriodo = (t, d, h) => [(t.creado || '').slice(0, 10), t.planFecha, t.fechaLimite, t.completadaEn, t.canceladaEn].some(f => f && f >= d && f <= h);
  T.filtroExport = (tipo, o = {}) => {
    const l = T.lista();
    if (tipo === 'hechas') return l.filter(t => t.estado === 'completada');
    if (tipo === 'pendientes') return l.filter(T.abierta);
    if (tipo === 'proyecto') return l.filter(t => o.proy === '-' ? !T.proyecto(t.proyectoId) : t.proyectoId === o.proy);
    if (tipo === 'periodo') return l.filter(t => enPeriodo(t, o.desde, o.hasta));
    return l;
  };
  T.csvTareas = lista => u.csv(lista.slice().sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || ''))), COLS_CSV);
  T.exportar = () => {
    const hoy = u.hoy(), pjs = db.lista('proyectos');
    const op = (v, n, extra = '') => `<label class="ex-op"><input type="radio" name="ex-tipo" value="${v}" ${v === 'todas' ? 'checked' : ''}><span><b>${n}</b>${extra}</span></label>`;
    const cuenta = () => { const tipo = m.capa.querySelector('[name="ex-tipo"]:checked').value; return T.filtroExport(tipo, { proy: m.capa.querySelector('#ex-proy')?.value, desde: m.capa.querySelector('#ex-desde').value, hasta: m.capa.querySelector('#ex-hasta').value }); };
    const m = ui.modal({
      titulo: 'Exportar mis tareas', ancho: 'estrecho',
      html: `<p class="nota" style="margin-bottom:12px">Archivo CSV que se abre en Excel o Google Sheets. Incluye fechas (AAAA-MM-DD), estado, prioridad y los ID de proyecto, objetivo y serie para relacionar las tareas.</p>
        <div class="ex-ops">${op('todas', 'Todas las tareas')}${op('pendientes', 'Pendientes', '<small>todas las que siguen abiertas</small>')}${op('hechas', 'Completadas')}
        ${op('proyecto', 'De un proyecto', `<select class="campo" id="ex-proy" aria-label="Proyecto"><option value="-">Sin proyecto</option>${pjs.map(p => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select>`)}
        ${op('periodo', 'De un período', `<small>creadas, planificadas, con fecha límite, completadas o canceladas entre:</small><span class="ex-fechas"><input type="date" class="campo" id="ex-desde" value="${u.lunes(hoy)}" aria-label="Desde"><input type="date" class="campo" id="ex-hasta" value="${hoy}" aria-label="Hasta"></span>`)}</div>
        <p class="ex-n" id="ex-n"></p>`,
      botones: '<button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-primario" data-acc="bajar">Descargar CSV</button>',
      acciones: {
        bajar: (b, e, mm) => {
          const tipo = mm.capa.querySelector('[name="ex-tipo"]:checked').value;
          if (tipo === 'periodo' && mm.capa.querySelector('#ex-desde').value > mm.capa.querySelector('#ex-hasta').value) { ui.toast('La fecha «desde» debe ser antes de «hasta».', 'error'); return; }
          const l = cuenta(); if (!l.length) { ui.toast('No hay tareas con esa opción.', 'aviso'); return; }
          const sufijo = { todas: 'todas', pendientes: 'pendientes', hechas: 'completadas', proyecto: 'proyecto', periodo: `${mm.capa.querySelector('#ex-desde').value}_a_${mm.capa.querySelector('#ex-hasta').value}` }[tipo];
          u.descargar(`reset2027-tareas-${sufijo}-${hoy}.csv`, T.csvTareas(l), 'text/csv;charset=utf-8'); mm.cerrar(); ui.toast(`${l.length} tarea(s) exportadas.`);
        }
      }
    });
    const pintar = () => { const n = cuenta().length; m.capa.querySelector('#ex-n').textContent = `${n} tarea${n === 1 ? '' : 's'} en el archivo`; };
    m.capa.addEventListener('change', pintar); m.capa.addEventListener('input', pintar);
    m.capa.querySelectorAll('#ex-proy, #ex-desde, #ex-hasta').forEach(x => x.addEventListener('focus', () => { x.closest('.ex-op').querySelector('input[type=radio]').checked = true; pintar(); }));
    pintar();
  };

  R.mod.tareas = {
    render(el) {
      const hoyH = T.lista().filter(t => t.completadaEn === u.hoy()).length;
      const v = PESTANAS.some(p => p[0] === estado.vista) ? estado.vista : 'ahora';
      const nIn = B.nuevas().length;
      const pest = `<nav class="tl-pestanas" role="tablist" aria-label="Vistas de Mis tareas">${PESTANAS.map(([k, n, largo, c]) => `<button type="button" role="tab" class="tq-pest tl-pest ${k === v ? 'activa' : ''}" style="--c:${c}" aria-selected="${k === v}" title="${esc(largo)}" data-acc="vista" data-v="${k}">${n}${k === 'inbox' && nIn ? `<b class="tq-pest-n">${nIn}</b>` : ''}</button>`).join('')}</nav>`;
      const cuerpo = (v === 'tablero' ? '' : capturaHTML()) + ({ ahora: vistaHoy, inbox: vistaInbox, todas: vistaTodas, area: vistaProyectos, tablero: vistaTablero, hechas: vistaHechas }[v])();
      const hojas = `<div class="tl-panel tq-hoja vista-${v} ${v === 'ahora' ? 'tl-hoy' : ''}">${cuerpo}</div>`;
      const paraHoy = T.delDia(u.hoy()).length;
      el.innerHTML = ui.cabecera('Mis tareas', paraHoy ? `${paraHoy} para hoy${hoyH ? ' · ' + hoyH + ' hechas hoy' : ''}. Un día a la vez.` : `Nada programado para hoy${hoyH ? ' · ' + hoyH + ' hechas' : ''}. Un día a la vez.`,
        ui.btnIc('descargar', 'csv', 'Exportar CSV') + ui.btn('Nueva tarea', 'nueva', { clase: 'btn-primario', icono: 'mas' }), 'Tareas por prioridad')
        + `<div class="tl">${pest}${hojas}</div>`;
    },
    despues(el) {
      activarCaptura(el); activarTablero(el); activarFoco(el);
      const arco = el.querySelector('.tl-anillo-arco');
      if (arco) requestAnimationFrame(() => requestAnimationFrame(() => { const C = 2 * Math.PI * 34; arco.style.strokeDashoffset = (C * (1 - +arco.dataset.pct / 100)).toFixed(1); }));
      el.querySelectorAll('details[data-area]').forEach(x => x.addEventListener('toggle', () => {
        if (!estado.areasAbiertas) estado.areasAbiertas = new Set([...el.querySelectorAll('details[data-area]')].filter(d => d !== x && d.open).map(d => d.dataset.area));
        if (x.open) estado.areasAbiertas.add(x.dataset.area); else estado.areasAbiertas.delete(x.dataset.area);
      }));
      el.querySelectorAll('details[data-pleg]').forEach(x => x.addEventListener('toggle', () => { estado.plegados = Object.assign(estado.plegados || {}, { [x.dataset.pleg]: x.open }); }));
    },
    acciones: {
      vista: b => { estado.vista = b.dataset.v; estado.menu = null; },
      nueva: () => { T.editar(); return false; },
      rapida: () => { agregarRapida(); return false; },
      rapidaTarea: () => {
        const inp = document.getElementById('tq-rapida'); const texto = inp ? inp.value.trim() : '';
        if (!texto) { T.editar(); return false; }
        convertirEnTarea({ id: null, texto, nota: '' }); estado.borrador = ''; return false;
      },
      limpiar: () => { Object.assign(estado.f, { q: '', cat: '', pri: '', est: '', meta: '', ctx: '', cuando: '', proy: '' }); },
      agrupar: b => { estado.f.agr = b.dataset.v; },
      bTarea: b => { convertirEnTarea(db.obtener('bandeja', b.dataset.id)); return false; },
      bEvento: b => { convertirEnEvento(db.obtener('bandeja', b.dataset.id)); return false; },
      bProyecto: b => {
        const e = db.obtener('bandeja', b.dataset.id); if (!e) return false;
        T.editarProyecto(null, { nombre: e.texto, descripcion: e.nota || '' }, { alGuardar: () => { db.eliminar('bandeja', e.id); ui.toast('Convertida en proyecto. Salió del Inbox.'); } });
        return false;
      },
      pjNuevo: b => { T.editarProyecto(null, b.dataset.area ? { area: b.dataset.area } : {}, { alGuardar: n => { estado.areasAbiertas = estado.areasAbiertas || new Set(); estado.areasAbiertas.add(n.area); } }); return false; },
      pjEditar: b => { T.editarProyecto(b.dataset.id); return false; },
      pjAbrir: b => { const id = b.dataset.id; if (estado.pjAbiertos.has(id)) estado.pjAbiertos.delete(id); else estado.pjAbiertos.add(id); },
      pjTarea: b => { const p = T.proyecto(b.dataset.id); if (!p) return false; const cat = (AREAS_T.find(a => a[0] === p.area) || [])[1]; T.editar(null, { proyectoId: p.id, objetivoId: p.objetivoId || '', categoria: cat && cat[0] ? cat[0] : 'Personal' }, { titulo: 'Nueva tarea en «' + p.nombre + '»' }); estado.pjAbiertos.add(p.id); return false; },
      pjVer: b => { const p = T.proyecto(b.dataset.id); if (!p) return; estado.vista = 'area'; estado.pjAbiertos.add(p.id); estado.areasAbiertas = estado.areasAbiertas || new Set(); estado.areasAbiertas.add(p.area || 'Otros proyectos'); },
      pjIr: b => { estado.areasAbiertas = estado.areasAbiertas || new Set(); estado.areasAbiertas.add(b.dataset.a); R.app.refrescar(); setTimeout(() => { const x = document.querySelector(`details[data-area="${CSS.escape(b.dataset.a)}"]`); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); return false; },
      irMeta: () => { R.app.ir('metas'); return false; },
      pjDelPlan: () => {
        const usadas = new Set(db.lista('proyectos').map(p => p.origenMetaId).filter(Boolean));
        const metas = db.lista('metas').filter(m => /^hc-p\d+$/.test(m.plan2027 || '') && !usadas.has(m.id));
        let n = 0;
        metas.forEach(m => {
          const p = db.crear('proyectos', { nombre: m.nombre.replace(/^Proyecto \d+ HumanConnect:\s*/, ''), area: 'HumanConnect Consulting', estado: 'activo', descripcion: m.descripcion || '', objetivoId: m.id, origenMetaId: m.id, fechaObjetivo: m.fechaObjetivo || '', historial: [{ f: new Date().toISOString(), t: 'Creado desde la meta «' + m.nombre + '» del Plan 2027' }] });
          T.lista().filter(t => t.objetivoId === m.id && !t.proyectoId).forEach(t => { db.actualizar('tareas', t.id, { proyectoId: p.id }); T.anotar(t.id, 'Enlazada al proyecto «' + p.nombre + '»'); n++; });
        });
        estado.areasAbiertas = estado.areasAbiertas || new Set(); estado.areasAbiertas.add('HumanConnect Consulting');
        ui.toast(`Listo: ${metas.length} proyecto(s) con ${n} tarea(s). Las metas siguen igual.`);
      },
      pjNoPlan: () => { db.ajustar('sugProyectosPlan', 'no'); },
      bIdea: b => { db.actualizar('bandeja', b.dataset.id, { tipo: 'idea' }); ui.toast('Guardada en tus ideas.'); },
      bInbox: b => { db.actualizar('bandeja', b.dataset.id, { tipo: 'entrada' }); },
      bArchivar: b => { db.actualizar('bandeja', b.dataset.id, { estado: 'archivada' }); ui.toast('Archivada. La encuentras al final del Inbox.'); },
      bRestaurar: b => { db.actualizar('bandeja', b.dataset.id, { estado: 'nueva' }); },
      bNota: b => {
        const e = db.obtener('bandeja', b.dataset.id);
        ui.editar({ titulo: 'Nota rápida', ancho: 'estrecho', campos: [{ k: 'nota', l: `Nota para «${u.recorte(e.texto, 50)}»`, t: 'textarea', filas: 4 }], valores: e, guardar: v => { db.actualizar('bandeja', e.id, { nota: v.nota }); return true; } });
        return false;
      },
      bBorrar: async b => { const e = db.obtener('bandeja', b.dataset.id); if (await ui.confirmar(`Se eliminará «${u.recorte(e.texto, 60)}» del Inbox.`)) db.eliminar('bandeja', e.id); },
      cancelar: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Cancelar tarea', ancho: 'estrecho', textoGuardar: 'Cancelar la tarea',
          campos: [{ k: 'motivo', l: '¿Por qué la cancelas? (opcional)', t: 'textarea', filas: 2 }],
          guardar: v => { db.actualizar('tareas', t.id, { estado: 'cancelada', canceladaEn: u.hoy(), planFecha: null, planHora: null }); T.anotar(t.id, 'Cancelada' + (v.motivo ? `: «${v.motivo}»` : '')); return true; }
        });
        return false;
      },
      reabrir: b => { estado.menu = null; db.actualizar('tareas', b.dataset.id, { estado: 'pendiente', canceladaEn: null, descartada: null }); T.anotar(b.dataset.id, 'Reabierta (estaba cancelada)'); },
      planear: () => { planearDia(estado.dia && estado.dia >= u.hoy() ? estado.dia : u.hoy()); return false; },
      cierre: () => { cerrarDia(); return false; },
      irRevision: () => { R.app.ir('revisiones'); return false; },
      sigueEnPie: b => { db.actualizar('tareas', b.dataset.id, { quietaRevisada: u.hoy() }); T.anotar(b.dataset.id, 'Revisada: sigue en pie'); ui.toast(`Perfecto. No te la vuelvo a señalar en ${QUIETA.silencio} días.`); },
      descartar: async b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id); if (!t) return false;
        if (!(await ui.confirmar(`«${u.recorte(t.nombre, 60)}» saldrá de tus pendientes como descartada (ya no era necesaria). Queda en tu historial y puedes volver a abrirla.`))) return false;
        db.actualizar('tareas', t.id, { estado: 'cancelada', descartada: true, canceladaEn: u.hoy(), planFecha: null, planHora: null, planFin: null });
        T.anotar(t.id, 'Descartada: ya no era necesaria'); ui.toast('Descartada.');
      },
      resaltar: b => { estado.menu = null; elegirResalte(db.obtener('tareas', b.dataset.id)); },
      sticker: b => { estado.menu = null; elegirSticker(db.obtener('tareas', b.dataset.id)); },
      moverA: b => { if (b.dataset.arrastrado) return false; moverA(b.dataset.id); return false; },
      menu: b => { estado.menu = estado.menu === b.dataset.id ? null : b.dataset.id; },
      completar: b => {
        const t = db.obtener('tareas', b.dataset.id); if (!t) return; estado.menu = null;
        const el = b.closest('[data-tarea]'); const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (t.estado !== 'completada' && el && !quieto) {
          if (el.dataset.tachando) return false; el.dataset.tachando = '1';
          el.classList.add('tachando'); b.classList.add('hecho');
          const chispa = document.createElement('span'); chispa.className = 'tl-chispa'; chispa.setAttribute('aria-hidden', 'true');
          chispa.innerHTML = '<svg viewBox="0 0 40 40">' + [0, 45, 90, 135, 180, 225, 270, 315].map((g, i) => `<path d="M20 9v-6" transform="rotate(${g} 20 20)" stroke="${['#7A2E3A', '#B9827F', '#6B7144', '#A9782A'][i % 4]}"/>`).join('') + '</svg>';
          b.appendChild(chispa);
          setTimeout(() => { const x = db.obtener('tareas', t.id); if (x && x.estado !== 'completada') T.completar(x, true); R.app.refrescar(); }, 560);
          return false;
        }
        T.completar(t, t.estado !== 'completada');
      },
      diaVer: b => { estado.dia = b.dataset.d; },
      diaHoy: () => { estado.dia = u.hoy(); estado.desde = u.hoy(); },
      diaSem: b => { const n = +b.dataset.n; estado.desde = u.sumarDias(estado.desde || u.hoy(), n); if (estado.desde < u.hoy()) estado.desde = u.hoy(); estado.dia = estado.desde; },
      abrir: b => {
        const id = b.dataset.id; const el = b.closest('[data-tarea]');
        if (estado.abiertas.has(id)) estado.abiertas.delete(id); else estado.abiertas.add(id);
        if (el) { el.classList.toggle('abierta', estado.abiertas.has(id)); b.setAttribute('aria-expanded', estado.abiertas.has(id)); }
        return false;
      },
      sub: b => {
        const t = db.obtener('tareas', b.dataset.id); const s = t.subtareas.find(x => x.id === b.dataset.sub);
        s.hecho = !s.hecho; db.actualizar('tareas', t.id, { subtareas: t.subtareas });
        if (s.hecho && t.subtareas.every(x => x.hecho) && t.estado !== 'completada') ui.toast('Completaste todos los pasos. ¿Marcas la tarea como terminada?', 'ok', 5000);
      },
      editar: b => { estado.menu = null; T.editar(b.dataset.id); },
      tbMas: b => { estado.tbMas = { ...(estado.tbMas || {}), [b.dataset.c]: true }; },
      dividir: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Dividir en pasos pequeños', ancho: 'estrecho',
          campos: [{ k: 'subtareas', l: `Pasos para «${t.nombre}»`, t: 'lineas', filas: 6, ayuda: 'Una tarea grande se vuelve fácil cuando el siguiente paso es claro. Edita estas sugerencias a tu medida.' }],
          valores: { subtareas: (t.subtareas && t.subtareas.length) ? t.subtareas : PASOS_SUGERIDOS.map(x => ({ id: u.id(), texto: x, hecho: false })) },
          guardar: v => { db.actualizar('tareas', t.id, { subtareas: v.subtareas }); return true; }
        });
        return false;
      },
      posponer: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Posponer tarea', ancho: 'estrecho', textoGuardar: 'Posponer',
          campos: [{ k: 'hasta', l: 'Retomarla el', t: 'date', req: true }, { k: 'motivo', l: 'Motivo (opcional)' }],
          valores: { hasta: u.sumarDias(u.hoy(), 1) },
          guardar: v => {
            if (v.hasta <= u.hoy()) return 'Elige una fecha a partir de mañana.';
            db.actualizar('tareas', t.id, { estado: 'pospuesta', posponerHasta: v.hasta, motivoPosponer: v.motivo, vecesPospuesta: (t.vecesPospuesta || 0) + 1, fechaLimite: t.fechaLimite && t.fechaLimite < v.hasta ? v.hasta : t.fechaLimite });
            T.anotar(t.id, `Pospuesta hasta el ${u.fmtFecha(v.hasta)}${v.motivo ? `: «${v.motivo}»` : ''}`);
            return true;
          }
        });
        return false;
      },
      reprogramar: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Reprogramar fecha límite', ancho: 'estrecho', textoGuardar: 'Reprogramar',
          campos: [{ k: 'fechaLimite', l: 'Nueva fecha límite', t: 'date', req: true }],
          valores: { fechaLimite: t.fechaLimite || u.hoy() },
          guardar: v => { if (repite(t) && !t.fechaRitmo && t.fechaLimite) db.actualizar('tareas', t.id, { fechaRitmo: t.fechaLimite }); db.actualizar('tareas', t.id, { fechaLimite: v.fechaLimite, vecesReprogramada: (t.vecesReprogramada || 0) + (t.fechaLimite && t.fechaLimite !== v.fechaLimite ? 1 : 0), estado: t.estado === 'pospuesta' ? 'pendiente' : t.estado }); T.anotar(t.id, `Fecha límite: ${fmtF(t.fechaLimite)} → ${fmtF(v.fechaLimite)}`); return true; }
        });
        return false;
      },
      delegar: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Delegar tarea', ancho: 'estrecho', textoGuardar: 'Delegar',
          campos: [{ k: 'delegadaA', l: '¿A quién se la delegas?', req: true }, { k: 'notaDelegar', l: 'Qué esperas y para cuándo', t: 'textarea' }],
          valores: t, guardar: v => { db.actualizar('tareas', t.id, Object.assign(v, { estado: 'delegada' })); T.anotar(t.id, `Delegada a ${v.delegadaA}`); return true; }
        });
        return false;
      },
      bloquear: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Marcar como bloqueada', ancho: 'estrecho', textoGuardar: 'Guardar',
          campos: [{ k: 'motivoBloqueo', l: '¿Qué la bloquea?', req: true, t: 'textarea' }],
          valores: t, guardar: v => { db.actualizar('tareas', t.id, Object.assign(v, { estado: 'bloqueada' })); T.anotar(t.id, `Bloqueada: «${v.motivoBloqueo}»`); return true; }
        });
        return false;
      },
      reanudar: b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        ui.editar({
          titulo: 'Reactivar tarea', ancho: 'estrecho', textoGuardar: 'Reactivar',
          campos: [{ k: 'fechaLimite', l: 'Nueva fecha límite (opcional)', t: 'date' }],
          valores: { fechaLimite: t.fechaLimite && t.fechaLimite >= u.hoy() ? t.fechaLimite : '' },
          guardar: v => { const antes = ESTADOS[t.estado]; db.actualizar('tareas', t.id, { estado: 'pendiente', posponerHasta: null, fechaLimite: v.fechaLimite || null }); T.anotar(t.id, `Reactivada (estaba ${antes.toLowerCase()})${v.fechaLimite ? '. Nueva fecha límite: ' + u.fmtFecha(v.fechaLimite) : ''}`); return true; }
        });
        return false;
      },
      alFoco: b => { db.actualizar('tareas', b.dataset.id, { focoFecha: u.hoy(), fueraFocoFecha: null }); },
      fueraFoco: b => { db.actualizar('tareas', b.dataset.id, { focoFecha: null, fueraFocoFecha: u.hoy() }); ui.toast('Fuera de tu foco de hoy. Mañana vuelve a recomendarse si corresponde.'); },
      focoReset: () => { const h = u.hoy(); T.lista().forEach(t => { if (t.focoFecha === h || t.fueraFocoFecha === h) db.actualizar('tareas', t.id, { focoFecha: null, fueraFocoFecha: null }); }); },
      noDividir: b => { db.actualizar('tareas', b.dataset.id, { noDividir: true }); T.anotar(b.dataset.id, 'Decidiste no dividirla en pasos'); },
      irAjustes: () => { R.app.ir('ajustes'); return false; },
      repPausar: b => { estado.menu = null; db.actualizar('tareas', b.dataset.id, { repPausada: true }); T.anotar(b.dataset.id, 'Repetición en pausa'); ui.toast('Repetición en pausa: al completarla no aparecerá la próxima hasta que la reanudes.'); },
      repReanudar: b => { estado.menu = null; db.actualizar('tareas', b.dataset.id, { repPausada: false }); T.anotar(b.dataset.id, 'Repetición reanudada'); ui.toast('Repetición reanudada.'); },
      repTerminar: async b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        if (!(await ui.confirmar(`«${t.nombre}» dejará de repetirse. Esta vez queda como tarea normal y las veces anteriores no cambian.`))) return false;
        db.actualizar('tareas', t.id, { repetir: 'no', repPausada: false, serie: null, fechaRitmo: null }); T.anotar(t.id, 'Repetición terminada (' + T.textoRegla(t) + ')'); ui.toast('Ya no se repite.');
      },
      enCurso: b => { estado.menu = null; db.actualizar('tareas', b.dataset.id, { estado: 'en_curso' }); T.anotar(b.dataset.id, 'En curso'); },
      eliminar: async b => {
        estado.menu = null; const t = db.obtener('tareas', b.dataset.id);
        if (await ui.confirmar(`Se eliminará «${t.nombre}». Si ya estaba completada, se retiran sus puntos.`)) { pts.retirar('t:' + t.id); db.eliminar('tareas', t.id); }
      },
      csv: () => { T.exportar(); return false; }
    },
    cambios: { filtro: el => { estado.f[el.dataset.f] = el.value; } },
    entradas: { buscar: el => { estado.f.q = el.value; } },
    buscar: q => T.lista().filter(t => u.contiene(t.nombre + ' ' + (t.descripcion || ''), q)).map(t => ({ titulo: t.nombre, sub: `${t.prioridad} · ${ESTADOS[t.estado]}${t.fechaLimite ? ' · ' + u.fmtFecha(t.fechaLimite) : ''}`, abrir: () => { R.app.ir('tareas'); T.editar(t.id); } }))
  };
})();
