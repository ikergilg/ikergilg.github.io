/* Página de Pontet.
   1. Cada vídeo suena (sin audio) solo mientras se ve; fuera de la pantalla se para.
   2. En ordenador, el móvil fijo enseña el vídeo del bloque que se está leyendo. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window)) return;
  var quieto = !document.documentElement.classList.contains('mueve');

  function reproduce(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  /* 1. Vídeos sueltos: portada y móviles de cada bloque (los que se ven en el móvil). */
  var ojoVideo = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting && v.offsetWidth) { if (!quieto) reproduce(v); }
      else if (!v.paused) v.pause();
    });
  }, { threshold: 0.25 });
  document.querySelectorAll('.solo video, .enlinea video').forEach(function (v) { ojoVideo.observe(v); });

  /* 2. Móvil fijo. */
  var fijos = document.querySelectorAll('.fijo video');
  var pasos = document.querySelectorAll('.paso[data-video]');
  var fijo = document.querySelector('.fijo');
  if (!fijos.length || !pasos.length) return;
  var actual = -1;
  function muestra(i) {
    if (i === actual) return;
    actual = i;
    for (var k = 0; k < fijos.length; k++) {
      var v = fijos[k];
      if (k === i) {
        v.classList.add('vista');
        if (v.preload === 'none') v.preload = 'auto';
        try { v.currentTime = 0; } catch (e) {}
        if (!quieto && fijo.offsetWidth) reproduce(v);
      } else {
        v.classList.remove('vista');
        if (!v.paused) v.pause();
      }
    }
  }
  var ojoPaso = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) { if (e.isIntersecting) muestra(+e.target.dataset.video); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  pasos.forEach(function (p) { ojoPaso.observe(p); });
})();
