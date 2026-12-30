/* ==========================================================================
   La casita de la mascota en 3D · usa three.js (licencia MIT), guardado en
   js/vendor y cargado solo al abrir «Mi mascota».
   Cinco habitaciones: sala, cocina, baño, cuarto y jardín.
   Cuatro especies (gata, conejita, perrita, osita) con sus accesorios.
   Tocar la cabeza: cariño · barriga: risa · nariz: estornudo. Arrastrar: girar.
   Si el aparato no puede mostrar 3D, la pantalla usa el dibujo de siempre.
   ========================================================================== */
'use strict';
(function () {
  const C3 = R.casa3d = {};
  const COLORES = {
    gato: { piel: '#F7D2A2', sombra: '#E8B57E', interior: '#FFB0C4', panza: '#FFF1E0' },
    conejo: { piel: '#FFF7F1', sombra: '#F1DCD3', interior: '#FFAFC5', panza: '#FFFFFF' },
    perro: { piel: '#EDBB86', sombra: '#C98B57', interior: '#D9A06D', panza: '#FFEBD2' },
    oso: { piel: '#DCA674', sombra: '#B9824F', interior: '#F6D2AE', panza: '#F8DDBE' }
  };
  C3.CUARTOS = { sala: 'Sala', cocina: 'Cocina', bano: 'Baño', cuarto: 'Cuarto', jardin: 'Jardín' };

  let cargando = null;
  /** Carga three.js una sola vez. Devuelve una promesa. */
  C3.cargar = () => {
    if (window.THREE) return Promise.resolve();
    if (!cargando) cargando = new Promise((ok, mal) => {
      const s = document.createElement('script'); s.src = 'js/vendor/three.min.js';
      s.onload = () => ok(); s.onerror = () => { cargando = null; mal(new Error('No se pudo cargar el 3D')); };
      document.head.appendChild(s);
    });
    return cargando;
  };
  C3.puede = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };

  let inst = null;
  /** Pone la casita dentro de la caja (reutiliza la misma escena entre pantallas). */
  C3.montar = (caja, datos) => {
    if (!window.THREE) return null;
    if (!inst) inst = crear();
    inst.montar(caja); inst.actualizar(datos);
    return inst;
  };

  function crear() {
    const T = window.THREE;
    const reducir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const render = new T.WebGLRenderer({ antialias: true, alpha: false });
    render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    render.shadowMap.enabled = true; render.shadowMap.type = T.PCFSoftShadowMap;
    render.outputColorSpace = T.SRGBColorSpace; render.toneMapping = T.NeutralToneMapping; render.toneMappingExposure = 1.0;
    const lienzo = render.domElement;
    lienzo.style.touchAction = 'pan-y'; lienzo.setAttribute('role', 'img');

    const escena = new T.Scene();
    const cam = new T.PerspectiveCamera(36, 1, 0.1, 100);
    cam.position.set(0, 2.4, 7.4); cam.lookAt(0, 1.25, 0);
    const cielo = new T.HemisphereLight('#FFFFFF', '#F3D9C4', 1.8); escena.add(cielo);
    const sol = new T.DirectionalLight('#FFF1DD', 2.2);
    sol.position.set(3, 6, 4); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); sol.shadow.radius = 6; escena.add(sol);
    const contorno = new T.DirectionalLight('#FFD3DE', 0.6); contorno.position.set(0, 3, -5); escena.add(contorno);
    const relleno = new T.DirectionalLight('#E9D8F0', 0.6); relleno.position.set(-4, 3, 2); escena.add(relleno);

    const mat = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
    const pielM = (c, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.75, sheen: 0.35, sheenRoughness: 0.8, sheenColor: '#FFF4EC' }, o));
    const malla = (g, m, x = 0, y = 0, z = 0, sombra = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; return o; };
    const esfera = (r, c, o) => new T.Mesh(new T.SphereGeometry(r, 40, 30), pielM(c, o));
    const caja = (w, h, d, c, x, y, z, o) => malla(new T.BoxGeometry(w, h, d), mat(c, o), x, y, z);
    const textoSprite = (txt, color = '#7A2E3A', tam = 64) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
      g.font = `italic ${tam}px Georgia, serif`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 64);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      return new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
    };

    /* ---------- Las habitaciones ---------- */
    /** Material que se puede pintar desde «Pintar la casa» (recuerda su color de fábrica y cuánto más oscuro va). */
    function pintable(c, o = {}, ajuste = 0) { const m = mat(c, o); m.userData.def = c; m.userData.ajuste = ajuste; return m; }
    function base(paredC, pisoC, lineasC) {
      const g = new T.Group();
      const mPiso = pintable(pisoC); g.userData.pinta = { pared: [], piso: [mPiso], alfombra: [] };
      const piso = malla(new T.PlaneGeometry(14, 10), mPiso, 0, 0, 0, false); piso.rotation.x = -Math.PI / 2; g.add(piso);
      if (lineasC) for (let i = -6; i <= 6; i++) g.add(malla(new T.BoxGeometry(0.02, 0.005, 10), mat(lineasC), i * 0.9, 0.003, 0, false));
      if (paredC) { const mPared = pintable(paredC); g.userData.pinta.pared.push(mPared); g.add(malla(new T.PlaneGeometry(14, 7), mPared, 0, 3.5, -3, false)); g.add(caja(14, 0.3, 0.08, '#F5E2CC', 0, 0.15, -2.96)); }
      return g;
    }
    function ventana(g, x, y, vidrioC) {
      g.add(caja(1.9, 1.5, 0.08, '#FFFFFF', x, y, -2.95));
      const v = malla(new T.PlaneGeometry(1.65, 1.25), mat(vidrioC, { roughness: 0.3, emissive: vidrioC, emissiveIntensity: 0.3 }), x, y, -2.9, false); g.add(v);
      g.add(caja(0.06, 1.25, 0.04, '#FFFFFF', x, y, -2.88)); g.add(caja(1.65, 0.06, 0.04, '#FFFFFF', x, y, -2.88));
      return v;
    }
    function alfombra(g, c, borde) {
      const mA = pintable(c, { roughness: 1 }); g.userData.pinta.alfombra.push(mA);
      const a = malla(new T.CylinderGeometry(2.0, 2.0, 0.03, 48), mA, 0, 0.016, 0.2, false); a.scale.z = 0.62; g.add(a);
      const b = malla(new T.TorusGeometry(2.0, 0.035, 8, 64), mat(borde), 0, 0.035, 0.2, false); b.rotation.x = Math.PI / 2; b.scale.y = 0.62; g.add(b);
    }
    function plantita(g, x, z) {
      g.add(malla(new T.CylinderGeometry(0.32, 0.25, 0.5, 24), mat('#E07A8E'), x, 0.25, z));
      [[0, 0.75, 0, 0.36], [-0.2, 0.62, 0.1, 0.28], [0.22, 0.66, -0.05, 0.3]].forEach(([a, b, c, r]) => g.add(malla(new T.SphereGeometry(r, 20, 16), mat('#8EBA6C'), x + a, b, z + c)));
    }
    const cuartos = {};
    const extras = {};
    // Sala
    (() => {
      const g = base('#FCF2E8', '#F2DCBF', '#E6CBA6');
      extras.salaVidrio = ventana(g, -2.4, 3.1, '#D7E6EE');
      g.add(caja(0.9, 1.1, 0.05, '#E8C27A', 2.3, 3.2, -2.95)); g.add(malla(new T.PlaneGeometry(0.75, 0.95), mat('#F4A7B9'), 2.3, 3.2, -2.92, false));
      alfombra(g, '#EBCFF5', '#DDB8EC'); plantita(g, 1.9, -1.9);
      const cojin = malla(new T.SphereGeometry(0.55, 28, 18), mat('#F7C97C'), -1.8, 0.2, -1.5); cojin.scale.set(1.3, 0.38, 1.0); g.add(cojin);
      // Sofá pequeño
      g.add(caja(2.4, 0.55, 0.9, '#C9A0B5', 0, 0.45, -2.45)); g.add(caja(2.4, 0.8, 0.25, '#BB8FA6', 0, 0.95, -2.85));
      [-1.15, 1.15].forEach(x => g.add(caja(0.25, 0.75, 0.9, '#BB8FA6', x, 0.55, -2.45)));
      // Ovillo de estambre
      const ovillo = malla(new T.SphereGeometry(0.2, 24, 18), mat('#E07A8E', { roughness: 1 }), -1.2, 0.2, 0.9); g.add(ovillo); extras.ovillo = ovillo;
      // Cortinas, lámpara de pie, cojines en el sofá y mesita con libros
      [-3.45, -1.35].forEach(x => { const c = caja(0.42, 1.9, 0.08, '#F4B8C6', x, 3.0, -2.86); g.add(c); g.add(caja(0.46, 0.08, 0.1, '#E8C27A', x, 2.15, -2.82)); });
      g.add(malla(new T.CylinderGeometry(0.03, 0.03, 2.4, 10), mat('#5A3C46'), 1.75, 2.6, -2.86)); g.add(caja(2.5, 0.05, 0.05, '#E8C27A', -2.4, 3.95, -2.85));
      g.add(malla(new T.CylinderGeometry(0.22, 0.26, 0.06, 20), mat('#5A3C46'), -1.9, 0.03, -1.0)); g.add(malla(new T.CylinderGeometry(0.025, 0.025, 1.9, 10), mat('#5A3C46'), -1.9, 0.98, -1.0));
      const pantalla = malla(new T.CylinderGeometry(0.22, 0.38, 0.42, 24, 1, true), mat('#FFF1DA', { emissive: '#FFD9A0', emissiveIntensity: 0.5, side: T.DoubleSide }), -1.9, 2.0, -1.0); g.add(pantalla);
      [[-0.65, '#F7C97C'], [0.0, '#F4A7B9'], [0.65, '#B9D7C2']].forEach(([x, c]) => { const k = malla(new T.SphereGeometry(0.28, 20, 14), pielM(c), x, 0.92, -2.55); k.scale.set(1, 0.85, 0.45); g.add(k); });
      g.add(malla(new T.CylinderGeometry(0.38, 0.38, 0.06, 28), mat('#E6C9A8'), 1.65, 0.62, -0.9)); g.add(malla(new T.CylinderGeometry(0.05, 0.05, 0.6, 10), mat('#C9A882'), 1.65, 0.31, -0.9));
      [['#7A9CC6', 0.1], ['#E07A8E', 0.17], ['#8EBA6C', 0.24]].forEach(([c, y]) => g.add(caja(0.4, 0.07, 0.28, c, 1.62, 0.62 + y - 0.04, -0.9)));
      const taza = malla(new T.CylinderGeometry(0.07, 0.06, 0.12, 16), mat('#FFFFFF'), 1.78, 0.92, -0.78); g.add(taza);
      // Repisa con marquitos
      g.add(caja(1.4, 0.06, 0.25, '#E6CBA6', 0.2, 2.55, -2.88)); [[-0.2, '#B9D7C2'], [0.35, '#F7C97C']].forEach(([x, c]) => { g.add(caja(0.32, 0.4, 0.04, '#FFFFFF', x, 2.8, -2.82)); g.add(caja(0.24, 0.3, 0.02, c, x, 2.8, -2.79)); });
      cuartos.sala = g;
    })();
    // Cocina
    (() => {
      const g = base('#EAF3EC', '#F4E6D2', null);
      const azul = pintable('#DDEDE2', {}, -0.06), blanco = mat('#F7FBF7'); g.userData.pinta.pared.push(azul);
      for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) g.add(malla(new T.PlaneGeometry(0.56, 0.56), ((i + j) % 2) ? blanco : azul, -3.3 + i * 0.6, 1.5 + j * 0.6, -2.98, false));
      g.add(caja(3.6, 1.2, 0.9, '#F3E3CF', 1.6, 0.6, -2.5)); g.add(caja(3.7, 0.08, 1.0, '#C9A882', 1.6, 1.24, -2.5));
      [0.4, 1.6, 2.8].forEach(x => g.add(caja(1.0, 0.7, 0.02, '#EAD5BA', x, 0.62, -2.04)));
      g.add(caja(1.1, 2.6, 0.9, '#FFFFFF', -2.6, 1.3, -2.5)); g.add(caja(0.06, 0.6, 0.06, '#C9C1B6', -2.2, 1.7, -2.03));
      g.add(malla(new T.CylinderGeometry(0.18, 0.16, 0.3, 20), mat('#E07A8E'), 1.0, 1.43, -2.5));
      g.add(malla(new T.SphereGeometry(0.16, 20, 16), mat('#F2B84B'), 1.6, 1.44, -2.5)); g.add(malla(new T.SphereGeometry(0.14, 20, 16), mat('#9BC46F'), 1.85, 1.42, -2.4));
      // Platitos
      const plato = (x, c) => { const p = malla(new T.CylinderGeometry(0.34, 0.26, 0.16, 28), mat(c), x, 0.08, 1.0); g.add(p); return p; };
      plato(-0.95, '#E07A8E'); plato(0.95, '#9AC3DE');
      const comida = new T.Group(); for (let i = 0; i < 10; i++) comida.add(malla(new T.SphereGeometry(0.06, 10, 8), mat('#C98B57'), -0.95 + (Math.random() - 0.5) * 0.36, 0.17, 1.0 + (Math.random() - 0.5) * 0.36)); comida.visible = false; g.add(comida); extras.comida = comida;
      const agua = malla(new T.CylinderGeometry(0.27, 0.27, 0.02, 28), mat('#BFE3F5', { roughness: 0.1, transparent: true, opacity: 0.85 }), 0.95, 0.155, 1.0, false); g.add(agua); extras.agua = agua;
      // Repisas con frascos, reloj, mesita con mantel y tetera
      [[-0.6, 3.3], [-0.6, 2.7]].forEach(([x, y]) => g.add(caja(2.0, 0.06, 0.3, '#E6CBA6', x, y, -2.85)));
      [[-1.4, 3.3, '#F4A7B9'], [-1.0, 3.3, '#F7CF4A'], [-0.6, 3.3, '#B9D7C2'], [-0.15, 3.3, '#F2B84B'], [-1.2, 2.7, '#D9B8EE'], [-0.7, 2.7, '#9AC3DE'], [-0.2, 2.7, '#F4A7B9']].forEach(([x, y, c]) => {
        g.add(malla(new T.CylinderGeometry(0.11, 0.11, 0.28, 16), mat(c, { transparent: true, opacity: 0.85, roughness: 0.3 }), x, y + 0.17, -2.82)); g.add(malla(new T.CylinderGeometry(0.115, 0.115, 0.05, 16), mat('#FFFFFF'), x, y + 0.33, -2.82)); });
      const reloj = malla(new T.CylinderGeometry(0.32, 0.32, 0.05, 32), mat('#FFFFFF'), 1.6, 3.4, -2.92); reloj.rotation.x = Math.PI / 2; g.add(reloj);
      const aro = malla(new T.TorusGeometry(0.32, 0.04, 10, 32), mat('#E07A8E'), 1.6, 3.4, -2.9); g.add(aro); g.add(caja(0.03, 0.22, 0.02, '#4A3A3F', 1.6, 3.48, -2.88)); const aguja = caja(0.16, 0.03, 0.02, '#4A3A3F', 1.67, 3.4, -2.88); g.add(aguja);
      g.add(malla(new T.CylinderGeometry(0.6, 0.6, 0.06, 32), mat('#FFFFFF'), 1.75, 0.85, 0.2)); const mantel = malla(new T.CylinderGeometry(0.68, 0.72, 0.18, 32, 1, true), mat('#F4B8C6', { side: T.DoubleSide }), 1.75, 0.74, 0.2); g.add(mantel);
      g.add(malla(new T.CylinderGeometry(0.06, 0.06, 0.8, 10), mat('#C9A882'), 1.75, 0.4, 0.2));
      const tetera = malla(new T.SphereGeometry(0.17, 20, 16), mat('#9AC3DE'), 1.7, 1.02, 0.2); tetera.scale.y = 0.85; g.add(tetera); g.add(malla(new T.SphereGeometry(0.04, 10, 8), mat('#FFFFFF'), 1.7, 1.18, 0.2));
      const pico = malla(new T.CylinderGeometry(0.025, 0.04, 0.16, 10), mat('#9AC3DE'), 1.88, 1.04, 0.2); pico.rotation.z = -0.9; g.add(pico);
      const mT = pintable('#F3E0C2', { roughness: 1 }); g.userData.pinta.alfombra.push(mT);
      const tapete = malla(new T.CylinderGeometry(1.2, 1.2, 0.03, 40), mT, 0, 0.016, 0.55, false); tapete.scale.z = 0.55; g.add(tapete);
      cuartos.cocina = g;
    })();
    // Baño
    (() => {
      const g = base('#E6F1F7', '#F2EEE8', null);
      const azulejo = pintable('#D6E8F2', {}, -0.06); g.userData.pinta.pared.push(azulejo);
      for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) g.add(malla(new T.PlaneGeometry(0.56, 0.56), azulejo, -3.3 + i * 0.6, 0.4 + j * 0.6, -2.98, false));
      const tina = malla(new T.CylinderGeometry(1.1, 0.95, 0.8, 40, 1, true), mat('#FFFFFF', { side: T.DoubleSide, roughness: 0.4 }), 2.3, 0.4, -1.7); tina.scale.z = 0.6; g.add(tina);
      const espuma = malla(new T.CylinderGeometry(1.05, 1.05, 0.05, 40), mat('#FFFFFF', { roughness: 1 }), 2.3, 0.72, -1.7, false); espuma.scale.z = 0.6; g.add(espuma);
      [[1.8, -1.6], [2.4, -1.9], [2.8, -1.5], [2.1, -1.4]].forEach(([x, z]) => g.add(malla(new T.SphereGeometry(0.16, 16, 12), mat('#FFFFFF', { roughness: 1 }), x, 0.8, z)));
      const pato = new T.Group(); pato.add(malla(new T.SphereGeometry(0.16, 20, 16), mat('#F7CF4A'))); pato.add(malla(new T.SphereGeometry(0.1, 20, 16), mat('#F7CF4A'), 0.1, 0.14, 0));
      const pico = malla(new T.ConeGeometry(0.04, 0.1, 12), mat('#F08A3C'), 0.22, 0.13, 0); pico.rotation.z = -Math.PI / 2; pato.add(pico); pato.position.set(2.0, 0.88, -1.6); g.add(pato);
      g.add(caja(0.08, 1.4, 0.08, '#D9CBB8', -2.4, 2.2, -2.9)); const toalla = caja(0.9, 1.2, 0.05, '#F4A7B9', -2.4, 2.0, -2.85); g.add(toalla);
      const mT = pintable('#CFE7D6', { roughness: 1 }); g.userData.pinta.alfombra.push(mT);
      const tapete = malla(new T.CylinderGeometry(1.4, 1.4, 0.03, 40), mT, 0, 0.016, 0.3, false); tapete.scale.z = 0.6; g.add(tapete);
      // Lavamanos con espejo, vaso con cepillos, jabón y plantita
      g.add(caja(1.1, 0.9, 0.6, '#FFFFFF', -1.3, 0.45, -2.6)); const lava = malla(new T.CylinderGeometry(0.4, 0.32, 0.14, 28), mat('#F2F6F8', { roughness: 0.3 }), -1.3, 0.97, -2.55); g.add(lava);
      g.add(malla(new T.CylinderGeometry(0.03, 0.03, 0.25, 10), mat('#C9C1B6', { metalness: 0.6, roughness: 0.3 }), -1.3, 1.14, -2.8));
      const espejo = malla(new T.CircleGeometry(0.55, 40), mat('#DCEEF6', { roughness: 0.05, metalness: 0.3, emissive: '#DCEEF6', emissiveIntensity: 0.25 }), -1.3, 2.25, -2.94, false); g.add(espejo);
      const marco = malla(new T.TorusGeometry(0.55, 0.05, 12, 48), mat('#E8C27A'), -1.3, 2.25, -2.92); g.add(marco);
      g.add(malla(new T.CylinderGeometry(0.08, 0.07, 0.2, 16), mat('#F4A7B9'), -1.7, 1.0, -2.55));
      [['#9AC3DE', -0.05], ['#F7CF4A', 0.05]].forEach(([c, dx]) => { const cp = caja(0.025, 0.3, 0.025, c, -1.7 + dx, 1.17, -2.55); cp.rotation.z = dx * 3; g.add(cp); });
      const jabon = caja(0.16, 0.07, 0.1, '#D9B8EE', -0.9, 0.94, -2.5); g.add(jabon);
      g.add(malla(new T.CylinderGeometry(0.16, 0.13, 0.26, 16), mat('#FFFFFF'), 0.9, 0.13, -2.5)); g.add(malla(new T.SphereGeometry(0.2, 16, 12), mat('#8EBA6C'), 0.9, 0.42, -2.5));
      [0, 1, 2].forEach(i => g.add(malla(new T.TorusGeometry(0.06 + i * 0.01, 0.015, 8, 20), mat('#FFFFFF', { transparent: true, opacity: 0.7 }), -0.8 + i * 0.5, 2.9 + (i % 2) * 0.3, -2.9)));
      cuartos.bano = g;
    })();
    // Cuarto
    (() => {
      const g = base('#ECE3F4', '#EAD8C8', '#DCC6B2');
      extras.cuartoVidrio = ventana(g, -2.4, 3.1, '#3E3260');
      g.add(malla(new T.SphereGeometry(0.22, 24, 16), mat('#F3E6CF', { emissive: '#F3E6CF', emissiveIntensity: 0.6 }), -2.1, 3.35, -2.86, false));
      [[1.2, 3.8], [2.0, 3.3], [2.8, 4.0], [1.6, 2.7], [3.0, 2.9]].forEach(([x, y]) => { const e = textoSprite('✦', '#C9A96E', 70); e.position.set(x, y, -2.9); e.scale.set(0.35, 0.35, 1); g.add(e); });
      const cama = malla(new T.TorusGeometry(1.0, 0.32, 20, 48), pielM('#C8B0D8'), 0, 0.3, 0.1); cama.rotation.x = Math.PI / 2; cama.scale.set(1, 0.8, 1); g.add(cama);
      const colchon = malla(new T.CylinderGeometry(0.95, 0.95, 0.2, 40), pielM('#F3E9F7'), 0, 0.12, 0.1, false); colchon.scale.z = 0.8; g.add(colchon);
      g.add(caja(0.8, 0.9, 0.7, '#E6D3BE', 2.4, 0.45, -2.2));
      const lampara = malla(new T.ConeGeometry(0.35, 0.45, 24, 1, true), mat('#FFE9C7', { emissive: '#FFD9A0', emissiveIntensity: 0.6, side: T.DoubleSide }), 2.4, 1.45, -2.2); g.add(lampara); extras.lampara = lampara;
      g.add(malla(new T.CylinderGeometry(0.03, 0.03, 0.45, 8), mat('#C9A96E'), 2.4, 1.05, -2.2));
      // Cobija, almohada, móvil de estrellas, alfombra redonda y libros
      const cobija = malla(new T.CylinderGeometry(0.98, 0.98, 0.06, 40, 1, false, 0, Math.PI), pielM('#F4B8C6'), 0, 0.36, 0.3, false); cobija.scale.z = 0.8; cobija.rotation.y = Math.PI / 2; g.add(cobija);
      const almohada = malla(new T.SphereGeometry(0.32, 20, 14), pielM('#FFFFFF'), 0, 0.32, -0.45); almohada.scale.set(1.3, 0.45, 0.7); g.add(almohada);
      const movil = new T.Group(); movil.position.set(0, 3.9, 0.1); g.add(movil); extras.movil = movil;
      movil.add(malla(new T.TorusGeometry(0.55, 0.02, 8, 40), mat('#E8C27A'), 0, 0, 0)); movil.children[0].rotation.x = Math.PI / 2;
      movil.add(malla(new T.CylinderGeometry(0.01, 0.01, 0.8, 6), mat('#C9A96E'), 0, 0.4, 0));
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, x = Math.cos(a) * 0.55, z = Math.sin(a) * 0.55, l = 0.35 + (i % 2) * 0.2;
        movil.add(malla(new T.CylinderGeometry(0.006, 0.006, l, 6), mat('#C9A96E'), x, -l / 2, z));
        const e = i % 2 ? malla(new T.SphereGeometry(0.08, 14, 10), mat('#F3E6CF', { emissive: '#F3E6CF', emissiveIntensity: 0.4 }), x, -l - 0.06, z) : textoSprite('★', '#E8C27A', 90); if (!(i % 2)) { e.position.set(x, -l - 0.08, z); e.scale.set(0.3, 0.3, 1); } movil.add(e); }
      const mA = pintable('#DCC7EE', { roughness: 1 }); g.userData.pinta.alfombra.push(mA);
      const alfo = malla(new T.CylinderGeometry(1.7, 1.7, 0.02, 48), mA, 0, 0.012, 0.3, false); alfo.scale.z = 0.6; g.add(alfo);
      [['#7A9CC6', 0], ['#F4A7B9', 0.08], ['#8EBA6C', 0.16]].forEach(([c, y]) => g.add(caja(0.42, 0.07, 0.3, c, 2.4, 0.94 + y, -2.0)));
      const zapatitos = [-0.12, 0.12].map(dx => { const z = malla(new T.SphereGeometry(0.12, 14, 10), pielM('#F4A7B9'), 1.4 + dx, 0.06, 0.9); z.scale.set(0.7, 0.5, 1.2); g.add(z); return z; });
      cuartos.cuarto = g;
    })();
    // Jardín
    (() => {
      const g = base(null, '#A9CF8A', null);
      const arbol = (x, z, s) => { g.add(malla(new T.CylinderGeometry(0.15 * s, 0.2 * s, 1.4 * s, 12), mat('#A57A55'), x, 0.7 * s, z)); [[0, 1.8, 0, 0.8], [-0.4, 1.5, 0.1, 0.55], [0.45, 1.55, -0.1, 0.6]].forEach(([a, b, c, r]) => g.add(malla(new T.SphereGeometry(r * s, 24, 18), mat('#7FB466'), x + a * s, b * s, z + c * s))); };
      arbol(-3.0, -2.6, 1.2); arbol(3.2, -2.2, 1.0); arbol(1.4, -3.6, 1.3);
      for (let i = -6; i <= 6; i++) { g.add(caja(0.12, 0.8, 0.06, '#FFFFFF', i * 0.55, 0.4, -3.3)); }
      g.add(caja(7.2, 0.08, 0.05, '#FFFFFF', 0, 0.62, -3.28)); g.add(caja(7.2, 0.08, 0.05, '#FFFFFF', 0, 0.3, -3.28));
      for (let i = 0; i < 22; i++) { const x = (Math.random() - 0.5) * 7, z = -2.6 + Math.random() * 3.6; if (Math.abs(x) < 1.2 && z > -0.8) continue; g.add(malla(new T.SphereGeometry(0.07, 12, 10), mat(['#F4A7B9', '#FFFFFF', '#D9B8EE', '#F7CF4A'][i % 4]), x, 0.12, z)); }
      const pelota = new T.Group(); pelota.add(malla(new T.SphereGeometry(0.22, 28, 20), mat('#F584A2'))); const franja = malla(new T.TorusGeometry(0.22, 0.03, 8, 32), mat('#FFFFFF')); pelota.add(franja);
      pelota.position.set(-1.4, 0.22, 0.9); g.add(pelota); extras.pelota = pelota;
      const mariposas = []; for (let i = 0; i < 3; i++) { const m = new T.Group(); [-1, 1].forEach(s => { const a = malla(new T.CircleGeometry(0.09, 16), mat(['#F4A7B9', '#D9B8EE', '#F7CF4A'][i], { side: T.DoubleSide }), 0.06 * s, 0, 0, false); a.userData.s = s; m.add(a); }); m.userData.f = i * 2; g.add(m); mariposas.push(m); }
      extras.mariposas = mariposas;
      // Caminito de piedras, columpio, nubes, sol y casita de pájaros
      [[0.3, 1.6], [-0.2, 2.1], [0.4, 2.6], [-0.4, -1.0], [0.1, -1.6], [-0.3, -2.2]].forEach(([x, z], i) => { const p = malla(new T.CylinderGeometry(0.24 + (i % 2) * 0.05, 0.26, 0.05, 14), mat('#E3DED4'), x, 0.025, z, false); g.add(p); });
      const col = new T.Group(); col.position.set(2.0, 0, -1.2); g.add(col);
      [-0.55, 0.55].forEach(x => { const pa = malla(new T.CylinderGeometry(0.05, 0.05, 2.1, 10), mat('#C9A882'), x, 1.0, 0); pa.rotation.z = x > 0 ? -0.1 : 0.1; col.add(pa); });
      col.add(malla(new T.CylinderGeometry(0.05, 0.05, 1.3, 10), mat('#C9A882'), 0, 2.05, 0)); col.children[2].rotation.z = Math.PI / 2;
      const asiento = new T.Group(); asiento.position.set(0, 2.0, 0); col.add(asiento); extras.columpio = asiento;
      [-0.28, 0.28].forEach(x => asiento.add(malla(new T.CylinderGeometry(0.01, 0.01, 1.4, 6), mat('#8A7A6A'), x, -0.7, 0)));
      asiento.add(caja(0.7, 0.06, 0.28, '#F4A7B9', 0, -1.4, 0));
      const nube = (x, y, z, s) => { const n = new T.Group(); [[0, 0, 0.5], [0.45, -0.05, 0.38], [-0.45, -0.05, 0.38], [0.2, 0.25, 0.36]].forEach(([a, b, r]) => n.add(malla(new T.SphereGeometry(r, 18, 14), mat('#FFFFFF', { roughness: 1 }), a, b, 0, false))); n.position.set(x, y, z); n.scale.setScalar(s); g.add(n); return n; };
      extras.nubes = [nube(-2.2, 4.4, -4, 0.9), nube(1.8, 5.0, -5, 1.1), nube(0.2, 5.6, -6, 0.8)];
      g.add(malla(new T.SphereGeometry(0.55, 24, 18), mat('#FFE6A6', { emissive: '#FFD970', emissiveIntensity: 0.7 }), 2.6, 5.2, -6, false));
      const cp = new T.Group(); cp.position.set(-2.1, 1.7, -2.2); g.add(cp); cp.add(caja(0.4, 0.4, 0.4, '#F4B8C6', 0, 0, 0)); const tec = malla(new T.ConeGeometry(0.36, 0.3, 4), mat('#B0485E'), 0, 0.35, 0); tec.rotation.y = Math.PI / 4; cp.add(tec);
      const hueco = malla(new T.CircleGeometry(0.07, 16), mat('#4A3A3F'), 0, 0.02, 0.205, false); cp.add(hueco); cp.add(malla(new T.CylinderGeometry(0.04, 0.04, 1.6, 8), mat('#A57A55'), 0, -0.98, 0));
      [[-1.6, 0.6], [1.5, 0.9], [-0.9, -1.3]].forEach(([x, z]) => { g.add(malla(new T.CylinderGeometry(0.012, 0.012, 0.35, 6), mat('#6E9B57'), x, 0.17, z)); g.add(malla(new T.SphereGeometry(0.09, 12, 10), mat('#F4A7B9'), x, 0.38, z)); g.add(malla(new T.SphereGeometry(0.035, 8, 6), mat('#F7CF4A'), x, 0.38, z + 0.07)); });
      cuartos.jardin = g;
    })();
    Object.values(cuartos).forEach(g => { g.visible = false; escena.add(g); });
    const FONDO = { sala: '#FCF2E8', cocina: '#EAF3EC', bano: '#E6F1F7', cuarto: '#ECE3F4', jardin: '#CFE6F2' };
    // Escenarios desbloqueados: cambian lo que se ve por la ventana de la sala
    const VISTA = { habitacion: ['#D7E6EE', 1], jardin: ['#BFE0B0', 1], cafe: ['#F2D9B8', 1], playa: ['#A9D6E8', 1], noche: ['#2E2350', 0.65] };

    /* ---------- La mascota ---------- */
    let pet = null, partes = {}, firma = '';
    function armar(d) {
      if (pet) { escena.remove(pet); pet.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.map) o.material.dispose(); }); }
      const k = d.especie, sp = COLORES[k] || COLORES.gato, grande = k === 'perro' || k === 'oso';
      const b = (r, c, o) => { const m = esfera(r, c, o); m.castShadow = true; return m; };
      pet = new T.Group(); partes = { especie: k };
      const cuerpo = new T.Group(); pet.add(cuerpo); partes.cuerpo = cuerpo;
      const tronco = b(0.64, sp.piel); tronco.scale.set(1, 0.95, 0.92); tronco.position.y = 0.66; tronco.name = 'barriga'; cuerpo.add(tronco);
      const panza = b(0.42, sp.panza); panza.scale.set(1, 1.05, 0.55); panza.position.set(0, 0.62, 0.42); panza.name = 'barriga'; cuerpo.add(panza);
      [[-0.3, 0.14, 0.38], [0.3, 0.14, 0.38], [-0.36, 0.14, -0.22], [0.36, 0.14, -0.22]].forEach(([x, y, z], i) => {
        const p = b(0.19, sp.piel); p.scale.set(1, 0.7, 1.25); p.position.set(x, y, z); cuerpo.add(p);
        if (i < 2) {
          const a = b(0.075, '#FFA3BC'); a.scale.set(1, 0.75, 0.4); a.position.set(x, 0.12, z + 0.225); cuerpo.add(a);
          [-0.07, 0, 0.07].forEach(dx => { const t = b(0.03, '#FFA3BC'); t.scale.z = 0.5; t.position.set(x + dx, 0.2, z + 0.2); cuerpo.add(t); });
        }
      });
      const brazoI = new T.Group(); brazoI.position.set(-0.46, 0.92, 0.34); const bi = b(0.15, sp.piel); bi.scale.set(0.9, 1.4, 0.9); bi.position.y = -0.2; brazoI.add(bi); cuerpo.add(brazoI);
      const brazoD = new T.Group(); brazoD.position.set(0.46, 0.92, 0.34); const bd = b(0.15, sp.piel); bd.scale.set(0.9, 1.4, 0.9); bd.position.y = -0.2; brazoD.add(bd); cuerpo.add(brazoD);
      partes.brazos = [brazoI, brazoD];
      const cabeza = new T.Group(); cabeza.position.set(0, 1.66, 0.06); cabeza.scale.setScalar(1.22); cuerpo.add(cabeza); partes.cabeza = cabeza;
      const craneo = b(0.72, sp.piel); craneo.scale.set(1.08, 0.96, 0.98); craneo.name = 'cabeza'; cabeza.add(craneo);
      const hocico = b(grande ? 0.3 : 0.22, grande ? sp.panza : sp.piel); hocico.scale.set(1.25, 0.85, 0.8); hocico.position.set(0, -0.2, 0.62); hocico.name = 'cabeza'; cabeza.add(hocico);
      const nariz = b(grande ? 0.1 : 0.065, grande ? '#34332F' : '#E49AA8'); nariz.scale.set(1.3, 0.9, 0.9); nariz.position.set(0, -0.12, 0.84); nariz.name = 'nariz'; cabeza.add(nariz);
      const ojos = [];
      [-0.28, 0.28].forEach(x => {
        const g = new T.Group(); g.position.set(x, 0.0, 0.6);
        const o = b(0.15, '#2B2228', { roughness: 0.3, sheen: 0 }); o.scale.set(1, 1.18, 0.6); g.add(o);
        const iris = b(0.09, '#5A3C46', { sheen: 0 }); iris.scale.set(1, 1.1, 0.4); iris.position.set(0, -0.05, 0.05); g.add(iris);
        const br = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), mat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.7 })); br.position.set(0.045, 0.065, 0.075); g.add(br);
        const br2 = new T.Mesh(new T.SphereGeometry(0.024, 12, 8), mat('#FFFFFF', { emissive: '#FFFFFF', emissiveIntensity: 0.7 })); br2.position.set(-0.045, -0.06, 0.085); g.add(br2);
        cabeza.add(g); ojos.push(g);
      });
      partes.ojos = ojos;
      [-0.46, 0.46].forEach(x => { const m = b(0.13, '#FF9DB4', { transparent: true, opacity: 0.8, roughness: 1, sheen: 0 }); m.scale.set(1.25, 0.72, 0.4); m.position.set(x, -0.15, 0.52); cabeza.add(m); });
      const boca = new T.Group(); boca.position.set(0, grande ? -0.3 : -0.27, grande ? 0.85 : 0.79);
      [-0.042, 0.042].forEach(x => { const a = new T.Mesh(new T.TorusGeometry(0.042, 0.014, 8, 20, Math.PI), mat('#4A3A3F')); a.rotation.z = Math.PI; a.position.x = x; boca.add(a); });
      const lengua = b(0.035, '#F08FA2'); lengua.scale.set(1, 0.7, 0.5); lengua.position.set(0, -0.045, -0.005); boca.add(lengua);
      cabeza.add(boca); partes.boca = boca;
      const orejas = [];
      if (k === 'gato') {
        [-1, 1].forEach(s => {
          const g = new T.Group(); g.position.set(0.42 * s, 0.52, 0); g.rotation.z = -0.32 * s;
          g.add(new T.Mesh(new T.ConeGeometry(0.24, 0.48, 24), pielM(sp.piel)));
          const int = new T.Mesh(new T.ConeGeometry(0.14, 0.32, 24), pielM(sp.interior)); int.position.set(0, -0.04, 0.09); g.add(int);
          cabeza.add(g); orejas.push(g);
        });
        [-1, 1].forEach(s => [0.02, -0.06].forEach(dy => { const w = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.45, 6), mat('#A79B8C')); w.rotation.z = Math.PI / 2 + dy * 2 * s; w.position.set(0.42 * s, -0.16 + dy, 0.7); cabeza.add(w); }));
      } else if (k === 'conejo') {
        [-1, 1].forEach(s => {
          const g = new T.Group(); g.position.set(0.24 * s, 0.58, -0.05); g.rotation.z = -0.12 * s;
          const e = new T.Mesh(new T.CapsuleGeometry(0.15, 0.7, 8, 20), pielM(sp.piel)); e.position.y = 0.42; e.scale.z = 0.6; e.castShadow = true; g.add(e);
          const i = new T.Mesh(new T.CapsuleGeometry(0.08, 0.55, 8, 16), pielM(sp.interior)); i.position.set(0, 0.42, 0.06); i.scale.z = 0.4; g.add(i);
          cabeza.add(g); orejas.push(g);
        });
      } else if (k === 'perro') {
        [-1, 1].forEach(s => { const g = new T.Group(); g.position.set(0.62 * s, 0.22, -0.02); g.rotation.z = 0.25 * s; const e = b(0.26, sp.sombra); e.scale.set(0.55, 1.25, 0.5); e.position.y = -0.24; g.add(e); cabeza.add(g); orejas.push(g); });
        const mancha = b(0.2, sp.sombra); mancha.scale.set(1, 0.8, 0.3); mancha.position.set(0.3, 0.12, 0.56); cabeza.add(mancha);
      } else {
        [-1, 1].forEach(s => { const g = new T.Group(); g.position.set(0.5 * s, 0.5, -0.05); const e = b(0.22, sp.piel); e.scale.z = 0.6; g.add(e); const i = b(0.12, sp.interior); i.scale.z = 0.4; i.position.z = 0.08; g.add(i); cabeza.add(g); orejas.push(g); });
      }
      partes.orejas = orejas;
      const cola = new T.Group(); cola.position.set(0, 0.48, -0.6); cuerpo.add(cola); partes.cola = cola;
      if (k === 'gato') { const cv = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.25, 0.25, -0.3), new T.Vector3(0.45, 0.8, -0.35), new T.Vector3(0.3, 1.15, -0.2)]); const t = new T.Mesh(new T.TubeGeometry(cv, 32, 0.09, 12), pielM(sp.piel)); t.castShadow = true; cola.add(t); const pu = b(0.09, sp.piel); pu.position.set(0.3, 1.15, -0.2); cola.add(pu); }
      else if (k === 'conejo') cola.add(b(0.2, '#FFFFFF'));
      else if (k === 'perro') { const c = new T.Mesh(new T.CapsuleGeometry(0.08, 0.4, 8, 12), pielM(sp.piel)); c.rotation.x = -0.9; c.position.set(0, 0.2, -0.12); c.castShadow = true; cola.add(c); }
      else cola.add(b(0.14, sp.piel));
      const ropa = d.ropa || {}; ['cabeza', 'cara', 'cuello', 'ropa'].forEach(k => { if (ropa[k] && ropa[k] !== 'ninguno') prenda(ropa[k], cabeza, cuerpo, sp); });
      pet.scale.setScalar(d.escala || 1);
      escena.add(pet);
    }
    function prenda(a, cabeza, cuerpo, sp) {
      const tela = (c, o) => pielM(c, Object.assign({ sheen: 0.6, roughness: 0.85 }, o || {}));
      const pos = (o, x, y, z) => { o.position.set(x, y, z); return o; };
      const nombrar = (o, n) => { o.traverse(x => { if (x.isMesh) { x.name = n; x.castShadow = true; } }); return o; };
      if (a === 'paja') {
        const g = new T.Group(); g.position.set(0, 0.6, 0.02); g.rotation.z = 0.12; g.rotation.x = -0.08;
        g.add(new T.Mesh(new T.CylinderGeometry(0.82, 0.82, 0.03, 40), tela('#EED49A')));
        g.add(pos(new T.Mesh(new T.CylinderGeometry(0.4, 0.44, 0.3, 32), tela('#EED49A')), 0, 0.15, 0));
        g.add(pos(new T.Mesh(new T.CylinderGeometry(0.445, 0.445, 0.08, 32, 1, true), tela('#F584A2')), 0, 0.05, 0));
        const f = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), mat('#FFFFFF')); f.position.set(0.38, 0.08, 0.2); g.add(f);
        cabeza.add(nombrar(g, 'cabeza'));
      } else if (a === 'gorro') {
        const g = new T.Group(); g.position.set(0, 0.12, 0);
        const c = new T.Mesh(new T.SphereGeometry(0.76, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), tela('#B9D7C2')); c.scale.set(1.08, 1, 1); g.add(c);
        const bo = new T.Mesh(new T.TorusGeometry(0.72, 0.09, 12, 40), tela('#F7F3EE')); bo.rotation.x = Math.PI / 2; bo.scale.set(1.08, 1, 1); bo.position.y = 0.38; g.add(bo);
        const po = new T.Mesh(new T.SphereGeometry(0.16, 18, 14), tela('#F7F3EE')); po.position.y = 0.92; g.add(po);
        cabeza.add(nombrar(g, 'cabeza'));
      } else if (a === 'diadema') {
        const g = new T.Group(); g.position.set(0, 0.06, 0.08);
        const ar = new T.Mesh(new T.TorusGeometry(0.76, 0.035, 10, 40, Math.PI), mat('#F584A2')); g.add(ar);
        for (let i = 0; i < 9; i++) { const ang = Math.PI * (0.12 + 0.76 * i / 8); const p = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), mat('#FFFDF8', { roughness: 0.25 })); p.position.set(Math.cos(ang) * 0.76, Math.sin(ang) * 0.76, 0.04); g.add(p); }
        cabeza.add(nombrar(g, 'cabeza'));
      } else if (a === 'antifaz') {
        const g = new T.Group(); g.position.set(0, 0.36, 0.56); g.rotation.x = -0.35;
        [-0.24, 0.24].forEach(x => { const o = new T.Mesh(new T.SphereGeometry(0.2, 20, 14), tela('#D9B8EE')); o.scale.set(1.1, 0.7, 0.3); o.position.x = x; g.add(o); });
        const ce = new T.Mesh(new T.BoxGeometry(0.2, 0.08, 0.06), tela('#D9B8EE')); g.add(ce);
        cabeza.add(nombrar(g, 'cabeza'));
      } else if (a === 'corazones') {
        const g = new T.Group(); g.position.set(0, 0.02, 0.74);
        [-0.28, 0.28].forEach(x => { const h = corazon(); h.material = mat('#E56A8C', { transparent: true, opacity: 0.85, roughness: 0.2 }); h.scale.set(1.25, 1.25, 1); h.position.set(x, 0.0, 0); g.add(h); });
        const pu = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.16, 8), mat('#B0485E')); pu.rotation.z = Math.PI / 2; pu.position.set(0, 0.02, 0.02); g.add(pu);
        cabeza.add(nombrar(g, 'cabeza'));
      } else if (a === 'cascabel') {
        const t = new T.Mesh(new T.TorusGeometry(0.46, 0.05, 12, 40), tela('#E56A8C')); t.rotation.x = Math.PI / 2; t.position.set(0, 1.2, 0.04); cuerpo.add(t);
        const b = new T.Mesh(new T.SphereGeometry(0.1, 18, 14), mat('#E8C27A', { metalness: 0.5, roughness: 0.3 })); b.position.set(0, 1.08, 0.5); cuerpo.add(b);
        const ra = new T.Mesh(new T.BoxGeometry(0.1, 0.015, 0.02), mat('#8A6A3A')); ra.position.set(0, 1.06, 0.6); cuerpo.add(ra);
      } else if (a === 'panuelo') {
        const t = new T.Mesh(new T.TorusGeometry(0.47, 0.05, 12, 40), tela('#9AC3DE')); t.rotation.x = Math.PI / 2; t.position.set(0, 1.2, 0.04); cuerpo.add(t);
        const f = new T.Shape(); f.moveTo(-0.3, 0); f.lineTo(0.3, 0); f.lineTo(0, -0.38); f.lineTo(-0.3, 0);
        const tri = new T.Mesh(new T.ExtrudeGeometry(f, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), tela('#9AC3DE')); tri.position.set(0, 1.2, 0.46); tri.rotation.x = -0.35; cuerpo.add(tri);
        [[-0.1, -0.08], [0.1, -0.1], [0, -0.22]].forEach(([x, y]) => { const d = new T.Mesh(new T.SphereGeometry(0.025, 8, 6), mat('#FFFFFF')); d.position.set(x, 1.2 + y, 0.53 - y * 0.35); cuerpo.add(d); });
      } else if (a === 'perlas') {
        for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2; const pe = new T.Mesh(new T.SphereGeometry(0.055, 14, 10), mat('#FFFDF8', { roughness: 0.2, metalness: 0.1 })); pe.position.set(Math.cos(ang) * 0.47, 1.17 - (Math.sin(ang) > 0 ? Math.sin(ang) * 0.06 : 0), Math.sin(ang) * 0.47 + 0.04); cuerpo.add(pe); }
      } else if (a === 'vestido' || a === 'sueter' || a === 'pijama') {
        const color = { vestido: '#F4B8C6', sueter: '#C8B0D8', pijama: '#BFDDF0' }[a];
        const top = new T.Mesh(new T.SphereGeometry(0.665, 36, 26), tela(color)); top.scale.set(1, 0.95, 1.0); top.position.y = 0.66; top.name = 'barriga'; cuerpo.add(top);
        if (a === 'vestido') { const fa = new T.Mesh(new T.CylinderGeometry(0.62, 0.86, 0.5, 40, 1, true), tela(color, { side: T.DoubleSide })); fa.position.y = 0.33; fa.name = 'barriga'; cuerpo.add(fa);
          const lz = new T.Mesh(new T.TorusGeometry(0.62, 0.035, 8, 40), tela('#F584A2')); lz.rotation.x = Math.PI / 2; lz.position.y = 0.58; cuerpo.add(lz); }
        if (a === 'sueter') { const cu = new T.Mesh(new T.TorusGeometry(0.42, 0.07, 10, 36), tela('#B39BC6')); cu.rotation.x = Math.PI / 2; cu.position.set(0, 1.18, 0.04); cuerpo.add(cu);
          const co = new T.Mesh(new T.SphereGeometry(0.12, 16, 12), tela('#F4A7B9')); co.scale.set(1, 1, 0.3); co.position.set(0.2, 0.78, 0.66); cuerpo.add(co); }
        if (a === 'pijama') { for (let i = 0; i < 14; i++) { const ang = -0.9 + (i % 7) * 0.3, y = 0.45 + Math.floor(i / 7) * 0.38; const e = textoSprite('★', '#FFFFFF', 90); e.scale.set(0.13, 0.13, 1); e.position.set(Math.sin(ang) * 0.7, y, Math.cos(ang) * 0.66); cuerpo.add(e); } }
      } else if (a === 'capa') {
        const ca = new T.Mesh(new T.CylinderGeometry(0.42, 0.9, 1.15, 40, 1, true, Math.PI * 0.55, Math.PI * 0.9), tela('#B0485E', { side: T.DoubleSide })); ca.position.set(0, 0.62, -0.05); cuerpo.add(ca);
        const cu = new T.Mesh(new T.TorusGeometry(0.44, 0.05, 10, 36), tela('#E8C27A')); cu.rotation.x = Math.PI / 2; cu.position.set(0, 1.2, 0.02); cuerpo.add(cu);
        const br = new T.Mesh(new T.SphereGeometry(0.07, 14, 10), mat('#E8C27A', { metalness: 0.5, roughness: 0.3 })); br.position.set(0, 1.16, 0.47); cuerpo.add(br);
      } else accesorio(a, cabeza, cuerpo);
    }
    function accesorio(a, cabeza, cuerpo) {
      if (a === 'lazo') {
        const l = new T.Group(); l.position.set(0.42, 0.55, 0.25); l.rotation.z = -0.35;
        [-1, 1].forEach(s => { const c = new T.Mesh(new T.ConeGeometry(0.13, 0.26, 16), mat('#F584A2')); c.rotation.z = (Math.PI / 2) * s; c.position.x = 0.12 * s; l.add(c); });
        l.add(new T.Mesh(new T.SphereGeometry(0.07, 16, 12), mat('#E56A8C'))); cabeza.add(l);
      } else if (a === 'flores') {
        for (let i = 0; i < 9; i++) { const ang = Math.PI * (0.1 + 0.8 * i / 8); const f = new T.Mesh(new T.SphereGeometry(0.085, 14, 10), mat(['#F4A7B9', '#FFFFFF', '#D9B8EE'][i % 3])); f.position.set(Math.cos(ang) * 0.68, 0.42 + Math.sin(ang) * 0.32, 0.22); cabeza.add(f); const c = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), mat('#F7CF4A')); c.position.copy(f.position).add(new T.Vector3(0, 0, 0.07)); cabeza.add(c); }
      } else if (a === 'bufanda') {
        const t = new T.Mesh(new T.TorusGeometry(0.5, 0.11, 14, 40), pielM('#B0485E')); t.rotation.x = Math.PI / 2; t.position.set(0, 1.18, 0.04); cuerpo.add(t);
        const c = new T.Mesh(new T.BoxGeometry(0.2, 0.45, 0.08), pielM('#B0485E')); c.position.set(0.25, 0.95, 0.5); c.rotation.z = 0.15; cuerpo.add(c);
      } else if (a === 'gafas') {
        [-0.28, 0.28].forEach(x => { const r = new T.Mesh(new T.TorusGeometry(0.19, 0.022, 10, 32), mat('#5A3C46')); r.position.set(x, 0, 0.72); cabeza.add(r); });
        const p = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.18, 8), mat('#5A3C46')); p.rotation.z = Math.PI / 2; p.position.set(0, 0.02, 0.74); cabeza.add(p);
      } else if (a === 'corona') {
        const g = new T.Group(); g.position.set(0, 0.66, 0.05);
        g.add(new T.Mesh(new T.CylinderGeometry(0.3, 0.32, 0.16, 28, 1, true), mat('#E8C27A', { metalness: 0.4, roughness: 0.4, side: T.DoubleSide })));
        for (let i = 0; i < 6; i++) { const ang = i / 6 * Math.PI * 2; const p = new T.Mesh(new T.ConeGeometry(0.06, 0.16, 10), mat('#E8C27A', { metalness: 0.4, roughness: 0.4 })); p.position.set(Math.cos(ang) * 0.3, 0.15, Math.sin(ang) * 0.3); g.add(p); }
        const j = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), mat('#F584A2')); j.position.set(0, 0.02, 0.31); g.add(j);
        cabeza.add(g);
      }
    }

    /* ---------- Efectos: corazones, burbujas, zzz ---------- */
    const efectos = [];
    function corazon() {
      const f = new T.Shape(); f.moveTo(0, -0.12); f.bezierCurveTo(-0.22, 0.02, -0.12, 0.2, 0, 0.08); f.bezierCurveTo(0.12, 0.2, 0.22, 0.02, 0, -0.12);
      return new T.Mesh(new T.ExtrudeGeometry(f, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), mat('#FF7FA0', { transparent: true }));
    }
    function lanzar(tipo, n) {
      for (let i = 0; i < n; i++) {
        let m;
        if (tipo === 'corazon') m = corazon();
        else if (tipo === 'burbuja') m = new T.Mesh(new T.SphereGeometry(0.08 + Math.random() * 0.1, 16, 12), new T.MeshPhysicalMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55, roughness: 0.05, transmission: 0.3, iridescence: 1 }));
        else { m = textoSprite('z', '#7A6A9E', 80); m.scale.set(0.4, 0.4, 1); }
        const s = pet ? pet.scale.x : 1;
        m.position.set((Math.random() - 0.5) * (tipo === 'burbuja' ? 2 : 1.2), (tipo === 'burbuja' ? 0.4 + Math.random() * 1.6 : 2.6) * s, 0.5 + (tipo === 'burbuja' ? (Math.random() - 0.5) : 0));
        m.userData = { v: tipo === 'burbuja' ? 0.25 + Math.random() * 0.3 : 0.5 + Math.random() * 0.4, vida: 0, dur: tipo === 'zzz' ? 2.4 : 1.8, dx: (Math.random() - 0.5) * 0.4, tipo, retraso: i * (tipo === 'zzz' ? 0.6 : 0.12) };
        m.visible = false; escena.add(m); efectos.push(m);
      }
    }

    /* ---------- Estado, habitación y acciones ---------- */
    let cuarto = '', expresion = 'feliz', accion = null, tAcc = 0, alReaccion = null, durmiendo = 0, escuchando = false, volumen = null;
    /** Colores elegidos para cada habitación (sin elección, el de fábrica). */
    function pintar(casa) {
      Object.entries(cuartos).forEach(([k, g]) => {
        const elegido = (casa && casa[k]) || {};
        Object.entries(g.userData.pinta || {}).forEach(([cosa, mats]) => mats.forEach(m => {
          const c = new T.Color(elegido[cosa] || m.userData.def); if (elegido[cosa] && m.userData.ajuste) c.offsetHSL(0, 0, m.userData.ajuste); m.color.copy(c);
        }));
      });
    }
    function ponerCuarto(c, escenario) {
      if (!cuartos[c]) c = 'sala';
      Object.entries(cuartos).forEach(([k, g]) => { g.visible = k === c; });
      escena.background = new T.Color(FONDO[c]);
      const v = VISTA[escenario] || VISTA.habitacion;
      extras.salaVidrio.material.color.set(v[0]); extras.salaVidrio.material.emissive.set(v[0]);
      const luz = c === 'sala' ? v[1] : c === 'cuarto' ? 0.85 : 1;
      cielo.intensity = 1.8 * luz; sol.intensity = 2.2 * luz;
      cuarto = c;
    }
    function hacer(tipo) {
      accion = tipo; tAcc = 0;
      if (tipo === 'carino' || tipo === 'gratis' || tipo === 'paz') lanzar('corazon', tipo === 'carino' ? 6 : 8);
      if (tipo === 'banar') lanzar('burbuja', 18);
      if (tipo === 'dormir') { lanzar('zzz', 3); durmiendo = 3.2; }
      if (tipo === 'alimentar') extras.comida.visible = true;
      if (tipo === 'jugar' && cuarto === 'jardin') extras.pelota.position.set(-2.6, 0.22, 0.9);
      if (tipo === 'jugar' && cuarto === 'sala') extras.ovillo.position.set(-2.4, 0.2, 0.9);
    }

    /* Tocar y arrastrar */
    const ray = new T.Raycaster(), punto = new T.Vector2();
    let arrastre = null, giro = 0.3, giroObj = 0.3;
    lienzo.addEventListener('pointerdown', e => { arrastre = { x: e.clientX, y: e.clientY, g: giroObj, movio: false, id: e.pointerId }; });
    lienzo.addEventListener('pointermove', e => {
      if (!arrastre) return; const dx = e.clientX - arrastre.x;
      if (!arrastre.movio && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - arrastre.y)) { arrastre.movio = true; try { lienzo.setPointerCapture(arrastre.id); } catch (x) { } }
      if (arrastre.movio) giroObj = arrastre.g + dx * 0.012;
    });
    const soltar = e => {
      const f = arrastre; arrastre = null; if (!f || f.movio || !pet) return;
      const r = lienzo.getBoundingClientRect(); punto.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(punto, cam); const hit = ray.intersectObject(pet, true)[0]; if (!hit) return;
      let o = hit.object; while (o && !o.name && o.parent) o = o.parent;
      const tipo = o && o.name === 'nariz' ? 'estornudo' : o && o.name === 'barriga' ? 'risa' : 'carino';
      hacer(tipo); if (alReaccion) alReaccion(tipo);
    };
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', () => { arrastre = null; });

    /* Animación: solo corre mientras la casita está en pantalla */
    const reloj = new T.Clock(); let parpadeo = 3, corriendo = false;
    function cuadro() {
      if (!lienzo.isConnected) { corriendo = false; return; }
      const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime, quieto = reducir();
      giro += (giroObj - giro) * 0.12;
      if (pet) {
        const c = partes.cuerpo, cab = partes.cabeza;
        pet.rotation.y = giro; c.position.set(0, 0, 0); cab.rotation.set(0, 0, 0); partes.brazos.forEach(b => b.rotation.set(0, 0, 0)); partes.boca.scale.set(1, 1, 1);
        let ojoY = expresion === 'cansada' ? 0.4 : expresion === 'extrana' ? 1.12 : 1;
        if (!quieto) {
          c.scale.set(1 + Math.sin(t * 2) * 0.012, 1 + Math.sin(t * 2) * 0.02, 1); c.rotation.z = Math.sin(t * 1.1) * 0.035;
          cab.rotation.z = Math.sin(t * 0.7) * 0.06; cab.rotation.y = Math.sin(t * 0.45) * 0.12;
          partes.cola.rotation.y = Math.sin(t * (partes.especie === 'perro' ? 9 : 2.4)) * (partes.especie === 'perro' ? 0.5 : 0.25);
          partes.orejas.forEach((o, i) => { o.rotation.x = Math.sin(t * 1.3 + i) * 0.05; });
          parpadeo -= dt; if (parpadeo < 0.12) ojoY = 0.12; if (parpadeo < 0) parpadeo = 2.5 + Math.random() * 3;
        }
        if (durmiendo > 0) { durmiendo -= dt; ojoY = 0.1; cab.rotation.z = 0.18; cab.rotation.x = 0.15; }
        if (accion) {
          tAcc += dt; const a = accion;
          if (a === 'carino' || a === 'paz' || a === 'gratis') { ojoY = 0.15; cab.rotation.z = Math.sin(tAcc * 6) * 0.12; if (tAcc > 1.8) accion = null; }
          else if (a === 'risa') { c.position.y = Math.abs(Math.sin(tAcc * 10)) * 0.25 * Math.max(0, 1 - tAcc / 1.2); partes.boca.scale.set(1.4, 1.6, 1); partes.brazos[1].rotation.z = Math.sin(tAcc * 14) * 0.6; if (tAcc > 1.2) accion = null; }
          else if (a === 'estornudo') { const f = tAcc < 0.5 ? tAcc / 0.5 : Math.max(0, 1 - (tAcc - 0.5) * 4); cab.rotation.x = tAcc < 0.5 ? -0.25 * f : 0.35 * f; if (tAcc < 0.5) ojoY = 0.3; if (tAcc > 0.8) accion = null; }
          else if (a === 'alimentar' || a === 'agua') { const lado = a === 'agua' ? 1 : -1; pet.rotation.y = giro + lado * 0.5; cab.rotation.x = 0.35 + Math.sin(tAcc * 9) * 0.12; ojoY = 0.2; if (tAcc > 2.4) { accion = null; extras.comida.visible = false; } }
          else if (a === 'banar') { cab.rotation.z = Math.sin(tAcc * 5) * 0.15; ojoY = 0.15; if (tAcc > 2.6) accion = null; }
          else if (a === 'dormir') { if (tAcc > 3.2) accion = null; }
          else if (a === 'jugar') {
            const obj = cuarto === 'sala' ? extras.ovillo : extras.pelota, r0 = cuarto === 'sala' ? 0.2 : 0.22;
            const p = Math.min(1, tAcc / 1.4); obj.position.x = -2.6 + p * 1.9; obj.position.y = r0 + Math.abs(Math.sin(p * Math.PI * 3)) * 0.6 * (1 - p); obj.rotation.z -= dt * 8;
            if (tAcc > 1.2) { c.position.y = Math.abs(Math.sin((tAcc - 1.2) * 9)) * 0.3; partes.brazos.forEach(b => { b.rotation.x = -Math.abs(Math.sin((tAcc - 1.2) * 9)) * 0.8; }); }
            if (tAcc > 2.6) accion = null;
          }
        }
        if (escuchando) { cab.rotation.z = 0.22 + Math.sin(t * 2) * 0.03; cab.rotation.x = -0.05; ojoY = 1.15; partes.orejas.forEach((o, i) => { o.rotation.x = -0.12 + Math.sin(t * 6 + i) * 0.06; }); }
        if (volumen) { const v = volumen(); partes.boca.scale.set(1 + v * 0.6, 1 + v * 2.6, 1); cab.rotation.x = -v * 0.12; cab.rotation.z = Math.sin(t * 5) * 0.08; c.position.y = v * 0.05; }
        partes.ojos.forEach(o => { o.scale.y = ojoY; });
      }
      if (cuarto === 'cocina') extras.agua.position.y = 0.155 + (accion === 'agua' ? Math.sin(t * 12) * 0.005 : 0);
      if (cuarto === 'cuarto') extras.lampara.material.emissiveIntensity = durmiendo > 0 ? 0.15 : 0.6;
      if (cuarto === 'cuarto' && extras.movil) extras.movil.rotation.y = t * 0.3;
      if (cuarto === 'jardin') { extras.columpio.rotation.x = Math.sin(t * 1.4) * 0.18; extras.nubes.forEach((n, i) => { n.position.x = ((n.userData.x0 ?? (n.userData.x0 = n.position.x)) + t * (0.08 + i * 0.03) + 4) % 8 - 4; }); }
      if (cuarto === 'jardin') extras.mariposas.forEach((m, i) => { const f = t * 0.5 + m.userData.f; m.position.set(Math.sin(f) * 2.6, 1.6 + Math.sin(f * 2.3) * 0.4, -1 + Math.cos(f) * 1.2); m.children.forEach(a => { a.rotation.y = a.userData.s * (0.4 + Math.abs(Math.sin(t * 14 + i)) * 1.1); }); });
      for (let i = efectos.length - 1; i >= 0; i--) {
        const h = efectos[i], u = h.userData; u.vida += dt; if (u.vida < u.retraso) continue; h.visible = true;
        const v = u.vida - u.retraso; h.position.y += u.v * dt; h.position.x += u.dx * dt;
        if (u.tipo === 'corazon') h.rotation.y += dt * 2;
        if (u.tipo === 'zzz') h.position.x += dt * 0.25;
        h.material.opacity = Math.max(0, 1 - v / u.dur) * (u.tipo === 'burbuja' ? 0.6 : 1);
        if (v > u.dur) { escena.remove(h); h.geometry && h.geometry.dispose(); if (h.material.map) h.material.map.dispose(); h.material.dispose(); efectos.splice(i, 1); }
      }
      render.render(escena, cam);
      requestAnimationFrame(cuadro);
    }
    const medir = () => { const p = lienzo.parentElement; if (!p) return; const w = p.clientWidth || 300, h = p.clientHeight || 300; render.setSize(w, h, false); lienzo.style.width = '100%'; lienzo.style.height = '100%'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(medir);

    return {
      montar(c) { ro.disconnect(); c.prepend(lienzo); ro.observe(c); medir(); if (!corriendo) { corriendo = true; reloj.getDelta(); requestAnimationFrame(cuadro); } },
      actualizar(d) {
        const f = [d.especie, JSON.stringify(d.ropa || {}), d.escala].join('|');
        if (f !== firma) { armar(d); firma = f; }
        expresion = d.expresion || 'feliz'; alReaccion = d.alReaccion || null;
        lienzo.setAttribute('aria-label', d.etiqueta || 'Tu mascota en 3D');
        pintar(d.casa); ponerCuarto(d.cuarto, d.escenario);
      },
      hacer,
      /** Mientras le hablas: atenta, con la cabeza ladeada. */
      escuchar(b) { escuchando = !!b; },
      /** Mientras repite: la boquita se abre con el volumen (fn devuelve 0 a 1). */
      hablar(fn) { volumen = fn || null; }
    };
  }
})();
