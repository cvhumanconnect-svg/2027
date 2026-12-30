/* ==========================================================================
   Tablero de sueños · Mi mapa de sueños
   Tableros con fotos (guardadas en IndexedDB) y frases que se arrastran y
   cambian de tamaño en modo "Organizar". Cada sueño se vincula con una meta
   real y se sigue en "De sueño a realidad".
   Coordenadas: lienzo lógico de 1000 unidades de ancho (se adapta a
   cualquier pantalla).
   ========================================================================== */
'use strict';
(function () {
  const u = R.u, ui = R.ui, ic = ui.ic, esc = u.esc, db = R.db;
  const ANCHO = 1000;
  const CATS = {
    'Mi vida espiritual': 'Espiritualidad', 'Mi matrimonio y familia': 'Matrimonio y familia', 'Mi salud y cuerpo': 'Salud y cuerpo',
    'Mi hogar': 'Hogar', 'HumanConnect Consulting': 'HumanConnect', 'Finanzas y libertad económica': 'Finanzas',
    'Mi marca personal': 'Marca personal', 'Educación y crecimiento': 'Educación y crecimiento', 'Viajes y experiencias': 'Viajes y experiencias',
    'Mi estilo de vida ideal': 'Estilo de vida'
  };
  const est = { tablero: null, organizar: false, cat: '', volteadas: new Set(), bandeja: false, stkSel: null, yaEntro: false };

  function tableros() {
    if (!db.lista('tableros').length) db.crear('tableros', { nombre: 'Mi vida 2027' });
    return db.lista('tableros');
  }
  const items = () => db.lista('suenos').filter(s => s.tableroId === est.tablero);
  /** Acomodo del tablero: 'auto' (collage que se organiza solo, por categoría) o 'libre' (a mano). */
  const modo = t => (t && t.modo === 'libre' ? 'libre' : 'auto');
  const ORDEN_CAT = Object.keys(CATS);
  function ordenados(l) {
    const pos = c => { const i = ORDEN_CAT.indexOf(c); return i < 0 ? ORDEN_CAT.length : i; };
    return l.slice().sort((a, b) => pos(a.categoria) - pos(b.categoria) || String(a.creado || '').localeCompare(String(b.creado || '')));
  }
  /** Collage automático: mismas categorías juntas; cada tarjeta va a la columna más corta. */
  function collageHTML(l) {
    let previa = null;
    return ordenados(l).map((s, i) => { const r = (s.categoria !== previa ? areaHTML(s.categoria || 'Mis sueños') : '') + itemHTML(s, i); previa = s.categoria; return r; }).join('');
  }
  function acomodarMosaico(tab) {
    const W = tab.clientWidth; if (!W) return;
    const movil = W < 640, pad = movil ? 12 : 26, gap = movil ? 14 : 30; // aire para la acuarela y las ramitas
    const cols = W < 420 ? 3 : W < 640 ? 4 : W < 900 ? 5 : W < 1150 ? 6 : 8; // fotos más pequeñas (Angélica, 2026-12-29)
    const cw = (W - pad * 2 - gap * (cols - 1)) / cols;
    const alturas = Array(cols).fill(pad);
    let fija = -1; // el primer sueño de un área va justo debajo de su nombre
    tab.querySelectorAll('.sueno, .vb-area').forEach(n => {
      n.style.width = cw + 'px';
      const i = fija >= 0 ? fija : alturas.indexOf(Math.min(...alturas));
      fija = n.classList.contains('vb-area') ? i : -1;
      n.style.left = (pad + i * (cw + gap)) + 'px'; n.style.top = alturas[i] + 'px';
      alturas[i] += n.offsetHeight + gap;
    });
    tab.style.height = Math.max(360, Math.max(...alturas) - gap + pad) + 'px';
    pintarAcuarela(tab);
  }

  const CAMPOS = () => [
    { k: 'titulo', l: 'Título', ph: 'Ej.: Nuestra casa con jardín' },
    { k: 'frase', l: 'Frase', ph: 'Una frase que te inspire' },
    { k: 'descripcion', l: 'Descripción', t: 'textarea', filas: 3, ph: '¿Cómo se ve y se siente esta vida?' },
    { k: 'porque', l: '¿Por qué es importante para ti?', t: 'textarea', filas: 2, ph: 'Se lee en el reverso de la tarjeta' },
    { k: 'marco', l: 'Marco', t: 'select', op: () => [['', 'Automático'], ...Object.entries(MARCOS)], ancho: 'medio' },
    { k: 'categoria', l: 'Categoría', t: 'select', op: ui.listaOp(Object.keys(CATS)), ancho: 'medio' },
    { k: 'metaId', l: 'Meta vinculada', t: 'select', op: () => [['', '— Sin vincular —'], ...R.metas.opciones()], ancho: 'medio', ayuda: 'Así este sueño se convierte en un objetivo con acciones.' }
  ];
  function editar(id) {
    const s = db.obtener('suenos', id);
    ui.editar({
      titulo: 'Editar sueño', campos: CAMPOS(), valores: s,
      guardar: v => { db.actualizar('suenos', s.id, Object.assign(v, { ejemplo: false })); return true; },
      eliminar: async () => { await R.img.eliminar(s.imagenId); db.eliminar('suenos', s.id); }
    });
  }
  /** Crea una meta a partir del sueño y la vincula. */
  function aMeta(s) {
    R.metas.editar(null, {
      nombre: s.titulo || u.recorte(s.frase, 60) || 'Mi sueño', descripcion: s.descripcion || s.frase || '', categoria: CATS[s.categoria] || 'Personal',
      _alCrear: g => { db.actualizar('suenos', s.id, { metaId: g.id }); ui.toast('Meta creada y vinculada. Agrega sus acciones en Metas.'); }
    });
  }

  /* ---------- Aspecto de collage: giro, cinta o alfiler (fijos por sueño, no cambian al recargar) ---------- */
  const hashId = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const CINTAS = ['rgba(221, 212, 198, .85)', 'rgba(185, 130, 127, .55)', 'rgba(107, 113, 68, .45)', 'rgba(94, 58, 78, .4)', 'rgba(167, 155, 140, .6)'];
  const DECOS = ['cinta', 'alfiler', 'esquinas'];
  const aspecto = s => { const h = hashId(s.id); return { rot: ((h % 9) - 4) * 0.6, deco: DECOS[h % 3], cinta: CINTAS[(h >> 3) % CINTAS.length] }; };
  const fechaCorta = f => u.fmtFecha(f, 'corta');

  /* ---------- Estilo acuarela y flores (Angélica, 2026-12-28) ----------
     Detrás de cada tarjeta, una mancha de acuarela del color de su área y, en algunas, una ramita dibujada
     que se asoma por una esquina. Todo se dibuja en una capa SVG debajo de las tarjetas. */
  const COLOR_CAT = {
    'Mi vida espiritual': '#5E3A4E', 'Mi matrimonio y familia': '#B9827F', 'Mi salud y cuerpo': '#6B7144', 'Mi hogar': '#C9A96E',
    'HumanConnect Consulting': '#7A2E3A', 'Finanzas y libertad económica': '#6B7144', 'Mi marca personal': '#B9827F',
    'Educación y crecimiento': '#8E6F86', 'Viajes y experiencias': '#A79B8C', 'Mi estilo de vida ideal': '#C9A96E'
  };
  const colorDe = c => COLOR_CAT[c] || '#B9827F';
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const n1 = v => Math.round(v * 10) / 10;
  /** Ramitas dibujadas a mano: el tallo sale de (0,0) hacia la derecha; L = largo. */
  function rama(tipo, L) {
    const tallo = `<path d="M0 0Q${n1(L / 2)} -7 ${L} 0" fill="none"/>`;
    const pts = k => Array.from({ length: k }, (_, i) => (i + 1) / (k + 1));
    if (tipo === 'eucalipto') return tallo + pts(6).map((t, i) => { const x = n1(t * L), s = i % 2 ? 1 : -1, r = n1(5 + t * 5); return `<path d="M${x} ${n1(-3.5 * Math.sin(t * Math.PI))}L${x + 4} ${s * 9}" fill="none"/><circle cx="${x + 4}" cy="${s * (9 + r)}" r="${r}"/>`; }).join('') + `<circle cx="${L + 6}" cy="0" r="6"/>`;
    if (tipo === 'lavanda') return [0, -12, 11].map((g, j) => `<g transform="rotate(${g})">${tallo}${pts(7).filter(t => t > 0.4).map((t, i) => `<ellipse cx="${n1(t * L)}" cy="${i % 2 ? 2.5 : -2.5}" rx="4.2" ry="2.6" transform="rotate(${i % 2 ? 30 : -30} ${n1(t * L)} ${i % 2 ? 2.5 : -2.5})"/>`).join('')}</g>`).join('');
    if (tipo === 'flor') { const x = L, p = [0, 72, 144, 216, 288].map(a => `<circle cx="${n1(x + 7 * Math.cos(a * Math.PI / 180))}" cy="${n1(7 * Math.sin(a * Math.PI / 180))}" r="5.5"/>`).join('');
      return tallo + `<path d="M${n1(L * .45)} -4C${n1(L * .5)} -18 ${n1(L * .62)} -20 ${n1(L * .66)} -16C${n1(L * .62)} -10 ${n1(L * .52)} -6 ${n1(L * .45)} -4Z"/><path d="M${n1(L * .3)} -2C${n1(L * .36)} 12 ${n1(L * .48)} 14 ${n1(L * .52)} 10C${n1(L * .46)} 5 ${n1(L * .38)} 1 ${n1(L * .3)} -2Z"/>${p}<circle class="centro" cx="${x}" cy="0" r="3.2"/>`; }
    // hojas (olivo)
    return tallo + pts(7).map((t, i) => { const x = n1(t * L), s = i % 2 ? 1 : -1; return `<path transform="translate(${x} ${n1(-3.5 * Math.sin(t * Math.PI))}) rotate(${s * 42})" d="M0 0C5 -6 15 -7 21 0C15 7 5 6 0 0Z"/>`; }).join('') + `<path transform="translate(${L} 0)" d="M0 0C5 -6 15 -7 21 0C15 7 5 6 0 0Z"/>`;
  }
  const RAMAS = { hojas: ['#6B7144', 'rgba(169,179,154,.45)'], eucalipto: ['#6B7144', 'rgba(169,179,154,.35)'], lavanda: ['#5E3A4E', 'rgba(142,111,134,.35)'], flor: ['#B9827F', 'rgba(233,184,179,.55)'] };
  function pintarAcuarela(tab) {
    const capa = tab.querySelector('.vb-acuarela'); if (!capa) return;
    const W = tab.clientWidth, H = tab.clientHeight;
    const nodos = [...tab.querySelectorAll('.sueno')].map(n => ({ id: n.dataset.id, x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight }));
    const firma = W + 'x' + H + ':' + nodos.map(o => `${o.id},${o.x},${o.y},${o.w},${o.h}`).join(';');
    if (capa.dataset.firma === firma) return; capa.dataset.firma = firma;
    capa.setAttribute('width', W); capa.setAttribute('height', H); capa.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const colores = [...new Set(Object.values(COLOR_CAT))];
    let defs = [0, 1, 2].map(k => `<filter id="vbA${k}" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency="${[0.011, 0.015, 0.009][k]}" numOctaves="3" seed="${[3, 11, 27][k]}"/><feDisplacementMap in="SourceGraphic" scale="${[55, 45, 65][k]}" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.1"/></filter>`).join('');
    defs += colores.map((c, i) => `<radialGradient id="vbG${i}"><stop offset="0" stop-color="${c}" stop-opacity=".16"/><stop offset=".62" stop-color="${c}" stop-opacity=".25"/><stop offset=".86" stop-color="${c}" stop-opacity=".4"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('');
    let manchas = '', ramas = '';
    for (const o of nodos) {
      const s = db.obtener('suenos', o.id); if (!s) continue;
      const h = hashId(o.id), g = colores.indexOf(colorDe(s.categoria));
      const cx = o.x + o.w / 2 + ((h % 7) - 3) * o.w * 0.05, cy = o.y + o.h / 2 + (((h >> 3) % 7) - 3) * o.h * 0.04;
      manchas += `<ellipse cx="${n1(cx)}" cy="${n1(cy)}" rx="${n1(o.w * (0.66 + (h % 5) * 0.03))}" ry="${n1(o.h * (0.6 + ((h >> 2) % 5) * 0.03))}" fill="url(#vbG${g})" filter="url(#vbA${h % 3})" transform="rotate(${(h % 40) - 20} ${n1(cx)} ${n1(cy)})"/>`;
      if (h % 3 === 0) { const c2 = colores[(g + 2) % colores.length]; manchas += `<circle cx="${n1(o.x + (h % 2 ? o.w * 1.02 : -o.w * 0.02))}" cy="${n1(o.y + o.h * 0.85)}" r="${n1(o.w * 0.22)}" fill="${rgba(c2, 0.16)}" filter="url(#vbA${(h + 1) % 3})"/>`; }
      if (h % 2 === 0) {
        const tipos = Object.keys(RAMAS), tipo = tipos[(h >> 4) % tipos.length], [linea, relleno] = RAMAS[tipo];
        const esq = (h >> 6) % 4, ang = [175, 5, 50, 130][esq] + ((h >> 8) % 30) - 15; // lados y esquinas de abajo: nunca hacia el nombre del área
        const px = o.x + (esq === 1 || esq === 2 ? o.w - 16 : 16), py = o.y + (esq < 2 ? o.h * (0.45 + ((h >> 9) % 3) * 0.1) : o.h - 16), L = Math.max(80, Math.min(150, o.w * 0.75));
        ramas += `<g transform="translate(${n1(px)} ${n1(py)}) rotate(${ang})" stroke="${linea}" fill="${relleno}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${rama(tipo, n1(L))}</g>`;
      }
    }
    capa.innerHTML = `<defs>${defs}</defs><g class="vb-manchas">${manchas}</g><g class="vb-ramas">${ramas}</g>`;
  }
  /** Nombre del área escrito a mano, como una pieza más del collage (antes del primer sueño de esa área). */
  const areaHTML = c => `<div class="vb-area" style="--c:${colorDe(c)}" aria-hidden="true"><span>${esc(c)}</span></div>`;

  /* ---------- Ilustraciones de línea (100×100, solo trazos: sirven en la pantalla y en el fondo de pantalla) ----------
     f = forma rellena (y con borde), d = solo líneas, c = relleno, l = color de la línea. */
  const O = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const ILU = {
    vela: { n: 'Vela', c: '#F0D9D3', l: '#7A2E3A', f: 'M38 50H62V86H38Z M50 16C57 25 60 32 55 38 51 42 45 40 44 35 43 30 46 24 50 16Z', d: 'M50 40V50M28 86H72M30 26 24 22M70 26 76 22M50 8V4' },
    anillos: { n: 'Anillos', c: '#F0D9D3', l: '#5E3A4E', f: 'M50 42C40 34 35 24 42 19 46 17 50 20 50 24 50 20 54 17 58 19 65 24 60 34 50 42Z', d: O(37, 66, 17) + O(63, 66, 17) },
    latido: { n: 'Corazón que late', c: '#F0D9D3', l: '#7A2E3A', f: 'M50 86C20 66 8 48 16 32 24 17 43 19 50 33 57 19 76 17 84 32 92 48 80 66 50 86Z', d: 'M20 52H36L42 42 50 64 56 48 60 54H80' },
    casa: { n: 'Casa', c: '#F3E7C6', l: '#6B7144', f: 'M24 52V84H62V52L43 34Z' + O(80, 58, 11), d: 'M14 56 43 30 72 56M37 84V68H49V84M80 69V84M8 84H92' },
    maletin: { n: 'Maletín', c: '#E7DCE3', l: '#5E3A4E', f: 'M16 38H84V80H16Z', d: 'M38 38V30Q38 24 44 24H56Q62 24 62 30V38M16 54H84M45 50H55V60H45Z' },
    planta: { n: 'Planta y monedas', c: '#DFE2C9', l: '#6B7144', f: 'M22 72H58V86H22Z M26 60H54V72H26Z M40 44C30 44 24 38 24 28 34 28 40 34 40 44Z M40 38C40 28 46 22 56 22 56 32 50 38 40 38Z' + O(76, 76, 10), d: 'M40 60V30M76 71V81' },
    pluma: { n: 'Pluma', c: '#F0D9D3', l: '#7A2E3A', f: 'M50 10 68 44 50 82 32 44Z', d: 'M50 50V82' + O(50, 44, 4) + 'M16 92C34 86 66 86 84 92' },
    libro: { n: 'Libro', c: '#F3E7C6', l: '#5E3A4E', f: 'M50 30C40 24 26 22 12 24V76C26 74 40 76 50 82 60 76 74 74 88 76V24C74 22 60 24 50 30Z', d: 'M50 30V82M20 38C28 37 35 38 42 41M20 50C28 49 35 50 42 53M58 41C65 38 72 37 80 38M58 53C65 50 72 49 80 50' },
    avion: { n: 'Avión de papel', c: '#E7DCE3', l: '#5E3A4E', f: 'M10 50 90 18 68 84 50 60Z', d: 'M50 60 90 18M50 60 52 76M8 86C18 86 22 76 32 78' },
    taza: { n: 'Café y sol', c: '#F3E7C6', l: '#7A2E3A', f: 'M20 46H66V62C66 76 56 86 43 86 30 86 20 76 20 62Z' + O(82, 20, 8), d: 'M66 52C80 52 80 70 66 70M34 38C30 32 38 28 34 20M48 38C44 32 52 28 48 20M82 5V8M82 32V35M67 20H70M94 20H97' },
    sol: { n: 'Sol', c: '#F3E7C6', l: '#B9827F', f: O(50, 50, 16), d: 'M50 14V24M50 76V86M14 50H24M76 50H86M25 25 32 32M68 68 75 75M25 75 32 68M68 32 75 25' },
    luna: { n: 'Luna', c: '#E7DCE3', l: '#5E3A4E', f: 'M60 16A35 35 0 1 0 84 66 27 27 0 1 1 60 16Z', d: 'M80 16V28M74 22H86' },
    estrella: { n: 'Estrella', c: '#F3E7C6', l: '#7A2E3A', f: 'M50 12 61 38 89 40 67 58 74 86 50 71 26 86 33 58 11 40 39 38Z', d: '' },
    corazon: { n: 'Corazón', c: '#F0D9D3', l: '#7A2E3A', f: 'M50 82C20 62 10 45 18 30 26 16 44 18 50 32 56 18 74 16 82 30 90 45 80 62 50 82Z', d: '' },
    flor: { n: 'Flor', c: '#F0D9D3', l: '#B9827F', f: O(50, 25, 11) + O(64.3, 35.4, 11) + O(58.8, 52.1, 11) + O(41.2, 52.1, 11) + O(35.7, 35.4, 11) + 'M50 84C58 84 68 78 70 68 60 68 52 74 50 84Z', d: O(50, 40, 6) + 'M50 60V94' },
    hoja: { n: 'Hoja', c: '#DFE2C9', l: '#6B7144', f: 'M18 84C18 46 42 20 84 16 84 56 58 84 18 84Z', d: 'M18 84 66 36M38 64V50M50 52H64' },
    nube: { n: 'Nube', c: '#F7F5F0', l: '#A79B8C', f: 'M26 70H72A14 14 0 0 0 72 42 20 20 0 0 0 34 37 16 16 0 0 0 26 70Z', d: '' },
    mariposa: { n: 'Mariposa', c: '#E7DCE3', l: '#5E3A4E', f: 'M50 40C44 22 18 16 14 30 10 44 30 52 50 48Z M50 40C56 22 82 16 86 30 90 44 70 52 50 48Z M50 50C42 56 26 66 28 76 30 86 44 80 50 62Z M50 50C58 56 74 66 72 76 70 86 56 80 50 62Z', d: 'M50 34V72M50 36C47 26 42 22 36 22M50 36C53 26 58 22 64 22' },
    arcoiris: { n: 'Arcoíris', c: '', l: '#B9827F', f: '', d: 'M12 72A38 38 0 0 1 88 72M24 72A26 26 0 0 1 76 72M36 72A14 14 0 0 1 64 72' },
    chispas: { n: 'Chispas', c: '#F3E7C6', l: '#7A2E3A', f: 'M38 14C40 32 44 36 62 38 44 40 40 44 38 62 36 44 32 40 14 38 32 36 36 32 38 14Z M72 54C73 64 76 67 86 68 76 69 73 72 72 82 71 72 68 69 58 68 68 67 71 64 72 54Z', d: '' },
    sobre: { n: 'Carta', c: '#F3E7C6', l: '#5E3A4E', f: 'M14 30H86V76H14Z', d: 'M14 30 50 58 86 30M14 76 40 52M86 76 60 52' },
    camara: { n: 'Cámara', c: '#E7DCE3', l: '#34332F', f: 'M12 36H30L37 26H63L70 36H88V80H12Z', d: O(50, 57, 14) + 'M76 44H80' }
  };
  const ILU_CAT = {
    'Mi vida espiritual': 'vela', 'Mi matrimonio y familia': 'anillos', 'Mi salud y cuerpo': 'latido', 'Mi hogar': 'casa', 'HumanConnect Consulting': 'maletin',
    'Finanzas y libertad económica': 'planta', 'Mi marca personal': 'pluma', 'Educación y crecimiento': 'libro', 'Viajes y experiencias': 'avion', 'Mi estilo de vida ideal': 'taza'
  };
  const iluDe = s => ILU_CAT[s.categoria] || 'chispas';
  const PALABRAS = ['2027', 'Mi año', 'Lo estoy creando', 'Paso a paso', 'Gracias', 'Lo logré'];
  /** Dibujo como SVG; con borde blanco recortado (sticker) salvo que se pida «sin-borde». */
  R.ilu = (k, clase) => svgIlu(k, clase);   // también lo usan otras secciones (Metas)
  function svgIlu(k, clase = '') {
    const x = ILU[k]; if (!x) return '';
    return `<svg viewBox="0 0 100 100" class="vb-ilu ${clase}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">`
      + `<g class="vb-ilu-borde" stroke="#fff" stroke-width="16">${x.f ? `<path d="${x.f}" fill="#fff"/>` : ''}${x.d ? `<path d="${x.d}"/>` : ''}</g>`
      + `${x.f ? `<path d="${x.f}" fill="${x.c}" stroke="${x.l}" stroke-width="4.5"/>` : ''}${x.d ? `<path d="${x.d}" stroke="${x.l}" stroke-width="4.5"/>` : ''}</svg>`;
  }
  /** El mismo dibujo en un lienzo (para el fondo de pantalla). */
  function dibujarIlu(ctx, k, cx, cy, tam, rot) {
    const x = ILU[k]; if (!x || !window.Path2D) return;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180); ctx.scale(tam / 100, tam / 100); ctx.translate(-50, -50);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = 'transparent';
    const f = x.f ? new Path2D(x.f) : null, d = x.d ? new Path2D(x.d) : null;
    ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 16; if (f) { ctx.fill(f); ctx.stroke(f); } if (d) ctx.stroke(d);
    ctx.strokeStyle = x.l; ctx.lineWidth = 4.5; if (f) { ctx.fillStyle = x.c; ctx.fill(f); ctx.stroke(f); } if (d) ctx.stroke(d);
    ctx.restore();
  }

  /* ---------- Marcos: cada sueño puede verse como polaroid, sello postal, recorte de revista, nota, boleto o papel ---------- */
  const MARCOS = { polaroid: 'Polaroid', postal: 'Sello postal', revista: 'Recorte de revista', nota: 'Nota adhesiva', ticket: 'Boleto', papel: 'Papel rayado' };
  function marcoDe(s) {
    if (s.marco && MARCOS[s.marco]) return s.marco;
    const h = hashId(s.id);
    if (!s.imagenId) return ['papel', 'nota', 'revista'][h % 3];
    if (s.categoria === 'Viajes y experiencias') return ['ticket', 'postal'][h % 2];
    return ['polaroid', 'polaroid', 'postal', 'revista'][h % 4];
  }
  const MATASELLOS = '<svg class="vb-matasellos" viewBox="0 0 120 60" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="30" cy="30" r="22"/><circle cx="30" cy="30" r="16" stroke-dasharray="2 3"/><text x="30" y="34" text-anchor="middle" font-size="11" font-family="Manrope, sans-serif" font-weight="700" fill="currentColor" stroke="none">2027</text><path d="M56 18C66 12 74 24 84 18S102 12 116 18M56 30C66 24 74 36 84 30S102 24 116 30M56 42C66 36 74 48 84 42S102 36 116 42"/></svg>';

  /* ---------- Reverso de la tarjeta ---------- */
  function dorsoHTML(s, meta) {
    const p0 = meta ? R.metas.progreso(meta) : 0, p = p0 ?? 0, pt = p0 === null ? 'sin medir' : p0 + ' %', paso = meta ? R.metas.siguientes(meta, 1)[0] : null;
    const texto = s.porque || s.descripcion;
    return `<div class="vb-dorso-in">
        <div class="vb-dorso-cab">${svgIlu(iluDe(s), 'sin-borde')}<span class="vb-cat">${esc(s.categoria || '')}</span></div>
        <p class="vb-dorso-tit">${esc(s.titulo || u.recorte(s.frase, 70) || 'Mi sueño')}</p>
        ${texto ? `<p class="vb-porque">${s.porque ? '<span>Por qué es importante</span>' : ''}${esc(texto)}</p>` : `<button type="button" class="vb-escribir" data-acc="editar" data-id="${s.id}">${ic('editar')}Escribe por qué es importante para ti</button>`}
        ${s.cumplido ? `<p class="vb-dorso-ok">${ic('estrella')}Se hizo realidad el ${esc(u.fmtFecha(s.cumplidoEn, 'larga'))}</p>${s.notaCumplido ? `<q class="vb-dorso-nota">${esc(s.notaCumplido)}</q>` : ''}`
          : meta ? `<div class="vb-dorso-meta"><span>${ic('metas')}${esc(meta.nombre)}</span>${ui.barra(p)}<b>${pt}</b></div>${paso ? `<p class="vb-dorso-paso">Próximo paso: ${esc(paso.texto)}</p>` : ''}` : ''}
      </div>
      <div class="vb-dorso-acc">
        ${s.cumplido ? ui.btnIc('reprogramar', 'descumplir', 'Quitar «cumplido»', `data-id="${s.id}"`) : ui.btnIc('estrella', 'cumplir', '¡Se cumplió!', `data-id="${s.id}"`, 'vb-btn-cumplir')}
        ${ui.btnIc('foto', 'marco', 'Cambiar el marco', `data-id="${s.id}"`)}${ui.btnIc('editar', 'editar', 'Editar', `data-id="${s.id}"`)}${!meta ? ui.btnIc('metas', 'aMeta', 'Convertir en meta', `data-id="${s.id}"`) : ''}${ui.btnIc('borrar', 'eliminar', 'Eliminar', `data-id="${s.id}"`)}
        <span class="flex1"></span>${ui.btnIc('izq', 'voltear', 'Ver el frente', '')}
      </div>`;
  }
  function voltearNodo(n, v) {
    if (!n) return; if (v === undefined) v = !n.classList.contains('volteada');
    n.classList.toggle('volteada', v); v ? est.volteadas.add(n.dataset.id) : est.volteadas.delete(n.dataset.id);
    const c = n.querySelector('.vb-cara'), d = n.querySelector('.vb-dorso'); if (c) c.inert = v; if (d) d.inert = !v;
  }

  /* ---------- Stickers sobre el tablero (se guardan en el tablero: posición en %, giro y tamaño) ---------- */
  const stickersDe = t => (t && Array.isArray(t.stickers) ? t.stickers : []);
  function stickerHTML(x) {
    const pal = String(x.k).startsWith('p:'), nombre = pal ? x.k.slice(2) : (ILU[x.k] || {}).n || 'Sticker';
    return `<div class="vb-stk ${pal ? 'palabra' : ''} ${est.stkSel === x.id ? 'sel' : ''}" data-stk="${x.id}" role="button" tabindex="0" style="left:${x.x}%;top:${x.y}%;--r:${x.r || 0}deg;--t:${x.t || 1}" aria-label="Sticker: ${esc(nombre)}. Arrástralo para moverlo; tócalo para girarlo, cambiar su tamaño o quitarlo.">${pal ? `<span>${esc(nombre)}</span>` : svgIlu(x.k)}</div>`;
  }
  function capaStickersHTML(t) {
    const l = stickersDe(t), sel = l.find(x => x.id === est.stkSel);
    return l.map(stickerHTML).join('') + (sel ? `<div class="vb-stk-herr" style="left:${sel.x}%;top:${sel.y}%" role="toolbar" aria-label="Sticker seleccionado">
      <button type="button" data-sh="girar" aria-label="Girar" title="Girar">${ic('reprogramar')}</button><button type="button" data-sh="mas" aria-label="Más grande" title="Más grande">${ic('mas')}</button><button type="button" data-sh="menos" aria-label="Más pequeño" title="Más pequeño"><b aria-hidden="true">–</b></button><button type="button" data-sh="quitar" aria-label="Quitar" title="Quitar">${ic('borrar')}</button><button type="button" data-sh="listo" aria-label="Listo" title="Listo">${ic('check')}</button></div>` : '');
  }
  function bandejaHTML() {
    return `<div class="vb-bandeja" role="region" aria-label="Stickers">
      <p class="nota">Toca un sticker para ponerlo en tu tablero; después arrástralo a donde quieras. Tócalo otra vez para girarlo, cambiar su tamaño o quitarlo.</p>
      <div class="vb-bandeja-l">${Object.keys(ILU).map(k => `<button type="button" class="vb-b-stk" data-acc="ponerStk" data-v="${k}" aria-label="Poner sticker: ${esc(ILU[k].n)}" title="${esc(ILU[k].n)}">${svgIlu(k)}</button>`).join('')}
      ${PALABRAS.map(p => `<button type="button" class="vb-b-stk palabra" data-acc="ponerStk" data-v="p:${esc(p)}" aria-label="Poner sticker: ${esc(p)}"><span>${esc(p)}</span></button>`).join('')}</div></div>`;
  }
  function guardarStickers(l) { db.actualizar('tableros', est.tablero, { stickers: l }); }
  function pintarStickers() {
    const capa = document.getElementById('vb-capa-stk'); if (!capa) return;
    capa.innerHTML = capaStickersHTML(db.obtener('tableros', est.tablero));
  }
  function activarStickers(tab) {
    const capa = tab.querySelector('#vb-capa-stk'); if (!capa) return;
    const cambiar = (id, fn) => { const l = stickersDe(db.obtener('tableros', est.tablero)).map(x => (x.id === id ? Object.assign({}, x, fn(x)) : x)); guardarStickers(l); pintarStickers(); };
    capa.addEventListener('pointerdown', e => {
      const n = e.target.closest('.vb-stk'); if (!n) return;
      e.preventDefault(); e.stopPropagation(); n.setPointerCapture(e.pointerId);
      const caja = tab.getBoundingClientRect(), r0 = n.getBoundingClientRect();
      const dx = e.clientX - (r0.left + r0.width / 2), dy = e.clientY - (r0.top + r0.height / 2), x0 = e.clientX, y0 = e.clientY;
      let movido = false, px = null, py = null;
      const mover = ev => {
        if (!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        movido = true; n.classList.add('arrastrando');
        px = u.clamp((ev.clientX - dx - caja.left) / caja.width * 100, 1, 99); py = u.clamp((ev.clientY - dy - caja.top) / caja.height * 100, 1, 99);
        n.style.left = px + '%'; n.style.top = py + '%'; const h = capa.querySelector('.vb-stk-herr'); if (h && n.classList.contains('sel')) { h.style.left = px + '%'; h.style.top = py + '%'; }
      };
      const soltar = () => {
        n.removeEventListener('pointermove', mover); n.removeEventListener('pointerup', soltar); n.removeEventListener('pointercancel', soltar); n.classList.remove('arrastrando');
        const id = n.dataset.stk;
        if (movido && px !== null) cambiar(id, () => ({ x: +px.toFixed(2), y: +py.toFixed(2) }));
        else { est.stkSel = est.stkSel === id ? null : id; pintarStickers(); const nn = capa.querySelector(`[data-stk="${id}"]`); if (nn) nn.focus(); }
      };
      n.addEventListener('pointermove', mover); n.addEventListener('pointerup', soltar); n.addEventListener('pointercancel', soltar);
    });
    capa.addEventListener('click', e => {
      const b = e.target.closest('[data-sh]'); if (!b) return; e.stopPropagation();
      const id = est.stkSel; if (!id) return; const a = b.dataset.sh;
      if (a === 'girar') cambiar(id, x => ({ r: ((x.r || 0) + 15) % 360 }));
      else if (a === 'mas') cambiar(id, x => ({ t: Math.min(2.4, +((x.t || 1) + 0.2).toFixed(2)) }));
      else if (a === 'menos') cambiar(id, x => ({ t: Math.max(0.5, +((x.t || 1) - 0.2).toFixed(2)) }));
      else if (a === 'quitar') { guardarStickers(stickersDe(db.obtener('tableros', est.tablero)).filter(x => x.id !== id)); est.stkSel = null; pintarStickers(); }
      else { est.stkSel = null; pintarStickers(); }
    });
    capa.addEventListener('keydown', e => {
      const n = e.target.closest('.vb-stk'); if (!n) return; const id = n.dataset.stk;
      const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (paso) { e.preventDefault(); cambiar(id, x => ({ x: u.clamp(x.x + paso[0], 1, 99), y: u.clamp(x.y + paso[1], 1, 99) })); const nn = capa.querySelector(`[data-stk="${id}"]`); if (nn) nn.focus(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); guardarStickers(stickersDe(db.obtener('tableros', est.tablero)).filter(x => x.id !== id)); est.stkSel = null; pintarStickers(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); est.stkSel = est.stkSel === id ? null : id; pintarStickers(); const nn = capa.querySelector(`[data-stk="${id}"]`); if (nn) nn.focus(); }
    });
  }
  function ponerSticker(k) {
    const tab = document.getElementById('tablero'); if (!tab) return;
    const caja = tab.getBoundingClientRect(), vis = (Math.max(caja.top, 70) + Math.min(caja.bottom, innerHeight)) / 2;
    const y = u.clamp((vis - caja.top) / caja.height * 100 + (Math.random() * 10 - 5), 4, 96), x = 30 + Math.random() * 40;
    const nuevo = { id: u.id(), k, x: +x.toFixed(2), y: +y.toFixed(2), r: Math.round(Math.random() * 30 - 15), t: 1 };
    guardarStickers(stickersDe(db.obtener('tableros', est.tablero)).concat(nuevo)); est.stkSel = nuevo.id; pintarStickers();
  }

  /* ---------- Sueño del día: se baraja el mazo y sale uno ---------- */
  function suenoDelDia(otro) {
    const t = db.obtener('tableros', est.tablero), todos = items(), pend = todos.filter(s => !s.cumplido), base = pend.length ? pend : todos;
    if (!base.length) { ui.toast('Agrega fotos o frases a tu tablero para empezar.', 'aviso'); return; }
    const actual = t.suenoDia && t.suenoDia.fecha === u.hoy() ? t.suenoDia.id : null;
    const opciones = base.length > 1 ? base.filter(s => s.id !== actual) : base;
    const s = (!otro && actual && base.find(x => x.id === actual)) || opciones[Math.floor(Math.random() * opciones.length)];
    db.actualizar('tableros', t.id, { suenoDia: { fecha: u.hoy(), id: s.id } });
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let capa = document.querySelector('.vb-dia'); const nueva = !capa;
    if (nueva) {
      capa = document.createElement('div'); capa.className = 'vb-dia'; capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Sueño del día');
      document.body.appendChild(capa); document.body.classList.add('sin-scroll');
    }
    const mazo = Object.keys(ILU_CAT).slice(0, 5);
    capa.innerHTML = `<button type="button" class="vb-v-btn vb-v-cerrar" data-d="cerrar" aria-label="Cerrar">${ic('cerrar')}</button>
      <p class="vb-dia-k">${quieto ? 'Tu sueño de hoy' : 'Barajando tus sueños…'}</p>
      <div class="vb-dia-mesa ${quieto ? 'revelada' : ''}">
        <div class="vb-dia-mazo" aria-hidden="true">${mazo.map((k, i) => `<span class="vb-dia-carta" style="--i:${i}">${svgIlu(k, 'sin-borde')}<b>2027</b></span>`).join('')}</div>
        <div class="vb-dia-elegida"><div class="vb-dia-giro">
          <div class="vb-dia-dorso" aria-hidden="true">${svgIlu(iluDe(s), 'sin-borde')}<b>2027</b></div>
          <div class="vb-dia-frente">${s.imagenId ? `<div class="foto"><img data-img="${s.imagenId}" alt="${esc(s.titulo || 'Sueño')}"></div>` : `<span class="vb-comilla" aria-hidden="true">“</span>`}
            ${svgIlu(iluDe(s), 'vb-dia-ilu')}<p class="vb-cat">${esc(s.categoria || '')}</p>${s.titulo ? `<h2>${esc(s.titulo)}</h2>` : ''}${s.frase ? `<p class="vb-dia-frase">${esc(s.frase)}</p>` : ''}</div>
        </div></div>
      </div>
      <div class="vb-dia-acc">${base.length > 1 ? `<button type="button" class="btn btn-sec" data-d="otro">${ic('reprogramar')}Otro sueño</button>` : ''}<button type="button" class="btn btn-primario" data-d="ver">${ic('ojo')}Verlo en el tablero</button></div>`;
    R.img.pintar(capa);
    if (!quieto) setTimeout(() => { const m = capa.querySelector('.vb-dia-mesa'); if (m) m.classList.add('revelada'); const k = capa.querySelector('.vb-dia-k'); if (k) k.textContent = 'Tu sueño de hoy'; }, 1500);
    if (!nueva) return;
    const previo = document.activeElement;
    const cerrar = ver => {
      document.removeEventListener('keydown', tecla); capa.remove(); document.body.classList.remove('sin-scroll'); R.app.refrescar();
      const id = (db.obtener('tableros', est.tablero).suenoDia || {}).id;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const n = ver && document.querySelector(`.sueno[data-id="${id}"]`);
        if (n) { n.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' }); n.classList.add('pulso'); setTimeout(() => n.classList.remove('pulso'), 2600); n.focus({ preventScroll: true }); }
        else if (previo && previo.focus) previo.focus();
      }));
    };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(false); } };
    document.addEventListener('keydown', tecla);
    capa.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; const d = b.dataset.d; if (d === 'otro') suenoDelDia(true); else cerrar(d === 'ver'); });
    setTimeout(() => { const b = capa.querySelector('[data-d="ver"]'); if (b) b.focus(); }, 50);
  }

  /* ---------- Sueños cumplidos ---------- */
  function cumplir(s) {
    ui.editar({
      titulo: '¡Se hizo realidad!', ancho: 'estrecho', textoGuardar: 'Guardar', valores: { cumplidoEn: u.hoy(), notaCumplido: '' },
      campos: [
        { k: 'cumplidoEn', l: '¿Cuándo se cumplió?', t: 'date', req: true },
        { k: 'notaCumplido', l: '¿Cómo se siente haberlo logrado? (opcional)', t: 'textarea', filas: 3, ph: 'Escríbele unas palabras a tu yo del futuro…' }
      ],
      guardar: v => {
        if (v.cumplidoEn > u.hoy()) return 'La fecha no puede ser en el futuro.';
        db.actualizar('suenos', s.id, { cumplido: true, cumplidoEn: v.cumplidoEn, notaCumplido: v.notaCumplido || '' });
        setTimeout(() => celebrarSueno(db.obtener('suenos', s.id)), 250);
        return true;
      }
    });
  }
  function celebrarSueno(s) {
    const capa = document.createElement('div'); capa.className = 'vb-festejo'; capa.setAttribute('role', 'status');
    const chispas = Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 53) % 100}%;--d:${(i % 6) * 0.12}s;--c:${['#B9827F', '#7A2E3A', '#A79B8C', '#6B7144', '#DDD4C6'][i % 5]}"></i>`).join('');
    capa.innerHTML = `${chispas}<div class="vb-festejo-c"><p class="vb-festejo-k">se hizo realidad</p><p class="vb-festejo-t">${esc(s.titulo || u.recorte(s.frase, 60) || 'Tu sueño')}</p></div>`;
    document.body.appendChild(capa); setTimeout(() => capa.classList.add('sale'), 2600); setTimeout(() => capa.remove(), 3200);
    const g = s.metaId && db.obtener('metas', s.metaId);
    if (g && g.estado !== 'lograda') ui.toast('Si su meta también se logró, márcala como lograda en Metas.', 'ok', 6000);
  }
  function paredHTML() {
    const l = items().filter(s => s.cumplido).sort((a, b) => String(b.cumplidoEn).localeCompare(String(a.cumplidoEn)));
    if (!l.length) return '';
    return `<section class="seccion vb-pared"><h2>Ya es <i>realidad</i></h2><p class="sub" style="margin:-6px 0 16px">${l.length > 1 ? l.length + ' sueños de este tablero ya se cumplieron' : 'Un sueño de este tablero ya se cumplió'}. Gracias por cada paso.</p>
      <div class="vb-pared-l">${l.map(s => `<figure class="vb-logro" style="--rot:${aspecto(s).rot}deg">${s.imagenId ? `<div class="foto"><img data-img="${s.imagenId}" alt="${esc(s.titulo || 'Sueño cumplido')}"></div>` : `<p class="vb-logro-frase">${esc(s.frase || s.titulo || '')}</p>`}
        <figcaption><b>${esc(s.titulo || u.recorte(s.frase, 40) || 'Sueño')}</b><span>${esc(u.fmtFecha(s.cumplidoEn, 'larga'))}</span>${s.notaCumplido ? `<q>${esc(s.notaCumplido)}</q>` : ''}</figcaption></figure>`).join('')}</div></section>`;
  }

  /* ---------- Momento de visión: tus sueños uno por uno, en pantalla completa ---------- */
  function momentoVision() {
    const base = ordenados(items()).filter(s => !est.cat || s.categoria === est.cat);
    const l = base.filter(s => !s.cumplido).concat(base.filter(s => s.cumplido));
    if (!l.length) { ui.toast('Agrega fotos o frases a tu tablero para empezar.', 'aviso'); return; }
    let i = 0, auto = true, reloj = null; const SEG = 9000;
    const capa = document.createElement('div'); capa.className = 'vb-vision'; capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Momento de visión');
    capa.innerHTML = `<div class="vb-v-barras">${l.map(() => '<span><i></i></span>').join('')}</div>
      <button type="button" class="vb-v-btn vb-v-cerrar" data-v="cerrar" aria-label="Cerrar">${ic('cerrar')}</button>
      <div class="vb-v-escena" aria-live="polite"></div>
      <div class="vb-v-ctrl"><button type="button" class="vb-v-btn" data-v="ant" aria-label="Anterior">${ic('izq')}</button><button type="button" class="vb-v-btn" data-v="auto" aria-label="Pausar">${ic('pausa')}</button><button type="button" class="vb-v-btn" data-v="sig" aria-label="Siguiente">${ic('der')}</button></div>`;
    const previo = document.activeElement; document.body.appendChild(capa); document.body.classList.add('sin-scroll');
    const escena = capa.querySelector('.vb-v-escena'), barras = [...capa.querySelectorAll('.vb-v-barras i')];
    const pintar = () => {
      const s = l[i], g = s.metaId && db.obtener('metas', s.metaId), p0 = g ? R.metas.progreso(g) : 0, p = p0 ?? 0, pt = p0 === null ? 'sin medir' : p0 + ' %';
      const pasos = g ? R.metas.siguientes(g, 2) : [];
      escena.innerHTML = `<article class="vb-v-sueno ${s.imagenId ? '' : 'sin-foto'}">
        ${s.imagenId ? `<div class="vb-v-foto"><img data-img="${s.imagenId}" alt="${esc(s.titulo || 'Sueño')}"></div>` : ''}
        <div class="vb-v-txt">${svgIlu(iluDe(s), 'vb-v-ilu')}<p class="vb-v-cat">${esc(s.categoria || '')}</p>
          ${s.titulo ? `<h2>${esc(s.titulo)}</h2>` : ''}${s.frase ? `<p class="vb-v-frase">${esc(s.frase)}</p>` : ''}${s.descripcion ? `<p class="vb-v-desc">${esc(s.descripcion)}</p>` : ''}
          ${s.cumplido ? `<p class="vb-v-ok">${ic('estrella')}Se hizo realidad el ${esc(u.fmtFecha(s.cumplidoEn, 'larga'))}</p>`
            : g ? `<div class="vb-v-meta"><span>${ic('metas')}${esc(g.nombre)}</span><span class="vb-v-pct"><i style="width:${p}%"></i></span><b>${pt}</b></div>${pasos.length ? `<p class="vb-v-pasos">Próximo paso: ${pasos.map(x => esc(x.texto)).join(' · ')}</p>` : ''}` : ''}
        </div></article>`;
      R.img.pintar(escena);
      barras.forEach((b, k) => { b.style.transition = 'none'; b.style.width = k < i ? '100%' : '0%'; });
      if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(() => requestAnimationFrame(() => { barras[i].style.transition = `width ${SEG}ms linear`; barras[i].style.width = '100%'; }));
      else barras[i].style.width = '100%';
      clearTimeout(reloj); if (auto) reloj = setTimeout(() => ir(1), SEG);
    };
    const ir = d => { if (i + d >= l.length) { auto = false; marcarAuto(); i = l.length - 1; final(); return; } i = Math.max(0, i + d); pintar(); };
    const final = () => { clearTimeout(reloj); barras.forEach(b => { b.style.transition = 'none'; b.style.width = '100%'; });
      escena.innerHTML = `<div class="vb-v-fin"><p class="vb-v-cat">${esc(db.obtener('tableros', est.tablero).nombre)}</p><h2>Esta es la vida que estás construyendo.</h2><p class="vb-v-frase">Un paso a la vez.</p><button type="button" class="btn btn-sec" data-v="otra">Verlo otra vez</button></div>`; };
    const marcarAuto = () => { const b = capa.querySelector('[data-v="auto"]'); b.innerHTML = ic(auto ? 'pausa' : 'der'); b.setAttribute('aria-label', auto ? 'Pausar' : 'Reproducir'); };
    const cerrar = () => { clearTimeout(reloj); document.removeEventListener('keydown', tecla); capa.remove(); document.body.classList.remove('sin-scroll'); if (previo && previo.focus) previo.focus(); };
    const tecla = e => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } else if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1); else if (e.key === ' ') { e.preventDefault(); auto = !auto; marcarAuto(); pintar(); } };
    document.addEventListener('keydown', tecla);
    capa.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v;
      if (v === 'cerrar') cerrar(); else if (v === 'sig') ir(1); else if (v === 'ant') ir(-1);
      else if (v === 'auto') { auto = !auto; marcarAuto(); pintar(); } else if (v === 'otra') { i = 0; auto = true; marcarAuto(); pintar(); }
    });
    let x0 = null; capa.addEventListener('pointerdown', e => { x0 = e.clientX; }); capa.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) ir(e.clientX < x0 ? 1 : -1); x0 = null; });
    pintar(); capa.querySelector('[data-v="sig"]').focus();
  }

  /* ---------- Fondo de pantalla: el tablero dibujado en una imagen (todo dentro de la app) ---------- */
  const FORMATOS = { celular: { n: 'Celular', w: 1170, h: 2532, cols: 2, reloj: .24 }, ipad: { n: 'iPad', w: 1640, h: 2360, cols: 3, reloj: .14 }, compu: { n: 'Computadora', w: 2560, h: 1440, cols: 5, reloj: 0 } };
  function lineas(ctx, txt, ancho) {
    const out = []; for (const parrafo of String(txt).split('\n')) { let l = ''; for (const p of parrafo.split(' ')) { const t = l ? l + ' ' + p : p; if (ctx.measureText(t).width > ancho && l) { out.push(l); l = p; } else l = t; } out.push(l); }
    return out;
  }
  async function dibujarFondo(fmt, conFrases) {
    const F = FORMATOS[fmt], W = F.w, H = F.h, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
    if (document.fonts) await Promise.all(['500 60px "Cormorant Garamond"', 'italic 500 60px "Cormorant Garamond"', '600 60px Caveat', '600 30px Manrope'].map(f => document.fonts.load(f).catch(() => null)));
    const fondo = ctx.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, '#F7F5F0'); fondo.addColorStop(1, '#EEEAE2'); ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(167, 155, 140, .10)'; for (let k = 0; k < 900; k++) { const h = hashId('p' + k); ctx.fillRect(h % W, (h >> 5) % H, 2, 2); }
    const U = Math.min(W, H) / 100, m = 6 * U, gap = 2.6 * U;
    const t = db.obtener('tableros', est.tablero);
    let y0 = H * F.reloj + m + 15 * U; // debajo de la hora (celular/iPad) y del título
    const fuente = ordenados(items()).filter(s => (s.imagenId || conFrases) && (!est.cat || s.categoria === est.cat));
    const piezas = []; let faltan = 0;
    for (const s of fuente) {
      if (s.imagenId) { const b = await R.img.obtener(s.imagenId); if (!b) { faltan++; continue; } try { piezas.push({ s, bmp: await createImageBitmap(b) }); } catch (e) { faltan++; } }
      else if (s.frase || s.titulo) piezas.push({ s });
    }
    // Mide con N columnas; si no cabe, prueba con más columnas.
    const medir = (cols, aw = W - m * 2) => {
      const cw = (aw - gap * (cols - 1)) / cols, pad = cw * .06, alt = Array(cols).fill(y0), pos = [], x0 = (W - aw) / 2;
      for (const p of piezas) {
        let h;
        if (p.bmp) { const r = Math.min(1.35, Math.max(.7, p.bmp.height / p.bmp.width)); p.ih = (cw - pad * 2) * r; h = pad + p.ih + (p.s.titulo ? cw * .17 : pad * 1.6); }
        else { ctx.font = `italic 500 ${cw * .085}px "Cormorant Garamond"`; p.ls = lineas(ctx, p.s.frase || p.s.titulo, cw - pad * 3); h = pad * 3 + cw * .1 + p.ls.length * cw * .105; }
        const c = alt.indexOf(Math.min(...alt)); pos.push({ p, x: x0 + c * (cw + gap), y: alt[c], w: cw, h, pad }); alt[c] += h + gap;
      }
      return { pos, alto: Math.max(...alt) };
    };
    // Para cada número de columnas, el ancho más grande que cabe; se queda con el de tarjetas más grandes.
    let r = null;
    for (let cols = Math.max(1, F.cols - 1); cols <= F.cols + 3; cols++) {
      let aw = W - m * 2, q = medir(cols, aw);
      for (let k = 0; k < 4 && q.alto > H - m; k++) { aw = Math.max(W * .3, aw * (H - m - y0) / (q.alto - y0)); q = medir(cols, aw); }
      q.cw = q.pos.length ? q.pos[0].w : 0;
      if (q.alto <= H - m && (!r || q.cw > r.cw)) r = q;
    }
    if (!r) r = medir(F.cols + 3);
    const bajar = Math.max(0, (H - m - r.alto) / 2); r.pos.forEach(q => { q.y += bajar; });
    const yt = y0 + bajar - 15 * U; ctx.textAlign = 'center';
    ctx.fillStyle = '#7A2E3A'; ctx.font = `italic 500 ${7 * U}px "Cormorant Garamond"`; ctx.fillText(t.nombre, W / 2, yt + 6 * U);
    ctx.fillStyle = '#A79B8C'; ctx.font = `600 ${1.8 * U}px Manrope`; ctx.fillText('MY LIFE · MY BUSINESS · MY VISION', W / 2, yt + 10 * U);
    const dentro = r.pos.filter(q => q.y + q.h <= H - m * .5); const sinLugar = r.pos.length - dentro.length;
    for (const q of dentro) {
      const c = colorDe(q.p.s.categoria), gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, rgba(c, 0.12)); gr.addColorStop(0.75, rgba(c, 0.22)); gr.addColorStop(0.92, rgba(c, 0.3)); gr.addColorStop(1, rgba(c, 0));
      ctx.save(); ctx.translate(q.x + q.w / 2, q.y + q.h / 2); ctx.rotate((hashId(q.p.s.id) % 40 - 20) * Math.PI / 180); ctx.scale(q.w * 0.68, q.h * 0.62); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    for (const q of dentro) {
      const a = aspecto(q.p.s); ctx.save(); ctx.translate(q.x + q.w / 2, q.y + q.h / 2); ctx.rotate(a.rot * Math.PI / 180); ctx.translate(-q.w / 2, -q.h / 2);
      ctx.shadowColor = 'rgba(52, 51, 47, .28)'; ctx.shadowBlur = q.w * .06; ctx.shadowOffsetY = q.w * .02;
      ctx.fillStyle = q.p.bmp ? '#FFFFFF' : '#FBFAF6'; ctx.fillRect(0, 0, q.w, q.h); ctx.shadowColor = 'transparent';
      if (q.p.bmp) {
        const bw = q.w - q.pad * 2, bh = q.p.ih, im = q.p.bmp, esc2 = Math.max(bw / im.width, bh / im.height), sw = bw / esc2, sh = bh / esc2;
        ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, q.pad, q.pad, bw, bh);
        dibujarIlu(ctx, iluDe(q.p.s), q.w - q.pad * 1.2, q.pad + bh - q.pad * .4, q.w * .2, -8);
        if (q.p.s.titulo) { ctx.fillStyle = '#34332F'; ctx.textAlign = 'center'; ctx.font = `600 ${q.w * .085}px Caveat`; ctx.fillText(u.recorte(q.p.s.titulo, 30), q.w / 2, q.pad + bh + q.w * .11); }
      } else {
        ctx.fillStyle = '#B9827F'; ctx.textAlign = 'left'; ctx.font = `italic 500 ${q.w * .2}px "Cormorant Garamond"`; ctx.fillText('“', q.pad, q.pad + q.w * .16);
        ctx.fillStyle = '#5E3A4E'; ctx.font = `italic 500 ${q.w * .085}px "Cormorant Garamond"`; q.p.ls.forEach((l, k) => ctx.fillText(l, q.pad * 1.5, q.pad * 2 + q.w * .12 + k * q.w * .105));
        dibujarIlu(ctx, iluDe(q.p.s), q.w - q.pad * 2.2, q.pad * 2.4, q.w * .16, 8);
      }
      ctx.fillStyle = a.cinta;
      if (a.deco === 'alfiler') { ctx.beginPath(); ctx.arc(q.w / 2, q.pad * .9, q.w * .028, 0, Math.PI * 2); ctx.fillStyle = '#7A2E3A'; ctx.fill(); }
      else if (a.deco === 'esquinas') { [[-.04, -.02, -40], [.84, -.02, 40]].forEach(([fx, fy, g]) => { ctx.save(); ctx.translate(q.w * (fx + .1), q.h * fy + q.w * .03); ctx.rotate(g * Math.PI / 180); ctx.fillRect(-q.w * .1, -q.w * .025, q.w * .2, q.w * .05); ctx.restore(); }); }
      else { ctx.save(); ctx.translate(q.w / 2, 0); ctx.rotate(-a.rot * 1.5 * Math.PI / 180); ctx.fillRect(-q.w * .16, -q.w * .035, q.w * .32, q.w * .07); ctx.restore(); }
      ctx.restore();
    }
    return { cv, faltan, sinLugar, total: dentro.length };
  }
  function fondoPantalla() {
    const m = ui.modal({
      titulo: 'Guardar como fondo de pantalla', ancho: 'estrecho',
      html: `<p class="nota" style="margin-bottom:12px">Se dibuja aquí mismo con tus fotos y frases de «${esc(db.obtener('tableros', est.tablero).nombre)}»${est.cat ? ` (solo ${esc(est.cat)})` : ''}; no se envía nada fuera.</p>
        <div class="vb-fmt" role="radiogroup" aria-label="Tamaño">${Object.entries(FORMATOS).map(([k, f], i) => `<label class="ex-op"><input type="radio" name="vb-fmt" value="${k}" ${i === 0 ? 'checked' : ''}><span><b>${f.n}</b><small>${f.w} × ${f.h}${f.reloj ? ' · deja espacio arriba para la hora' : ''}</small></span></label>`).join('')}</div>
        <label class="interruptor" style="margin:12px 0"><input type="checkbox" id="vb-frases" checked><span class="interruptor-pista"></span><span>Incluir las frases</span></label>
        <div class="vb-prev" id="vb-prev"><p class="nota">Preparando la vista previa…</p></div>`,
      botones: '<button type="button" class="btn btn-sec" data-cerrar>Cancelar</button><button type="button" class="btn btn-primario" data-acc="bajar" disabled>Descargar imagen</button>',
      acciones: {
        bajar: (b, e, mm) => {
          if (!ultimo) return; const fmt = mm.capa.querySelector('[name="vb-fmt"]:checked').value;
          ultimo.cv.toBlob(bl => { u.descargar(`mi-vision-2027-${fmt}.png`, bl, 'image/png'); ui.toast('Imagen lista. En el celular o iPad: ábrela desde Archivos o Fotos y elige «Usar como fondo de pantalla».', 'ok', 8000); mm.cerrar(); }, 'image/png');
        }
      }
    });
    let ultimo = null, turno = 0;
    const generar = async () => {
      const yo = ++turno, prev = m.capa.querySelector('#vb-prev'), btn = m.capa.querySelector('[data-acc="bajar"]'); btn.disabled = true; prev.innerHTML = '<p class="nota">Preparando la vista previa…</p>';
      const r = await dibujarFondo(m.capa.querySelector('[name="vb-fmt"]:checked').value, m.capa.querySelector('#vb-frases').checked); if (yo !== turno) return;
      ultimo = r; r.cv.className = 'vb-prev-img'; prev.innerHTML = ''; prev.appendChild(r.cv);
      const avisos = []; if (!r.total) avisos.push('No hay fotos ni frases para dibujar.'); if (r.faltan) avisos.push(`${r.faltan} foto(s) están en otro aparato y no se incluyeron.`); if (r.sinLugar) avisos.push(`${r.sinLugar} no cupieron en este tamaño.`);
      if (avisos.length) prev.insertAdjacentHTML('beforeend', `<p class="nota" style="margin-top:8px">${avisos.join(' ')}</p>`);
      btn.disabled = !r.total;
    };
    m.capa.addEventListener('change', e => { if (e.target.name === 'vb-fmt' || e.target.id === 'vb-frases') generar(); });
    generar();
  }

  function itemHTML(s, i) {
    const meta = s.metaId ? db.obtener('metas', s.metaId) : null, a = aspecto(s), mc = marcoDe(s), t = db.obtener('tableros', est.tablero);
    const tenue = est.cat && s.categoria !== est.cat ? 'atenuado' : '';
    const hoy = t && t.suenoDia && t.suenoDia.fecha === u.hoy() && t.suenoDia.id === s.id;
    const vuelta = !est.organizar && est.volteadas.has(s.id), deco = mc === 'ticket' ? 'ninguna' : a.deco;
    const pos = `left:calc(var(--s) * ${s.x}px);top:calc(var(--s) * ${s.y}px);width:calc(var(--s) * ${s.w}px);z-index:${s.z || 1};--rot:${a.rot}deg;--cinta:${a.cinta};--i:${i || 0}`;
    const nombre = s.titulo || u.recorte(s.frase, 60) || 'Sueño';
    return `<div class="sueno vb-item marco-${mc} deco-${deco} ${s.imagenId ? 'con-foto' : 'texto-solo'} ${s.cumplido ? 'cumplido' : ''} ${vuelta ? 'volteada' : ''} ${hoy ? 'de-hoy' : ''} ${tenue}" data-id="${s.id}" style="${pos}" tabindex="0" aria-label="${esc(nombre)}${s.cumplido ? ' (cumplido)' : ''}${est.organizar ? '' : '. Toca para ver el reverso.'}">
      <div class="vb-giro">
        <div class="vb-cara"${vuelta ? ' inert' : ''}>
          ${mc === 'ticket' ? `<div class="vb-tk-cab"><span>Pase · Mi vida 2027</span><span>N.º ${hashId(s.id) % 900 + 100}</span></div>` : ''}
          ${mc === 'revista' && !s.imagenId ? '<div class="vb-rv-cab">Visión <span>2027</span></div>' : ''}
          <div class="vb-in">
            ${s.imagenId ? `<div class="vb-foto-caja"><div class="foto"><img data-img="${s.imagenId}" alt="${esc(s.titulo || 'Imagen del sueño')}"></div>${svgIlu(iluDe(s), 'vb-doodle')}</div>` : `<span class="vb-comilla" aria-hidden="true">“</span>${svgIlu(iluDe(s), 'vb-doodle sin-borde')}`}
            ${s.titulo ? `<div class="sueno-tit">${esc(s.titulo)}</div>` : ''}${s.frase ? `<div class="sueno-frase">${esc(s.frase)}</div>` : ''}
            <div class="sueno-pie"><span class="vb-cat">${esc(s.categoria || '')}</span>${meta && !s.cumplido ? `<span class="sueno-meta" title="Avance de «${esc(meta.nombre)}»">${ic('metas')}${R.metas.pctTxt(meta)}</span>` : ''}</div>
          </div>
          ${mc === 'ticket' ? '<span class="vb-tk-barras" aria-hidden="true"></span>' : ''}
        </div>
        <div class="vb-sobre" aria-hidden="true">
          <span class="vb-deco"></span>${mc === 'postal' ? MATASELLOS : ''}
          ${s.cumplido ? `<span class="vb-sello">cumplido<small>${esc(fechaCorta(s.cumplidoEn))}</small></span>` : ''}
          ${hoy ? '<span class="vb-hoy">Sueño de hoy</span>' : ''}
        </div>
        <div class="vb-dorso"${vuelta ? '' : ' inert'}>${dorsoHTML(s, meta)}</div>
      </div>
      <div class="sueno-herr">${ui.btnIc('editar', 'editar', 'Editar', `data-id="${s.id}"`)}${ui.btnIc('borrar', 'eliminar', 'Eliminar', `data-id="${s.id}"`)}</div>
      <span class="asa" data-asa aria-hidden="true"></span></div>`;
  }



  function realidad() {
    const l = items();
    if (!l.length) return '';
    return `<section class="seccion"><h2>De sueño a realidad</h2><p class="sub" style="margin:-6px 0 14px">Cada sueño necesita un objetivo y acciones concretas. Aquí ves cuánto has avanzado de verdad.</p>
      <div class="tabla-caja"><table class="tabla realidad"><thead><tr><th>Sueño</th><th>Objetivo relacionado</th><th>Acciones necesarias</th><th>Progreso</th><th>Fecha estimada</th><th></th></tr></thead><tbody>
      ${l.map(s => {
        const g = s.metaId ? db.obtener('metas', s.metaId) : null; const p = g ? (R.metas.progreso(g) ?? 0) : 0;
        return `<tr><td data-l="Sueño">${s.imagenId ? `<img class="mini-foto" data-img="${s.imagenId}" alt="">` : ''}<b>${esc(s.titulo || u.recorte(s.frase, 40) || 'Sin título')}</b></td>
          <td data-l="Objetivo">${g ? `<a href="#metas">${esc(g.nombre)}</a>` : '<span class="nota">Sin meta todavía</span>'}</td>
          <td data-l="Acciones">${g ? (R.metas.siguientes(g).map(x => esc(x.texto)).join('<br>') || '<span class="nota">Agrega acciones a la meta</span>') : '—'}</td>
          <td data-l="Progreso" style="min-width:120px">${s.cumplido ? `<span class="chip chip-ok">${ic('estrella')}Cumplido · ${esc(fechaCorta(s.cumplidoEn))}</span>` : g ? `${ui.barra(p)}<span class="nota">${p} %</span>` : '—'}</td>
          <td data-l="Fecha">${g && g.fechaObjetivo ? esc(u.fmtFecha(g.fechaObjetivo)) : '—'}</td>
          <td class="td-acc">${g ? '' : `<button type="button" class="btn btn-sec btn-peq" data-acc="aMeta" data-id="${s.id}">Convertir en meta</button>`}</td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }

  /** Desde las fotos de otras secciones: abrir el tablero con esa categoría resaltada. */
  R.suenos = { resaltar: c => { est.cat = Object.prototype.hasOwnProperty.call(CATS, c) ? c : ''; } };
  R.mod.suenos = {
    alRedimensionar: true,
    render(el) {
      const ts = tableros(); if (!est.tablero || !ts.find(t => t.id === est.tablero)) est.tablero = ts[0].id;
      const t = db.obtener('tableros', est.tablero); const l = items();
      const entrada = !est.yaEntro && l.length > 0; est.yaEntro = true;
      el.innerHTML = ui.cabecera('Mi mapa de sueños', 'La vida que estás construyendo, en imágenes y palabras. Cada sueño puede convertirse en una meta con acciones reales.',
        `${ui.btn('Subir fotografías', 'subir', { clase: 'btn-primario', icono: 'foto' })}<input id="subir-fotos" type="file" accept="image/*" multiple hidden>${ui.btn('Agregar frase', 'frase', { icono: 'texto' })}`, 'Tablero de sueños')
        + (l.length ? `<div class="vb-accesos"><button type="button" class="vb-acceso" data-acc="vision"><span class="vb-acceso-ic">${ic('ojo')}</span><span><b>Momento de visión</b><small>Tus sueños uno por uno, en pantalla completa</small></span></button>
            <button type="button" class="vb-acceso" data-acc="dia"><span class="vb-acceso-ic">${ic('estrella')}</span><span><b>Sueño del día</b><small>Baraja tus sueños y descubre uno</small></span></button>
            <button type="button" class="vb-acceso" data-acc="fondo"><span class="vb-acceso-ic">${ic('foto')}</span><span><b>Fondo de pantalla</b><small>Guarda tu tablero como imagen</small></span></button>
            ${l.some(s => s.cumplido) ? `<a class="vb-acceso" href="#vb-pared"><span class="vb-acceso-ic">${ic('corazon')}</span><span><b>${l.filter(s => s.cumplido).length} ya es realidad</b><small>Ver lo que se cumplió</small></span></a>` : ''}</div>` : '')
        + `<div class="agenda-herr"><div class="pestanas" style="margin:0;border:0;flex:1">${ts.map(x => `<button type="button" class="pestana ${x.id === est.tablero ? 'activa' : ''}" data-acc="tablero" data-v="${x.id}">${esc(x.nombre)}</button>`).join('')}<button type="button" class="pestana" data-acc="nuevoTablero">${ic('mas')} Nuevo tablero</button></div></div>
        <div class="filtros"><select class="campo" data-cambio="cat" aria-label="Resaltar categoría"><option value="">Todas las categorías</option>${Object.keys(CATS).map(c => `<option ${est.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
          ${modo(t) === 'auto'
            ? `<span class="chip chip-ok">${ic('check')}Se organiza solo</span>${ui.btn('Acomodar a mano', 'organizar', { clase: 'btn-texto', icono: 'mover' })}`
            : `<button type="button" class="btn ${est.organizar ? 'btn-primario' : 'btn-sec'}" data-acc="organizar" aria-pressed="${est.organizar}">${ic('mover')}${est.organizar ? 'Listo, dejar de organizar' : 'Organizar (arrastrar y cambiar tamaño)'}</button>${ui.btn('Organizar automáticamente', 'auto', { clase: 'btn-texto', icono: 'estrella' })}`}
          <button type="button" class="btn ${est.bandeja ? 'btn-primario' : 'btn-sec'}" data-acc="bandeja" aria-pressed="${est.bandeja}" aria-expanded="${est.bandeja}">${ic('estrella')}Stickers</button>
          <span class="flex1"></span>${ui.btn('Renombrar tablero', 'renombrar', { clase: 'btn-texto', icono: 'editar' })}${ts.length > 1 ? ui.btn('Eliminar tablero', 'eliminarTablero', { clase: 'btn-texto peligro', icono: 'borrar' }) : ''}</div>
        ${modo(t) === 'auto' ? '<p class="nota" style="margin-bottom:8px">Las fotos y frases se acomodan solas en un collage; las de la misma categoría quedan juntas. Cambia la categoría de una foto (botón Editar) para moverla de lugar.</p>' : ''}
        ${est.bandeja ? bandejaHTML() : ''}
        ${modo(t) === 'auto' || !est.organizar ? '<p class="nota vb-pista">Toca una tarjeta para darle la vuelta: atrás está el porqué, tu meta y lo que puedes hacer con ese sueño.</p>' : ''}
        ${est.organizar ? '<p class="nota" style="margin-bottom:8px">Arrastra cada tarjeta para moverla y usa el punto morado de la esquina para cambiar su tamaño.</p>' : ''}
        <div class="tablero vb ${modo(t)} ${est.organizar ? 'organizar' : ''} ${entrada ? 'entrada' : ''}" id="tablero" aria-label="Tablero ${esc(t.nombre)}"><svg class="vb-acuarela" aria-hidden="true" focusable="false"></svg>${modo(t) === 'auto' ? collageHTML(l) : l.map((s, i) => itemHTML(s, i)).join('')}
          <div class="vb-capa-stk" id="vb-capa-stk">${capaStickersHTML(t)}</div>
          ${l.length ? '' : `<div style="position:absolute;inset:0;display:grid;place-items:center">${ui.vacio('Sube fotografías de la vida que quieres construir o agrega una frase.')}</div>`}</div>`
        + `<div id="vb-pared">${paredHTML()}</div>` + realidad();
    },
    despues(el) {
      const tab = el.querySelector('#tablero'); if (!tab) return;
      const s = tab.clientWidth / ANCHO; tab.style.setProperty('--s', s);
      const auto = tab.classList.contains('auto');
      const ajustarAlto = () => { if (auto) return; let max = 0; tab.querySelectorAll('.sueno').forEach(n => { max = Math.max(max, n.offsetTop + n.offsetHeight); }); tab.style.height = Math.max(520 * s, 360, max + 40) + 'px'; pintarAcuarela(tab); };
      ajustarAlto(); tab.querySelectorAll('img').forEach(im => im.addEventListener('load', ajustarAlto));
      if (auto) {
        let pendiente = false;
        const reacomodar = () => { if (pendiente) return; pendiente = true; requestAnimationFrame(() => { pendiente = false; acomodarMosaico(tab); }); };
        acomodarMosaico(tab);
        // Cada vez que una tarjeta cambia de alto (la foto termina de cargar, cambia la fuente), se reacomoda.
        if (window.ResizeObserver) { const ro = new ResizeObserver(reacomodar); tab.querySelectorAll('.sueno').forEach(n => ro.observe(n)); }
        tab.querySelectorAll('img').forEach(im => im.addEventListener('load', reacomodar));
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(reacomodar);
      }

      // Subir fotografías
      el.querySelector('#subir-fotos').addEventListener('change', async e => {
        const files = [...e.target.files]; if (!files.length) return;
        let n = items().length; let ok = 0;
        for (const f of files) {
          try {
            const r = await R.img.desdeArchivo(f); const id = await R.img.guardar(r.blob);
            db.crear('suenos', { tableroId: est.tablero, imagenId: id, titulo: '', frase: '', descripcion: '', categoria: 'Mi estilo de vida ideal', metaId: '', x: 30 + (n * 70) % 620, y: 30 + Math.floor(n / 4) * 220 + (n % 4) * 20, w: 260, z: n + 1 });
            n++; ok++;
          } catch (err) { ui.toast(`${f.name}: ${err.message}`, 'error', 5000); }
        }
        if (ok) ui.toast(`${ok} foto(s) agregada(s). Ponles título y vincúlalas con una meta.`);
        R.app.refrescar();
      });

      activarStickers(tab);
      if (est.organizar) tab.addEventListener('dblclick', e => { const n = e.target.closest('.sueno'); if (n) editar(n.dataset.id); });
      else {
        // Tocar una tarjeta la voltea (en el reverso: porqué, meta y acciones).
        tab.addEventListener('click', e => { if (e.target.closest('button, a, input, select, textarea, .vb-capa-stk')) return; const n = e.target.closest('.sueno'); if (n) voltearNodo(n); });
        tab.addEventListener('keydown', e => { const n = e.target; if (!n.classList || !n.classList.contains('sueno')) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); voltearNodo(n); } });
        // Movimiento: con el ratón la tarjeta se inclina en 3D siguiendo el cursor.
        if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          tab.querySelectorAll('.sueno').forEach(n => {
            const g = n.querySelector('.vb-giro'); let r = null;
            n.addEventListener('pointerenter', () => { r = n.getBoundingClientRect(); });
            n.addEventListener('pointermove', e => {
              if (!r) r = n.getBoundingClientRect();
              const px = u.clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5, py = u.clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
              g.classList.add('inclinando'); g.style.setProperty('--tx', (px * 16).toFixed(2) + 'deg'); g.style.setProperty('--ty', (-py * 16).toFixed(2) + 'deg');
              n.style.setProperty('--gx', ((px + 0.5) * 100).toFixed(1) + '%'); n.style.setProperty('--gy', ((py + 0.5) * 100).toFixed(1) + '%');
            });
            n.addEventListener('pointerleave', () => { r = null; g.classList.remove('inclinando'); g.style.removeProperty('--tx'); g.style.removeProperty('--ty'); });
          });
        }
      }

      if (!est.organizar) return;
      // Arrastrar y cambiar tamaño (pointer events: ratón y pantalla táctil)
      tab.querySelectorAll('.sueno').forEach(nodo => {
        nodo.addEventListener('pointerdown', e => {
          if (e.target.closest('button')) return;
          const it = db.obtener('suenos', nodo.dataset.id); const redimensionar = !!e.target.closest('[data-asa]');
          const x0 = e.clientX, y0 = e.clientY, ix = it.x, iy = it.y, iw = it.w;
          const zMax = Math.max(0, ...items().map(x => x.z || 0)); it.z = zMax + 1; nodo.style.zIndex = it.z;
          nodo.setPointerCapture(e.pointerId); e.preventDefault();
          const mover = ev => {
            const dx = (ev.clientX - x0) / s, dy = (ev.clientY - y0) / s;
            if (redimensionar) { it.w = Math.round(u.clamp(iw + dx, 120, ANCHO - it.x)); nodo.style.width = `calc(var(--s) * ${it.w}px)`; }
            else { it.x = Math.round(u.clamp(ix + dx, 0, ANCHO - it.w)); it.y = Math.round(Math.max(0, iy + dy)); nodo.style.left = `calc(var(--s) * ${it.x}px)`; nodo.style.top = `calc(var(--s) * ${it.y}px)`; }
          };
          const soltar = () => { nodo.removeEventListener('pointermove', mover); nodo.removeEventListener('pointerup', soltar); nodo.removeEventListener('pointercancel', soltar); db.actualizar('suenos', it.id, { x: it.x, y: it.y, w: it.w, z: it.z }); ajustarAlto(); };
          nodo.addEventListener('pointermove', mover); nodo.addEventListener('pointerup', soltar); nodo.addEventListener('pointercancel', soltar);
        });
      });
    },
    acciones: {
      tablero: b => { est.tablero = b.dataset.v; },
      organizar: () => {
        const t = db.obtener('tableros', est.tablero);
        if (modo(t) === 'auto') {
          // Pasa a «a mano» partiendo de donde está cada tarjeta en el collage.
          const tab = document.getElementById('tablero'); const s = tab.clientWidth / ANCHO; const caja = tab.getBoundingClientRect();
          tab.querySelectorAll('.sueno').forEach((n, i) => {
            const r = n.getBoundingClientRect();
            db.actualizar('suenos', n.dataset.id, { x: Math.round((r.left - caja.left) / s), y: Math.round((r.top - caja.top) / s), w: Math.round(r.width / s), z: i + 1 });
          });
          db.actualizar('tableros', t.id, { modo: 'libre' }); est.organizar = true; return;
        }
        est.organizar = !est.organizar;
      },
      auto: () => { db.actualizar('tableros', est.tablero, { modo: 'auto' }); est.organizar = false; },
      subir: () => { document.getElementById('subir-fotos').click(); return false; },
      editar: b => { editar(b.dataset.id); return false; },
      cumplir: b => { est.volteadas.delete(b.dataset.id); cumplir(db.obtener('suenos', b.dataset.id)); return false; },
      voltear: b => { voltearNodo(b.closest('.sueno')); return false; },
      marco: b => {
        const s = db.obtener('suenos', b.dataset.id), ks = Object.keys(MARCOS), sig = ks[(ks.indexOf(marcoDe(s)) + 1) % ks.length];
        db.actualizar('suenos', s.id, { marco: sig }); est.volteadas.delete(s.id); ui.toast(`Marco: ${MARCOS[sig]}. Dale la vuelta otra vez para probar otro.`);
      },
      dia: () => { suenoDelDia(false); return false; },
      bandeja: () => { est.bandeja = !est.bandeja; if (!est.bandeja) est.stkSel = null; },
      ponerStk: b => { ponerSticker(b.dataset.v); return false; },
      descumplir: async b => { if (!(await ui.confirmar('Este sueño volverá a estar «en camino». Su fecha y su nota de cumplido se borran.', { titulo: 'Quitar «cumplido»', si: 'Quitar', peligro: false }))) return false; db.actualizar('suenos', b.dataset.id, { cumplido: false, cumplidoEn: null, notaCumplido: '' }); },
      vision: () => { momentoVision(); return false; },
      fondo: () => { fondoPantalla(); return false; },
      aMeta: b => { aMeta(db.obtener('suenos', b.dataset.id)); return false; },
      eliminar: async b => {
        const s = db.obtener('suenos', b.dataset.id);
        if (await ui.confirmar('Se quitará este sueño del tablero (la meta vinculada, si existe, se conserva).')) { await R.img.eliminar(s.imagenId); db.eliminar('suenos', s.id); }
      },
      frase: () => {
        ui.editar({
          titulo: 'Agregar frase al tablero', campos: CAMPOS(), valores: { categoria: 'Mi estilo de vida ideal' },
          guardar: v => { if (!v.frase && !v.titulo) return 'Escribe al menos una frase o un título.'; const n = items().length; db.crear('suenos', Object.assign(v, { tableroId: est.tablero, imagenId: null, x: 40 + (n * 70) % 600, y: 40 + Math.floor(n / 4) * 200, w: 280, z: n + 1 })); return true; }
        });
        return false;
      },
      nuevoTablero: async () => { const n = await ui.pedir('Nuevo tablero', { etiqueta: 'Nombre del tablero', valor: '' }); if (!n) return false; est.tablero = db.crear('tableros', { nombre: n }).id; },
      renombrar: async () => { const t = db.obtener('tableros', est.tablero); const n = await ui.pedir('Renombrar tablero', { etiqueta: 'Nombre', valor: t.nombre }); if (!n) return false; db.actualizar('tableros', t.id, { nombre: n }); },
      eliminarTablero: async () => {
        const t = db.obtener('tableros', est.tablero);
        if (!await ui.confirmar(`Se eliminará el tablero «${t.nombre}» con todas sus fotos y frases. Las metas vinculadas se conservan.`)) return false;
        for (const s of items()) { await R.img.eliminar(s.imagenId); db.eliminar('suenos', s.id); }
        db.eliminar('tableros', t.id); est.tablero = null;
      }
    },
    cambios: { cat: el => { est.cat = el.value; } },
    buscar: q => db.lista('suenos').filter(s => u.contiene(`${s.titulo} ${s.frase} ${s.descripcion}`, q)).map(s => ({ titulo: s.titulo || u.recorte(s.frase, 50) || 'Sueño', sub: s.categoria, abrir: () => { est.tablero = s.tableroId; R.app.ir('suenos'); } }))
  };
})();
