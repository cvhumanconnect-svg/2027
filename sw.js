// Funciona sin internet: guarda la app en el aparato. Versión 089c0c2a568e
const CACHE = 'r2027-089c0c2a568e-r';
const ARCHIVOS = ["./","index.html","manifest.webmanifest","iconos/icono-180.png","iconos/icono-192.png","iconos/icono-512.png","css/estilos.css","js/modulos/actividades.js","js/modulos/agenda-papel.js","js/modulos/agenda.js","js/modulos/ajustes.js","js/modulos/devocional.js","js/modulos/finanzas.js","js/modulos/habitos.js","js/modulos/home.js","js/modulos/humanconnect.js","js/modulos/journal.js","js/modulos/mascota.js","js/modulos/metas.js","js/modulos/recompensas.js","js/modulos/revisiones.js","js/modulos/salud.js","js/modulos/suenos.js","js/modulos/tareas.js","js/nucleo/app.js","js/nucleo/biblia.js","js/nucleo/clima.js","js/nucleo/datos.js","js/nucleo/mascota3d.js","js/nucleo/nube-github.js","js/nucleo/puntos.js","js/nucleo/ui.js","js/nucleo/util.js","js/sentir.js","js/vendor/three-LICENSE.txt","js/vendor/three.min.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('r2027-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) { e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); return; }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.open(CACHE + '-fuentes').then(c => c.match(e.request).then(r => r || fetch(e.request).then(x => { c.put(e.request, x.clone()); return x; }))));
});
