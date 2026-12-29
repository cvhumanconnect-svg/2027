/* ==========================================================================
   RESET 2027 · Economía de puntos y niveles
   Reglas:
   - Los puntos se ganan al COMPLETAR, nunca al crear.
   - Cada prioridad tiene una franja fija: una tarea de prioridad baja nunca
     puede dar más puntos que una de prioridad mayor (P1 40-80, P2 25-39,
     P3 12-24, P4 3-11).
   - Cada logro tiene una clave única: no se cobra dos veces, y si se
     desmarca, sus puntos se retiran.
   - Experiencia (XP) = todo lo ganado en la vida (no baja al gastar).
     Saldo = lo ganado menos lo usado en recompensas o cuidados.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u;
  const pts = R.pts = {};

  pts.PRIORIDADES = {
    P1: { n: 'P1 · Crítica', corto: 'Crítica', base: 45, min: 40, max: 80, desc: 'Urgente, compromiso importante o con consecuencias si no se cumple.' },
    P2: { n: 'P2 · Alta', corto: 'Alta', base: 28, min: 25, max: 39, desc: 'Contribuye directamente a mis objetivos principales.' },
    P3: { n: 'P3 · Media', corto: 'Media', base: 14, min: 12, max: 24, desc: 'Importante, pero puede esperar.' },
    P4: { n: 'P4 · Baja', corto: 'Baja', base: 4, min: 3, max: 11, desc: 'Complementaria, opcional o de ocio.' }
  };
  pts.DIFICULTAD = { facil: { n: 'Fácil', m: 1 }, media: { n: 'Media', m: 1.25 }, dificil: { n: 'Difícil', m: 1.5 } };

  /** Puntos de una tarea: prioridad × dificultad + tiempo + vínculo con una meta, dentro de la franja de su prioridad. */
  pts.deTarea = t => {
    const pr = pts.PRIORIDADES[t.prioridad] || pts.PRIORIDADES.P3;
    const bruto = pr.base * ((pts.DIFICULTAD[t.dificultad] || pts.DIFICULTAD.facil).m)
      + Math.min((Number(t.tiempo) || 0) / 15, 8)
      + (t.objetivoId ? 6 : 0);
    return Math.round(u.clamp(bruto, pr.min, pr.max));
  };

  /** Puntos fijos por otras acciones completadas. */
  pts.ACCIONES = {
    habito: { p: 5, n: 'Hábito cumplido' },
    evento: { p: 6, n: 'Actividad de agenda completada' },
    entreno: { p: 20, n: 'Entrenamiento registrado' },
    devocional: { p: 15, n: 'Devocional del día' },
    capitulo: { p: 3, n: 'Capítulo leído' },
    comida: { p: 4, n: 'Comida saludable (máx. 3 al día)' },
    finanzas: { p: 10, n: 'Compromiso financiero cumplido (aporte o pago)' },
    actividad: { p: 12, n: 'Experiencia vivida' },
    journal: { p: 10, n: 'Entrada del journal' },
    revision: { p: 25, n: 'Revisión semanal o mensual' },
    accionMeta: { p: 8, n: 'Acción de una meta' },
    hito: { p: 25, n: 'Hito de una meta' },
    bienestar: { p: 4, n: 'Registro de bienestar del día' }
  };

  pts.NIVELES = [
    { n: 'Semilla', desde: 0, frase: 'Todo gran cambio empieza pequeño y escondido.' },
    { n: 'Crecimiento', desde: 250, frase: 'Ya se notan las raíces: sigue regando.' },
    { n: 'Constancia', desde: 800, frase: 'Volver cada día es tu superpoder.' },
    { n: 'Disciplina', desde: 1800, frase: 'Haces lo importante aunque no tengas ganas.' },
    { n: 'Transformación', desde: 3500, frase: 'La mujer que soñabas ya está aquí.' }
  ];

  /** Los puntos son opcionales: apagados no se muestran ni se celebran (se siguen anotando, para no perder nada si los vuelves a encender). */
  pts.activo = () => R.db.ajustes().puntos !== false;
  /** Niveles: los de fábrica o los que ella defina (mismos 5 escalones, con su nombre, desde cuántos XP y su frase). */
  pts.niveles = () => {
    const p = R.db.ajustes().niveles;
    return pts.NIVELES.map((d, i) => (p && p[i] ? { n: p[i].n || d.n, desde: i === 0 ? 0 : (+p[i].desde || d.desde), frase: p[i].frase ?? d.frase } : d));
  };
  const log = () => R.db.lista('xp');
  pts.xpTotal = () => log().filter(x => x.puntos > 0).reduce((s, x) => s + x.puntos, 0);
  pts.saldo = () => log().reduce((s, x) => s + x.puntos, 0);
  pts.ganadosEntre = (desde, hasta) => log().filter(x => x.puntos > 0 && x.fecha >= desde && x.fecha <= hasta).reduce((s, x) => s + x.puntos, 0);
  pts.tiene = clave => log().some(x => x.clave === clave);

  pts.nivel = (xp = pts.xpTotal()) => {
    const N = pts.niveles();
    let i = 0; N.forEach((nv, k) => { if (xp >= nv.desde) i = k; });
    const act = N[i], sig = N[i + 1];
    return { ...act, idx: i, xp, siguiente: sig || null, pct: sig ? u.pct(xp - act.desde, sig.desde - act.desde) : 100, faltan: sig ? sig.desde - xp : 0 };
  };

  /**
   * Otorga puntos una sola vez por clave.
   * efecto: nombre del efecto en la mascota (ver mascota.js).
   */
  pts.otorgar = (clave, puntos, descripcion, efecto = null, fecha = u.hoy()) => {
    if (!puntos || pts.tiene(clave)) return 0;
    const antes = pts.nivel();
    R.db.crear('xp', { clave, puntos, descripcion, fecha });
    if (efecto && R.mascota) R.mascota.efecto(efecto);
    if (!pts.activo()) return puntos;
    const despues = pts.nivel();
    if (despues.idx > antes.idx) R.ui.toast(`¡Nuevo nivel: ${despues.n}! ${despues.frase}`, 'ok', 6000);
    else R.ui.celebrar(`+${puntos} puntos`);
    return puntos;
  };
  /** Retira los puntos de un logro que se desmarcó. */
  pts.retirar = clave => {
    const l = R.db.lista('xp'); let quitado = 0;
    for (let i = l.length - 1; i >= 0; i--) if (l[i].clave === clave && l[i].puntos > 0) { quitado += l[i].puntos; l.splice(i, 1); }
    if (quitado) R.db.guardar();
    return quitado;
  };
  /** Usa puntos del saldo (recompensas o cuidados). Devuelve false si no alcanza. */
  pts.gastar = (puntos, descripcion) => {
    if (puntos > pts.saldo()) return false;
    R.db.crear('xp', { clave: 'gasto:' + u.id(), puntos: -Math.abs(puntos), descripcion, fecha: u.hoy() });
    return true;
  };
})();
