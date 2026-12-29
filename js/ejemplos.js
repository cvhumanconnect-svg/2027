/* ==========================================================================
   Datos de ejemplo (se cargan solo la primera vez).
   Todos llevan ejemplo:true: se ven con la etiqueta «Ejemplo», se editan o
   eliminan uno a uno, o todos juntos desde Ajustes.
   No incluyen textos bíblicos: los versículos los escribes tú.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, db = R.db;
  R.ejemplos = {};
  R.ejemplos.cargar = () => {
    if (localStorage.getItem('reset2027.sinEjemplos')) return;
    const H = u.hoy(), d = n => u.sumarDias(H, n), mes = u.mes(H);
    const c = (col, o) => db.crear(col, Object.assign({ ejemplo: true }, o));
    const linea = (texto, hecho = false) => ({ id: u.id(), texto, hecho });

    /* ---------- Metas ---------- */
    const ingles = c('metas', {
      nombre: 'Mejorar mi inglés', descripcion: 'Poder conversar con soltura con clientes y en viajes.', tipo: 'anual', categoria: 'Educación y crecimiento', estado: 'activa',
      inicio: d(-20), fechaObjetivo: u.sumarMeses(H, 11), resultado: 'Mantener una conversación profesional sin traducir mentalmente.', indicador: 'Una conversación de 20 minutos sin pausas largas',
      acciones: [linea('Estudiar 30 minutos al día', true), linea('Ver contenido en inglés tres veces por semana', true), linea('Practicar conversación una vez por semana'), linea('Leer un libro corto en inglés'), linea('Escribir pequeños textos semanales')],
      hitos: [{ id: u.id(), nombre: 'Terminar el nivel intermedio', fecha: u.sumarMeses(H, 3), hecho: false }], obstaculos: 'Cansancio al final del día.', plan: 'Estudiar en la mañana, antes de revisar el correo.'
    });
    const clientes = c('metas', {
      nombre: 'Llegar a 15 clientes activos en HumanConnect', tipo: 'anual', categoria: 'HumanConnect', estado: 'activa', inicio: d(-20), fechaObjetivo: u.sumarMeses(H, 12),
      metaObjetivo: 15, metaActual: 4, metaUnidad: 'clientes', indicador: '15 contratos activos al mismo tiempo',
      acciones: [linea('Definir mi oferta de servicios para PYMEs', true), linea('Publicar contenido de valor 3 veces por semana'), linea('Hacer 5 seguimientos comerciales por semana'), linea('Pedir referidos a cada cliente satisfecho')], obstaculos: '', plan: ''
    });
    const fondo = c('metas', { nombre: 'Fondo de emergencia de 3 meses', tipo: 'anual', categoria: 'Finanzas', estado: 'activa', inicio: d(-20), fechaObjetivo: u.sumarMeses(H, 10), acciones: [linea('Calcular mis gastos fijos', true), linea('Automatizar un aporte cada quincena'), linea('Reducir gastos hormiga')] });

    /* ---------- Recompensas ---------- */
    const cafe = c('recompensas', { nombre: 'Café en mi lugar favorito', descripcion: 'Una tarde tranquila con un buen libro.', costo: 120, tipo: 'Descanso', presupuesto: 450 });
    c('recompensas', { nombre: 'Tarde de spa en casa', costo: 200, tipo: 'Autocuidado' });
    c('recompensas', { nombre: 'Cena especial con mi esposo', costo: 450, tipo: 'Relación', presupuesto: 3500 });
    c('recompensas', { nombre: 'Un curso que quiero tomar', costo: 900, tipo: 'Aprendizaje', presupuesto: 5000 });

    /* ---------- Tareas ---------- */
    c('tareas', { nombre: 'Enviar propuesta a Ferretería Los Pinos', descripcion: 'Propuesta de reclutamiento para 3 vacantes.', prioridad: 'P1', categoria: 'HumanConnect', fechaLimite: H, tiempo: 60, dificultad: 'media', estado: 'pendiente', objetivoId: clientes.id, recompensaId: cafe.id });
    c('tareas', { nombre: 'Pagar la tarjeta de crédito', prioridad: 'P1', categoria: 'Finanzas', fechaLimite: d(2), tiempo: 10, dificultad: 'facil', estado: 'pendiente' });
    c('tareas', { nombre: 'Preparar el contenido de la semana', descripcion: 'Tres publicaciones para Instagram y LinkedIn sobre gestión humana en PYMEs.', prioridad: 'P2', categoria: 'Marca personal', fechaLimite: d(1), tiempo: 150, dificultad: 'media', estado: 'pendiente', objetivoId: clientes.id });
    c('tareas', { nombre: 'Clase de inglés: unidad 4', prioridad: 'P2', categoria: 'Educación', fechaLimite: d(3), tiempo: 30, dificultad: 'facil', estado: 'pendiente', objetivoId: ingles.id });
    c('tareas', { nombre: 'Organizar el clóset', prioridad: 'P3', categoria: 'Personal', tiempo: 90, dificultad: 'facil', estado: 'pendiente', subtareas: [linea('Separar ropa para donar'), linea('Doblar y ordenar por colores')] });
    c('tareas', { nombre: 'Buscar ideas de decoración para la sala', prioridad: 'P4', categoria: 'Ocio', tiempo: 30, dificultad: 'facil', estado: 'pendiente' });
    c('tareas', { nombre: 'Revisar contrato con cliente nuevo', prioridad: 'P2', categoria: 'HumanConnect', estado: 'delegada', delegadaA: 'Abogada', tiempo: 30, dificultad: 'facil' });
    c('tareas', { nombre: 'Actualizar mi perfil de LinkedIn', prioridad: 'P2', categoria: 'Marca personal', estado: 'completada', completadaEn: d(-1), tiempo: 45, dificultad: 'facil', objetivoId: clientes.id });

    /* ---------- Agenda ---------- */
    c('eventos', { titulo: 'Reunión con cliente: Grupo Caribe', fecha: H, inicio: '10:00', fin: '11:00', tipo: 'cita', categoria: 'HumanConnect', prioridad: 'P1', ubicacion: 'Videollamada', estado: 'programado', repeticion: 'no' });
    c('eventos', { titulo: 'Caminata', fecha: d(-7), inicio: '06:30', fin: '07:10', tipo: 'personal', categoria: 'Salud', prioridad: 'P3', ubicacion: 'Parque', estado: 'programado', repeticion: 'semanal' });
    c('eventos', { titulo: 'Culto dominical', fecha: u.sumarDias(u.lunes(H), 6), inicio: '09:00', fin: '11:00', tipo: 'evento', categoria: 'Espiritual', prioridad: 'P2', ubicacion: 'Mi iglesia', estado: 'programado', repeticion: 'semanal' });
    c('eventos', { titulo: 'Noche de cita con mi esposo', fecha: d(4), inicio: '19:30', fin: '22:00', tipo: 'personal', categoria: 'Matrimonio y familia', prioridad: 'P2', estado: 'programado', repeticion: 'no' });
    c('eventos', { titulo: 'Pago del alquiler', fecha: u.inicioMes(u.sumarMeses(H, 1)), tipo: 'recordatorio', categoria: 'Finanzas', prioridad: 'P1', estado: 'programado', repeticion: 'mensual' });

    /* ---------- Devocional (sin textos bíblicos) ---------- */
    const caps = u.rango('2000-01-01', '2000-01-31').map((x, i) => ({ ref: 'Proverbios ' + (i + 1), hecho: i < 6, fecha: i < 6 ? d(i - 6) : null }));
    c('planesLectura', { nombre: 'Proverbios en un mes', capitulos: caps });
    c('devocional', { fecha: d(-1), lectura: 'Proverbios 6', versiculo: '', aprendi: 'La diligencia se construye en lo pequeño de cada día.', ensenando: 'A ser constante sin desesperarme por los resultados.', aplico: 'Haciendo primero lo importante, aunque no sea lo más cómodo.', agradezco: 'Por un cliente nuevo y por la salud de mi familia.', oracion: 'Señor, dame sabiduría para administrar bien mi tiempo.' });
    c('peticiones', { texto: 'Sabiduría para hacer crecer HumanConnect', fecha: d(-15), por: 'Mi empresa', contestada: false });
    c('peticiones', { texto: 'Salud de mi mamá', fecha: d(-40), por: 'Mi familia', contestada: true, fechaRespuesta: d(-10), respuesta: 'Los resultados salieron bien.' });
    c('iglesia', { fecha: u.sumarDias(u.lunes(H), -1), lugar: 'Mi iglesia', predicador: '', tema: 'La fidelidad en lo poco', pasaje: '', notas: 'Ser fiel en lo pequeño prepara para lo grande.', aprendizaje: 'No despreciar los comienzos pequeños.' });


    /* ---------- HumanConnect ---------- */
    c('hc_servicios', { nombre: 'Reclutamiento y selección', descripcion: 'Búsqueda, evaluación y presentación de candidatos.', precio: 18000, unidad: 'vacante', activo: true });
    c('hc_servicios', { nombre: 'Gestión humana mensual para PYMEs', descripcion: 'Acompañamiento de RR. HH. con HCC360°.', precio: 35000, unidad: 'mes', activo: true });
    c('hc_clientes', { nombre: 'Grupo Caribe', contacto: 'Gerente general', servicio: 'Gestión humana mensual para PYMEs', estado: 'activo', fechaInicio: d(-60), montoMensual: 35000 });
    c('hc_clientes', { nombre: 'Ferretería Los Pinos', contacto: 'Dueño', servicio: 'Reclutamiento y selección', estado: 'activo', fechaInicio: d(-20), montoMensual: 18000 });
    c('hc_prospectos', { nombre: 'Clínica Dental Sonrisa', etapa: 'reunion', origen: 'Referido', proximoPaso: 'Enviar presentación', fechaProximo: d(2), valorEstimado: 25000 });
    c('hc_prospectos', { nombre: 'Colegio Nuevo Horizonte', etapa: 'contactado', origen: 'LinkedIn', proximoPaso: 'Llamar para agendar reunión', fechaProximo: d(1), valorEstimado: 40000 });
    c('hc_propuestas', { cliente: 'Clínica Dental Sonrisa', servicio: 'Gestión humana mensual para PYMEs', monto: 25000, fechaEnvio: d(-3), estado: 'enviada' });
    c('hc_seguimientos', { con: 'Colegio Nuevo Horizonte', tipo: 'Llamada', fecha: d(1), resumen: 'Agendar reunión con la directora', hecho: false });
    c('hc_reclutamiento', { puesto: 'Asistente administrativa', cliente: 'Ferretería Los Pinos', vacantes: 2, estado: 'proceso', fechaApertura: d(-12), candidatos: 9 });
    c('hc_metricas', { fecha: d(-30), candidatos: 820, seguidores: 2400 });
    c('hc_metricas', { fecha: d(-1), candidatos: 960, seguidores: 2750 });
    c('hc_contenido', { titulo: '5 errores al contratar en una PYME', plataforma: 'Instagram', formato: 'Carrusel', estado: 'programado', fecha: d(2) });
    c('hc_hcc360', { titulo: 'Demostración de HCC360° a Clínica Dental Sonrisa', tipo: 'Demostración', estado: 'Pendiente', fecha: d(6) });

    /* ---------- Tablero de sueños (solo frases: las fotos las subes tú) ---------- */
    const t = db.lista('tableros')[0] || db.crear('tableros', { nombre: 'Mi vida 2027' });
    c('suenos', { tableroId: t.id, imagenId: null, titulo: 'Libertad financiera', frase: 'Vivir con paz, no con prisa.', categoria: 'Finanzas y libertad económica', metaId: fondo.id, x: 40, y: 40, w: 300, z: 1 });
    c('suenos', { tableroId: t.id, imagenId: null, titulo: 'HumanConnect con 15 clientes', frase: 'Construyo una empresa que cuida a las personas.', categoria: 'HumanConnect Consulting', metaId: clientes.id, x: 380, y: 70, w: 300, z: 2 });
    c('suenos', { tableroId: t.id, imagenId: null, titulo: 'Hablar inglés con soltura', frase: 'El mundo se abre cuando me atrevo.', categoria: 'Educación y crecimiento', metaId: ingles.id, x: 700, y: 30, w: 270, z: 3 });

    db.ajustar('identidad', db.ajustes().identidad || '');
    db.guardarYa();
  };
})();
