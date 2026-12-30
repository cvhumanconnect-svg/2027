/* ==========================================================================
   Ajustes · Ajustes, privacidad y copias de seguridad
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db;
  const kb = n => n > 1048576 ? u.num(n / 1048576, 1) + ' MB' : u.num(n / 1024, 0) + ' KB';
  const est = { espacio: null };
  const gh = () => !!(R.nube && R.nube.tipo === 'github');
  /** ¿Tus datos se están sincronizando? (link de Claude o depósito de GitHub) */
  const sinc = () => !!(R.nube && (gh() ? R.nube.conectado() : R.nube.listo));
  const lugar = () => R.nube && R.nube.lugar ? R.nube.lugar : 'tu cuenta de Claude';

  /** Versión instalable: conectar este aparato con el depósito privado de GitHub. */
  function bloqueGithub() {
    if (!gh()) return '';
    const n = R.nube, e = n.etiqueta && n.etiqueta();
    if (n.conectado()) return `<section class="seccion"><h2>Sincronización entre tus aparatos</h2>
      <div class="tarjeta bloque-aj"><h3>${ic(e && e.error ? 'alerta' : 'check')}Conectado con tu depósito privado de GitHub</h3>
        <p>${e ? `Estado: <b>${esc(e.texto)}</b>` : ''}${n.error && n.error.mensaje ? ` · ${esc(n.error.mensaje)}` : ''}</p>
        <p class="nota" style="margin:6px 0 12px">Cada cambio se envía solo a <b>${esc(n.repo)}</b> unos segundos después de guardarlo, y los cambios de tus otros aparatos llegan al abrir la app y cada minuto mientras está abierta. Cada guardado queda como una versión en el historial del depósito: si algo se borra por error, se puede recuperar desde ahí.</p>
        <div class="fila" style="gap:8px">${ui.btn('Sincronizar ahora', 'ghSync', { clase: 'btn-primario', icono: 'subir' })}${ui.btn('Cambiar la clave', 'ghClave', { clase: 'btn-texto' })}${ui.btn('Desconectar este aparato', 'ghSalir', { clase: 'btn-texto peligro' })}</div></div></section>`;
    return `<section class="seccion"><h2>Sincronización entre tus aparatos</h2>
      <div class="tarjeta bloque-aj"><h3>${ic('enlace')}Conecta este aparato con tu GitHub privado</h3>
        <p class="nota" style="margin-bottom:10px">Para ver lo mismo en tu computadora, tu iPad y tu celular, cada aparato se conecta una sola vez con tu depósito privado <b>${esc(n.repo)}</b> usando una clave de GitHub. Mientras no lo conectes, tus datos se guardan solo en este aparato.</p>
        <details class="aj-pasos"><summary>Cómo crear la clave (una sola vez)</summary><ol>
          <li>En github.com, entra con tu cuenta y ve a tu foto → <b>Settings</b> → <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>.</li>
          <li>Nombre: «App 2027». Expiración: la más larga que te ofrezca (cuando venza, creas otra y la pegas aquí).</li>
          <li>Repository access: <b>Only select repositories</b> → elige <b>2027-datos</b>.</li>
          <li>Permissions → Repository permissions → <b>Contents</b>: <b>Read and write</b>. No actives nada más.</li>
          <li>Pulsa <b>Generate token</b>, cópiala (empieza con «github_pat_») y pégala abajo. Guárdala en un lugar seguro: la usarás en cada aparato.</li></ol></details>
        <form id="form-github" class="pila" style="gap:10px;margin-top:12px" novalidate>
          <div class="form-campo"><label class="etq" for="aj-token">Clave de GitHub</label><input class="campo" id="aj-token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></div>
          <p class="error-form" id="aj-token-error" hidden></p>
          <div><button class="btn btn-primario" type="submit">${ic('enlace')}Conectar este aparato</button></div></form>
        <div class="alerta" style="margin-top:12px">${ic('alerta')}<span>La clave queda guardada <b>solo en este aparato</b> y solo sirve para tu depósito de datos. Quien use este aparato desbloqueado podría abrir la app y ver tus datos: protégelo con código. No compartas la clave con nadie.</span></div></div></section>`;
  }

  const CSV = {
    tareas: { n: 'Tareas', c: [{ l: 'Tarea', k: 'nombre' }, { l: 'Prioridad', k: 'prioridad' }, { l: 'Estado', k: 'estado' }, { l: 'Categoría', k: 'categoria' }, { l: 'Fecha límite', k: 'fechaLimite' }, { l: 'Completada', k: 'completadaEn' }, { l: 'Descripción', k: 'descripcion' }] },
    eventos: { n: 'Agenda', c: [{ l: 'Evento', k: 'titulo' }, { l: 'Fecha', k: 'fecha' }, { l: 'Inicio', k: 'inicio' }, { l: 'Fin', k: 'fin' }, { l: 'Categoría', k: 'categoria' }, { l: 'Ubicación', k: 'ubicacion' }, { l: 'Repetición', k: 'repeticion' }, { l: 'Estado', k: 'estado' }] },
    metas: { n: 'Metas', c: [{ l: 'Meta', k: 'nombre' }, { l: 'Tipo', k: 'tipo' }, { l: 'Categoría', k: 'categoria' }, { l: 'Estado', v: g => R.metas.ESTADOS[R.metas.estado(g)] }, { l: 'Progreso %', v: g => R.metas.progreso(g) ?? 'sin medir' }, { l: 'Inicio', k: 'inicio' }, { l: 'Fecha objetivo', k: 'fechaObjetivo' }] },
    movimientos: { n: 'Finanzas (todos los libros)', c: [{ l: 'Fecha', k: 'fecha' }, { l: 'Libro', v: m => R.finanzas.LIBROS[m.libro] }, { l: 'Tipo', k: 'tipo' }, { l: 'Descripción', k: 'descripcion' }, { l: 'Categoría', k: 'categoria' }, { l: 'Clase', k: 'clase' }, { l: 'Monto', v: m => Number(m.monto).toFixed(2) }] },
    entrenos: { n: 'Entrenamientos', c: [{ l: 'Fecha', k: 'fecha' }, { l: 'Tipo', k: 'tipo' }, { l: 'Minutos', k: 'duracion' }, { l: 'Km', k: 'distancia' }, { l: 'Grupos', v: e => (e.grupos || []).join(' / ') }, { l: 'Ejercicios', v: e => (e.ejercicios || []).map(x => `${x.nombre} ${x.series || ''}x${x.reps || ''} ${x.peso ? x.peso + 'lb' : ''}`).join(' / ') }] },
    comidas: { n: 'Comidas', c: [{ l: 'Fecha', k: 'fecha' }, { l: 'Hora', k: 'hora' }, { l: 'Comida', k: 'momento' }, { l: 'Descripción', k: 'descripcion' }, { l: 'Azúcar', k: 'azucar' }, { l: 'Saludable', v: c => c.saludable ? 'Sí' : 'No' }] },
    bienestar: { n: 'Bienestar', c: [{ l: 'Fecha', k: 'fecha' }, { l: 'Sueño (h)', k: 'sueno' }, { l: 'Agua', k: 'agua' }, { l: 'Energía', k: 'energia' }, { l: 'Emoción', k: 'emocion' }, { l: 'Autocuidado', k: 'autocuidado' }] },
    actividades: { n: 'Actividades', c: [{ l: 'Actividad', k: 'titulo' }, { l: 'Categoría', k: 'categoria' }, { l: 'Estado', k: 'estado' }, { l: 'Fecha', k: 'fecha' }, { l: 'Lugar', k: 'lugar' }, { l: 'Presupuesto', k: 'presupuesto' }, { l: 'Costo real', k: 'costoReal' }] },
    hc_clientes: { n: 'HumanConnect · Clientes', c: [{ l: 'Cliente', k: 'nombre' }, { l: 'Contacto', k: 'contacto' }, { l: 'Correo', k: 'correo' }, { l: 'Teléfono', k: 'telefono' }, { l: 'Servicio', k: 'servicio' }, { l: 'Estado', k: 'estado' }, { l: 'Mensual', k: 'montoMensual' }] },
    hc_prospectos: { n: 'HumanConnect · Prospectos', c: [{ l: 'Prospecto', k: 'nombre' }, { l: 'Etapa', k: 'etapa' }, { l: 'Próximo paso', k: 'proximoPaso' }, { l: 'Fecha', k: 'fechaProximo' }, { l: 'Valor', k: 'valorEstimado' }] }
  };

  R.mod.ajustes = {
    render(el) {
      const a = db.ajustes(); const c = a.clima || {};
      el.innerHTML = ui.cabecera('Ajustes', 'Tu perfil, tu privacidad y tus copias de seguridad.', '', 'Ajustes') + `
      <div class="rejilla g2">
        <section class="tarjeta bloque-aj"><h3>${ic('persona')}Mi perfil</h3>
          <form id="form-perfil" class="pila" style="gap:12px" novalidate>
            <div class="form-campo"><label class="etq" for="aj-nombre">Cómo quieres que te salude</label><input class="campo" id="aj-nombre" value="${esc(a.nombre || '')}"></div>
            <div class="form-campo"><label class="etq" for="aj-identidad">Mi declaración de identidad 2027</label><textarea class="campo" id="aj-identidad" rows="4" placeholder="En 2027 soy una mujer que…">${esc(a.identidad || '')}</textarea><p class="ayuda">Aparece en tu Inicio cada día.</p></div>
            <div class="form-campo"><label class="etq" for="aj-limite">Máximo de tareas prioritarias por día</label><input class="campo" type="number" min="1" max="10" id="aj-limite" value="${esc(a.limiteFoco || 3)}" style="max-width:120px"><p class="ayuda">Te avisaremos cuando tu día tenga más prioridades de las que conviene.</p></div>
            <div><button class="btn btn-primario" type="submit">Guardar perfil</button></div></form></section>

        <section class="tarjeta bloque-aj"><h3>${ic('reloj')}Mi tiempo para tareas</h3>
          <p class="nota">Cuántas horas tienes libres para tareas cada día (sin contar citas ni eventos). Con esto Mis tareas te avisa cuando un día está sobrecargado. Si dejas un día vacío, no se supone nada para ese día.</p>
          <form id="form-tiempo" class="tiempo-dias" novalidate>
            ${[[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']].map(([d, n]) => { const v = (a.tiempoTareas || {})[d]; return `<label class="tiempo-dia"><span>${n}</span><input class="campo" type="number" min="0" max="24" step="0.5" inputmode="decimal" data-dia="${d}" value="${v === null || v === undefined ? '' : esc(v)}" placeholder="—" aria-label="Horas para tareas el ${n.toLowerCase()}"><small>h</small></label>`; }).join('')}
            <div class="tiempo-pie"><button class="btn btn-primario" type="submit">Guardar mi tiempo</button></div></form></section>

        <section class="tarjeta bloque-aj"><h3>${ic('sol')}Clima</h3>
          <p>${c.ciudad ? `Ubicación: <b>${esc(c.ciudad)}</b>` : 'Todavía no has elegido una ubicación.'}</p>
          <p class="nota" style="margin:6px 0 12px">El clima se consulta en Open-Meteo (servicio meteorológico gratuito, sin cuenta). Solo se envían las coordenadas de la ciudad elegida. Sin internet se muestra el último dato con su fecha y hora, o puedes escribirlo tú.</p>
          <div class="fila">${ui.btn('Cambiar ciudad', 'clima-config', { icono: 'ubicacion' })}${ui.btn('Escribir el clima a mano', 'clima-manual', { clase: 'btn-texto' })}</div></section>

        <section class="tarjeta bloque-aj"><h3>${ic('estrella')}Frases del día</h3>
          <p class="nota" style="margin-bottom:8px">Escribe tus propias frases (una por línea). Si lo dejas vacío, usamos pensamientos de la app. No se inventan citas atribuidas a nadie.</p>
          <form id="form-frases" novalidate><textarea class="campo" id="aj-frases" rows="6" placeholder="Una frase por línea">${esc((a.frases || []).join('\n'))}</textarea><div style="margin-top:10px"><button class="btn btn-primario" type="submit">Guardar frases</button></div></form></section>

        <section class="tarjeta bloque-aj"><h3>${ic('candado')}Espacios privados (PIN)</h3>
          <p>${a.pin ? '<span class="chip chip-ok">PIN activo</span> Diario y Devocional piden tu PIN una vez por sesión.' : 'Puedes poner un PIN para que Diario y Devocional no se abran a simple vista.'}</p>
          <div class="alerta" style="margin:10px 0">${ic('alerta')}<span>El PIN es una <b>cortina de privacidad</b>, no un cifrado: impide que alguien lea tu diario de un vistazo en tu computadora, pero los datos siguen guardados sin cifrar${sinc() ? ` (en este aparato y en ${lugar()})` : ' en este navegador'} y alguien con conocimientos técnicos podría leerlos.</span></div>
          <div class="fila">${ui.btn(a.pin ? 'Cambiar PIN' : 'Poner PIN', 'pin', { clase: 'btn-primario', icono: 'candado' })}${a.pin ? ui.btn('Quitar PIN', 'quitarPin', { clase: 'btn-texto peligro' }) + ui.btn('Cerrar espacios privados ahora', 'cerrarPrivado', { clase: 'btn-texto' }) : ''}</div></section>
      </div>
      ${bloqueGithub()}
      <section class="seccion"><h2>Copias de seguridad</h2>
        <div class="rejilla g2">
          <div class="tarjeta bloque-aj span2"><h3>${ic('check')}Cómo se están guardando tus datos</h3>
            <p class="nota" style="margin-bottom:10px">Cada cambio se guarda al instante en este navegador, en dos lugares: el almacenamiento local y una copia interna (IndexedDB). Si uno falla al abrir, la app se recupera del otro. Las dos viven en este aparato: si borras los datos del sitio se pierden ambas, por eso la copia descargada sigue siendo importante.</p>
            ${est.verif ? `<ul class="aj-verif">
              <li class="${est.verif.local ? 'ok' : 'mal'}">${ic(est.verif.local ? 'check' : 'alerta')}Almacenamiento local: ${est.verif.local ? 'guardado y se lee igual' : 'no coincide o no se pudo leer'}</li>
              <li class="${est.verif.espejo ? 'ok' : 'mal'}">${ic(est.verif.espejo ? 'check' : 'alerta')}Copia interna: ${est.verif.espejo ? 'al día (' + esc(u.fmtFecha(u.iso(new Date(est.verif.fechaEspejo)), 'corta')) + ', ' + esc(u.fmtHora(new Date(est.verif.fechaEspejo).toTimeString().slice(0, 5))) + ')' : 'no disponible en este navegador'}</li>
              <li class="${est.verif.persistente ? 'ok' : 'info'}">${ic(est.verif.persistente ? 'check' : 'hoja')}${est.verif.persistente ? 'El navegador marcó tus datos como permanentes: no los borrará solo para liberar espacio.' : est.verif.persistente === false ? 'El navegador podría borrar estos datos si se queda sin espacio. Puedes pedirle que los conserve.' : 'Este navegador no informa si conserva los datos.'}</li>
              ${est.verif.conexiones ? (est.verif.conexiones.problemas.length ? `<li class="mal">${ic('alerta')}Metas y tareas: ${est.verif.conexiones.problemas.length} conexión(es) por revisar: ${est.verif.conexiones.problemas.slice(0, 6).map(esc).join(' · ')}${est.verif.conexiones.problemas.length > 6 ? ' …' : ''}</li>` : `<li class="ok">${ic('check')}Metas y tareas: todo conectado (año, trimestres, meses, semanas, tareas y revisiones).</li>`) : ''}
              <li class="info">${ic('hoja')}${u.num(est.verif.registros)} registros revisados.</li></ul>` : ''}
            <div class="fila" style="gap:8px;margin-top:10px">${ui.btn('Comprobar ahora', 'verificar', { icono: 'check' })}${est.verif && est.verif.persistente === false ? ui.btn('Pedir que conserve mis datos', 'persistir', { clase: 'btn-texto' }) : ''}</div></div>
          <div class="tarjeta bloque-aj"><h3>${ic('descargar')}Exportar todo</h3><p class="nota" style="margin-bottom:10px">Un solo archivo con todos tus datos y fotos. Guárdalo en un lugar seguro (por ejemplo, tu OneDrive). ${a.ultimaCopia ? `Última copia: <b>${esc(u.fmtFecha(u.iso(new Date(a.ultimaCopia)), 'larga'))}</b>.` : 'Aún no has hecho ninguna copia.'}</p>${ui.btn('Descargar copia de seguridad', 'exportar', { clase: 'btn-primario', icono: 'descargar' })}<p class="nota" style="margin-top:8px">Incluye tu journal y devocionales sin cifrar: trátalo como un documento privado.</p></div>
          <div class="tarjeta bloque-aj"><h3>${ic('subir')}Restaurar una copia</h3><p class="nota" style="margin-bottom:10px">Reemplaza todo lo que hay en este navegador${sinc() ? ` y en ${lugar()} (tus otros aparatos también lo verán)` : ''} por el contenido de la copia. Sirve también para pasar tus datos a otra computadora.</p>${ui.btn('Elegir archivo de copia…', 'importar', { icono: 'subir' })}<input type="file" id="aj-importar" accept=".json,application/json" hidden></div>
          <div class="tarjeta bloque-aj span2"><h3>${ic('grafico')}Exportar a Excel (CSV)</h3><p class="nota" style="margin-bottom:10px">Tablas para abrir en Excel o Google Sheets. El journal se exporta en Markdown, TXT o Word desde su propia sección.</p><div class="fila" style="gap:8px">${Object.entries(CSV).map(([k, d]) => `<button type="button" class="btn btn-sec btn-peq" data-acc="csv" data-c="${k}">${ic('descargar')}${esc(d.n)}</button>`).join('')}</div></div>
        </div></section>

      <section class="seccion"><h2>Datos y privacidad</h2>
        <div class="rejilla g2">
          <div class="tarjeta bloque-aj"><h3>${ic('ojo')}Dónde viven tus datos</h3>
            <ul class="texto-legal">
              ${gh() && sinc() ? `
              <li><b>Sincronización activa con tu depósito privado de GitHub</b> (${esc(R.nube.repo)}). Tus registros, ajustes, mascota y fotos se guardan ahí y llegan a cada aparato que conectes con tu clave. Este aparato guarda además una copia para abrir rápido y para cuando no hay conexión.</li>
              <li>El depósito es privado: solo tu cuenta de GitHub lo puede ver. Queda guardado en los servidores de GitHub (Microsoft), sin cifrar con una clave tuya.</li>
              <li>La clave de GitHub vive solo en este aparato. Si lo pierdes, borra esa clave en github.com (Settings → Developer settings → Fine-grained tokens) y crea otra.</li>
              <li>Si cambias lo mismo en dos aparatos a la vez, queda el último cambio guardado.</li>` : R.nube && R.nube.listo ? `
              <li><b>Sincronización activa con tu cuenta de Claude.</b> Tus registros, ajustes y mascota se guardan en un espacio privado de tu cuenta y se ven igual en cada aparato donde abras este mismo link con tu cuenta. Este aparato guarda además una copia para abrir rápido y para cuando no hay conexión.</li>
              <li>Ese espacio es privado de tu cuenta: otras personas, aunque tengan el link, no lo pueden leer. Sí queda guardado en los servidores de Anthropic (la empresa de Claude), sin cifrar con una clave tuya.</li>
              <li><b>Las fotos también se sincronizan</b>: se guardan como archivos de este link (no dentro de tu espacio privado). Mientras el link sea solo tuyo, nadie más puede verlas; si algún día lo compartes con alguien como editor, esa persona podría ver la lista de fotos.</li>
              <li>Si cambias lo mismo en dos aparatos a la vez, queda el último cambio guardado.</li>` : `
              <li>Todo se guarda <b>solo en este navegador</b> de esta computadora: el texto en el almacenamiento local y las fotos en IndexedDB. Nada se envía a ningún servidor.</li>
              <li><b>Aquí no hay sincronización</b>: si abres la app en otro navegador o en el celular, no verás estos datos. ${gh() ? 'Para sincronizar, conecta este aparato con tu GitHub privado (arriba, en «Sincronización entre tus aparatos»)' : 'La sincronización solo funciona al abrir la app desde su link de Claude (claude.ai) con tu cuenta'}${R.nube && R.nube.estado === 'error' ? ', y ahora mismo no se pudo conectar: los cambios se envían solos cuando vuelva la conexión' : ''}. Usa la copia de seguridad para mover datos.</li>`}
              <li><b>No hay notificaciones push.</b> Los avisos (eventos próximos, presupuesto, recordatorio de copia) aparecen solo mientras la app está abierta.</li>
              <li>Si borras los datos de navegación o los «datos del sitio», se pierde todo lo que no hayas exportado.</li>
              <li>Los datos no están cifrados. Cualquier persona con acceso a tu usuario de Windows y este navegador podría verlos. Protege tu computadora con contraseña.</li>
              <li>La única conexión externa es el clima (Open-Meteo) y las fuentes tipográficas de Google; ninguna recibe tus datos personales.</li>
            </ul></div>
          ${sinc() ? `<div class="tarjeta bloque-aj"><h3>${ic('foto')}Fotos en ${gh() ? 'tu GitHub' : 'tu cuenta'}</h3><div id="aj-fotos"><p class="nota">Revisando tus fotos…</p></div></div>` : ''}
          <div class="tarjeta bloque-aj"><h3>${ic('hoja')}Espacio usado</h3>
            <p>Datos: <b>${kb(db.tamano())}</b>${est.espacio ? ` · Fotos y datos del sitio: <b>${kb(est.espacio.usado)}</b> de ${kb(est.espacio.cuota)} disponibles` : ''}</p>
            <p class="nota" style="margin:6px 0 14px">El almacenamiento local del navegador admite alrededor de 5 MB de texto; las fotos van aparte y tienen mucho más espacio.</p>
            ${db.hayEjemplos() ? `<div class="alerta info" style="margin-bottom:10px">${ic('hoja')}<span>Hay datos de ejemplo (marcados «Ejemplo»). Puedes editarlos, eliminarlos uno a uno o quitarlos todos.</span></div>${ui.btn('Quitar todos los datos de ejemplo', 'quitarEjemplos', { icono: 'borrar' })}` : '<p class="nota">No quedan datos de ejemplo.</p>'}
            <hr style="border:0;border-top:1px solid var(--linea);margin:18px 0">
            <h4 style="color:var(--peligro)">Borrar todo</h4><p class="nota" style="margin:4px 0 10px">Elimina todos tus datos y fotos de este navegador${sinc() ? ` y de ${lugar()} (también desaparecen de tus otros aparatos)` : ''}. No se puede deshacer: descarga antes una copia.</p>${ui.btn('Borrar todos mis datos', 'borrarTodo', { clase: 'btn-peligro', icono: 'borrar' })}</div>
          <div class="tarjeta bloque-aj span2"><h3>${ic('enlace')}Cómo está construida</h3>
            <p class="nota">2027 · My Life, My Business, My Vision es una aplicación web sin instalación (HTML, CSS y JavaScript). Cada módulo vive en su propio archivo (<code>js/modulos</code>) y todos guardan sus datos por medio de una sola capa (<code>js/nucleo/datos.js</code>). ${gh() ? 'En la versión instalable, <code>js/nucleo/nube-github.js</code> envía cada cambio a tu depósito privado de GitHub y trae los cambios hechos en otros aparatos.' : 'Cuando se abre desde su link de Claude, <code>js/nucleo/nube.js</code> envía cada cambio a un espacio privado de tu cuenta y trae los cambios hechos en otros aparatos.'} Detalles en <code>LEEME.md</code>.</p></div>
        </div></section>`;
    },
    despues(el) {
      const cajaFotos = el.querySelector('#aj-fotos');
      if (cajaFotos && R.nube && R.nube.fotosPendientes) R.nube.fotosPendientes().then(p => {
        const f = R.nube.fotos || {};
        const linea = (n, txt) => n ? `<li><b>${n}</b> ${txt}</li>` : '';
        cajaFotos.innerHTML = p.total ? `<ul class="texto-legal">${linea(p.enCuenta, gh() ? 'ya están en tu GitHub y se ven en todos tus aparatos.' : 'ya están en tu cuenta y se ven en todos tus aparatos.')}${linea(p.soloAqui, 'están solo en este aparato: todavía no se han enviado.')}${linea(p.enOtro, gh() ? 'están en otro aparato y no han llegado a tu GitHub. Abre la app en el aparato donde las subiste para que se envíen.' : 'están en otro aparato y no han llegado a tu cuenta. Abre este link en el aparato donde las subiste para que se envíen.')}</ul>`
          + (f.enviando ? `<p class="nota">Enviando fotos… (${f.enviadas || 0} enviadas)</p>` : '')
          + (f.error ? `<div class="alerta" style="margin:8px 0">${ic('alerta')}<span>${u.esc ? u.esc(f.error) : f.error.replace(/[&<>"']/g, '')}</span></div>` : '')
          + (p.soloAqui && !f.enviando ? ui.btn('Enviar las fotos de este aparato', 'enviarFotos', { icono: 'subir' }) : '')
          + (gh() && p.enOtro && !f.enviando ? `<p class="nota" style="margin-top:10px">Si esas fotos ya no van a llegar (por ejemplo, quedaron en la versión de Claude de otro aparato) y prefieres subirlas de nuevo, puedes limpiar las tarjetas que las esperan.</p>${ui.btn('Limpiar fotos perdidas', 'limpiarFotos', { clase: 'btn-texto', icono: 'borrar' })}` : '')
          : '<p class="nota">Todavía no tienes fotos en tus sueños ni actividades.</p>';
      });
      if (!est.espacio && navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { est.espacio = { usado: e.usage || 0, cuota: e.quota || 0 }; if (R.app.clave === 'ajustes') R.app.refrescar(); }).catch(() => { est.espacio = { usado: 0, cuota: 0 }; });
      el.querySelector('#form-perfil').addEventListener('submit', e => {
        e.preventDefault();
        const lim = +el.querySelector('#aj-limite').value;
        if (!(lim >= 1 && lim <= 10)) { ui.toast('El máximo de prioridades debe estar entre 1 y 10.', 'aviso'); return; }
        db.ajustar('nombre', el.querySelector('#aj-nombre').value.trim()); db.ajustar('identidad', el.querySelector('#aj-identidad').value.trim()); db.ajustar('limiteFoco', lim);
        ui.toast('Perfil guardado.'); R.app.refrescar();
      });
      el.querySelector('#form-tiempo').addEventListener('submit', e => {
        e.preventDefault(); const tt = {}; let mal = false;
        el.querySelectorAll('#form-tiempo [data-dia]').forEach(i => { if (i.value === '') { tt[i.dataset.dia] = null; return; } const n = +i.value; if (!(n >= 0 && n <= 24)) mal = true; tt[i.dataset.dia] = n; });
        if (mal) { ui.toast('Las horas de cada día deben estar entre 0 y 24.', 'aviso'); return; }
        db.ajustar('tiempoTareas', Object.values(tt).some(v => v !== null) ? tt : null); ui.toast('Tu tiempo para tareas quedó guardado.');
      });
      el.querySelector('#form-frases').addEventListener('submit', e => {
        e.preventDefault(); db.ajustar('frases', el.querySelector('#aj-frases').value.split('\n').map(s => s.trim()).filter(Boolean)); ui.toast('Frases guardadas.');
      });
      const fg = el.querySelector('#form-github');
      if (fg) fg.addEventListener('submit', async e => {
        e.preventDefault();
        const inp = el.querySelector('#aj-token'), err = el.querySelector('#aj-token-error'), b = fg.querySelector('button[type=submit]');
        err.hidden = true; b.disabled = true; b.textContent = 'Conectando…';
        const m = await R.nube.conectar(inp.value);
        if (m) { b.disabled = false; b.innerHTML = `${ic('enlace')}Conectar este aparato`; err.textContent = m; err.hidden = false; return; }
        inp.value = ''; ui.toast('Listo: este aparato quedó conectado con tu GitHub privado.', 'ok', 6000); R.app.refrescar();
      });
      el.querySelector('#aj-importar').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return; e.target.value = '';
        try {
          const obj = JSON.parse(await u.leerArchivoTexto(f));
          if (obj.app !== 'RESET 2027') throw new Error('El archivo no es una copia de seguridad de esta app.');
          const fecha = obj.exportado ? u.fmtFecha(u.iso(new Date(obj.exportado)), 'larga') : 'fecha desconocida';
          if (!await ui.confirmar(`Se reemplazarán TODOS los datos actuales por la copia del ${fecha}. ¿Continuar?`, { titulo: 'Restaurar copia', si: 'Restaurar' })) return;
          await db.importar(obj); sessionStorage.removeItem('r27-abierto');
          ui.toast('Copia restaurada.'); R.app.ir('home'); setTimeout(() => location.reload(), 400);
        } catch (err) { ui.toast('No se pudo restaurar: ' + err.message, 'error', 6000); }
      });
    },
    acciones: {
      ghSync: async () => { await R.nube.sincronizarYa(); ui.toast(R.nube.estado === 'activa' ? 'Todo está sincronizado.' : 'No se pudo sincronizar: ' + ((R.nube.error && R.nube.error.mensaje) || 'intenta más tarde.'), R.nube.estado === 'activa' ? 'ok' : 'error', 7000); },
      ghClave: async () => {
        const t = await ui.pedir('Cambiar la clave de GitHub', { etiqueta: 'Pega la clave nueva (empieza con github_pat_)', ayuda: 'Úsala cuando la anterior venza o la borres en github.com.' }); if (!t) return false;
        const m = await R.nube.conectar(t); ui.toast(m || 'Clave cambiada.', m ? 'error' : 'ok', 7000);
      },
      ghSalir: async () => {
        if (!await ui.confirmar('Este aparato dejará de sincronizar y se borrará la clave guardada aquí. Tus datos de este aparato y los de GitHub no se tocan.', { titulo: 'Desconectar este aparato', si: 'Desconectar' })) return false;
        R.nube.desconectar(); ui.toast('Este aparato ya no sincroniza.');
      },
      limpiarFotos: async () => {
        const r = await R.nube.fotosPerdidas(false);
        if (!r.tarjetasBorradas && !r.fotosQuitadas) { ui.toast('No hay fotos perdidas.', 'ok'); return; }
        const partes = [];
        if (r.tarjetasBorradas) partes.push(`se borran ${r.tarjetasBorradas} tarjeta(s) del tablero de sueños que solo tenían la foto, sin nada escrito`);
        if (r.fotosQuitadas) partes.push(`se quita la foto perdida de ${r.fotosQuitadas} lugar(es) que sí tienen algo escrito o son actividades (el texto y las actividades se conservan)`);
        if (!await ui.confirmar(`Esto hará lo siguiente: ${partes.join('; y ')}. Las fotos que ya están en tu GitHub no se tocan. Esto también se verá en tus otros aparatos.`, { titulo: 'Limpiar fotos perdidas', si: 'Limpiar' })) return false;
        const h = await R.nube.fotosPerdidas(true);
        ui.toast(`Listo: ${h.tarjetasBorradas} tarjeta(s) borrada(s) y ${h.fotosQuitadas} foto(s) perdida(s) quitada(s). Ya puedes subir tus fotos de nuevo.`, 'ok', 8000);
      },
      enviarFotos: async () => { if (R.nube && R.nube.enviarFotosYa) await R.nube.enviarFotosYa(); },
      exportar: async () => {
        try {
          const datos = await db.exportar();
          u.descargar(`reset2027-copia-${u.hoy()}.json`, JSON.stringify(datos), 'application/json');
          db.ajustar('ultimaCopia', new Date().toISOString()); ui.toast('Copia descargada. Guárdala en un lugar seguro.');
        } catch (e) { ui.toast('No se pudo crear la copia: ' + e.message, 'error', 6000); return false; }
      },
      importar: () => { document.getElementById('aj-importar').click(); return false; },
      verificar: async () => { est.verif = await db.verificar(); est.verif.conexiones = R.metas.revisarConexiones ? R.metas.revisarConexiones() : null; ui.toast(est.verif.local && est.verif.espejo ? 'Todo está guardado correctamente.' : 'Revisa el aviso: algo no se pudo comprobar.', est.verif.local ? 'ok' : 'aviso'); },
      persistir: async () => {
        let ok = false; try { ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { ok = false; }
        est.verif = await db.verificar(); ui.toast(ok ? 'Listo: el navegador conservará tus datos.' : 'El navegador no lo aceptó por ahora (lo decide él). Mantén tus copias descargadas.', ok ? 'ok' : 'aviso', 7000);
      },
      csv: b => { if (b.dataset.c === 'tareas' && R.tareas.exportar) { R.tareas.exportar(); return false; } const d = CSV[b.dataset.c]; u.descargar(`reset2027-${b.dataset.c}-${u.hoy()}.csv`, u.csv(db.lista(b.dataset.c), d.c), 'text/csv;charset=utf-8'); return false; },
      pin: () => {
        ui.editar({
          titulo: db.ajustes().pin ? 'Cambiar PIN' : 'Poner PIN', ancho: 'estrecho',
          campos: [...(db.ajustes().pin ? [{ k: 'actual', l: 'PIN actual', t: 'password', req: true }] : []), { k: 'nuevo', l: 'Nuevo PIN (4 a 8 números)', t: 'password', req: true }, { k: 'repite', l: 'Repite el nuevo PIN', t: 'password', req: true }],
          guardar: async v => {
            if (db.ajustes().pin && await R.app.hashPin(v.actual) !== db.ajustes().pin) return 'El PIN actual no es correcto.';
            if (!/^\d{4,8}$/.test(v.nuevo)) return 'El PIN debe tener de 4 a 8 números.';
            if (v.nuevo !== v.repite) return 'Los PIN no coinciden.';
            const h = await R.app.hashPin(v.nuevo); db.ajustar('pin', h); sessionStorage.setItem('r27-abierto', h);
            ui.toast('PIN guardado. Si lo olvidas, solo podrás quitarlo borrando los datos o restaurando una copia.', 'ok', 6000); return true;
          }
        });
        return false;
      },
      quitarPin: async () => {
        const p = await ui.pedir('Quitar PIN', { etiqueta: 'Escribe tu PIN actual' }); if (!p) return false;
        if (await R.app.hashPin(p) !== db.ajustes().pin) { ui.toast('PIN incorrecto.', 'error'); return false; }
        db.ajustar('pin', null); ui.toast('PIN quitado.');
      },
      cerrarPrivado: () => { sessionStorage.removeItem('r27-abierto'); ui.toast('Diario y Devocional volverán a pedir el PIN.'); },
      quitarEjemplos: async () => {
        if (!await ui.confirmar('Se eliminarán todos los registros marcados como «Ejemplo». Lo que hayas editado o creado tú se conserva.', { si: 'Quitar ejemplos' })) return false;
        const n = db.quitarEjemplos(); ui.toast(`Se quitaron ${n} registros de ejemplo.`);
      },
      borrarTodo: async () => {
        if (!await ui.confirmar(sinc() ? `Se borrarán TODOS tus datos y fotos de este navegador y de ${lugar()} (también de tus otros aparatos). No se puede deshacer.` : 'Se borrarán TODOS tus datos y fotos de este navegador. No se puede deshacer.', { titulo: 'Borrar todo', si: 'Sí, borrar todo' })) return false;
        const t = await ui.pedir('Confirma escribiendo BORRAR', { etiqueta: 'Escribe la palabra BORRAR en mayúsculas' });
        if (t !== 'BORRAR') { if (t !== null) ui.toast('No se borró nada.', 'aviso'); return false; }
        await db.borrarTodo(); sessionStorage.clear(); localStorage.setItem('reset2027.sinEjemplos', '1'); location.hash = 'home'; location.reload();
        return false;
      }
    }
  };
})();
