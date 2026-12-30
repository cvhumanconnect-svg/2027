/* ==========================================================================
   RESET 2027 · Clima real (Open-Meteo, https://open-meteo.com)
   - Servicio gratuito, sin clave. Se envían solo las coordenadas o el nombre
     de la ciudad que elijas; nada más de tus datos.
   - Nunca se inventa el clima: sin conexión se muestra el último dato
     guardado con su fecha, o el que escribas a mano.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, esc = u.esc;
  const clima = R.clima = {};
  const URL_PRONOSTICO = 'https://api.open-meteo.com/v1/forecast';
  const URL_BUSCAR = 'https://geocoding-api.open-meteo.com/v1/search';
  const VIGENCIA_MIN = 30;

  /** Códigos WMO → descripción en español e ícono. */
  const WMO = {
    0: ['Despejado', 'sol'], 1: ['Mayormente despejado', 'sol'], 2: ['Parcialmente nublado', 'nube'], 3: ['Nublado', 'nube'],
    45: ['Neblina', 'nube'], 48: ['Neblina con escarcha', 'nube'],
    51: ['Llovizna ligera', 'agua'], 53: ['Llovizna', 'agua'], 55: ['Llovizna intensa', 'agua'],
    61: ['Lluvia ligera', 'agua'], 63: ['Lluvia', 'agua'], 65: ['Lluvia fuerte', 'agua'],
    66: ['Lluvia helada', 'agua'], 67: ['Lluvia helada fuerte', 'agua'],
    71: ['Nieve ligera', 'nube'], 73: ['Nieve', 'nube'], 75: ['Nieve intensa', 'nube'], 77: ['Granizo fino', 'nube'],
    80: ['Chubascos ligeros', 'agua'], 81: ['Chubascos', 'agua'], 82: ['Chubascos fuertes', 'agua'],
    85: ['Chubascos de nieve', 'nube'], 86: ['Chubascos de nieve fuertes', 'nube'],
    95: ['Tormenta eléctrica', 'alerta'], 96: ['Tormenta con granizo', 'alerta'], 99: ['Tormenta fuerte con granizo', 'alerta']
  };
  clima.describir = c => WMO[c] || ['Condición desconocida', 'nube'];

  const conf = () => R.db.ajustes().clima;

  clima.buscarCiudad = async nombre => {
    const r = await fetch(`${URL_BUSCAR}?name=${encodeURIComponent(nombre)}&count=6&language=es&format=json`);
    if (!r.ok) throw new Error('El servicio de ciudades no respondió (' + r.status + ').');
    const j = await r.json();
    return (j.results || []).map(x => ({ nombre: [x.name, x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude }));
  };

  clima.elegir = (ciudad, lat, lon) => {
    const c = conf(); Object.assign(c, { ciudad, lat, lon, cache: null }); R.db.guardar();
  };

  clima.miUbicacion = () => new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Este navegador no permite compartir la ubicación.'));
    navigator.geolocation.getCurrentPosition(
      p => res({ lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }),
      e => rej(new Error(e.code === 1 ? 'No diste permiso para usar tu ubicación. Puedes buscar tu ciudad por nombre.' : 'No se pudo obtener tu ubicación. Busca tu ciudad por nombre.')),
      { timeout: 12000, maximumAge: 600000 });
  });

  /** Pide el clima actual y el pronóstico del día. Guarda una copia con su fecha. */
  clima.actualizar = async (forzar = false) => {
    const c = conf(); if (c.lat == null) return null;
    if (!forzar && c.cache && (Date.now() - new Date(c.cache.obtenido)) / 60000 < VIGENCIA_MIN) return c.cache;
    const url = `${URL_PRONOSTICO}?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=1`;
    const r = await fetch(url);
    if (!r.ok) throw new Error('El servicio del clima no respondió (' + r.status + ').');
    const j = await r.json();
    c.cache = {
      obtenido: new Date().toISOString(), ciudad: c.ciudad,
      temp: j.current.temperature_2m, sensacion: j.current.apparent_temperature, humedad: j.current.relative_humidity_2m,
      viento: j.current.wind_speed_10m, codigo: j.current.weather_code,
      max: j.daily.temperature_2m_max[0], min: j.daily.temperature_2m_min[0], codigoDia: j.daily.weather_code[0],
      lluvia: j.daily.precipitation_probability_max ? j.daily.precipitation_probability_max[0] : null,
      amanecer: (j.daily.sunrise[0] || '').slice(11, 16), atardecer: (j.daily.sunset[0] || '').slice(11, 16)
    };
    R.db.guardar();
    return c.cache;
  };

  /** Pinta la tarjeta del clima en el contenedor indicado. */
  clima.pintar = async el => {
    if (!el) return;
    const c = conf();
    if (c.lat == null && !c.manual) {
      el.innerHTML = `<div class="clima-vacio">${ui.ic('sol')}<div><p><b>Clima de tu ubicación</b></p><p class="nota">Elige tu ciudad o comparte tu ubicación para ver el clima real.</p></div><button type="button" class="btn btn-sec btn-peq" data-acc="clima-config">Elegir ciudad</button></div>`;
      return;
    }
    if (c.lat != null) {
      el.innerHTML = c.cache ? html(c.cache, true) : `<p class="nota">Consultando el clima de ${esc(c.ciudad)}…</p>`;
      try { const d = await clima.actualizar(); if (d) el.innerHTML = html(d, false); }
      catch (e) {
        el.innerHTML = c.cache ? html(c.cache, false, 'Sin conexión: este es el último dato disponible.') :
          (c.manual ? manualHTML(c.manual, 'Sin conexión con el servicio del clima.') :
            `<div class="clima-vacio">${ui.ic('nube')}<div><p><b>No se pudo consultar el clima</b></p><p class="nota">${esc(e.message)} Revisa tu conexión o escríbelo a mano.</p></div><button type="button" class="btn btn-sec btn-peq" data-acc="clima-manual">Escribirlo a mano</button></div>`);
      }
    } else el.innerHTML = manualHTML(c.manual);
  };

  function html(d, cargando, aviso = '') {
    const [desc, icono] = clima.describir(d.codigo);
    const [descDia] = clima.describir(d.codigoDia);
    const hace = new Date(d.obtenido);
    const fechaDato = `${u.fmtFecha(u.iso(hace), 'corta')}, ${hace.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}`;
    // Tarjeta compacta (Angélica, 2026-12-29): termina en «sol» y sus horas; la fuente y la fecha del dato quedan al pasar el cursor.
    return `<div class="clima" title="Dato de Open-Meteo · ${esc(fechaDato)}">
      <div class="clima-ahora"><span class="clima-ic">${ui.ic(icono)}</span><span class="clima-temp">${Math.round(d.temp)}°</span>
      <div><p class="clima-desc">${esc(desc)}</p><p class="nota"><button type="button" class="clima-ciudad" data-acc="clima-config" title="Cambiar ciudad">${esc(d.ciudad || 'Elegir ciudad')}</button></p></div></div>
      <div class="clima-dia">
        <p><b>Hoy:</b> ${esc(descDia)} · máx. ${Math.round(d.max)}° · mín. ${Math.round(d.min)}°${d.lluvia != null ? ` · lluvia ${d.lluvia} %` : ''}</p>
        <p class="nota">Sensación ${Math.round(d.sensacion)}° · humedad ${d.humedad} % · viento ${Math.round(d.viento)} km/h${d.amanecer ? ` · sol ${esc(d.amanecer)}–${esc(d.atardecer)}` : ''}</p>
        ${aviso ? `<p class="nota fuente"><b>${esc(aviso)}</b> (${esc(fechaDato)})</p>` : ''}
      </div></div>`;
  }
  function manualHTML(m, aviso = '') {
    return `<div class="clima"><div class="clima-ahora"><span class="clima-ic">${ui.ic('nube')}</span><span class="clima-temp">${m.temp != null && m.temp !== '' ? Math.round(m.temp) + '°' : '—'}</span><div><p class="clima-desc">${esc(m.condicion || '')}</p></div></div>
      <div class="clima-dia"><p class="nota fuente">${aviso ? `<b>${esc(aviso)}</b> ` : ''}Escrito a mano el ${esc(u.fmtFecha(m.fecha))}. <button type="button" class="enlace" data-acc="clima-config">Conectar con el clima real</button></p></div></div>`;
  }

  /** Ventana para elegir ciudad, usar ubicación o escribir el clima a mano. */
  clima.configurar = () => {
    const c = conf();
    const m = ui.modal({
      titulo: 'Clima de mi ubicación', ancho: 'estrecho',
      html: `<p class="nota">Actual: <b>${esc(c.ciudad || 'sin elegir')}</b></p>
        <form id="clima-buscar" class="fila-form"><input class="campo" id="clima-q" placeholder="Ej.: Santo Domingo" aria-label="Ciudad"><button class="btn btn-primario" type="submit">${ui.ic('buscar')}Buscar</button></form>
        <div id="clima-res" class="lista-simple"></div>
        <button type="button" class="btn btn-sec" data-acc="ubicacion">${ui.ic('ubicacion')}Usar mi ubicación actual</button>
        <p class="ayuda">El clima viene de Open-Meteo. Solo se envía la ciudad o las coordenadas; ningún otro dato.</p>
        ${c.lat != null ? '<button type="button" class="btn btn-texto peligro" data-acc="quitar">Quitar ciudad</button>' : ''}`,
      acciones: {
        ubicacion: async (b) => {
          b.disabled = true; b.textContent = 'Buscando tu ubicación…';
          try { const p = await clima.miUbicacion(); clima.elegir(`Mi ubicación (${p.lat}, ${p.lon})`, p.lat, p.lon); m.cerrar(); R.app.refrescar(); }
          catch (e) { b.disabled = false; b.textContent = 'Usar mi ubicación actual'; ui.toast(e.message, 'aviso', 6000); }
        },
        elegir: (b) => { clima.elegir(b.dataset.nombre, +b.dataset.lat, +b.dataset.lon); m.cerrar(); R.app.refrescar(); },
        quitar: () => { Object.assign(c, { ciudad: null, lat: null, lon: null, cache: null }); R.db.guardar(); m.cerrar(); R.app.refrescar(); }
      }
    });
    m.capa.querySelector('#clima-buscar').addEventListener('submit', async e => {
      e.preventDefault();
      const q = m.capa.querySelector('#clima-q').value.trim(); const res = m.capa.querySelector('#clima-res');
      if (!q) return;
      res.innerHTML = '<p class="nota">Buscando…</p>';
      try {
        const l = await clima.buscarCiudad(q);
        res.innerHTML = l.length ? l.map(x => `<button type="button" class="opcion" data-acc="elegir" data-nombre="${esc(x.nombre)}" data-lat="${x.lat}" data-lon="${x.lon}">${ui.ic('lugar')}${esc(x.nombre)}</button>`).join('') : '<p class="nota">No se encontró esa ciudad. Prueba con otro nombre.</p>';
      } catch (err) { res.innerHTML = `<p class="nota">No hay conexión con el servicio (${esc(err.message)}). Puedes escribir el clima a mano desde Inicio.</p>`; }
    });
  };

  clima.manual = () => {
    const c = conf();
    ui.editar({
      titulo: 'Escribir el clima a mano', ancho: 'estrecho',
      campos: [
        { k: 'temp', l: 'Temperatura (°C)', t: 'number', ancho: 'medio' },
        { k: 'condicion', l: 'Condición', ph: 'Ej.: soleado', ancho: 'medio', req: true }
      ],
      valores: c.manual || {},
      guardar: v => { c.manual = Object.assign(v, { fecha: u.hoy() }); R.db.guardar(); return true; }
    });
  };
})();
