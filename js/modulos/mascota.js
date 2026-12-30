/* ==========================================================================
   Mi mascota · Mascota virtual
   Reglas de bienestar emocional:
   - Nunca se enferma ni muere: cada necesidad baja despacio y nunca de 35.
   - Si vuelves después de días sin entrar, te recibe con cariño y se
     recupera en cuanto la cuidas.
   - El cariño y el descanso son gratis; siempre hay un cuidado gratis al día.
   - Crece con tu experiencia (XP), que nunca baja.
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db, pts = R.pts;

  const ESPECIES = {
    gato: { n: 'Gatito', piel: '#EAD7BB', sombra: '#D9C09B', interior: '#F2C4C9' },
    conejo: { n: 'Conejito', piel: '#FBF6F0', sombra: '#E9DED0', interior: '#F2C4C9' },
    perro: { n: 'Perrito', piel: '#DDBB93', sombra: '#B98F64', interior: '#C99D73' },
    oso: { n: 'Osito', piel: '#C9A27E', sombra: '#A98159', interior: '#E7C9A9' }
  };
  const NECESIDADES = { comida: 'Alimentación', agua: 'Agua', descanso: 'Descanso', carino: 'Cariño', juego: 'Juego', higiene: 'Higiene' };
  /** Cuánto baja cada necesidad por día (sin bajar nunca de PISO). */
  const BAJA_DIA = { comida: 28, agua: 32, descanso: 18, carino: 22, juego: 22, higiene: 14 };
  const PISO = 35;
  const CUIDADOS = {
    alimentar: { n: 'Alimentar', d: 'Comida rica y nutritiva', costo: 6, efecto: { comida: 35 } },
    agua: { n: 'Dar agua', d: 'Agua fresca', costo: 3, efecto: { agua: 40 } },
    jugar: { n: 'Jugar', d: 'Un ratito de juego', costo: 5, efecto: { juego: 35, descanso: -5 } },
    banar: { n: 'Bañar', d: 'Baño de burbujas', costo: 4, efecto: { higiene: 45 } },
    carino: { n: 'Dar cariño', d: 'Gratis, siempre', costo: 0, efecto: { carino: 30 } },
    dormir: { n: 'Siesta', d: 'Gratis: recupera energía', costo: 0, efecto: { descanso: 40 } }
  };
  /** Efectos de tus actividades sobre la mascota. */
  const EFECTOS = {
    prioridad: { juego: 10, carino: 10 }, tarea: { carino: 5 }, habito: { carino: 5 },
    entreno: { juego: 15, descanso: 10 }, devocional: { carino: 15 }, comida: { comida: 15 },
    finanzas: { carino: 10, comida: 5 }, ocio: { descanso: 25 }, journal: { carino: 8 }, revision: { carino: 10, juego: 10 }
  };
  const ACCESORIOS = [
    { k: 'ninguno', n: 'Sin accesorio', nivel: 0 }, { k: 'lazo', n: 'Lazo de seda', nivel: 0 }, { k: 'flores', n: 'Corona de flores', nivel: 1 },
    { k: 'bufanda', n: 'Bufanda tejida', nivel: 2 }, { k: 'gafas', n: 'Gafas de lectura', nivel: 3 }, { k: 'corona', n: 'Corona dorada', nivel: 4 }
  ];
  /** El ropero: una prenda por parte; se desbloquean solas al subir de nivel (Angélica, 2026-12-29). */
  const ROPERO = {
    cabeza: { n: 'Cabeza', op: [['lazo', 'Lazo de seda', 0], ['flores', 'Corona de flores', 1], ['paja', 'Sombrerito de paja', 1], ['gorro', 'Gorrito de lana', 2], ['diadema', 'Diadema de perlitas', 3], ['corona', 'Corona dorada', 4]] },
    cara: { n: 'Cara', op: [['antifaz', 'Antifaz para dormir', 1], ['corazones', 'Gafas de corazón', 2], ['gafas', 'Gafas de lectura', 3]] },
    cuello: { n: 'Cuello', op: [['cascabel', 'Collar con cascabel', 0], ['panuelo', 'Pañuelo', 1], ['bufanda', 'Bufanda tejida', 2], ['perlas', 'Collar de perlas', 4]] },
    ropa: { n: 'Ropa', op: [['pijama', 'Pijama de estrellas', 0], ['vestido', 'Vestidito', 1], ['sueter', 'Suéter', 2], ['capa', 'Capa', 3]] }
  };
  /** Lo que lleva puesto (las mascotas de antes traen su accesorio al ropero). */
  function ropaDe(p) {
    if (p.ropa) return p.ropa;
    const r = { cabeza: 'ninguno', cara: 'ninguno', cuello: 'ninguno', ropa: 'ninguno' }, a = p.accesorio || 'ninguno';
    Object.entries(ROPERO).forEach(([k, g]) => { if (g.op.some(o => o[0] === a)) r[k] = a; });
    return r;
  }
  /** El dibujo (Inicio, adopción, aparatos sin 3D) solo sabe dibujar los 5 accesorios de antes. */
  const DIBUJABLES = ['lazo', 'flores', 'corona', 'gafas', 'bufanda'];
  const accesorioDibujo = r => ['cabeza', 'cara', 'cuello'].map(k => r[k]).find(v => DIBUJABLES.includes(v)) || 'ninguno';
  /** Colores para pintar la casa (paleta pastel de la app). */
  const PINTURA = {
    pared: ['#FCF2E8', '#F7E1E6', '#E6F1F7', '#EAF3EC', '#ECE3F4', '#FBEFD3'],
    piso: ['#F2DCBF', '#E3C7A4', '#D9C2AE', '#F2EEE8', '#E8D6E6', '#D8E3D2'],
    alfombra: ['#EBCFF5', '#F4B8C6', '#CFE7D6', '#BFDDF0', '#F7DDA6', '#F3E0C2'],
    pasto: ['#A9CF8A', '#9CC77E', '#BBD99A', '#C9D9A0', '#B5D6A7', '#D3DDA2']
  };
  const COSAS = { sala: ['pared', 'piso', 'alfombra'], cocina: ['pared', 'piso', 'alfombra'], bano: ['pared', 'piso', 'alfombra'], cuarto: ['pared', 'piso', 'alfombra'], jardin: ['piso'] };
  const NOMBRE_COSA = { pared: 'Paredes', piso: 'Piso', alfombra: 'Alfombra', pasto: 'Pasto' };
  const ESCENAS = [
    { k: 'habitacion', n: 'Habitación', nivel: 0 }, { k: 'jardin', n: 'Jardín', nivel: 1 }, { k: 'cafe', n: 'Cafetería', nivel: 2 },
    { k: 'playa', n: 'Playa', nivel: 3 }, { k: 'noche', n: 'Noche estrellada', nivel: 4 }
  ];
  const ETAPAS = [{ n: 'Bebé', xp: 0, escala: .78 }, { n: 'Pequeña', xp: 150, escala: .85 }, { n: 'Joven', xp: 600, escala: .92 }, { n: 'Adulta', xp: 1500, escala: 1 }, { n: 'Radiante', xp: 3000, escala: 1 }];

  const MS = R.mascota = { ESPECIES };
  const m = () => db.estado.mascota;

  MS.etapa = (xp = pts.xpTotal()) => { let e = ETAPAS[0]; ETAPAS.forEach(x => { if (xp >= x.xp) e = x; }); return e; };

  /** Baja suave de las necesidades según el tiempo transcurrido. */
  MS.aplicarTiempo = () => {
    const p = m(); if (!p) return;
    const horas = (Date.now() - new Date(p.actualizado)) / 36e5;
    if (horas < 0.25) return;
    p.ausente = horas >= 48;
    Object.keys(BAJA_DIA).forEach(k => {
      const actual = p.necesidades[k] ?? 80;
      if (actual > PISO) p.necesidades[k] = Math.max(PISO, actual - BAJA_DIA[k] * horas / 24);
    });
    p.actualizado = new Date().toISOString(); db.guardar();
  };
  MS.cambiar = (efecto) => {
    const p = m(); if (!p) return;
    Object.entries(efecto).forEach(([k, v]) => { p.necesidades[k] = u.clamp((p.necesidades[k] ?? 60) + v, PISO, 100); });
    p.ausente = false; p.actualizado = new Date().toISOString(); db.guardar();
  };
  MS.efecto = nombre => { if (EFECTOS[nombre]) MS.cambiar(EFECTOS[nombre]); if (nombre === 'devocional' && m()) { m().momentos = (m().momentos || 0) + 1; db.guardar(); } };

  MS.estado = (p = m()) => {
    const n = p.necesidades;
    const felicidad = Math.round((n.carino + n.juego + n.comida + n.agua) / 4);
    const energia = Math.round(n.descanso);
    const alimentacion = Math.round((n.comida + n.agua) / 2);
    const prom = (felicidad + energia + alimentacion + n.higiene) / 4;
    let animo = 'Radiante', expresion = 'feliz';
    if (p.ausente) { animo = 'Te extrañó'; expresion = 'extrana'; }
    else if (energia < 50) { animo = 'Con sueñito'; expresion = 'cansada'; }
    else if (prom >= 80) { animo = 'Radiante'; expresion = 'feliz'; }
    else if (prom >= 65) { animo = 'Feliz'; expresion = 'contenta'; }
    else if (prom >= 50) { animo = 'Tranquila'; expresion = 'contenta'; }
    else { animo = 'Quiere mimos'; expresion = 'extrana'; }
    return { felicidad, energia, alimentacion, higiene: Math.round(n.higiene), animo, expresion };
  };

  /* ---------- Dibujo de la mascota (SVG) ---------- */
  MS.svg = (p, { tam = 200, especie = null, expresion = null, accesorio = null, mini = false, saludando = false } = {}) => {
    const sp = ESPECIES[especie || p.especie] || ESPECIES.gato;
    const tipo = especie || p.especie;
    const ex = expresion || (p.necesidades ? MS.estado(p).expresion : 'feliz');
    const acc = accesorio || p.accesorio || 'ninguno';
    const orejas = {
      gato: `<path d="M58 72 L66 26 L96 58 Z" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2" stroke-linejoin="round"/><path d="M142 72 L134 26 L104 58 Z" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2" stroke-linejoin="round"/><path d="M67 62 L70 38 L86 56 Z" fill="${sp.interior}"/><path d="M133 62 L130 38 L114 56 Z" fill="${sp.interior}"/>`,
      conejo: `<ellipse cx="80" cy="36" rx="13" ry="36" transform="rotate(-10 80 36)" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/><ellipse cx="120" cy="36" rx="13" ry="36" transform="rotate(10 120 36)" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/><ellipse cx="80" cy="38" rx="6" ry="26" transform="rotate(-10 80 38)" fill="${sp.interior}"/><ellipse cx="120" cy="38" rx="6" ry="26" transform="rotate(10 120 38)" fill="${sp.interior}"/>`,
      perro: `<ellipse cx="56" cy="92" rx="15" ry="30" transform="rotate(18 56 92)" fill="${sp.sombra}"/><ellipse cx="144" cy="92" rx="15" ry="30" transform="rotate(-18 144 92)" fill="${sp.sombra}"/>`,
      oso: `<circle cx="64" cy="56" r="17" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/><circle cx="136" cy="56" r="17" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/><circle cx="64" cy="56" r="8" fill="${sp.interior}"/><circle cx="136" cy="56" r="8" fill="${sp.interior}"/>`
    }[tipo] || '';
    const ojos = {
      feliz: '<path d="M78 92 q6 -8 12 0" stroke="#34332F" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M110 92 q6 -8 12 0" stroke="#34332F" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
      contenta: '<circle cx="84" cy="90" r="5.5" fill="#34332F"/><circle cx="116" cy="90" r="5.5" fill="#34332F"/><circle cx="86" cy="88" r="1.8" fill="#fff"/><circle cx="118" cy="88" r="1.8" fill="#fff"/>',
      cansada: '<path d="M78 91 h12" stroke="#34332F" stroke-width="3.2" stroke-linecap="round"/><path d="M110 91 h12" stroke="#34332F" stroke-width="3.2" stroke-linecap="round"/>',
      extrana: '<circle cx="84" cy="90" r="6.5" fill="#34332F"/><circle cx="116" cy="90" r="6.5" fill="#34332F"/><circle cx="86.5" cy="87.5" r="2.4" fill="#fff"/><circle cx="118.5" cy="87.5" r="2.4" fill="#fff"/>'
    }[ex];
    const boca = {
      feliz: '<path d="M93 106 q7 8 14 0" stroke="#34332F" stroke-width="2.6" fill="#E89AA8" stroke-linecap="round"/>',
      contenta: '<path d="M94 106 q6 5 12 0" stroke="#34332F" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
      cansada: '<ellipse cx="100" cy="108" rx="3.5" ry="2.5" fill="#34332F"/>',
      extrana: '<path d="M95 109 q5 -4 10 0" stroke="#34332F" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    }[ex];
    const nariz = tipo === 'perro' || tipo === 'oso' ? '<ellipse cx="100" cy="100" rx="6" ry="4.5" fill="#34332F"/>' : '<path d="M96 98 h8 l-4 4.5 Z" fill="#E49AA8"/>';
    const hocico = tipo === 'perro' || tipo === 'oso' ? `<ellipse cx="100" cy="104" rx="17" ry="12" fill="${tipo === 'oso' ? '#E8CFB2' : '#EED7BC'}"/>` : '';
    const accesorios = {
      ninguno: '',
      lazo: '<g transform="translate(128 58) rotate(18)"><path d="M0 0 L-16 -10 L-16 10 Z" fill="#C98B9A"/><path d="M0 0 L16 -10 L16 10 Z" fill="#C98B9A"/><circle r="5" fill="#B0707F"/></g>',
      flores: '<g>' + [62, 78, 94, 110, 126, 140].map((x, i) => `<circle cx="${x}" cy="${58 - Math.sin(i / 5 * Math.PI) * 10}" r="7" fill="${['#F2C4C9', '#DDD4C6', '#C8B6E2'][i % 3]}"/><circle cx="${x}" cy="${58 - Math.sin(i / 5 * Math.PI) * 10}" r="2.4" fill="#fff"/>`).join('') + '</g>',
      bufanda: '<path d="M64 130 q36 16 72 0 v10 q-36 16 -72 0 Z" fill="#7A2E3A"/><rect x="118" y="136" width="13" height="26" rx="4" fill="#7A2E3A"/><path d="M70 136 q30 10 60 0" stroke="#DDD4C6" stroke-width="2" fill="none" stroke-dasharray="4 4"/>',
      gafas: '<g fill="none" stroke="#34332F" stroke-width="2.4"><circle cx="84" cy="90" r="11"/><circle cx="116" cy="90" r="11"/><path d="M95 90 h10"/></g>',
      corona: '<path d="M76 52 L80 30 L92 44 L100 26 L108 44 L120 30 L124 52 Z" fill="#DDD4C6" stroke="#A79B8C" stroke-width="2" stroke-linejoin="round"/><circle cx="100" cy="40" r="3" fill="#C98B9A"/>'
    }[acc] || '';
    const zzz = ex === 'cansada' && !mini ? '' : '';
    return `<svg viewBox="0 0 200 200" width="${tam}" height="${tam}" role="img" aria-label="${esc((p.nombre || sp.n) + ', ' + sp.n.toLowerCase())}">
      <circle class="pet-aura" cx="100" cy="110" r="92" fill="#DDD4C6"/>
      <ellipse cx="100" cy="188" rx="52" ry="7" fill="#34332F" opacity=".08"/>
      <g class="pet-cuerpo">
        ${tipo === 'conejo' || tipo === 'gato' ? '' : ''}
        <ellipse cx="100" cy="150" rx="50" ry="38" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/>
        <ellipse cx="100" cy="158" rx="28" ry="22" fill="#fff" opacity=".45"/>
        <ellipse cx="74" cy="182" rx="14" ry="8" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/>
        <ellipse cx="126" cy="182" rx="14" ry="8" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/>
        ${orejas}
        <circle cx="100" cy="94" r="46" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/>
        ${hocico}
        <circle cx="72" cy="106" r="7" fill="#F2A7B5" opacity=".45"/><circle cx="128" cy="106" r="7" fill="#F2A7B5" opacity=".45"/>
        <g class="pet-ojos">${ojos}</g>${nariz}${boca}${accesorios}${zzz}
        ${saludando ? `<g class="pet-patita"><ellipse cx="156" cy="112" rx="12" ry="20" transform="rotate(28 156 112)" fill="${sp.piel}" stroke="${sp.sombra}" stroke-width="2"/><path d="M158 96 q4 -3 8 0" stroke="${sp.sombra}" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>` : ''}
      </g></svg>`;
  };

  function escenaSVG(k) {
    const base = {
      habitacion: '<rect width="400" height="250" fill="#F3EADF"/><rect y="170" width="400" height="80" fill="#E6D6C1"/><ellipse cx="200" cy="215" rx="140" ry="22" fill="#DCC6E8" opacity=".7"/><rect x="290" y="40" width="70" height="80" rx="6" fill="#fff" stroke="#DDD4C6" stroke-width="3"/><path d="M325 40v80M290 80h70" stroke="#DDD4C6" stroke-width="3"/><rect x="40" y="60" width="54" height="40" rx="3" fill="#DDD4C6" opacity=".6"/>',
      jardin: '<rect width="400" height="250" fill="#EEF1E6"/><circle cx="330" cy="50" r="26" fill="#F6E2B8"/><path d="M0 180 Q100 140 200 175 T400 165 V250 H0Z" fill="#C9D6B9"/><path d="M0 205 Q120 180 240 205 T400 200 V250 H0Z" fill="#B3C59F"/>' + [40, 90, 300, 350, 150].map((x, i) => `<circle cx="${x}" cy="${215 + (i % 2) * 12}" r="6" fill="${['#F2C4C9', '#C8B6E2', '#fff'][i % 3]}"/>`).join(''),
      cafe: '<rect width="400" height="250" fill="#EFE4D6"/><rect y="180" width="400" height="70" fill="#C9A882"/><rect x="40" y="30" width="120" height="100" rx="8" fill="#DCE7EE" stroke="#fff" stroke-width="6"/><rect x="250" y="120" width="110" height="60" rx="6" fill="#A79B8C"/><path d="M290 108h24v14a12 12 0 0 1-24 0Z" fill="#fff"/><path d="M314 112a6 6 0 0 1 0 10" stroke="#fff" stroke-width="3" fill="none"/>',
      playa: '<rect width="400" height="250" fill="#E8F0F2"/><circle cx="80" cy="60" r="28" fill="#F6E2B8"/><rect y="140" width="400" height="40" fill="#B9D3DC"/><path d="M0 150 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><path d="M0 175 Q200 160 400 178 V250 H0Z" fill="#EBD9BC"/>',
      noche: '<rect width="400" height="250" fill="#2E1A4A"/><circle cx="320" cy="56" r="22" fill="#F3E6CF"/><circle cx="330" cy="50" r="20" fill="#2E1A4A"/>' + Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 97) % 400}" cy="${(i * 53) % 150}" r="${i % 3 ? 1.2 : 2}" fill="#F3E6CF" opacity=".8"/>`).join('') + '<path d="M0 190 Q200 170 400 192 V250 H0Z" fill="#3E275E"/>'
    };
    return `<svg class="escena" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${base[k] || base.habitacion}</svg>`;
  }

  function adopcion(el) {
    const sel = est.especie;
    el.innerHTML = ui.cabecera('Mi mascota', 'Elige a tu compañera de camino. Crecerá contigo a medida que avanzas, y nunca se enfermará por un mal día.', '', 'Mascota virtual')
      + `<section class="tarjeta pila"><h3>¿A quién quieres adoptar?</h3>
        <div class="especies">${Object.entries(ESPECIES).map(([k, s]) => `<button type="button" class="especie ${sel === k ? 'sel' : ''}" data-acc="especie" data-v="${k}" aria-pressed="${sel === k}">${MS.svg({ nombre: s.n, necesidades: null }, { tam: 130, especie: k, expresion: 'feliz' })}<b>${esc(s.n)}</b></button>`).join('')}</div>
        <form id="form-adoptar" class="fila-form" style="max-width:520px"><input class="campo" id="nombre-mascota" placeholder="Su nombre" aria-label="Nombre de la mascota" required maxlength="24"><button class="btn btn-primario" type="submit">Adoptar</button></form>
        <p class="nota">Puedes cambiar su nombre, accesorios y escenario cuando quieras.</p></section>`;
  }

  /** Habitaciones de la casita y los cuidados que se hacen en cada una. */
  const CUARTOS = {
    sala: { n: 'Sala', cuidados: ['carino', 'jugar'] }, cocina: { n: 'Cocina', cuidados: ['alimentar', 'agua'] },
    bano: { n: 'Baño', cuidados: ['banar'] }, cuarto: { n: 'Cuarto', cuidados: ['dormir'] }, jardin: { n: 'Jardín', cuidados: ['jugar', 'carino'] }
  };
  const CUARTO_DE = { alimentar: 'cocina', agua: 'cocina', banar: 'bano', dormir: 'cuarto' };
  const DICE = { carino: '¡Me encanta!', risa: '¡Jiji, cosquillas!', estornudo: '¡Achís!', alimentar: '¡Qué rico!', agua: '¡Glu, glu!', banar: '¡Burbujas!', dormir: 'Zzz…', jugar: '¡Otra vez!', gratis: '¡Gracias por cuidarme!', paz: 'Qué paz…' };
  const est = { especie: 'gato', anim: '', cuarto: 'sala', hacer: null };
  let tGlobo;
  /** Burbujita (y, si quieres, su vocecita). t = clave de DICE o una frase. */
  function decir(t, { hablar = false } = {}) {
    const g = document.getElementById('casita-globo'), texto = DICE[t] || t; if (!g || !texto) return;
    g.textContent = texto; g.classList.add('si'); clearTimeout(tGlobo); tGlobo = setTimeout(() => g.classList.remove('si'), Math.max(1700, 1200 + texto.length * 55));
    if (hablar) vocecita(texto);
  }
  /* ---------- Lo que necesita y sus respuestas (salen de su estado real) ---------- */
  const al = l => l[Math.floor(Math.random() * l.length)];
  const PIDE = {
    comida: { cuarto: 'cocina', f: ['Tengo hambre… ¿me das algo de comer?', 'Mi pancita hace ruidito… ¿vamos a la cocina?', 'Se me antoja algo rico. ¿Me das de comer?'] },
    agua: { cuarto: 'cocina', f: ['Tengo sed… ¿me das agüita?', 'Un poquito de agua fresca, por favor.', 'Glu, glu… ¿me das agua?'] },
    descanso: { cuarto: 'cuarto', f: ['Tengo sueñito… ¿me llevas al cuarto?', 'Se me cierran los ojitos… una siesta, por favor.', 'Estoy cansadita. ¿Dormimos un rato?'] },
    carino: { cuarto: 'sala', f: ['¿Me das un abrazo?', 'Te extrañaba… ¿me das cariño?', 'Quiero mimos, por favor.'] },
    juego: { cuarto: 'jardin', f: ['¿Jugamos un ratito?', '¡Tengo ganas de jugar con la pelota!', 'Me aburro un poquito… ¿jugamos?'] },
    higiene: { cuarto: 'bano', f: ['Me siento sucita… ¿me bañas?', 'Un baño de burbujas me vendría bien.', '¿Vamos al baño? Quiero burbujas.'] }
  };
  /** Su necesidad más baja (si de verdad le falta algo). */
  function queNecesita(p, umbral = 50) {
    const n = p.necesidades || {}; let k = null, min = umbral;
    Object.keys(PIDE).forEach(c => { if ((n[c] ?? 80) < min) { min = n[c]; k = c; } });
    return k;
  }
  const PREGUNTAS = [['como', '¿Cómo estás?'], ['necesitas', '¿Qué necesitas?'], ['hambre', '¿Tienes hambre?'], ['sueno', '¿Tienes sueño?'], ['hacer', '¿Qué quieres hacer?'], ['quieres', '¿Me quieres?']];
  function responder(q, p) {
    const n = p.necesidades || {}, s = MS.estado(p), falta = queNecesita(p);
    if (q === 'como') {
      if (p.ausente) return al(['¡Te extrañé mucho!', 'Qué bueno que volviste. Te estaba esperando.']);
      if (s.animo === 'Radiante') return al(['¡Súper feliz! Gracias por cuidarme.', '¡Muy bien! Hoy es un día bonito.', 'Feliz, feliz. ¿Y tú cómo estás?']);
      if (s.animo === 'Con sueñito') return al(['Bien, pero con mucho sueñito…', 'Un poquito cansada, la verdad.']);
      if (falta) return 'Bien… aunque ' + PIDE[falta].f[0].charAt(0).toLowerCase() + PIDE[falta].f[0].slice(1);
      return al(['Contenta de estar contigo.', 'Tranquila y feliz.', 'Bien. Me gusta cuando vienes a verme.']);
    }
    if (q === 'necesitas') return falta ? al(PIDE[falta].f) : al(['Nada, ya tengo todo. Solo quiero estar contigo.', 'Estoy perfecta. Gracias por cuidarme tanto.']);
    if (q === 'hambre') {
      const c = Math.min(n.comida ?? 80, n.agua ?? 80);
      if (c < 50) return al((n.comida ?? 80) <= (n.agua ?? 80) ? PIDE.comida.f : PIDE.agua.f);
      if (c < 75) return al(['Un poquito, pero puedo esperar.', 'Algo de hambre… un bocadito no me caería mal.']);
      return al(['No, gracias. Estoy llenita.', '¡Ya comí! Mi pancita está feliz.']);
    }
    if (q === 'sueno') {
      const d = n.descanso ?? 80;
      if (d < 50) return al(PIDE.descanso.f);
      if (d < 75) return al(['Un poquito… ¿me llevas al cuarto?', 'Algo de sueño, pero todavía puedo jugar.']);
      return al(['¡No! Tengo mucha energía.', 'Para nada. ¡Estoy despiertísima!']);
    }
    if (q === 'hacer') {
      if ((n.descanso ?? 80) < 50) return al(PIDE.descanso.f);
      if ((n.juego ?? 80) < 75) return al(['¡Jugar con la pelota en el jardín!', '¿Jugamos con el ovillo en la sala?']);
      if ((n.higiene ?? 80) < 70) return al(PIDE.higiene.f);
      return al(['Quedarme aquí contigo.', 'Mirar por la ventana y acompañarte.', 'Probarme algo del ropero.']);
    }
    if (q === 'quieres') return al(['¡Muchísimo!', 'Te quiero hasta la luna.', '¡Claro que sí! Eres mi persona favorita.']);
    return '';
  }
  /* ---------- Su vocecita: balbuceo tierno hecho en el aparato (sin palabras, sin internet) ----------
     Un sonidito corto por sílaba de la frase; cada especie con su tono. */
  const TONO_VOZ = { gato: 620, conejo: 760, perro: 520, oso: 380 };
  function vocecita(texto) {
    const p = m(); if (!p || p.vozApagada) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const ctx = voz.ctx = voz.ctx || new AC(); ctx.resume();
      if (vocecita.salida) { try { vocecita.salida.disconnect(); } catch (e) { } }
      const salida = vocecita.salida = ctx.createGain(); salida.gain.value = 0.22; salida.connect(ctx.destination);
      const base = TONO_VOZ[p.especie] || 600, pregunta = /\?\s*$/.test(texto);
      let t = ctx.currentTime + 0.05; const sil = [];
      const trozos = texto.toLowerCase().split(/(\s+|[.,!¡?¿…]+)/).filter(Boolean);
      trozos.forEach(tr => {
        if (/^[.,!¡?¿…]+$/.test(tr)) { t += /[,]/.test(tr) ? 0.12 : 0.2; return; }
        if (/^\s+$/.test(tr)) { t += 0.04; return; }
        const n = Math.min(4, (tr.match(/[aeiouáéíóúü]+/g) || ['a']).length);
        for (let k = 0; k < n; k++) {
          const dur = 0.075 + Math.random() * 0.03, f = base * (0.88 + Math.random() * 0.3);
          sil.push([t, t + dur, f]); t += dur + 0.025;
        }
      });
      if (sil.length > 28) sil.length = 28;
      sil.forEach(([a, b, f], idx) => {
        const ultima = idx >= sil.length - 2, fin = pregunta && ultima ? f * 1.35 : (ultima ? f * 0.85 : f * 1.05);
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
        o.type = 'triangle'; o2.type = 'sine'; fl.type = 'lowpass'; fl.frequency.value = 2600; fl.Q.value = 2;
        o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(fin, b);
        o2.frequency.setValueAtTime(f * 2, a); o2.frequency.exponentialRampToValueAtTime(fin * 2, b);
        g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(1, a + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, b);
        const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(g);
        o.connect(g); g.connect(fl); fl.connect(salida); o.start(a); o2.start(a); o.stop(b + 0.02); o2.stop(b + 0.02);
      });
      const final = sil.length ? sil[sil.length - 1][1] : ctx.currentTime;
      if (casa) casa.hablar(() => { const ahora = ctx.currentTime; const s0 = sil.find(([a, b]) => ahora >= a && ahora <= b); return s0 ? 0.35 + 0.5 * Math.sin(Math.PI * (ahora - s0[0]) / (s0[1] - s0[0])) : 0; });
      clearTimeout(vocecita.t); vocecita.t = setTimeout(() => { if (casa) casa.hablar(null); }, (final - ctx.currentTime) * 1000 + 150);
    } catch (e) { if (casa) casa.hablar(null); }
  }
  let dijoAlEntrar = false;
  window.addEventListener('hashchange', () => { dijoAlEntrar = false; if (vocecita.salida) { try { vocecita.salida.disconnect(); } catch (e) { } } });
  /** Monta la casita en 3D (si el aparato puede); si no, queda el dibujo. */
  /* ---------- Háblale: repite tu voz con vocecita (todo en la memoria del aparato) ----------
     El audio vive solo mientras lo repite: no se guarda, no se envía, no se transcribe.
     El micrófono se enciende al tocar el botón y se apaga al soltarlo (máximo 10 segundos). */
  let casa = null;
  const TONO = { gato: 1.6, conejo: 1.8, perro: 1.4, oso: 1.25 };
  const voz = { estado: '', stream: null, rec: null, partes: [], ctx: null, t: null, soltar: false, inicio: 0, alternar: false };
  const TEXTO_VOZ = { '': 'Mantén presionado para hablarle', pidiendo: 'Activando el micrófono…', escuchando: 'Te escucho… suelta para que repita', hablando: 'Repitiendo…' };
  function pintarVoz() {
    const b = document.getElementById('hablale'); if (!b) return;
    b.classList.toggle('escuchando', voz.estado === 'escuchando'); b.classList.toggle('ocupado', voz.estado === 'hablando' || voz.estado === 'pidiendo');
    const t = voz.estado === 'escuchando' && voz.alternar ? 'Te escucho… toca otra vez para terminar' : TEXTO_VOZ[voz.estado];
    b.querySelector('span').textContent = t; b.setAttribute('aria-pressed', voz.estado === 'escuchando');
  }
  function apagarMicro() { if (voz.stream) voz.stream.getTracks().forEach(t => t.stop()); voz.stream = null; }
  async function empezarVoz() {
    if (voz.estado) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { ui.toast('Este aparato o navegador no permite usar el micrófono aquí.', 'aviso', 5000); return; }
    try { voz.ctx = voz.ctx || new (window.AudioContext || window.webkitAudioContext)(); voz.ctx.resume(); } catch (e) { /* se intenta al repetir */ }
    voz.estado = 'pidiendo'; voz.soltar = false; pintarVoz();
    try { voz.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) {
      voz.estado = ''; pintarVoz();
      ui.toast(e && e.name === 'NotAllowedError' ? 'No se dio permiso para el micrófono. Puedes darlo en los ajustes del navegador o del aparato.' : 'No se encontró un micrófono en este aparato.', 'aviso', 6000); return;
    }
    if (voz.soltar && !voz.alternar) { apagarMicro(); voz.estado = ''; pintarVoz(); ui.toast('Mantén presionado el botón mientras le hablas.', 'info', 3500); return; }
    voz.partes = []; voz.rec = new MediaRecorder(voz.stream);
    voz.rec.ondataavailable = e => { if (e.data && e.data.size) voz.partes.push(e.data); };
    voz.rec.onstop = repetir; voz.rec.start();
    voz.estado = 'escuchando'; if (casa) casa.escuchar(true); pintarVoz();
    voz.t = setTimeout(terminarVoz, 10000);
  }
  function terminarVoz() {
    if (voz.estado === 'pidiendo') { voz.soltar = true; return; }
    if (voz.estado !== 'escuchando') return;
    clearTimeout(voz.t); voz.estado = 'hablando'; voz.alternar = false; if (casa) casa.escuchar(false); pintarVoz();
    try { voz.rec.stop(); } catch (e) { voz.estado = ''; pintarVoz(); } apagarMicro();
  }
  async function repetir() {
    const tipo = voz.rec && voz.rec.mimeType, blob = new Blob(voz.partes, tipo ? { type: tipo } : {}); voz.partes = []; voz.rec = null;
    const fin = () => { if (casa) casa.hablar(null); voz.estado = ''; pintarVoz(); };
    try {
      if (!blob.size) throw new Error('vacío');
      voz.ctx = voz.ctx || new (window.AudioContext || window.webkitAudioContext)(); await voz.ctx.resume();
      const buf = await voz.ctx.decodeAudioData(await blob.arrayBuffer());
      const src = voz.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = TONO[(m() || {}).especie] || 1.6;
      const an = voz.ctx.createAnalyser(); an.fftSize = 512; src.connect(an); an.connect(voz.ctx.destination);
      const datos = new Uint8Array(an.fftSize);
      if (casa) casa.hablar(() => { an.getByteTimeDomainData(datos); let x = 0; for (let i = 0; i < datos.length; i++) x = Math.max(x, Math.abs(datos[i] - 128)); return Math.min(1, x / 45); });
      src.onended = fin; src.start();
    } catch (e) { fin(); ui.toast('No pude repetir tu voz esta vez. Prueba de nuevo hablando un poquito más.', 'aviso', 4500); }
  }
  /** Mantener presionado = hablar; un toque corto = empieza, y otro toque termina. */
  function prepararHablale(el) {
    const b = el.querySelector('#hablale'); if (!b) return;
    pintarVoz();
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (voz.estado === 'escuchando' && voz.alternar) { terminarVoz(); return; }
      if (voz.estado) return;
      voz.inicio = Date.now(); voz.alternar = false; try { b.setPointerCapture(e.pointerId); } catch (x) { }
      empezarVoz();
    });
    const soltar = () => {
      if (!voz.inicio) return; const corto = Date.now() - voz.inicio < 350; voz.inicio = 0;
      if (corto && (voz.estado === 'pidiendo' || voz.estado === 'escuchando')) { voz.alternar = true; pintarVoz(); return; }
      terminarVoz();
    };
    b.addEventListener('pointerup', soltar); b.addEventListener('pointercancel', soltar);
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); if (voz.estado === 'escuchando') terminarVoz(); else if (!voz.estado) { voz.alternar = true; empezarVoz(); } } });
  }
  /** Si sales de la pantalla mientras graba, se apaga el micrófono y no se repite nada. */
  window.addEventListener('hashchange', () => { if (voz.estado === 'escuchando' || voz.estado === 'pidiendo') { clearTimeout(voz.t); voz.soltar = true; if (voz.rec) { voz.rec.onstop = null; try { voz.rec.stop(); } catch (e) { } voz.rec = null; } apagarMicro(); voz.partes = []; voz.estado = ''; if (casa) casa.escuchar(false); } });
  function casita3d(el) {
    const caja = el.querySelector('#casita'); const p = m(); if (!caja || !p || !R.casa3d || !R.casa3d.puede()) return;
    R.casa3d.cargar().then(() => {
      if (!caja.isConnected) return;
      const s = MS.estado(p);
      const c = R.casa3d.montar(caja, {
        especie: p.especie, ropa: ropaDe(p), casa: p.casa || {}, escala: MS.etapa().escala, expresion: s.expresion, cuarto: est.cuarto, escenario: p.escenario || 'habitacion',
        etiqueta: `${p.nombre} en ${{ sala: 'la sala', cocina: 'la cocina', bano: 'el baño', cuarto: 'el cuarto', jardin: 'el jardín' }[est.cuarto]}, en 3D. Tócala o arrástrala para girarla.`,
        alReaccion: t => { decir(t); if (t === 'carino') MS.cambiar({ carino: 2 }); }
      });
      if (!c) return;
      casa = c;
      caja.classList.add('con-3d');
      if (est.hacer) { c.hacer(est.hacer); decir(est.hacer); est.hacer = null; }
      else if (!dijoAlEntrar) { dijoAlEntrar = true; const falta = queNecesita(m()); if (falta) setTimeout(() => decir(al(PIDE[falta].f)), 900); }
    }).catch(() => { /* sin 3D: se queda el dibujo */ });
  }

  R.mod.mascota = {
    render(el) {
      const p = m(); if (!p) return adopcion(el);
      MS.aplicarTiempo();
      const s = MS.estado(p); const etapa = MS.etapa(); const nv = pts.nivel(); const saldo = pts.saldo();
      const edad = Math.max(0, u.diasEntre(u.iso(new Date(p.adoptada)), u.hoy()));
      const gratisHoy = p.cuidadoGratis !== u.hoy();
      const mensaje = p.ausente ? `${esc(p.nombre)} te extrañó y está feliz de verte. Un poco de cariño y vuelve a estar radiante.` :
        s.expresion === 'cansada' ? `${esc(p.nombre)} tiene sueñito. Una siesta (gratis) le devuelve la energía.` :
          s.felicidad >= 80 ? `${esc(p.nombre)} está feliz contigo. Cada paso que das la hace crecer.` : `${esc(p.nombre)} disfruta tu compañía. Cuidarla también es cuidarte.`;
      el.innerHTML = ui.cabecera(p.nombre, `${esc(ESPECIES[p.especie].n)} · etapa <b>${esc(etapa.n)}</b> · ${edad} día(s) contigo · ánimo: <b>${esc(s.animo)}</b>`, ui.btn('Cambiar nombre', 'renombrar', { icono: 'editar' }), 'Mi mascota')
        + `<div class="rejilla g2">
          <section class="pila">
            <div class="casita" id="casita">
              <div class="mascota-escena ${est.anim}" id="escena">${escenaSVG(p.escenario || 'habitacion')}
                <div class="mascota-pet" style="width:${46 * etapa.escala}%">${MS.svg(p, { tam: 260 })}</div>
                ${s.expresion === 'cansada' ? '<span class="zzz" aria-hidden="true">z z</span>' : ''}<div class="corazones" id="corazones"></div></div>
              <div class="casita-globo" id="casita-globo" aria-live="polite"></div>
              <p class="casita-ayuda">Tócala en la cabeza, la barriga o la nariz · arrastra para girarla</p>
            </div>
            <div class="casita-cuartos" role="tablist" aria-label="Habitaciones de la casita">${Object.entries(CUARTOS).map(([k, c]) => `<button type="button" role="tab" class="casita-cuarto ${est.cuarto === k ? 'activo' : ''}" aria-selected="${est.cuarto === k}" data-acc="cuarto" data-v="${k}">${esc(c.n)}</button>`).join('')}</div>
            <button type="button" class="hablale" id="hablale" aria-describedby="hablale-ayuda">${ic('microfono')}<span>Mantén presionado para hablarle</span></button>
            <p class="nota" id="hablale-ayuda" style="margin-top:-6px;text-align:center">Te repite con vocecita. Tu voz no se guarda ni sale del aparato.</p>
            <div class="preguntas" aria-label="Pregúntale algo">${PREGUNTAS.map(([k, t]) => `<button type="button" class="pregunta" data-acc="preguntar" data-v="${k}">${esc(t)}</button>`).join('')}</div>
            <div class="fila entre voz-fila"><span class="nota">${p.vozApagada ? 'Responde solo con la burbujita.' : 'Responde con la burbujita y su balbuceo.'}</span>${ui.btn(p.vozApagada ? 'Encender su voz' : 'Apagar su voz', 'voz', { clase: 'btn-texto' })}</div>
            <div class="casita-acciones">${CUARTOS[est.cuarto].cuidados.map(k => { const c = CUIDADOS[k]; return `<button type="button" class="casita-accion" data-acc="cuidar" data-v="${k}"><b>${esc(c.n)}</b><span>${c.costo ? c.costo + ' puntos' : 'Gratis'}</span></button>`; }).join('')}</div>
            <div class="alerta info">${ic('corazon')}<span>${mensaje}</span></div>
          </section>
          <section class="pila">
            <div class="tarjeta"><div class="tarjeta-cab"><h3>${ic('corazon')}Cómo está</h3><span class="chip">${u.num(saldo)} puntos para cuidarla</span></div>
              <div class="necesidades">
                ${[['Felicidad', s.felicidad], ['Energía', s.energia], ['Alimentación', s.alimentacion], ['Higiene', s.higiene]].map(([n, v]) => `<div class="necesidad"><span>${n}</span>${ui.barra(v, v < 50 ? 'champ' : '')}<b>${v}</b></div>`).join('')}
              </div>
              <details style="margin-top:10px"><summary class="nota" style="cursor:pointer">Ver todas sus necesidades</summary><div class="necesidades" style="margin-top:8px">${Object.entries(NECESIDADES).map(([k, n]) => `<div class="necesidad"><span>${n}</span>${ui.barra(Math.round(p.necesidades[k]))}<b>${Math.round(p.necesidades[k])}</b></div>`).join('')}</div></details>
            </div>
            <div class="tarjeta"><h3>Cuidados</h3>
              <div class="cuidados">${Object.entries(CUIDADOS).map(([k, c]) => `<button type="button" class="cuidado" data-acc="cuidar" data-v="${k}"><b>${esc(c.n)}</b><span>${c.costo ? c.costo + ' puntos' : 'Gratis'} · ${esc(c.d)}</span></button>`).join('')}
                ${(p.momentos || 0) > 0 ? `<button type="button" class="cuidado especial" data-acc="paz"><b>Momento de paz</b><span>${p.momentos} disponible(s) gracias a tu devocional</span></button>` : ''}
                ${gratisHoy ? `<button type="button" class="cuidado" data-acc="gratis"><b>Cuidado del día</b><span>Gratis una vez al día: todo a 65 o más</span></button>` : ''}
              </div>
              <p class="ayuda" style="margin-top:10px">Ganas puntos completando tus prioridades, entrenando, registrando comidas saludables, con tu devocional, tus compromisos financieros y tus experiencias. Cada una le da además un regalito.</p></div>
          </section></div>
        <section class="seccion"><h2>El ropero</h2>
          <div class="rejilla g2">
            <div class="tarjeta pila"><p class="nota">Elige una cosa de cada parte. Las prendas nuevas se desbloquean solas al subir de nivel.</p>
              ${Object.entries(ROPERO).map(([parte, g]) => { const puesto = ropaDe(p)[parte] || 'ninguno';
                return `<h4>${esc(g.n)}</h4><div class="desbloqueos ropero-op">${[['ninguno', 'Nada', 0], ...g.op].map(([k, n, nivel]) => { const ok = nv.idx >= nivel;
                  return `<button type="button" class="desbloqueo ${puesto === k ? 'activo' : ''} ${ok ? '' : 'bloq'}" data-acc="ropa" data-parte="${parte}" data-v="${k}" aria-pressed="${puesto === k}" ${ok ? '' : 'disabled'}><b>${esc(n)}</b><span>${ok ? (puesto === k ? 'Puesto' : 'Disponible') : 'Nivel ' + esc(pts.niveles()[nivel].n)}</span></button>`; }).join('')}</div>`; }).join('')}
            </div>
            <div class="tarjeta pila"><div class="tarjeta-cab"><h3>Pintar ${{ sala: 'la sala', cocina: 'la cocina', bano: 'el baño', cuarto: 'el cuarto', jardin: 'el jardín' }[est.cuarto]}</h3>${p.casa && p.casa[est.cuarto] ? ui.btn('Colores de fábrica', 'pintarFabrica', { clase: 'btn-texto' }) : ''}</div>
              <p class="nota">Cambia de habitación arriba para pintar otra.</p>
              ${COSAS[est.cuarto].map(cosa => { const paleta = est.cuarto === 'jardin' ? PINTURA.pasto : PINTURA[cosa]; const actual = ((p.casa || {})[est.cuarto] || {})[cosa];
                return `<h4>${esc(NOMBRE_COSA[est.cuarto === 'jardin' ? 'pasto' : cosa])}</h4><div class="pintura">${paleta.map(c => `<button type="button" class="pintura-color ${actual === c ? 'activo' : ''}" style="background:${c}" data-acc="pintar" data-cosa="${cosa}" data-v="${c}" aria-pressed="${actual === c}" aria-label="Color ${c}"></button>`).join('')}</div>`; }).join('')}
            </div>
          </div></section>
        <section class="seccion"><h2>Crecimiento</h2>
          <div class="tarjeta pila"><div class="fila entre"><p><b>Etapa:</b> ${ETAPAS.map(e => e.n === etapa.n ? `<b style="color:var(--morado)">${e.n}</b>` : `<span class="nota">${e.n}</span>`).join(' → ')}</p><span class="nota">${u.num(nv.xp)} XP en total</span></div>
          <h4>Escenarios</h4><p class="nota" style="margin:-4px 0 8px">Es lo que se ve por la ventana de la sala.</p><div class="desbloqueos">${ESCENAS.map(a => { const ok = nv.idx >= a.nivel; return `<button type="button" class="desbloqueo ${(p.escenario || 'habitacion') === a.k ? 'activo' : ''} ${ok ? '' : 'bloq'}" data-acc="escena" data-v="${a.k}" ${ok ? '' : 'disabled'}><b>${esc(a.n)}</b><span>${ok ? ((p.escenario || 'habitacion') === a.k ? 'Actual' : 'Disponible') : 'Nivel ' + pts.niveles()[a.nivel].n}</span></button>`; }).join('')}</div>
          </div></section>`;
      est.anim = '';
    },
    despues(el) {
      casita3d(el); prepararHablale(el);
      const f = el.querySelector('#form-adoptar');
      if (f) f.addEventListener('submit', e => {
        e.preventDefault(); const nombre = el.querySelector('#nombre-mascota').value.trim(); if (!nombre) return;
        db.estado.mascota = { especie: est.especie, nombre, adoptada: new Date().toISOString(), actualizado: new Date().toISOString(), necesidades: { comida: 80, agua: 80, descanso: 85, carino: 85, juego: 75, higiene: 85 }, accesorio: 'lazo', escenario: 'habitacion', momentos: 0 };
        db.guardar(); ui.toast(`¡Bienvenida, ${nombre}!`); R.app.refrescar();
      });
    },
    acciones: {
      especie: b => { est.especie = b.dataset.v; },
      cuidar: b => {
        const c = CUIDADOS[b.dataset.v]; const p = m();
        if (c.costo && !pts.gastar(c.costo, `${c.n} a ${p.nombre}`)) { ui.toast(`Te faltan puntos para «${c.n}». El cariño, la siesta y el cuidado del día son gratis.`, 'aviso', 5000); return false; }
        MS.cambiar(c.efecto); est.anim = 'salta'; corazones();
        const k = b.dataset.v; if (CUARTO_DE[k]) est.cuarto = CUARTO_DE[k]; else if (k === 'jugar' && est.cuarto !== 'sala') est.cuarto = 'jardin'; est.hacer = k;
      },
      cuarto: b => { if (CUARTOS[b.dataset.v]) est.cuarto = b.dataset.v; },
      gratis: () => { const p = m(); Object.keys(p.necesidades).forEach(k => { p.necesidades[k] = Math.max(p.necesidades[k], 65); }); p.cuidadoGratis = u.hoy(); p.ausente = false; db.guardar(); est.anim = 'salta'; corazones(); est.hacer = 'gratis'; },
      paz: () => { const p = m(); p.momentos = Math.max(0, (p.momentos || 0) - 1); MS.cambiar({ carino: 20, descanso: 15 }); est.anim = 'paz'; est.hacer = 'paz'; ui.toast(`Un momento de calma con ${p.nombre}.`); },
      accesorio: b => { m().accesorio = b.dataset.v; db.guardar(); },
      preguntar: b => { const p = m(); if (!p) return false; decir(responder(b.dataset.v, p), { hablar: true }); if (casa && b.dataset.v === 'quieres') casa.hacer('carino'); return false; },
      voz: () => { const p = m(); p.vozApagada = !p.vozApagada; db.guardar(); if (vocecita.salida) { try { vocecita.salida.disconnect(); } catch (e) { } } },
      ropa: b => {
        const p = m(), parte = b.dataset.parte, k = b.dataset.v, g = ROPERO[parte]; if (!g) return false;
        const op = g.op.find(o => o[0] === k); if (k !== 'ninguno' && (!op || pts.nivel().idx < op[2])) return false;
        p.ropa = Object.assign(ropaDe(p), { [parte]: k }); p.accesorio = accesorioDibujo(p.ropa); db.guardar(); est.hacer = 'carino';
      },
      pintar: b => {
        const p = m(), cosa = b.dataset.cosa; if (!COSAS[est.cuarto].includes(cosa)) return false;
        p.casa = p.casa || {}; p.casa[est.cuarto] = Object.assign({}, p.casa[est.cuarto], { [cosa]: b.dataset.v }); db.guardar();
      },
      pintarFabrica: () => { const p = m(); if (p.casa) delete p.casa[est.cuarto]; db.guardar(); },
      escena: b => { m().escenario = b.dataset.v; db.guardar(); },
      renombrar: async () => { const n = await ui.pedir('Cambiar nombre', { etiqueta: 'Nombre', valor: m().nombre }); if (n) { m().nombre = n; db.guardar(); } else return false; }
    }
  };
  function corazones() {
    setTimeout(() => {
      const c = document.getElementById('corazones'); if (!c) return;
      for (let i = 0; i < 5; i++) { const s = document.createElement('span'); s.className = 'corazon-flot'; s.style.left = (38 + Math.random() * 24) + '%'; s.style.animationDelay = (i * 0.15) + 's'; s.innerHTML = ic('corazon'); c.appendChild(s); }
    }, 30);
  }
})();
